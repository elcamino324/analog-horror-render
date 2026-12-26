import {
  COLORS,
  svgWrap,
  volumeDial,
  redX,
  breathWave,
  stickFigure,
} from '../helpers/pictograms.js';

/**
 * Act 02 — Rule 01: Volume Calibration (8.2s – 17.5s)
 */
export function render(localT, globalT) {
  // Shot A: 0.0 – 1.8s — Rule card
  if (localT < 1.8) {
    return {
      mode: 'card',
      cardKicker: 'DIRECTIVE 01 / 03',
      cardTitle: 'RULE ONE',
      cardSub: 'AUDIO CALIBRATION',
      glitchBoost: localT < 0.2 ? 0.5 : 0.0,
    };
  }

  // Shot B: 1.8 – 5.3s — Do not touch the volume
  if (localT < 5.3) {
    const angle = -35 + Math.sin(localT * 1.4) * 8;
    const svg = svgWrap(`
      ${volumeDial(400, 215, angle)}
      ${redX(400, 215, 185, 0.95)}
      <line x1="160" y1="380" x2="640" y2="380" stroke="${COLORS.dim}" stroke-width="2" opacity="0.4"/>
    `);
    return {
      mode: 'diagram',
      svg,
      caption: 'DO NOT TOUCH THE VOLUME',
      glitchBoost: 0.0,
    };
  }

  // Shot C: 5.3 – 9.3s — Room goes silent -> calibrating to your breathing
  const isFlat = localT < 6.9;
  const svg = svgWrap(`
    ${stickFigure(165, 315, 0.95, COLORS.white)}
    <polygon points="225,220 270,210 270,230" fill="${COLORS.dim}" opacity="0.5"/>
    ${breathWave(495, 220, 400, globalT, isFlat)}
    <text x="495" y="315" text-anchor="middle" font-family="Courier New, monospace" font-size="22" letter-spacing="4" fill="${isFlat ? COLORS.dim : COLORS.amber}">${isFlat ? 'ROOM SILENCE DETECTED' : 'SYNCING BREATH INPUT'}</text>
  `);

  return {
    mode: 'diagram',
    svg,
    caption: isFlat
      ? 'IF THE ROOM GOES SILENT,<br/>IT IS NOT BROKEN.'
      : 'IT IS CALIBRATING TO<br/>YOUR BREATHING.',
    glitchBoost: localT > 5.3 && localT < 5.45 ? 0.3 : 0.0,
  };
}
