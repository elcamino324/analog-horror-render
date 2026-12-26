import {
  COLORS,
  svgWrap,
  crtTv,
  stickFigure,
  speechBubble,
} from '../helpers/pictograms.js';

/**
 * Act 04 — Rule 03: Call Sign (27.5s – 38.0s)
 */
export function render(localT) {
  // Shot A: 0.0 – 1.6s — Rule card
  if (localT < 1.6) {
    return {
      mode: 'card',
      cardKicker: 'DIRECTIVE 03 / 03',
      cardTitle: 'RULE THREE',
      cardSub: 'CALL SIGN PROTOCOL',
      glitchBoost: localT < 0.2 ? 0.5 : 0.0,
    };
  }

  // Shot B: 1.6 – 5.9s — TV speaks "CONFIRM RECEIPT" to lone figure
  if (localT < 5.9) {
    const svg = svgWrap(`
      ${crtTv(245, 255, 0.92, `
        <circle cx="-17" cy="-4" r="32" stroke="${COLORS.white}" stroke-width="4" fill="none"/>
        <circle cx="-17" cy="-4" r="14" fill="${COLORS.white}"/>
      `)}
      ${speechBubble(425, 118, 'CONFIRM RECEIPT', 278, 74)}
      ${stickFigure(585, 330, 0.95, COLORS.white)}
      <line x1="60" y1="398" x2="740" y2="398" stroke="${COLORS.dim}" stroke-width="2" opacity="0.4"/>
    `);
    return {
      mode: 'diagram',
      svg,
      caption: 'THE VOICE WILL READ YOUR STREET<br/>AND ASK YOU TO CONFIRM.',
      glitchBoost: 0.0,
    };
  }

  // Rapid punch cards (mirrors style reference 2/ quick emphasis cuts)
  if (localT < 7.6) {
    return {
      mode: 'card',
      cardKicker: '',
      cardTitle: 'DO NOT ANSWER',
      cardSub: '',
      titleColor: COLORS.red,
      glitchBoost: localT < 6.08 ? 0.45 : 0.0,
    };
  }
  if (localT < 9.0) {
    return {
      mode: 'card',
      cardKicker: '',
      cardTitle: 'DO NOT WHISPER',
      cardSub: '',
      titleColor: COLORS.white,
      glitchBoost: localT < 7.78 ? 0.45 : 0.0,
    };
  }
  return {
    mode: 'card',
    cardKicker: '',
    cardTitle: 'DO NOT THINK IT',
    cardSub: '',
    titleColor: COLORS.red,
    glitchBoost: localT < 9.18 ? 0.55 : 0.0,
  };
}
