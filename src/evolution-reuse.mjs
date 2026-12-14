// Derived reuse of research solutions as typed body replacements. A
// published proof is search evidence here, never authority to change a
// different program: the ordinary edit verifier checks the local candidate.
import {hashObject} from "./snapshot.mjs";
import {nativeNodeIdentity} from "./native-language.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {nativeExpressionTransport} from "./native-expression-graph.mjs";
import {evolutionTaskKey} from "./evolution-analysis.mjs";

const taskKey=goals=>evolutionTaskKey("repair-goal-conjunction",goals);
function interfaceKey(program,fn){
  return hashObject([fn.name,fn.parameters,fn.resultType,
    fn.requires.map(e=>nativeNodeIdentity(program,e)),
    fn.ensures.map(e=>nativeNodeIdentity(program,e))]);
}
function compilePatch(before,after,goals){
  if(before.schema!==after.schema||before.functions.length!==after.functions.length)return;
  const old=new Map(before.functions.map(f=>[f.name,f])),next=new Map(after.functions.map(f=>[f.name,f]));
  const required=new Map(),operations=[];
  for(const name of new Set(goals.map(g=>g.function))){
    const f=old.get(name);if(!f)return;required.set(name,f.semanticHash);
  }
  for(const [name,a] of old){
    const b=next.get(name);
    if(!b)return;
    if(a.semanticHash===b.semanticHash)continue;
    if(interfaceKey(before,a)!==interfaceKey(after,b))return;
    const expectedNode=nativeNodeIdentity(before,a.body);
    if(expectedNode===nativeNodeIdentity(after,b.body))continue;
    required.set(name,a.semanticHash);
    operations.push({kind:"replace-expression",target:{function:name,section:"body",path:[]},
      expectedNode,expression:before.schema===nativeGraphSchema?nativeExpressionTransport(b.body):b.body});
  }
  if(!operations.length)return;
  operations.sort((a,b)=>a.target.function.localeCompare(b.target.function));
  return {schema:before.schema,required:[...required],operations,patch:hashObject(operations)};
}
function applicable(recipe,program,local,maxSites){
  return recipe&&recipe.schema===program.schema&&recipe.operations.length<=maxSites&&
    recipe.required.every(([name,hash])=>local.get(name)===hash);
}
function proofLead(evidence,evaluator){
  const current=evidence.filter(e=>e.evaluator===evaluator);
  const relevant=current.length?current:evidence;
  const outcomes=new Set(relevant.filter(e=>e.verdict!=="inconclusive").map(e=>e.verdict));
  if(outcomes.size!==1||!outcomes.has("positive"))return;
  const selected=relevant.filter(e=>e.verdict==="positive").sort((a,b)=>a.id.localeCompare(b.id))[0];
  return {evidence:selected.id,proofEvaluator:selected.evaluator,current:current.length>0};
}
// Lazily index only experiments with typed goals. Retain sparse immutable
// recipes rather than reparsing whole programs on each lookup. The cache is
// bounded by serialized size and entry count, and never persisted.
export function createEvolutionRepairLookup({experiments,summary,read,readProgram,evidenceFor,evaluatorIdentity,
  cacheBytes=4*1024*1024,cacheEntries=256}){
  const byGoal=new Map(),recipes=new Map();let position=0,residentBytes=0;
  function synchronize(){
    while(position<experiments.length){
      const key=experiments[position],ex=summary(key);
      if(ex.goals?.length){
        const task=taskKey(ex.goals);
        if(!byGoal.has(task))byGoal.set(task,[]);
        byGoal.get(task).push({key,sourceTask:evolutionTaskKey(ex.baseline,ex.goals)});
      }
      position++;
    }
  }
  function recipeFor(ex){
    const known=recipes.get(ex.id);
    if(known){recipes.delete(ex.id);recipes.set(ex.id,known);return known.value;}
    const batches=new Map();
    const before=readProgram(read(ex.baseline,batches)),after=readProgram(read(ex.candidate,batches));
    const value=compilePatch(before,after,ex.goals);
    // Negative structural matches are cheap to cache as well.
    const size=value?Buffer.byteLength(JSON.stringify(value)):1;
    if(size<=cacheBytes&&cacheEntries>0){
      while(recipes.size&&(residentBytes+size>cacheBytes||recipes.size>=cacheEntries)){
        const key=recipes.keys().next().value;residentBytes-=recipes.get(key).size;recipes.delete(key);
      }
      recipes.set(ex.id,{value,size});residentBytes+=size;
    }
    return value;
  }
  function* lookup({program,goals,maxSites,limit=4}){
    synchronize();
    const task=taskKey(goals),indexed=byGoal.get(task);
    if(!indexed?.length||limit===0)return;
    const evaluator=evaluatorIdentity(),matches=[];
    for(const {key,sourceTask} of indexed){
      const ex=summary(key),lead=proofLead(evidenceFor(key),evaluator);
      if(!lead)continue;
      const exact=summary(ex.baseline)?.semanticHash===program.semanticHash;
      matches.push({ex,lead,exact,sourceTask});
    }
    matches.sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(b.lead.current)-Number(a.lead.current)||
      a.ex.id.localeCompare(b.ex.id));
    const patches=new Set(),local=new Map(program.functions.map(f=>[f.name,f.semanticHash]));
    let yielded=0;
    for(const {ex,lead,exact,sourceTask} of matches){
      if(yielded>=limit)return;
      const recipe=recipeFor(ex);
      if(!applicable(recipe,program,local,maxSites)||patches.has(recipe.patch))continue;
      patches.add(recipe.patch);yielded++;
      yield {goalConjunction:task,sourceTask,experiment:ex.id,candidate:ex.candidate,patch:recipe.patch,
        match:exact?"exact-task":"contextual",...lead,operations:structuredClone(recipe.operations)};
    }
  }
  return Object.freeze({lookup});
}
