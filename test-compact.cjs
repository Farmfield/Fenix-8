const fs=require('fs'),path=require('path'),assert=require('assert/strict'),sharp=require('sharp');
const meta=require('./watch-metadata.json'),root=path.join(__dirname,'assets/active-max');
(async()=>{
 assert.equal(meta.ringStorage,'static-gradient-markers');assert.equal(meta.ringTiles,undefined);
 assert(!fs.readFileSync(path.join(__dirname,'watchface/index.js'),'utf8').includes('compact/ring/'));
 for(const kind of ['side-main','side-accent','heart-main','heart-accent'])for(let c=0;c<meta.colours.length;c++){
  const info=await sharp(path.join(root,`palette/${kind}/${c}.png`)).metadata();
  assert.equal(info.width,kind.startsWith('side')?126:116);assert.equal(info.height,kind.startsWith('side')?127:117);
 }
 for(let n=0;n<meta.sideLevels;n++){const m=await sharp(path.join(root,`side-dot/${n}.png`)).metadata();assert.equal(m.width,126);assert.equal(m.height,127);}
 for(let n=0;n<meta.heartScale.count;n++){const m=await sharp(path.join(root,`heart-pointer/${n}.png`)).metadata();assert.equal(m.width,24);assert.equal(m.height,24);}
 const main=meta.colours[0].hex.match(/../g).map(c=>parseInt(c,16)),accent=meta.colours[4].hex.match(/../g).map(c=>parseInt(c,16));
 const side=await sharp(path.join(root,'palette/side-main/0.png')).composite([{input:path.join(root,'palette/side-accent/4.png')}]).raw().toBuffer();
 for(const f of [.02,.25,.5,.75,.98]){const a=Math.PI+2*Math.PI*f,x=Math.round(63+56*Math.sin(a)),y=Math.round(63.5-56*Math.cos(a)),p=(y*126+x)*4;for(let k=0;k<3;k++)assert(Math.abs(side[p+k]-(main[k]*(1-f)+accent[k]*f))<7,'Side fade must run clockwise from bottom');}
 const hr=await sharp(path.join(root,'palette/heart-main/0.png')).composite([{input:path.join(root,'palette/heart-accent/4.png')}]).raw().toBuffer();
 for(const n of [0,15,30,45,59]){const a=(((n+30)%60)*6+3)*Math.PI/180,x=Math.round(240+48*Math.sin(a))-182,y=Math.round(393-48*Math.cos(a))-335,p=(y*116+x)*4,f=n/59;for(let k=0;k<3;k++)assert(Math.abs(hr[p+k]-(main[k]*(1-f)+accent[k]*f))<3,'Heart fade must run clockwise from bottom');}
 console.log('PASS: complete static gradient surfaces and separate markers; bottom-clockwise colour progression verified.');
})().catch(e=>{console.error(e);process.exitCode=1});
