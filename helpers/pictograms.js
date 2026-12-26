/**
 * Minimalist Monochrome SVG Pictogram Library — DEAD CHANNEL 04
 * Palette locked to style reference 2/:
 *   Primary White : #f4f4f0
 *   Danger Red    : #e51b1b (strictly anomaly / ban X / threat reflection)
 *   Amber Accent  : #d4a24c (moon / beacon / clock)
 */

export const COLORS = {
  white: '#f4f4f0',
  dim: '#9a9a95',
  red: '#e51b1b',
  amber: '#d4a24c',
  bg: '#020202',
};

export function svgWrap(inner, viewBox = '0 0 800 500') {
  return `<svg class="picto-svg" viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" fill="none">${inner}</svg>`;
}

export function windowWithMoon(x, y, size = 120) {
  const s = size / 120;
  return `
    <g transform="translate(${x},${y}) scale(${s})">
      <rect x="0" y="0" width="120" height="100" stroke="${COLORS.white}" stroke-width="5" fill="#000"/>
      <line x1="60" y1="0" x2="60" y2="100" stroke="${COLORS.white}" stroke-width="4"/>
      <line x1="0" y1="50" x2="120" y2="50" stroke="${COLORS.white}" stroke-width="4"/>
      <circle cx="88" cy="30" r="18" fill="${COLORS.amber}" class="glow-amber"/>
      <circle cx="96" cy="24" r="15" fill="#000"/>
    </g>
  `;
}

export function stickFigure(x, y, scale = 1, color = COLORS.white, extra = '') {
  return `
    <g transform="translate(${x},${y}) scale(${scale})" ${extra}>
      <circle cx="0" cy="-108" r="22" fill="${color}"/>
      <rect x="-26" y="-80" width="52" height="74" rx="18" fill="${color}"/>
      <rect x="-21" y="-8" width="17" height="62" rx="7" fill="${color}"/>
      <rect x="4" y="-8" width="17" height="62" rx="7" fill="${color}"/>
    </g>
  `;
}

export function crtTv(x, y, scale = 1, screenInner = '', borderColor = COLORS.white) {
  return `
    <g transform="translate(${x},${y}) scale(${scale})">
      <!-- Rabbit-ear antennas -->
      <line x1="-22" y1="-92" x2="-62" y2="-142" stroke="${borderColor}" stroke-width="5" stroke-linecap="round"/>
      <line x1="22" y1="-92" x2="62" y2="-142" stroke="${borderColor}" stroke-width="5" stroke-linecap="round"/>
      <!-- Stand cabinet -->
      <rect x="-112" y="88" width="224" height="58" stroke="${borderColor}" stroke-width="5" fill="#000"/>
      <line x1="-112" y1="116" x2="112" y2="116" stroke="${borderColor}" stroke-width="3"/>
      <circle cx="-6" cy="102" r="4" fill="${borderColor}"/>
      <circle cx="-6" cy="130" r="4" fill="${borderColor}"/>
      <!-- TV body -->
      <rect x="-132" y="-92" width="264" height="176" rx="16" stroke="${borderColor}" stroke-width="6" fill="#050505"/>
      <!-- Inner glass bezel -->
      <rect x="-114" y="-74" width="194" height="140" rx="10" stroke="${borderColor}" stroke-width="3.5" fill="#000"/>
      <!-- Knobs -->
      <circle cx="104" cy="-36" r="11" stroke="${borderColor}" stroke-width="4"/>
      <circle cx="104" cy="0" r="11" stroke="${borderColor}" stroke-width="4"/>
      <line x1="93" y1="32" x2="115" y2="32" stroke="${borderColor}" stroke-width="3"/>
      <line x1="93" y1="44" x2="115" y2="44" stroke="${borderColor}" stroke-width="3"/>
      <line x1="93" y1="56" x2="115" y2="56" stroke="${borderColor}" stroke-width="3"/>
      ${screenInner}
    </g>
  `;
}

export function redX(x, y, size = 140, opacity = 1) {
  const h = size / 2;
  return `
    <g transform="translate(${x},${y})" opacity="${opacity}" class="glow-red">
      <line x1="${-h}" y1="${-h}" x2="${h}" y2="${h}" stroke="${COLORS.red}" stroke-width="18" stroke-linecap="square"/>
      <line x1="${h}" y1="${-h}" x2="${-h}" y2="${h}" stroke="${COLORS.red}" stroke-width="18" stroke-linecap="square"/>
    </g>
  `;
}

