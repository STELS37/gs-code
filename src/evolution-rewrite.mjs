// Project portable behavior-preserving experiments into locally certified
// integer-ring rewrite rules. There is no separate persistent rule database.
import {certifyNativeRewrite,createNativeRewriteSet} from "./native-rewrite.mjs";
import {proofLead} from "./evolution-reuse.mjs";

export function createEvolutionRewriteLookup({experiments,summary,read,readProgram,evidenceFor,evaluatorIdentity}){
  const eligible=[],cache=new Map(),noRules=Object.freeze([]);
  let position=0,version=-1,selected;
  function derive(ex){
    if(cache.has(ex.id))return cache.get(ex.id);
    const batches=new Map(),before=readProgram(read(ex.baseline,batches)),after=readProgram(read(ex.candidate,batches));
    const byName=new Map(after.functions.map(fn=>[fn.name,fn])),rules=[];
    for(const fn of before.functions){
      const next=byName.get(fn.name);
      if(!next||fn.semanticHash===next.semanticHash)continue;
      const rule=certifyNativeRewrite(fn,next);
      if(rule)rules.push(rule);
    }
    // Keep only immutable sparse rule projections (or a shared empty
    // value). The decoded programs are released; new evidence does not
    // cause the same source identity to be decoded and proved again.
    const value=rules.length?Object.freeze(rules):noRules;
    cache.set(ex.id,value);return value;
  }
  return Object.freeze({snapshot(revision){
    if(revision===version)return selected;
    while(position<experiments.length){
      const key=experiments[position++],ex=summary(key);
      if(!ex.goals?.length)eligible.push(key);
    }
    const entries=[];let evaluator;
    for(const key of eligible){
      const ex=summary(key),lead=proofLead(evidenceFor(key),evaluator??=evaluatorIdentity());
      if(!lead)continue;
      for(const rule of derive(ex))entries.push({rule,experiment:key,evidence:lead.evidence});
    }
    const next=createNativeRewriteSet(entries);
    if(next?.identity!==selected?.identity)selected=next;
    version=revision;return selected;
  }});
}
