import atlas from './spell-atlas.json' with {type:'json'};

export const spellSheet='classic-spells';
const fract=n=>n-Math.floor(n);

function stamp(ctx,image,key,x,y,progress,width){
  const region=atlas.regions[key];
  const index=Math.max(0,Math.min(region.cells.length-1,Math.floor(progress*region.cells.length)));
  const [sx,sy]=region.cells[index];
  const scale=width===undefined?1/atlas.scale:width/region.w;
  ctx.drawImage(image,sx,sy,region.w,region.h,x-region.anchor[0]*scale,y-region.anchor[1]*scale,region.w*scale,region.h*scale);
}

export function drawAuras(ctx,image,b,x=b.player.x,y=b.player.y,time=b.t){
  if(!b.ranks.armor&&!b.ranks.aura)return;
  ctx.save();ctx.globalCompositeOperation='lighter';
  if(b.ranks.aura){
    ctx.globalAlpha=.87;stamp(ctx,image,'aura',x,y,fract(time/1.267));
  }
  if(b.ranks.armor){
    ctx.globalAlpha=.8;stamp(ctx,image,'armor',x,y,fract(time/1.067));
  }
  ctx.restore();
}

export function drawMissile(ctx,image,key,shot,time,x=shot.x,y=shot.y){
  ctx.save();ctx.translate(x,y-19);ctx.rotate(Math.atan2(shot.dy,shot.dx));
  if(key==='arrow')ctx.globalCompositeOperation='lighter';
  stamp(ctx,image,key,0,0,fract(time/(key==='arrow'?.266:1.166)));
  ctx.restore();
}

function lightning(ctx,image,f,progress){
  const dx=f.tx-f.x,dy=f.ty-f.y,length=Math.hypot(dx,dy);
  if(length>1){
    const region=atlas.regions.lightning,[sx,sy]=region.cells[0];
    const tile=90,height=f.secondary?12:19;
    // Scroll the original CLPB / CLSB texture continuously between the two hit positions.
    ctx.save();ctx.translate(f.x,f.y);ctx.rotate(Math.atan2(dy,dx));
    let covered=0,offset=fract(progress*1.65)*tile;
    while(covered<length){
      const width=Math.min(length-covered,tile-offset);
      ctx.drawImage(image,sx+offset/tile*region.w,sy,width/tile*region.w,region.h,covered,-height/2,width,height);
      covered+=width;offset=0;
    }
    ctx.restore();
  }
  stamp(ctx,image,'chain',f.tx,f.ty+5,progress);
}

export function drawCast(ctx,image,f){
  const progress=Math.max(0,1-f.left/f.life);
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=Math.min(1,(1-progress)*4);
  if(f.type==='bolt')lightning(ctx,image,f,progress);
  else if(f.type==='storm'){
    // Three samples of the original falling shard play across the actual blast radius.
    const spread=f.radius*.42;
    stamp(ctx,image,'storm',f.x,f.y,progress);
    if(progress>.08)stamp(ctx,image,'storm',f.x-spread,f.y+spread*.38,(progress-.08)/.92,70);
    if(progress>.18)stamp(ctx,image,'storm',f.x+spread,f.y-spread*.3,(progress-.18)/.82,77);
  }else if(f.type==='clap'||f.type==='nova')stamp(ctx,image,f.type,f.x,f.y,progress,2*f.radius);
  else stamp(ctx,image,f.type,f.x,f.y,progress);
  ctx.restore();
}
