import atlas from './spell-atlas.json' with {type:'json'};
import {skills} from './content.js';

export const spellSheet='classic-spells';
const fract=n=>n-Math.floor(n);
export const skillIcon=key=>skills[key]?.icon;
const auraPeriods={aura:1.267,armor:1.067,trueshot:1,endurance:1,vampiric:1.067};
const fieldPeriods={quake:1.38,decay:1.35,immolation:1.22,lightningShield:1,tornado:1.53,volcano:1.4};
const beamProfiles={
  lightning:{tile:90,height:19,impact:'chain'},
  'forked-beam':{tile:90,height:22,impact:'chain'},
  'manaburn-beam':{tile:90,height:17,impact:'manaBurn'},
  'lifedrain-beam':{tile:48,height:16,impact:'lifeDrain'}
};
const scaledCasts=new Set(['clap','nova','aura','arrow-hit','chain','warStomp','silence']);

export function drawSkillIcon(ctx,assets,key,x,y,size=22,opacity=1){
  const image=assets[skillIcon(key)];
  if(!image)return;
  ctx.save();ctx.globalAlpha*=opacity;
  ctx.drawImage(image,x-size/2,y-size/2,size,size);
  ctx.restore();
}

function stamp(ctx,image,key,x,y,progress,width){
  const region=atlas.regions[key];
  const index=Math.max(0,Math.min(region.cells.length-1,Math.floor(progress*region.cells.length)));
  const [sx,sy]=region.cells[index];
  const scale=width===undefined?1/atlas.scale:width/region.w;
  ctx.drawImage(image,sx,sy,region.w,region.h,x-region.anchor[0]*scale,y-region.anchor[1]*scale,region.w*scale,region.h*scale);
}

export function drawAuras(ctx,image,b,x=b.player.x,y=b.player.y,time=b.t){
  for(const [key,period] of Object.entries(auraPeriods)){
    if(!b.ranks[key])continue;
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.84;
    stamp(ctx,image,key,x,y,fract(time/period));ctx.restore();
  }
}

export function drawLoop(ctx,assets,key,x,y,time,{size,opacity=1,flip=1}={}){
  if(!Object.hasOwn(atlas.regions,key))return false;
  ctx.save();ctx.globalAlpha*=opacity;
  ctx.translate(x,y);ctx.scale(flip,1);
  stamp(ctx,assets[spellSheet],key,0,0,fract(time),size);
  ctx.restore();
  return true;
}

export function drawFieldSpell(ctx,assets,zone,x,y,time){
  const period=fieldPeriods[zone.loop];
  if(!period)return;
  const size=zone.loop==='quake'||zone.loop==='decay'
    ? zone.radius*(zone.pulses===1?zone.finalRadiusMultiplier:1)*1.55
    : undefined;
  drawLoop(ctx,assets,zone.loop,x,y,Math.max(0,time-zone.startedAt)/period,{size,opacity:.82});
}

export function drawSelection(ctx,image,x,y,boss){
  ctx.save();ctx.translate(x,y);ctx.scale(1,.43);
  stamp(ctx,image,boss?'selection-hostile':'selection-friendly',0,0,0,boss?64:46);
  ctx.restore();
}

export function drawMissile(ctx,image,key,shot,time,x=shot.x,y=shot.y,height=19){
  ctx.save();ctx.translate(x,y-height);ctx.rotate(Math.atan2(shot.dy,shot.dx));
  if(key!=='ensnare-flight')ctx.globalCompositeOperation='lighter';
  stamp(ctx,image,key,0,0,fract(time/(key==='arrow'?.266:key==='stormBolt-flight'?.3:.7)));
  ctx.restore();
}

export function drawProjectile(ctx,assets,shot,time,x,y){
  const key=shot.rosterShot||shot.visual||(shot.enemy?(shot.kind==='dreadlord'?'swarm':'necromancer-flight'):'arrow');
  drawMissile(ctx,assets[spellSheet],key,shot,time,x,y);
}

function lightning(ctx,image,f,progress){
  const dx=f.tx-f.x,dy=f.ty-f.y,length=Math.hypot(dx,dy);
  const key=f.beam||'lightning';
  const {tile,height,impact}=beamProfiles[key];
  const beamHeight=f.secondary?height*.63:height;
  if(length>1){
    const region=atlas.regions[key],[sx,sy]=region.cells[0];
    ctx.save();ctx.translate(f.x,f.y);ctx.rotate(Math.atan2(dy,dx));
    let covered=0,offset=fract(progress*1.65)*tile;
    while(covered<length){
      const width=Math.min(length-covered,tile-offset);
      ctx.drawImage(image,sx+offset/tile*region.w,sy,width/tile*region.w,region.h,covered,-beamHeight/2,width,beamHeight);
      covered+=width;offset=0;
    }
    ctx.restore();
  }
  stamp(ctx,image,impact,f.tx,f.ty+5,progress);
}

export function drawCast(ctx,assets,f){
  const image=assets[spellSheet];
  const progress=Math.max(0,1-f.left/f.life);
  if(f.type==='missile'){
    const dx=f.tx-f.x,dy=f.ty-f.y;
    const x=f.x+dx*progress,y=f.y+dy*progress;
    drawMissile(ctx,image,f.visual,{dx,dy},progress*f.life,x,y,0);
    return;
  }
  if(f.type!=='bolt'&&!Object.hasOwn(atlas.regions,f.type)){
    drawSkillIcon(ctx,assets,f.type,f.x,f.y-20-progress*14,27,Math.min(1,(1-progress)*3));
    return;
  }
  ctx.save();
  if(f.type!=='volcano-impact')ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=Math.min(1,(1-progress)*4);
  if(f.type==='bolt')lightning(ctx,image,f,progress);
  else if(f.type==='storm'){
    // Three samples of the original falling shard play across the actual blast radius.
    const spread=f.radius*.42;
    stamp(ctx,image,'storm',f.x,f.y,progress);
    if(progress>.08)stamp(ctx,image,'storm',f.x-spread,f.y+spread*.38,(progress-.08)/.92,70);
    if(progress>.18)stamp(ctx,image,'storm',f.x+spread,f.y-spread*.3,(progress-.18)/.82,77);
  }else if(f.type==='rainOfFire'){
    const spread=f.radius*.56;
    stamp(ctx,image,f.type,f.x,f.y,progress);
    if(progress>.10)stamp(ctx,image,f.type,f.x-spread,f.y+spread*.54,(progress-.10)/.9);
    if(progress>.2)stamp(ctx,image,f.type,f.x+spread,f.y-spread*.36,(progress-.2)/.8);
  }else{
    const width=f.radius&&scaledCasts.has(f.type)?2*f.radius:undefined;
    stamp(ctx,image,f.type,f.x,f.y,progress,width);
  }
  ctx.restore();
}
