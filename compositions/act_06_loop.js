import {
  COLORS,
  svgWrap,
  crtTv,
  stickFigure,
} from '../helpers/pictograms.js';

/**
 * Act 06 — Reflection & Loop Bridge (45.5s – 54.0s)
 */
export function render(localT) {
  // Shot A: 0.0 – 5.5s — Figure stares into dark CRT glass; RED silhouette watches back
  if (localT < 5.5) {
    const lean = Math.min(1, localT / 3.8);
    const redOpacity = 0.25 + lean * 0.72;
    const svg = svgWrap(`
      ${crtTv(310, 245, 1.15, `
        <g opacity="${redOpacity.toFixed(2)}" class="glow-red">
          <circle cx="-17" cy="-16" r="21" fill="${COLORS.red}"/>
          <rect x="-42" y="8" width="50" height="58" rx="16" fill="${COLORS.red}"/>
          <circle cx="-24" cy="-19" r="3.5" fill="#000"/>
          <circle cx="-10" cy="-19" r="3.5" fill="#000"/>
        </g>
      `)}
      ${stickFigure(605 - lean * 24, 345, 1.05, COLORS.white)}
      <line x1="60" y1="414" x2="740" y2="414" stroke="${COLORS.dim}" stroke-width="2" opacity="0.4"/>
    `);

    return {
      mode: 'diagram',
      svg,
      caption: localT < 3.0
        ? 'CHECK THE REFLECTION<br/>IN THE GLASS.'
        : 'YOU ARE <span class="accent-red">STILL WATCHING.</span>',
      glitchBoost: localT > 3.0 && localT < 3.16 ? 0.45 : 0.0,
    };
  }

  // Shot B: 5.5 – 8.5s — Seamless loop bridge back to Frame 0
  return {
    mode: 'card',
    cardKicker: 'CHANNEL 04 STANDBY',
    cardTitle: 'BEFORE YOU<br/>LOOK AWAY—',
    cardSub: `<span style="color:${COLORS.amber}">●</span> &nbsp;RE-ARMING 03:17`,
    glitchBoost: localT > 7.9 ? 0.85 : 0.12,
  };
}
