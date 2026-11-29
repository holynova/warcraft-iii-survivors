import {skills} from './content.js';

const spells={
  holy:rank=>({damage:21+(rank-1)*8,range:160+rank*8,radius:40+rank*8,baseTime:.91}),
  chain:rank=>({damage:19+rank*5,range:255,targets:2+Math.floor(rank/2),jump:116+rank*10,baseTime:1.18}),
  arrow:rank=>({damage:19+rank*5,range:305,targets:2+Math.floor(rank/2),arrows:rank>=4?3:1,baseTime:.72}),
  storm:rank=>({damage:14+(rank-1)*8,range:275,radius:60+rank*8,baseTime:2.25}),
  clap:rank=>({damage:13+rank*7,range:72+rank*10,push:19+rank*3,baseTime:1.7}),
  stars:rank=>({damage:16+rank*7,range:260,targets:2+Math.floor(rank/2),baseTime:1.88})
};
export const armorBonus={hp:22,heal:32};
export const absorbRange=rank=>88+rank*19;
const intervalFactor=rank=>1-rank*.07;

export function spellStats(key,rank,signature,aura){
  const stats=spells[key](rank);
  stats.damage*=key===signature?1.15:1;
  stats.interval=stats.baseTime*(1-(rank-1)*.045)*intervalFactor(aura);
  return stats;
}

export function upgradeDescription(key, battle){
  const rank=battle.ranks[key]||0;
  if(key==='armor')return '生命上限 +'+armorBonus.hp+'，立即恢复最多 '+armorBonus.heal+' 点生命';
  if(key==='aura')return '总施法间隔缩短 '+rank*7+'% → '+(rank+1)*7+'% · 吸附半径 '+absorbRange(rank)+' → '+absorbRange(rank+1);
  const stats=n=>spellStats(key,n,battle.hero.signature,battle.ranks.aura||0);
  const after=stats(rank+1);
  if(!rank)return skills[key].detail+' 伤害 '+Math.round(after.damage)+'，间隔 '+after.interval.toFixed(2)+' 秒。';
  const before=stats(rank),changes=[];
  const labels={damage:'伤害',radius:'半径',targets:key==='arrow'?'穿透目标':'目标数',arrows:'箭数',push:'击退',interval:'间隔'};
  if(key==='clap'||key==='holy')labels.range=key==='clap'?'半径':'施法距离';
  if(key==='chain')labels.jump='弹跳距离';
  for(const [field,label] of Object.entries(labels)){
    if(before[field]===after[field])continue;
    const show=n=>field==='interval'?n.toFixed(2):Math.round(n);
    changes.push(label+' '+show(before[field])+' → '+show(after[field])+(field==='interval'?' 秒':''));
  }
  return changes.join(' · ');
}
