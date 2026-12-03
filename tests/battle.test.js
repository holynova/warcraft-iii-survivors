import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/simulation.js';
import {heroes,missions,beasts,spring,world} from '../src/content.js';
import {distanceToSegment} from '../src/attacks.js';
const seeded=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);

test('draft freezes combat, applies one choice and resumes',()=>{
  const b=new Battle(heroes[0],missions[0],()=>.5);b.xp=b.need;b.tick(.02);assert.equal(b.mode,'upgrade');
  assert.equal(new Set(b.choices).size,3);assert.ok(b.choices.every(skill=>b.hero.pool.includes(skill)));
  const t=b.t;b.tick(.05);assert.equal(b.t,t);
  const skill=b.choices[0],rank=b.ranks[skill]||0;b.choose(0);assert.equal(b.mode,'playing');assert.equal(b.ranks[skill],rank+1);
  b.choose(0);assert.equal(b.ranks[skill],rank+1);
});
test('fountain cannot heal twice during cooldown',()=>{
  const b=new Battle();Object.assign(b.player,{x:spring.x+48,y:spring.y,hp:15});b.tick(.01);assert.equal(b.player.hp,39);
  b.tick(.05);assert.equal(b.player.hp,39);
});
test('bosses telegraph before dealing damage and can be killed',()=>{
  for(const m of missions){const b=new Battle(heroes[0],m);b.t=m.duration-.01;b.tick(.05);
    assert.equal(b.boss.kind,m.boss);const boss=b.boss,hp=b.player.hp;b.planAttack(boss);
    assert.equal(b.hazards[0].owner,boss.id);assert.equal(b.player.hp,hp);assert.ok(b.hazards[0].left>.8);
    b.hurtEnemy(boss,boss.maxHp+1,'#fff');assert.equal(b.mode,'victory');}
});
test('lethal damage ends the run',()=>{
  const b=new Battle();b.hurtPlayer(b.player.hp);assert.equal(b.mode,'defeat');const t=b.t;b.tick(.05);assert.equal(b.t,t);
});

const directions=Array.from({length:20},(_,i)=>[Math.cos(i*Math.PI/10),Math.sin(i*Math.PI/10)]);
const distance=(x,y,p)=>Math.hypot(x-p.x,y-p.y);
function steer(b){
  const p=b.player,boss=b.boss;
  const nearby=b.enemies.filter(e=>distance(p.x,p.y,e)<180);
  const shots=b.shots.filter(s=>s.enemy&&distance(p.x,p.y,s)<145);
  const gems=b.gems.filter(g=>!g.attracted&&distance(p.x,p.y,g)<360);
  const heal=b.springIn===0&&p.hp<p.maxHp-23;
  const preferredRange=b.hero.range;
  let best=-Infinity,movement={x:0,y:0};
  for(const [dx,dy] of directions){
    const x=p.x+dx*51,y=p.y+dy*51,point={x,y};
    let score=0;
    if(x<65||y<65||x>world.w-65||y>world.h-65)score-=130;
    for(const prop of b.props)if(distanceToSegment(prop,p,point)<prop.r+13)score-=70;
    for(const e of nearby){
      const d=distance(x,y,e);
      if(distanceToSegment(e,p,point)<beasts[e.kind].radius+17&&d<distance(p.x,p.y,e))score-=85;
      if(d<75)score-=(75-d)*1.55;
    }
    for(const h of b.hazards){
      if(h.type==='frost'){
        if(distance(x,y,h)<h.r+13)score-=92;
      }else for(const angle of h.angles){
        const end={x:h.x+Math.cos(angle)*h.r,y:h.y+Math.sin(angle)*h.r};
        if(distanceToSegment(point,h,end)<h.width+7)score-=h.type==='charge'?88:24;
      }
    }
    for(const s of shots){
      const travel=Math.min(s.life,51/b.hero.speed);
      const relativeStart={x:p.x-s.x,y:p.y-s.y};
      const relativeEnd={
        x:relativeStart.x+(dx*b.hero.speed-s.dx)*travel,
        y:relativeStart.y+(dy*b.hero.speed-s.dy)*travel
      };
      if(distanceToSegment({x:0,y:0},relativeStart,relativeEnd)<s.width+9)score-=120;
    }
    if(boss)score-=Math.abs(distance(x,y,boss)-preferredRange)*.68;
    else{
      let closest=344;
      for(const gem of gems)closest=Math.min(closest,distance(x,y,gem));
      score-=closest*.43+Math.hypot(x-800,y-600)*.10;
    }
    if(heal)score-=distance(x,y,spring)*.83;
    if(score>best){best=score;movement={x:dx,y:dy};}
  }
  return movement;
}

for(const [i,m] of missions.entries())for(const hero of heroes){
  test('complete a hard run — '+m.id+' / '+hero.id,()=>{
    const b=new Battle(hero,m,seeded(244+i));
    let movement;
    for(let tick=0;tick<(m.duration+120)*30&&['playing','upgrade'].includes(b.mode);tick++){
      if(b.mode==='upgrade'){
        const score=k=>k==='armor'&&b.player.hp<b.player.maxHp-24?70:k===hero.signature?50:
          hero.signature==='holy'&&k==='lightningShield'?40:30;
        const choice=[...b.choices].sort((a,c)=>score(c)-score(a))[0];
        b.choose(b.choices.indexOf(choice));
      }else{
        if(tick%3===0||!movement)movement=steer(b);
        b.tick(1/30,movement);
      }
    }
    assert.equal(b.mode,'victory',JSON.stringify({t:b.t,level:b.level,kills:b.kills,hp:b.player.hp,boss:b.boss?.hp}));
    assert.ok(b.kills>60&&b.level>=6);
  });
}
