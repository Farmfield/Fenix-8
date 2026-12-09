const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),sharp=require('sharp');
function harness(initialMode=1,nativeWind=false){
 const widgets=[],callbacks=new Map(),timers=new Map();let face,mode=initialMode,choice=0,nextTimer=1;
 const sensors={TIME:{year:2026,month:11,day:27,hour:10,minute:49,second:5,event:{MINUTEEND:'MINUTE'}},BATTERY:{current:89},STEP:{current:3081,target:8000},DISTANCE:{current:4890},WEATHER:{getForecastWeather(){return {forecastData:{data:[{low:-4,high:-1,index:0}]},tideData:{data:[{sunrise:{hour:8,minute:12},sunset:{hour:16,minute:2}},{sunrise:{hour:8,minute:14},sunset:{hour:16,minute:1}}]}}}},WORLD_CLOCK:{init(){},uninit(){},getWorldClockCountInfo(){return{city:'WASHINGTON',hour:4,minute:49}}}};
 for(const [name,s]of Object.entries(sensors)){s.addEventListener=(e,c)=>callbacks.set(name+':'+e,c);s.removeEventListener=(e)=>callbacks.delete(name+':'+e);}
 const names=new Proxy({},{get:(_,key)=>key});
 const dataTypes=new Proxy({},{get:(_,key)=>key==='WIND_SPEED'?(nativeWind?26:undefined):key==='WIND_DIRECTION'?(nativeWind?27:undefined):key});
 const context={WatchFace:f=>face=f,hmSetting:{getScreenType:()=>mode,screen_type:{WATCHFACE:1,AOD:2}},hmSensor:{id:names,event:{CHANGE:'CHANGE',MINUTEEND:'MINUTE'},createSensor:id=>sensors[id]},hmUI:{widget:names,prop:names,data_type:dataTypes,align:names,show_level:{ONLY_NORMAL:1,ONLY_AOD:2,ONLY_EDIT:3},createWidget(kind,props){const w={kind,...props,writes:0,setProperty(p,v){w.writes++;if(p==='MORE')Object.assign(w,v);else w[p==='SRC'?'src':p==='VISIBLE'?'visible':p]=v},getProperty(p){if(kind==='WATCHFACE_EDIT_GROUP')return 100774+choice}};widgets.push(w);return w}},timer:{createTimer(a,b,c){const id=nextTimer++;timers.set(id,c);return id},stopTimer:id=>timers.delete(id)}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'watchface/index.js'),'utf8'),context);face.build();
 return {widgets,callbacks,timers,sensors,face,setMode:v=>mode=v,setChoice:v=>choice=v,delegate:widgets.find(w=>w.kind==='WIDGET_DELEGATE')};
}
async function render(h,file){
 const layers=[],root=path.join(__dirname,'assets/active-max');
 async function add(file,x,y,w,height){let image=sharp(path.join(root,file));if(w&&height)image=image.resize(Math.max(1,Math.round(w)),Math.max(1,Math.round(height)),{fit:'fill'});layers.push({input:await image.png().toBuffer(),left:Math.round(x),top:Math.round(y)});}
 for(const w of h.widgets){if(w.show_level!==1||w.visible===false)continue;
  if(w.kind==='IMG')await add(w.src,w.x,w.y,w.w,w.h);
  if(w.kind==='IMG_LEVEL')await add(w.image_array[w.type===27?7:67],w.x,w.y,w.w,w.h);
  if(w.kind==='TEXT_IMG'){
   const chars=w.type===26?[w.font_array[1],w.font_array[5]]:[w.negative_image,w.font_array[2],w.unit_en];let widths=[];for(const f of chars)widths.push((await sharp(path.join(root,f)).metadata()).width);
   let x=w.x+(w.w-widths.reduce((a,b)=>a+b,0))/2;for(let i=0;i<chars.length;i++){await add(chars[i],x,w.y);x+=widths[i];}
  }
 }
 await sharp({create:{width:480,height:480,channels:4,background:'#00000000'}}).composite(layers).png().toFile(path.join(__dirname,file));
}
async function main(){
 const source=fs.readFileSync(path.join(__dirname,'watchface/index.js'),'utf8');
 const helpers=vm.runInNewContext(source+'\n;({washingtonTime,resolveWorldClock})',{WatchFace(){},Date});
 const utc=Date.UTC(2026,10,27,9,49);
 assert.equal(helpers.resolveWorldClock({getWorldClockCount(){return 0}},utc).hour,4);
 assert.equal(helpers.resolveWorldClock({getWorldClockInfo(){throw Error('firmware')}},utc).hour,4);
 assert.equal(helpers.resolveWorldClock({getWorldClockInfo(){return{city:'TOKYO',hour:'18',minute:'49'}}},utc).hour,18);
 assert.equal(helpers.washingtonTime(Date.UTC(2026,2,8,6,59)).hour,1);
 assert.equal(helpers.washingtonTime(Date.UTC(2026,2,8,7)).hour,3);
 const h=harness();assert.equal(h.timers.size,1);assert(h.widgets.find(w=>w.kind==='IMG_LEVEL'&&w.type==='WEATHER_CURRENT'));assert(h.widgets.find(w=>w.kind==='TEXT_IMG'&&w.type==='WEATHER_CURRENT'));
 assert(h.widgets.some(w=>w.src==='steps-ring/39.png'));assert(h.widgets.some(w=>w.src==='battery/89.png'));assert(h.widgets.some(w=>w.src==='seconds/5.png'));
 await render(h,'watch-runtime-infocal.png');
 h.setChoice(1);h.delegate.resume_call();assert.equal(h.timers.size,1);assert(h.widgets.some(w=>w.src==='clock/balance2/0-0-1.png'));await render(h,'watch-runtime-balance2.png');
 h.sensors.STEP.current=8000;h.callbacks.get('STEP:CHANGE')();assert(h.widgets.some(w=>w.src==='steps-ring/100.png'));
 const staleTick=[...h.timers.values()][0];h.setMode(2);h.delegate.pause_call();assert.equal(h.timers.size,0);assert(!h.callbacks.has('STEP:CHANGE'));
 const count=()=>h.widgets.reduce((n,w)=>n+w.writes,0);let before=count();staleTick();assert.equal(count(),before);
 h.callbacks.get('TIME:MINUTE')();assert(h.widgets.some(w=>w.show_level===2&&w.src==='aod/balance2/1.png'));
 for(let i=0;i<10;i++){h.setMode(1);h.delegate.resume_call();assert.equal(h.timers.size,1);h.setMode(2);h.delegate.pause_call();assert.equal(h.timers.size,0)}
 h.face.onDestroy();assert.equal(h.callbacks.size,0);assert.equal(h.timers.size,0);
 const cold=harness(2);assert.equal(cold.timers.size,0);assert(!cold.callbacks.has('STEP:CHANGE'));cold.face.onDestroy();
 const wind=harness(1,true);assert(wind.widgets.some(w=>w.kind==='TEXT_IMG'&&w.type===26));assert(wind.widgets.some(w=>w.kind==='IMG_LEVEL'&&w.type===27&&w.image_array.length===8));await render(wind,'watch-runtime-wind-sample.png');wind.face.onDestroy();
 for(const w of h.widgets)if(w.src)assert(fs.existsSync(path.join(__dirname,'assets/active-max',w.src)),w.src);
 console.log('PASS: both fonts, battery/seconds/weather, live step goal, world-clock fallback/DST, guarded native wind bindings, AOD, stale callbacks, ten sleep/wake cycles and cleanup.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
