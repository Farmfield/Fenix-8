const fs=require('node:fs/promises'),path=require('node:path'),sharp=require('sharp');
function simplify(points,tolerance){
 if(points.length<3)return points;
 const a=points[0],b=points.at(-1),dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;let max=0,split=0;
 for(let i=1;i<points.length-1;i++){const p=points[i],t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0,d=Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);if(d>max){max=d;split=i}}
 return max>tolerance?simplify(points.slice(0,split+1),tolerance).slice(0,-1).concat(simplify(points.slice(split),tolerance)):[a,b];
}
(async()=>{
 const output={};
 for(const [digit,box]of [[2,{left:275,top:45,width:185,height:268}],[4,{left:226,top:52,width:184,height:258}]]){
  const {data,info}=await sharp(path.join(__dirname,`source/references/fenix-${digit}.png`)).extract(box).removeAlpha().raw().toBuffer({resolveWithObject:true}),W=info.width,H=info.height,mask=new Uint8Array(W*H),seen=new Uint8Array(W*H);let largest=[];
  for(let i=0;i<mask.length;i++){const rgb=[data[i*3],data[i*3+1],data[i*3+2]];mask[i]=Math.min(...rgb)>45&&Math.max(...rgb)-Math.min(...rgb)<35?1:0;}
  for(let i=0;i<mask.length;i++)if(mask[i]&&!seen[i]){const todo=[i],component=[];seen[i]=1;while(todo.length){const p=todo.pop(),x=p%W,y=Math.floor(p/W);component.push(p);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,q=ny*W+nx;if(nx>=0&&nx<W&&ny>=0&&ny<H&&mask[q]&&!seen[q]){seen[q]=1;todo.push(q)}}}if(component.length>largest.length)largest=component;}
  mask.fill(0);largest.forEach(p=>mask[p]=1);const edges=new Map(),key=(x,y)=>x+','+y,add=(x,y,nx,ny)=>edges.set(key(x,y),[nx,ny]);
  let minX=W,minY=H,maxX=0,maxY=0;
  for(const p of largest){const x=p%W,y=Math.floor(p/W);minX=Math.min(minX,x);maxX=Math.max(maxX,x+1);minY=Math.min(minY,y);maxY=Math.max(maxY,y+1);if(y===0||!mask[p-W])add(x,y,x+1,y);if(x===W-1||!mask[p+1])add(x+1,y,x+1,y+1);if(y===H-1||!mask[p+W])add(x+1,y+1,x,y+1);if(x===0||!mask[p-1])add(x,y+1,x,y);}
  const loops=[];while(edges.size){const start=edges.keys().next().value,points=[start.split(',').map(Number)];let current=start;do{const next=edges.get(current);if(!next)break;edges.delete(current);points.push(next);current=key(...next);}while(current!==start);loops.push(points);}
  const contour=loops.sort((a,b)=>b.length-a.length)[0];let split=1,max=0;for(let i=1;i<contour.length-1;i++){const d=Math.hypot(contour[i][0]-contour[0][0],contour[i][1]-contour[0][1]);if(d>max){max=d;split=i;}}
  const points=simplify(contour.slice(0,split+1),1.5).slice(0,-1).concat(simplify(contour.slice(split),1.5)).slice(0,-1);
  const normalized=points.map(p=>[(p[0]-minX)*90/(maxX-minX),(p[1]-minY)*144/(maxY-minY)]);
  // Keep the current cap heft: the reference 2's top bar is slightly heavier
  // than our existing numerals, so trim only its inner edge by about one pixel.
  if(digit===2)for(const p of normalized)if(p[0]<=70&&p[1]>=18&&p[1]<=34)p[1]-=1.2*Math.max(0,Math.min(1,(34-p[1])/13));
  output[digit]={path:normalized.map((p,i)=>(i?'L':'M')+p[0].toFixed(3)+' '+p[1].toFixed(3)).join(' ')+' Z',sourceBounds:{x:box.left+minX,y:box.top+minY,width:maxX-minX,height:maxY-minY},points:points.length};
 }
 await fs.writeFile(path.join(__dirname,'source/fenix-reference-traces.json'),JSON.stringify(output,null,2));
 console.log('Traced reference silhouettes for 2 and 4:',Object.fromEntries(Object.entries(output).map(([k,v])=>[k,v.sourceBounds])));
})().catch(e=>{console.error(e);process.exitCode=1});
