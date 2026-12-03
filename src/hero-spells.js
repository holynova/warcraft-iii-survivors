import {beasts,skills,spring,world} from './content.js';
import {areaHit,ground} from './talents.js';
import {advanceEnemy} from './attacks.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const ordinary=enemy=>!beasts[enemy.kind].boss;
const alive=enemy=>enemy.hp>0;
const castArt=(b,key,at)=>b.effect(key,at.x,at.y,{life:.46});
const bolt=(b,from,to,beam)=>b.effect('bolt',from.x,from.y-20,{tx:to.x,ty:to.y-21,beam,life:.29});
const missile=(b,from,to,visual,life=.2)=>
  b.effect('missile',from.x,from.y-23,{tx:to.x,ty:to.y-21,visual,life});
const enemiesNear=(b,point,range)=>b.enemies.filter(enemy=>alive(enemy)&&distance(enemy,point)<range);
const nearest=(units,point)=>{
  let best,range=Infinity;
  for(const unit of units){
    const gap=distance(unit,point);
    if(gap<range){best=unit;range=gap;}
  }
  return best;
};

function interrupt(b,enemy){
  if(!ordinary(enemy))return;
  b.hazards=b.hazards.filter(hazard=>hazard.owner!==enemy.id);
  enemy.cast=Math.max(enemy.cast,1.2);
}

function stun(b,enemy,time,cancel=false){
  if(!ordinary(enemy))return;
  enemy.stunnedUntil=Math.max(enemy.stunnedUntil||0,b.t+time);
  if(cancel)interrupt(b,enemy);
}

function mute(b,enemy,time,weaken=false){
  if(!ordinary(enemy))return;
  enemy.mutedUntil=Math.max(enemy.mutedUntil||0,b.t+time);
  if(weaken)enemy.weakenedUntil=Math.max(enemy.weakenedUntil||0,b.t+time);
  interrupt(b,enemy);
}

function heal(b,value,color){
  const p=b.player,amount=Math.min(value,p.maxHp-p.hp);
  if(amount<=0)return false;
  p.hp+=amount;b.sounds.add('heal');
  b.effect('number',p.x,p.y-39,{value:'+'+Math.round(amount),color,life:.66});
  return true;
}

function ward(b,hp,left,source,rank=0){
  if(b.ward?.hp>=hp)return;
  b.ward={hp,left,source,color:skills[source].color,manaRank:rank};
}

function addAlly(b,source,at,stats,options={}){
  const {key,life=5,speed=175,reach=38,spread=0,slow=0,stunFirst=false,split=false,cap=3}=options;
  const existing=b.allies.filter(ally=>ally.source===source);
  if(existing.length>=cap){
    const [displaced]=b.allies.splice(b.allies.indexOf(existing[0]),1);
    if(displaced.source==='resurrection')b.corpses.push(fallenFootman(displaced.x,displaced.y));
  }
  b.allies.push({source,key,x:at.x,y:at.y,left:life,face:1,cd:.18,speed,reach,spread,slow,stunFirst,split,strikes:0,
    color:skills[source].color,damage:stats.damage});
}

const fallenFootman=(x,y)=>({x,y,kind:'footman',until:Infinity});
export const fallenGuards=()=>[fallenFootman(spring.x-85,spring.y-65),fallenFootman(spring.x+55,spring.y-72),fallenFootman(spring.x+23,spring.y+79)];
export const summonAssets={farseer:['spiritwolf','direwolf','shadowwolf'],priestess:['owl'],dreadlord:['infernal'],
  paladin:['footman'],darkranger:['skeleton','ghoul','cryptfiend','necromancer','abomination'],pitlord:['doomguard']};

