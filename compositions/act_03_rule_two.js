import {
  COLORS,
  svgWrap,
  testBars,
  eyeIcon,
} from '../helpers/pictograms.js';

/**
 * Act 03 — Rule 02: Test Bar Anomaly (17.5s – 27.5s)
 */
export function render(localT, globalT) {
  // Shot A: 0.0 – 1.6s — Rule card
  if (localT < 1.6) {
    return {
      mode: 'card',
      cardKicker: 'DIRECTIVE 02 / 03',
      cardTitle: 'RULE TWO',
      cardSub: 'VISUAL INTEGRITY CHECK',
      glitchBoost: localT < 0.2 ? 0.5 : 0.0,
    };
  }

  // Shot B: 1.6 – 5.5s — Seven normal white test bars
  if (localT < 5.5) {
    const svg = svgWrap(`
      ${testBars(400, 225, 560, 230, false, false)}
      <text x="400" y="62" text-anchor="middle" font-family="Courier New, monospace" font-size="22" letter-spacing="5" fill="${COLORS.dim}">STANDARD PATTERN : 7 BARS</text>
    `);
    return {
      mode: 'diagram',
      svg,
      caption: 'COUNT THE TEST BARS ON SCREEN.<br/>THERE SHOULD BE SEVEN.',
      glitchBoost: 0.0,
    };
  }

  // Shot C: 5.5 – 10.0s — 8th bar flashes vivid red + eye icon
  const blinkOn = Math.floor(globalT * 4.5) % 2 === 0;
  const svg = svgWrap(`
    ${testBars(400, 178, 610, 185, true, blinkOn)}
    ${eyeIcon(400, 388, 0.85, COLORS.white, blinkOn ? COLORS.red : COLORS.white)}
    <text x="400" y="472" text-anchor="middle" font-family="Courier New, monospace" font-size="22" letter-spacing="5" fill="${COLORS.red}" class="glow-red">ANOMALY: BAR 08</text>
  `);
  return {
    mode: 'diagram',
    svg,
    caption: 'IF AN <span class="accent-red">EIGHTH BAR</span> FLASHES RED,<br/>DO NOT BLINK.',
    glitchBoost: localT < 5.75 ? 0.65 : 0.12,
  };
}
