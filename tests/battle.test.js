import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/simulation.js';
import {heroes,missions,beasts,spring} from '../src/content.js';
const seeded=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);

test('draft freezes combat, applies one choice and resumes',()=>{
  const b=new Battle();b.xp=b.need;b.tick(.02);assert.equal(b.mode,'upgrade');
  assert.equal(new Set(b.choices).size,3);const t=b.t;b.tick(.05);assert.equal(b.t,t);
  const skill=b.choices[0],rank=b.ranks[skill]||0;b.choose(0);assert.equal(b.mode,'playing');assert.equal(b.ranks[skill],rank+1);
  b.choose(0);assert.equal(b.ranks[skill],rank+1);
});
test('fountain cannot heal twice during cooldown',()=>{
  const b=new Battle();Object.assign(b.player,{x:spring.x+48,y:spring.y,hp:15});b.tick(.01);assert.equal(b.player.hp,47);
  b.tick(.05);assert.equal(b.player.hp,47);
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

function steer(b){
  const p=b.player,chief=b.boss;
  // Patrol around the field centre. Close on the boss if it falls out of range.
  const angle=Math.atan2((p.y-620)/125,(p.x-800)/145)+.36;
  let tx=800+145*Math.cos(angle),ty=620+125*Math.sin(angle);
  if(chief&&Math.hypot(chief.x-p.x,chief.y-p.y)>145){tx=chief.x;ty=chief.y;}
  let dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy)||1;dx/=d;dy/=d;
  for(const e of b.enemies){const x=p.x-e.x,y=p.y-e.y,n=Math.hypot(x,y)||1;
    if(n<51){const weight=(1-n/51)*1.8;dx+=x/n*weight;dy+=y/n*weight;}}
  for(const h of b.hazards){if(h.type==='frost'&&Math.hypot(p.x-h.x,p.y-h.y)<h.r+12){dx+=1.7;dy-=1.7;}}
  // Sidestep the visible lane through both the windup and the rush.
  const c=chief?.charge;
  const h=c?{x:chief.x,y:chief.y,angle:c.angle,r:c.remaining,width:c.width}:b.hazards.find(zone=>zone.type==='charge');
  if(h){
    const vx=Math.cos(h.angle),vy=Math.sin(h.angle),x=p.x-h.x,y=p.y-h.y;
    const along=x*vx+y*vy,across=-x*vy+y*vx;
    if(along>=-h.width&&along<=h.r+h.width&&Math.abs(across)<h.width+20){
      const side=Math.sign(across)||1;
      return {x:-vy*side,y:vx*side};
    }
  }
  return {x:dx,y:dy};
}
for(const [i,m] of missions.entries())for(const hero of heroes){
  test('complete normal run — '+m.id+' / '+hero.id,()=>{
    const b=new Battle(hero,m,seeded(244+i));let tick=0;
    while((b.mode==='playing'||b.mode==='upgrade')&&tick++<(m.duration+100)*30){
      if(b.mode==='upgrade'){
        const score=k=>k===b.hero.signature?5:k==='armor'&&b.player.hp<55?8:k==='chain'||k==='stars'?4:k==='storm'?3:1;
        b.choose(b.choices.indexOf([...b.choices].sort((a,c)=>score(c)-score(a))[0]));
      }else b.tick(1/30,steer(b));
    }
    assert.equal(b.mode,'victory',JSON.stringify({t:b.t,level:b.level,kills:b.kills,hp:b.player.hp,boss:b.boss?.hp}));
    assert.ok(b.kills>60&&b.level>=6);console.log(m.name,b.hero.name,Math.round(b.t)+'s',b.kills+' kills','Lv.'+b.level);
  });
}