export function clockBadge(x, y, label = '03:17', color = COLORS.amber) {
  return `
    <g transform="translate(${x},${y})">
      <rect x="-68" y="-26" width="136" height="52" rx="6" stroke="${COLORS.white}" stroke-width="3.5" fill="#000"/>
      <text x="0" y="10" text-anchor="middle" font-family="Courier New, monospace" font-size="30" font-weight="700" letter-spacing="3" fill="${color}" class="glow-amber">${label}</text>
    </g>
  `;
}

export function ruleBadges(activeIdx = 3, x = 400, y = 390) {
  const boxes = [1, 2, 3].map((n, i) => {
    const bx = x + (i - 1) * 110;
    const isLit = n <= activeIdx;
    return `
      <g transform="translate(${bx},${y})">
        <rect x="-38" y="-38" width="76" height="76" rx="10" fill="${isLit ? COLORS.white : 'transparent'}" stroke="${COLORS.white}" stroke-width="4"/>
        <text x="0" y="16" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="44" font-weight="800" fill="${isLit ? '#000' : COLORS.white}">${n}</text>
      </g>
    `;
  }).join('');
  return boxes;
}

export function testBars(x, y, width = 560, height = 240, showEighthRed = false, blinkOn = true) {
  const count = showEighthRed ? 8 : 7;
  const gap = 14;
  const barW = (width - gap * (count - 1)) / count;
  const startX = x - width / 2;
  const startY = y - height / 2;
  let bars = '';
  for (let i = 0; i < count; i++) {
    const bx = startX + i * (barW + gap);
    const isEighth = i === 7;
    const fill = isEighth ? (blinkOn ? COLORS.red : '#2a0404') : COLORS.white;
    const cls = isEighth && blinkOn ? 'glow-red' : 'glow-white';
    bars += `<rect x="${bx}" y="${startY}" width="${barW}" height="${height}" rx="4" fill="${fill}" class="${cls}"/>`;
    bars += `<text x="${bx + barW / 2}" y="${startY + height + 36}" text-anchor="middle" font-family="Courier New, monospace" font-size="24" font-weight="700" fill="${isEighth ? COLORS.red : COLORS.white}">${i + 1}</text>`;
  }
  return bars;
}

export function eyeIcon(x, y, scale = 1, color = COLORS.white, pupilColor = COLORS.red) {
  return `
    <g transform="translate(${x},${y}) scale(${scale})">
      <path d="M -90 0 Q 0 -64 90 0 Q 0 64 -90 0 Z" stroke="${color}" stroke-width="6" fill="#000"/>
      <circle cx="0" cy="0" r="24" fill="${pupilColor}"/>
      <circle cx="0" cy="0" r="10" fill="#000"/>
    </g>
  `;
}

export function speechBubble(x, y, text = 'CONFIRM RECEIPT', w = 260, h = 76) {
  return `
    <g transform="translate(${x},${y})">
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="38" fill="${COLORS.white}"/>
      <polygon points="-24,${h / 2 - 4} -44,${h / 2 + 24} 6,${h / 2 - 4}" fill="${COLORS.white}"/>
      <text x="0" y="9" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-size="22" font-weight="800" letter-spacing="1.5" fill="#000">${text}</text>
    </g>
  `;
}

export function volumeDial(x, y, angleDeg = -35) {
  return `
    <g transform="translate(${x},${y})">
      <circle cx="0" cy="0" r="78" stroke="${COLORS.white}" stroke-width="6" fill="#000"/>
      <circle cx="0" cy="0" r="56" stroke="${COLORS.dim}" stroke-width="2.5" stroke-dasharray="6 10" fill="none"/>
      <g transform="rotate(${angleDeg})">
        <line x1="0" y1="0" x2="0" y2="-52" stroke="${COLORS.amber}" stroke-width="8" stroke-linecap="round"/>
      </g>
      <text x="0" y="112" text-anchor="middle" font-family="Courier New, monospace" font-size="22" letter-spacing="4" fill="${COLORS.white}">VOLUME</text>
    </g>
  `;
}

export function breathWave(x, y, width = 520, timeSec = 0, flat = false) {
  const pts = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const px = x - width / 2 + u * width;
    const env = Math.sin(u * Math.PI);
    const amp = flat ? 2 : 12 + 46 * (0.5 + 0.5 * Math.sin(timeSec * 2.1));
    const py = y + Math.sin(u * Math.PI * 6 - timeSec * 4.2) * amp * env;
    pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
  }
  return `<polyline points="${pts.join(' ')}" stroke="${flat ? COLORS.dim : COLORS.white}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none" class="glow-white"/>`;
}
