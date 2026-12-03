import {skills} from './content.js';

const spells={
  holy:rank=>({damage:21+(rank-1)*8,range:160+rank*8,radius:40+rank*8,baseTime:.91}),
  chain:rank=>({damage:20+rank*8,range:255,targets:2+Math.floor(rank/2)+(rank>=5?2:0),jump:116+rank*10,baseTime:.92}),
  quake:rank=>({damage:7+rank*3,range:250,radius:53+rank*9,baseTime:3.6}),
  lightningShield:rank=>({damage:4+rank*3,range:68+rank*6,radius:68+rank*6,baseTime:4.5}),
  arrow:rank=>({damage:19+rank*5,range:305,targets:2+Math.floor(rank/2),arrows:rank>=3?3:1,baseTime:.72}),
  nova:rank=>({damage:29+(rank-1)*10,range:245,radius:59+rank*8,baseTime:1.03}),
  decay:rank=>({damage:24+rank*7,maxHpPercent:6+rank,range:235,radius:59+rank*7,baseTime:5.8}),
  swarm:rank=>({damage:30+(rank-1)*9,range:330,baseTime:1.12}),
  storm:rank=>({damage:14+(rank-1)*8,range:275,radius:60+rank*8,baseTime:2.25}),
  clap:rank=>({damage:13+rank*7,range:72+rank*10,push:19+rank*3,baseTime:1.7}),
  stars:rank=>({damage:16+rank*7,range:260,targets:2+Math.floor(rank/2),baseTime:1.88})
};
export const armorBonus={hp:22,heal:32};
export const absorbRange=rank=>88+rank*19;
export const trueshotBonus=rank=>rank*6;
export const divineShieldStats=rank=>({duration:1+rank*.2,cooldown:36-rank*3});
export const frostArmorStats=rank=>({reduction:6+rank*4,slow:.8+rank*.16});
export const sleepStats=rank=>({duration:2+rank*.45,range:265,interval:5.7-rank*.35});
export const ensnareStats=rank=>({duration:.9+rank*.24,range:205,interval:5-rank*.32});
const intervalFactor=rank=>1-rank*.07;

export function spellStats(key,rank,signature,aura,level=1,trueshot=0){
  const stats=(spells[key]||skills[key].stats)(rank);
  // After the small personal pool is mastered, leveling still scales existing casts.
  const veteranRanks=Math.min(14,Math.max(0,level-6));
  stats.damage*=(key===signature?1.15:1)*(1+veteranRanks*.055);
  if(key==='arrow')stats.damage*=1+trueshotBonus(trueshot)/100;
  stats.interval=stats.baseTime*(1-(rank-1)*.045)*intervalFactor(aura)*(1-veteranRanks*.013);
  return stats;
}