export function tickAllies(b,dt){
  if(!b.allies.length)return;
  const living=b.enemies.filter(enemy=>alive(enemy)&&distance(enemy,b.player)<430);
  for(const ally of [...b.allies]){
    if(!b.allies.includes(ally))continue;
    ally.prevX=ally.x;ally.prevY=ally.y;
    ally.left-=dt;
    if(ally.left<=0){
      if(ally.source==='resurrection')b.corpses.push(fallenFootman(ally.x,ally.y));
      continue;
    }
    const target=nearest(living.filter(alive),ally);
    const dest=target||b.player;
    const gap=distance(ally,dest)||1;
    if(gap>ally.reach*.88){
      const stride=Math.min(gap,ally.speed*dt);
      ally.x+=(dest.x-ally.x)/gap*stride;ally.y+=(dest.y-ally.y)/gap*stride;
      ally.face=dest.x>=ally.x?1:-1;
    }
    ally.cd-=dt;
    if(!target||ally.cd>0||gap>ally.reach||!ally.damage)continue;
    ally.cd=.88;
    const firstHit=ally.strikes++===0;
    if(ally.stunFirst&&firstHit)stun(b,target,.78,true);
    if(ally.slow)target.slow=Math.max(target.slow,ally.slow);
    if(ally.source==='lavaSpawn')missile(b,ally,target,'lavaSpawn-flight');
    b.hurtEnemy(target,ally.damage,ally.color);
    if(b.mode!=='playing')return;
    if(ally.spread){
      for(const enemy of enemiesNear(b,target,ally.spread))if(enemy!==target)b.hurtEnemy(enemy,ally.damage*.36,ally.color);
      if(b.mode!=='playing')return;
    }
    if(ally.split&&ally.strikes===3){
      addAlly(b,'lavaSpawn',ally,{damage:ally.damage*.58},{life:3,reach:140,spread:ally.spread,cap:4});
    }
  }
  b.allies=b.allies.filter(ally=>ally.left>0);
}

function launch(b,target,key,stats,rank,angle=0,power=1){
  const p=b.player,direction=Math.atan2(target.y-p.y,target.x-p.x)+angle;
  const arrow=key==='blackArrow'||key==='frostArrows',speed=arrow?455:385;
  b.shots.push({x:p.x,y:p.y,dx:Math.cos(direction)*speed,dy:Math.sin(direction)*speed,enemy:false,color:skills[key].color,
    life:stats.range/speed+.08,width:arrow?9:23,power:stats.damage*power,seen:new Set(),
    pierce:arrow?(rank>=3?5:3):undefined,rosterShot:key,rank});
}

export function rosterShotHit(b,shot,enemy){
  const {rosterShot:key,rank,seen}=shot;
  if(key==='blackArrow'&&ordinary(enemy))enemy.blackArrow={rank,until:b.t+3.6,damage:shot.power*.37};
  if(key==='frostArrows'||(key==='shockwave'&&rank>=3))enemy.slow=Math.max(enemy.slow,.65+rank*.14);
  if(key==='frostArrows'&&rank>=5&&seen.size===1)stun(b,enemy,.9,true);
  if(key!=='shockwave')b.effect(key+'-hit',enemy.x,enemy.y-20,{life:.39});
}

function attackMark(b,enemy,key,damage,rank){
  if(!ordinary(enemy)||rank<1)return;
  const marker={rank,damage,until:b.t+3.6};
  if(enemy[key]?.until>b.t&&key==='incinerate'){
    const prior=enemy[key];
    marker.damage=Math.max(prior.damage,Math.min(damage*3,prior.damage+damage));
    marker.rank=Math.max(rank,prior.rank);
  }
  enemy[key]=marker;
}

