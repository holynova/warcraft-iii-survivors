import {rosterSkills} from './roster.js';

export const factions=['人类联盟','兽人部落','暗夜精灵','亡灵天灾','中立酒馆'];
const hero=(id,name,en,faction,role,hp,speed,range,color,pool,description,art=id+'-icon')=>
  ({id,name,en,faction:factions[faction],role,hp,speed,range,color,pool,description,art,signature:pool[0]});
export const heroes = [
  hero('paladin','圣骑士','Paladin',0,'近身坚守',135,144,112,'#ffda7b',['holy','armor','divineShield','resurrection'],'用圣光重击身边的亡灵。圣盾术和复活让他能守住泉边阵地。','arthas'),
  hero('mountainking','山丘之王','Mountain King',0,'近战眩晕',153,151,83,'#f9ca8a',['clap','stormBolt','bash','avatar'],'擅长震退近身敌群。用风暴之锤打晕远处的施法者。'),
  hero('farseer','先知','Far Seer',1,'连锁清场',105,153,239,'#80dcff',['chain','quake','feralSpirit','farSight'],'聚拢敌群以提高闪电链收益，幽灵狼能替你追击远处敌人。','thrall'),
  hero('chieftain','牛头人酋长','Tauren Chieftain',1,'破阵与复生',148,153,210,'#e7b47a',['shockwave','warStomp','endurance','reincarnation'],'绕着敌群移动，把敌人拉成直线，再用冲击波贯穿整列。'),
  hero('priestess','月之女祭司','Priestess of the Moon',2,'远程游击',95,165,194,'#d3adff',['arrow','stars','trueshot','scout'],'边走边射，让追兵排成一线。猫头鹰能揭示敌群并引导水晶。','sentinel'),
  hero('demonhunter','恶魔猎手','Demon Hunter',2,'贴身灼烧',137,170,95,'#a2ed84',['immolation','manaBurn','evasion','metamorphosis'],'在献祭火圈边缘与敌人周旋，变身后能攻击远处的敌人。'),
  hero('lich','巫妖','Lich',3,'冰霜控场',105,156,206,'#98daff',['nova','frostArmor','decay','darkRitual'],'用冰爆拖住追兵，让他们留在死亡凋零的范围内。'),
  hero('dreadlord','恐惧魔王','Dreadlord',3,'扇面清场',120,155,278,'#c9ef80',['swarm','sleep','vampiric','inferno'],'拉开距离，让蜂群穿过整列追兵，或召下地狱火打散包围。'),
  hero('darkranger','黑暗游侠','Dark Ranger',4,'穿透与召唤',108,169,224,'#cc9de6',['blackArrow','silence','lifeDrain','charm'],'用黑暗之箭让倒下的敌人成为援军，沉默能打断施法者。'),
  hero('seawitch','娜迦海巫','Naga Sea Witch',4,'闪电与冰控',110,154,205,'#a9eaff',['forkedLightning','frostArrows','manaShield','tornado'],'闪电同时攻击多个目标，冰箭与旋风可以拖住追兵。'),
  hero('pitlord','深渊领主','Pit Lord',4,'火雨与削弱',155,151,198,'#ffab69',['rainOfFire','howl','cleave','doom'],'用火焰雨压住敌群，敌人靠近时以恐怖嚎叫削弱他们。'),
  hero('firelord','火焰领主','Firelord',4,'灼烧与连爆',114,160,202,'#ffb486',['soulBurn','incinerate','lavaSpawn','volcano'],'先用灵魂燃烧削弱敌人，再让焚化爆炸向密集敌群扩散。')
];
export const missions = [
  {id:'march', numeral:'I', name:'洛丹伦之围', en:'The Siege of Lordaeron', region:'洛丹伦', map:'lordaeron', boss:'lich', duration:180, pressure:1.12, faction:'东部王国', tagline:'亡灵天灾已越过城郊。借生命之泉补给，撑过三波攻势，击败巫妖。', color:'#e2b86f', pin:[51,28], units:['skeleton','ghoul','necromancer','abomination']},
  {id:'grove', numeral:'II', name:'灰谷长夜', en:'Nightfall in Ashenvale', region:'灰谷', map:'kalimdor', boss:'dreadlord', duration:240, pressure:1.20, faction:'卡利姆多', tagline:'燃烧军团逼近古树。绕开地穴恶魔的围攻，在林地击败恐惧魔王。', color:'#94c3a4', pin:[38,36], units:['ghoul','cryptfiend','necromancer','abomination']},
  {id:'frost', numeral:'III', name:'冰冠挽歌', en:'Requiem of Icecrown', region:'诺森德', map:'northrend', boss:'deathknight', duration:300, pressure:1.28, faction:'诺森德', tagline:'沿冻土向冰冠挺进。避开死亡骑士的冲锋，终结这场远征。', color:'#a0cbd5', pin:[44,26], units:['skeleton','cryptfiend','necromancer','abomination']}
];
export const beasts = {
  skeleton:{name:'骷髅战士',hp:20,speed:54,hit:8,size:50,radius:10,xp:2},
  ghoul:{name:'食尸鬼',hp:23,speed:74,hit:8,size:51,radius:11,xp:2},
  cryptfiend:{name:'地穴恶魔',hp:48,speed:54,hit:11,size:65,radius:16,xp:3},
  necromancer:{name:'亡灵巫师',hp:31,speed:50,hit:10,size:61,radius:12,xp:4,range:155},
  abomination:{name:'憎恶',hp:95,speed:37,hit:17,size:82,radius:20,xp:5},
  lich:{name:'巫妖',hp:2100,speed:49,hit:15,size:108,radius:21,boss:true,move:'霜冻新星',tip:'冰环在你脚下凝结时，立刻离开标记。'},
  dreadlord:{name:'恐惧魔王',hp:3000,speed:53,hit:17,size:112,radius:23,boss:true,move:'腐臭蜂群',tip:'扇形蜂群逼近时，从两股弹道之间穿过。'},
  deathknight:{name:'死亡骑士',hp:3900,speed:58,hit:19,size:115,radius:24,boss:true,move:'死亡冲锋',tip:'红色长线锁定后，向侧面移动。'}
};
export const skills = {
  holy:{name:'圣光术',icon:'holybolt',type:'范围',color:'#ffe08c',detail:'圣光击中最近的敌人，并灼伤它周围的目标。',growth:'增加伤害与溅射半径'},
  chain:{name:'闪电链',icon:'chainlightning',type:'连锁',color:'#8fdfff',detail:'电弧从最近的敌人连续跳向附近目标。',growth:'增加伤害，每两级多跳一次'},
  quake:{name:'地震',icon:'earthquake',type:'地面',color:'#d9b687',detail:'在最近的敌人处引发地震，连续震伤并减速范围内的敌人。',growth:'增加伤害与地震半径'},
  lightningShield:{name:'闪电护盾',icon:'lightningshield',type:'中立',color:'#a9e5ff',detail:'在英雄身边形成随身电场，连续伤害贴近的敌人。',growth:'增加伤害与电场半径'},
  ensnare:{name:'诱捕',icon:'ensnare',type:'控制',color:'#f2d9a1',detail:'用网定住最近的一名普通敌人。被网住的敌人仍可攻击。',growth:'延长定身时间并缩短施法间隔'},
  arrow:{name:'灼热之箭',icon:'searingarrows',type:'穿透',color:'#ffb36c',detail:'向追兵射出火箭，对沿途的敌人造成伤害。',growth:'增加伤害、穿透与箭矢数量'},
  divineShield:{name:'圣盾术',icon:'divineshield',type:'防御',color:'#ffe798',passive:true,detail:'一次受伤使生命降至三分之一或更低时，短暂无敌。',growth:'延长无敌时间并缩短冷却'},
  trueshot:{name:'强击光环',icon:'trueshot',type:'辅助',color:'#d0dea6',passive:true,detail:'提高灼热之箭的伤害。',growth:'提高箭矢伤害加成'},
  nova:{name:'霜冻新星',icon:'frostnova',type:'冰霜',color:'#98daff',detail:'在最近的敌人处引爆冰霜，伤害并减速周围的敌人。',growth:'增加伤害与冰爆半径'},
  frostArmor:{name:'冰霜护甲',icon:'frostarmor',type:'防御',color:'#98daff',passive:true,detail:'减少受到的伤害，并使近身攻击者减速。',growth:'提高减伤比例并延长减速'},
  decay:{name:'死亡凋零',icon:'deathanddecay',type:'地面',color:'#bd93ed',detail:'在敌人脚下留下凋零区域，五波伤害按敌人最大生命计算，对首领的单波基础伤害有上限。',growth:'提高每波伤害并扩大范围'},
  swarm:{name:'腐臭蜂群',icon:'carrionswarm',type:'穿透',color:'#c9ef80',detail:'向敌群放出扇形蜂群，伤害飞行路径上的敌人。',growth:'增加伤害并缩短施法间隔'},
  sleep:{name:'睡眠',icon:'sleep',type:'控制',color:'#d7b9ff',detail:'催眠最近的普通敌人并打断蓄力。受到伤害会醒来。',growth:'延长睡眠并缩短施法间隔'},
  storm:{name:'暴风雪',icon:'blizzard',type:'冰霜',color:'#a3ddff',detail:'在敌群中降下寒冰，造成范围伤害并减速。',growth:'扩大冰区、增加伤害'},
  clap:{name:'雷霆一击',icon:'thunderclap',type:'近战',color:'#ffcb82',detail:'震击英雄周围的敌人，将它们推开。',growth:'扩大震击半径，增强击退'},
  stars:{name:'群星坠落',icon:'starfall',type:'多重',color:'#cfafff',detail:'星光同时落在多个敌人身上。',growth:'增加伤害与命中目标数'},
  armor:{name:'专注光环',icon:'devotion',type:'防御',color:'#ffda9c',passive:true,detail:'生命上限增加 22，恢复 32 点生命。',growth:'再次增加生命上限并恢复'},
  aura:{name:'辉煌光环',icon:'brilliance',type:'辅助',color:'#a4cfff',passive:true,detail:'所有法术的施法间隔缩短，经验吸附范围扩大。',growth:'施法加快，吸附范围继续扩大'}
,
  ...rosterSkills
};
export const neutralSkills=['lightningShield','ensnare'];
export const NEUTRAL_CHANCE=.10;
export const MAX_RANK=5;
export const MAX_SKILLS=6;
export const world={w:1600,h:1200};
export const spring={x:800,y:556};
export const propsFor = id => {
  const key=id==='grove'?'ancient':id==='frost'?'waygate':'tower';
  const minor=id==='grove'?'ancient':'farm';
  return [
    {...spring,key:'fountain',height:97,r:24},
    {x:480,y:380,key,height:128,r:25},{x:1140,y:805,key,height:132,r:25},
    {x:263,y:580,key:minor,height:84,r:19},{x:282,y:663,key:minor,height:75,r:18},
    {x:1260,y:368,key:minor,height:84,r:20},{x:1324,y:408,key:minor,height:80,r:19},
    {x:644,y:916,key,height:110,r:23},{x:912,y:246,key:minor,height:86,r:20}
  ];
};
export const clockText = s => Math.floor(s/60).toString().padStart(2,'0')+':'+Math.floor(s%60).toString().padStart(2,'0');
