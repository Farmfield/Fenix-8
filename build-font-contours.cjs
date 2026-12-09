const fs=require('node:fs/promises'),path=require('node:path'),sharp=require('sharp'),{reference}=require('./source/fenix-digits.cjs');
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function hull(points){
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const lower=[],upper=[];
 for(const p of points){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p)}
 for(let i=points.length-1;i>=0;i--){const p=points[i];while(upper.length>1&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p)}
 return lower.slice(0,-1).concat(upper.slice(0,-1));
}
(async()=>{
 const contours=[];
 for(let digit=0;digit<10;digit++){
  const {data,info}=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="90" height="144">${reference(digit)}</svg>`),{density:288}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const points=[],scale=info.width/90;
  for(let x=0;x<info.width;x++){
   let top=-1,bottom=-1;for(let y=0;y<info.height;y++)if(data[(y*info.width+x)*4+3]>=128){if(top<0)top=y;bottom=y;}
   if(top>=0)for(const xx of [x,x+1])for(const yy of [top,bottom+1])points.push([xx/scale,yy/scale]);
  }
  contours.push(hull(points).map(p=>p.join(',')).join(' '));
 }
 await fs.writeFile(path.join(__dirname,'source/fenix-outer-contours.json'),JSON.stringify(contours));
 console.log('Original Fenix exterior contours captured without scaling.');
})().catch(e=>{console.error(e);process.exitCode=1});
