import {spellStats, armorBonus, absorbRange} from './skills.js';
import {HERO_RADIUS, CHARGE_TIME, MISSILE_SPEED, planHazards, advanceEnemy, distanceToSegment} from './attacks.js';
import {beasts, heroes, missions, skills, MAX_RANK, world, spring, propsFor} from './content.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const TAU=Math.PI*2;
function settle(e,r,props){
  e.x=clamp(e.x,34,world.w-34); e.y=clamp(e.y,40,world.h-32);
  for(const p of props){
    const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy),space=r+p.r;
    if(d<space){e.x=p.x+(d?dx/d:1)*space;e.y=p.y+(d?dy/d:0)*space;}
  }
}

export class Battle{
  constructor(hero=heroes[0],mission=missions[0],random=Math.random){
    this.hero=hero;this.mission=mission;this.random=random;this.props=propsFor(mission.id);
    this.player={x:800,y:650,hp:hero.hp,maxHp:hero.hp,face:1,moving:false};
    this.enemies=[];this.gems=[];this.effects=[];this.shots=[];this.hazards=[];
    this.t=0;this.spawnIn=1.3;this.nextId=1;this.kills=0;this.level=1;this.xp=0;this.need=6;
    this.ranks={[hero.signature]:1};this.cooldowns={};this.invincible=0;this.springIn=0;
    this.mode='playing';this.choices=[];this.bossEntered=false;this.phase=0;this.sounds=new Set();
    for(let i=0;i<8;i++)this.spawn(mission.units[0],132+i*17,TAU*i/8+.38);
  }
  get boss(){return this.enemies.find(e=>beasts[e.kind].boss && e.hp>0);}
  get stage(){return this.bossEntered?3:Math.min(2,Math.floor(this.t/(this.mission.duration/3)));}
  spawn(kind,range=315+this.random()*85,angle=this.random()*TAU){
    const stat=beasts[kind],p=this.player;
    // Aim inward at the arena edge so new enemies have approach distance.
    let dx=Math.cos(angle)*range,dy=Math.sin(angle)*range;
    if(p.x+dx<35||p.x+dx>world.w-35)dx=-dx;
    if(p.y+dy<40||p.y+dy>world.h-35)dy=-dy;
    const progress=Math.min(1,this.t/this.mission.duration);
    const hp=stat.hp*(stat.boss?this.mission.pressure*1.45:(1.15+progress*.65)*this.mission.pressure);
    const e={kind,id:this.nextId++,x:p.x+dx,y:p.y+dy,hp,maxHp:hp,slow:0,flash:0,face:dx>0?-1:1,cast:stat.boss?2.1:1.6+this.random()*2};
    settle(e,stat.radius,this.props);this.enemies.push(e);return e;
  }
  effect(type,x,y,details={}){
    const lifetime=details.life??.38;
    this.effects.push({type,x,y,...details,left:lifetime,life:lifetime});
  }
  hurtEnemy(e,amount,color){
    if(this.mode!=='playing'||e.hp<=0)return;
    e.hp-=amount;e.flash=.11;
    this.effect('number',e.x,e.y-beasts[e.kind].size*.65,{value:Math.round(amount),color,life:.58});
    if(e.hp>0)return;
    this.kills++;this.effect('fall',e.x,e.y,{kind:e.kind,face:e.face,life:.38});
    if(beasts[e.kind].boss){this.mode='victory';this.sounds.add('victory');return;}
    const value=beasts[e.kind].xp;
    const near=this.gems.find(g=>distance(g,e)<14);
    if(near)near.value+=value;else this.gems.push({x:e.x,y:e.y,value,age:0,attracted:false});
    if(this.gems.length>220){
      const first=this.gems.shift();
      let nearest=this.gems[0];for(const g of this.gems)if(distance(g,first)<distance(nearest,first))nearest=g;
      nearest.value+=first.value;
    }
  }
  hurtPlayer(amount,kind,attack){
    if(this.invincible>0||this.mode!=='playing')return;
    this.player.hp=Math.max(0,this.player.hp-amount);this.invincible=.8;this.sounds.add('hurt');
    this.effect('hurt',this.player.x,this.player.y,{color:'#ee695b',radius:28,life:.28});
    if(!this.player.hp){this.mode='defeat';this.fatalHit={kind,attack};}
  }
  choose(index){
    if(this.mode!=='upgrade'||!this.choices[index])return;
    const key=this.choices[index];this.ranks[key]=(this.ranks[key]||0)+1;
    if(key==='armor'){this.player.maxHp+=armorBonus.hp;this.player.hp=Math.min(this.player.maxHp,this.player.hp+armorBonus.heal);}
    this.mode='playing';this.choices=[];this.invincible=Math.max(this.invincible,.65);this.checkLevel();
  }
  checkLevel(){
    if(this.mode!=='playing'||this.xp<this.need)return;
    this.xp-=this.need;this.level++;this.need=Math.round(this.need*1.2+2);
    this.player.hp=Math.min(this.player.maxHp,this.player.hp+3);
    const pool=Object.keys(skills).filter(k=>(this.ranks[k]||0)<MAX_RANK);
    if(!pool.length)return;
    for(let i=pool.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    // Keep both a way to deepen the build and a way to branch out while both exist.
    this.choices=pool.slice(0,3);
    const missing=this.choices.every(k=>!this.ranks[k])?pool.find(k=>this.ranks[k])
      :this.choices.every(k=>this.ranks[k])?pool.find(k=>!this.ranks[k]):undefined;
    if(missing)this.choices[this.choices.length-1]=missing;
    this.mode='upgrade';this.sounds.add('level');
  }
  cast(key,rank){
    const p=this.player,color=skills[key].color;
    const stats=spellStats(key,rank,this.hero.signature,this.ranks.aura||0);
    const range=stats.range;
    const targets=this.enemies.filter(e=>e.hp>0&&distance(e,p)<range).sort((a,b)=>distance(a,p)-distance(b,p));
    if(!targets.length)return .10;
    const first=targets[0];p.face=first.x>=p.x?1:-1;
    const hit=e=>this.hurtEnemy(e,stats.damage,color);
    this.sounds.add('cast');
    if(key==='holy'||key==='storm'){
      const icy=key==='storm',radius=stats.radius;
      this.effect(key,first.x,first.y,{radius,color,life:icy?.76:.6});
      for(const e of this.enemies)if(e.hp>0&&distance(e,first)<radius){
        hit(e);if(icy)e.slow=1.8;
      }
    }else if(key==='chain'){
      let from=p,next=first;const seen=new Set();
      for(let i=0;next&&i<stats.targets;i++){
        const target=next;this.effect('bolt',from.x,from.y-22,{tx:target.x,ty:target.y-18,color,secondary:i>0,life:.29});
        seen.add(target.id);hit(target);from=target;
        next=this.enemies.filter(e=>e.hp>0&&!seen.has(e.id)&&distance(e,from)<stats.jump)
          .sort((a,b)=>distance(a,from)-distance(b,from))[0];
      }
    }else if(key==='arrow'){
      const aim=Math.atan2(first.y-p.y,first.x-p.x);
      const angles=stats.arrows===3?[-.13,0,.13]:[0];
      for(const offset of angles)this.shots.push({x:p.x,y:p.y,dx:Math.cos(aim+offset)*420,dy:Math.sin(aim+offset)*420,
        enemy:false,color,life:.83,power:stats.damage,pierce:stats.targets,seen:new Set()});
    }else if(key==='clap'){
      this.effect('clap',p.x,p.y,{color,radius:range,life:.55});
      for(const e of targets){hit(e);const d=distance(p,e)||1;if(e.charge||this.hazards.some(h=>h.owner===e.id))continue;
        const push=beasts[e.kind].boss?5:stats.push;
        e.x+=(e.x-p.x)/d*push;e.y+=(e.y-p.y)/d*push;settle(e,beasts[e.kind].radius,this.props);}
    }else if(key==='stars'){
      for(const e of targets.slice(0,stats.targets)){this.effect('stars',e.x,e.y,{color,life:.68});hit(e);}
    }
    return stats.interval;
  }
  planAttack(e){
    this.hazards.push(...planHazards(e,this.player,beasts[e.kind].radius,this.props));
    if(beasts[e.kind].boss)this.sounds.add('windup');
    e.cast=beasts[e.kind].boss?2.7:3.5;
  }
  release(h){
    const e=this.enemies.find(v=>v.id===h.owner&&v.hp>0);
    if(!e)return;
    if(h.type==='frost'){
      this.effect('nova',h.x,h.y,{radius:h.r,color:'#98daff',life:.55});
      if(distance(this.player,h)<=h.r)this.hurtPlayer(Math.round(32*this.mission.pressure),e.kind,'霜冻新星');
    }else if(h.type==='charge'){
      e.charge={remaining:h.r,angle:h.angle,speed:h.r/CHARGE_TIME,width:h.width};
      this.effect('ring',h.x,h.y,{radius:38,color:'#f68e77'});
    }else{
      for(const angle of h.angles)this.shots.push({x:h.x,y:h.y,dx:Math.cos(angle)*MISSILE_SPEED,dy:Math.sin(angle)*MISSILE_SPEED,
        power:Math.round((h.type==='fan'?29:13)*this.mission.pressure),life:h.r/MISSILE_SPEED,width:h.width,kind:e.kind,color:h.type==='fan'?'#c9ef80':'#b99df8',enemy:true});
    }
  }
  tick(dt,input={x:0,y:0}){
    if(this.mode!=='playing'||dt<=0)return;
    dt=Math.min(dt,.05);this.t+=dt;const p=this.player,progress=Math.min(1,this.t/this.mission.duration);
    this.invincible=Math.max(0,this.invincible-dt);this.springIn=Math.max(0,this.springIn-dt);
    const length=Math.hypot(input.x,input.y);p.moving=length>.02;
    if(p.moving){const factor=this.hero.speed*dt/Math.max(1,length);p.x+=input.x*factor;p.y+=input.y*factor;
      if(Math.abs(input.x)>.08)p.face=Math.sign(input.x);settle(p,HERO_RADIUS,this.props);}
    if(this.springIn===0&&p.hp<p.maxHp&&distance(p,spring)<83){
      const heal=Math.min(24,p.maxHp-p.hp);p.hp+=heal;this.springIn=28;
      this.effect('number',p.x,p.y-40,{value:'+'+Math.round(heal),color:'#9ff5ac',life:1.1});this.sounds.add('heal');
    }
    if(!this.bossEntered&&this.t>=this.mission.duration){
      this.bossEntered=true;this.spawn(this.mission.boss,228);this.sounds.add('boss');
    }
    this.spawnIn-=dt;
    if(this.spawnIn<=0){
      const cap=this.bossEntered?35:90;
      const count=this.bossEntered?1:1+Math.floor(progress*4);
      for(let i=0;i<count&&this.enemies.length<cap;i++){
        const upper=this.stage===0?(this.t<10?1:2):this.stage===1?3:4;
        this.spawn(this.mission.units[Math.floor(this.random()*upper)]);
      }
      this.spawnIn=this.bossEntered?1.45:(.86-.31*progress)/this.mission.pressure;
    }
    for(const [key,rank] of Object.entries(this.ranks)){
      if(key==='aura'||key==='armor')continue;
      this.cooldowns[key]=(this.cooldowns[key]||0)-dt;
      if(this.cooldowns[key]<=0)this.cooldowns[key]=this.cast(key,rank);
      if(this.mode!=='playing')return;
    }
    const grid=new Map();
    for(const e of this.enemies){
      if(e.hp<=0)continue;
      const s=beasts[e.kind],dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1;
      e.flash=Math.max(0,e.flash-dt);e.slow=Math.max(0,e.slow-dt);e.cast-=dt;
      const busy=this.hazards.some(h=>h.owner===e.id);
      const charging=Boolean(e.charge);
      if(charging){
        const c=e.charge, from={x:e.x,y:e.y};
        const step=Math.min(c.remaining,c.speed*dt);
        e.x+=Math.cos(c.angle)*step;e.y+=Math.sin(c.angle)*step;c.remaining-=step;
        if(distanceToSegment(p,from,e)<=c.width)this.hurtPlayer(Math.round(36*this.mission.pressure),e.kind,'死亡冲锋');
        if(c.remaining<=0)e.charge=null;
      }else if(!busy){
        const stride=s.speed*(e.slow?.52:1)*(1+progress*.2)*dt;
        const approach=s.range&&d<s.range?(d<s.range*.65?-.55:0):1;
        advanceEnemy(e,dx/d*stride*approach,dy/d*stride*approach,s.radius,this.props);e.face=dx>=0?1:-1;
      }
      const gx=Math.floor(e.x/35),gy=Math.floor(e.y/35);
      if(!busy&&!charging)for(let ix=gx-1;ix<=gx+1;ix++)for(let iy=gy-1;iy<=gy+1;iy++){
        const group=grid.get(ix+','+iy);if(!group)continue;
        for(const o of group){
          const x=e.x-o.x,y=e.y-o.y,sep=Math.hypot(x,y)||.1,overlap=(s.radius+beasts[o.kind].radius)*.72-sep;
          if(overlap>0){const push=Math.min(overlap,dt*67);e.x+=(x||.1)/sep*push;e.y+=y/sep*push;}
        }
      }
      const cell=gx+','+gy;if(!grid.has(cell))grid.set(cell,[]);grid.get(cell).push(e);
      settle(e,s.radius,this.props);
      if(!busy&&!charging&&(s.boss||s.range)&&distance(e,p)<(s.boss?260:230)&&e.cast<=0)this.planAttack(e);
      if(!charging&&distance(e,p)<s.radius+HERO_RADIUS)this.hurtPlayer(Math.ceil(s.hit*(1+progress*.4)*this.mission.pressure),e.kind,'近身攻击');
      if(this.mode!=='playing')return;
    }
    if(this.mode!=='playing')return;
    for(const h of this.hazards){h.left-=dt;if(h.left<=0)this.release(h);if(this.mode!=='playing')return;}
    this.hazards=this.hazards.filter(h=>h.left>0&&this.enemies.some(e=>e.id===h.owner&&e.hp>0));
    for(const shot of this.shots){
      const from={x:shot.x,y:shot.y}, travelTime=Math.min(dt,shot.life);
      shot.x+=shot.dx*travelTime;shot.y+=shot.dy*travelTime;shot.life-=dt;
      if(shot.enemy){
        if(distanceToSegment(p,from,shot)<=shot.width){
          this.hurtPlayer(shot.power,shot.kind,shot.kind==='dreadlord'?'腐臭蜂群':'暗影弹');shot.life=0;
        }
      }
      else for(const e of this.enemies){
        if(e.hp<=0||shot.seen.has(e.id)||distanceToSegment(e,from,shot)>beasts[e.kind].radius+7)continue;
        shot.seen.add(e.id);this.effect('arrow-hit',e.x,e.y-18,{life:.28});this.hurtEnemy(e,shot.power,shot.color);
        if(this.mode!=='playing')return;
        if(--shot.pierce===0){shot.life=0;break;}
      }
      if(this.mode!=='playing')return;
    }
    this.shots=this.shots.filter(s=>s.life>0);
    for(const gem of this.gems){
      gem.age+=dt;const d=distance(gem,p);
      if(d<absorbRange(this.ranks.aura||0))gem.attracted=true;
      if(gem.attracted){const move=Math.min(d,dt*(225+Math.max(0,100-d)*1.7));
        if(d>0){gem.x+=(p.x-gem.x)/d*move;gem.y+=(p.y-gem.y)/d*move;}
        if(distance(gem,p)<13){this.xp+=gem.value;gem.taken=true;this.sounds.add('gem');}
      }
    }
    this.gems=this.gems.filter(g=>!g.taken);this.enemies=this.enemies.filter(e=>e.hp>0);
    for(const f of this.effects)f.left-=dt;this.effects=this.effects.filter(f=>f.left>0);
    this.checkLevel();
  }
}
