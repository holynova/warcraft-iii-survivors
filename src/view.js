import {spellSheet,drawAuras,drawMissile,drawCast} from './spell-effects.js';
import {atlas} from './atlas.js';
import {beasts,world,spring} from './content.js';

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
export const battleAssets=(hero,mission)=>[spellSheet,hero.id,...mission.units,mission.boss,mission.id,treeKey[mission.id],'fountain','farm','tower','waygate','ancient','stone'];
const TAU=Math.PI*2;
function ellipse(ctx,x,y,rx,ry,fill,stroke){
  ctx.beginPath();ctx.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,TAU);
  if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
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
export class FieldView{
  constructor(canvas,mini){
    // One soft shadow sprite serves every unit and piece of scenery.
    this.shadow=document.createElement('canvas');this.shadow.width=64;this.shadow.height=64;
    const sc=this.shadow.getContext('2d'),shade=sc.createRadialGradient(32,32,3,32,32,32);
    shade.addColorStop(0,'#12150c80');shade.addColorStop(1,'#12150c00');
    sc.fillStyle=shade;sc.fillRect(0,0,64,64);
    this.canvas=canvas;this.mini=mini;this.c=canvas.getContext('2d',{alpha:false});this.cam={x:0,y:0};this.lastMini=-1;
  }
  reset(b){this.trees=trees(b.mission.id);this.lastMini=-1;this.resize();}
  resize(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
    this.w=w;this.h=h;this.dpr=Math.min(2,window.devicePixelRatio||1);
    this.canvas.width=Math.round(w*this.dpr);this.canvas.height=Math.round(h*this.dpr);
    this.zoom=Math.max(.89,Math.min(1.4,h/695),w/(world.w-5),h/(world.h-5));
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
  draw(b){
    if(!this.w)return;
    const c=this.c,p=b.player,z=this.zoom,w=this.w/z,h=this.h/z;
    this.cam.x=Math.max(0,Math.min(world.w-w,p.x-w/2));this.cam.y=Math.max(0,Math.min(world.h-h,p.y-h/2));
    const cx=this.cam.x,cy=this.cam.y;
    const visible=(x,y,margin=110)=>x>=cx-margin&&x<=cx+w+margin&&y>=cy-margin&&y<=cy+h+margin;
    c.setTransform(this.dpr*z,0,0,this.dpr*z,-cx*this.dpr*z,-cy*this.dpr*z);
    c.drawImage(art[b.mission.id],0,0,world.w,world.h);
    c.lineWidth=2;c.strokeStyle='#2d2c1f7a';c.strokeRect(25,28,world.w-50,world.h-51);
    if(visible(spring.x,spring.y)){
      const ready=b.springIn<=0;
      ellipse(c,spring.x,spring.y,83,83,ready?'#73ecc51c':'#7f785b10',ready?'#a4ebcb65':'#90856b4a');
      if(ready)glow(c,spring.x,spring.y,60,'#7aeabb40');
    }
    for(const gem of b.gems){if(!visible(gem.x,gem.y,12))continue;
      const yy=gem.y-4+Math.sin(b.t*3+gem.x)*1.3,r=gem.value>3?5.5:4;
      ellipse(c,gem.x,gem.y+2,r+2,2,'#171d29aa');
      c.beginPath();c.moveTo(gem.x,yy-r-2);c.lineTo(gem.x+r,yy);c.lineTo(gem.x,yy+r+2);c.lineTo(gem.x-r,yy);c.closePath();
      c.fillStyle='#4cb1bb';c.fill();c.strokeStyle='#c5fff4';c.lineWidth=1;c.stroke();
    }
    for(const h of b.hazards)this.warning(h);
    const chief=b.boss;
    if(chief?.charge){
      const charge=chief.charge;
      this.warning({type:'charge',x:chief.x,y:chief.y,r:charge.remaining,width:charge.width,angles:[charge.angle],left:0,life:1});
    }
    for(const f of b.effects)if(f.type==='fall'){
      c.save();c.globalAlpha=f.left/f.life*.68;c.translate(f.x,f.y);c.rotate((1-f.left/f.life)*.85*f.face);
      this.sprite(f.kind,0,0,beasts[f.kind].size,f.face,b.t);c.restore();
    }
    const layer=[];
    for(const item of this.trees)if(visible(item.x,item.y))layer.push({y:item.y,type:'tree',data:item});
    for(const item of b.props)if(visible(item.x,item.y,150))layer.push({y:item.y,type:'prop',data:item});
    for(const e of b.enemies)if(e.hp>0&&visible(e.x,e.y))layer.push({y:e.y,type:'enemy',data:e});
    layer.push({y:p.y,type:'hero',data:p});layer.sort((a,b)=>a.y-b.y);
    for(const {type,data:a} of layer){
      const hero=type==='hero',enemy=type==='enemy',unit=hero||enemy;
      const height=hero?79:enemy?beasts[a.kind].size:a.height;
      const key=hero?b.hero.id:enemy?a.kind:a.key;
      const boss=enemy&&beasts[a.kind].boss;
      const sw=unit?height*.25:height*.36,sh=unit?height*.083:height*.11;
      c.drawImage(this.shadow,a.x-sw*.88,a.y-1-sh,2*sw,2*sh);
      if(hero){drawAuras(c,art[spellSheet],b);c.lineWidth=1.9;ellipse(c,a.x,a.y,23,10,'#b5e98423','#c6f08b');}
      if(boss){c.lineWidth=1.5;ellipse(c,a.x,a.y,32,12,'#db4c3a25','#ee8d74');}
      c.save();
      if(!unit&&a.y>p.y&&Math.abs(a.x-p.x)<height*.46&&a.y-p.y<height)c.globalAlpha=.45;
      if(hero&&b.invincible>0&&Math.floor(b.invincible*16)%2===1)c.globalAlpha=.58;
      this.sprite(key,a.x,a.y,height,unit?a.face:(a.flip?-1:1),b.t,hero?(p.moving?1:0):enemy?(a.id%37)+1:0);c.restore();
      if(enemy&&a.flash>.045){c.globalAlpha=a.flash/.11*.75;glow(c,a.x,a.y-height*.44,16,'#fff8cd');c.globalAlpha=1;}
      if(unit&&(hero||boss||a.hp<a.maxHp)){
        const bw=hero?39:boss?66:26,by=a.y-height-7;
        c.fillStyle='#171913';c.fillRect(a.x-bw/2-1,by-1,bw+2,5);
        c.fillStyle=hero?'#a1d377':boss?'#de8064':'#ce665c';c.fillRect(a.x-bw/2,by,bw*Math.max(0,a.hp)/a.maxHp,3);
      }
    }
    if(b.springIn>0&&Math.hypot(p.x-spring.x,p.y-spring.y)<120){
      c.font='bold 11px system-ui';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#18241e';c.fillStyle='#cde2db';
      const label='泉水恢复 · '+Math.ceil(b.springIn)+'s';c.strokeText(label,spring.x,spring.y-100);c.fillText(label,spring.x,spring.y-100);
    }
    for(const s of b.shots){
      if(!visible(s.x,s.y))continue;
      if(s.enemy){ellipse(c,s.x,s.y,5,3,'#352325b5','#eabf8f');}
      if(!s.enemy||s.kind==='dreadlord'){
        drawMissile(c,art[spellSheet],s.enemy?'swarm':'arrow',s,b.t);continue;
      }
      c.lineCap='round';c.lineWidth=4;
      c.strokeStyle=s.color;c.beginPath();c.moveTo(s.x-s.dx*.047,s.y-19-s.dy*.047);c.lineTo(s.x,s.y-19);c.stroke();
      glow(c,s.x,s.y-19,9,s.color);ellipse(c,s.x,s.y-19,2.5,2.5,'#fff5ce');
    }
    for(const f of b.effects){
      if(f.type==='fall'||f.type==='number'||!(visible(f.x,f.y,160)||(f.type==='bolt'&&visible(f.tx,f.ty,160))))continue;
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
      glow(c,f.x,f.y-8,radius,f.color+'6b');ellipse(c,f.x,f.y,radius,radius*.56,null,f.color);
    }c.restore();
  }
  drawMap(b){
    const c=this.mini.getContext('2d'),w=this.mini.width,h=this.mini.height;
    c.drawImage(art[b.mission.id],0,0,w,h);c.fillStyle='#101a18aa';c.fillRect(0,0,w,h);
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
