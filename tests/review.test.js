import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/simulation.js';
import {beasts,factions,heroes,missions,skills,MAX_RANK,MAX_SKILLS,NEUTRAL_CHANCE,neutralSkills} from '../src/content.js';
import {draftSkills,canDraft} from '../src/draft.js';
import {upgradeDescription, spellStats, frostArmorStats, sleepStats, ensnareStats} from '../src/skills.js';
import {openRecords} from '../src/records.js';
import {tickGround,nextPulseRadius} from '../src/talents.js';

function duel(kind,hero){
  const b=new Battle(hero);b.enemies=[];b.ranks={};b.spawnIn=999;b.props=[];
  Object.assign(b.player,{x:400,y:250});
  const enemy=b.spawn(kind,150,Math.PI);enemy.cast=999;
  return {b,enemy};
}
function step(b,time){
  for(let i=0;i<Math.ceil(time*60);i++)b.tick(1/60);
}
for(const order of ['enemy-first','boss-first']){
  test('first lethal hit locks the result — '+order,()=>{
    const {b,enemy}=duel('lich');enemy.hp=1;b.player.hp=1;
    const fatal={...b.player,enemy:true,dx:0,dy:0,power:2,life:1,width:15,kind:'necromancer'};
    const arrow={x:enemy.x,y:enemy.y,enemy:false,dx:0,dy:0,power:2,life:1,pierce:1,seen:new Set()};
    b.shots=order==='enemy-first'?[fatal,arrow]:[arrow,fatal];
    b.tick(1/60);assert.equal(b.mode,order==='enemy-first'?'defeat':'victory');
    assert.equal(b.player.hp,order==='enemy-first'?0:1);assert.equal(b.kills,order==='enemy-first'?0:1);
  });
}
test('frost ring outside edge is safe and inside edge takes damage',()=>{
  for(const [offset,hit] of [[-1,true],[1,false]]){
    const {b,enemy}=duel('lich');b.planAttack(enemy);const h=b.hazards[0];
    b.player.x=h.x+h.r+offset;b.release(h);assert.equal(b.player.hp<b.player.maxHp,hit);
  }
});
test('charge hits only within the marked capsule and stops exactly at the announced end',()=>{
  for(const [offset,hit] of [[-.5,true],[.5,false]]){
    const {b,enemy}=duel('deathknight');b.planAttack(enemy);const [h]=b.hazards;
    b.hazards=[];b.release(h);b.player.y=h.y+h.width+offset;
    for(let i=0;i<8;i++)b.tick(.05);
    assert.equal(b.player.hp<b.player.maxHp,hit);
    if(hit)assert.equal(b.player.maxHp-b.player.hp,Math.round(36*b.mission.pressure));
    assert.ok(Math.abs(enemy.x-h.x-h.r)<.001);
  }
});
test('charge preview stops at scenery and windup resists knockback',()=>{
  const {b,enemy}=duel('deathknight');b.props=[{x:345,y:250,r:15}];b.planAttack(enemy);
  const [h]=b.hazards;assert.equal(h.x+h.r,345-15-beasts.deathknight.radius);
  b.player.x=enemy.x+45;const before=enemy.x;b.cast('clap',2);assert.equal(enemy.x,before);
  b.player.x=490;b.hazards=[];b.release(h);step(b,.35);
  assert.ok(enemy.x<=h.x+h.r+.001);
});
for(const kind of ['dreadlord','necromancer']){
  test('missile origin, lanes, range and width match the preview — '+kind,()=>{
    const {b,enemy}=duel(kind);b.planAttack(enemy);const [h]=b.hazards;b.release(h);
    assert.equal(b.shots.length,h.angles.length);
    for(const [i,shot] of b.shots.entries()){
      assert.equal(shot.x,h.x);assert.equal(shot.y,h.y);assert.equal(shot.width,h.width);
      assert.ok(Math.abs(Math.hypot(shot.dx,shot.dy)*shot.life-h.r)<.001);
      assert.ok(Math.abs(Math.atan2(shot.dy,shot.dx)-h.angles[i])<.001);
    }
    b.hazards=[];b.enemies=[];b.player.x=h.x+h.r+h.width+1;step(b,2.3);
    assert.equal(b.player.hp,b.player.maxHp);assert.equal(b.shots.length,0);
  });
}
test('melee pursuer can round the fountain from direct alignment',()=>{
  const b=new Battle();b.ranks={};b.enemies=[];b.spawnIn=999;
  Object.assign(b.player,{x:800,y:680});const e=b.spawn('skeleton',205,-Math.PI/2);
  step(b,10);assert.ok(e.y>600);assert.ok(b.player.hp<b.player.maxHp);
});
test('arrow upgrade describes only the gains of the next rank',()=>{
  const b=new Battle();b.ranks={arrow:2};
  assert.match(upgradeDescription('arrow',b),/箭数 1 → 3.*质变/);
  b.ranks.arrow=3;assert.doesNotMatch(upgradeDescription('arrow',b),/箭数|质变/);
  assert.match(upgradeDescription('arrow',b),/穿透目标 3 → 4/);
  b.ranks.arrow=4;assert.match(upgradeDescription('arrow',b),/首次命中时溅射/);
  const s=spellStats('arrow',4,b.hero.signature,0);b.cast('arrow',4);
  assert.equal(b.shots.length,s.arrows);assert.equal(b.shots[0].power,s.damage);
});
test('Frost Nova roots ordinary enemies and plays its effect again for the rank 5 pulse',()=>{
  const {b,enemy:boss}=duel('lich',heroes.find(h=>h.id==='lich'));
  const inside=b.spawn('abomination',166,Math.PI);
  const outside=b.spawn('abomination',285,Math.PI);
  b.cast('nova',5);
  assert.ok(inside.root>0);
  assert.ok(boss.slow>0);
  assert.equal(boss.root,undefined);
  assert.equal(outside.hp,outside.maxHp);
  assert.equal(b.effects.filter(e=>e.type==='nova').length,1);
  const health=boss.hp;
  step(b,.62);
  assert.ok(boss.hp<health);
  assert.equal(b.effects.filter(e=>e.type==='nova').length,1);
  assert.equal(b.player.hp,b.player.maxHp);
  assert.equal(b.zones.length,0);
});
test('Carrion Swarm pierces enemies, hits overlapping lanes once and heals once per cast',()=>{
  const {b,enemy:boss}=duel('dreadlord',heroes.find(h=>h.id==='dreadlord'));
  const inside=b.spawn('abomination',206,Math.PI);
  b.player.hp-=10;
  const playerHp=b.player.hp;
  const damage=spellStats('swarm',5,b.hero.signature,0).damage;
  b.cast('swarm',5);
  assert.equal(b.shots.length,5);
  assert.ok(b.shots.every(s=>!s.enemy&&s.visual==='swarm'));
  step(b,.8);
  assert.equal(boss.hp,boss.maxHp-damage);
  assert.equal(inside.hp,inside.maxHp-damage);
  assert.ok(boss.slow>0&&inside.slow>0);
  assert.equal(b.player.hp,playerHp+3);
  assert.ok(!b.effects.some(e=>e.type==='arrow-hit'));
});
test('Earthquake stays at the target, roots once and ends with a stronger pulse',()=>{
  const {b,enemy}=duel('abomination',heroes.find(h=>h.id==='farseer'));
  const stats=spellStats('quake',5,b.hero.signature,0);
  b.cast('quake',5);
  b.player.x+=400;
  tickGround(b,.54);
  assert.equal(enemy.hp,enemy.maxHp-stats.damage);
  assert.ok(enemy.root>0&&enemy.slow>0);
  enemy.root=0;
  tickGround(b,.54);
  tickGround(b,.54);
  assert.equal(enemy.root,0);
  const health=enemy.hp;
  tickGround(b,.54);
  assert.equal(enemy.hp,health-stats.damage*2);
  assert.equal(b.zones.length,0);
});
test('Lightning Shield follows the hero and arcs outside the field at rank 5',()=>{
  const {b,enemy:initial}=duel('abomination');
  const inside=b.spawn('abomination',48,Math.PI);
  const outside=b.spawn('abomination',120,0);
  const other=b.spawn('abomination',132,0);
  const {damage}=spellStats('lightningShield',5,b.hero.signature,0);
  b.cast('lightningShield',5);
  b.player.x+=15;
  tickGround(b,.56);
  assert.equal(b.zones[0].x,b.player.x);
  assert.equal(inside.hp,inside.maxHp-damage);
  assert.equal(outside.hp,outside.maxHp-damage);
  assert.ok(inside.slow>0&&outside.slow>0);
  assert.equal(initial.hp,initial.maxHp);
  assert.equal(other.hp,other.maxHp);
  assert.equal(b.effects.filter(f=>f.type==='bolt').length,1);
});
test('Divine Shield has a timed defense, blocks a lethal hit at rank 3 and releases a rank 5 burst',()=>{
  const {b}=duel('abomination');
  b.ranks.divineShield=1;b.player.hp=46;
  b.hurtPlayer(10);
  assert.equal(b.player.hp,36);
  assert.ok(b.divine.left>0);
  b.hurtPlayer(80);
  assert.equal(b.player.hp,36);
  step(b,1.3);
  assert.equal(b.divine,null);
  assert.ok(b.divineIn>0);

  b.ranks.divineShield=3;b.divineIn=0;
  b.hurtPlayer(80);
  assert.equal(b.player.hp,36);
  assert.ok(b.divine.left>0);
  step(b,1.7);
  b.hurtPlayer(80);
  assert.equal(b.mode,'defeat');

  const next=duel('abomination');
  next.b.ranks.divineShield=5;next.b.player.hp=34;next.enemy.x=next.b.player.x+60;
  next.b.hurtPlayer(80);
  step(next.b,2.05);
  assert.equal(next.enemy.hp,next.enemy.maxHp-32);
  assert.ok(next.b.divineIn>0);
});
test('Trueshot Aura improves only arrows and its extra damage applies only on their second hit',()=>{
  const {b,enemy}=duel('abomination',heroes.find(h=>h.id==='priestess'));
  const second=b.spawn('abomination',217,Math.PI);
  const third=b.spawn('abomination',287,Math.PI);
  const baseline=spellStats('arrow',2,b.hero.signature,0);
  b.ranks.trueshot=5;
  b.cast('arrow',2);
  const [{power,slow,secondHitBonus}]=b.shots;
  assert.ok(Math.abs(power-baseline.damage*1.3)<.001);
  assert.ok(slow>0&&secondHitBonus);
  step(b,.64);
  assert.equal(enemy.hp,enemy.maxHp-power);
  assert.equal(second.hp,second.maxHp-power*1.35);
  assert.equal(third.hp,third.maxHp-power);
  assert.ok(enemy.slow>0);
  assert.deepEqual(spellStats('stars',1,b.hero.signature,0,1,5),spellStats('stars',1,b.hero.signature,0));
});
function memoryStorage(){
  const data=new Map();
  return {get length(){return data.size;},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
}
const legacyKey='warcraft3-survivors-v1';
const run={h:'paladin',m:missions[0].id,result:'victory',t:199,kills:464,level:18};
test('bad and primitive legacy saves boot with empty records',()=>{
  for(const raw of ['42','true','"broken"','[]','not-json','null','{"runs":[9]}']){
    const storage=memoryStorage();storage.setItem(legacyKey,raw);assert.deepEqual(openRecords(storage).list(),[]);
  }
});
test('old history and records from two open sessions survive changes to preferences',()=>{
  const storage=memoryStorage();storage.setItem(legacyKey,JSON.stringify({hero:'farseer',runs:[run]}));
  const a=openRecords(storage),b=openRecords(storage);assert.equal(a.preference('hero'),'farseer');
  a.append({...run,kills:104});b.setPreference('hero','priestess');b.append({...run,kills:105});
  assert.deepEqual(new Set(a.list().map(r=>r.kills)),new Set([104,105,464]));
  assert.equal(a.preference('hero'),'priestess');
  for(let i=0;i<43;i++)a.append({...run,kills:200+i});
  assert.equal(b.list().length,40);assert.ok(!b.list().some(r=>r.kills===run.kills));
  assert.equal(b.list()[0].kills,242);
  assert.equal(Array.from({length:storage.length},(_,i)=>storage.key(i)).filter(k=>k.includes(':run:')).length,40);
});
test('storage failure keeps the run accessible for the session',()=>{
  const store=openRecords(undefined);assert.equal(store.append(run),false);assert.deepEqual(store.list(),[run]);
});
test('Frost Armor reduces damage and roots melee attackers at rank 3',()=>{
  const {b,enemy}=duel('skeleton',heroes.find(h=>h.id==='lich'));
  b.ranks.frostArmor=3;
  const {reduction}=frostArmorStats(3);
  const full=b.player.hp;
  b.hurtPlayer(50,'necromancer','暗影弹');
  assert.equal(b.player.hp,full-50*(1-reduction/100));
  assert.equal(enemy.slow,0);
  b.invincible=0;
  enemy.x=b.player.x+15;enemy.y=b.player.y;
  b.tick(1/60);
  assert.ok(enemy.slow>0&&enemy.root>0);
});

test('rank 5 Frost Armor spreads chill once per cooldown',()=>{
  const {b,enemy}=duel('skeleton',heroes.find(h=>h.id==='lich'));
  b.ranks.frostArmor=5;
  const nearby=b.spawn('ghoul',60,0);
  const far=b.spawn('ghoul',110,0);
  b.hurtPlayer(1,enemy.kind,'近身攻击',enemy);
  assert.ok(nearby.slow>0);
  assert.equal(far.slow,0);
  assert.equal(b.effects.filter(f=>f.type==='nova').length,1);
  b.invincible=0;
  b.hurtPlayer(1,enemy.kind,'近身攻击',enemy);
  assert.equal(b.effects.filter(f=>f.type==='nova').length,1);
  b.invincible=0;b.t=4;
  b.hurtPlayer(1,enemy.kind,'近身攻击',enemy);
  assert.equal(b.effects.filter(f=>f.type==='nova').length,2);
});

test('Sleep skips bosses, interrupts a windup and stops contact attacks until damage wakes the target',()=>{
  const {b,enemy}=duel('necromancer',heroes.find(h=>h.id==='dreadlord'));
  const boss=b.spawn('lich',55,0);
  enemy.x=b.player.x+16;enemy.y=b.player.y;
  b.planAttack(enemy);
  const interrupted=b.hazards[0];
  assert.equal(b.cast('sleep',3),sleepStats(3).interval);
  assert.equal(boss.sleep,undefined);
  assert.equal(b.hazards.length,0);
  b.release(interrupted);
  assert.equal(b.shots.length,0);
  const hp=b.player.hp;
  b.tick(1/60);
  assert.equal(b.player.hp,hp);
  b.hurtEnemy(enemy,1,'#fff');
  assert.equal(enemy.sleep,null);
  assert.ok(enemy.slow>0);
  b.tick(1/60);
  assert.ok(b.player.hp<hp);
});

test('rank 5 Sleep spreads only once and expiry does not spread it',()=>{
  const {b,enemy}=duel('skeleton',heroes.find(h=>h.id==='dreadlord'));
  const nearby=b.spawn('ghoul',200,Math.PI);
  const far=b.spawn('ghoul',273,Math.PI);
  b.cast('sleep',5);
  assert.equal(enemy.sleep.until,sleepStats(5).duration);
  b.hurtEnemy(enemy,1,'#fff');
  assert.equal(nearby.sleep.until,sleepStats(5).duration/2);
  b.hurtEnemy(nearby,1,'#fff');
  assert.equal(far.sleep,undefined);
  b.cast('sleep',5);
  const x=enemy.x;
  b.t=enemy.sleep.until;
  b.tick(1/60);
  assert.ok(enemy.x>x);
  assert.equal(nearby.sleep,null);
});

test('Ensnare stops movement without interrupting attacks and skips bosses',()=>{
  const {b,enemy}=duel('necromancer');
  const boss=b.spawn('lich',55,0);
  b.planAttack(enemy);
  const [windup]=b.hazards;
  const hp=enemy.hp,x=enemy.x,y=enemy.y;
  assert.equal(b.cast('ensnare',1),ensnareStats(1).interval);
  assert.equal(boss.net,undefined);
  assert.equal(b.cast('ensnare',1),.10);
  b.hurtEnemy(enemy,10,'#fff');
  assert.equal(enemy.hp,hp-10);
  step(b,.3);
  assert.deepEqual([enemy.x,enemy.y],[x,y]);
  b.release(windup);
  assert.equal(b.shots.length,1);
  b.hazards=[];
  b.t=enemy.net.until;
  b.player.x=enemy.x+55;
  b.tick(1/60);
  assert.notEqual(enemy.x,x);
});

test('Ensnare adds temporary exposure at rank 3 and nets up to three enemies at rank 5',()=>{
  const {b,enemy}=duel('ghoul');
  const nearest=b.spawn('ghoul',171,Math.PI);
  const next=b.spawn('ghoul',198,Math.PI);
  const spare=b.spawn('ghoul',215,Math.PI);
  const far=b.spawn('ghoul',275,Math.PI);
  const boss=b.spawn('lich',160,Math.PI);
  b.cast('ensnare',3);
  assert.equal(nearest.net,undefined);
  const hp=enemy.hp;
  b.hurtEnemy(enemy,10,'#fff');
  assert.ok(Math.abs(enemy.hp-(hp-12.2))<1e-9);
  b.t=enemy.net.until;
  const after=enemy.hp;
  b.hurtEnemy(enemy,10,'#fff');
  assert.equal(enemy.hp,after-10);
  b.cast('ensnare',5);
  for(const target of [enemy,nearest,next])assert.equal(target.net.until,b.t+ensnareStats(5).duration);
  for(const target of [spare,far,boss])assert.equal(target.net,undefined);
});

test('Death and Decay stays in place and deals five pulses of max health damage with a boss cap',()=>{
  const {b,enemy}=duel('ghoul',heroes.find(h=>h.id==='lich'));
  const boss=b.spawn('deathknight',185,Math.PI);
  const stats=spellStats('decay',1,b.hero.signature,0);
  b.cast('decay',1);
  const [zone]=b.zones;
  enemy.hp=enemy.maxHp*.75;
  const health=enemy.hp,bossHealth=boss.hp;
  b.player.x+=80;
  for(let i=1;i<=5;i++){
    tickGround(b,zone.interval);
    assert.ok(Math.abs(health-enemy.hp-i*enemy.maxHp*stats.maxHpPercent/100)<1e-9);
    assert.ok(Math.abs(bossHealth-boss.hp-i*stats.damage)<1e-9);
  }
  assert.equal(enemy.slow,0);
  assert.equal(b.zones.length,0);
});

test('Death and Decay slows at rank 3 and telegraphs the wider final pulse at rank 5',()=>{
  for(const rank of [3,5]){
    const {b,enemy}=duel('ghoul',heroes.find(h=>h.id==='lich'));
    const edge=b.spawn('ghoul',250,Math.PI);
    const health=edge.hp;
    b.cast('decay',rank);
    const [zone]=b.zones;
    for(let i=0;i<4;i++)tickGround(b,zone.interval);
    assert.ok(enemy.slow>0);
    assert.equal(edge.hp,health);
    assert.equal(nextPulseRadius(zone),zone.radius*(rank===5?1.45:1));
    tickGround(b,zone.interval);
    assert.equal(edge.hp<health,rank===5);
    assert.equal(edge.slow>0,rank===5);
  }
});

test('all twelve heroes have four personal skills and their factions have the expected size',()=>{
  const expected={
    paladin:['holy','armor','divineShield','resurrection'],mountainking:['clap','stormBolt','bash','avatar'],
    farseer:['chain','quake','feralSpirit','farSight'],chieftain:['shockwave','warStomp','endurance','reincarnation'],
    priestess:['arrow','stars','trueshot','scout'],demonhunter:['immolation','manaBurn','evasion','metamorphosis'],
    lich:['nova','frostArmor','decay','darkRitual'],dreadlord:['swarm','sleep','vampiric','inferno'],
    darkranger:['blackArrow','silence','lifeDrain','charm'],seawitch:['forkedLightning','frostArrows','manaShield','tornado'],
    pitlord:['rainOfFire','howl','cleave','doom'],firelord:['soulBurn','incinerate','lavaSpawn','volcano']
  };
  assert.deepEqual(factions.map(f=>heroes.filter(hero=>hero.faction===f).length),[2,2,2,2,4]);
  assert.deepEqual(Object.fromEntries(heroes.map(h=>[h.id,h.pool])),expected);
  assert.equal(new Set(heroes.flatMap(hero=>hero.pool)).size,48);
  assert.ok(heroes.every(hero=>hero.pool.every(key=>!neutralSkills.includes(key))));
  for(const hero of heroes){
    for(const value of [.1,.9]){
      const ranks={[hero.signature]:1};
      const offer=draftSkills(hero,ranks,()=>value);
      assert.equal(offer.length,3);
      assert.ok(offer.every(key=>hero.pool.includes(key)));
      ranks[hero.signature]=MAX_RANK;
      assert.ok(!draftSkills(hero,ranks,()=>value).includes(hero.signature));
    }
  }
  const full=Object.fromEntries(['holy','armor','chain','arrow','stars','storm'].map(k=>[k,1]));
  assert.equal(Object.keys(full).length,MAX_SKILLS);
  assert.ok(!canDraft(full,'aura'));
  assert.ok(canDraft(full,'holy'));
});
test('new neutral skills have one rare slot after personal skills and respect the six-skill cap',()=>{
  for(const hero of heroes){
    const ranks={[hero.signature]:1};
    assert.ok(draftSkills(hero,ranks,()=>NEUTRAL_CHANCE).every(key=>hero.pool.includes(key)));
    const rare=draftSkills(hero,ranks,()=>NEUTRAL_CHANCE-.001);
    assert.equal(rare.length,Math.min(hero.pool.length,2)+1);
    assert.ok(rare.slice(0,-1).every(key=>hero.pool.includes(key)));
    assert.equal(rare.at(-1),'lightningShield');
    const full={holy:1,armor:1,chain:1,arrow:1,stars:1,quake:1};
    assert.ok(draftSkills(hero,full,()=>0).every(key=>hero.pool.includes(key)));
    delete full.stars;
    full.lightningShield=1;
    assert.equal(draftSkills(hero,full,()=>.99).at(-1),'lightningShield');
    full.lightningShield=MAX_RANK;
    assert.ok(draftSkills(hero,full,()=>0).every(key=>hero.pool.includes(key)));
  }
  const hero={pool:['holy']};
  const rolls=[.01,.99];
  assert.deepEqual(draftSkills(hero,{holy:1},()=>rolls.shift()),['holy','ensnare']);
  assert.deepEqual(draftSkills(hero,{holy:1,lightningShield:1},()=>.01),['holy','ensnare']);
  assert.deepEqual(draftSkills(hero,{holy:1,lightningShield:1},()=>.99),['holy','lightningShield']);
});

test('every active skill executes at ranks 1, 3 and 5 through the battle loop',()=>{
  for(const hero of heroes)for(const key of hero.pool)for(const rank of [1,3,5]){
    const {b,enemy}=duel('abomination',hero);
    const detail=upgradeDescription(key,{...b,ranks:{[key]:rank-1}});
    assert.ok(detail.length>12,hero.id+': '+key);
    if(rank>=3)assert.match(detail,/质变/);
    if(skills[key].passive)continue;
    enemy.x=b.player.x-79;enemy.hp=enemy.maxHp=800;
    b.player.hp-=20;
    b.spawn('necromancer',95,.58);
    b.spawn('skeleton',130,2.86);
    b.corpses.push({x:enemy.x,y:enemy.y-17,kind:key==='resurrection'?'footman':'skeleton',until:12});
    assert.ok(b.cast(key,rank)>.16,hero.id+': '+key);
    step(b,2.8);
    assert.ok(b.enemies.every(unit=>Number.isFinite(unit.hp)),hero.id+': '+key);
  }
});

test('Resurrection brings back friendly footmen and leaves enemy remains alone',()=>{
  const {b}=duel('skeleton',heroes.find(h=>h.id==='paladin'));
  b.corpses=[{x:400,y:270,kind:'footman',until:Infinity},{x:400,y:245,kind:'skeleton',until:12}];
  assert.ok(b.cast('resurrection',1)>.16);
  assert.deepEqual(b.allies.map(ally=>ally.key),['footman']);
  assert.deepEqual(b.corpses.map(corpse=>corpse.kind),['skeleton']);
  step(b,4.4);
  assert.deepEqual(b.corpses.map(corpse=>corpse.kind),['skeleton','footman']);
});

test('Doom follows its moving target while leaving nearby enemies unharmed',()=>{
  const {b,enemy}=duel('abomination',heroes.find(h=>h.id==='pitlord'));
  const bystander=b.spawn('ghoul',161,Math.PI),health=bystander.hp;
  b.cast('doom',3);
  enemy.x+=100;
  tickGround(b,.53);
  assert.ok(enemy.hp<enemy.maxHp);
  assert.equal(bystander.hp,health);
  assert.ok(enemy.mutedUntil>b.t);
});

test('rank-one Incinerate blasts nearby units when a marked enemy dies',()=>{
  const {b,enemy}=duel('skeleton',heroes.find(h=>h.id==='firelord'));
  const neighbor=b.spawn('abomination',158,Math.PI);
  enemy.hp=1;
  b.cast('incinerate',1);
  assert.ok(enemy.hp<=0);
  assert.ok(neighbor.maxHp-neighbor.hp>skills.incinerate.stats(1).damage);
});

test('Reincarnation prevents one lethal hit until it cools down',()=>{
  const {b,enemy}=duel('ghoul',heroes.find(h=>h.id==='chieftain'));
  b.ranks.reincarnation=5;
  b.hurtPlayer(b.player.hp,enemy.kind,'近身攻击',enemy);
  assert.equal(b.mode,'playing');
  assert.ok(Math.abs(b.player.hp/b.player.maxHp-.67)<1e-9);
  assert.equal(b.invincible,2.5);
  b.invincible=0;
  b.t=3;
  b.hurtPlayer(b.player.hp,enemy.kind,'近身攻击',enemy);
  assert.equal(b.mode,'defeat');
});

test('version changes preserve records from heroes missing from the roster',()=>{
  const store=openRecords(memoryStorage());
  const oldRun={...run,h:'wayfarer'};
  store.append(oldRun);
  assert.deepEqual(store.list(),[oldRun]);
});