export function rosterDeath(b,enemy){
  if(!ordinary(enemy))return;
  if(b.hero.id==='lich'){
    b.corpses.push({x:enemy.x,y:enemy.y,kind:enemy.kind,until:b.t+17});
    if(b.corpses.length>24)b.corpses.shift();
  }
  if(enemy.blackArrow?.until>b.t){
    addAlly(b,'blackArrow',enemy,{damage:enemy.blackArrow.damage},{key:'skeleton',life:4.5,spread:enemy.blackArrow.rank>=5?52:0});
  }
  if(enemy.doom?.until>b.t)addAlly(b,'doom',enemy,{damage:enemy.doom.damage},{key:'doomguard',life:6,spread:enemy.doom.rank>=5?70:0,cap:1});
  const flame=enemy.incinerate?.until>b.t?enemy.incinerate:enemy.soulBurn?.until>b.t?enemy.soulBurn:null;
  if(!flame)return;
  const key=enemy.incinerate===flame?'incinerate':'soulBurn';
  const radius=key==='incinerate'?(flame.rank>=3?24+flame.rank*8:24+flame.rank*3):51;
  castArt(b,key==='incinerate'?'incinerate-explosion':key,enemy);
  areaHit(b,enemy,radius,flame.damage,skills[key].color,other=>{
    if(key==='incinerate'&&flame.rank>=5)attackMark(b,other,key,flame.damage*.45,3);
  });
}

export function rosterBonusHit(b,enemy,amount){
  const p=b.player,bash=b.ranks.bash||0,vampiric=b.ranks.vampiric||0;
  if(bash&&distance(p,enemy)<118&&!(b.bashAt>b.t)){
    b.bashAt=b.t+1.75;
    castArt(b,'bash',enemy);stun(b,enemy,.45+bash*.08,bash>=5);
    if(bash>=3)for(const other of enemiesNear(b,enemy,51))if(other!==enemy)stun(b,other,.45,bash>=5);
    amount+=skills.bash.stats(bash).damage;
  }
  if(vampiric&&distance(p,enemy)<112&&(!(b.vampiricAt>b.t)||(vampiric>=3&&ordinary(enemy)&&enemy.hp<=amount))){
    b.vampiricAt=b.t+1.25;
    const color=skills.vampiric.color;
    if(!heal(b,1+vampiric,color)&&vampiric>=5)ward(b,9,1.8,'vampiric');
  }
  return amount*(b.form?.key==='avatar'?1.3:1);
}

export function rosterDamageTaken(b,amount,attacker,attack){
  if(attacker?.weakenedUntil>b.t)amount*=.68;
  if(b.form?.key==='avatar'){
    if(b.form.rank>=3&&attack!=='近身攻击'&&attacker&&ordinary(attacker))return 0;
    amount*=1-(.13+b.form.rank*.03);
  }else if(b.form?.key==='metamorphosis')amount*=.82;
  const rank=b.ranks.evasion||0;
  if(!rank||!attacker||!ordinary(attacker))return amount;
  b.evadeMeter=(b.evadeMeter||0)+skills.evasion.stats(rank).value;
  if(b.evadeMeter<100)return amount;
  b.evadeMeter-=100;
  const color=skills.evasion.color;
  castArt(b,'evasion',b.player);
  if(rank>=3)heal(b,3,color);
  if(rank>=5)ground(b,b.player,80,27,color,{interval:.15,effect:'evasion'});
  return 0;
}

export function reincarnate(b){
  const rank=b.ranks.reincarnation||0;
  if(!rank||b.reincarnateAt>b.t)return false;
  b.player.hp=b.player.maxHp*skills.reincarnation.stats(rank).value/100;
  b.reincarnateAt=b.t+70-5*rank;
  b.invincible=rank>=5?2.5:1.35;
  const color=skills.reincarnation.color;
  castArt(b,'reincarnation',b.player);b.sounds.add('heal');
  if(rank>=3)ground(b,b.player,112,44,color,{interval:.15,effect:'reincarnation',onHit:enemy=>stun(b,enemy,.85,true)});
  return true;
}

export function breakManaShield(b,shield,attacker,amount){
  const rank=shield.manaRank;
  if(rank<3||!rank)return;
  castArt(b,'manaShield',b.player);
  for(const enemy of enemiesNear(b,b.player,83))stun(b,enemy,.75,true);
  if(rank>=5&&attacker)b.hurtEnemy(attacker,amount*.7,shield.color);
}

