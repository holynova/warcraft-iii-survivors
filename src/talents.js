import {fanAngles} from './attacks.js';
import {beasts,skills} from './content.js';
import {frostArmorStats,sleepStats} from './skills.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function frostArmorHit(b,attacker,rank){
  const {slow}=frostArmorStats(rank);
  attacker.slow=Math.max(attacker.slow,slow);
  if(rank>=3&&!beasts[attacker.kind].boss)attacker.root=Math.max(attacker.root||0,.55);
  if(rank<5||b.t<b.frostArmorReadyAt)return;
  b.frostArmorReadyAt=b.t+4;
  const radius=89,color=skills.frostArmor.color;
  b.effect('nova',b.player.x,b.player.y,{radius,color,life:.55});
  for(const enemy of b.enemies){
    if(enemy.hp>0&&distance(enemy,b.player)<radius)enemy.slow=Math.max(enemy.slow,slow);
  }
}

export function putToSleep(b,origin,range,duration,rank){
  let nearest=range,target;
  for(const enemy of b.enemies){
    if(enemy===origin||enemy.hp<=0||beasts[enemy.kind].boss||enemy.sleep?.until>b.t)continue;
    const gap=distance(enemy,origin);
    if(gap>=nearest)continue;
    nearest=gap;target=enemy;
  }
  if(!target)return false;
  target.sleep={until:b.t+duration,rank};
  b.hazards=b.hazards.filter(hazard=>hazard.owner!==target.id);
  b.effect('ring',target.x,target.y,{radius:35,color:skills.sleep.color,round:true});
  return true;
}

export function wakeEnemy(b,enemy){
  const {rank}=enemy.sleep;
  enemy.sleep=null;
  if(enemy.hp<=0)return;
  if(rank>=3)enemy.slow=Math.max(enemy.slow,1.15);
  if(rank>=5)putToSleep(b,enemy,96,sleepStats(rank).duration/2,3);
}

export function ensnare(b,stats,rank){
  const eligible=enemy=>enemy.hp>0&&!beasts[enemy.kind].boss&&!(enemy.net?.until>b.t);
  let nearest=stats.range,target;
  for(const enemy of b.enemies){
    if(!eligible(enemy))continue;
    const gap=distance(enemy,b.player);
    if(gap>=nearest)continue;
    nearest=gap;target=enemy;
  }
  if(!target)return false;
  const targets=[target];
  const spread=82;
  if(rank>=5){
    const nearby=b.enemies.filter(enemy=>enemy!==target&&eligible(enemy)&&distance(enemy,target)<spread);
    nearby.sort((a,c)=>distance(a,target)-distance(c,target));
    targets.push(...nearby.slice(0,2));
  }
  for(const enemy of targets)enemy.net={until:b.t+stats.duration,exposes:rank>=3};
  b.effect('ring',target.x,target.y,{radius:rank>=5?spread:30,color:skills.ensnare.color,round:true});
  return true;
}

export function areaHit(b,origin,radius,damage,color,onHit,multiplier=1){
  for(const enemy of b.enemies){
    if(enemy.hp<=0||distance(enemy,origin)>=radius)continue;
    const base=typeof damage==='function'?damage(enemy):damage;
    if(base>0)b.hurtEnemy(enemy,base*multiplier,color);
    if(b.mode!=='playing')return;
    if(enemy.hp>0)onHit?.(enemy);
  }
}

export function ground(b,origin,radius,damage,color,{pulses=1,interval=.42,slow=false,effect='ring',
  follow=false,onHit,onPulse,finalMultiplier=1,finalRadiusMultiplier=1,visual=true}={}){
  b.zones.push({x:origin.x,y:origin.y,radius,damage,color,slow,effect,pulses,next:interval,interval,
    follow,onHit,onPulse,finalMultiplier,finalRadiusMultiplier,visual});
}

export function nextPulseRadius(zone){
  return zone.pulses===1?zone.radius*zone.finalRadiusMultiplier:zone.radius;
}

