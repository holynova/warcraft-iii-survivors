import {fanAngles} from './attacks.js';
import {beasts} from './content.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function areaHit(b,origin,radius,damage,color,onHit){
  for(const enemy of b.enemies){
    if(enemy.hp<=0||distance(enemy,origin)>=radius)continue;
    b.hurtEnemy(enemy,damage,color);
    if(enemy.hp>0)onHit?.(enemy);
  }
}

export function ground(b,origin,radius,damage,color,{pulses=1,interval=.42,slow=false,effect='ring',
  follow=false,onHit,onPulse,finalMultiplier=1}={}){
  b.zones.push({x:origin.x,y:origin.y,radius,damage,color,slow,effect,pulses,next:interval,interval,
    follow,onHit,onPulse,finalMultiplier});
}

export function tickGround(b,dt){
  for(const zone of b.zones){
    if(zone.follow){zone.x=b.player.x;zone.y=b.player.y;}
    zone.next-=dt;
    if(zone.next>0)continue;
    zone.next+=zone.interval;
    zone.pulses--;
    const damage=zone.pulses===0?zone.damage*zone.finalMultiplier:zone.damage;
    b.effect(zone.effect,zone.x,zone.y,{radius:zone.radius,color:zone.color,life:zone.effect==='nova'?.55:.34,round:true});
    areaHit(b,zone,zone.radius,damage,zone.color,e=>{
      if(zone.slow)e.slow=Math.max(e.slow,.85);
      zone.onHit?.(e,zone);
    });
    if(b.mode!=='playing')return;
    zone.onPulse?.(zone);
    if(b.mode!=='playing')return;
  }
  b.zones=b.zones.filter(zone=>zone.pulses>0);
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
