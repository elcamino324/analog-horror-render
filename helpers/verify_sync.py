#!/usr/bin/env python3
"""
Verify exact sync, slot fit, duration, loudness, and true peak
for DEAD CHANNEL 04 against cut_sheet.json.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CUT_SHEET_PATH = ROOT / "cut_sheet.json"
MANIFEST_PATH = ROOT / "assets" / "vo" / "manifest.json"


def probe_duration(path: Path) -> float:
    res = subprocess.run(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        capture_output=True, text=True, check=True,
    )
    return float(res.stdout.strip())


def probe_trimmed_duration(path: Path) -> float:
    tmp = ROOT / "export" / f"_verify_trim_{path.stem}.wav"
    subprocess.run(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(path),
            "-af", "silenceremove=start_periods=1:start_silence=0.03:start_threshold=-40dB,areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-40dB,areverse",
            "-ar", "48000", str(tmp),
        ],
        check=True,
    )
    try:
        return probe_duration(tmp)
    finally:
        if tmp.exists():
            tmp.unlink()


def measure_loudness(path: Path) -> dict:
    res = subprocess.run(
        [
            "ffmpeg", "-hide_banner",
            "-i", str(path),
            "-af", "loudnorm=print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True, text=True, check=True,
    )
    m = re.search(r"\{[\s\S]*?\}", res.stderr)
    return json.loads(m.group(0)) if m else {}


def main() -> int:
    cut_sheet = json.loads(CUT_SHEET_PATH.read_text(encoding="utf-8"))
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    m_map = {item["id"]: ROOT / item["file"] for item in manifest["lines"]}

    profile = cut_sheet["active_profile"]
    target_dur = float(cut_sheet["profiles"][profile]["duration_sec"])
    master_wav = ROOT / cut_sheet["audio_master"]["output_wav"]

    print("=" * 72)
    print(f"SYNC & LOUDNESS VERIFICATION — {cut_sheet['project']} ({profile})")
    print("=" * 72)

    issues = 0
    prev_end = 0.0
    print(f"{'LINE ID':<19} {'START':>6} {'DUR':>6} {'END':>6} {'SLOT':>6}  STATUS")
    print("-" * 72)
    for line in cut_sheet["vo_lines"]:
        lid = line["id"]
        start = float(line["start"])
        slot_end = float(line["slot_end"])
        path = m_map.get(lid)
        if not path or not path.exists():
            print(f"{lid:<19} {start:6.2f} {'--':>6} {'--':>6} {slot_end:6.2f}  MISSING")
            issues += 1
            continue
        dur = probe_trimmed_duration(path)
        end = start + dur
        status = "OK"
        if start < prev_end - 0.03:
            status = f"OVERLAP ({prev_end - start:.2f}s)"
            issues += 1
        elif end > slot_end + 0.35:
            status = f"LONG (+{end - slot_end:.2f}s)"
            issues += 1
        elif end > slot_end:
            status = f"TIGHT (+{end - slot_end:.2f}s)"
        prev_end = max(prev_end, end)
        print(f"{lid:<19} {start:6.2f} {dur:6.2f} {end:6.2f} {slot_end:6.2f}  {status}")

    print("-" * 72)
    if master_wav.exists():
        m_dur = probe_duration(master_wav)
        diff = abs(m_dur - target_dur)
        dur_ok = diff <= 0.05
        print(f"Master WAV duration : {m_dur:.3f}s (target {target_dur:.3f}s, delta {diff*1000:.1f}ms) [{'OK' if dur_ok else 'MISMATCH'}]")
        if not dur_ok:
            issues += 1
        stats = measure_loudness(master_wav)
        if stats:
            lufs = float(stats.get("input_i", 0))
            tp = float(stats.get("input_tp", 0))
            lra = float(stats.get("input_lra", 0))
            t_lufs = float(cut_sheet["audio_master"]["target_lufs"])
            t_tp = float(cut_sheet["audio_master"]["true_peak_db"])
            lufs_ok = abs(lufs - t_lufs) <= 1.0
            tp_ok = tp <= t_tp + 0.3
            print(f"Integrated Loudness : {lufs:.2f} LUFS (target {t_lufs:.1f}) [{'OK' if lufs_ok else 'WARN'}]")
            print(f"True Peak           : {tp:.2f} dBTP (limit {t_tp:.1f}) [{'OK' if tp_ok else 'WARN'}]")
            print(f"Loudness Range (LRA): {lra:.2f} LU")
            if not (lufs_ok and tp_ok):
                issues += 1
    else:
        print(f"Master WAV missing: {master_wav}")
        issues += 1

    print("=" * 72)
    print("RESULT:", "PASS" if issues == 0 else f"{issues} ISSUE(S) FOUND")
    return 0 if issues == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
