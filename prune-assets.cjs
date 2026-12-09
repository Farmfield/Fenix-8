const {colours,rows}=require('./settings.cjs');
const meta=require('./watch-metadata.json');
const fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'assets/active-max');
async function remove(relative){const target=path.resolve(root,relative);if(!target.startsWith(root+path.sep))throw Error('Target outside watch assets');try{const resolved=await fs.realpath(target);if(!resolved.startsWith(root+path.sep))throw Error('Resolved target outside watch assets');await fs.rm(resolved,{recursive:true,force:true});}catch(e){if(e.code!=='ENOENT')throw e;}}
(async()=>{
 for(const dir of ['compact/ring','palette/background','palette/seconds','palette/heart-badge','palette/ring-main','palette/ring-weather','palette/ring-steps','battery','seconds','weather-ring','steps-ring','theme','week','wind-direction'])await remove(dir);
 for(const kind of ['bar-main','bar-accent','battery-icon','heart-badge','icons','ring-main','ring-weather','ring-steps','text','week'])for(let c=colours.length;c<20;c++)await remove(`palette/${kind}/${c}`);
 for(const font of ['infocal','balance2'])for(let c=colours.length;c<20;c++)await remove(`palette/clock/${font}/${c}`);
 // Neutral hours share one palette across every Main colour.
 for(const font of ['infocal','balance2'])for(let c=1;c<colours.length;c++)for(let column=0;column<2;column++)for(let digit=0;digit<10;digit++)await remove(`palette/clock/${font}/${c}/0-${column}-${digit}.png`);
 for(const name of await fs.readdir(path.join(root,'edit'))){const m=/^row-(\d+)-(\d+)\.png$/.exec(name);if(m&&Number(m[2])>=rows[Number(m[1])].choices.length)await remove('edit/'+name);}
 for(let c=0;c<colours.length;c++)for(const state of ['on','off'])await remove(`palette/bar-main/${c}/${state}.png`);
 const numbers=new Set(Array.from(' 0123456789-%',c=>c.charCodeAt(0)+'.png'));
 for(let c=0;c<colours.length;c++)for(const style of ['battery','heartValue'])for(const name of await fs.readdir(path.join(root,`palette/text/${c}/${style}`)))if(!numbers.has(name))await remove(`palette/text/${c}/${style}/${name}`);
 for(const file of ['palette/ring-empty.png','tap-timer.png','face-base.png','background.png','font-preview-0.png','font-preview-1.png','edit-mask.png','edit-foreground.png','sun-sunset.png','sun-sunrise.png'])await remove(file);
 console.log('Removed obsolete full frames, background combinations and unused numeric glyphs.');
})().catch(e=>{console.error(e);process.exitCode=1});
