#!/usr/bin/env python3
"""
Multi-Bus Audio Pipeline for DEAD CHANNEL 04.

Buses:
  1. dialogue  — Clean VO, gentle tape band-limit (85Hz–7.2kHz), soft de-ess, zero baked noise/hiss.
  2. ambience  — Sub-bass drones, low-pass rumble (<160Hz), whisper tape bed (-44dBFS),
                 sidechain-ducked under dialogue and hard-muted during dead-air windows.
  3. sfx       — Crisp mechanical relay clicks, rule hits, signal drops, muted test pip.

Outputs:
  export/bus_dialogue.wav
  export/bus_ambience.wav
  export/bus_sfx.wav
  export/master_mix.wav   (two-pass FFmpeg loudnorm -> -16 LUFS, -1.5 dBTP)
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import subprocess
import sys
import wave
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
CUT_SHEET_PATH = ROOT / "cut_sheet.json"
AUDIO_CFG_PATH = ROOT / "helpers" / "audio_config.json"
MANIFEST_PATH = ROOT / "assets" / "vo" / "manifest.json"
SFX_DIR = ROOT / "assets" / "sfx"
EXPORT_DIR = ROOT / "export"


def run_cmd(cmd: List[str], check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, check=check)


def db_to_lin(db: float) -> float:
    return 10.0 ** (db / 20.0)


def write_wav_stereo(path: Path, data: np.ndarray, sr: int) -> None:
    """Write float32/float64 stereo array (N, 2) in [-1, 1] to 16-bit PCM WAV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(data, -0.9999, 0.9999)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def read_audio_to_np(path: Path, sr: int) -> np.ndarray:
    """Decode any audio file via ffmpeg into stereo float32 numpy array at target sample rate."""
    tmp = EXPORT_DIR / f"_tmp_dec_{path.stem}.wav"
    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    run_cmd([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(path),
        "-ar", str(sr),
        "-ac", "2",
        "-c:a", "pcm_s16le",
        str(tmp),
    ])
    try:
        with wave.open(str(tmp), "rb") as wf:
            frames = wf.readframes(wf.getnframes())
            arr = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
            arr = arr.reshape(-1, 2)
    finally:
        if tmp.exists():
            tmp.unlink()
    return arr


def one_pole_lowpass(x: np.ndarray, cutoff_hz: float, sr: int) -> np.ndarray:
    """Simple smooth one-pole low-pass filter (no scipy required)."""
    rc = 1.0 / (2.0 * np.pi * cutoff_hz)
    dt = 1.0 / sr
    alpha = dt / (rc + dt)
    out = np.zeros_like(x)
    prev = np.zeros(x.shape[1], dtype=np.float32) if x.ndim == 2 else 0.0
    for i in range(len(x)):
        prev = prev + alpha * (x[i] - prev)
        out[i] = prev
    return out


def fft_lowpass(x: np.ndarray, cutoff_hz: float, sr: int, rolloff_hz: float = 200.0) -> np.ndarray:
    """Zero-phase smooth cosine rolloff low-pass via FFT (fast for long beds)."""
    n = x.shape[0]
    freqs = np.fft.rfftfreq(n, d=1.0 / sr)
    gain = np.ones_like(freqs)
    hi = cutoff_hz + rolloff_hz
    trans = (freqs >= cutoff_hz) & (freqs <= hi)
    gain[trans] = 0.5 * (1.0 + np.cos(np.pi * (freqs[trans] - cutoff_hz) / rolloff_hz))
    gain[freqs > hi] = 0.0
    if x.ndim == 1:
        spec = np.fft.rfft(x)
        return np.fft.irfft(spec * gain, n=n).astype(np.float32)
    out = np.zeros_like(x)
    for ch in range(x.shape[1]):
        spec = np.fft.rfft(x[:, ch])
        out[:, ch] = np.fft.irfft(spec * gain, n=n).astype(np.float32)
    return out


