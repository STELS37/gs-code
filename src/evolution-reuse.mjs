// Derived reuse of research solutions as typed body replacements. A
// published proof is search evidence here, never authority to change a
// different program: the ordinary edit verifier checks the local candidate.
import {hashObject} from "./snapshot.mjs";
import {nativeNodeIdentity} from "./native-language.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {nativeExpressionTransport} from "./native-expression-graph.mjs";
import {evolutionTaskKey} from "./evolution-analysis.mjs";
import {generalizedGoalIndex,compileGeneralizedRecipe,instantiateGeneralizedRecipe,
  createGeneralizedRoleMatcher} from "./evolution-generalize.mjs";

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
  operations.sort((a,b)=>a.target.function<b.target.function?-1:a.target.function>b.target.function?1:0);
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
// Alternatives are materialized only when a ranked combination needs them.
function lazyAlternatives(iterator,limit){
  const items=[];let done=false;
  return {at(index){
    while(!done&&items.length<=index&&items.length<limit){
      const next=iterator.next();if(next.done)done=true;else items.push(next.value);
    }
    return items[index];
  }};
}
// Breadth-first by the sum of local alternative ranks. Nondecreasing
// dimensions give every tuple a unique parent, with no Cartesian matrix.
function* rankedCombinations(rows){
  if(rows.some(row=>!row.at(0)))return;
  const queue=[{parent:null,dimension:0}];
  for(let i=0;i<queue.length;i++){
    const node=queue[i],indices=rows.map(()=>0);
    for(let p=node;p.parent;p=p.parent)indices[p.dimension]++;
    yield rows.map((row,j)=>row.at(indices[j]));
    for(let j=node.dimension;j<rows.length;j++)if(rows[j].at(indices[j]+1))
      queue.push({parent:node,dimension:j});
  }
}
function composeFragments(fragments){
  const operations=fragments.map(f=>f.operation),sources=new Map();
  for(const f of fragments){
    const {experiment,evidence,proofEvaluator,current,sourceTask}=f.origin;
    if(!sources.has(experiment))sources.set(experiment,{experiment,evidence,proofEvaluator,current,sourceTask,roles:[]});
    sources.get(experiment).roles.push({function:f.operation.target.function,transformation:f.role});
  }
  return {operations,patch:hashObject(operations),
    transformation:hashObject(["gs-code/evolution-composition-v1",fragments.map(f=>f.role).sort()]),
    relativeBodies:fragments.filter(f=>f.relative).length,
    sources:[...sources.values()].sort((a,b)=>a.experiment.localeCompare(b.experiment))};
}
// Lazily index only experiments with typed goals. Retain sparse immutable
// recipes rather than reparsing whole programs on each lookup. The cache is
// bounded by serialized size and entry count, and never persisted.
export function createEvolutionRepairLookup({experiments,summary,read,readProgram,evidenceFor,evaluatorIdentity,
  cacheBytes=4*1024*1024,cacheEntries=256}){
  const byGoal=new Map(),byFamily=new Map(),byRole=new Map(),recipes=new Map();
  let position=0,familyPosition=0,residentBytes=0;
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
  // Build the more general index on demand, only after exact reuse fails.
  // It still indexes the compact goal summaries, not complete programs.
  function synchronizeFamilies(){
    while(familyPosition<experiments.length){
      const key=experiments[familyPosition],ex=summary(key);
      if(ex.goals?.length){
        const {family,roles}=generalizedGoalIndex(ex.goals);
        const entry={key,sourceTask:evolutionTaskKey(ex.baseline,ex.goals)};
        if(!byFamily.has(family))byFamily.set(family,[]);
        byFamily.get(family).push(entry);
        for(const role of new Set(roles.map(r=>r.family))){
          if(!byRole.has(role))byRole.set(role,[]);
          byRole.get(role).push(entry);
        }
      }
      familyPosition++;
    }
  }
  function recipeFor(ex,generalized=false){
    const cacheKey=(generalized?"general:":"exact:")+ex.id;
    const known=recipes.get(cacheKey);
    if(known){recipes.delete(cacheKey);recipes.set(cacheKey,known);return known.value;}
    const batches=new Map();
    const before=readProgram(read(ex.baseline,batches)),after=readProgram(read(ex.candidate,batches));
    const exact=compilePatch(before,after,ex.goals);
    const value=generalized?compileGeneralizedRecipe(before,after,ex.goals,exact):exact;
    // Negative structural matches are cheap to cache as well.
    const size=value?Buffer.byteLength(JSON.stringify(value)):1;
    if(size<=cacheBytes&&cacheEntries>0){
      while(recipes.size&&(residentBytes+size>cacheBytes||recipes.size>=cacheEntries)){
        const key=recipes.keys().next().value;residentBytes-=recipes.get(key).size;recipes.delete(key);
      }
      recipes.set(cacheKey,{value,size});residentBytes+=size;
    }
    return value;
  }
  function* lookup({program,goals,maxSites,limit=4,requiredFunctions}){
    if(limit===0)return;
    synchronize();
    const task=taskKey(goals);let evaluator;
    const patches=new Set(),generalizedRedundant=new Set(),whole=new Map(),
      local=new Map(program.functions.map(f=>[f.name,f.semanticHash]));
    let yielded=0;
    function matches(indexed){
      const found=[];
      for(const {key,sourceTask} of indexed??[]){
        const ex=summary(key),lead=proofLead(evidenceFor(key),evaluator??=evaluatorIdentity());
        if(!lead)continue;
        const exact=summary(ex.baseline)?.semanticHash===program.semanticHash;
        found.push({ex,lead,exact,sourceTask});
      }
      found.sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(b.lead.current)-Number(a.lead.current)||
        a.ex.id.localeCompare(b.ex.id));
      return found;
    }
    for(const {ex,lead,exact,sourceTask} of matches(byGoal.get(task))){
      if(yielded>=limit)return;
      const recipe=recipeFor(ex);
      if(!recipe||recipe.operations.length>maxSites){generalizedRedundant.add(ex.id);continue;}
      if(!applicable(recipe,program,local,maxSites))continue;
      generalizedRedundant.add(ex.id);
      whole.set(ex.id,new Set(recipe.operations.map(op=>op.target.function)));
      if(patches.has(recipe.patch))continue;
      patches.add(recipe.patch);yielded++;
      yield {goalConjunction:task,sourceTask,experiment:ex.id,candidate:ex.candidate,patch:recipe.patch,
        match:exact?"exact-task":"contextual",...lead,operations:structuredClone(recipe.operations)};
    }
    if(yielded>=limit)return;
    synchronizeFamilies();
    const {family,roles}=generalizedGoalIndex(goals);
    for(const {ex,lead,sourceTask} of matches(byFamily.get(family))){
      if(yielded>=limit)return;
      // A source without a body patch, an over-budget patch, or an
      // applicable exact patch cannot improve this generalized search.
      if(generalizedRedundant.has(ex.id))continue;
      const recipe=recipeFor(ex,true);
      const candidate=instantiateGeneralizedRecipe(recipe,program,goals,maxSites);
      if(!candidate)continue;
      whole.set(ex.id,new Set(candidate.operations.map(op=>op.target.function)));
      if(patches.has(candidate.patch))continue;
      patches.add(candidate.patch);yielded++;
      yield {goalConjunction:task,sourceTask,experiment:ex.id,candidate:ex.candidate,
        match:"generalized",...lead,...candidate,operations:structuredClone(candidate.operations)};
    }
    if(yielded>=limit)return;
    // A new conjunction need not have been solved as a whole before.
    // Bind independently learned fragments to its unresolved goal roles.
    // Proven baseline roles are still part of the final verifier task.
    const required=new Set(requiredFunctions??roles.map(r=>r.name));
    const targets=roles.filter(r=>required.has(r.name));
    if(!targets.length||targets.length>maxSites)return;
    // With one already emitted complete source and a unique family for
    // each role, composing those same roles cannot yield another patch.
    // Skip the redundant decoding, not any genuinely new combinations.
    if(targets.length===roles.length&&new Set(roles.map(r=>r.family)).size===roles.length){
      const sources=new Set();
      for(const r of targets)for(const entry of byRole.get(r.family)??[])sources.add(entry.key);
      if(sources.size===1){
        const coverage=whole.get(sources.values().next().value);
        if(coverage?.size===targets.length&&targets.every(r=>coverage.has(r.name)))return;
      }
    }
    const byName=new Map(program.functions.map(f=>[f.name,f])),roleMatches=new Map();
    function* fragments(target){
      const fn=byName.get(target.name);if(!fn)return;
      const match=createGeneralizedRoleMatcher(program,fn,target.goals),seen=new Set();
      let indexed=roleMatches.get(target.family);
      if(!indexed){indexed=matches(byRole.get(target.family));roleMatches.set(target.family,indexed);}
      for(const {ex,lead,sourceTask} of indexed){
        const recipe=recipeFor(ex,true);
        for(const role of recipe?.roles??[]){
          const candidate=match(role);
          if(!candidate)continue;
          const key=hashObject(candidate.operation);
          if(seen.has(key))continue;
          seen.add(key);
          yield {...candidate,origin:{experiment:ex.id,sourceTask,...lead}};
        }
      }
    }
    const rows=targets.map(target=>lazyAlternatives(fragments(target),limit));
    for(const selection of rankedCombinations(rows)){
      const candidate=composeFragments(selection);
      if(patches.has(candidate.patch))continue;
      patches.add(candidate.patch);yielded++;
      yield {goalConjunction:task,match:"composed",...candidate,operations:structuredClone(candidate.operations)};
      if(yielded>=limit)return;
    }
  }
  return Object.freeze({lookup});
}
