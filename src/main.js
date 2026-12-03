import {openRecords} from './records.js';
import {evolutionText,skillDetail,upgradeDescription} from './skills.js';
import {Battle} from './simulation.js';
import {factions,heroes,missions,beasts,skills,clockText,MAX_RANK,NEUTRAL_CHANCE,neutralSkills} from './content.js';
import {FieldView,loadArt,artPath,battleAssets} from './view.js';

const $=s=>document.querySelector(s);
const paths={
  sound:'<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
  time:'<circle cx="12" cy="12" r="8.5"/><path d="M12 6v6l3 2"/>',
  skull:'<path d="M5 11a7 7 0 1 1 14 0c0 3-2 4-3 5v3H8v-3c-1-1-3-2-3-5z"/><circle cx="9.3" cy="11" r="1"/><circle cx="14.7" cy="11" r="1"/><path d="m11 15 1-1 1 1"/>',
  sword:'<path d="m4 20 5-5m-3-2 5 5m-3-4L18 4l3-1-1 4-10 10"/>'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[k]+'</svg>';
const img=(src,alt='')=>'<img src="'+src+'" alt="'+alt+'">';
const image=(key,alt='')=>img(artPath(key),alt);
const skillIcon=key=>{
  const {icon:art,glyph,color}=skills[key];
  return art?image(art):'<i class="skill-glyph" aria-hidden="true" style="color:'+color+'">'+glyph+'</i>';
};
const heroIcon=h=>artPath(h.id+'-icon');
let browserStorage;
try{browserStorage=window.localStorage;}catch{}
const records=openRecords(browserStorage);
let muted=records.preference('mute')===true;
let hero=heroes.find(h=>h.id===records.preference('hero'))||heroes[0];
let mission=missions.find(m=>m.id===records.preference('mission'))||missions[0];
let b=null,frameId=0,prev=0,acc=0,hasStepped=false,modeShown='',lastHud=-1,stageSeen=0,noticeUntil=0,loadId=0;
let activeTab='campaign',modalKind='',returnFocus=null;
const view=new FieldView($('#arena'),$('#mini'));
const keys=new Set();
let drag=null,stick={x:0,y:0};
let audioCtx=null;const soundAt={};
function wakeAudio(){
  if(muted)return;
  try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});}catch{}
}
function sound(type){
  if(muted||!audioCtx||audioCtx.state!=='running')return;
  const t=audioCtx.currentTime;
  const tones={cast:[258,160,.065,.019],gem:[680,860,.06,.021],level:[490,980,.26,.045],hurt:[115,51,.15,.047],heal:[310,620,.22,.035],boss:[145,69,.42,.055],windup:[175,325,.24,.048],victory:[420,835,.62,.045],click:[350,435,.08,.025]};
  const note=tones[type];if(!note||t-(soundAt[type]??-1)<(type==='gem'?.22:.09))return;soundAt[type]=t;
  const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
  osc.type=type==='hurt'||type==='boss'?'triangle':'sine';
  osc.frequency.setValueAtTime(note[0],t);osc.frequency.exponentialRampToValueAtTime(note[1],t+note[2]);
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(note[3],t+.012);gain.gain.exponentialRampToValueAtTime(.001,t+note[2]);
  osc.connect(gain).connect(audioCtx.destination);osc.start(t);osc.stop(t+note[2]+.02);
}
function audioUi(){$('#audio').innerHTML=icon(muted?'mute':'sound');$('#audio').setAttribute('aria-label',muted?'开启音效':'关闭音效');$('#audio').title=muted?'开启音效':'关闭音效';}
$('#audio').onclick=()=>{muted=!muted;records.setPreference('mute',muted);wakeAudio();sound('click');audioUi();};
function lobby(){
  const m=mission,h=hero,s=skills[h.signature];
  $('.map-art').style.backgroundImage='url("'+artPath(m.map)+'")';
  const portrait=$('.portrait-art');
  portrait.style.backgroundImage='url("'+artPath(h.art)+'")';
  portrait.toggleAttribute('data-framed',h.art.endsWith('-icon'));
  $('#chapter-line').textContent='战役 '+m.numeral+'　/　'+m.faction;
  $('#mission-name').textContent=m.name;$('#mission-en').textContent=m.en;$('#mission-text').textContent=m.tagline;
  $('#mission-info').innerHTML='<span>'+icon('time')+m.duration/60+' 分钟后首领现身</span><span>'+icon('skull')+beasts[m.boss].name+'</span>';
  $('#missions').innerHTML=missions.map((x,i)=>'<button class="mission-card '+(x===m?'active':'')+'" aria-pressed="'+(x===m)+'" data-mission="'+i+'">'+image(x.map)+'<span><em>Chapter '+x.numeral+'</em><b>'+x.name+'</b></span></button>').join('');
  $('#factions').innerHTML=factions.map((f,i)=>'<button type="button" aria-label="'+f+'" aria-pressed="'+(f===h.faction)+'" data-faction="'+i+'">'+['人类','兽人','暗夜','亡灵','中立'][i]+'</button>').join('');
  $('#heroes').innerHTML=heroes.filter(x=>x.faction===h.faction).map(x=>'<button class="choice '+(x===h?'active':'')+'" aria-pressed="'+(x===h)+'" data-hero="'+x.id+'">'+img(heroIcon(x))+'<span><b>'+x.name+'</b><em>'+x.role+'</em></span><span class="mark" aria-hidden="true"></span></button>').join('');
  $('#loadout').innerHTML='<div class="load-skill">'+skillIcon(h.signature)+'<div><small>初始技能</small><b>'+s.name+'</b></div></div><p>'+h.description+'</p>';
  $('#personal-pool').textContent='专属技能 · '+h.pool.map(key=>skills[key].name).join('、');
}
function selectTab(tab){
  activeTab=tab;for(const e of document.querySelectorAll('.tab-panel'))e.hidden=e.id!==tab;
  for(const e of document.querySelectorAll('[data-tab]')){
    e.classList.toggle('selected',e.dataset.tab===tab);if(e.dataset.tab===tab)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current');
  }
  if(tab==='codex'){
    const entry=(artwork,title,desc)=>'<article class="entry">'+artwork+'<div><h3>'+title+'</h3><p>'+desc+'</p></div></article>';
    const spellEntry=key=>entry(skillIcon(key),skills[key].name,skillDetail(key)+' 3 级：'+evolutionText(key,3)+' 5 级：'+evolutionText(key,5));
    const heroSkills=heroes.map(h=>'<details class="skill-group"><summary>'+h.name+' · '+h.faction+'</summary><div class="sheet-grid">'+h.pool.map(spellEntry).join('')+'</div></details>').join('');
    $('#codex').innerHTML='<div class="sheet-heading"><h2>战地图鉴</h2><em>Field Manual</em></div><h3 class="subheading">战役首领</h3><div class="sheet-grid">'+missions.map(m=>entry(image(m.boss+'-icon'),beasts[m.boss].name,'「'+beasts[m.boss].move+'」'+beasts[m.boss].tip)).join('')+'</div><h3 class="subheading">专属技能</h3>'+heroSkills+
      '<h3 class="subheading">中立技能</h3><details class="skill-group"><summary>升级时有 '+Math.round(NEUTRAL_CHANCE*100)+'% 概率发现新中立技能</summary><div class="sheet-grid">'+neutralSkills.map(spellEntry).join('')+'</div></details>';
  }
  if(tab==='records'){
    const runs=records.list();
    $('#records').innerHTML='<div class="sheet-heading"><h2>远征战绩</h2><em>Campaign Records</em></div>'+
    (runs.length?'<p class="record-summary">最近 '+runs.length+' 场远征　·　胜利 '+runs.filter(r=>r.result==='victory').length+' 场</p>'+runs.map(r=>{
      const h=heroes.find(v=>v.id===r.h),m=missions.find(v=>v.id===r.m);
      return '<div class="record-row">'+img(h?heroIcon(h):artPath('alliance'))+'<b>'+(r.result==='victory'?'胜利':'战败')+'</b><span>'+m.name+' · '+(h?.name??'旧版英雄')+'</span><span>'+clockText(r.t)+'　'+r.kills+' 击败　Lv.'+r.level+'</span></div>';
    }).join(''):'<div class="empty">完成第一场远征后，这里会记下你的英雄、击败数与生存时间。</div>');
  }
}
$('#camp').addEventListener('click',e=>{
  const el=e.target.closest('button');if(!el)return;
  if(el.dataset.tab){selectTab(el.dataset.tab);return;}
  const control=['hero','faction','mission'].find(key=>el.dataset[key]!==undefined);
  if(!control)return;
  const value=el.dataset[control];
  if(control==='mission'){
    mission=missions[Number(value)];records.setPreference('mission',mission.id);
  }else{
    if(control==='hero')hero=heroes.find(h=>h.id===value);
    else if(hero.faction!==factions[Number(value)])hero=heroes.find(h=>h.faction===factions[Number(value)]);
    records.setPreference('hero',hero.id);
  }
  wakeAudio();sound('click');lobby();$('[data-'+control+'="'+value+'"]').focus({preventScroll:true});
});
function clearInput(){keys.clear();if(drag&&arena.hasPointerCapture(drag.id))arena.releasePointerCapture(drag.id);drag=null;stick={x:0,y:0};$('#joystick').hidden=true;}
function closeModal(){
  $('#veil').hidden=true;$('#dialog').innerHTML='';modalKind='';$('#camp').inert=false;$('#field').inert=false;
  if(!b)document.body.classList.remove('no-scroll');
  if(returnFocus?.isConnected&&returnFocus.offsetWidth)returnFocus.focus({preventScroll:true});returnFocus=null;
}
function modal(kind,html){
  if($('#veil').hidden)returnFocus=document.activeElement;
  modalKind=kind;$('#dialog').innerHTML=html;$('#veil').hidden=false;
  $('#camp').inert=true;$('#field').inert=true;
  document.body.classList.add('no-scroll');$('#dialog').setAttribute('aria-labelledby','dialog-title');
  $('#dialog').focus({preventScroll:true});clearInput();
}
const heading=(en,zh)=>'<div class="overline">'+en+'</div><h2 id="dialog-title">'+zh+'</h2>';
const action=(name,label,cls='secondary')=>'<button class="'+cls+'" data-action="'+name+'">'+label+'</button>';
$('#help').onclick=()=>modal('help',heading('Field Orders','操作指南')+'<ul class="guide-list"><li><b>移动</b>键盘 WASD、方向键，或在战场任意位置按住拖动。英雄会自动攻击。</li><li><b>成长</b>靠近蓝色经验水晶即可吸收。升级可学习或强化英雄的专属技能，技能达到 3 级和 5 级时获得质变。可用数字键选择。</li><li><b>补给</b>靠近中央生命之泉恢复最多 24 点生命，再次使用需等待 28 秒。</li><li><b>胜利</b>倒计时结束后击败首领。红色标记预告即将落下的攻击。</li><li><b>暂停</b>按 Esc、P 或右上角暂停键。</li></ul><div class="dialog-actions">'+action('close','返回大厅','gold-button')+'</div>');
function notice(text,seconds=2.8){$('#notice').textContent=text;$('#notice').classList.add('show');noticeUntil=b.t+seconds;}
function skillIcons(){return Object.entries(b.ranks).map(([k,n])=>{
  const label=skills[k].name+' '+n+' 级';
  return '<div class="skill-chip" role="img" aria-label="'+label+'" title="'+label+'">'+skillIcon(k)+'<span>'+n+'</span></div>';
}).join('');}
function hud(){
  const p=b.player,chief=b.boss;$('#hud-level').textContent='Lv.'+b.level;
  $('#life-fill').style.width=p.hp/p.maxHp*100+'%';$('#life-text').textContent=Math.ceil(p.hp)+' / '+p.maxHp;
  $('#xp-fill').style.width=Math.min(100,b.xp/b.need*100)+'%';$('#clock').textContent=clockText(b.bossEntered?b.t-b.mission.duration:Math.ceil(b.mission.duration-b.t));
  $('#wave').textContent=b.bossEntered?'首领决战':'第'+['一','二','三'][b.stage]+'波';$('#kills').textContent=b.kills+' 击败';
  $('#bossbar').hidden=!chief;
  if(chief){
    const warning=b.hazards.find(h=>h.owner===chief.id);
    $('#bossbar b').textContent=beasts[chief.kind].name;
    $('#bossbar span').textContent=warning?'蓄力 · '+beasts[chief.kind].move:chief.charge?'正在冲锋':'击败首领';
    $('#bossbar').classList.toggle('casting',Boolean(warning||chief.charge));
    $('#bossbar').style.setProperty('--boss',Math.max(0,chief.hp/chief.maxHp*100)+'%');
  }
  if(b.t>noticeUntil)$('#notice').classList.remove('show');
}
async function start(){
  const id=++loadId,selectedHero=hero,selectedMission=mission;wakeAudio();sound('click');clearInput();cancelAnimationFrame(frameId);closeModal();
  const btn=$('#start');$('#camp').inert=true;btn.disabled=true;const label=btn.innerHTML;btn.textContent='集结部队…';
  try{
    await loadArt(battleAssets(selectedHero,selectedMission));if(id!==loadId)return;
    b=new Battle(selectedHero,selectedMission);modeShown='playing';stageSeen=0;lastHud=-1;resetFrameClock();
    $('#camp').hidden=true;$('#field').hidden=false;document.body.classList.add('no-scroll');
    $('#hud-face').src=heroIcon(b.hero);$('#hud-name').textContent=b.hero.name;$('#skills-hud').innerHTML=skillIcons();
    view.reset(b);hud();view.draw(b);notice(matchMedia('(pointer: coarse)').matches?'拖动战场移动 · 英雄自动攻击':'WASD 或方向键移动 · 英雄自动攻击',4);
    if(document.hidden)pause();else requestFrame();
  }catch(err){
    home();modal('error',heading('Campaign','素材读取失败')+(window.WC3_ART?'<p>无法读取内嵌图片，请重新打开完整的单文件。</p>':'<p>请保留入口文件旁的 assets 目录，再重新开始。</p>')+'<div class="dialog-actions">'+action('close','返回大厅','gold-button')+'</div>');
  }finally{btn.disabled=false;btn.innerHTML=label;}
}
$('#start').onclick=start;$('.sword').innerHTML=icon('sword');
function requestFrame(){
  cancelAnimationFrame(frameId);frameId=requestAnimationFrame(loop);
}
function home(){
  ++loadId;cancelAnimationFrame(frameId);b=null;clearInput();closeModal();document.body.classList.remove('no-scroll');
  $('#camp').hidden=false;$('#field').hidden=true;selectTab('campaign');lobby();$('#start').focus({preventScroll:true});
}
function pause(){
  if(!b||b.mode!=='playing')return;b.mode='paused';modeShown='paused';cancelAnimationFrame(frameId);
  modal('pause',heading('Paused','战斗暂停')+'<p>'+b.mission.name+' · '+b.hero.name+' · 已生存 '+clockText(b.t)+'</p><p class="pause-objective">'+(b.bossEntered?'当前目标：击败'+beasts[b.mission.boss].name+'。'+beasts[b.mission.boss].tip:'当前目标：生存至首领现身，还剩 '+clockText(Math.ceil(b.mission.duration-b.t))+'。靠近蓝色水晶升级。')+'</p><button class="pause-audio secondary" data-action="audio">'+(muted?'开启音效':'关闭音效')+'</button><div class="dialog-actions">'+action('retreat','撤回大厅')+action('resume','继续战斗','gold-button')+'</div>');
}
function resume(){if(!b||b.mode!=='paused')return;closeModal();b.mode='playing';modeShown='playing';prev=0;requestFrame();}
function showState(){
  if(!b||b.mode===modeShown)return;modeShown=b.mode;
  if(b.mode==='upgrade'){
    const rows=b.choices.map((key,i)=>{const s=skills[key],rank=b.ranks[key]||0;
      const label=rank?'Lv.'+(rank+1)+' / '+MAX_RANK:'新技能';
      return '<button class="upgrade" data-up="'+i+'"><kbd>'+(i+1)+'</kbd>'+skillIcon(key)+'<span><b>'+s.name+'</b><small>'+upgradeDescription(key,b)+'</small></span><em>'+(neutralSkills.includes(key)?'中立 · ':'')+label+'</em></button>';}).join('');
    modal('upgrade',heading('Level '+b.level,'英雄升级')+'<p>选择一项技能继续战斗。</p>'+rows);
  }else if(b.mode==='defeat'||b.mode==='victory'){
    const victory=b.mode==='victory';
    const saved=records.append({h:b.hero.id,m:b.mission.id,result:b.mode,t:Math.floor(b.t),kills:b.kills,level:b.level});
    const fatal=b.fatalHit;
    const summary=victory?'已击败'+beasts[b.mission.boss].name:(fatal?.kind?'倒在'+beasts[fatal.kind].name+'的'+fatal.attack+'下':'英雄倒下了');
    modal('result',heading(victory?'Victory':'Defeat',victory?'远征胜利':'英雄陨落')+'<p>'+b.mission.name+' · '+summary+'</p><div class="recap"><div><small>生存时间</small><b>'+clockText(b.t)+'</b></div><div><small>击败数</small><b>'+b.kills+'</b></div><div><small>英雄等级</small><b>'+b.level+'</b></div></div><div class="result-skills">'+skillIcons()+'</div>'+(saved?'':'<p>浏览器存储不可用，战绩保留至本次页面关闭。</p>')+'<div class="dialog-actions">'+action('home','返回大厅')+action('retry','再次出征','gold-button')+'</div>');
  }
}
function upgrade(i){
  if(!b||b.mode!=='upgrade'||!b.choices[i])return;
  closeModal();b.choose(i);$('#skills-hud').innerHTML=skillIcons();modeShown='';showState();hud();resetFrameClock();if(b.mode==='playing')requestFrame();
}
$('#dialog').onclick=e=>{
  const el=e.target.closest('button');if(!el)return;wakeAudio();sound('click');
  if(el.dataset.up!==undefined)return upgrade(Number(el.dataset.up));
  switch(el.dataset.action){
    case 'audio':$('#audio').onclick();el.textContent=muted?'开启音效':'关闭音效';break;
    case 'close':closeModal();break;case 'resume':resume();break;case 'home':home();break;case 'retry':start();break;
    case 'retreat':modal('retreat',heading('Retreat','撤回大厅？')+'<p>这场远征将结束，不计入战绩。</p><div class="dialog-actions">'+action('home','确认撤退')+action('resume','继续战斗','gold-button')+'</div>');break;
  }
};
function input(){return {x:(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+stick.x,
  y:(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0)+stick.y};}
const step=1/60;
function resetFrameClock(){prev=0;acc=0;hasStepped=false;}
function frameAlpha(){return hasStepped&&(b.mode==='playing'||b.mode==='paused')?acc/step:1;}
function loop(ts){
  if(!b)return;
  if(b.mode==='playing'){
    if(!prev)prev=ts;acc+=Math.min(.10,(ts-prev)/1000);const command=input();
    while(acc>=step&&b.mode==='playing'){b.tick(step,command);acc-=step;hasStepped=true;}
    if(b.stage!==stageSeen){stageSeen=b.stage;notice(b.bossEntered?beasts[b.mission.boss].name+' 已现身':'敌军增援 · 第'+['一','二','三'][b.stage]+'波',3);}
    view.draw(b,frameAlpha());
    if(b.t-lastHud>.09||b.mode!=='playing'){hud();lastHud=b.t;}
    for(const s of b.sounds)sound(s);b.sounds.clear();showState();
  }
  prev=ts;if(b?.mode==='playing')frameId=requestAnimationFrame(loop);
}
$('#pause').onclick=pause;
window.addEventListener('keydown',e=>{
  if(modalKind&&e.code==='Tab'){
    const buttons=[...$('#dialog').querySelectorAll('button')],idx=buttons.indexOf(document.activeElement);
    if(buttons.length&&(idx<0||(!e.shiftKey&&idx===buttons.length-1)||(e.shiftKey&&idx===0))){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();}return;
  }
  if(e.repeat&&['Escape','KeyP','Digit1','Digit2','Digit3'].includes(e.code))return;
  if((modalKind==='help'||modalKind==='error')&&e.code==='Escape'){closeModal();return;}
  if(!b)return;
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(b.mode==='playing')pause();else if(b.mode==='paused')resume();return;}
  if(b.mode==='upgrade'&&/^Digit[1-3]$/.test(e.code)){e.preventDefault();upgrade(Number(e.code.slice(-1))-1);return;}
  if(b.mode==='playing'&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();keys.add(e.code);}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
const arena=$('#arena'),joy=$('#joystick');
arena.addEventListener('pointerdown',e=>{
  if(!b||b.mode!=='playing'||drag||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};arena.setPointerCapture(e.pointerId);
  joy.hidden=false;joy.style.left=drag.x+'px';joy.style.top=drag.y+'px';joy.firstElementChild.style.transform='translate(-50%,-50%)';
});
arena.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,len=Math.max(32,Math.hypot(dx,dy));
  stick={x:dx/len,y:dy/len};joy.firstElementChild.style.transform='translate(calc(-50% + '+stick.x*26+'px),calc(-50% + '+stick.y*26+'px))';
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])arena.addEventListener(type,e=>{if(drag?.id===e.pointerId){drag=null;stick={x:0,y:0};joy.hidden=true;}});
window.addEventListener('resize',()=>{if(b&&view.resize())view.draw(b,frameAlpha());});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();pause();}});
window.addEventListener('blur',()=>{clearInput();pause();});
lobby();audioUi();selectTab(activeTab);
