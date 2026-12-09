const fs = require('node:fs/promises'), path = require('node:path'), sharp = require('sharp');
const {loadGlyphs,timeMarkup}=require('./render-time.cjs');
const {fixedMarkup,secondsMarkup,sample:fixedSample}=require('./fixed-complications.cjs');
const {ringMarkup,sideMarkup,loadWeatherIcons}=require('./side-complications.cjs');
const {cornerMarkup,sample:cornerSample}=require('./corner-complications.cjs');
const layout=require('./time-layout.json');
const out=path.join(__dirname,'assets/active-max');
const main='217785',accent='ff6b2c';
const wrap=body=>`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480">${body}</svg>`;
const noText=svg=>svg.replace(/<text\b[^>]*>[\s\S]*?<\/text>/g,'');
async function png(name,svg,box){
 const file=path.join(out,name);await fs.mkdir(path.dirname(file),{recursive:true});
 let image=sharp(Buffer.from(svg),{density:144}).resize(480,480);
 if(box) image=image.extract(box);
 await image.png().toFile(file);
}
async function mainBuild(){
 const background=await fs.readFile(path.join(__dirname,'background.svg'),'utf8');
 const corners=noText(cornerMarkup(accent));
 const sunGroup=corners.slice(corners.indexOf('<g id="next-sun-event">'),corners.indexOf('<g id="first-world-clock">'));
 const staticCorners=corners.replace(sunGroup,'');
 await png('face-base.png',background.replace('</svg>',staticCorners+'</svg>'));
 for(const [i,direction]of ['N','NE','E','SE','S','SW','W','NW'].entries()){
  // Opaque background patch replaces the unavailable-direction label cleanly.
  const label=`<text x="82" y="386" text-anchor="middle" font-family="Bahnschrift" font-size="12" fill="#bfced0">KM/H ${direction}</text>`;
  await png(`wind-direction/${i}.png`,background.replace('</svg>',staticCorners+label+'</svg>'),{left:49,top:370,width:66,height:22});
 }
 for(const kind of ['sunrise','sunset']){
  const sample={...cornerSample,nowMinutes:kind==='sunrise'?0:649};
  const body=noText(cornerMarkup(accent,sample));
  const group=body.slice(body.indexOf('<g id="next-sun-event">'),body.indexOf('<g id="first-world-clock">'));
  await png(`sun-${kind}.png`,wrap(group),{left:58,top:96,width:50,height:38});
 }
 const metadata={fonts:layout.fonts,styles:{}};
 for(const font of layout.fonts){
  const glyphs=await loadGlyphs(font);
  for(let row=0;row<2;row++)for(let column=0;column<2;column++)for(let digit=0;digit<10;digit++){
   const pair=String(digit).repeat(2),time=row===0?pair+':00':'00:'+pair;
   // timeMarkup validates hours, so build only its layout with a valid sample,
   // then substitute the requested glyph into that mask at the same grid cell.
   const safeDigit=row===0&&digit>2?0:digit;
   const source=timeMarkup(font,glyphs,'00:00',main,accent);
   const maskId=`time-mask-${row}-${column}`;
   const width=font.widths[digit],x=layout.columnCentres[column]-width/2,y=font.rowYs[row];
   const glyph=glyphs[digit];
   const shape=glyph.bitmap?`<image x="${x}" y="${y}" width="${width}" height="${font.height}" preserveAspectRatio="none" href="data:image/png;base64,${glyph.bitmap}"/>`:`<svg x="${x}" y="${y}" width="${width}" height="${font.height}" viewBox="${glyph.viewBox}" preserveAspectRatio="none">${glyph.body}</svg>`;
   const gradient=source.match(new RegExp(`<linearGradient id="time-gradient-${row}"[\\s\\S]*?</linearGradient>`))[0];
   await png(`clock/${font.key}/${row}-${column}-${digit}.png`,wrap(`<defs>${gradient}<mask id="${maskId}" maskUnits="userSpaceOnUse">${shape}</mask></defs><rect x="140" y="${y}" width="200" height="${font.height}" fill="url(#time-gradient-${row})" mask="url(#${maskId})"/>`),{left:140,top:y,width:200,height:font.height});
  }
  for(let digit=0;digit<10;digit++){
   const source=font.key==='infocal'?path.join(__dirname,'../classic/assets/active-max/infocal/aod-minute',digit+'.png'):path.join(__dirname,'../classic/assets/active-max/aod',digit+'.png');
   const target=path.join(out,`aod/${font.key}/${digit}.png`);await fs.mkdir(path.dirname(target),{recursive:true});
   await sharp(source).resize(font.widths[digit],font.height,{fit:'fill'}).png().toFile(target);
  }
 }
 for(let p=0;p<=100;p++){
  const fixed=fixedMarkup(main,accent,{...fixedSample,battery:p});
  const battery=fixed.slice(0,fixed.indexOf('<g id="fixed-heart"'));
  await png(`battery/${p}.png`,wrap(battery),{left:0,top:0,width:480,height:116});
  for(const [id,cx]of [['weather',67],['steps',413]]){
   const transform=id==='weather'?'translate(5 -4.5)':'translate(-5 -4.5)';
   // Opaque disk covers the low-end fallback marker at every positive frame.
   await png(`${id}-ring/${p}.png`,wrap(`<g transform="${transform}">${ringMarkup(cx,id,p/100,main,accent,id==='weather')}</g>`),{left:id==='weather'?9:345,top:172,width:126,height:127});
  }
 }
 await png('weather-ring/empty.png',wrap(`<g transform="translate(5 -4.5)">${ringMarkup(67,'weather',null,main,accent,true)}</g>`),{left:9,top:172,width:126,height:127});
 for(let second=0;second<60;second++)await png(`seconds/${second}.png`,wrap(secondsMarkup(accent,second)),{left:182,top:335,width:116,height:117});
 for(let week=0;week<7;week++){
  const fixed=fixedMarkup(main,accent,{...fixedSample,day:22+week});
  const days=fixed.match(/<g id="weekdays-sunday-first">[\s\S]*?<\/g>/)[0];
  await png(`week/${week}.png`,wrap(`<g font-family="Bahnschrift, sans-serif">${days}</g>`),{left:100,top:400,width:280,height:80});
 }
 const side=sideMarkup(main,accent,await loadWeatherIcons());
 const feet=side.match(/<g transform="translate\(413 218\)"[\s\S]*?<\/g>/)[0];
 await png('steps-icon.png',wrap(`<g transform="translate(-5 -4.5)">${feet}</g>`),{left:382,top:184,width:52,height:57});
 const fontData=await fs.readFile('C:/Windows/Fonts/bahnschrift.ttf');
 const font=require('opentype.js').parse(fontData.buffer.slice(fontData.byteOffset,fontData.byteOffset+fontData.byteLength));
 const chars=' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.-:%/°';
 for(const [key,size,colour]of [['sun',25,accent],['city',14,'bfced0'],['corner',26,accent],['unit',12,'bfced0'],['date',27,'bfced0'],['steps',28,'dce7e9'],['temp',29,'dce7e9']]){
  const advances={},height=Math.ceil(size*1.6),baseline=Math.ceil(size*1.2);
  for(const char of chars){
   const advance=font.charToGlyph(char).advanceWidth/font.unitsPerEm*size;
   advances[char]=advance;
   const file=path.join(out,`text/${key}/${char.charCodeAt(0)}.png`);await fs.mkdir(path.dirname(file),{recursive:true});
   const escape=c=>c==='&'?'&amp;':c;
   await sharp(Buffer.from(`<svg width="${Math.ceil(advance)+4}" height="${height}"><text x="2" y="${baseline}" font-family="Bahnschrift" font-size="${size}" fill="#${colour}">${escape(char)}</text></svg>`),{density:288}).resize(Math.ceil(advance)+4,height).png().toFile(file);
  }
  metadata.styles[key]={advances,height,baseline};
 }
 await fs.writeFile(path.join(__dirname,'watch-metadata.json'),JSON.stringify(metadata));
 const runtime=path.join(__dirname,'watchface/index.js');
 await fs.writeFile(runtime,(await fs.readFile(runtime,'utf8')).replace(/^const META = .*\/\/ GENERATED_METADATA/m,'const META = '+JSON.stringify(metadata)+' // GENERATED_METADATA'));
 await fs.copyFile(path.join(__dirname,'source-fonts/LICENSE-Infocal.txt'),path.join(out,'Infocal-font-license.txt'));
 await sharp(path.join(__dirname,'time-infocal-preview.png')).resize(480,480).png().toFile(path.join(out,'preview.png'));
 await sharp(path.join(__dirname,'time-infocal-preview.png')).resize(160,160).png().toFile(path.join(out,'icon.png'));
 const edit='<svg width="480" height="480"><rect width="480" height="480" fill="#071b20"/><text x="240" y="100" text-anchor="middle" fill="#fff" font-family="Bahnschrift" font-size="30">Time font</text></svg>';
 await png('edit-mask.png',edit);await png('edit-foreground.png','<svg width="480" height="480"/>');
 for(const [i,font]of layout.fonts.entries()){
  await sharp(path.join(__dirname,`time-${font.key}-preview.png`)).resize(200,200).png().toFile(path.join(out,`font-preview-${i}.png`));
 }
 console.log('Watch assets generated: clock fonts, native weather frames, goal steps, battery, seconds, date, icons and text glyphs.');
}
mainBuild().catch(error=>{console.error(error);process.exitCode=1});
