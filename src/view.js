import {spellSheet,drawAuras,drawMissile,drawCast} from './spell-effects.js';
import {atlas} from './atlas.js';
import {beasts,skills,world,spring} from './content.js';
import {nextPulseRadius} from './talents.js';
import {summonAssets} from './hero-spells.js';

export const art={};
export const artPath=k=>window.WC3_ART?.[k]??('assets/'+k+'.webp');
export function loadArt(keys){
  return Promise.all([...new Set(keys)].map(k=>new Promise((resolve,reject)=>{
    if(art[k]){resolve();return;}
    const img=new Image();img.onload=()=>{art[k]=img;resolve();};
    img.onerror=()=>reject(new Error('无法读取素材 '+k));img.src=artPath(k);
  })));
}
const treeKey={march:'autumn-tree',grove:'forest-tree',frost:'snow-tree'};
const summonHeight={infernal:78,doomguard:72,owl:40};
export const battleAssets=(hero,mission)=>[spellSheet,hero.id,...(summonAssets[hero.id]||[]),...mission.units,mission.boss,mission.id,treeKey[mission.id],'fountain','farm','tower','waygate','ancient','stone'];
const TAU=Math.PI*2;
function ellipse(ctx,x,y,rx,ry,fill,stroke){
  ctx.beginPath();ctx.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,TAU);
  if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
}
function drawNet(c,x,y){
  c.save();c.translate(x,y);
  c.beginPath();c.moveTo(-18,0);c.lineTo(0,-17);c.lineTo(18,0);c.lineTo(0,8);c.closePath();
  c.fillStyle='#30251870';c.fill();
  c.moveTo(-9,-8.5);c.lineTo(9,4);c.moveTo(-9,4);c.lineTo(9,-8.5);
  c.moveTo(-18,0);c.lineTo(18,0);
  c.lineWidth=1.4;c.strokeStyle=skills.ensnare.color;c.stroke();c.restore();
}
function trees(id){
  let seed=7941+id.length;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const list=[];const put=(x,y)=>list.push({key:treeKey[id],x,y,height:57+rand()*37,flip:rand()>.5});
  for(let i=0;i<82;i++){const x=rand()*world.w;put(x,18+rand()*43);put(x,world.h+rand()*15);}
  for(let i=0;i<53;i++){const y=rand()*world.h;put(rand()*21,y);put(world.w-rand()*21,y);}
  for(const [cx,cy] of [[410,314],[290,636],[1070,270],[1148,860],[550,953],[1315,362],[305,890],[737,174]]){
    for(let i=0;i<5;i++)put(cx+rand()*88-44,cy+rand()*45-22);
  }
  for(let i=0;i<44;i++){
    const x=rand()*world.w,y=rand()*world.h;
    for(let j=0;j<3;j++)list.push({key:'stone',x:x+rand()*22,y:y+rand()*14,height:5+rand()*12,flip:rand()>.5});
  }
  return list;
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
// The lowest opaque base row in each existing building sprite, as a fraction
// of its image height. Keeping this in data also supports local file launches.
const buildingBase={fountain:145/149,farm:124/127,tower:188/192,waygate:224/230,ancient:165/174};
const between=(from,to,alpha)=>from==null?to:from+(to-from)*alpha;

export class FieldView{
  constructor(canvas,mini){
    // One soft shadow sprite serves every unit and piece of scenery.
    this.shadow=document.createElement('canvas');this.shadow.width=64;this.shadow.height=64;
    const sc=this.shadow.getContext('2d'),shade=sc.createRadialGradient(32,32,3,32,32,32);
    shade.addColorStop(0,'#12150c80');shade.addColorStop(1,'#12150c00');
    sc.fillStyle=shade;sc.fillRect(0,0,64,64);
    this.canvas=canvas;this.mini=mini;this.c=canvas.getContext('2d',{alpha:false});this.cam={x:0,y:0};this.lastMini=-1;
  }
  reset(b){
    this.scenery=[
      ...trees(b.mission.id).map(data=>({y:data.y,type:'tree',data})),
      ...b.props.map(data=>({y:data.y,type:'prop',data}))
    ];
    this.miniTerrain=document.createElement('canvas');
    this.miniTerrain.width=this.mini.width;this.miniTerrain.height=this.mini.height;
    const ctx=this.miniTerrain.getContext('2d');
    ctx.drawImage(art[b.mission.id],0,0,this.mini.width,this.mini.height);
    ctx.fillStyle='#101a18aa';ctx.fillRect(0,0,this.mini.width,this.mini.height);
    this.lastMini=-1;this.resize();
  }
  resize(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return false;
    const dpr=Math.min(2,window.devicePixelRatio||1,Math.max(1,Math.sqrt(2400000/(w*h))));
    if(w===this.w&&h===this.h&&dpr===this.dpr)return false;
    this.w=w;this.h=h;this.dpr=dpr;
    this.canvas.width=Math.round(w*this.dpr);this.canvas.height=Math.round(h*this.dpr);
    this.zoom=Math.max(.89,Math.min(1.4,h/695),w/(world.w-5),h/(world.h-5));
    return true;
  }
  sprite(key,x,y,height,face,time,phase=0){
    const c=this.c,img=art[key],info=atlas[key];if(!img)return;
    const bob=info&&phase?Math.abs(Math.sin(time*9+phase))*2.1:0;
    const w=height*(info?info.w/info.h:img.width/img.height);
    c.save();c.translate(x,y-bob);c.scale(face,1);
    if(info){
      const index=Math.floor(time*(phase?10:6)+phase)%info.frames;
      c.drawImage(img,index*info.w,0,info.w,info.h,-w/2,-height,w,height);
    }else c.drawImage(img,-w/2,-height,w,height);
    c.restore();
  }
  draw(b,alpha=1){
    if(!this.w)return;
    const c=this.c,p=b.player,z=this.zoom,w=this.w/z,h=this.h/z;
    const px=between(p.prevX,p.x,alpha),py=between(p.prevY,p.y,alpha);
    const time=Math.max(0,b.t-(1-alpha)/60);
    this.cam.x=Math.max(0,Math.min(world.w-w,px-w/2));this.cam.y=Math.max(0,Math.min(world.h-h,py-h/2));
    const cx=this.cam.x,cy=this.cam.y;
    const visible=(x,y,margin=110)=>x>=cx-margin&&x<=cx+w+margin&&y>=cy-margin&&y<=cy+h+margin;
    c.setTransform(this.dpr*z,0,0,this.dpr*z,-cx*this.dpr*z,-cy*this.dpr*z);
    const terrain=art[b.mission.id],sx=terrain.width/world.w,sy=terrain.height/world.h;
    c.drawImage(terrain,cx*sx,cy*sy,w*sx,h*sy,cx,cy,w,h);
    c.lineWidth=2;c.strokeStyle='#2d2c1f7a';c.strokeRect(25,28,world.w-50,world.h-51);
    if(visible(spring.x,spring.y)){
      const ready=b.springIn<=0;
      ellipse(c,spring.x,spring.y,83,83,ready?'#73ecc51c':'#7f785b10',ready?'#a4ebcb65':'#90856b4a');
      if(ready)glow(c,spring.x,spring.y,60,'#7aeabb40');
    }
    for(const gem of b.gems){if(!visible(gem.x,gem.y,12))continue;
      const yy=gem.y-4+Math.sin(time*3+gem.x)*1.3,r=gem.value>3?5.5:4;
      ellipse(c,gem.x,gem.y+2,r+2,2,'#171d29aa');
      c.beginPath();c.moveTo(gem.x,yy-r-2);c.lineTo(gem.x+r,yy);c.lineTo(gem.x,yy+r+2);c.lineTo(gem.x-r,yy);c.closePath();
      c.fillStyle='#4cb1bb';c.fill();c.strokeStyle='#c5fff4';c.lineWidth=1;c.stroke();
    }
    for(const zone of b.zones){
      if(!zone.visual)continue;
      const x=zone.follow?px:zone.x,y=zone.follow?py:zone.y,radius=nextPulseRadius(zone);
      if(!visible(x,y,radius))continue;
      c.lineWidth=1.5;
      ellipse(c,x,y,radius,radius,zone.color+'23',zone.color+'65');
    }
    for(const h of b.hazards)if(visible(h.x,h.y,h.r+30))this.warning(h);
    const chief=b.boss;
    if(chief?.charge){
      const charge=chief.charge;
      this.warning({type:'charge',x:chief.x,y:chief.y,r:charge.remaining,width:charge.width,angles:[charge.angle],left:0,life:1});
    }
    for(const f of b.effects)if(f.type==='fall'){
      c.save();c.globalAlpha=f.left/f.life*.68;c.translate(f.x,f.y);c.rotate((1-f.left/f.life)*.85*f.face);
      this.sprite(f.kind,0,0,beasts[f.kind].size,f.face,b.t);c.restore();
    }
    if(b.ranks.resurrection)for(const corpse of b.corpses){
      if(corpse.kind!=='footman'||!visible(corpse.x,corpse.y))continue;
      c.save();c.globalAlpha=.62;c.translate(corpse.x,corpse.y);c.rotate(-Math.PI*.45);
      this.sprite('footman',0,0,44,1,0);c.restore();
    }
    const layer=[];
    for(const tile of this.scenery)if(visible(tile.data.x,tile.y,tile.type==='prop'?160:110))layer.push(tile);
    for(const ally of b.allies)if(visible(ally.x,ally.y))layer.push({y:between(ally.prevY,ally.y,alpha),type:'ally',data:ally});
    for(const e of b.enemies){
      if(e.hp>0&&visible(e.x,e.y))layer.push({y:between(e.prevY,e.y,alpha),type:'enemy',data:e});
    }
    layer.push({y:py,type:'hero',data:p});layer.sort((a,b)=>a.y-b.y);
    for(const tile of layer){
      if(tile.type==='ally'){
        const a=tile.data,x=between(a.prevX,a.x,alpha),y=tile.y;
        c.lineWidth=1.3;ellipse(c,x,y,17,7,'#18231a77',a.color+'ab');
        if(a.key)this.sprite(a.key,x,y-(a.key==='owl'?13:0),summonHeight[a.key]||52,a.face,time,5);
        else{
          glow(c,x,y-16,22,a.color+'a0');ellipse(c,x,y-18,8,11,a.color,'#ffe4ae');
        }
        continue;
      }
      const {type,data:a,y}=tile;
      const hero=type==='hero',enemy=type==='enemy',unit=hero||enemy;
      const x=unit?between(a.prevX,a.x,alpha):a.x;
      const height=hero?79:enemy?beasts[a.kind].size:a.height;
      const key=hero?b.hero.id:enemy?a.kind:a.key;
      const boss=enemy&&beasts[a.kind].boss;
      const building=type==='prop';
      const sw=unit?height*.25:building?a.r*1.72:height*.36;
      const sh=unit?height*.083:building?a.r*.64:height*.11;
      if(building){
        const earth=b.mission.id==='frost'?'#60747c56':b.mission.id==='grove'?'#35483270':'#5e523a64';
        ellipse(c,x,y,a.r*1.22,a.r*.54,earth);
        c.drawImage(this.shadow,x-sw*.96,y-sh,2*sw,2*sh);
        ellipse(c,x,y+a.r*.03,a.r*.84,a.r*.32,'#1a201b70');
      }else c.drawImage(this.shadow,x-sw*.88,y-1-sh,2*sw,2*sh);
      if(hero){
        drawAuras(c,art[spellSheet],b,x,y,time);
        c.lineWidth=1.9;ellipse(c,x,y,23,10,'#b5e98423','#c6f08b');
        const protection=b.divine?skills.divineShield:b.ward;
        if(protection)ellipse(c,x,y-28,27,36,protection.color+'30',protection.color);
        else if(b.ranks.frostArmor)ellipse(c,x,y-27,26,33,'#98daff18','#98daff99');
        if(b.form)ellipse(c,x,y-32,31,39,b.form.color+'24',b.form.color+'bf');
      }
      if(boss){c.lineWidth=1.5;ellipse(c,x,y,32,12,'#db4c3a25','#ee8d74');}
      c.save();
      if(!unit&&y>py&&Math.abs(x-px)<height*.46&&y-py<height)c.globalAlpha=.45;
      if(hero&&b.invincible>0&&Math.floor(b.invincible*16)%2===1)c.globalAlpha=.58;
      const bottom=building?y+a.r*.36+(1-buildingBase[key])*height:y;
      const asleep=enemy&&a.sleep?.until>b.t;
      const stunned=enemy&&a.stunnedUntil>b.t;
      this.sprite(key,x,bottom,hero&&b.form?height*1.14:height,unit?a.face:(a.flip?-1:1),asleep||stunned?0:time,hero?(p.moving?1:0):enemy&&!asleep&&!stunned?(a.id%37)+1:0);
      c.restore();
      if(enemy&&a.net?.until>b.t)drawNet(c,x,y-8);
      if(asleep){
        c.font='bold 15px system-ui';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#211c2c';c.fillStyle=skills.sleep.color;
        c.strokeText('眠',x,y-height-13);c.fillText('眠',x,y-height-13);
      }
      if(!asleep&&(stunned||(enemy&&a.mutedUntil>b.t))){
        c.lineWidth=1.4;
        ellipse(c,x,y-height-14,7,2.8,null,stunned?'#fbdc9c':'#d2adf7');
      }
      if(enemy&&a.flash>.045){c.globalAlpha=a.flash/.11*.75;glow(c,x,y-height*.44,16,'#fff8cd');c.globalAlpha=1;}
      if(unit&&(hero||boss||a.hp<a.maxHp)){
        const bw=hero?39:boss?66:26,by=y-height-7;
        c.fillStyle='#171913';c.fillRect(x-bw/2-1,by-1,bw+2,5);
        c.fillStyle=hero?'#a1d377':boss?'#de8064':'#ce665c';c.fillRect(x-bw/2,by,bw*Math.max(0,a.hp)/a.maxHp,3);
      }
    }
    if(b.springIn>0&&Math.hypot(p.x-spring.x,p.y-spring.y)<120){
      c.font='bold 11px system-ui';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#18241e';c.fillStyle='#cde2db';
      const label='泉水恢复 · '+Math.ceil(b.springIn)+'s';c.strokeText(label,spring.x,spring.y-100);c.fillText(label,spring.x,spring.y-100);
    }
    for(const shot of b.shots){
      if(!visible(shot.x,shot.y))continue;
      const x=between(shot.prevX,shot.x,alpha),y=between(shot.prevY,shot.y,alpha);
      if(shot.enemy)ellipse(c,x,y,5,3,'#352325b5','#eabf8f');
      if(shot.rosterShot){
        c.save();c.translate(x,y-17);c.rotate(Math.atan2(shot.dy,shot.dx));
        if(shot.rosterShot==='shockwave'){
          c.lineWidth=3;c.beginPath();c.ellipse(-6,0,20,19,0,-Math.PI*.52,Math.PI*.52);c.strokeStyle=shot.color;c.stroke();
        }else{
          c.lineWidth=3;c.strokeStyle=shot.color;c.beginPath();c.moveTo(-24,0);c.lineTo(5,0);c.lineTo(-1,-4);c.moveTo(5,0);c.lineTo(-1,4);c.stroke();
        }
        c.restore();continue;
      }
      const missile=shot.visual||(shot.enemy?(shot.kind==='dreadlord'?'swarm':null):'arrow');
      if(missile){
        drawMissile(c,art[spellSheet],missile,shot,time,x,y);continue;
      }
      c.lineCap='round';c.lineWidth=4;
      c.strokeStyle=shot.color;c.beginPath();c.moveTo(x-shot.dx*.047,y-19-shot.dy*.047);c.lineTo(x,y-19);c.stroke();
      ellipse(c,x,y-19,3,3,'#fff5ce');
    }
    for(const f of b.effects){
      if(f.type==='fall'||f.type==='number'||!(visible(f.x,f.y,160)||(f.tx!==undefined&&visible(f.tx,f.ty,160))))continue;
      if(f.type==='ring'||f.type==='hurt')this.fx(f);else drawCast(c,art[spellSheet],f);
    }
    for(const f of b.effects)if(f.type==='number'&&visible(f.x,f.y))this.fx(f);
    c.setTransform(this.dpr,0,0,this.dpr,0,0);
    if(b.t-this.lastMini>.15||this.lastMini<0){this.drawMap(b);this.lastMini=b.t;}
  }
  warning(h){
    const c=this.c,progress=1-h.left/h.life;
    c.save();c.translate(h.x,h.y);
    if(h.type==='frost'){
      c.lineWidth=4;ellipse(c,0,0,h.r,h.r,'#a72d354d','#302124');
      c.lineWidth=2;ellipse(c,0,0,h.r,h.r,null,'#ffce9d');
      ellipse(c,0,0,h.r*progress,h.r*progress,'#d9524f68');
    }else{
      c.lineCap='round';
      // The capsule edge is the outermost position at which the hero's feet can be hit.
      for(const angle of h.angles){
        c.save();c.rotate(angle);
        c.beginPath();c.moveTo(0,-h.width);c.lineTo(h.r,-h.width);
        c.arc(h.r,0,h.width,-Math.PI/2,Math.PI/2);c.lineTo(0,h.width);
        c.arc(0,0,h.width,Math.PI/2,Math.PI*1.5);c.closePath();
        c.fillStyle='#a934385a';c.fill();c.lineWidth=3.5;c.strokeStyle='#341c22';c.stroke();
        c.lineWidth=1.6;c.strokeStyle='#ffcf9e';c.stroke();
        c.setLineDash([7,6]);c.beginPath();c.moveTo(0,0);c.lineTo(h.r*progress,0);c.stroke();
        c.restore();
      }
    }
    c.restore();
  }
  fx(f){
    const c=this.c,a=f.left/f.life,t=1-a;
    c.save();c.globalAlpha=Math.min(1,a*2);c.strokeStyle=f.color;c.fillStyle=f.color;c.lineWidth=2;
    if(f.type==='number'){
      c.font='bold 13px Georgia';c.textAlign='center';c.lineWidth=2.6;c.strokeStyle='#211d17';
      c.strokeText(f.value,f.x,f.y-t*22);c.fillText(f.value,f.x,f.y-t*22);
    }else{
      const radius=(f.radius||30)*(.28+t*.8);
      if(f.round)ellipse(c,f.x,f.y,radius,radius,null,f.color);
      else{glow(c,f.x,f.y-8,radius,f.color+'6b');ellipse(c,f.x,f.y,radius,radius*.56,null,f.color);}
    }c.restore();
  }
  drawMap(b){
    const c=this.mini.getContext('2d'),w=this.mini.width,h=this.mini.height;
    c.drawImage(this.miniTerrain,0,0);
    const mark=(p,color,r)=>{c.fillStyle=color;c.beginPath();c.arc(p.x/world.w*w,p.y/world.h*h,r,0,TAU);c.fill();};
    for(const e of b.enemies)mark(e,beasts[e.kind].boss?'#fff3a7':'#fa8974',beasts[e.kind].boss?3.2:1.3);
    const sx=spring.x/world.w*w,sy=spring.y/world.h*h;
    c.fillStyle='#92ffff';c.fillRect(sx-3,sy-1,6,2);c.fillRect(sx-1,sy-3,2,6);
    if(b.boss){
      const bx=b.boss.x/world.w*w,by=b.boss.y/world.h*h;
      c.strokeStyle='#ffe2a4';c.lineWidth=1.5;c.strokeRect(bx-3,by-3,6,6);
    }
    const px=b.player.x/world.w*w,py=b.player.y/world.h*h;c.fillStyle='#fff1b3';c.strokeStyle='#1a2118';c.lineWidth=1;
    c.beginPath();c.moveTo(px,py-4.5);c.lineTo(px+4,py+3.5);c.lineTo(px-4,py+3.5);c.closePath();c.fill();c.stroke();
    c.strokeStyle='#ded4a488';c.lineWidth=.8;c.strokeRect(this.cam.x/world.w*w,this.cam.y/world.h*h,this.w/this.zoom/world.w*w,this.h/this.zoom/world.h*h);
  }
}
