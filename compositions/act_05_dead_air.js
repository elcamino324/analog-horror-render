import {
  COLORS,
  svgWrap,
  clockBadge,
} from '../helpers/pictograms.js';

/**
 * Act 05 — Dead-Air Drop (38.0s – 45.5s)
 * Ambience bus is HARD-MUTED from 38.0s to 45.2s in cut_sheet.json.
 */
export function render(localT) {
  // 0.0 – 3.5s — Frozen 03:17 clock in near-total darkness
  if (localT < 3.5) {
    const svg = svgWrap(`
      <g opacity="0.9">
        ${clockBadge(400, 235, '03:17', COLORS.white)}
      </g>
    `);
    return {
      mode: 'deadair',
      svg,
      caption: 'IF THE CLOCK FREEZES AT 03:17',
      glitchBoost: 0.0,
    };
  }

  // 3.5 – 4.8s — Pure dead-air tension hold
  if (localT < 4.8) {
    return {
      mode: 'deadair',
      svg: '',
      caption: '',
      glitchBoost: 0.0,
    };
  }

  // 4.8 – 7.5s — Reveal card on sub-drop
  return {
    mode: 'card',
    cardKicker: 'TRANSMISSION SOURCE ERROR',
    cardTitle: 'NOT YOUR<br/>TELEVISION',
    cardSub: '',
    titleColor: COLORS.white,
    glitchBoost: localT < 5.0 ? 0.45 : 0.0,
  };
}
