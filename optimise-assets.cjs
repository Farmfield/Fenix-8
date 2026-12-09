// Layered backgrounds before normal Zeus image conversion. Complete meter
// images deliberately avoid the tile boundaries seen on the physical watch.
const fs=require('node:fs/promises'),path=require('node:path'),sharp=require('sharp');
const {colours}=require('./settings.cjs'),{themedSvg}=require('./render-background.cjs');
const project=__dirname,root=path.join(project,'assets/active-max');
async function save(name,data,w,h){const file=path.join(root,name);await fs.mkdir(path.dirname(file),{recursive:true});await sharp(data,{raw:{width:w,height:h,channels:4}}).png().toFile(file)}
async function main(){
 const meta=JSON.parse(await fs.readFile(path.join(project,'watch-metadata.json')));
 const template=await fs.readFile(path.join(project,'source/background-template.svg'),'utf8');
 const render=async(m,b)=>sharp(Buffer.from(themedSvg(template,m,b)),{density:144}).resize(480,480).ensureAlpha().raw().toBuffer();
 const mains=[],bases=[],maxMain=new Uint8Array(480*480),maxBase=new Uint8Array(480*480);
 for(const c of colours){mains.push(await render(c.hex,'000000'));bases.push(await render('000000',c.hex));}
 for(let p=0;p<480*480;p++)for(let c=0;c<colours.length;c++)for(let k=0;k<3;k++){maxMain[p]=Math.max(maxMain[p],mains[c][p*4+k]);maxBase[p]=Math.max(maxBase[p],bases[c][p*4+k]);}
 let error=0;
 for(let c=0;c<colours.length;c++){
  const m=Buffer.alloc(mains[c].length),b=Buffer.alloc(m.length);
  for(let p=0;p<480*480;p++){
   const i=p*4,A=mains[c][i+3]/255,lo=maxMain[p]/255,hi=1-maxBase[p]/255;
   if(lo>hi+.01)throw Error('Background components cannot be alpha-composed');
   const a=Math.max(lo,Math.min(hi,.6));
   m[i+3]=Math.round(a*A*255);b[i+3]=Math.round(A*(1-a)/(1-a*A||1)*255);
   for(let k=0;k<3;k++){m[i+k]=a?Math.min(255,Math.round(mains[c][i+k]/a)):0;b[i+k]=a<1?Math.min(255,Math.round(bases[c][i+k]/(1-a))):0;}
  }
  await save(`compact/background-main/${c}.png`,m,480,480);await save(`compact/background-base/${c}.png`,b,480,480);
 }
 for(let c=0;c<colours.length;c++){
  const baseIndex=(c+7)%colours.length,expected=await render(colours[c].hex,colours[baseIndex].hex);
  const actual=await sharp(path.join(root,`compact/background-base/${baseIndex}.png`)).composite([{input:path.join(root,`compact/background-main/${c}.png`)}]).ensureAlpha().raw().toBuffer();
  let total=0;for(let i=0;i<actual.length;i++)total+=Math.abs(actual[i]-expected[i]);error=Math.max(error,total/actual.length);
 }
 if(error>1)throw Error('Layered background mean pixel error exceeds one channel level');
 console.log(colours.length*2+' layered backgrounds; maximum mean pixel error',error.toFixed(3));
 // Small independently converted images produced a visible grid on hardware.
 // Keep complete meter frames; only the background uses layered compression.
 delete meta.ringTiles;
 meta.ringStorage='static-gradient-markers';
 meta.compact=true;
 await fs.writeFile(path.join(project,'watch-metadata.json'),JSON.stringify(meta));
 const runtime=path.join(project,'watchface/index.js'),old=await fs.readFile(runtime,'utf8');
 const header=old.slice(0,old.indexOf('WatchFace({')).replace(/^const META = .*\/\/ GENERATED_METADATA/m,'const META = '+JSON.stringify(meta)+' // GENERATED_METADATA');
 await fs.writeFile(runtime,header+await fs.readFile(path.join(project,'source/runtime-body.js'),'utf8'));
 console.log('Backgrounds compacted; static full-circle meter gradients use separate markers.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
