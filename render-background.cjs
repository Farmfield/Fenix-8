const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

function toHsl(hex) {
  const [r, g, b] = hex.replace(/^#/, '').match(/../g).map(value => parseInt(value, 16) / 255);
  const high = Math.max(r, g, b), low = Math.min(r, g, b);
  const delta = high - low, lightness = (high + low) / 2;
  if (delta === 0) return [0, 0, lightness];
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  const hue = high === r ? ((g - b) / delta) % 6 : high === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return [(hue / 6 + 1) % 1, saturation, lightness];
}

function fromHsl([h, s, l]) {
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const x = chroma * (1 - Math.abs((h * 6) % 2 - 1));
  const m = l - chroma / 2;
  const channels = h < 1 / 6 ? [chroma, x, 0] : h < 2 / 6 ? [x, chroma, 0] : h < 3 / 6 ? [0, chroma, x] : h < 4 / 6 ? [0, x, chroma] : h < 5 / 6 ? [x, 0, chroma] : [chroma, 0, x];
  return '#' + channels.map(value => Math.round((value + m) * 255).toString(16).padStart(2, '0')).join('');
}

function themedSvg(template, mainColour, baseColour = null) {
  const [, referenceSaturation, referenceLightness] = toHsl('246b83');
  const [hue, saturation, lightness] = toHsl(mainColour);
  const [baseHue,baseSaturation,baseLightness] = toHsl(baseColour || mainColour);
  // Keep the approved light/dark relationships. All paint now shares Main's
  // hue; the dark surfaces retain a restrained tint instead of a fixed grey.
  const svg = template.replace(/#[0-9a-f]{6}\b/gi, colour => {
    const [, sampleSaturation, sampleLightness] = toHsl(colour);
    const saturationFactor = Math.min(1, 0.25 + 0.75 * sampleSaturation / referenceSaturation);
    const lit = Math.max(0,Math.min(1,(sampleSaturation-.15)/.3));
    const mainPaint = fromHsl([
      hue,
      saturation * saturationFactor,
      Math.min(0.85, lightness * sampleLightness / referenceLightness),
    ]);
    const basePaint = fromHsl([baseHue,baseSaturation*saturationFactor,Math.min(.85,baseLightness*sampleLightness/referenceLightness)]);
    const a=mainPaint.slice(1).match(/../g),b=basePaint.slice(1).match(/../g);
    // Restore the lit Main surfaces; retain the approved half-dark base.
    return '#' + a.map((channel,i)=>Math.round(parseInt(channel,16)*lit + parseInt(b[i],16)*.5*(1-lit)).toString(16).padStart(2,'0')).join('');
  });
  return svg
    .replace('<title>Fenix 8 background foundation</title>', `<title>Fenix 8 background foundation — Main #${mainColour}</title>`)
    .replace('Edge-to-edge blue and charcoal dial', 'Edge-to-edge dial shaded from the selected Main colour');
}

async function render(svg, size, output) {
  // Supersampling keeps diagonal boundaries and soft shadows clean.
  await sharp(Buffer.from(svg), { density: 288 }).resize(size, size).png().toFile(output);
}

async function main() {
  const source = path.join(__dirname, 'source', 'background-template.svg');
  const template = await fs.readFile(source, 'utf8');
  const settings = JSON.parse(await fs.readFile(path.join(__dirname, 'settings-baseline.json'), 'utf8'));
  const mainSetting = settings.rows.find(row => row.key === 'mainColour');
  const defaultIndex = mainSetting.choices.findIndex(choice => choice.hex === mainSetting.default);
  if (defaultIndex < 0) throw new Error('Main default is absent from its choices');

  const themeDirectory = path.join(__dirname, 'assets', 'active-max', 'theme');
  const output = path.join(__dirname, 'assets', 'active-max', 'background.png');
  const preview = path.join(__dirname, 'background-preview.png');
  await fs.mkdir(themeDirectory, { recursive: true });
  const themes = [];
  for (const [index, choice] of mainSetting.choices.entries()) {
    if (!/^[0-9a-f]{6}$/i.test(choice.hex)) throw new Error('Invalid Main colour');
    const asset = `theme/background-${index}.png`;
    const svg = themedSvg(template, choice.hex);
    await render(svg, 480, path.join(__dirname, 'assets', 'active-max', asset));
    themes.push({ index, name: choice.name, mainColour: choice.hex, asset });
    if (index === defaultIndex) {
      await fs.writeFile(path.join(__dirname, 'background.svg'), svg);
      await render(svg, 960, preview);
    }
  }
  await fs.copyFile(path.join(themeDirectory, `background-${defaultIndex}.png`), output);
  await fs.writeFile(path.join(__dirname, 'background-themes.json'), JSON.stringify({
    setting: 'mainColour', defaultIndex, defaultMainColour: mainSetting.default, themes,
  }, null, 2) + '\n');

  // A review sheet checks the shading across every existing Main choice.
  const cellWidth = 180, cellHeight = 204, columns = 5;
  const tiles = [];
  for (const theme of themes) {
    const x = (theme.index % columns) * cellWidth, y = Math.floor(theme.index / columns) * cellHeight;
    const image = await sharp(path.join(__dirname, 'assets', 'active-max', theme.asset)).resize(160, 160).png().toBuffer();
    const label = `<svg width="180" height="30"><text x="90" y="21" text-anchor="middle" fill="#ddd" font-family="Segoe UI, sans-serif" font-size="14">${theme.name}${theme.index === defaultIndex ? ' (default)' : ''}</text></svg>`;
    tiles.push({ input: image, left: x + 10, top: y + 6 });
    tiles.push({ input: Buffer.from(label), left: x, top: y + 168 });
  }
  await sharp({ create: { width: columns * cellWidth, height: Math.ceil(themes.length / columns) * cellHeight, channels: 4, background: '#151719' } })
    .composite(tiles).png().toFile(path.join(__dirname, 'background-colours-preview.png'));

  const { data, info } = await sharp(output).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alphaAt = (x, y) => data[(y * info.width + x) * info.channels + 3];
  if (info.width !== 480 || info.height !== 480 || alphaAt(240, 240) !== 255 || alphaAt(0, 0) !== 0) {
    throw new Error('Unexpected background size or circular transparency');
  }
  console.log(`Rendered ${themes.length} Main colour backgrounds; default ${mainSetting.choices[defaultIndex].name} #${mainSetting.default}.`);
}

module.exports = { toHsl, fromHsl, themedSvg };
if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
