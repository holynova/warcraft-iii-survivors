import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/simulation.js';
import {beasts, missions} from '../src/content.js';
import {upgradeDescription, spellStats} from '../src/skills.js';
import {openRecords} from '../src/records.js';

function duel(kind,x=400,y=250){
  const b=new Battle();b.enemies=[];b.ranks={};b.spawnIn=999;b.props=[];
  Object.assign(b.player,{x,y});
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
    if(hit)assert.equal(b.player.maxHp-b.player.hp,28);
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
  assert.doesNotMatch(upgradeDescription('arrow',b),/穿透目标|箭数/);
  b.ranks.arrow=3;assert.match(upgradeDescription('arrow',b),/箭数 1 → 3/);
  assert.match(upgradeDescription('arrow',b),/穿透目标 3 → 4/);
  const s=spellStats('arrow',4,b.hero.signature,0);b.cast('arrow',4);
  assert.equal(b.shots.length,s.arrows);assert.equal(b.shots[0].power,s.damage);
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
test('draft offers both learning and improving whenever both remain',()=>{
  for(let seed=1;seed<=60;seed++){
    let n=seed;const b=new Battle(undefined,undefined,()=>(n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
    for(let level=0;level<18;level++){
      b.xp=b.need;b.checkLevel();assert.equal(b.mode,'upgrade');
      const available=['holy','chain','arrow','storm','clap','stars','armor','aura'].filter(k=>(b.ranks[k]||0)<5);
      if(available.some(k=>b.ranks[k]))assert.ok(b.choices.some(k=>b.ranks[k]));
      if(available.some(k=>!b.ranks[k]))assert.ok(b.choices.some(k=>!b.ranks[k]));
      assert.equal(new Set(b.choices).size,b.choices.length);b.choose(0);
    }
  }
});