export function upgradeDescription(key, battle){
  const rank=battle.ranks[key]||0;
  const evolution=[3,5].includes(rank+1)?' · 质变：'+evolutionText(key,rank+1):'';
  if(key==='armor')return '生命上限 +'+armorBonus.hp+'，立即恢复最多 '+armorBonus.heal+' 点生命'+evolution;
  if(key==='aura')return '总施法间隔缩短 '+rank*7+'% → '+(rank+1)*7+'% · 吸附半径 '+absorbRange(rank)+' → '+absorbRange(rank+1)+evolution;
  if(key==='divineShield'){
    const next=divineShieldStats(rank+1),current=divineShieldStats(rank);
    if(!rank)return skillDetail(key)+' 无敌 '+next.duration.toFixed(1)+' 秒，冷却 '+next.cooldown+' 秒。';
    return '无敌 '+current.duration.toFixed(1)+' → '+next.duration.toFixed(1)+' 秒 · 冷却 '+current.cooldown+' → '+next.cooldown+' 秒'+evolution;
  }
  if(key==='trueshot')return '灼热之箭伤害加成 '+trueshotBonus(rank)+'% → '+trueshotBonus(rank+1)+'%'+evolution;
  if(key==='frostArmor'){
    const before=frostArmorStats(rank),after=frostArmorStats(rank+1);
    if(!rank)return skillDetail(key)+' 减伤 '+after.reduction+'%，减速 '+after.slow.toFixed(1)+' 秒。';
    return '减伤 '+before.reduction+'% → '+after.reduction+'% · 减速 '+before.slow.toFixed(1)+' → '+after.slow.toFixed(1)+' 秒'+evolution;
  }
  if(key==='sleep'){
    const before=sleepStats(rank),after=sleepStats(rank+1);
    if(!rank)return skillDetail(key)+' 持续 '+after.duration.toFixed(2)+' 秒，间隔 '+after.interval.toFixed(2)+' 秒。';
    return '睡眠 '+before.duration.toFixed(2)+' → '+after.duration.toFixed(2)+' 秒 · 间隔 '+before.interval.toFixed(2)+' → '+after.interval.toFixed(2)+' 秒'+evolution;
  }
  if(key==='ensnare'){
    const before=ensnareStats(rank),after=ensnareStats(rank+1);
    if(!rank)return skillDetail(key)+' 持续 '+after.duration.toFixed(2)+' 秒，间隔 '+after.interval.toFixed(2)+' 秒。';
    return '定身 '+before.duration.toFixed(2)+' → '+after.duration.toFixed(2)+' 秒 · 间隔 '+before.interval.toFixed(2)+' → '+after.interval.toFixed(2)+' 秒'+evolution;
  }
  const stats=n=>spellStats(key,n,battle.hero.signature,battle.ranks.aura||0,battle.level,battle.ranks.trueshot||0);
  const after=stats(rank+1);
  if(skills[key].stats){
    const before=rank?stats(rank):null;
    const change=(a,b,format)=>before?format(a)+' → '+format(b):format(b);
    const fields=[];
    if(after.damage)fields.push('伤害 '+change(before?.damage,after.damage,Math.round));
    if(after.radius)fields.push('半径 '+change(before?.radius,after.radius,Math.round));
    if(key==='endurance'||key==='evasion'||key==='darkRitual'||key==='reincarnation'){
      const label={endurance:'移速加成',evasion:'闪避积累',darkRitual:'冷却缩减',reincarnation:'复生生命'}[key];
      fields.push(label+' '+change(before?.value,after.value,v=>v+'%'));
    }else if(key==='manaShield'||key==='vampiric'){
      fields.push((key==='manaShield'?'吸收量 ':'回复量 ')+change(before?.value,after.value,Math.round));
    }else if(after.value){
      fields.push('持续 '+change(before?.value,after.value,v=>(v/100).toFixed(2))+' 秒');
    }
    if(key==='reincarnation')fields.push('冷却 '+change(70-rank*5,65-rank*5,Math.round)+' 秒');
    else if(!skills[key].passive)fields.push('间隔 '+change(before?.interval,after.interval,v=>v.toFixed(2))+' 秒');
    return (rank?'':skillDetail(key)+' ')+fields.join(' · ')+evolution;
  }
  if(key==='decay'){
    const limit=n=>Math.round(n.damage);
    if(!rank)return skillDetail(key)+' 每波 '+after.maxHpPercent+'%，首领单波上限 '+limit(after)+' 点。';
    const before=stats(rank);
    return '每波 '+before.maxHpPercent+'% → '+after.maxHpPercent+'% · 首领上限 '+limit(before)+' → '+limit(after)+' · 半径 '+before.radius+' → '+after.radius+evolution;
  }
  if(!rank){
    const damageLabel=['quake','lightningShield'].includes(key)?'每波伤害':'伤害';
    return skillDetail(key)+' '+damageLabel+' '+Math.round(after.damage)+'，施法间隔 '+after.interval.toFixed(2)+' 秒。';
  }
  const before=stats(rank),changes=[];
  const labels={damage:'伤害',radius:'半径',targets:key==='arrow'?'穿透目标':'目标数',arrows:'箭数',push:'击退',interval:'间隔'};
  if(key==='clap'||key==='holy')labels.range=key==='clap'?'半径':'施法距离';
  if(key==='chain')labels.jump='弹跳距离';
  for(const [field,label] of Object.entries(labels)){
    if(before[field]===after[field])continue;
    const show=n=>field==='interval'?n.toFixed(2):Math.round(n);
    changes.push(label+' '+show(before[field])+' → '+show(after[field])+(field==='interval'?' 秒':''));
  }
  return changes.join(' · ')+evolution;
}

const classicEvolutions={
  holy:['圣光命中时会灼伤目标。','圣光命中后留下延时爆发的余辉。'],
  chain:['闪电弹跳时会使目标减速。','优先命中范围内的首领，第一道电弧还会波及附近的其他敌人。'],
  quake:['第一波震动短暂定身普通敌人。','地震结束时再爆发一次强震。'],
  lightningShield:['电场使受击者减速。','每波额外向电场外最近的一名敌人放电。'],
  ensnare:['被网住的敌人承受的伤害增加 22%。','网会同时罩住目标附近最多两名普通敌人。'],
  arrow:['火箭分成三道扇形箭矢。','每支火箭首次命中时溅射。'],
  divineShield:['冷却结束时可挡下一次致命伤害。','无敌结束时释放一次近身圣光。'],
  trueshot:['灼热之箭命中普通敌人时附加减速。','每支箭对第二个命中的敌人造成额外 35% 伤害。'],
  nova:['普通敌人被短暂冻在原地。','冰爆在原地延时爆发一次。'],
  frostArmor:['近身攻击的普通敌人会被短暂冻在原地。','近身受击时，寒气减速周围的敌人，每 4 秒一次。'],
  decay:['每波同时减速范围内的敌人。','最后一波的影响半径扩大 45%。'],
  swarm:['被蜂群命中的敌人会减速。','每次施法首次命中时恢复最多 3 点生命。'],
  sleep:['被打醒且存活的敌人短暂减速。','目标被打醒时，睡眠转移给附近一名普通敌人，每次施法仅转移一次。'],
  storm:['冰区落下后会继续下雪，造成额外伤害。','在另一名敌人的位置再形成一片冰区。'],
  clap:['震击使被击退的普通敌人短暂定身。','第一击后在原地再震击一次。'],
  stars:['受击者会被标记，短时间内受到更多伤害。','在第一名敌人的位置同时造成溅射。'],
  armor:['生命降至一半以下时自动回复 15 点生命，每 24 秒一次。','触发紧急回复时同时生成护盾。'],
  aura:['拾取水晶会触发奥术震波，每 6 秒一次。','奥术震波同时减速敌群。']
};
export function skillDetail(key){
  return skills[key].detail;
}
export function evolutionText(key,rank){
  const changes=classicEvolutions[key]||skills[key].evolutions;
  return changes[rank===3?0:1];
}
