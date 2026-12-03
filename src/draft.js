import {MAX_RANK,MAX_SKILLS,NEUTRAL_CHANCE,neutralSkills} from './content.js';

function shuffled(items,random){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

export function canDraft(ranks,key){
  return ranks[key]?ranks[key]<MAX_RANK:Object.keys(ranks).length<MAX_SKILLS;
}

export function draftSkills(hero,ranks,random){
  const personal=shuffled(hero.pool.filter(key=>canDraft(ranks,key)),random);
  const eligible=neutralSkills.filter(key=>!hero.pool.includes(key)&&canDraft(ranks,key));
  const learned=eligible.filter(key=>ranks[key]);
  const unlearned=eligible.filter(key=>!ranks[key]);
  const available=unlearned.length&&random()<NEUTRAL_CHANCE?unlearned:learned;
  if(!available.length)return personal.slice(0,3);
  const choice=available.length===1?available[0]:available[Math.floor(random()*available.length)];
  return [...personal.slice(0,2),choice];
}
