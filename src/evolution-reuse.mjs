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
// A patch is made of canonical body replacements, never contracts,
// new declarations or caller-supplied executable code.
export function researchBodyPatch(before,after,current,goals,maxSites){
  if(before.schema!==after.schema||before.schema!==current.schema||
     before.functions.length!==after.functions.length)return;
  const old=new Map(before.functions.map(f=>[f.name,f])),
    next=new Map(after.functions.map(f=>[f.name,f])),
    local=new Map(current.functions.map(f=>[f.name,f]));
  // A related goal is a lookup key, not a proof of semantic applicability.
  for(const name of new Set(goals.map(g=>g.function))){
    const a=old.get(name),b=local.get(name);
    if(!a||!b||a.semanticHash!==b.semanticHash)return;
  }
  const operations=[];
  for(const [name,a] of old){
    const b=next.get(name);
    if(!b)return;
    if(a.semanticHash===b.semanticHash)continue;
    if(interfaceKey(before,a)!==interfaceKey(after,b))return;
    const expectedNode=nativeNodeIdentity(before,a.body);
    if(expectedNode===nativeNodeIdentity(after,b.body))continue;
    if(local.get(name)?.semanticHash!==a.semanticHash)return;
    operations.push({kind:"replace-expression",target:{function:name,section:"body",path:[]},
      expectedNode,expression:current.schema===nativeGraphSchema?nativeExpressionTransport(b.body):b.body});
    if(operations.length>maxSites)return;
  }
  // Different declaration orders produce the same replacement identity.
  operations.sort((a,b)=>a.target.function.localeCompare(b.target.function));
  return operations.length?operations:undefined;
}
function proofLead(evidence,evaluator){
  const current=evidence.filter(e=>e.evaluator===evaluator);
  const relevant=current.length?current:evidence;
  const outcomes=new Set(relevant.filter(e=>e.verdict!=="inconclusive").map(e=>e.verdict));
  if(outcomes.size!==1||!outcomes.has("positive"))return;
  const selected=relevant.filter(e=>e.verdict==="positive").sort((a,b)=>a.id.localeCompare(b.id))[0];
  return {evidence:selected.id,proofEvaluator:selected.evaluator,current:current.length>0};
}
// Lazily index only experiments with typed goals. The index is derived
// from the immutable journal summaries; there is no new persistent cache.
export function createEvolutionRepairLookup({experiments,summary,read,readProgram,evidenceFor,evaluatorIdentity}){
  const byGoal=new Map();let position=0;
  function synchronize(){
    while(position<experiments.length){
      const key=experiments[position],ex=summary(key);
      if(ex.goals?.length){
        const task=taskKey(ex.goals);
        if(!byGoal.has(task))byGoal.set(task,[]);
        byGoal.get(task).push(key);
      }
      position++;
    }
  }
  function* lookup({program,goals,maxSites,limit=4}){
    synchronize();
    const task=taskKey(goals),evaluator=evaluatorIdentity(),matches=[];
    for(const key of byGoal.get(task)??[]){
      const ex=summary(key),lead=proofLead(evidenceFor(key),evaluator);
      if(!lead)continue;
      const exact=summary(ex.baseline)?.semanticHash===program.semanticHash;
      matches.push({ex,lead,exact});
    }
    matches.sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(b.lead.current)-Number(a.lead.current)||
      a.ex.id.localeCompare(b.ex.id));
    const patches=new Set();
    // Read one alternative at a time. Stop as soon as the caller has
    // obtained its bounded candidate set or a locally verified solution.
    let yielded=0;
    for(const {ex,lead,exact} of matches){
      if(yielded>=limit)return;
      const before=readProgram(read(ex.baseline)),after=readProgram(read(ex.candidate));
      const operations=researchBodyPatch(before,after,program,goals,maxSites);
      if(!operations)continue;
      const patch=hashObject(operations);
      if(patches.has(patch))continue;
      patches.add(patch);yielded++;
      yield {goalConjunction:task,sourceTask:evolutionTaskKey(ex.baseline,ex.goals),
        experiment:ex.id,candidate:ex.candidate,patch,match:exact?"exact-task":"contextual",
        ...lead,operations};
    }
  }
  return Object.freeze({lookup});
}
