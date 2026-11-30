import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/simulation.js';
import {beasts,heroes,missions,MAX_RANK,MAX_SKILLS,NEUTRAL_CHANCE} from '../src/content.js';
import {draftSkills,canDraft} from '../src/draft.js';
import {upgradeDescription, spellStats} from '../src/skills.js';
import {openRecords} from '../src/records.js';
import {tickGround} from '../src/talents.js';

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
test('draft keeps each existing hero within their own skill pool',()=>{
  const expected={paladin:['holy','armor','divineShield'],farseer:['chain','quake'],priestess:['arrow','stars','trueshot'],lich:['nova'],dreadlord:['swarm']};
  assert.deepEqual(Object.fromEntries(heroes.map(h=>[h.id,h.pool])),expected);
  for(const hero of heroes){
    for(const value of [.1,.9]){
      const ranks={[hero.signature]:1};
      assert.deepEqual(new Set(draftSkills(hero,ranks,()=>value)),new Set(expected[hero.id]));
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
    assert.deepEqual(new Set(draftSkills(hero,ranks,()=>NEUTRAL_CHANCE)),new Set(hero.pool));
    const rare=draftSkills(hero,ranks,()=>NEUTRAL_CHANCE-.001);
    assert.equal(rare.length,Math.min(hero.pool.length,2)+1);
    assert.ok(rare.slice(0,-1).every(key=>hero.pool.includes(key)));
    assert.equal(rare.at(-1),'lightningShield');
    const full={holy:1,armor:1,chain:1,arrow:1,stars:1,quake:1};
    assert.ok(!draftSkills(hero,full,()=>0).includes('lightningShield'));
    delete full.stars;
    full.lightningShield=1;
    assert.equal(draftSkills(hero,full,()=>.99).at(-1),'lightningShield');
    full.lightningShield=MAX_RANK;
    assert.ok(!draftSkills(hero,full,()=>0).includes('lightningShield'));
  }
});

test('version changes preserve records from heroes missing from the roster',()=>{
  const store=openRecords(memoryStorage());
  const oldRun={...run,h:'wayfarer'};
  store.append(oldRun);
  assert.deepEqual(store.list(),[oldRun]);
});
