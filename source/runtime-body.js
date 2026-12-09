WatchFace({
 build(){
  const NORMAL=hmUI.show_level.ONLY_NORMAL,AOD=hmUI.show_level.ONLY_AOD,EDIT=hmUI.show_level.ONLY_EDIT
  const sensors={},listeners=[],normalListeners=[],owned=[],contexts=[],cache=new Map()
  const sensor=name=>{try{const id=hmSensor.id[name];return id===undefined?null:(sensors[name]=hmSensor.createSensor(id))}catch(_){return null}}
  const time=sensor('TIME'),battery=sensor('BATTERY'),step=sensor('STEP'),distance=sensor('DISTANCE'),weather=sensor('WEATHER'),world=sensor('WORLD_CLOCK'),heart=sensor('HEART')
  let paused=false,destroyed=false,worldReady=false,prefs=META.settings.map(r=>r.initial),appearance='',data={}
  const screen=()=>hmSetting.getScreenType(),visible=()=>!paused&&!destroyed&&screen()===hmSetting.screen_type.WATCHFACE
  const set=(w,p,v)=>{const k=JSON.stringify(v);let c=cache.get(w);if(!c){c={};cache.set(w,c)}if(c[p]!==k){w.setProperty(p,v);c[p]=k}}
  const create=(kind,props,owner)=>{const w=hmUI.createWidget(kind,props);if(owner)owner.push(w);return w}
  const image=(src,x,y,w,h,owner,extra)=>create(hmUI.widget.IMG,Object.assign({src,x,y,w,h,show_level:NORMAL},extra||{}),owner)
  const source=(w,path)=>set(w,hmUI.prop.SRC,path),show=(w,on)=>set(w,hmUI.prop.VISIBLE,!!on)
  const listen=(list,s,name,fn)=>{if(!s)return;const e=s.event&&s.event[name]!==undefined?s.event[name]:hmSensor.event[name];if(e!==undefined){s.addEventListener(e,fn);list.push([s,e,fn])}}
  const field=(style,cx,baseline,maxWidth,owner)=>{
   const spec=META.styles[style],widgets=[]
   return input=>{const text=String(input).toUpperCase().replace(/[^ 0-9A-Z.\-:%/°]/g,'-'),width=text.split('').reduce((n,c)=>n+(spec.advances[c]||0),0),scale=width>maxWidth?maxWidth/width:1;let x=cx-width*scale/2
    text.split('').forEach((c,i)=>{const a=spec.advances[c],path=(spec.palette?'palette/text/'+prefs[7]+'/':'text/')+style+'/'+c.charCodeAt(0)+'.png',p={x:Math.round(x-2*scale),y:Math.round(baseline-spec.baseline),w:Math.max(1,Math.round((Math.ceil(a)+4)*scale)),h:spec.height,src:path};if(!widgets[i])widgets[i]=create(hmUI.widget.IMG,Object.assign({show_level:NORMAL},p),owner);else set(widgets[i],hmUI.prop.MORE,p);show(widgets[i],true);x+=a*scale})
    for(let i=text.length;i<widgets.length;i++)show(widgets[i],false)
   }
  }
  // Native TEXT binding is distinct from TEXT_IMG. Keep the proxy on-screen
  // underneath the opaque dial so firmware can render it without exposing it.
  let windProxy=null
  try{if(typeof hmUI.data_type.WIND_SPEED==='number')windProxy=create(hmUI.widget.TEXT,{x:190,y:210,w:100,h:40,type:hmUI.data_type.WIND_SPEED,unit_type:0,color:0,text_size:20,show_level:NORMAL})}catch(_){}
  const backgroundBase=image('compact/background-base/0.png',0,0,480,480)
  const background=image('compact/background-main/0.png',0,0,480,480)
  create(hmUI.widget.FILL_RECT,{x:0,y:0,w:480,h:480,color:0,show_level:AOD})
  const digits=Array.from({length:4},()=>image('clock/infocal/0-0-0.png',140,92,200,144))
  const aodDigits=Array.from({length:4},()=>image('aod/infocal/0.png',0,0,79,144,null,{show_level:AOD}))
  const barMain=[],barAccent=[]
  // Angles are baked into padded sprites. Firmware rotation of a 7x20 image
  // can clip the sloping edges to its tiny widget bounds.
  for(let i=0;i<33;i++){const a=(-40+80*i/32)*Math.PI/180,x=240+230*Math.sin(a)-12,y=240-230*Math.cos(a)-12;barMain.push(image('palette/bar-main/0/'+i+'-off.png',x,y,24,24));barAccent.push(image('palette/bar-accent/4/'+i+'-off.png',x,y,24,24))}
  image('battery-shadow.png',0,0,480,116)
  const batteryIcon=image('palette/battery-icon/7/0.png',186,49,35,22),batteryText=field('battery',260,71,95)
  const heartMain=image('palette/heart-main/0.png',182,335,116,117),heartAccent=image('palette/heart-accent/4.png',182,335,116,117)
  const heartPointer=image('heart-pointer/0.png',META.heartPointers[0].x,META.heartPointers[0].y,24,24),heartText=field('heartValue',240,420,90)
  const week=image('palette/week/7/0.png',100,400,280,80),monthText=field('date',149,405,76),dayText=field('date',323,405,55)
  const editors=[]
  create(hmUI.widget.WATCHFACE_EDIT_MASK,{x:0,y:0,w:480,h:480,src:'edit/mask.png',show_level:EDIT})
  META.settings.forEach((r,i)=>{
   const order=[r.initial].concat(r.choices.map((_,n)=>n).filter(n=>n!==r.initial)),props={edit_id:r.editId,x:Math.round((480-r.w)/2),y:r.y,w:r.w,h:26,select_image:'edit/select-'+i+'.png',un_select_image:'edit/unselect-'+i+'.png',default_type:r.base+r.choiceIds[r.initial],optional_types:order.map(n=>{const title=r.choices[n].name==='Next sunrise / sunset'?'Next sun event':r.choices[n].name;return{type:r.base+r.choiceIds[n],preview:'edit/row-'+i+'-'+n+'.png',title,title_en:title,title_sc:title,title_tc:title}}),count:r.choices.length,tips_BG:'edit/tip.png',tips_x:0,tips_y:38-r.y,tips_width:r.w,tips_margin:4}
   if(i<6)props.select_list={title_font_size:36,title_align_h:hmUI.align.CENTER_H,list_item_vspace:12,list_tips_text_font_size:34,list_tips_text_align_h:hmUI.align.LEFT}
   editors[i]=create(hmUI.widget.WATCHFACE_EDIT_GROUP,props)
  })
  create(hmUI.widget.WATCHFACE_EDIT_FG_MASK,{x:0,y:0,w:480,h:480,src:'edit/foreground.png',show_level:EDIT})
  const readSettings=()=>{const read=(r,i)=>{try{const n=r.choiceIds.indexOf(editors[i].getProperty(hmUI.prop.CURRENT_TYPE)-r.base);return n>=0?n:r.initial}catch(_){return r.initial}};if(screen()===hmSetting.screen_type.AOD){prefs[9]=read(META.settings[9],9);return}prefs=META.settings.map(read)}
  const updateTime=aod=>{
   const font=META.fonts[prefs[9]],value=pad(time.hour)+pad(time.minute)
   value.split('').forEach((v,i)=>{const row=Math.floor(i/2),col=i%2,n=Number(v),box=font.boxes[col][n],p=aod?{x:Math.round([190,290][col]-font.widths[n]/2),y:font.rowYs[row],w:font.widths[n],h:font.height,src:'aod/'+font.key+'/'+n+'.png'}:{x:box.x,y:font.rowYs[row],w:box.w,h:font.height,src:'palette/clock/'+font.key+'/'+(row?prefs[7]:0)+'/'+row+'-'+col+'-'+n+'.png'};set((aod?aodDigits:digits)[i],hmUI.prop.MORE,p)})
  }
  const updateBattery=()=>{if(!visible())return;const n=battery&&battery.current;data.battery=finite(n)&&n>=0&&n<=100?n:null;const count=data.battery===null?0:Math.round(data.battery/100*33)
   barMain.forEach((w,i)=>source(w,'palette/bar-main/'+prefs[6]+'/'+i+'-'+(i<count?'on':'off')+'.png'));barAccent.forEach((w,i)=>source(w,'palette/bar-accent/'+prefs[7]+'/'+i+'-'+(i<count?'on':'off')+'.png'))
   source(batteryIcon,'palette/battery-icon/'+prefs[7]+'/'+Math.round((data.battery||0)/100*22)+'.png');batteryText(data.battery===null?'--':Math.round(data.battery)+'%')
  }
  const updateHeart=()=>{if(!visible())return;const n=heart&&heart.last;data.heart=finite(n)&&n>0?n:null;source(heartMain,'palette/heart-main/'+prefs[6]+'.png');source(heartAccent,'palette/heart-accent/'+prefs[7]+'.png');show(heartPointer,data.heart!==null);if(data.heart!==null){const s=META.heartScale,index=Math.round(Math.max(0,Math.min(1,(data.heart-s.min)/(s.max-s.min)))*(s.count-1)),p=META.heartPointers[index];set(heartPointer,hmUI.prop.MORE,{x:p.x,y:p.y,w:p.w,h:p.h,src:'heart-pointer/'+index+'.png'})}heartText(data.heart===null?'--':Math.round(data.heart))}
  const clockString=c=>clockValid(c)?pad(c.hour)+':'+pad(c.minute):'--:--'
  const readData=()=>{
   data.steps=step&&step.current;data.goal=step&&step.target;data.distance=distance&&distance.current
   try{data.forecast=weather&&weather.getForecastWeather()}catch(_){data.forecast=null}
   data.today=data.forecast&&data.forecast.forecastData&&data.forecast.forecastData.data&&data.forecast.forecastData.data[0]
   const t=data.today;data.range=!!(t&&finite(t.low)&&finite(t.high)&&t.high>t.low&&t.low>=-100&&t.high<=150);data.weatherIndex=t&&Number.isInteger(t.index)&&t.index>=0&&t.index<=28?t.index:25
   data.world=resolveWorldClock(worldReady?world:null,time.utc)
   data.sun=null;const now=time.hour*60+time.minute,days=data.forecast&&data.forecast.tideData&&data.forecast.tideData.data
   ;(days||[]).slice(0,2).forEach((day,d)=>['sunrise','sunset'].forEach(kind=>{const c=day&&day[kind];if(clockValid(c)){const at=d*1440+c.hour*60+c.minute;if(at>=now&&(!data.sun||at<data.sun.at))data.sun={at,kind,hour:c.hour,minute:c.minute}}}))
   data.tides=days&&days[0]
   if(prefs.slice(0,6).some(n=>META.fields[n].key==='calories')){const c=sensors.CALORIE||sensor('CALORIE');data.calories=c&&c.current;data.calorieGoal=c&&c.target}
  }
  const measure=key=>{
   const months=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'],result={text:'--',unit:'',icon:key,progress:null}
   if(key==='date'){result.text=time.day+' '+months[time.month-1]}
   if(key==='world'){result.text=clockString(data.world);result.label=data.world?(data.world.city||data.world.cityCode||'WORLD TIME'):'WORLD TIME';result.icon=null}
   if(key==='distance'){result.text=finite(data.distance)&&data.distance>=0?(data.distance/1000).toFixed(2):'--';result.unit='KM'}
   if(key==='steps'){result.text=finite(data.steps)&&data.steps>=0?Math.floor(data.steps):'--';if(finite(data.steps)&&data.steps>=0&&finite(data.goal)&&data.goal>0)result.progress=Math.max(0,Math.min(1,data.steps/data.goal))}
   if(key==='battery'){result.text=data.battery===null?'--':Math.round(data.battery);result.unit='%';result.progress=data.battery===null?null:data.battery/100}
   if(key==='heart'){result.text=data.heart===null?'--':Math.round(data.heart);result.progress=data.heart===null?null:Math.max(0,Math.min(1,(data.heart-50)/80))}
   if(key==='calories'){result.text=finite(data.calories)?Math.round(data.calories):'--';if(finite(data.calories)&&finite(data.calorieGoal)&&data.calorieGoal>0)result.progress=Math.max(0,Math.min(1,data.calories/data.calorieGoal))}
   if(key==='sun'||key==='sunrise'||key==='sunset'){const c=key==='sun'?data.sun:data.tides&&data.tides[key];result.text=clockString(c);result.icon=key==='sun'?(data.sun?data.sun.kind:'sunset'):key}
   return result
  }
  const dotFrames=()=>Array.from({length:META.sideLevels},(_,n)=>'side-dot/'+n+'.png')
  const constantFrames=path=>Array.from({length:META.sideLevels},(_,n)=>n?path:'side-dot/empty.png')
  const buildField=(slot)=>{
   const key=META.fields[prefs[slot]].key;if(key==='empty')return
   const circle=slot>=4,cx=circle?(slot===4?67:413):(slot===0?83:slot===1?82:397),baseline=circle?265.5:(slot<1||slot===2?159:369),top=slot===0||slot===2
   const value=field(circle?'steps':top?'sun':'corner',cx,baseline,circle?94:88,owned),unit=field('unit',cx,baseline+17,66,owned),label=field('city',cx,top?125:circle?218:331,circle?92:82,owned)
   let genericIcon=null,ringDot=null,weatherControls=[]
   if(circle){
    const x=cx-63,y=172
    const mainPath='palette/side-main/'+prefs[6]+'.png',accentPath='palette/side-accent/'+prefs[7]+'.png'
    image(mainPath,x,y,126,127,owned);image(accentPath,x,y,126,127,owned)
    if(key==='temperature'){
     const zero=image('side-dot/0.png',x,y,126,127,owned)
     // Level zero is suppressed by firmware. Retain a static minimum marker;
     // positive levels repaint the whole dial before drawing the live dot.
     const native=paths=>create(hmUI.widget.IMG_LEVEL,{x,y,w:126,h:127,image_array:paths,image_length:META.sideLevels,type:hmUI.data_type.WEATHER_CURRENT,show_level:NORMAL},owned)
     weatherControls=[zero,native(constantFrames(mainPath)),native(constantFrames(accentPath)),native(dotFrames())]
    }else{
     ringDot=image('side-dot/0.png',x,y,126,127,owned)
    }
   }
   if(key==='temperature'){
    const icon=image('weather/25.png',cx-(circle?32:24),circle?198.5:(top?93:306),circle?64:48,circle?65:49,owned)
    const s=META.styles.temp
    const half=circle?60:44,y=Math.round((circle?277.5:baseline)-s.baseline),common={y,h:s.height,type:hmUI.data_type.WEATHER_CURRENT,h_space:0,show_level:NORMAL}
    // Centre only the digits. The symbols use invisible half-width copies of
    // those same digits to follow their edges, regardless of sign/digit count.
    create(hmUI.widget.TEXT_IMG,Object.assign({},common,{x:cx-half,w:half*2,font_array:Array.from({length:10},(_,i)=>'text/temp/'+(48+i)+'.png'),align_h:hmUI.align.CENTER_H}),owned)
    const invisible=Array.from({length:10},(_,i)=>'temp-half/'+i+'.png'),inset=META.temperatureSymbolInset
    create(hmUI.widget.TEXT_IMG,Object.assign({},common,{x:cx-half+inset,w:half,font_array:invisible,negative_image:'text/temp/45.png',align_h:hmUI.align.RIGHT}),owned)
    create(hmUI.widget.TEXT_IMG,Object.assign({},common,{x:cx-inset,w:half,font_array:invisible,unit_en:'text/temp/176.png',unit_sc:'text/temp/176.png',unit_tc:'text/temp/176.png',imperial_unit_en:'text/temp/176.png',imperial_unit_sc:'text/temp/176.png',imperial_unit_tc:'text/temp/176.png',align_h:hmUI.align.LEFT}),owned)
    create(hmUI.widget.IMG_CLICK,{x:circle?cx-63:cx-44,y:circle?172:top?90:300,w:circle?126:88,h:circle?127:90,src:'tap-weather.png',type:hmUI.data_type.WEATHER_CURRENT,show_level:NORMAL},owned)
    contexts.push(()=>{source(icon,'weather/'+data.weatherIndex+'.png');weatherControls.forEach(w=>show(w,data.range))});return
   }
   if(key==='wind'){
    genericIcon=image('palette/icons/'+prefs[7]+'/wind.png',cx-24,circle?190:top?93:300,48,48,owned)
    let native=null;const style=META.styles[circle?'steps':top?'sun':'corner'],prefix=style.palette?'palette/text/'+prefs[7]+'/'+(top?'sun':'corner')+'/':'text/steps/'
    try{if(typeof hmUI.data_type.WIND_SPEED==='number')native=create(hmUI.widget.TEXT_IMG,{x:cx-40,y:Math.round(baseline-style.baseline),w:80,h:style.height,font_array:Array.from({length:10},(_,i)=>prefix+(48+i)+'.png'),dot_image:prefix+'46.png',invalid_image:prefix+'45.png',type:hmUI.data_type.WIND_SPEED,h_space:0,align_h:hmUI.align.CENTER_H,show_level:NORMAL},owned)}catch(_){}
    const windUnit=field('unit',cx-12,baseline+17,36,owned)
    contexts.push(()=>{
     let kmh=null
     if(windProxy)try{const raw=windProxy.getProperty(hmUI.prop.TEXT),m=typeof raw==='string'&&/^\s*(\d+(?:[.,]\d+)?)\s*(?:km\/(?:h|t))?\s*$/i.exec(raw);if(m){const n=Number(m[1].replace(',','.'));if(finite(n)&&n>=0&&n<=500)kmh=n}}catch(_){}
     if(kmh!==null){if(native)show(native,false);value((kmh/3.6).toFixed(1));windUnit('M/S')}
     else{if(native){show(native,true);value('')}else value('--');windUnit('KM/H')}
    })
    try{if(typeof hmUI.data_type.WIND_DIRECTION==='number')create(hmUI.widget.IMG_LEVEL,{x:cx+8,y:Math.round(baseline+3),w:24,h:18,image_array:Array.from({length:8},(_,i)=>'direction/'+i+'.png'),image_length:8,type:hmUI.data_type.WIND_DIRECTION,show_level:NORMAL},owned)}catch(_){}
    return
   }
   if(key!=='world'){
    if(circle&&key==='steps')genericIcon=image('steps-icon.png',cx-26,190,52,57,owned)
    else genericIcon=image('palette/icons/'+prefs[7]+'/'+(key==='sun'?'sunset':key)+'.png',cx-24,circle?190:top?93:307,48,48,owned)
   }
   contexts.push(()=>{
    const m=measure(key);value(m.text);unit(m.unit);if(key==='world')label(m.label)
    if(genericIcon&&!(circle&&key==='steps'))source(genericIcon,'palette/icons/'+prefs[7]+'/'+m.icon+'.png')
    if(ringDot){show(ringDot,m.progress!==null);if(m.progress!==null)source(ringDot,'side-dot/'+Math.round(m.progress*(META.sideLevels-1))+'.png')}
   })
  }
  const rebuildFields=()=>{owned.splice(0).forEach(w=>{cache.delete(w);hmUI.deleteWidget(w)});contexts.length=0;for(let i=0;i<6;i++)buildField(i)}
  const updateContexts=()=>{if(visible())contexts.forEach(fn=>fn())}
  const updateDate=()=>{monthText(['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][time.month-1]||'--');dayText(time.day);const d=new Date(Date.UTC(time.year,time.month-1,time.day)).getUTCDay();source(week,'palette/week/'+prefs[7]+'/'+d+'.png')}
  const stopNormal=()=>{normalListeners.splice(0).forEach(([s,e,fn])=>s.removeEventListener(e,fn));if(worldReady){try{world.uninit()}catch(_){}worldReady=false}}
  const refresh=()=>{
   if(destroyed)return
   if(screen()===hmSetting.screen_type.AOD){stopNormal();updateTime(true);return}
   if(!visible())return
   updateTime(false);readData();updateBattery();updateHeart();updateDate();updateContexts()
  }
  const resume=()=>{
   paused=false;readSettings();stopNormal()
   if(visible()){
    if(world)try{world.init();worldReady=true}catch(_){}
    const key=prefs.join(':');if(appearance!==key){source(backgroundBase,'compact/background-base/'+(prefs[8]?prefs[8]-1:prefs[6])+'.png');source(background,'compact/background-main/'+prefs[6]+'.png');rebuildFields();appearance=key}
    listen(normalListeners,battery,'CHANGE',()=>{updateBattery();updateContexts()})
    listen(normalListeners,step,'CHANGE',()=>{if(visible()){data.steps=step.current;data.goal=step.target;updateContexts()}})
    listen(normalListeners,distance,'CHANGE',()=>{if(visible()){data.distance=distance.current;updateContexts()}})
    listen(normalListeners,heart,'LAST',()=>{updateHeart();updateContexts()})
   }
   refresh()
  }
  listen(listeners,time,'MINUTEEND',refresh)
  create(hmUI.widget.WIDGET_DELEGATE,{pause_call:()=>{paused=true;stopNormal()},resume_call:resume})
  this.cleanup=()=>{destroyed=true;stopNormal();listeners.splice(0).forEach(([s,e,fn])=>s.removeEventListener(e,fn))}
  resume()
 },
 onDestroy(){if(this.cleanup)this.cleanup()}
})
