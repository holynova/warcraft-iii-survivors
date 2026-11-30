export const heroes = [
  {id:'paladin', name:'圣骑士', en:'Paladin', faction:'人类联盟', art:'arthas', signature:'holy', pool:['holy','armor','divineShield'], hp:135, speed:144, color:'#ffda7b', role:'近身坚守', description:'用圣光重击身边的亡灵。生命最为充足，适合守住泉边的阵地。'},
  {id:'farseer', name:'先知', en:'Far Seer', faction:'兽人部落', art:'thrall', signature:'chain', pool:['chain','quake'], hp:105, speed:153, color:'#80dcff', role:'连锁清场', description:'闪电会从一个敌人跳向另一个敌人。让怪群聚拢，可以打出更多连锁。'},
  {id:'priestess', name:'月之女祭司', en:'Priestess of the Moon', faction:'暗夜精灵', art:'sentinel', signature:'arrow', pool:['arrow','stars','trueshot'], hp:95, speed:165, color:'#d3adff', role:'远程游击', description:'骑乘白虎射出穿透箭矢。边走边射，让追兵排成一线。'},
  {id:'lich', name:'巫妖', en:'Lich', faction:'亡灵天灾', art:'lich-icon', signature:'nova', pool:['nova'], hp:105, speed:156, color:'#98daff', role:'冰霜控场', description:'向最近的敌人释放霜冻新星。让追兵聚在一起，冰爆能冻住更大一群。'},
  {id:'dreadlord', name:'恐惧魔王', en:'Dreadlord', faction:'亡灵天灾', art:'dreadlord-icon', signature:'swarm', pool:['swarm'], hp:120, speed:155, color:'#c9ef80', role:'扇面清场', description:'朝最近的敌人放出腐臭蜂群。拉开距离，让蜂群穿过整列追兵。'}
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
  lightningShield:{name:'闪电护盾',type:'中立',color:'#a9e5ff',detail:'在英雄身边形成随身电场，连续伤害贴近的敌人。',growth:'增加伤害与电场半径'},
  arrow:{name:'灼热之箭',icon:'searingarrows',type:'穿透',color:'#ffb36c',detail:'向追兵射出火箭，对沿途的敌人造成伤害。',growth:'增加伤害、穿透与箭矢数量'},
  divineShield:{name:'圣盾术',icon:'divineshield',type:'防御',color:'#ffe798',passive:true,detail:'一次受伤使生命降至三分之一或更低时，短暂无敌。',growth:'延长无敌时间并缩短冷却'},
  trueshot:{name:'强击光环',icon:'trueshot',type:'辅助',color:'#d0dea6',passive:true,detail:'提高灼热之箭的伤害。',growth:'提高箭矢伤害加成'},
  nova:{name:'霜冻新星',icon:'lich-icon',type:'冰霜',color:'#98daff',detail:'在最近的敌人处引爆冰霜，伤害并减速周围的敌人。',growth:'增加伤害与冰爆半径'},
  swarm:{name:'腐臭蜂群',icon:'dreadlord-icon',type:'穿透',color:'#c9ef80',detail:'向敌群放出扇形蜂群，伤害飞行路径上的敌人。',growth:'增加伤害并缩短施法间隔'},
  storm:{name:'暴风雪',icon:'blizzard',type:'冰霜',color:'#a3ddff',detail:'在敌群中降下寒冰，造成范围伤害并减速。',growth:'扩大冰区、增加伤害'},
  clap:{name:'雷霆一击',icon:'thunderclap',type:'近战',color:'#ffcb82',detail:'震击英雄周围的敌人，将它们推开。',growth:'扩大震击半径，增强击退'},
  stars:{name:'群星坠落',icon:'starfall',type:'多重',color:'#cfafff',detail:'星光同时落在多个敌人身上。',growth:'增加伤害与命中目标数'},
  armor:{name:'专注光环',icon:'devotion',type:'防御',color:'#ffda9c',passive:true,detail:'生命上限增加 22，恢复 32 点生命。',growth:'再次增加生命上限并恢复'},
  aura:{name:'辉煌光环',icon:'brilliance',type:'辅助',color:'#a4cfff',passive:true,detail:'所有法术的施法间隔缩短，经验吸附范围扩大。',growth:'施法加快，吸附范围继续扩大'}
};
export const neutralSkills=['lightningShield'];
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
