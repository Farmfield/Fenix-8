const fs=require('node:fs/promises'),path=require('node:path'),sharp=require('sharp');
const {colours,fields,rows}=require('./settings.cjs');
const {themedSvg,toHsl,fromHsl}=require('./render-background.cjs');
const {secondsMarkup,fixedMarkup,sample}=require('./fixed-complications.cjs');
const meter=require('./meter-art.cjs');
const {gradient}=require('./time-layout.json');
const project=__dirname,out=path.join(project,'assets/active-max');
const levels=26,W=126,H=127,CX=63,CY=63.5;
const rgb=hex=>hex.replace('#','').match(/../g).map(c=>parseInt(c,16));
const svg=(body,w=480,h=480)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`;
const save=async(name,buffer)=>{const file=path.join(out,name);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,buffer)};
async function render(name,body,w=480,h=480,box){let p=sharp(Buffer.from(svg(body,w,h)),{density:144}).resize(w,h);if(box)p=p.extract(box);await save(name,await p.png().toBuffer())}
async function renderBar(name,body,index){await render(name,`<g transform="translate(12 12) rotate(${-40+80*index/32}) translate(-3.5 -10)">${body}</g>`,24,24)}
async function mask(body){return sharp(Buffer.from(svg(body,W,H)),{density:288}).resize(W,H).ensureAlpha().raw().toBuffer()}
const p=(r,a)=>[CX+r*Math.sin(a),CY-r*Math.cos(a)];
function sat(hex,factor){const v=rgb(hex),hi=Math.max(...v),lo=Math.min(...v),scale=hi===lo?1:Math.min(factor,hi/(hi-lo));return v.map(c=>Math.round(hi-(hi-c)*scale))}
const chars=' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.-:%/°';
async function main(){
 const ringsOnly=process.argv.includes('--rings-only');
 const meta=JSON.parse(await fs.readFile(path.join(project,'watch-metadata.json')));
 meta.colours=colours;meta.fields=fields;meta.settings=rows;meta.ringLevels=levels;
 meta.heartScale=meter.heartScale;meta.heartPointers=Array.from({length:60},(_,i)=>meter.heartPointerBox(i));meta.sideLevels=meter.sideLevels;
 // Symbol-only temperature layers advance by half the centred digits' width.
 // Native binding handles sign and digit count; JavaScript never reads weather.
 meta.temperatureAdvances=[];
 meta.temperatureSymbolInset=4;
 for(let n=0;n<10;n++){
  const m=await sharp(path.join(out,`text/temp/${48+n}.png`)).metadata(),w=Math.ceil(m.width/2);
  meta.temperatureAdvances.push({digit:m.width,half:w});
  await save(`temp-half/${n}.png`,await sharp({create:{width:w,height:m.height,channels:4,background:'#00000000'}}).png().toBuffer());
 }
 const template=await fs.readFile(path.join(project,'source/background-template.svg'),'utf8');
 if(!ringsOnly){for(let m=0;m<colours.length;m++)for(let b=0;b<colours.length+1;b++){
  await save(`palette/background/${m}-${b}.png`,await sharp(Buffer.from(themedSvg(template,colours[m].hex,b?colours[b-1].hex:null)),{density:144}).resize(480,480).png().toBuffer());
 }
 console.log('Backgrounds: all Main/base combinations.');
 // Both clock fonts keep the approved diagonal gradient in each fixed column.
 for(const font of meta.fonts){font.boxes=[[],[]];for(let column=0;column<2;column++)for(let digit=0;digit<10;digit++){
  const x=Math.floor([190,290][column]-font.widths[digit]/2),width=font.widths[digit]+1;
  font.boxes[column][digit]={x,w:width};
  for(let row=0;row<2;row++){
   const {data,info}=await sharp(path.join(out,`clock/${font.key}/${row}-${column}-${digit}.png`)).extract({left:x-140,top:0,width,height:font.height}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   const tilt=Math.tan(Math.PI/18)*font.height,dx=tilt,dy=-font.height,x1=240-tilt/2;
   for(let c=0;c<(row?colours.length:1);c++){
    const base=rgb(colours[c].hex),bottom=row?base.map(v=>Math.round(v*.68)):rgb(gradient.hourGreyBottom);let top=row?sat('#'+base.map(v=>Math.round(v+(255-v)*.22).toString(16).padStart(2,'0')).join(''),1.18):rgb(gradient.hourGreyTop);
    const pixels=Buffer.from(data);
    for(let y=0;y<info.height;y++)for(let xx=0;xx<info.width;xx++){
     const t=Math.max(0,Math.min(1,((x+xx+.5-x1)*dx+(y+.5-font.height)*dy)/(dx*dx+dy*dy))),i=(y*info.width+xx)*4;
     for(let k=0;k<3;k++)pixels[i+k]=pixels[i+3]?Math.round(bottom[k]+(top[k]-bottom[k])*t):0;
    }
    await save(`palette/clock/${font.key}/${c}/${row}-${column}-${digit}.png`,await sharp(pixels,{raw:info}).png().toBuffer());
   }
  }
 }}
 console.log('Clock palettes: both fonts and fixed grid.');}
 const fontData=await fs.readFile('C:/Windows/Fonts/bahnschrift.ttf'),font=require('opentype.js').parse(fontData.buffer.slice(fontData.byteOffset,fontData.byteOffset+fontData.byteLength));
 const styles=[['sun',25],['corner',26],['battery',30],['heartValue',40]];
 for(const [key,size]of styles){
  const advances={},height=Math.ceil(size*1.6),baseline=Math.ceil(size*1.2);
  for(const char of (key==='battery'||key==='heartValue'?' 0123456789-%':chars)){
   const advance=font.charToGlyph(char).advanceWidth/font.unitsPerEm*size;advances[char]=advance;
   const rendered=await sharp(Buffer.from(svg(`<text x="2" y="${baseline}" font-family="Bahnschrift" font-size="${size}" fill="white">${char}</text>`,Math.ceil(advance)+4,height)),{density:288}).resize(Math.ceil(advance)+4,height).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   for(let c=0;c<colours.length;c++){const pixels=Buffer.from(rendered.data),colour=rgb(colours[c].hex);for(let i=0;i<pixels.length;i+=4)for(let k=0;k<3;k++)pixels[i+k]=colour[k];await save(`palette/text/${c}/${key}/${char.charCodeAt(0)}.png`,await sharp(pixels,{raw:rendered.info}).png().toBuffer());}
  }
  meta.styles[key]={advances,height,baseline,palette:true};
 }
 // Accent-only graphics and fonts never need a Main-colour cross product.
 for(let c=0;c<colours.length;c++){
  const hex=colours[c].hex;
  await render(`palette/heart-main/${c}.png`,meter.heartBase(hex),480,480,{left:182,top:335,width:116,height:117});
  await render(`palette/heart-accent/${c}.png`,meter.heartAccent(hex),480,480,{left:182,top:335,width:116,height:117});
  for(let day=0;day<7;day++){const markup=fixedMarkup('217785',hex,{...sample,day:22+day}).match(/<g id="weekdays-sunday-first">[\s\S]*?<\/g>/)[0];await render(`palette/week/${c}/${day}.png`,`<g font-family="Bahnschrift">${markup}</g>`,480,480,{left:100,top:400,width:280,height:80});}
  for(let level=0;level<=22;level++)await render(`palette/battery-icon/${c}/${level}.png`,`<g fill="#${hex}"><rect x="2" y="2" width="27" height="17" rx="1" fill="none" stroke="#${hex}" stroke-width="1.6"/><rect x="4.5" y="4.5" width="${level}" height="12" rx=".4"/><rect x="31" y="7" width="2.5" height="7"/></g>`,35,22);
  const icons={
   sunset:'<path d="M13 26 A11 11 0 0 1 35 26 M7 29 H41 M6 34 H42 M8 19 L4 16 M40 19 L44 16 M24 11 V7 M14 13 L11 9 M34 13 L37 9"/><path d="M24 22 V34 M20 30 L24 34 L28 30" stroke="#bfced0"/>',
   sunrise:'<path d="M13 26 A11 11 0 0 1 35 26 M7 29 H41 M6 34 H42 M8 19 L4 16 M40 19 L44 16 M24 11 V7 M14 13 L11 9 M34 13 L37 9"/><path d="M24 34 V22 M20 26 L24 22 L28 26" stroke="#bfced0"/>',
   wind:'<path d="M7 19 H29 C42 19 42 6 34 6 C29 6 28 10 29 12 M3 27 H39 C49 27 49 16 44 16 M11 35 H26 C37 35 36 47 30 45"/>',
   distance:'<path d="M9 11 L16 8 L20 17 L27 22 L38 27 Q43 29 42 35 L5 35 L5 28 L9 25 Z" fill="currentColor" stroke="none"/><path d="M20 18 L24 15 M25 22 L29 19 M6 31 H41" stroke="#53331f" stroke-width="1.5"/>',
   steps:'<g fill="currentColor" stroke="none"><ellipse cx="13" cy="19" rx="6" ry="11" transform="rotate(-15 13 19)"/><ellipse cx="17" cy="35" rx="4.5" ry="5"/><ellipse cx="35" cy="10" rx="6" ry="11" transform="rotate(15 35 10)"/><ellipse cx="31" cy="26" rx="4.5" ry="5"/></g>',
   heart:'<path d="M24 39 L7 23 C-1 10 16 2 24 14 C32 2 49 10 41 23 Z" fill="currentColor" stroke="none"/>',
   date:'<rect x="7" y="10" width="34" height="31" rx="3"/><path d="M7 20 H41 M16 5 V14 M32 5 V14 M16 27 H22 M27 27 H33 M16 34 H22"/>',
   battery:'<rect x="5" y="13" width="34" height="22" rx="2"/><path d="M43 19 V29 M11 19 V29 M18 19 V29 M25 19 V29"/>',
   temperature:'<path d="M19 27 V10 A5 5 0 0 1 29 10 V27 A10 10 0 1 1 19 27 M24 15 V33 M34 13 H41 M34 21 H39"/>',
   calories:'<path d="M25 4 C34 16 19 19 30 26 C34 23 35 19 35 16 C52 37 33 48 21 42 C5 34 9 22 16 14 C13 29 23 25 25 4 Z" fill="currentColor" stroke="none"/>'
  };
  for(const [name,body]of Object.entries(icons))await render(`palette/icons/${c}/${name}.png`,`<g color="#${hex}" fill="none" stroke="#${hex}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${body}</g>`,48,48);
  const [h,s,l]=toHsl(hex),light=fromHsl([h,Math.max(.6,s),Math.max(.7,l)]),warm=fromHsl([(h+.055)%1,s*.55,.7]);
  for(const state of ['on','off']){
   const factor=state==='on'?1:.44;
   const scale=colour=>'#'+rgb(colour).map(v=>Math.round(v*factor).toString(16).padStart(2,'0')).join('');
   const mainBody=`<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${scale('#'+rgb(hex).map(v=>Math.round(v*.68).toString(16).padStart(2,'0')).join(''))}"/><stop offset=".55" stop-color="${scale(light)}"/><stop offset="1" stop-color="${scale(light)}"/></linearGradient></defs><rect width="7" height="20" fill="url(#g)"/>`;
   for(let i=0;i<33;i++){
    await renderBar(`palette/bar-main/${c}/${i}-${state}.png`,mainBody,i);
    const t=i/32,u=Math.min(1,t*2),v=Math.max(0,(t-.5)*2),colour='#'+rgb(warm).map((a,k)=>Math.round(a+(rgb(hex)[k]-a)*v).toString(16).padStart(2,'0')).join('');
    await renderBar(`palette/bar-accent/${c}/${i}-${state}.png`,`<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${scale('#'+rgb(hex).map(v=>Math.round(v*.68).toString(16).padStart(2,'0')).join(''))}"/><stop offset=".55" stop-color="${scale(colour)}"/><stop offset="1" stop-color="${scale(colour)}"/></linearGradient></defs><rect width="7" height="20" fill="url(#g)" opacity="${u}"/>`,i);
   }
  }
 }
 for(let n=0;n<60;n++){const box=meta.heartPointers[n];await render(`heart-pointer/${n}.png`,meter.heartPointer(n),480,480,{left:box.x,top:box.y,width:box.w,height:box.h});}
 const sideRing=await mask(`<circle cx="${CX}" cy="${CY}" r="56" fill="none" stroke="white" stroke-width="8"/>`);
 const sideBg=await mask(`<circle cx="${CX}" cy="${CY}" r="62" fill="#020708" opacity=".65"/><circle cx="${CX}" cy="${CY}" r="61" fill="#03090c"/>`);
 for(let c=0;c<colours.length;c++){
  const colour=rgb(colours[c].hex),base=Buffer.from(sideBg),accent=Buffer.alloc(sideBg.length);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=(y*W+x)*4,r=sideRing[i+3]/255,f=((Math.atan2(x+.5-CX,-(y+.5-CY))+Math.PI+Math.PI*2)%(Math.PI*2))/(Math.PI*2);
   for(let k=0;k<3;k++){base[i+k]=Math.round(sideBg[i+k]*(1-r)+colour[k]*r);accent[i+k]=r?colour[k]:0;}
   accent[i+3]=Math.round(255*r*f);
  }
  for(const [kind,data]of [['side-main',base],['side-accent',accent]])await save(`palette/${kind}/${c}.png`,await sharp(data,{raw:{width:W,height:H,channels:4}}).png().toBuffer());
 }
 for(let n=0;n<meter.sideLevels;n++)await render(`side-dot/${n}.png`,meter.sideDot(n),W,H);
 await render('side-dot/empty.png','',W,H);
 console.log('Accent graphics, battery layers and glyphs.');
 // Copy Classic's native row construction and full-screen field list artwork.
 for(let i=0;i<rows.length;i++){
  const row=rows[i],y=100+i*28,dy=Math.max(Math.abs(y-240),Math.abs(y+26-240)),w=Math.min(360,Math.floor(2*Math.sqrt(240*240-dy*dy))-12);row.w=w;row.y=y;
  for(let n=0;n<row.choices.length;n++){
   const item=row.choices[n],name=item.name==='Next sunrise / sunset'?'Next sun event':item.name,swatch=item.hex?`<circle cx="${w-19}" cy="13" r="8" fill="#${item.hex}"/>`:'';
   await render(`edit/row-${i}-${n}.png`,`<rect width="${w}" height="26" rx="6" fill="#10191b"/><text x="10" y="21" font-family="Arial" font-size="23" fill="#f4f6f5">${row.label}: ${name}</text>${swatch}`,w,26);
  }
  for(const selected of [true,false])await render(`edit/${selected?'select':'unselect'}-${i}.png`,`<rect x="1.5" y="1.5" width="${w-3}" height="23" rx="6" fill="none" stroke="${selected?'#71bfca':'#29464b'}" stroke-width="${selected?2:1}"/>`,w,26);
 }
 await render('edit/mask.png','<rect width="480" height="480" fill="black"/><text x="240" y="48" text-anchor="middle" font-family="Arial" font-size="29" fill="#f4f6f5">Fenix 8</text><text x="240" y="452" text-anchor="middle" font-family="Arial" font-size="17" fill="#93a6aa">Tap a row to change</text>');
 await render('edit/foreground.png','');await render('edit/tip.png','<rect width="480" height="44" fill="black"/>',480,44);
 await render('tap-weather.png','',126,127);await render('tap-timer.png','',116,117);
 await render('battery-shadow.png',`<defs><filter id="b"><feGaussianBlur stdDeviation="2"/></filter><clipPath id="c"><path d="M80 61.1146 A240 240 0 0 1 400 61.1146 L346 116 H134 Z"/></clipPath></defs><g clip-path="url(#c)"><path d="M${[240+239*Math.sin(-41.81*Math.PI/180),240-239*Math.cos(-41.81*Math.PI/180)]} A239 239 0 0 1 ${[240+239*Math.sin(41.81*Math.PI/180),240-239*Math.cos(41.81*Math.PI/180)]}" fill="none" stroke="#010709" stroke-width="10" opacity=".95" filter="url(#b)"/></g>`,480,480,{left:0,top:0,width:480,height:116});
 for(const [i,direction]of ['N','NE','E','SE','S','SW','W','NW'].entries())await render(`direction/${i}.png`,`<text x="12" y="14" text-anchor="middle" font-family="Bahnschrift" font-size="12" fill="#bfced0">${direction}</text>`,24,18);
 meta.settings=rows;
 await fs.writeFile(path.join(project,'watch-metadata.json'),JSON.stringify(meta));
 const runtime=path.join(project,'watchface/index.js'),previous=await fs.readFile(runtime,'utf8');
 const header=previous.slice(0,previous.indexOf('WatchFace({')).replace(/^const META = .*\/\/ GENERATED_METADATA/m,'const META = '+JSON.stringify(meta)+' // GENERATED_METADATA');
 await fs.writeFile(runtime,header+await fs.readFile(path.join(project,'source/runtime-body.js'),'utf8'));
 console.log('Classic native editor rows and all settings assets ready.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
