import {
  COLORS,
  svgWrap,
  windowWithMoon,
  clockBadge,
} from '../helpers/pictograms.js';

/**
 * Optional Modular Bonus Act — Extended Cut Profile Only (54.0s – 68.0s)
 * Activate by switching "active_profile": "extended_cut" in cut_sheet.json.
 */
export function render(localT) {
  if (localT < 4.5) {
    return {
      mode: 'card',
      cardKicker: 'EXTENDED CUT APPENDIX',
      cardTitle: 'ADDENDUM 04',
      cardSub: 'DAYLIGHT RECOVERY PROTOCOL',
      glitchBoost: localT < 0.25 ? 0.45 : 0.0,
    };
  }
  const svg = svgWrap(`
    ${windowWithMoon(340, 120, 120)}
    ${clockBadge(400, 315, '06:00', COLORS.white)}
  `);
  return {
    mode: 'diagram',
    svg,
    caption: 'DO NOT UNPLUG THE RECEIVER<br/>BEFORE SUNRISE.',
    glitchBoost: 0.0,
  };
}
