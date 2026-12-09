const fs=require('node:fs/promises'),path=require('node:path'),sharp=require('sharp'),digitShape=require('./source/fenix-digits.cjs');
const project=__dirname,root=path.join(project,'assets/active-max');
(async()=>{
 const layout=JSON.parse(await fs.readFile(path.join(project,'time-layout.json')));
 const metrics=digitShape.metrics,W=metrics.width,H=metrics.height;
 const font=layout.fonts[0];font.name='Fenix';font.height=H;font.rowYs=metrics.rowYs;font.widths=Array(10).fill(W);
 font.glyphScale=metrics.scale;font.glyphGrowth=metrics.growth;font.aodOutlineWidth=2;
 await fs.writeFile(path.join(project,'time-layout.json'),JSON.stringify(layout,null,2)+'\n');
 const meta=JSON.parse(await fs.readFile(path.join(project,'watch-metadata.json')));meta.fonts[0]=font;
 for(let digit=0;digit<10;digit++){
  const shape=digitShape(digit),svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${metrics.viewBox.join(' ')}" preserveAspectRatio="none">${shape}</svg>`;
  const {data,info}=await sharp(Buffer.from(svg),{density:288}).resize(W,H).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const outline=Buffer.alloc(data.length);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;let a=255;for(let yy=-2;yy<=2;yy++)for(let xx=-2;xx<=2;xx++){if(xx*xx+yy*yy>5)continue;const px=x+xx,py=y+yy;a=Math.min(a,px<0||px>=W||py<0||py>=H?0:data[(py*W+px)*4+3]);}outline[i]=outline[i+1]=outline[i+2]=112;outline[i+3]=data[i+3]-a;}
  await sharp(outline,{raw:info}).png().toFile(path.join(root,`aod/infocal/${digit}.png`));
  for(let row=0;row<2;row++)for(let col=0;col<2;col++){
   const x=[190,290][col]-W/2-140;
   const full=await sharp({create:{width:200,height:H,channels:4,background:'#00000000'}}).composite([{input:await sharp(data,{raw:info}).png().toBuffer(),left:x,top:0}]).png().toBuffer();
   await fs.writeFile(path.join(root,`clock/infocal/${row}-${col}-${digit}.png`),full);
  }
 }
 await fs.writeFile(path.join(project,'watch-metadata.json'),JSON.stringify(meta));
 console.log('New Fenix numeral shapes and matching AOD outlines generated.');
})().catch(e=>{console.error(e);process.exitCode=1});