def generate_sfx_bank(sr: int) -> Dict[str, Path]:
    """Synthesize clean, non-harsh analog horror SFX assets into assets/sfx/."""
    SFX_DIR.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(404)
    paths: Dict[str, Path] = {}

    def save(name: str, mono: np.ndarray, stereo_spread: float = 0.0) -> None:
        if stereo_spread > 0.0:
            shift = max(1, int(stereo_spread * sr))
            l = mono
            r = np.roll(mono, shift)
            r[:shift] = 0.0
            st = np.stack([l, r], axis=1)
        else:
            st = np.stack([mono, mono], axis=1)
        p = SFX_DIR / f"{name}.wav"
        write_wav_stereo(p, st, sr)
        paths[name] = p

    # 1. crt_power: warm muted low thump + brief soft coil glide (no high screech)
    t = np.linspace(0, 0.75, int(0.75 * sr), endpoint=False)
    thump = np.sin(2 * np.pi * (110 * np.exp(-t * 14) + 48) * t) * np.exp(-t * 8.5)
    soft_pop = fft_lowpass(rng.normal(0, 1, len(t)).astype(np.float32), 480, sr, 240) * np.exp(-t * 45)
    save("crt_power", (thump * 0.78 + soft_pop * 0.25).astype(np.float32))

    # 2. rule_hit: punchy cinematic broadcast card hit (low body + muted click)
    t = np.linspace(0, 0.9, int(0.9 * sr), endpoint=False)
    freq_env = 92.0 * np.exp(-t * 9.0) + 38.0
    phase = 2 * np.pi * np.cumsum(freq_env) / sr
    body = np.sin(phase) * np.exp(-t * 5.2)
    click = fft_lowpass(rng.normal(0, 1, len(t)).astype(np.float32), 1800, sr, 800) * np.exp(-t * 85)
    save("rule_hit", (np.tanh((body * 0.85 + click * 0.28) * 1.4) * 0.82).astype(np.float32))

    # 3. relay_click: crisp mechanical switch click
    t = np.linspace(0, 0.14, int(0.14 * sr), endpoint=False)
    c1 = fft_lowpass(rng.normal(0, 1, len(t)).astype(np.float32), 3200, sr, 900) * np.exp(-t * 140)
    c2 = np.sin(2 * np.pi * 620 * t) * np.exp(-t * 95)
    c3 = fft_lowpass(rng.normal(0, 1, len(t)).astype(np.float32), 2100, sr, 700) * np.exp(-np.maximum(0, t - 0.022) * 160) * (t >= 0.022)
    save("relay_click", (c1 * 0.45 + c2 * 0.25 + c3 * 0.35).astype(np.float32))

    # 4. test_pip: calm soft 880Hz broadcast calibration tone (warm, never piercing)
    t = np.linspace(0, 0.42, int(0.42 * sr), endpoint=False)
    env = np.minimum(1.0, t / 0.015) * np.minimum(1.0, (0.42 - t) / 0.05)
    tone = (np.sin(2 * np.pi * 880 * t) * 0.72 + np.sin(2 * np.pi * 440 * t) * 0.22) * env
    save("test_pip", tone.astype(np.float32))

    # 5. alert_pulse: unsettling double low-mid anomaly pulse (red 8th bar)
    t = np.linspace(0, 1.1, int(1.1 * sr), endpoint=False)
    p1 = np.sin(2 * np.pi * 220 * t) * np.exp(-np.maximum(0, t - 0.0) * 10.0) * (t >= 0.0)
    p2 = np.sin(2 * np.pi * 207.65 * t) * np.exp(-np.maximum(0, t - 0.32) * 7.5) * (t >= 0.32)
    sub = np.sin(2 * np.pi * 55 * t) * np.exp(-t * 3.0)
    save("alert_pulse", np.tanh((p1 * 0.36 + p2 * 0.38 + sub * 0.55) * 1.3).astype(np.float32), stereo_spread=0.002)

    # 6. signal_drop: downward CRT power-down sweep + mute thud
    t = np.linspace(0, 0.85, int(0.85 * sr), endpoint=False)
    f = 240.0 * np.exp(-t * 4.8) + 32.0
    ph = 2 * np.pi * np.cumsum(f) / sr
    sweep = np.sin(ph) * np.exp(-t * 4.5)
    mute_thump = fft_lowpass(rng.normal(0, 1, len(t)).astype(np.float32), 360, sr, 200) * np.exp(-t * 28)
    save("signal_drop", (sweep * 0.65 + mute_thump * 0.35).astype(np.float32))

    # 7. sub_drop: deep cinema dread drop for dead-air reveal
    t = np.linspace(0, 2.2, int(2.2 * sr), endpoint=False)
    f = 78.0 * np.exp(-t * 1.9) + 30.0
    ph = 2 * np.pi * np.cumsum(f) / sr
    drop = np.sin(ph) * np.minimum(1.0, t / 0.02) * np.exp(-t * 1.45)
    save("sub_drop", np.tanh(drop * 1.35).astype(np.float32) * 0.9)

    return paths


