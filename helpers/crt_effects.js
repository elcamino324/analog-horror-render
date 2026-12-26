/**
 * CRT / VHS Overlay Engine — DEAD CHANNEL 04
 * Deterministic from timeSec so preview playback and headless frame renders match exactly.
 * Tuned to match style reference 2/: pure void black, whisper-soft scanlines,
 * rare crisp horizontal tracking lines near top/bottom edges, and tiny dust specks.
 */

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Returns a subtle horizontal tracking offset in pixels for the main stage.
 * Usually 0; spikes briefly on designated transition/glitch moments.
 */
export function getTrackingJitter(timeSec, deadAirWindows = []) {
  for (const w of deadAirWindows) {
    if (timeSec >= w.start && timeSec <= w.end) {
      // Near-total stillness during dead air except a single quiet slip
      if (Math.abs(timeSec - (w.start + 3.6)) < 0.08) return 8;
      return 0;
    }
  }
  const hitTimes = [3.2, 8.2, 17.5, 23.0, 27.5, 33.4, 35.1, 36.5, 51.05, 53.55];
  for (const ht of hitTimes) {
    const dt = timeSec - ht;
    if (dt >= 0 && dt < 0.14) {
      const f = Math.floor(timeSec * 30);
      return (hash(f * 13.7) - 0.5) * 26 * (1 - dt / 0.14);
    }
  }
  return 0;
}

/**
 * Draws the subtle VHS tracking bars, dust specks, scanlines, and vignette
 * onto a 1080x1920 overlay <canvas>.
 */
export function renderCrtOverlay(ctx, width, height, timeSec, opts = {}) {
  const { deadAir = false, glitchBoost = 0 } = opts;
  const frame = Math.floor(timeSec * 30);

  ctx.clearRect(0, 0, width, height);

  // 1. Subtle horizontal tracking streaks near bottom/top edges (signature of style reference 2)
  const streakBaseCount = deadAir ? 1 : 6;
  const streakCount = streakBaseCount + Math.round(glitchBoost * 10);
  ctx.save();
  for (let i = 0; i < streakCount; i++) {
    const r = hash(frame * 19.3 + i * 7.1);
    if (!deadAir && r < 0.35 && glitchBoost < 0.2) continue;

    // Place predominantly in lower or upper 22% bands (like Download (52)–(55))
    const inBottom = hash(frame * 3.1 + i * 11.9) > 0.35;
    const bandY = inBottom
      ? height * (0.72 + hash(frame * 5.7 + i * 2.3) * 0.22)
      : height * (0.04 + hash(frame * 4.3 + i * 9.7) * 0.18);
    const lineW = 36 + hash(frame * 8.9 + i * 5.1) * (240 + glitchBoost * 360);
    const lineX = hash(frame * 2.9 + i * 17.3) * (width - lineW);
    const alpha = (deadAir ? 0.12 : 0.22 + glitchBoost * 0.32) * (0.5 + 0.5 * hash(frame + i));

    ctx.fillStyle = `rgba(244, 244, 240, ${alpha.toFixed(3)})`;
    ctx.fillRect(lineX, Math.round(bandY), lineW, i % 3 === 0 ? 3 : 2);
  }
  ctx.restore();

  // 2. Sparse VHS film dust specks (deterministic per frame)
  const speckCount = deadAir ? 2 : 5;
  ctx.save();
  for (let i = 0; i < speckCount; i++) {
    if (hash(frame * 23.1 + i * 31.7) < 0.45) continue;
    const sx = hash(frame * 41.3 + i * 13.3) * width;
    const sy = hash(frame * 29.7 + i * 19.1) * height;
    const sr = 1.4 + hash(frame * 7.7 + i * 3.1) * 2.6;
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.22 + hash(frame + i * 5) * 0.38).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Very subtle horizontal CRT scanlines
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 1.5);
  }
  ctx.restore();

  // 4. Slow subtle rolling phosphor refresh bar
  const rollY = ((timeSec * 115) % (height + 260)) - 130;
  const grad = ctx.createLinearGradient(0, rollY - 70, 0, rollY + 70);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.5, deadAir ? 'rgba(255,255,255,0.012)' : 'rgba(255,255,255,0.032)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, rollY - 70, width, 140);

  // 5. Soft CRT tube vignette
  const vig = ctx.createRadialGradient(
    width * 0.5, height * 0.48, height * 0.24,
    width * 0.5, height * 0.5, height * 0.68
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}