export function tickGround(b,dt){
  for(const zone of b.zones){
    if(zone.follow){zone.x=b.player.x;zone.y=b.player.y;}
    zone.next-=dt;
    if(zone.next>0)continue;
    zone.next+=zone.interval;
    const radius=nextPulseRadius(zone);
    zone.pulses--;
    const multiplier=zone.pulses===0?zone.finalMultiplier:1;
    if(zone.visual)b.effect(zone.effect,zone.x,zone.y,{radius,color:zone.color,life:zone.effect==='nova'?.55:.34,round:true});
    if(zone.damage||zone.slow||zone.onHit)areaHit(b,zone,radius,zone.damage,zone.color,e=>{
      if(zone.slow)e.slow=Math.max(e.slow,.85);
      zone.onHit?.(e,zone);
    },multiplier);
    if(b.mode!=='playing')return;
    zone.onPulse?.(zone);
    if(b.mode!=='playing')return;
  }
  b.zones=b.zones.filter(zone=>zone.pulses>0);
}

export function deathAndDecay(b,target,stats,rank,color){
  const decayDamage=enemy=>{
    const base=enemy.maxHp*stats.maxHpPercent/100;
    // The cap applies before damage modifiers such as exposure.
    return beasts[enemy.kind].boss?Math.min(base,stats.damage):base;
  };
  ground(b,target,stats.radius,decayDamage,color,{pulses:5,interval:.6,
    slow:rank>=3,finalRadiusMultiplier:rank>=5?1.45:1});
}

export function quake(b,target,stats,rank,color){
  const pulses=rank>=5?4:3;
  const freezeFirst=(enemy,zone)=>{
    if(zone.pulses===pulses-1&&!beasts[enemy.kind].boss)enemy.root=Math.max(enemy.root||0,.64);
  };
  ground(b,target,stats.radius,stats.damage,color,{pulses,interval:.54,slow:true,
    onHit:rank>=3?freezeFirst:undefined,finalMultiplier:rank>=5?2:1});
}

export function lightningShield(b,stats,rank,color){
  const arc=zone=>{
    let target,closest=zone.radius+82;
    for(const enemy of b.enemies){
      if(enemy.hp<=0)continue;
      const d=distance(zone,enemy);
      if(d>=zone.radius&&d<closest){target=enemy;closest=d;}
    }
    if(!target)return;
    b.effect('bolt',zone.x,zone.y-22,{tx:target.x,ty:target.y-18,color,secondary:true,life:.29});
    b.hurtEnemy(target,zone.damage,color);
    if(target.hp>0)target.slow=Math.max(target.slow,.85);
  };
  ground(b,b.player,stats.radius,stats.damage,color,{pulses:4,interval:.56,follow:true,
    slow:rank>=3,onPulse:rank>=5?arc:undefined});
}

export function swarm(b,target,stats,rank,color){
  const p=b.player,aim=Math.atan2(target.y-p.y,target.x-p.x);
  const speed=310,seen=new Set(),cast={heal:rank>=5?3:0};
  for(const angle of fanAngles(aim)){
    b.shots.push({x:p.x,y:p.y,dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed,enemy:false,
      color,life:(stats.range+15)/speed,power:stats.damage,width:15,seen,visual:'swarm',slow:rank>=3?1.25:0,cast});
  }
}

export function volley(b,target,stats,rank,color){
  const p=b.player,aim=Math.atan2(target.y-p.y,target.x-p.x);
  const trueshot=b.ranks.trueshot||0;
  const angles=stats.arrows===3?[-.17,0,.17]:[0];
  for(const offset of angles){
    const angle=aim+offset;
    b.shots.push({x:p.x,y:p.y,dx:Math.cos(angle)*420,dy:Math.sin(angle)*420,enemy:false,
      color,life:(stats.range+45)/420,power:stats.damage,pierce:stats.targets,seen:new Set(),
      burst:rank>=5,slow:trueshot>=3?1:0,secondHitBonus:trueshot>=5});
  }
}