async def _synth_edge_tts_line(text: str, out_path: Path, voice: str, rate: str, pitch: str) -> None:
    import edge_tts
    out_path.parent.mkdir(parents=True, exist_ok=True)
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    await comm.save(str(out_path))


def ensure_vo_files(manifest: dict, cfg: dict, generate_missing: bool) -> List[str]:
    missing: List[str] = []
    voice = cfg.get("vo_tts_voice", "en-US-ChristopherNeural")
    rate = cfg.get("vo_tts_rate", "-8%")
    pitch = cfg.get("vo_tts_pitch", "-4Hz")
    for line in manifest["lines"]:
        p = ROOT / line["file"]
        if not p.exists() or p.stat().st_size == 0:
            if generate_missing:
                print(f"[VO] Generating placeholder via edge-tts: {line['id']} -> {line['file']}")
                asyncio.run(_synth_edge_tts_line(line["text"], p, voice, rate, pitch))
            else:
                missing.append(line["file"])
    return missing


def build_dialogue_bus(cut_sheet: dict, manifest: dict, cfg: dict, duration_sec: float) -> Tuple[np.ndarray, np.ndarray]:
    """Assemble clean dialogue bus and return (bus_array, speech_envelope_0_1)."""
    sr = cfg["sample_rate"]
    n_total = int(round(duration_sec * sr))
    bus = np.zeros((n_total, 2), dtype=np.float32)
    env_mask = np.zeros(n_total, dtype=np.float32)
    manifest_map = {item["id"]: ROOT / item["file"] for item in manifest["lines"]}
    dlg_cfg = cfg["buses"]["dialogue"]

    tmp_proc = EXPORT_DIR / "_tmp_vo_proc.wav"
    af_chain = (
        "silenceremove=start_periods=1:start_silence=0.03:start_threshold=-40dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_silence=0.05:start_threshold=-40dB,"
        "areverse,"
        f"highpass=f={dlg_cfg['highpass_hz']},"
        f"lowpass=f={dlg_cfg['lowpass_hz']},"
        f"equalizer=f={dlg_cfg['deess_freq_hz']}:t=q:w={dlg_cfg['deess_q']}:g={dlg_cfg['deess_gain_db']},"
        f"acompressor=threshold=-20dB:ratio=2.4:attack=12:release=140:makeup=2dB,"
        f"volume={dlg_cfg['gain_db']}dB"
    )

    for line in cut_sheet["vo_lines"]:
        lid = line["id"]
        src = manifest_map.get(lid)
        if not src or not src.exists():
            print(f"[WARN] Missing VO file for {lid}: {src}")
            continue
        run_cmd([
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(src),
            "-af", af_chain,
            "-ar", str(sr),
            "-ac", "2",
            "-c:a", "pcm_s16le",
            str(tmp_proc),
        ])
        with wave.open(str(tmp_proc), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
            clip = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
            clip = clip.reshape(-1, 2)
        if tmp_proc.exists():
            tmp_proc.unlink()

        start_idx = int(round(line["start"] * sr))
        end_idx = min(n_total, start_idx + clip.shape[0])
        if start_idx >= n_total:
            continue
        seg_len = end_idx - start_idx
        bus[start_idx:end_idx] += clip[:seg_len]
        env_mask[start_idx:end_idx] = 1.0

    # Smooth ducking envelope (fast attack, gentle release)
    att = np.exp(-1.0 / (sr * (cfg["buses"]["ambience"]["duck_attack_ms"] / 1000.0)))
    rel = np.exp(-1.0 / (sr * (cfg["buses"]["ambience"]["duck_release_ms"] / 1000.0)))
    smooth_env = np.zeros(n_total, dtype=np.float32)
    cur = 0.0
    # Downsample mask to 100 Hz blocks for ultra-fast smoothing
    hop = max(1, sr // 100)
    att_b = att ** hop
    rel_b = rel ** hop
    for i in range(0, n_total, hop):
        target = float(np.max(env_mask[i : i + hop]))
        if target > cur:
            cur = att_b * cur + (1.0 - att_b) * target
        else:
            cur = rel_b * cur + (1.0 - rel_b) * target
        smooth_env[i : i + hop] = cur

    return bus, smooth_env


def build_ambience_bus(cut_sheet: dict, cfg: dict, duration_sec: float, speech_env: np.ndarray) -> np.ndarray:
    """Warm sub-bass drone + controlled low-pass rumble + whisper tape bed. Zero harsh hiss."""
    sr = cfg["sample_rate"]
    n_total = int(round(duration_sec * sr))
    t = np.arange(n_total, dtype=np.float32) / sr
    amb = cfg["buses"]["ambience"]
    rng = np.random.default_rng(317)

    # Slow stereo beating sub-bass drone
    f1 = amb["drone_f1_hz"]
    f2 = amb["drone_f2_hz"]
    lfo = 0.5 + 0.5 * np.sin(2 * np.pi * 0.09 * t)
    d_l = (
        np.sin(2 * np.pi * f1 * t) * 0.52
        + np.sin(2 * np.pi * (f2 - 0.18) * t) * (0.18 + 0.08 * lfo)
    )
    d_r = (
        np.sin(2 * np.pi * (f1 + 0.12) * t) * 0.52
        + np.sin(2 * np.pi * (f2 + 0.18) * t) * (0.18 + 0.08 * (1.0 - lfo))
    )

    # Controlled low-pass rumble (<160 Hz)
    rumble_l = fft_lowpass(rng.normal(0, 1, n_total).astype(np.float32), amb["rumble_lowpass_hz"], sr, 90)
    rumble_r = fft_lowpass(rng.normal(0, 1, n_total).astype(np.float32), amb["rumble_lowpass_hz"], sr, 90)
    rumble_l *= 0.65 / (np.max(np.abs(rumble_l)) + 1e-6)
    rumble_r *= 0.65 / (np.max(np.abs(rumble_r)) + 1e-6)

    # Whisper-quiet warm analog tape bed (heavily low-passed at 1.6 kHz, -44 dBFS)
    tape_gain = db_to_lin(amb["tape_bed_dbfs"])
    tape_l = fft_lowpass(rng.normal(0, 1, n_total).astype(np.float32), amb["tape_bed_lowpass_hz"], sr, 400) * tape_gain
    tape_r = fft_lowpass(rng.normal(0, 1, n_total).astype(np.float32), amb["tape_bed_lowpass_hz"], sr, 400) * tape_gain

    stereo = np.stack([
        d_l * 0.60 + rumble_l * 0.25 + tape_l,
        d_r * 0.60 + rumble_r * 0.25 + tape_r,
    ], axis=1).astype(np.float32)

    # Sidechain ducking under dialogue
    duck_lin = db_to_lin(amb["duck_under_speech_db"])
    duck_curve = 1.0 - (1.0 - duck_lin) * speech_env
    stereo *= duck_curve[:, None]

    # Global bus gain
    stereo *= db_to_lin(amb["gain_db"])

    # Gentle head/tail fade for seamless looping
    fade_n = int(0.18 * sr)
    stereo[:fade_n] *= np.linspace(0.0, 1.0, fade_n)[:, None]
    stereo[-fade_n:] *= np.linspace(1.0, 0.0, fade_n)[:, None]

    # Hard-mute during dead-air windows
    profile_name = cut_sheet["active_profile"]
    dead_air_windows = cut_sheet["profiles"][profile_name].get("dead_air_windows", [])
    da_fade = int((amb["dead_air_fade_ms"] / 1000.0) * sr)
    for win in dead_air_windows:
        s = max(0, int(round(win["start"] * sr)))
        e = min(n_total, int(round(win["end"] * sr)))
        if s > da_fade:
            stereo[s - da_fade : s] *= np.linspace(1.0, 0.0, da_fade)[:, None]
        stereo[s:e] = 0.0
        if e + da_fade < n_total:
            stereo[e : e + da_fade] *= np.linspace(0.0, 1.0, da_fade)[:, None]

    return stereo


def build_sfx_bus(cut_sheet: dict, cfg: dict, sfx_bank: Dict[str, Path], duration_sec: float) -> np.ndarray:
    sr = cfg["sample_rate"]
    n_total = int(round(duration_sec * sr))
    bus = np.zeros((n_total, 2), dtype=np.float32)
    cache: Dict[str, np.ndarray] = {}

    for cue in cut_sheet["sfx_cues"]:
        ctype = cue["type"]
        if ctype not in sfx_bank:
            print(f"[WARN] Unknown SFX type: {ctype}")
            continue
        if ctype not in cache:
            cache[ctype] = read_audio_to_np(sfx_bank[ctype], sr)
        clip = cache[ctype] * db_to_lin(cue.get("gain_db", 0.0))
        start_idx = int(round(cue["time"] * sr))
        if start_idx >= n_total:
            continue
        end_idx = min(n_total, start_idx + clip.shape[0])
        bus[start_idx:end_idx] += clip[: end_idx - start_idx]

    # Gentle high-end control on SFX bus
    bus = fft_lowpass(bus, cfg["buses"]["sfx"]["lowpass_hz"], sr, 900)
    bus *= db_to_lin(cfg["buses"]["sfx"]["gain_db"])
    return bus


def loudnorm_two_pass(raw_wav: Path, out_wav: Path, target_i: float, target_tp: float, target_lra: float, sr: int) -> None:
    """Run exact two-pass EBU R128 loudness normalization via FFmpeg."""
    pass1 = run_cmd([
        "ffmpeg", "-y", "-hide_banner",
        "-i", str(raw_wav),
        "-af", f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:print_format=json",
        "-f", "null", "-",
    ])
    m = re.search(r"\{[\s\S]*?\}", pass1.stderr)
    if not m:
        raise RuntimeError(f"Could not parse FFmpeg loudnorm stats:\n{pass1.stderr[-800:]}")
    stats = json.loads(m.group(0))
    af = (
        f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true:print_format=summary"
    )
    run_cmd([
        "ffmpeg", "-y", "-hide_banner",
        "-i", str(raw_wav),
        "-af", af,
        "-ar", str(sr),
        "-ac", "2",
        "-c:a", "pcm_s24le",
        str(out_wav),
    ])


def main() -> int:
    parser = argparse.ArgumentParser(description="Build multi-bus audio master mix for DEAD CHANNEL 04")
    parser.add_argument("--generate-missing-vo", action="store_true", help="Synthesize missing VO takes via edge-tts")
    parser.add_argument("--skip-verify", action="store_true", help="Skip verify_sync.py after build")
    args = parser.parse_args()

    cut_sheet = json.loads(CUT_SHEET_PATH.read_text(encoding="utf-8"))
    cfg = json.loads(AUDIO_CFG_PATH.read_text(encoding="utf-8"))
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))

    profile = cut_sheet["active_profile"]
    duration_sec = float(cut_sheet["profiles"][profile]["duration_sec"])
    sr = int(cfg["sample_rate"])

    EXPORT_DIR.mkdir(parents=True, exist_ok=True)

    print(f"[AUDIO] Profile: {profile} ({duration_sec:.2f}s @ {sr}Hz)")
    missing = ensure_vo_files(manifest, cfg, args.generate_missing_vo)
    if missing:
        print(f"[ERROR] Missing {len(missing)} VO files: {missing}")
        print("        Drop your takes in assets/vo/ or pass --generate-missing-vo.")
        return 1

    print("[AUDIO] Generating clean analog SFX bank...")
    sfx_bank = generate_sfx_bank(sr)

    print("[AUDIO] Building dialogue bus (clean band-limit, zero baked hiss)...")
    dlg_bus, speech_env = build_dialogue_bus(cut_sheet, manifest, cfg, duration_sec)
    write_wav_stereo(EXPORT_DIR / "bus_dialogue.wav", dlg_bus, sr)

    print("[AUDIO] Building ambience bus (sub-bass drone + dead-air mute + ducking)...")
    amb_bus = build_ambience_bus(cut_sheet, cfg, duration_sec, speech_env)
    write_wav_stereo(EXPORT_DIR / "bus_ambience.wav", amb_bus, sr)

    print("[AUDIO] Building SFX bus...")
    sfx_bus = build_sfx_bus(cut_sheet, cfg, sfx_bank, duration_sec)
    write_wav_stereo(EXPORT_DIR / "bus_sfx.wav", sfx_bus, sr)

    raw_mix_path = EXPORT_DIR / "_raw_mix.wav"
    master_path = ROOT / cut_sheet["audio_master"]["output_wav"]
    raw_mix = dlg_bus + amb_bus + sfx_bus
    # Soft pre-limiter ceiling before loudnorm
    peak = float(np.max(np.abs(raw_mix)))
    if peak > 0.95:
        raw_mix *= 0.95 / peak
    write_wav_stereo(raw_mix_path, raw_mix, sr)

    print(f"[AUDIO] Running two-pass loudnorm -> {master_path.relative_to(ROOT)} ...")
    loudnorm_two_pass(
        raw_mix_path,
        master_path,
        target_i=float(cfg["master"]["target_lufs"]),
        target_tp=float(cfg["master"]["true_peak_db"]),
        target_lra=float(cfg["master"]["lra"]),
        sr=sr,
    )
    if raw_mix_path.exists():
        raw_mix_path.unlink()

    print(f"[DONE] Exported master mix: {master_path}")

    if not args.skip_verify:
        verifier = ROOT / "helpers" / "verify_sync.py"
        if verifier.exists():
            res = subprocess.run([sys.executable, str(verifier)])
            return res.returncode
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
