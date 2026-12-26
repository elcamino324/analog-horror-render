# DEAD CHANNEL 04 — MIDNIGHT CALIBRATION PROTOCOL
**Format:** Vertical 9:16 (`1080×1920`, `30 fps`)  
**Target Short Cut:** `54.0 s` (`1620 frames`) — Shorts / Reels / TikTok retention profile  
**Extended Cut Support:** Modular act architecture supports appending `act_bonus_appendix.js` via `cut_sheet.json` profiles (`short_54s` / `extended_cut`).

---

## 1. Style Reference Breakdown (`style reference 2/`)

Derived from frame & audio analysis of `Download (52).mp4`–`Download (57).mp4`:

| Element | Reference DNA | Our Implementation |
| --- | --- | --- |
| **Background** | Pure void black (`#000000`) | `#020202` with subtle analog film grain & rare white dust specks |
| **Primary Visuals** | Crisp white monochrome stick/pictogram vectors | Custom geometric SVG pictograms (`helpers/pictograms.js`), `#f4f4f0` stroke/fill |
| **Threat / Alert Accent** | Vivid blood red (`#e51b1b`) reserved for anomaly & X marks | `#e51b1b` only on Rule 02 8th bar, Rule 03 threat glyph, ban `X` marks, reflection anomaly |
| **Warm Focal Accent** | Muted amber moon inside windows (`#d4a24c`) | `#d4a24c` for clock/indicator lights, broadcast beacon, and moon window |
| **Typography** | Clean uppercase geometric sans, wide tracking on emphasis cards | `Montserrat` / `Inter` / system geometric fallback, uppercase, crisp phosphor text-shadow |
| **Pacing** | Rapid alternating cuts between Illustrated Diagram shots and Full-Frame Warning/Text cards | Average cut length `1.8–3.2 s`; single-word punch cards at hook & dead-air drop |
| **CRT / VHS Texture** | Subtle horizontal tracking lines near top/bottom edges, very light scanlines | Procedural `helpers/crt_effects.js` canvas layer (low opacity, never obscuring legibility) |
| **Safe Zones** | Captions centered at ~62–68% Y, clearing top 12% & bottom 22% UI chrome | Toggleable safe-zone overlay in `index.html`; default captions sit cleanly at `64%` Y |
| **Audio Feel** | Calm, dry, authoritative narrator; moody low-end drone; punchy sparse hits | 3-bus mix (`dialogue`, `ambience`, `sfx`) normalized to `-16 LUFS`, **no harsh hiss in VO** |

---

## 2. Beat Sheet (Short Master Cut — 54.0s)

### Act 01 — Hook & Directive (`0.0s – 8.2s`)
- **Goal:** Instant scroll-stop inside 2 seconds; establish calm emergency broadcast premise.
- **0.0–3.2s** `[DIAGRAM]` Bedroom silhouette + CRT TV powering on; clock reads `03:17`.  
  - VO (`L01_hook`): *"If your television powers on at three seventeen AM—"*
- **3.2–5.4s** `[CARD]` High-contrast warning card: `CHANNEL 04` with subtle amber scan bar.  
  - VO (`L02_hook_b`): *"—tuned to Channel Four—"*
- **5.4–8.2s** `[DIAGRAM]` Bold red `X` over power button; numbered protocol badges `[1] [2] [3]` appear.  
  - VO (`L03_hook_c`): *"—do not turn it off. Follow these three rules."*

### Act 02 — Rule 01: Volume Calibration (`8.2s – 17.5s`)
- **8.2–10.0s** `[CARD]` `RULE ONE` (wide tracking, subtle relay click + low thud).  
  - VO (`L04_rule1_hdr`): *"Rule one."*
- **10.0–13.5s** `[DIAGRAM]` Hand approaching volume dial with red `X`; flat waveform icon.  
  - VO (`L05_rule1_body`): *"Do not touch the volume. If the room goes silent, it is not broken."*
- **13.5–17.5s** `[DIAGRAM]` Soundwave morphs into rhythmic breathing lung/bar pulse toward the figure.  
  - VO continues: *"It is calibrating to the sound of your breathing."*

