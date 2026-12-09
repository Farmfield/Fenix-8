// Rebuild authoring assets, validate the compact representation, and remove
// source-only sprites from the watch payload. Run Zeus with compact-tga.cjs.
const path=require('node:path'),{spawnSync}=require('node:child_process');
for(const name of ['trace-fenix-reference.cjs','build-font-contours.cjs','build-new-font.cjs','test-font-weight.cjs','build-settings-assets.cjs','optimise-assets.cjs','test-compact.cjs','prune-assets.cjs','test-settings.cjs']){
 const result=spawnSync(process.execPath,[path.join(__dirname,name)],{stdio:'inherit'});
 if(result.status!==0)process.exit(result.status||1);
}
