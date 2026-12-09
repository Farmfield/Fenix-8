// Fixed functions and placement; colours follow Main/Accent, with no new settings.
const { toHsl, fromHsl } = require('./render-background.cjs');
const sample = { battery: 89, year: 2026, month: 11, day: 27, second: 5, heart:85 };
const point = (radius, angle) => {
  const a = angle * Math.PI / 180;
  return [240 + radius * Math.sin(a), 240 - radius * Math.cos(a)];
};

function secondsMarkup(accent, second) {
  const cx = 240, cy = 393;
  const p = (radius, angle) => {
    const a = angle * Math.PI / 180;
    return [cx + radius * Math.sin(a), cy - radius * Math.cos(a)];
  };
  const bars = [];
  for (let i = 0; i < 60; i++) {
    const start = i * 6 + .7, end = start + 4.6;
    const shape = `M${p(53,start)} A53 53 0 0 1 ${p(53,end)} L${p(43,end)} A43 43 0 0 0 ${p(43,start)} Z`;
    // Dim amber on the right and cool grey on the left, as on the reference.
    const warmth = (Math.sin((i * 6 + 3) * Math.PI / 180) + 1) / 2;
    const rgb = accent.match(/../g).map(value => parseInt(value,16));
    const grey = [82,94,97];
    const dim = '#' + rgb.map((value,c) => Math.round(grey[c] * (1-warmth) + value * .36 * warmth).toString(16).padStart(2,'0')).join('');
    bars.push(`<path data-second="${i}" d="${shape}" fill="${i < second ? '#' + accent : dim}"/>`);
  }
  return `<g id="fixed-seconds" font-family="Bahnschrift, sans-serif">
    <circle cx="240" cy="394" r="57" fill="#050b0e" opacity=".45"/>
    <circle cx="240" cy="393" r="55" fill="#050a0c" stroke="#122328" stroke-width="1"/>
    ${bars.join('\n')}
    <text x="240" y="378" text-anchor="middle" font-size="23" letter-spacing="1" fill="#bfced0">SEC</text>
    <text x="240" y="420" text-anchor="middle" font-size="40" fill="#${accent}">${second}</text>
  </g>`;
}

function heartMarkup(main, accent, heart) {return require('./meter-art.cjs').heartMarkup(main,accent,heart)}
function fixedMarkup(main, accent, data = sample) {
  if (!Number.isFinite(data.battery) || data.battery < 0 || data.battery > 100) throw new Error('Battery outside 0–100');
  const date = new Date(Date.UTC(data.year, data.month - 1, data.day));
  if (date.getUTCFullYear() !== data.year || date.getUTCMonth() !== data.month - 1 || date.getUTCDate() !== data.day) throw new Error('Invalid date');
  const month = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][data.month - 1];
  const [h, s, l] = toHsl(main);
  const lightMain = fromHsl([h, Math.max(.6, s), Math.max(.7, l)]).slice(1).match(/../g).map(c => parseInt(c,16));
  const accentRgb = accent.match(/../g).map(c => parseInt(c,16));
  const [accentHue, accentSaturation] = toHsl(accent);
  const warmMid = fromHsl([(accentHue + .055) % 1, accentSaturation * .55, .7]).slice(1).match(/../g).map(c => parseInt(c,16));
  const bars = [];
  const barGradients = [];
  const darkMain = main.match(/../g).map(c => parseInt(c,16) * .68);
  const count = 33;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1), angle = -40 + 80 * t;
    const [x,y] = point(230, angle);
    const from = t < .5 ? lightMain : warmMid, to = t < .5 ? warmMid : accentRgb;
    const blend = t < .5 ? t * 2 : (t - .5) * 2;
    const rgb = from.map((value,c) => value + (to[c] - value) * blend);
    const dark = darkMain.map((value,c) => value * (1-t) + accentRgb[c] * .68 * t);
    const hex = brightness => '#' + rgb.map(value => Math.round(value * brightness).toString(16).padStart(2,'0')).join('');
    const darkHex = '#' + dark.map(value => Math.round(value).toString(16).padStart(2,'0')).join('');
    barGradients.push(`<linearGradient id="battery-bar-${i}" x1="0" y1="-10" x2="0" y2="10" gradientUnits="userSpaceOnUse"><stop stop-color="${darkHex}"/><stop offset=".55" stop-color="${hex(1)}"/><stop offset="1" stop-color="${hex(.9)}"/></linearGradient>`);
    const fraction = Math.max(0, Math.min(1, data.battery / 100 * count - i));
    // Straight, separated radial bars: no wedge outlines or continuous track.
    bars.push(`<g transform="translate(${x} ${y}) rotate(${angle})"><rect x="-3.3" y="-10" width="6.6" height="20" fill="${hex(.44)}"/>${fraction > 0 ? `<rect x="-3.3" y="-10" width="${6.6 * fraction}" height="20" fill="url(#battery-bar-${i})"/>` : ''}</g>`);
  }
  const weekdays = ['S','M','T','W','T','F','S'].map((label, index) => {
    const angle = -32 + index * 64 / 6, a = angle * Math.PI / 180;
    // Baseline offset places the outer letter edges at the battery's r233 rim.
    const x = 240 + 227 * Math.sin(a), y = 240 + 227 * Math.cos(a);
    const active = index === date.getUTCDay();
    return `<text transform="translate(${x} ${y}) rotate(${-angle})" y="6" text-anchor="middle" font-size="22" font-weight="700" fill="${active ? '#' + accent : '#9caeb2'}" opacity="${active ? 1 : .8}">${label}</text>`;
  });
  return `<defs>
    ${barGradients.join('\n')}
    <clipPath id="battery-field-clip"><path d="M80 61.1146 A240 240 0 0 1 400 61.1146 L346 116 H134 Z"/></clipPath>
    <filter id="battery-edge-shadow" x="50" y="-10" width="380" height="110" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="2"/></filter>
  </defs>
  <g id="fixed-battery" font-family="Bahnschrift, sans-serif">
    <g clip-path="url(#battery-field-clip)">
    ${bars.join('\n')}
    <path d="M${point(239,-41.81)} A239 239 0 0 1 ${point(239,41.81)}" fill="none" stroke="#010709" stroke-width="10" opacity=".95" filter="url(#battery-edge-shadow)"/>
    </g>
    <g transform="translate(0 10)" fill="#${accent}"><rect x="188" y="41" width="27" height="17" rx="1" fill="none" stroke="#${accent}" stroke-width="1.6"/><rect x="190.5" y="43.5" width="${22 * data.battery / 100}" height="12" rx=".4"/><rect x="217" y="46" width="2.5" height="7"/></g>
    <text x="231" y="71" font-size="30" letter-spacing="1" fill="#${accent}">${Math.round(data.battery)}%</text>
  </g>
  ${heartMarkup(main, accent, data.heart ?? sample.heart)}
  <g id="fixed-date" font-family="Bahnschrift, sans-serif">
    <text x="149" y="405" text-anchor="middle" font-size="27" letter-spacing="2" fill="#bfced0">${month}</text>
    <text x="323" y="405" text-anchor="middle" font-size="27" letter-spacing="2" fill="#bfced0">${data.day}</text>
    <g id="weekdays-sunday-first">${weekdays.join('\n')}</g>
  </g>`;
}
module.exports = { fixedMarkup, secondsMarkup, heartMarkup, sample };