function reveal(b,center,stats,rank,key){
  const flying=key==='scout';
  if(!flying)castArt(b,key,center);
  for(const enemy of enemiesNear(b,center,stats.radius)){
    if(flying&&rank<3&&beasts[enemy.kind].range)continue;
    enemy.exposed=Math.max(enemy.exposed||0,stats.value/100);
    if(rank>=3&&beasts[enemy.kind].range)interrupt(b,enemy);
  }
  if(flying)for(const gem of b.gems)if(distance(gem,center)<stats.radius)gem.attracted=true;
}

function castReveal(b,stats,rank,targets,key){
  const first=targets.find(enemy=>beasts[enemy.kind].range)||targets[0];
  if(!first)return false;
  reveal(b,first,stats,rank,key);
  if(key==='scout')addAlly(b,key,b.player,stats,{key:'owl',life:2,speed:290,reach:64,cap:1});
  if(rank>=5)reveal(b,b.player,stats,rank,key);
  return true;
}

function curseDoom(b,enemy,damage,rank){
  const color=skills.doom.color;
  attackMark(b,enemy,'doom',damage*1.65,rank);
  if(rank>=3)mute(b,enemy,2.6);
  ground(b,enemy,0,0,color,{pulses:4,interval:.52,onPulse:()=>{
    if(!alive(enemy))return;
    castArt(b,'doom',enemy);
    b.hurtEnemy(enemy,damage,color);
  }});
}

function recoverCorpses(b,stats,rank,ritual){
  const key=ritual?'darkRitual':'resurrection',color=skills[key].color,p=b.player;
  const fallen=b.corpses.filter(corpse=>corpse.until>b.t&&(ritual||corpse.kind==='footman')&&distance(corpse,p)<stats.range)
    .sort((a,c)=>distance(a,p)-distance(c,p)).slice(0,ritual?1:rank>=3?3:2);
  if(!fallen.length)return false;
  b.corpses=b.corpses.filter(corpse=>!fallen.includes(corpse));
  for(const corpse of fallen){
    castArt(b,key,corpse);
    if(ritual){
      for(const spell of Object.keys(b.cooldowns))if(spell!==key)b.cooldowns[spell]*=1-stats.value/100;
      if(rank>=3)heal(b,5+rank,color);
      if(rank>=5)for(const enemy of enemiesNear(b,corpse,88))enemy.exposed=Math.max(enemy.exposed||0,2.2);
    }else addAlly(b,key,corpse,stats,{key:corpse.kind,life:3.8+rank*.48,cap:rank>=3?3:2});
  }
  if(!ritual&&rank>=5)ward(b,23,2.6,'resurrection');
  return true;
}

function movingTornado(b,center,stats,rank,color){
  const player=b.player;
  const dragEnemy=(enemy,zone)=>{
    if(rank<3||!ordinary(enemy)||enemy.charge)return;
    const gap=distance(zone,enemy)||1;
    advanceEnemy(enemy,(zone.x-enemy.x)/gap*17,(zone.y-enemy.y)/gap*17,beasts[enemy.kind].radius,b.props);
  };
  const heading=Math.atan2(center.y-player.y,center.x-player.x);
  ground(b,center,stats.radius,stats.damage,color,{pulses:5,interval:.48,loop:'tornado',slow:true,onHit:dragEnemy,onPulse:zone=>{
    if(!zone.pulses&&rank>=5){
      for(const offset of [-1,1])ground(b,{x:zone.x-Math.sin(heading)*58*offset,y:zone.y+Math.cos(heading)*58*offset},stats.radius*.66,stats.damage*.6,color,{pulses:2,loop:'tornado',slow:true});
    }
    zone.x=Math.max(30,Math.min(world.w-30,zone.x+Math.cos(heading)*23));
    zone.y=Math.max(32,Math.min(world.h-32,zone.y+Math.sin(heading)*23));
  }});
}

