const fs = require('node:fs/promises');
const path = require('node:path');
const { toHsl, fromHsl } = require('./render-background.cjs');

const sample = { temperature: -2, low: -4, high: -1, weatherIndex: 0, steps: 3081, stepGoal: 8000 };
const clamp = value => Math.max(0, Math.min(1, value));
const valid = value => typeof value === 'number' && Number.isFinite(value);
function temperatureProgress(current, low, high) {
  return valid(current) && valid(low) && valid(high) && high > low ? clamp((current - low) / (high - low)) : null;
}
function stepsProgress(current, goal) {
  return valid(current) && current >= 0 && valid(goal) && goal > 0 ? clamp(current / goal) : null;
}
const polar = (cx, angle) => [cx + 56 * Math.sin(angle), 240 - 56 * Math.cos(angle)];
function ringMarkup(cx,id,progress,main,accent){
 const {colours}=require('./settings.cjs'),read=require('node:fs').readFileSync;
 const layer=(kind,hex)=>{const c=colours.findIndex(item=>item.hex===hex);if(c<0)throw Error('Preview colour unavailable');return read(path.join(__dirname,'assets/active-max/palette',kind,c+'.png')).toString('base64')};
 const x=cx-63,y=176.5,dot=progress===null?'':(()=>{const angle=Math.PI+progress*Math.PI*2;return '<circle cx="'+(cx+56*Math.sin(angle))+'" cy="'+(240-56*Math.cos(angle))+'" r="3.5" fill="#f7fbfc" stroke="#243b42"/>'})();
 return '<g><image x="'+x+'" y="'+y+'" width="126" height="127" href="data:image/png;base64,'+layer('side-main',main)+'"/><image x="'+x+'" y="'+y+'" width="126" height="127" href="data:image/png;base64,'+layer('side-accent',accent)+'"/>'+dot+'</g>';
}
async function loadWeatherIcons() {
  return Promise.all(Array.from({length:29}, async (_, index) => (await fs.readFile(path.join(__dirname,'assets','active-max','weather',`${index}.png`))).toString('base64')));
}
function temperaturePreviewMarkup(cx,value){
 if(!valid(value))return `<text x="${cx}" y="282" text-anchor="middle" font-size="29" fill="#dce7e9">--</text>`;
 const meta=require('./watch-metadata.json'),read=require('node:fs').readFileSync,digits=String(Math.abs(value)),spec=meta.styles.temp;
 const width=c=>Math.ceil(spec.advances[c])+4,paint=(c,x)=>`<image x="${x}" y="247.5" width="${width(c)}" height="${spec.height}" href="data:image/png;base64,${read(path.join(__dirname,'assets/active-max/text/temp',c.charCodeAt(0)+'.png')).toString('base64')}"/>`;
 const full=[...digits].reduce((n,c)=>n+width(c),0),half=[...digits].reduce((n,c)=>n+meta.temperatureAdvances[Number(c)].half,0);let x=cx-full/2,body='';
 for(const c of digits){body+=paint(c,x);x+=width(c)}
 return body+(value<0?paint('-',cx-half-width('-')+meta.temperatureSymbolInset):'')+paint('°',cx+half-meta.temperatureSymbolInset);
}
function sideMarkup(main, accent, icons, data = sample) {
  const temperature = temperatureProgress(data.temperature, data.low, data.high);
  const steps = stepsProgress(data.steps, data.stepGoal);
  const index = Number.isInteger(data.weatherIndex) && data.weatherIndex >= 0 && data.weatherIndex <= 28 ? data.weatherIndex : 25;
  return `<g id="side-complications" font-family="Bahnschrift, sans-serif">
    <g id="weather-circle" transform="translate(0 -4.5)">${ringMarkup(67,'weather',temperature,main,accent,true)}
      <image x="35" y="203" width="64" height="65" href="data:image/png;base64,${icons[index]}"/>
      ${temperaturePreviewMarkup(67,data.temperature)}
    </g>
    <g id="steps-circle" transform="translate(0 -4.5)">${ringMarkup(413,'steps',steps,main,accent)}
      <g transform="translate(413 224)" fill="#becdd0">
        <ellipse cx="-11" cy="-5" rx="6" ry="11" transform="rotate(-15 -11 -5)"/>
        <ellipse cx="-7" cy="11" rx="4.5" ry="5" transform="rotate(-15 -7 11)"/>
        <ellipse cx="11" cy="-14" rx="6" ry="11" transform="rotate(15 11 -14)"/>
        <ellipse cx="7" cy="2" rx="4.5" ry="5" transform="rotate(15 7 2)"/>
      </g>
      <text x="413" y="270" text-anchor="middle" font-size="28" fill="#dce7e9">${valid(data.steps) && data.steps >= 0 ? Math.floor(data.steps) : '--'}</text>
    </g>
  </g>`;
}
module.exports = { sample, temperatureProgress, stepsProgress, ringMarkup, loadWeatherIcons, sideMarkup };
