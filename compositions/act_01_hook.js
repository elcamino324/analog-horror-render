import {
  COLORS,
  svgWrap,
  crtTv,
  windowWithMoon,
  stickFigure,
  clockBadge,
  redX,
  ruleBadges,
} from '../helpers/pictograms.js';

/**
 * Act 01 — Hook & Directive (0.0s – 8.2s)
 */
export function render(localT, globalT) {
  // Shot A: 0.0 – 3.5s — Bedroom / CRT TV powers on at 03:17
  if (localT < 3.5) {
    const powerOn = localT > 0.35;
    const screenGlow = powerOn
      ? `<rect x="-104" y="-64" width="174" height="120" rx="6" fill="#0d0d0b"/>
         <line x1="-88" y1="-22" x2="54" y2="-22" stroke="${COLORS.white}" stroke-width="3" opacity="0.65"/>
         <line x1="-88" y1="-4" x2="22" y2="-4" stroke="${COLORS.white}" stroke-width="3" opacity="0.45"/>
         <circle cx="-17" cy="24" r="10" fill="${COLORS.amber}" class="glow-amber"/>`
      : `<line x1="-60" y1="-4" x2="26" y2="-4" stroke="${COLORS.white}" stroke-width="3" opacity="0.8"/>`;

    const svg = svgWrap(`
      ${windowWithMoon(495, 58, 128)}
      ${clockBadge(640, 290, '03:17', COLORS.amber)}
      ${crtTv(265, 255, 1.0, screenGlow)}
      ${stickFigure(540, 345, 0.92, COLORS.white)}
      <line x1="60" y1="408" x2="740" y2="408" stroke="${COLORS.dim}" stroke-width="2" opacity="0.45"/>
    `);

    return {
      mode: 'diagram',
      svg,
      caption: 'IF YOUR TELEVISION POWERS ON<br/>AT <span class="accent-amber">03:17 AM</span>',
      glitchBoost: localT < 0.25 ? 0.55 : 0.0,
    };
  }

  // Shot B: 3.5 – 5.1s — High-contrast broadcast card: CHANNEL 04
  if (localT < 5.1) {
    const pulse = Math.sin(globalT * 6) > 0 ? 1 : 0.7;
    return {
      mode: 'card',
      cardKicker: 'EMERGENCY BROADCAST DIRECTIVE',
      cardTitle: 'CHANNEL 04',
      cardSub: `<span style="opacity:${pulse}; color:${COLORS.amber}">●</span> &nbsp;UNSCHEDULED TRANSMISSION`,
      glitchBoost: localT < 3.75 ? 0.6 : 0.08,
    };
  }

  // Shot C: 5.1 – 9.4s — Do not turn it off + [1][2][3]
  const activeCount = Math.min(3, Math.floor((localT - 5.1) / 0.6) + 1);
  const svg = svgWrap(`
    ${crtTv(400, 175, 0.92, `
      <text x="-17" y="8" text-anchor="middle" font-family="Courier New, monospace" font-size="38" font-weight="700" fill="${COLORS.white}" class="glow-white">CH 04</text>
    `)}
    ${redX(400, 175, 175, localT > 5.3 ? 0.96 : 0)}
    ${ruleBadges(activeCount, 400, 392)}
  `);

  return {
    mode: 'diagram',
    svg,
    caption: 'DO NOT TURN IT OFF.<br/>FOLLOW THESE THREE RULES.',
    glitchBoost: localT < 5.3 ? 0.35 : 0.0,
  };
}
