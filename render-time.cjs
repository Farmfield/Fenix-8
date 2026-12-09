const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const layout = require('./time-layout.json');
const { fixedMarkup } = require('./fixed-complications.cjs');
const { loadWeatherIcons, sideMarkup } = require('./side-complications.cjs');
const { cornerMarkup } = require('./corner-complications.cjs');

const shade = (hex, brightness, whiteMix = 0) => '#' + hex.match(/../g)
  .map(channel => {
    const value = parseInt(channel, 16) * brightness;
    return Math.round(value + (255 - value) * whiteMix).toString(16).padStart(2, '0');
  }).join('');

function saturate(hex, factor) {
  const channels = hex.slice(1).match(/../g).map(value => parseInt(value, 16));
  const high = Math.max(...channels), low = Math.min(...channels);
  if (high === low) return hex;
  const scale = Math.min(factor, high / (high - low));
  return '#' + channels.map(value => Math.round(high - (high - value) * scale).toString(16).padStart(2, '0')).join('');
}

async function loadGlyphs(font) {
  return Promise.all(font.widths.map(async (_, digit) => {
    if (font.key === 'infocal') {
      const shape=require('./source/fenix-digits.cjs');
      return {viewBox:shape.metrics.viewBox.join(' '),body:shape(digit)};
    }
    const svg = await fs.readFile(path.join(__dirname, 'source-fonts', 'balance2', `${digit}.svg`), 'utf8');
    const viewBox = /viewBox="([^"]+)"/.exec(svg)[1];
    // Classic uses 6px strokes in this font; retain its three-line artwork.
    const body = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
      .replace(/<title>.*?<\/title>/, '').replace('stroke-width="4.8"', 'stroke-width="6"');
    return { viewBox, body };
  }));
}

function timeMarkup(font, glyphs, time, mainColour, accentColour) {
  if (!/^\d{2}:\d{2}$/.test(time)) throw new Error('Time must be HH:MM');
  const pairs = time.split(':');
  if (Number(pairs[0]) > 23 || Number(pairs[1]) > 59) throw new Error('Time outside 24-hour range');
  const definitions = [], digits = [];
  const tilt = Math.tan(layout.gradient.angleDegreesFromVertical * Math.PI / 180) * font.height;
  pairs.forEach((pair, row) => {
    const colour = row === 0 ? mainColour : accentColour;
    const y = font.rowYs[row], gradient = `time-gradient-${row}`;
    let highlight = shade(colour, layout.gradient.topBrightness, layout.gradient.topWhiteMix);
    if (row === 1) highlight = saturate(highlight, layout.gradient.accentHighlightSaturationBoost);
    else highlight = '#'+layout.gradient.hourGreyTop;
    const bottom = row === 0 ? '#'+layout.gradient.hourGreyBottom : shade(colour, layout.gradient.bottomBrightness);
    // One gradient per row gives a continuous diagonal across both digits.
    definitions.push(`<linearGradient id="${gradient}" gradientUnits="userSpaceOnUse" x1="${layout.centreX - tilt / 2}" y1="${y + font.height}" x2="${layout.centreX + tilt / 2}" y2="${y}"><stop stop-color="${bottom}"/><stop offset="1" stop-color="${highlight}"/></linearGradient>`);
    const widths = [...pair].map(digit => font.widths[Number(digit)]);
    [...pair].forEach((value, column) => {
      const digit = Number(value), glyph = glyphs[digit], width = widths[column];
      const x = layout.columnCentres[column] - width / 2;
      const id = `time-mask-${row}-${column}`;
      const glyphBody = glyph.body && glyph.body.replaceAll(`fenix-weight-${digit}`, `${id}-weight`).replaceAll(`fenix-adjust-${digit}`, `${id}-adjust`);
      const shape = glyph.bitmap
        ? `<image x="${x}" y="${y}" width="${width}" height="${font.height}" preserveAspectRatio="none" href="data:image/png;base64,${glyph.bitmap}"/>`
        : `<svg x="${x}" y="${y}" width="${width}" height="${font.height}" viewBox="${glyph.viewBox}" preserveAspectRatio="none">${glyphBody}</svg>`;
      definitions.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${width}" height="${font.height}">${shape}</mask>`);
      digits.push(`<rect x="${x}" y="${y}" width="${width}" height="${font.height}" fill="url(#${gradient})" mask="url(#${id})"/>`);
    });
  });
  return `<defs>${definitions.join('\n')}</defs>\n<g id="time-${font.key}">${digits.join('\n')}</g>`;
}

async function main() {
  const settings = JSON.parse(await fs.readFile(path.join(__dirname, 'settings-baseline.json'), 'utf8'));
  const mainColour = settings.rows.find(row => row.key === 'mainColour').default;
  const accentColour = settings.rows.find(row => row.key === 'accentColour').default;
  const background = await fs.readFile(path.join(__dirname, 'background.svg'), 'utf8');
  const reviewTiles = [];
  const weatherIcons = await loadWeatherIcons();
  for (const [index, font] of layout.fonts.entries()) {
    const glyphs = await loadGlyphs(font);
    const markup = timeMarkup(font, glyphs, layout.sampleTime, mainColour, accentColour);
    const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480"><title>Fenix 8 ${font.name} time</title>${markup}</svg>`;
    const face = background.replace(/<title>.*?<\/title>/, `<title>Fenix 8 — ${font.name} — ${layout.sampleTime}</title>`)
      .replace(/<desc>.*?<\/desc>/, '<desc>Stacked time, top battery meter, seconds dial flanked by month and day, Sunday-first weekdays, left weather-range circle and right step-goal circle. Preview uses sample data.</desc>')
      .replace(/<\/svg>\s*$/, `${markup}\n${fixedMarkup(mainColour, accentColour)}\n${sideMarkup(mainColour, accentColour, weatherIcons)}\n${cornerMarkup(accentColour)}\n</svg>\n`);
    await fs.writeFile(path.join(__dirname, `time-${font.key}.svg`), overlay);
    await fs.writeFile(path.join(__dirname, `face-${font.key}.svg`), face);
    const png = await sharp(Buffer.from(face), { density: 288 }).resize(480, 480).png().toBuffer();
    await fs.writeFile(path.join(__dirname, `time-${font.key}-preview.png`), png);
    const label = `<svg width="500" height="40"><text x="250" y="27" fill="#ddd" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="20">${font.name}</text></svg>`;
    reviewTiles.push({ input: Buffer.from(label), left: index * 500, top: 0 });
    reviewTiles.push({ input: png, left: index * 500 + 10, top: 44 });
  }
  await sharp({ create: { width: 1000, height: 534, channels: 4, background: '#151719' } })
    .composite(reviewTiles).png().toFile(path.join(__dirname, 'time-fonts-preview.png'));
  console.log(`Rendered both Classic font options at ${layout.sampleTime}: neutral grey hours, Accent minutes, 10-degree gradient.`);
}

module.exports = { loadGlyphs, timeMarkup };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
