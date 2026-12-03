import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import atlas from '../src/spell-atlas.json' with {type:'json'};
import sources from '../tools/spell-art/models.json' with {type:'json'};
import {drawAuras,drawCast,drawLoop,drawFieldSpell,drawProjectile,drawSelection,spellSheet} from '../src/spell-effects.js';
import {battleAssets} from '../src/view.js';
import {heroes,missions,neutralSkills,skills} from '../src/content.js';

test('each expedition loads the spell atlas and every frame fits the packed WebP',()=>{
  for(const h of heroes)for(const m of missions)assert.ok(battleAssets(h,m).includes(spellSheet));
  const webp=readFileSync(new URL('../assets/classic-spells.webp',import.meta.url));
  assert.equal(webp.toString('ascii',12,16),'VP8X');
  const width=webp.readUIntLE(24,3)+1,height=webp.readUIntLE(27,3)+1;
  assert.deepEqual(Object.keys(atlas.regions).sort(),Object.keys(sources.models).sort());
  const occupied=[];
  for(const [key,{cells,w,h}] of Object.entries(atlas.regions)){
    assert.equal(cells.length,sources.models[key].endsWith('.blp')?1:16);
    for(const [x,y] of cells){
      assert.ok(x>=1&&y>=1&&x+w<width&&y+h<height,key);
      assert.ok(occupied.every(r=>x+w<=r.x||x>=r.x+r.w||y+h<=r.y||y>=r.y+r.h),key);
      occupied.push({x,y,w,h});
    }
  }
});

test('casts, projectiles, fields and buffs draw original atlas pixels through the battle renderer',()=>{
  const drawn=new Set(),image={};
  const ctx={globalAlpha:1,save(){},restore(){},rotate(){},translate(){},scale(){},drawImage(texture,sx,sy,sw,sh,...dest){
    assert.equal(texture,image);assert.ok([...dest,sx,sy,sw,sh].every(Number.isFinite));
    const match=Object.entries(atlas.regions).find(([,r])=>r.cells.some(([x,y])=>sx>=x-.001&&sy===y&&sx+sw<=x+r.w+.001&&sh===r.h));
    assert.ok(match);drawn.add(match[0]);
  }};
  const assets={[spellSheet]:image};
  for(const key of ['holy','storm','clap','stars','nova','arrow-hit','bolt']){
    drawCast(ctx,assets,{type:key,left:.5,life:1,radius:64,x:30,y:60,tx:164,ty:98});
  }
  for(const key of ['arrow','swarm','shockwave','frostArrows','blackArrow']){
    drawProjectile(ctx,assets,{visual:key,dx:60,dy:50},1.2,134,30);
  }
  for(const key of ['volcano','decay','tornado','immolation','quake','lightningShield']){
    drawFieldSpell(ctx,assets,{loop:key,startedAt:0,radius:80,pulses:3},134,30,.6);
  }
  for(const key of ['divineShield','manaShield','frostArmor','sleep','ensnare','metamorphosis','lavaSpawn']){
    assert.equal(drawLoop(ctx,assets,key,134,30,.6),true);
    assert.ok(drawn.has(key),key);
  }
  for(const beam of ['forked-beam','manaburn-beam','lifedrain-beam']){
    drawCast(ctx,assets,{type:'bolt',beam,left:.5,life:1,x:30,y:60,tx:164,ty:98});
    assert.ok(drawn.has(beam),beam);
  }
  drawAuras(ctx,image,{player:{x:0,y:0},ranks:{aura:1,armor:1,trueshot:1,endurance:1,vampiric:1},t:.6});
  for(const boss of [false,true])drawSelection(ctx,image,100,100,boss);
  assert.ok(drawn.has('selection-friendly')&&drawn.has('selection-hostile'));
  for(const key of ['chain','lightning','arrow','manaBurn','lifeDrain','quake','volcano','shockwave','frostArrows','blackArrow','armor','aura','trueshot','endurance','vampiric'])assert.ok(drawn.has(key),key);
});

test('roster and neutral skill artwork is attributed, preloaded and drawn without geometry',()=>{
  const ledger=JSON.parse(readFileSync(new URL('../assets/sources.json',import.meta.url)));
  for(const hero of heroes){
    const loaded=battleAssets(hero,missions[0]);
    for(const key of [...hero.pool,...neutralSkills]){
      const {icon}=skills[key];
      assert.ok(loaded.includes(icon),key);
      assert.match(ledger[icon+'.webp']?.source,/^https:\/\/classic\.battle\.net\/war3\/images\//,key);
      assert.ok(readFileSync(new URL('../assets/'+icon+'.webp',import.meta.url)).length,key);
    }
  }
  const cast={type:'farSight',left:.4,life:.6,x:88,y:42};
  const calls=[],ctx={globalAlpha:1,save(){},restore(){},drawImage(image){calls.push(image);}};
  const assets={farsight:{},evasion:{}};
  drawCast(ctx,assets,cast);
  drawCast(ctx,assets,{...cast,type:'evasion'});
  assert.deepEqual(calls,[assets.farsight,assets.evasion]);
});
