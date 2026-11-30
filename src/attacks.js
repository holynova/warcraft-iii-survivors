// Collision coordinates are measured on the ground, at the centre of each unit's feet.
import {world} from './content.js';

export const HERO_RADIUS = 12;
export const CHARGE_TIME = .36;
export const MISSILE_SPEED = 150;
const MISSILE_RANGE = 330;
const FAN_ANGLES = [-.52, -.26, 0, .26, .52];
export const fanAngles=angle=>FAN_ANGLES.map(offset=>angle+offset);

export function distanceToSegment(point, start, end) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? Math.max(0, Math.min(1, ((point.x - start.x)*dx + (point.y - start.y)*dy) / lengthSquared)) : 0;
  return Math.hypot(point.x - start.x - t*dx, point.y - start.y - t*dy);
}

function clearChargeDistance(from, angle, length, radius, props) {
  const dx=Math.cos(angle), dy=Math.sin(angle);
  if (dx > 0) length=Math.min(length,(world.w-34-from.x)/dx);
  if (dx < 0) length=Math.min(length,(34-from.x)/dx);
  if (dy > 0) length=Math.min(length,(world.h-32-from.y)/dy);
  if (dy < 0) length=Math.min(length,(40-from.y)/dy);
  for (const prop of props) {
    const x=prop.x-from.x, y=prop.y-from.y, forward=x*dx+y*dy;
    const sideSquared=x*x+y*y-forward*forward, clearance=prop.r+radius;
    if (forward<=0 || sideSquared>=clearance*clearance) continue;
    length=Math.min(length, forward-Math.sqrt(clearance*clearance-sideSquared));
  }
  return Math.max(0,length);
}

export function planHazards(caster, player, radius, props) {
  const dx=player.x-caster.x, dy=player.y-caster.y, angle=Math.atan2(dy,dx);
  const base={owner:caster.id,kind:caster.kind,x:caster.x,y:caster.y,angle,left:1.05,life:1.05};
  if(caster.kind==='lich'){
    const zones=[{...base,type:'frost',x:player.x,y:player.y,r:63}];
    if(caster.hp<caster.maxHp/2)zones.push({...base,type:'frost',x:player.x+Math.cos(angle+.8)*80,y:player.y+Math.sin(angle+.8)*80,r:52});
    return zones;
  }
  if(caster.kind==='deathknight'){
    const reach=clearChargeDistance(caster,angle,Math.min(290,Math.hypot(dx,dy)+65),radius,props);
    return [{...base,type:'charge',r:reach,width:radius+HERO_RADIUS,angles:[angle]}];
  }
  const fan=caster.kind==='dreadlord';
  const windup=fan?1.05:.65;
  return [{...base,type:fan?'fan':'hex',r:MISSILE_RANGE,width:15,angles:fan?fanAngles(angle):[angle],life:windup,left:windup}];
}

// Move round a circular obstacle while the direct pursuit step is blocked.
export function advanceEnemy(enemy, dx, dy, radius, props) {
  const stride=Math.hypot(dx,dy);
  if(!stride)return;
  const obstacle=props.find(p=>Math.hypot(enemy.x+dx-p.x,enemy.y+dy-p.y)<radius+p.r);
  if(!obstacle){
    enemy.x+=dx;enemy.y+=dy;enemy.detour=null;return;
  }
  const x=enemy.x-obstacle.x, y=enemy.y-obstacle.y;
  if(enemy.detour?.obstacle!==obstacle){
    const cross=x*dy-y*dx;
    enemy.detour={obstacle,side:Math.abs(cross)>.001?Math.sign(cross):(enemy.id%2?1:-1)};
  }
  const clearance=radius+obstacle.r+.05;
  const angle=Math.atan2(y,x)+enemy.detour.side*stride/clearance;
  enemy.x=obstacle.x+clearance*Math.cos(angle);
  enemy.y=obstacle.y+clearance*Math.sin(angle);
}
