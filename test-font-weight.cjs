const assert=require('node:assert/strict'),path=require('node:path'),sharp=require('sharp'),shape=require('./source/fenix-digits.cjs'),layout=require('./time-layout.json');
const {width:W,height:H,viewBox}=shape.metrics;
async function pixels(body){return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${viewBox.join(' ')}" preserveAspectRatio="none">${body}</svg>`),{density:288}).resize(W,H).ensureAlpha().raw().toBuffer()}
function measure(data){let area=0,minX=W,minY=H,maxX=-1,maxY=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=data[(y*W+x)*4+3];area+=a/255;if(a>=128){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}}return{area,minX,maxX,minY,maxY}}
(async()=>{
 const font=layout.fonts[0];assert.equal(font.height,H);assert(font.widths.every(w=>w===W));assert.equal(font.glyphScale,.99);assert.equal(font.glyphGrowth,1);
 assert.equal(font.rowYs[0]+H/2,168);assert.equal(font.rowYs[1]+H/2,294);
 const overlap=font.rowYs[1]+font.height-337;assert(Math.abs(overlap-15)<=2);
 for(let d=0;d<10;d++){
  const previous=await pixels(shape.weighted(d)),normal=await pixels(shape(d)),before=measure(previous),after=measure(normal);
  assert(after.area>before.area*1.03,`Digit ${d} must gain weight after the 99% scale`);
  assert(after.minX>=before.minX-2&&after.maxX<=before.maxX+2&&after.minY>=before.minY-2&&after.maxY<=before.maxY+2,`Digit ${d} must remain within its pixel-weight adjustment`);
  const span=(axis,fixed,start,end)=>{let n=0;for(let p=start;p<end;p++){const x=axis==='y'?fixed:p,y=axis==='y'?p:fixed;if(normal[(y*W+x)*4+3]>=128)n++;}return n};
  if(d===2){assert(Math.abs(span('y',38,0,35)-17)<=1,'Reference 2 must retain the existing cap heft');assert(Math.abs(span('x',90,0,38)-18)<=1,'Reference 2 must retain the existing stem heft');}
  if(d===4)assert(Math.abs(span('x',50,38,W)-19)<=1,'Reference 4 must retain the existing upright heft');
  const aod=await sharp(path.join(__dirname,`assets/active-max/aod/infocal/${d}.png`)).ensureAlpha().raw().toBuffer(),outline=measure(aod);
  let thinArea=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let a=255;for(let yy=-1;yy<=1;yy++)for(let xx=-1;xx<=1;xx++){const px=x+xx,py=y+yy;a=Math.min(a,px<0||px>=W||py<0||py>=H?0:normal[(py*W+px)*4+3]);}thinArea+=(normal[(y*W+x)*4+3]-a)/255;}
  assert(outline.area>=thinArea*1.4,`Digit ${d} AOD outline must be substantially thicker than one pixel`);
  assert(outline.area<after.area*.8,`Digit ${d} AOD must remain an outline`);
  const seen=new Set();
  for(let p=0;p<W*H;p++)if(aod[p*4+3]>=128&&!seen.has(p)){const pending=[p];seen.add(p);let count=0;while(pending.length){const q=pending.pop(),x=q%W,y=Math.floor(q/W);count++;for(let yy=-1;yy<=1;yy++)for(let xx=-1;xx<=1;xx++){const nx=x+xx,ny=y+yy,n=ny*W+nx;if(nx>=0&&nx<W&&ny>=0&&ny<H&&!seen.has(n)&&aod[n*4+3]>=128){seen.add(n);pending.push(n)}}}assert(count>=8,`Digit ${d} AOD has an isolated pixel fragment`);}
 }
 console.log('PASS: 1px growth then 99% scale, fixed glyph centres and dial overlap; thicker AOD outlines without isolated fragments.');
})().catch(e=>{console.error(e);process.exitCode=1});
