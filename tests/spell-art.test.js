import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import atlas from '../src/spell-atlas.json' with {type:'json'};
import {drawAuras,drawCast,drawMissile,spellSheet} from '../src/spell-effects.js';
import {battleAssets} from '../src/view.js';
import {heroes,missions} from '../src/content.js';

test('each expedition loads the spell atlas and every frame fits the packed WebP',()=>{
  for(const h of heroes)for(const m of missions)assert.ok(battleAssets(h,m).includes(spellSheet));
  const webp=readFileSync(new URL('../assets/classic-spells.webp',import.meta.url));
  assert.equal(webp.toString('ascii',12,16),'VP8X');
  const width=webp.readUIntLE(24,3)+1,height=webp.readUIntLE(27,3)+1;
  const occupied=[];
  for(const [key,{cells,w,h}] of Object.entries(atlas.regions)){
    assert.equal(cells.length,key==='lightning'?1:16);
    for(const [x,y] of cells){
      assert.ok(x>=1&&y>=1&&x+w<width&&y+h<height,key);
      assert.ok(occupied.every(r=>x+w<=r.x||x>=r.x+r.w||y+h<=r.y||y>=r.y+r.h),key);
      occupied.push({x,y,w,h});
    }
  }
});

test('battle effects use the intended atlas regions, including chained hits and both passive auras',()=>{
  const drawn=new Set(),image={};
  const ctx={save(){},restore(){},rotate(){},translate(){},drawImage(texture,sx,sy,sw,sh,...dest){
    assert.equal(texture,image);assert.ok([...dest,sx,sy,sw,sh].every(Number.isFinite));
    const match=Object.entries(atlas.regions).find(([,r])=>r.cells.some(([x,y])=>sx>=x-.001&&sy===y&&sx+sw<=x+r.w+.001&&sh===r.h));
    assert.ok(match);drawn.add(match[0]);
  }};
  for(const key of ['holy','storm','clap','stars','nova','arrow-hit','bolt']){
    drawCast(ctx,image,{type:key,left:.5,life:1,radius:64,x:30,y:60,tx:164,ty:98});
  }
  for(const key of ['arrow','swarm'])drawMissile(ctx,image,key,{x:134,y:30,dx:60,dy:50},1.2);
  drawAuras(ctx,image,{player:{x:0,y:0},ranks:{aura:1,armor:1},t:.6});
  assert.deepEqual([...drawn].sort(),Object.keys(atlas.regions).sort());
});