export const rosterCasts={
  resurrection:({b,stats,rank})=>recoverCorpses(b,stats,rank,false),
  darkRitual:({b,stats,rank})=>recoverCorpses(b,stats,rank,true),
  manaShield:({b,stats,rank})=>{
    ward(b,stats.value,stats.interval+.1,'manaShield',rank);
    return true;
  },
  stormBolt:({b,stats,rank,color,first,targets})=>{
    missile(b,b.player,first,'stormBolt-flight');
    castArt(b,'stormBolt',first);
    stun(b,first,.52+.12*rank,true);
    b.hurtEnemy(first,stats.damage,color);
    if(b.mode!=='playing')return;
    if(rank>=3)for(const enemy of enemiesNear(b,first,69))stun(b,enemy,.42);
    const other=rank>=5&&nearest(targets.filter(enemy=>enemy!==first&&alive(enemy)),first);
    if(other&&b.mode==='playing'){
      missile(b,first,other,'stormBolt-flight');
      castArt(b,'stormBolt',other);stun(b,other,.6,true);b.hurtEnemy(other,stats.damage*.73,color);
    }
  },
  avatar:({b,stats,rank,color})=>{
    b.form={key:'avatar',rank,left:stats.value/100,color};
    castArt(b,'avatar',b.player);
    if(rank>=5)for(const enemy of enemiesNear(b,b.player,94))stun(b,enemy,.85,true);
  },
  feralSpirit:({b,stats,rank})=>{
    const key=rank>=5?'shadowwolf':rank>=3?'direwolf':'spiritwolf';
    b.allies=b.allies.filter(ally=>ally.source!=='feralSpirit');
    for(const side of [-1,1]){
      addAlly(b,'feralSpirit',{x:b.player.x+side*28,y:b.player.y},stats,{key,life:5.7,slow:rank>=3?.85:0,spread:rank>=5?45:0,stunFirst:rank>=5,cap:2});
    }
    castArt(b,'feralSpirit',b.player);
  },
  farSight:({b,stats,rank,targets})=>castReveal(b,stats,rank,targets,'farSight'),
  scout:({b,stats,rank,targets})=>castReveal(b,stats,rank,targets,'scout'),
  shockwave:({b,stats,rank,first})=>{
    launch(b,first,'shockwave',stats,rank);
    if(rank>=5)for(const angle of [-.25,.25])launch(b,first,'shockwave',stats,rank,angle,.48);
  },
  warStomp:({b,stats,rank,color})=>{
    const p=b.player;
    castArt(b,'warStomp',p);
    areaHit(b,p,stats.radius,stats.damage,color,enemy=>stun(b,enemy,.66,rank>=3));
    if(rank>=5)ground(b,p,stats.radius,stats.damage*.65,color,{interval:.49,effect:'warStomp',onHit:enemy=>stun(b,enemy,.44)});
  },
  manaBurn:({b,stats,rank,color,first,targets})=>{
    const primary=targets.find(enemy=>beasts[enemy.kind].range)||first;
    const burn=(from,enemy,factor)=>{
      const caster=beasts[enemy.kind].range;
      bolt(b,from,enemy,'manaburn-beam');
      b.hurtEnemy(enemy,stats.damage*(caster?1.55:1)*factor,color);
      if(caster&&alive(enemy)){
        enemy.cast=Math.max(enemy.cast,.80+rank*.32);
        if(rank>=3)interrupt(b,enemy);
      }
    };
    burn(b.player,primary,1);
    const other=rank>=5&&nearest(targets.filter(enemy=>enemy!==primary&&alive(enemy)&&beasts[enemy.kind].range&&distance(enemy,primary)<131),primary);
    if(other&&b.mode==='playing')burn(primary,other,.75);
  },
  immolation:({b,stats,rank,color})=>{
    ground(b,b.player,stats.radius,stats.damage,color,{pulses:3,interval:.32,loop:'immolation',follow:true,slow:rank>=3,finalRadiusMultiplier:rank>=5?1.44:1});
  },
  metamorphosis:({b,stats,rank,color})=>{
    b.form={key:'metamorphosis',rank,left:1.7+.35*rank,color};
    if(rank>=3)ward(b,19+rank*4,b.form.left,'metamorphosis');
    ground(b,b.player,stats.range,0,color,{pulses:4,interval:.56,follow:true,
      onPulse:()=>{
        const p=b.player,targets=enemiesNear(b,p,stats.range).sort((a,c)=>distance(p,a)-distance(p,c));
        for(const enemy of targets.slice(0,rank>=5?3:2)){
          missile(b,p,enemy,'metamorphosis-flight');b.hurtEnemy(enemy,stats.damage,color);
        }
      }});
  },
  inferno:({b,stats,rank,color,first})=>{
    castArt(b,'inferno',first);
    areaHit(b,first,stats.radius,stats.damage,color,enemy=>{if(rank>=3)stun(b,enemy,1,true);});
    if(b.mode==='playing')addAlly(b,'inferno',first,{damage:stats.damage*.56},{key:'infernal',life:5.8,spread:rank>=5?70:0,cap:1});
  },
  blackArrow:({b,stats,rank,first})=>launch(b,first,'blackArrow',stats,rank),
  frostArrows:({b,stats,rank,first})=>launch(b,first,'frostArrows',stats,rank),
  silence:({b,stats,rank,color,first,targets})=>{
    const center=targets.find(enemy=>beasts[enemy.kind].range)||first;
    const apply=enemy=>mute(b,enemy,stats.value/100,rank>=3);
    castArt(b,'silence',center);
    for(const enemy of enemiesNear(b,center,stats.radius))apply(enemy);
    if(rank>=5)ground(b,center,stats.radius,0,color,{pulses:3,interval:.42,effect:'silence',onHit:apply});
  },
  lifeDrain:({b,stats,rank,color,first})=>{
    let target=first;
    ground(b,first,0,0,color,{pulses:3,interval:.4,onPulse:()=>{
      if(!alive(target)&&rank>=3)target=nearest(enemiesNear(b,target,106),target)||target;
      if(!alive(target)||distance(target,b.player)>stats.range+65)return;
      bolt(b,target,b.player,'lifedrain-beam');
      const damage=Math.min(stats.damage,target.hp);
      b.hurtEnemy(target,damage,color);
      if(b.mode!=='playing')return;
      if(!heal(b,2+damage*.10,color)&&rank>=5)ward(b,12+damage*.30,2.2,'lifeDrain');
    }});
  },
  charm:({b,stats,rank,targets})=>{
    const enemies=targets.filter(ordinary).slice(0,rank>=3?2:1);
    if(!enemies.length)return false;
    for(const enemy of enemies){
      interrupt(b,enemy);enemy.hp=0;
      castArt(b,'charm',enemy);
      addAlly(b,'charm',enemy,stats,{key:enemy.kind,life:4+rank*.6,stunFirst:rank>=5,cap:rank>=3?2:1});
    }
  },
  forkedLightning:({b,stats,rank,color,targets})=>{
    const direct=targets.slice(0,rank>=3?4:3);
    for(const enemy of direct){
      if(!alive(enemy)||b.mode!=='playing')continue;
      bolt(b,b.player,enemy,'forked-beam');
      b.hurtEnemy(enemy,stats.damage,color);
      if(rank>=3)enemy.slow=Math.max(enemy.slow,.72);
      if(rank>=5)for(const other of enemiesNear(b,enemy,61))if(!direct.includes(other))b.hurtEnemy(other,stats.damage*.36,color);
    }
  },
  tornado:({b,stats,rank,color,first})=>movingTornado(b,first,stats,rank,color),
  rainOfFire:({b,stats,rank,color,first})=>{
    ground(b,first,stats.radius,stats.damage,color,{pulses:3,interval:.37,effect:'rainOfFire',finalRadiusMultiplier:rank>=5?1.37:1,
      onHit:rank>=3?(enemy,zone)=>{
        if(zone.pulses!==2)return;
        enemy.burnLeft=1.1;enemy.burnNext=.5;enemy.burnPower=stats.damage*.4;
      }:undefined});
  },
  howl:({b,stats,rank})=>{
    const p=b.player;
    castArt(b,'howl',p);
    for(const enemy of enemiesNear(b,p,stats.radius)){
      enemy.weakenedUntil=b.t+stats.value/100;
      if(rank>=3&&ordinary(enemy)){
        const gap=distance(p,enemy)||1;
        advanceEnemy(enemy,(enemy.x-p.x)/gap*25,(enemy.y-p.y)/gap*25,beasts[enemy.kind].radius,b.props);
      }
      if(rank>=5&&ordinary(enemy))enemy.exposed=Math.max(enemy.exposed||0,stats.value/100);
    }
  },
  cleave:({b,stats,rank,color,first,targets})=>{
    const p=b.player;
    const strike=(enemy,factor)=>{
      castArt(b,'cleave',enemy);
      b.hurtEnemy(enemy,factor*stats.damage,color);
      for(const other of enemiesNear(b,enemy,stats.radius)){
        if(other===enemy)continue;
        b.hurtEnemy(other,factor*stats.damage*.55,color);
        if(rank>=3)other.slow=Math.max(other.slow,.8);
      }
    };
    strike(first,1);
    const rear=rank>=5&&targets.find(enemy=>alive(enemy)&&(first.x-p.x)*(enemy.x-p.x)+(first.y-p.y)*(enemy.y-p.y)<0);
    if(rear&&b.mode==='playing')strike(rear,.8);
  },
  doom:({b,stats,rank,first,targets})=>curseDoom(b,targets.find(ordinary)||first,stats.damage,rank),
  soulBurn:({b,stats,rank,color,targets})=>{
    for(const enemy of targets.slice(0,rank>=4?4:rank>=2?3:2)){
      if(!alive(enemy)||b.mode!=='playing')continue;
      if(ordinary(enemy))enemy.weakenedUntil=b.t+1.6;
      if(rank>=3)mute(b,enemy,.84);
      if(rank>=5)attackMark(b,enemy,'soulBurn',stats.damage*.44,rank);
      castArt(b,'soulBurn',enemy);
      b.hurtEnemy(enemy,stats.damage,color);
      if(!alive(enemy))continue;
      enemy.burnLeft=1.15;enemy.burnNext=.45;enemy.burnPower=stats.damage*.38;
    }
  },
  incinerate:({b,stats,rank,color,first,targets})=>{
    for(const enemy of [first,...targets.filter(enemy=>enemy!==first&&distance(enemy,first)<stats.radius).slice(0,2)]){
      if(!alive(enemy)||b.mode!=='playing')continue;
      castArt(b,'incinerate',enemy);
      attackMark(b,enemy,'incinerate',stats.damage,rank);
      b.hurtEnemy(enemy,stats.damage*.7,color);
    }
  },
  lavaSpawn:({b,stats,rank,first})=>{
    addAlly(b,'lavaSpawn',first,stats,{reach:145,life:6,split:rank>=3,spread:rank>=5?46:0,cap:2});
  },
  volcano:({b,stats,rank,color,first})=>{
    const after=zone=>{
      if(rank<5||zone.pulses)return;
      for(const side of [-1,1])ground(b,{x:zone.x+63*side,y:zone.y},54,stats.damage*.5,color,{pulses:2,interval:.33,loop:'volcano',effect:'volcano-impact'});
    };
    ground(b,first,stats.radius,stats.damage,color,{pulses:4,interval:.51,loop:'volcano',effect:'volcano-impact',
      onHit:(enemy,zone)=>{if(rank>=3&&zone.pulses===3)stun(b,enemy,.83,true);},onPulse:after});
  }
};

export const untargetedRosterSpells=new Set(['resurrection','darkRitual','manaShield']);