### Act 03 — Rule 02: Test Bar Anomaly (`17.5s – 27.5s`)
- **17.5–19.0s** `[CARD]` `RULE TWO`.  
  - VO (`L06_rule2_hdr`): *"Rule two."*
- **19.0–22.5s** `[DIAGRAM]` Minimalist vertical broadcast test bars (7 crisp white bars numbered `1–7`).  
  - VO (`L07_rule2_body`): *"Count the test bars on screen. There should be seven."*
- **22.5–27.5s** `[DIAGRAM + ALERT]` An **8th bar** snaps in, glowing vivid red (`#e51b1b`); wide-open eye icon with `DO NOT BLINK`.  
  - VO continues: *"If you see an eighth bar flashing red, do not blink until the tone returns."*

### Act 04 — Rule 03: Call Sign (`27.5s – 38.0s`)
- **27.5–29.0s** `[CARD]` `RULE THREE`.  
  - VO (`L08_rule3_hdr`): *"Rule three."*
- **29.0–33.0s** `[DIAGRAM]` TV emits speech bubble `CONFIRM RECEIPT` toward lone figure.  
  - VO (`L09_rule3_body`): *"The voice will read your street name and ask you to confirm receipt."*
- **33.0–38.0s** `[RAPID CARDS]` `DO NOT ANSWER` → `DO NOT WHISPER` → `DO NOT THINK IT` (tight 1.3s punch cuts).

### Act 05 — Dead-Air Drop (`38.0s – 45.5s`)
- **38.0–41.5s** `[DEAD AIR]` **Ambience bus completely muted (`-∞ dB`)**. Near-black screen with frozen `03:17` clock and faint phosphor burn.  
  - VO (`L10_deadair_setup`): *"If the screen goes black and the clock freezes at three seventeen—"*
- **41.5–42.8s** `[HOLD]` Pure stillness (`1.3 s` tension pocket). Subtle tracking line sweeps once.
- **42.8–45.5s** `[CARD]` Stark centered text: `NOT YOUR TELEVISION` with single low sub-drop hit.  
  - VO (`L11_deadair_beat`): *"—that was not your television."*

### Act 06 — Reflection & Loop Bridge (`45.5s – 54.0s`)
- **45.5–50.8s** `[DIAGRAM]` Figure stares into dark CRT bezel; inside the glass, a **red silhouette** stares back slightly ahead of the figure's posture.  
  - VO (`L12_loop_end`): *"Check the reflection in the glass. You are still watching."*
- **50.8–54.0s** `[LOOP CUT]` Rapid micro-glitch tear back to `CHANNEL 04` standby dot, bridging cleanly into frame 0.  
  - VO (`L13_loop_bridge`): *"And before you look away—"*

---

## 3. Modular Extended Cut (`extended_cut` profile)
Enable `"active_profile": "extended_cut"` in `cut_sheet.json` to append `compositions/act_bonus_appendix.js` (e.g., *Addendum 04 — Daylight Recovery Protocol* + archival sign-off card).

---

## 4. Audio Bus Specification
- **Dialogue Bus (`dialogue`)**: High-pass `85 Hz`, gentle low-pass `7.2 kHz` (warm broadcast band-limit), soft de-ess notch `-3.0 dB @ 6.4 kHz`, **zero baked noise/hiss**.
- **Ambience Bus (`ambience`)**: Sub-bass drone (`46 Hz` + `69 Hz` slow drift), low-pass rumble (`160 Hz` 2nd-order rolloff), whisper-quiet analog tape bed (`-42 dBFS`, low-pass `1.8 kHz`). Sidechain-ducked `-6.5 dB` under active dialogue. **Hard-muted during dead-air window (`38.0s–45.2s`).**
- **SFX Bus (`sfx`)**: Clean synthesized mechanical relay clicks, low-end rule transition hits, subtle CRT power-on thump, soft `1000 Hz` muted test pip (band-limited, never piercing), final sub-drop.
- **Master Output**: Two-pass FFmpeg `loudnorm` targeting **`-16.0 LUFS`**, True Peak **`≤ -1.5 dBTP`**, `48 kHz / 24-bit` WAV.
