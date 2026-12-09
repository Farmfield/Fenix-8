const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),sharp=require('sharp');
const meta=require('./watch-metadata.json');
function harness(mode=1){
 let face;const widgets=[],callbacks=new Map(),edits=new Map();let timers=0,windText,windReads=0;
 const sensors={TIME:{utc:Date.UTC(2026,10,27,9,49),year:2026,month:11,day:27,hour:10,minute:49,second:5,event:{MINUTEEND:'MINUTE'}},BATTERY:{current:89},STEP:{current:3081,target:8000},DISTANCE:{current:4890},HEART:{last:85,event:{LAST:'LAST'}},CALORIE:{current:250,target:600},WEATHER:{getForecastWeather:()=>({forecastData:{data:[{low:-4,high:-1,index:0}]},tideData:{data:[{sunrise:{hour:8,minute:12},sunset:{hour:16,minute:2}},{sunrise:{hour:8,minute:14},sunset:{hour:16,minute:1}}]}})},WORLD_CLOCK:{init(){},uninit(){},getWorldClockInfo:()=>({city:'WASHINGTON',hour:4,minute:49})}};
 Object.defineProperty(sensors.HEART,'current',{get(){throw Error('Continuous heart read forbidden')}});
 for(const [name,s]of Object.entries(sensors)){s.addEventListener=(e,fn)=>callbacks.set(name+':'+e,fn);s.removeEventListener=e=>callbacks.delete(name+':'+e)}
 const names=new Proxy({},{get:(_,k)=>k}),types=new Proxy({},{get:(_,k)=>k==='WIND_SPEED'?26:k==='WIND_DIRECTION'?27:k});
 const context={WatchFace:f=>face=f,hmSetting:{getScreenType:()=>mode,screen_type:{WATCHFACE:1,AOD:2}},hmSensor:{id:names,event:{CHANGE:'CHANGE',MINUTEEND:'MINUTE',LAST:'LAST'},createSensor:id=>sensors[id]},hmUI:{widget:names,prop:names,data_type:types,align:names,show_level:{ONLY_NORMAL:1,ONLY_AOD:2,ONLY_EDIT:3},createWidget(kind,p){const w={kind,...p,writes:0,setProperty(prop,value){w.writes++;if(prop==='MORE')Object.assign(w,value);else w[prop==='SRC'?'src':prop==='VISIBLE'?'visible':prop]=value},getProperty(prop){if(kind==='TEXT'&&w.type===26&&prop==='TEXT'){windReads++;return windText;}if(kind==='TEXT_IMG'&&w.type===26&&prop==='TEXT')throw Error('Wind readback unsupported on hardware');return edits.has(w.edit_id)?edits.get(w.edit_id):w.default_type}};widgets.push(w);return w},deleteWidget(w){w.deleted=true}},timer:{createTimer(){timers++;throw Error('Unexpected seconds timer')},stopTimer(){}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'watchface/index.js'),'utf8'),context);face.build();
 return {widgets,callbacks,sensors,face,get timers(){return timers},get windReads(){return windReads},setWindText:v=>windText=v,setMode:n=>mode=n,set:(slot,n)=>edits.set(meta.settings[slot].editId,meta.settings[slot].base+meta.settings[slot].choiceIds[n]),delegate:widgets.find(w=>w.kind==='WIDGET_DELEGATE')};
}
async function render(h,file,edit=false,mode=1){
 const layers=[],root=path.join(__dirname,'assets/active-max');h.textRuns=[];
 async function add(src,x,y,w,height,angle=0){if(!src)return;let p=sharp(path.join(root,src));const m=await p.metadata();if(w&&height&&(w!==m.width||height!==m.height))p=p.resize(Math.max(1,Math.round(w)),Math.max(1,Math.round(height)),{fit:'fill'});if(angle)p=p.rotate(angle,{background:'#00000000'});const b=await p.png().toBuffer(),a=await sharp(b).metadata();let left=Math.round(x-(a.width-(w||m.width))/2),top=Math.round(y-(a.height-(height||m.height))/2);if(left<0||top<0){p=sharp(b).extract({left:Math.max(0,-left),top:Math.max(0,-top),width:Math.min(a.width,480-left)-Math.max(0,-left),height:Math.min(a.height,480-top)-Math.max(0,-top)});left=Math.max(0,left);top=Math.max(0,top);layers.push({input:await p.png().toBuffer(),left,top});}else layers.push({input:b,left,top});}
 for(const w of h.widgets){if(w.deleted||w.visible===false)continue;
  if(edit){if(w.kind==='WATCHFACE_EDIT_MASK'||w.kind==='WATCHFACE_EDIT_FG_MASK')await add(w.src,w.x,w.y,w.w,w.h);if(w.kind==='WATCHFACE_EDIT_GROUP')await add(w.optional_types.find(x=>x.type===w.getProperty()).preview,w.x,w.y,w.w,w.h);continue;}
  if(w.show_level!==mode)continue;
  if(w.kind==='IMG')await add(w.src,w.x,w.y,w.w,w.h,w.angle||0);
  if(w.kind==='IMG_LEVEL'){const n=w.type===27?7:Math.round((w.image_length-1)*(h.weatherFraction??2/3));if(w.type==='WEATHER_CURRENT'&&n===0)continue;await add(w.image_array[n],w.x,w.y,w.w,w.h);}
  if(w.kind==='TEXT_IMG'){
   const value=w.type===26?15:(h.temperature??-2),chars=[];
   if(value<0&&w.negative_image)chars.push(w.negative_image);
   for(const c of String(Math.abs(value)))chars.push(w.font_array[Number(c)]);
   if(w.unit_en)chars.push(w.unit_en);
   const widths=[];for(const src of chars)widths.push((await sharp(path.join(root,src)).metadata()).width);
   const width=widths.reduce((a,b)=>a+b,0);let x=w.align_h==='LEFT'?w.x:w.align_h==='RIGHT'?w.x+w.w-width:w.x+(w.w-width)/2;
   h.textRuns.push({widget:w,x,width,chars,widths});
   for(let i=0;i<chars.length;i++){await add(chars[i],x,w.y);x+=widths[i];}
  }
 }
 const output=await sharp({create:{width:480,height:480,channels:4,background:edit||mode===2?'black':'#00000000'}}).composite(layers).png().toBuffer();if(file)fs.writeFileSync(path.join(__dirname,file),output);return output;
}
async function main(){
 const h=harness(),live=()=>h.widgets.filter(w=>!w.deleted);
 assert.equal(h.timers,0);assert.equal(live().filter(w=>w.kind==='WATCHFACE_EDIT_GROUP').length,10);
 assert.equal(meta.colours.length,10);assert.equal(meta.colours[meta.settings[7].initial].hex,'ff6b2c');assert.equal(live().find(w=>w.edit_id===308).default_type,100727);
 assert(meta.fonts.every(f=>f.rowYs[0]+f.height<=f.rowYs[1]),'Time rows must not overlap');
 for(const w of live().filter(w=>w.kind==='WATCHFACE_EDIT_GROUP').slice(0,6))assert(w.select_list);
 const tipHeight=(await sharp(path.join(__dirname,'assets/active-max/edit/tip.png')).metadata()).height;
 for(const row of live().filter(w=>w.kind==='WATCHFACE_EDIT_GROUP'))assert(row.y+row.tips_y+tipHeight<meta.settings[0].y,'Settings header must clear the first row');
 assert(live().some(w=>w.src==='heart-pointer/26.png'));assert(live().some(w=>w.src==='palette/heart-main/0.png'));assert(live().some(w=>w.src==='palette/heart-accent/4.png'));assert(h.callbacks.has('HEART:LAST'));assert(!h.callbacks.has('HEART:CURRENT'));
 assert.equal(live().filter(w=>w.kind==='IMG_CLICK').length,1);assert.equal(live().find(w=>w.kind==='IMG_CLICK').type,'WEATHER_CURRENT');
 const bars=live().filter(w=>w.kind==='IMG'&&/^palette\/bar-(main|accent)\//.test(w.src));
 assert.equal(bars.length,66);assert(bars.every(w=>w.w===24&&w.h===24&&!w.angle),'Ticks must not use firmware rotation');
 for(const layer of ['main','accent'])for(let i=0;i<33;i++){
  const colour=meta.settings[layer==='main'?6:7].initial;
  const {data,info}=await sharp(path.join(__dirname,`assets/active-max/palette/bar-${layer}/${colour}/${i}-on.png`)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,24);assert.equal(info.height,24);
  for(let p=0;p<24;p++)for(const a of [(p*4)+3,((23*24+p)*4)+3,((p*24)*4)+3,((p*24+23)*4)+3])assert.equal(data[a],0,'Rotated tick must fit inside its sprite');
 }
 await render(h,'watch-runtime-infocal.png');await render(h,'settings-preview.png',true);
 const temperatureCases=[],inkCache=new Map();
 const ink=async src=>{if(inkCache.has(src))return inkCache.get(src);const {data,info}=await sharp(path.join(__dirname,'assets/active-max',src)).ensureAlpha().raw().toBuffer({resolveWithObject:true});let left=info.width,right=-1;for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>=64){left=Math.min(left,x);right=Math.max(right,x)}const bounds={left,right};inkCache.set(src,bounds);return bounds;};
 for(const value of [8,-8,18,-18,0,-88,88]){
  h.temperature=value;const face=await render(h,null),runs=h.textRuns.filter(r=>r.widget.type==='WEATHER_CURRENT');
  assert.equal(runs.length,3);
  const digits=runs.find(r=>r.widget.align_h==='CENTER_H'),minus=runs.find(r=>r.widget.align_h==='RIGHT'),degree=runs.find(r=>r.widget.align_h==='LEFT');
  assert.equal(digits.x+digits.width/2,67,'Digits must stay centred under the icon');
  assert(!digits.widget.negative_image&&!digits.widget.unit_en,'Symbols must not affect numeric centring');
  const first=await ink(digits.chars[0]),last=await ink(digits.chars.at(-1)),unit=await ink(degree.chars.at(-1));
  const numberLeft=digits.x+first.left,numberRight=digits.x+digits.width-digits.widths.at(-1)+last.right,unitX=degree.x+degree.width-degree.widths.at(-1)+unit.left,degreeGap=unitX-numberRight-1;
  assert(degreeGap>=0&&Math.abs(degreeGap-(degreeGap+meta.temperatureSymbolInset)/2)<=1,'Visible degree gap should be about half its previous size');
  if(value<0){const sign=await ink(minus.chars[0]),minusGap=numberLeft-(minus.x+sign.right)-1;assert(minusGap>=0&&Math.abs(minusGap-(minusGap+meta.temperatureSymbolInset)/2)<=1,'Visible minus gap should be about half its previous size');}else assert(!minus.chars.includes('text/temp/45.png'));
  if(temperatureCases.length<4)temperatureCases.push({input:await sharp(face).extract({left:4,top:172,width:126,height:127}).png().toBuffer(),left:7+temperatureCases.length*140,top:7});
 }
 await sharp({create:{width:560,height:141,channels:4,background:'#10191b'}}).composite(temperatureCases).png().toFile(path.join(__dirname,'temperature-centering-preview.png'));
 h.temperature=undefined;
 h.setMode(2);h.delegate.pause_call();h.callbacks.get('TIME:MINUTE')();await render(h,'watch-aod-preview.png',false,2);h.setMode(1);h.delegate.resume_call();
 const hrPointer=live().find(w=>w.src&&w.src.startsWith('heart-pointer/'));
 for(const [rate,index]of [[50,0],[90,30],[130,59],[40,0],[180,59],[0,null],[undefined,null]]){h.sensors.HEART.last=rate;h.callbacks.get('HEART:LAST')();assert.equal(hrPointer.visible,index!==null);if(index!==null)assert.equal(hrPointer.src,'heart-pointer/'+index+'.png');assert.equal(live().filter(w=>w.src&&w.src.startsWith('heart-pointer/')&&w.visible!==false).length,index===null?0:1);}
 h.sensors.HEART.last=85;h.callbacks.get('HEART:LAST')();
 // Exercise the firmware's hidden-zero behaviour. Positive levels must erase
 // the static minimum marker before showing exactly one moving dot.
 for(const n of [0,1,15,30,59,60]){
  h.weatherFraction=n/60;
  const actual=await sharp(await render(h,null)).extract({left:4,top:172,width:126,height:127}).raw().toBuffer();
  const expected=await sharp(path.join(__dirname,'assets/active-max/palette/side-main/0.png')).composite([{input:path.join(__dirname,'assets/active-max/palette/side-accent/4.png')},{input:path.join(__dirname,`assets/active-max/side-dot/${n}.png`)}]).raw().toBuffer();
  for(let y=0;y<127;y++)for(let x=0;x<126;x++){const r=Math.hypot(x+.5-63,y+.5-63.5);if(r<52||r>60)continue;const p=(y*126+x)*4;for(let k=0;k<4;k++)assert(Math.abs(actual[p+k]-expected[p+k])<=1,`Weather marker fallback left a ghost at level ${n}`);}
 }
 h.weatherFraction=undefined;
 const proxy=live().find(w=>w.kind==='TEXT'&&w.type===26),nativeWind=live().find(w=>w.kind==='TEXT_IMG'&&w.type===26);
 assert(proxy&&proxy.unit_type===0);assert(h.widgets.indexOf(proxy)<h.widgets.findIndex(w=>w.src==='compact/background-base/0.png'),'Wind proxy must be covered by the background');
 const windDigits=()=>live().filter(w=>w.visible!==false&&w.kind==='IMG'&&w.y===Math.round(369-meta.styles.corner.baseline)&&w.x<134&&w.src.startsWith('palette/text/4/corner/')).map(w=>String.fromCharCode(Number(path.basename(w.src,'.png')))).join('');
 for(const [raw,expected]of [['36','10.0'],['18,0 km/t','5.0'],['0','0.0']]){h.setWindText(raw);h.callbacks.get('TIME:MINUTE')();assert.equal(nativeWind.visible,false);assert.equal(windDigits(),expected);}
 for(const raw of [undefined,0,'','--','12 mph','900',{},'NaN']){h.setWindText(raw);h.callbacks.get('TIME:MINUTE')();assert.equal(nativeWind.visible,true);assert.equal(windDigits(),'');}
 h.setWindText(undefined);
 h.sensors.BATTERY.current=39;h.callbacks.get('BATTERY:CHANGE')();assert.equal(live().filter(w=>w.src&&/^palette\/bar-main\/.*-on\.png$/.test(w.src)).length,13);await render(h,'watch-battery39-preview.png');h.sensors.BATTERY.current=89;h.callbacks.get('BATTERY:CHANGE')();
 h.sensors.TIME.hour=12;h.sensors.TIME.minute=5;h.callbacks.get('TIME:MINUTE')();await render(h,'watch-font-reference.png');h.sensors.TIME.minute=24;h.callbacks.get('TIME:MINUTE')();await render(h,'watch-font-2-4-preview.png');h.sensors.TIME.hour=10;h.sensors.TIME.minute=49;h.callbacks.get('TIME:MINUTE')();
 // The whole weather hit area follows its circle, with equal inner/outer
 // horizontal margins inside the 134px side panel.
 assert.equal(live().find(w=>w.kind==='IMG_CLICK').x,4);
 assert.equal(live().find(w=>w.src==='steps-icon.png').y,190);
 const weatherLayers=live().filter(w=>w.kind==='IMG_LEVEL'&&w.type==='WEATHER_CURRENT');
 assert.equal(weatherLayers.length,3);assert(weatherLayers.every(w=>w.w===126&&w.h===127));
 h.set(9,1);h.delegate.resume_call();assert(live().some(w=>w.src==='palette/clock/balance2/0/0-0-1.png'));await render(h,'watch-runtime-balance2.png');
 h.set(6,3);h.set(7,9);h.set(8,2);h.delegate.resume_call();assert(live().some(w=>w.src==='compact/background-main/3.png'));assert(live().some(w=>w.src==='compact/background-base/1.png'));assert(live().some(w=>w.src==='palette/heart-accent/9.png'));assert(live().some(w=>w.src==='palette/clock/balance2/0/0-0-1.png'));await render(h,'settings-colour-check.png');
 h.set(0,4);h.set(1,1);h.set(2,11);h.set(4,11);h.delegate.resume_call();assert.equal(live().filter(w=>w.kind==='IMG_CLICK').length,0);assert(!live().some(w=>w.kind==='IMG_LEVEL'&&w.type==='WEATHER_CURRENT'));
 h.sensors.HEART.last=125;h.callbacks.get('HEART:LAST')();assert(live().some(w=>w.src==='heart-pointer/55.png'));
 h.set(4,8);h.delegate.resume_call();assert(live().some(w=>w.kind==='IMG_LEVEL'&&w.type==='WEATHER_CURRENT'));
 // Every list option must produce valid assets and no unsupported widget paths.
 for(let slot=0;slot<6;slot++){
  for(let n=0;n<meta.fields.length;n++){
   h.set(slot,n);h.delegate.resume_call();
   for(const w of live())if(w.src)assert(fs.existsSync(path.join(__dirname,'assets/active-max',w.src)),w.src);
  }
  h.set(slot,meta.settings[slot].initial);h.delegate.resume_call();
 }
 const stale=h.callbacks.get('HEART:LAST');h.setMode(2);h.delegate.pause_call();assert(!h.callbacks.has('HEART:LAST'));const writes=()=>h.widgets.reduce((sum,w)=>sum+w.writes,0),before=writes();stale();assert.equal(writes(),before);h.callbacks.get('TIME:MINUTE')();assert(live().some(w=>w.show_level===2&&w.src==='aod/balance2/1.png'));
 for(let i=0;i<10;i++){h.setMode(1);h.delegate.resume_call();h.setMode(2);h.delegate.pause_call();}h.face.onDestroy();assert.equal(h.callbacks.size,0);assert.equal(h.timers,0);
 for(const w of live()){if(w.src)assert(fs.existsSync(path.join(__dirname,'assets/active-max',w.src)),w.src);if(w.image_array)for(const src of w.image_array)assert(fs.existsSync(path.join(__dirname,'assets/active-max',src)),src);}
 const cold=harness(2);assert.equal(cold.timers,0);assert.equal(cold.windReads,0);assert(!cold.callbacks.has('HEART:LAST'));cold.face.onDestroy();
 console.log('PASS: native settings and themes; clockwise gradient markers and zero fallback; TEXT wind proxy/fallback; passive heart; Weather-only tap; AOD and cleanup.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
