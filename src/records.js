import {missions} from './content.js';

const legacyKey='warcraft3-survivors-v1';
const prefix=legacyKey+':';
const runPrefix=prefix+'run:';
const LIMIT=40;
const parse=s=>{try{return JSON.parse(s);}catch{return null;}};
const isRun=r=>r&&typeof r.h==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(r.h)&&missions.some(m=>m.id===r.m)
  &&['victory','defeat'].includes(r.result)&&[r.t,r.kills,r.level].every(n=>Number.isSafeInteger(n)&&n>=0);

export function openRecords(storage){
  const fallback=new Map();
  let lastStamp=0;
  const read=key=>{
    if(fallback.has(key))return fallback.get(key);
    try{return storage?.getItem(key)??null;}catch{return null;}
  };
  const put=(key,value)=>{
    try{if(storage){storage.setItem(key,value);fallback.delete(key);return true;}}catch{}
    fallback.set(key,value);return false;
  };
  const old=parse(read(legacyKey));
  const legacy=old&&typeof old==='object'&&!Array.isArray(old)?old:{};
  function recent(){
    const keys=new Set(fallback.keys());
    try{for(let i=0;i<storage.length;i++)keys.add(storage.key(i));}catch{}
    const result=[];
    for(const key of [...keys].filter(k=>k?.startsWith(runPrefix)).sort().reverse()){
      const run=parse(read(key));
      if(!isRun(run))continue;
      result.push({key,run});
    }
    return result;
  }
  return {
    preference(name){return parse(read(prefix+name))??legacy[name];},
    setPreference(name,value){put(prefix+name,JSON.stringify(value));},
    list(){
      const older=Array.isArray(legacy.runs)?legacy.runs.filter(isRun):[];
      return [...recent().map(item=>item.run),...older].slice(0,LIMIT);
    },
    append(run){
      lastStamp=Math.max(Date.now()*1000,lastStamp+1);
      const stamp=String(lastStamp).padStart(16,'0');
      const id=globalThis.crypto?.randomUUID?.()??Math.random().toString(36).slice(2);
      const persisted=put(runPrefix+stamp+'-'+id,JSON.stringify(run));
      for(const {key} of recent().slice(LIMIT)){
        fallback.delete(key);try{storage?.removeItem(key);}catch{}
      }
      return persisted;
    }
  };
}
