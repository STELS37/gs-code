// Derived reuse of research solutions as typed body replacements. A
// published proof is search evidence here, never authority to change a
// different program: the ordinary edit verifier checks the local candidate.
import {hashObject} from "./snapshot.mjs";
import {nativeNodeIdentity,nativeDependencies} from "./native-language.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {nativeExpressionTransport} from "./native-expression-graph.mjs";
import {evolutionTaskKey} from "./evolution-analysis.mjs";
import {generalizedGoalIndex,compileGeneralizedRecipe,instantiateGeneralizedRecipe,
  createGeneralizedRoleMatcher,compileChainedRecipe,instantiateChainedRecipe} from "./evolution-generalize.mjs";
import {transitionFamilies,relativeGoalTransitions,transitionSignature,transitionDepth,
  factorTransitions,isRingTransition,affineTransition,factorAffineTransitions} from "./evolution-chain.mjs";
import {shareEncodedNativeExpressionGraph,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
import {compileParametricTransitions,instantiateParametricTransition,verifyParametricTransition,learnedTransitionBody} from "./evolution-parametric.mjs";
import {algorithmSchema,algorithmGoalTransitions,validAlgorithmRecipe,instantiateAlgorithmRecipe,restorationSchema,restorationTarget,restorationRequestKey,prepareRestorationRecipe,restorationApplicable,instantiateRestorationRecipe,restorationClauseKeys,restorationSemanticIndex,restorationSemanticKey,restorationSemanticTaskKey,restorationSemanticClauses,composeRestorationRecipes,restorationCoordinateIndex,projectRestorationRecipe,transportRestorationRecipes} from "./evolution-algorithm.mjs";
import {componentRecipeSchema,validComponentRecipe,instantiateComponentRecipe} from "./evolution-component.mjs";
import {composePortableRecipes,portablePatternRoot,materializePortableComponents} from "./evolution-composition.mjs";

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
export function proofLead(evidence,evaluator){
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
    // Resolve a rank only when its tuple is consumed. A successful
    // second candidate should not have to derive alternatives for all
    // of its untouched siblings. An exhausted dimension prunes its
    // descendants; the order of valid tuples is unchanged.
    const selection=[];
    for(let j=0;j<rows.length;j++){
      const value=rows[j].at(indices[j]);if(!value)break;
      selection.push(value);
    }
    if(selection.length!==rows.length)continue;
    yield selection;
    for(let j=node.dimension;j<rows.length;j++)queue.push({parent:node,dimension:j});
  }
}
function composeFragments(fragments,program,readRecipe,reservedCallers){
  const operations=materializePortableComponents(program,fragments,readRecipe,reservedCallers);
  if(!operations)return;
  const sources=new Map(),learnedSources=new Map(),chains=[],parametric=[],algorithms=[],restorationCompositions=[],restorationTransports=[];
  for(const f of fragments){
    const name=f.operation.target.function;
    const steps=f.chain??(f.origins?.map(origin=>({role:f.role,origin}))??[{role:f.role,origin:f.origin}]);
    if(f.restorationComposition)restorationCompositions.push({function:name,...f.restorationComposition});
    if(f.restorationTransport)restorationTransports.push({function:name,...f.restorationTransport});
    if(f.chain)chains.push({function:name,transformation:f.role,length:steps.length,method:f.method,
      ...(f.composition?{composition:f.composition}:{})});
    if(f.parametric)parametric.push({function:name,...f.parametric});
    if(f.algorithm)algorithms.push({function:name,...f.algorithm});
    for(const [step,entry] of steps.entries()){
      const {experiment,evidence,proofEvaluator,current,sourceTask,learned}=entry.origin;
      if(learned){
        if(!learnedSources.has(learned))learnedSources.set(learned,{record:learned,roles:[]});
        learnedSources.get(learned).roles.push({function:name,transformation:entry.role,
          ...(f.chain?{step,relation:entry.relation,...(entry.vertex?{vertex:entry.vertex,replacement:entry.replacement}:{})}:f.restorationComposition?{step}:{})});
        continue;
      }
      if(!sources.has(experiment))sources.set(experiment,{experiment,evidence,proofEvaluator,current,sourceTask,roles:[]});
      sources.get(experiment).roles.push({function:name,transformation:entry.role,
        ...(f.chain?{step,relation:entry.relation}:{}),...(f.parametric?{parametric:f.parametric}:{})});
    }
  }
  return {operations,patch:hashObject(operations),
    transformation:hashObject(["gs-code/evolution-composition-v1",fragments.map(f=>f.role).sort()]),
    relativeBodies:fragments.filter(f=>f.relative).length,
    ...(chains.length?{chains}:{}),...(parametric.length?{parametric}:{}),...(algorithms.length?{algorithms}:{}),
    ...(restorationCompositions.length?{restorationCompositions}:{}),...(restorationTransports.length?{restorationTransports}:{}),
    sources:[...sources.values()].sort((a,b)=>a.experiment.localeCompare(b.experiment)),
    ...(learnedSources.size?{learnedSources:[...learnedSources.values()].sort((a,b)=>a.record.localeCompare(b.record))}:{})};
}
// Lazily index only experiments with typed goals. Retain sparse immutable
// recipes rather than reparsing whole programs on each lookup. The cache is
// bounded by serialized size and entry count, and never persisted.
export function createEvolutionRepairLookup({experiments,summary,read,readProgram,evidenceFor,evaluatorIdentity,
  learned=[],learnedActive=()=>true,catalogRevision,cacheBytes=4*1024*1024,cacheEntries=256}){
  const byGoal=new Map(),byFamily=new Map(),byRole=new Map(),byTransition=new Map(),recipes=new Map();
  const byLearned=new Map(),byPortableRoot=new Map(),byComponentRoot=new Map(),byRestorationClause=new Map(),byRestorationCoordinate=new Map(),byRestorationSemantic=new Map();let learnedPosition=0;
  let position=0,familyPosition=0,transitionPosition=0,residentBytes=0;
  function synchronizeLearned(){
    while(learnedPosition<learned.length){
      const id=learned[learnedPosition++],s=summary(id),key=s.signature+":"+s.root;
      if(!byLearned.has(key))byLearned.set(key,[]);
      byLearned.get(key).push(id);
      // Relation projections are not equality rewrites in an algorithm chain.
      if(s.restoration){
        const semantic=s.semantic??restorationSemanticIndex(read(id).body);
        const semanticKey=s.signature+":"+semantic.key;
        if(!byRestorationSemantic.has(semanticKey))byRestorationSemantic.set(semanticKey,[]);
        byRestorationSemantic.get(semanticKey).push(id);
        const coordinate=s.coordinate;
        if(coordinate){
          if(!byRestorationCoordinate.has(coordinate))byRestorationCoordinate.set(coordinate,[]);
          byRestorationCoordinate.get(coordinate).push(id);
        }
        for(const clause of semantic.clauses){
          const key=s.signature+":"+clause;
          if(!byRestorationClause.has(key))byRestorationClause.set(key,[]);
          byRestorationClause.get(key).push(id);
        }
        continue;
      }
      const root=s.patternRoot??(s.algorithm||s.component?portablePatternRoot(read(id).body):s.root);
      if(root){
        const index=s.component?byComponentRoot:byPortableRoot,shape=s.component?root:s.signature+":"+root;
        if(!index.has(shape))index.set(shape,[]);
        index.get(shape).push(id);
      }
    }
  }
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
  // Only build this index when a receiving task has a multi-step relation.
  // Like the other indexes, it contains summaries, not copied programs.
  function synchronizeTransitions(){
    while(transitionPosition<experiments.length){
      const key=experiments[transitionPosition],ex=summary(key);
      if(ex.goals?.length){
        const roots=transitionFamilies(ex.goals);
        if(roots.length){
          const entry={key,sourceTask:evolutionTaskKey(ex.baseline,ex.goals)};
          for(const root of roots){
            if(!byTransition.has(root))byTransition.set(root,[]);
            byTransition.get(root).push(entry);
          }
        }
      }
      transitionPosition++;
    }
  }
  function cachedRecipe(cacheKey,build){
    const known=recipes.get(cacheKey);
    if(known){recipes.delete(cacheKey);recipes.set(cacheKey,known);return known.value;}
    return retainRecipe(cacheKey,build());
  }
  function retainRecipe(cacheKey,value){
    const prior=recipes.get(cacheKey);
    if(prior){residentBytes-=prior.size;recipes.delete(cacheKey);}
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
  function certifyTransition(recipe){
    // Include derived binding metadata in the cache identity as well as
    // the mathematical graphs. A malformed record cannot borrow a check.
    // A complete portable record already carries its derived root. Check
    // its untrusted graph through the typed decoder, never share it first.
    if(recipe.root!==undefined)return cachedRecipe("universal:"+hashObject({
      schema:recipe.schema,identity:recipe.identity,signature:recipe.signature,pattern:recipe.pattern,
      template:recipe.template,parameters:recipe.parameters,root:recipe.root}),()=>verifyParametricTransition(recipe));
    const canonical=learnedTransitionBody(recipe);
    return cachedRecipe("universal:"+hashObject(canonical),()=>verifyParametricTransition(canonical));
  }
  function localRecipe(id){
    return cachedRecipe("learned:"+id,()=>{
      const recipe=read(id).body;
      // Algorithm records were independently established on admission
      // to the verified journal. Decode their immutable typed graph for
      // matching; the receiving program is still proved before repair.
      if(recipe.schema===restorationSchema)return prepareRestorationRecipe(recipe);
      return (recipe.schema===algorithmSchema?validAlgorithmRecipe(recipe):recipe.schema===componentRecipeSchema?
        validComponentRecipe(recipe):certifyTransition(recipe))?recipe:undefined;
    });
  }
  function* restorationRecipes(target,{includeInactive=false}={}){
    synchronizeLearned();
    const seen=new Set();
    // Exact identity remains the cheapest route. Only a miss needs the
    // semantic relation key. All learned IDs and review states are intact.
    function* matches(ids){
      for(const id of ids??[]){
        if(seen.has(id))continue;seen.add(id);
        if(!includeInactive&&!learnedActive(id))continue;
        const recipe=localRecipe(id);
        if(recipe?.schema===restorationSchema&&restorationApplicable(recipe,target))yield {id,recipe};
      }
    }
    yield* matches(byLearned.get(target.signature+":"+target.root));
    yield* matches(byRestorationSemantic.get(target.signature+":"+restorationSemanticKey(target)));
  }
  function* restorationCompositions(target,{step=()=>true,maxIterations=12}={}){
    if(maxIterations<2)return;
    const clauses=restorationSemanticClauses(target);
    if(clauses.length<2)return;
    synchronizeLearned();
    const key="restoration-compose:"+restorationSemanticTaskKey(target);
    // Derived leads are disposable candidates, never proofs. Retain them
    // in the existing recipe LRU and consult the current review state
    // of every source on every demand, including warm cache hits.
    let retained=cachedRecipe(key,()=>[]).filter(lead=>lead.sources.every(id=>learnedActive(id)));
    const seen=new Set();
    for(const lead of retained){
      if(lead.sources.length>maxIterations)continue;
      seen.add(lead.recipe.identity);
      yield lead;
    }
    function* available(){
      const seen=new Set();
      for(const clause of clauses){
        for(const id of byRestorationClause.get(target.signature+":"+clause)??[]){
          if(!step())return;
          if(seen.has(id)||!learnedActive(id))continue;
          seen.add(id);
          const recipe=localRecipe(id);
          if(recipe?.schema===restorationSchema)yield {id,recipe};
        }
      }
    }
    for(const lead of composeRestorationRecipes(target,available(),{step,maxIterations})){
      if(seen.has(lead.recipe.identity))continue;
      const recipe=prepareRestorationRecipe(lead.recipe);
      if(!recipe)continue;
      const candidate=Object.freeze({...lead,recipe,sources:Object.freeze([...lead.sources])});
      retained=retainRecipe(key,[...retained.filter(x=>x.recipe.identity!==recipe.identity).slice(-3),candidate]);
      seen.add(recipe.identity);
      yield candidate;
    }
  }
  function* transportedRestorations(target,{step=()=>true,includeInactive=false,maxIterations=12}={}){
    synchronizeLearned();
    const key="restoration-transport:"+restorationSemanticTaskKey(target);
    const applicable=lead=>(!lead.generated?.length||lead.learnedPosition===learnedPosition)&&
      lead.compositions.every(c=>c.sources.length<=maxIterations&&c.sources.every(id=>learnedActive(id)))&&
      lead.directSources.every(id=>includeInactive||learnedActive(id));
    let retained=cachedRecipe(key,()=>[]),seen=new Set();
    for(const lead of retained){
      if(!applicable(lead))continue;
      seen.add(lead.recipe.identity);yield lead;
    }
    function* lookup(view,activeOnly=false){
      for(const id of byRestorationCoordinate.get(view.signature+":"+restorationSemanticKey(view))??[]){
        if(!step())return;
        if((activeOnly||!includeInactive)&&!learnedActive(id))continue;
        const projected=cachedRecipe("restoration-coordinate:"+id,()=>{
          const recipe=localRecipe(id);
          return recipe&&projectRestorationRecipe(recipe);
        });
        if(projected&&restorationApplicable(projected,view))yield {id,recipe:projected};
      }
    }
    for(const lead of transportRestorationRecipes(target,lookup,{step,maxIterations,complete:true})){
      if(seen.has(lead.recipe.identity))continue;
      const recipe=prepareRestorationRecipe(lead.recipe);
      if(!recipe)continue;
      const candidate={...lead,recipe,learnedPosition};
      // This is a disposable typed wiring plan. Its mathematical sources
      // remain subject to review and the receiving proof on every use.
      retained=retainRecipe(key,[...retained.filter(x=>x.recipe.identity!==recipe.identity).slice(-3),candidate]);
      seen.add(recipe.identity);yield candidate;
    }
  }
  function recipeFor(ex,generalized=false){
    const kind=generalized==="parametric"?"parametric":generalized?"general":"exact";
    return cachedRecipe(kind+":"+ex.id,()=>{
      if(kind==="parametric")return compileParametricTransitions(recipeFor(ex,true),certifyTransition);
      const batches=new Map();
      const before=readProgram(read(ex.baseline,batches)),after=readProgram(read(ex.candidate,batches));
      const exact=compilePatch(before,after,ex.goals);
      return generalized?compileGeneralizedRecipe(before,after,ex.goals,exact):exact;
    });
  }
  function* lookup({program,goals,maxSites,limit=4,requiredFunctions,completeComponents,
    maxTopologySteps=limit*128,maxIterations=12}){
    if(limit===0||(!experiments.length&&!learned.length))return;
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
    const {family,roles}=generalizedGoalIndex(goals,{families:experiments.length>0});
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
    if(!targets.length)return;
    const byName=new Map(program.functions.map(f=>[f.name,f]));
    // A single repaired dependency can satisfy many failing consumers.
    // Index restoration templates by the typed relation before requiring
    // one learned fragment per goal. Reachability is only a search lead.
    const restorations=new Map(),restorationAlternatives=new Map();
    if(learned.length)synchronizeLearned();
    const transitionKnowledge=experiments.length>0||byPortableRoot.size>0||byComponentRoot.size>0;
    let restorationWork=0,chainWork=0,restorationTruncated=false;
    const catalog=catalogRevision?.(),restorationEconomy={recognized:0,requestHits:0,negativeHits:0};
    const restorationStep=(n=1)=>{
      if(!Number.isSafeInteger(n)||n<0||n>maxTopologySteps-restorationWork-chainWork){
        restorationTruncated=true;restorationWork=maxTopologySteps-chainWork;return false;
      }
      restorationWork+=n;return true;
    };
    function* restorationLeads(relation){
      // Identical recognized interfaces share the same lazy stream.
      // The exact path must not pay for a semantic quotient before it
      // even looks at the direct index. Semantic alternatives retain
      // their own canonical memo keys in the existing recipe cache.
      const key=hashObject([relation.signature,relation.root,relation.requires.map(nativeExpressionObjectHash)]);
      if(!restorationAlternatives.has(key)){
        const derive=function*(){
          // A completed unsuccessful lookup is a disposable search fact,
          // not a mathematical impossibility. The journal revision binds
          // both learned additions and review/forget operations. Never
          // remember a search cut short by the shared topology budget.
          const missKey=catalog===undefined?undefined:"restoration-miss:"+hashObject([key,catalog,maxIterations]);
          if(missKey&&recipes.has(missKey)&&catalogRevision()===catalog){
            cachedRecipe(missKey,()=>true);restorationEconomy.negativeHits++;return;
          }
          let found=false;
          for(const leads of [restorationRecipes(relation),
            restorationCompositions(relation,{step:restorationStep,maxIterations}),
            transportedRestorations(relation,{step:restorationStep,maxIterations})])
            for(const lead of leads){found=true;yield lead;}
          if(!found&&!restorationTruncated&&missKey&&catalogRevision()===catalog)retainRecipe(missKey,true);
        };
        restorationAlternatives.set(key,lazyAlternatives(derive(),limit));
      }
      const alternatives=restorationAlternatives.get(key);
      for(let i=0;i<limit;i++){
        const lead=alternatives.at(i);if(!lead)return;
        yield lead;
      }
    }
    function restorationFor(target){
      if(!restorations.has(target.name)){
        const fn=byName.get(target.name);
        // Restoration recognition depends on the typed interface and
        // the actual goal expressions, never on the receiving body or
        // declaration name. Cache negative as well as positive matches.
        // Include original parameter spelling and exact goal encoding:
        // a coarse role family cannot authorize a positional binding.
        const key=fn&&"restoration-target:"+restorationRequestKey(fn,target.goals);
        if(key){
          if(recipes.has(key))restorationEconomy.requestHits++;
          else restorationEconomy.recognized++;
        }
        restorations.set(target.name,key&&cachedRecipe(key,()=>restorationTarget(fn,target.goals)));
      }
      return restorations.get(target.name);
    }
    if(learned.length){
      // A common failed dependency must be reachable from every failed
      // goal, including the first. Visit only that ancestor cone before
      // decoding any relation; most consumer goals need no lookup at all.
      const dependencies=new Map(),ancestors=new Set(),pending=[targets[0].name];
      const children=name=>{
        if(!dependencies.has(name))dependencies.set(name,nativeDependencies(byName.get(name)));
        return dependencies.get(name);
      };
      while(pending.length){
        const name=pending.pop();
        if(ancestors.has(name))continue;
        ancestors.add(name);pending.push(...children(name));
      }
      const possible=targets.filter(t=>ancestors.has(t.name));
      if(possible.length){
        const consumers=new Map();
        for(const fn of program.functions)for(const dep of children(fn.name)){
          if(!consumers.has(dep))consumers.set(dep,[]);
          consumers.get(dep).push(fn.name);
        }
        function covers(name){
          const queue=[name],seen=new Set(queue);
          for(let i=0;i<queue.length;i++)for(const next of consumers.get(queue[i])??[]){
            if(!seen.has(next)){seen.add(next);queue.push(next);}
          }
          return targets.every(t=>seen.has(t.name));
        }
        for(const target of possible){
          const name=target.name;
          if(!covers(name))continue;
          const relation=restorationFor(target);
          if(!relation)continue;
          for(const {id,recipe,sources,clauses,compaction,transport} of restorationLeads(relation)){
            const operation=instantiateRestorationRecipe(recipe,program,byName.get(name),relation,{compact:Boolean(transport)});
            if(!operation)continue;
            const operations=[operation],patch=hashObject(operations);
            if(patches.has(patch))continue;
            patches.add(patch);yielded++;
            yield {goalConjunction:task,match:transport?"restoration-transport":sources?"restoration-composition":"restoration",
              learnedSources:(sources??[id]).map(record=>({record})),patch,operations:structuredClone(operations),
              restorationEconomy:{...restorationEconomy,searchWork:restorationWork},
              ...(transport?{restorationTransport:{...transport,searchWork:restorationWork}}:sources?{restorationComposition:{identity:recipe.identity,clauses,steps:sources.length,searchWork:restorationWork,...(compaction?{compaction}:{})}}:{})};
            if(yielded>=limit)return;
          }
        }
      }
    }
    if(targets.length>maxSites&&!completeComponents)return;
    const roleMatches=new Map(),chainGoals=new Map(),affineGoals=new Map(),
      parametricGoals=new Map(),algorithmGoals=new Map(),transitionPrepared=new Set();
    function prepareTransitions(target){
      if(!transitionKnowledge||transitionPrepared.has(target.name))return;
      transitionPrepared.add(target.name);
      const fn=byName.get(target.name);if(!fn)return;
      const relations=relativeGoalTransitions(target.goals,fn);
      if(learned.length){
        const algorithms=algorithmGoalTransitions(target.goals,fn);
        if(algorithms.length)algorithmGoals.set(target.name,algorithms);
      }
      const ring=relations.filter(t=>isRingTransition(shareEncodedNativeExpressionGraph(t.graph)[0]));
      if(ring.length)parametricGoals.set(target.name,ring);
      if(maxIterations<2||maxTopologySteps<=0)return;
      const roots=relations.map(t=>shareEncodedNativeExpressionGraph(t.graph)[0]);
      const structural=roots.filter(root=>transitionDepth(root)>=2),arithmetic=roots.filter(isRingTransition);
      if(structural.length)chainGoals.set(target.name,structural);
      if(arithmetic.length)affineGoals.set(target.name,arithmetic);
    }
    const step=(n=1)=>{
      if(!Number.isSafeInteger(n)||n<0||n>maxTopologySteps-restorationWork-chainWork){chainWork=maxTopologySteps-restorationWork;return false;}
      chainWork+=n;return true;
    };
    const transitionMatches=new Map(),transitionRules=new Map(),affineRules=new Map(),chainRecipes=new Map(),affineTargets=new Map();
    let derivedRecipes=0;
    const portableCompositions=new Map();
    function* portableRecipes(root,fn,signature){
      const key=signature+":"+nativeExpressionObjectHash(root);
      if(!portableCompositions.has(key)){
        synchronizeLearned();
        const available=root=>{
          const result=[];
          for(const id of [...(byPortableRoot.get(signature+":"+root)??[]),...(byComponentRoot.get(root)??[])]){
            if(!step())break;
            if(!learnedActive(id))continue;
            const recipe=localRecipe(id);
            if(recipe)result.push({id,recipe});
          }
          return result;
        };
        function* derive(){
          for(const recipe of composePortableRecipes(root,fn,available,{step,maxIterations})){
            derivedRecipes++;yield recipe;
          }
        }
        portableCompositions.set(key,lazyAlternatives(derive(),limit));
      }
      const alternatives=portableCompositions.get(key);
      for(let i=0;i<limit;i++){
        const recipe=alternatives.at(i);if(!recipe)return;
        // A suspended candidate may have been reviewed between requests.
        if(recipe.chain.every(s=>learnedActive(s.origin.learned)))yield recipe;
      }
    }
    function* learnedTransitions(root,signature){
      if(chainWork+restorationWork>=maxTopologySteps)return;
      synchronizeTransitions();
      let indexed=transitionMatches.get(root);
      if(!indexed){indexed=matches(byTransition.get(root));transitionMatches.set(root,indexed);}
      const seen=new Set();
      for(const {ex,lead,sourceTask} of indexed){
        if(!step())return;
        const recipe=recipeFor(ex,true);
        for(const role of recipe?.roles??[]){
          if(!role.relative||role.signature!==signature)continue;
          for(const relation of role.transitions??[]){
            if(!step())return;
            if(root!=="integer-ring"&&relation.root!==root)continue;
            const key=role.role+":"+relation.identity;
            if(seen.has(key))continue;
            const pattern=shareEncodedNativeExpressionGraph(relation.graph)[0];
            if(root==="integer-ring"&&!isRingTransition(pattern))continue;
            seen.add(key);
            yield {role,relation:relation.identity,pattern,origin:{experiment:ex.id,sourceTask,...lead}};
          }
        }
      }
    }
    function rulesFor(root,signature){
      const key=root+":"+signature;
      if(!transitionRules.has(key))transitionRules.set(key,[...learnedTransitions(root,signature)]);
      return transitionRules.get(key);
    }
    function universalAffineRules(fn,signature){
      if(affineRules.has(signature))return affineRules.get(signature);
      const rules=[];
      for(const rule of rulesFor("integer-ring",signature)){
        const relation=affineTransition(rule.pattern,fn,step);
        if(!relation)continue;
        const [body]=shareEncodedNativeExpressionGraph(rule.role.template);
        const implementation=affineTransition(body,fn,step);
        if(implementation?.key===relation.key)rules.push({...rule,affine:relation});
      }
      affineRules.set(signature,rules);return rules;
    }
    // Identical positional tasks share their derived abstract recipe even
    // when the receiving functions have unrelated bodies. Preserve lazy
    // alternatives, so a successful first combination does no extra search.
    function* recipesForChain(root,fn,signature,method){
      const structuralKey=signature+":"+nativeExpressionObjectHash(root);
      let goal,key=method+":"+structuralKey;
      if(method==="integer-affine"){
        if(!affineTargets.has(structuralKey))affineTargets.set(structuralKey,affineTransition(root,fn,step));
        goal=affineTargets.get(structuralKey);
        if(!goal)return;
        key=method+":"+signature+":"+goal.key;
      }
      if(!chainRecipes.has(key)){
        function* derive(){
          let chains;
          if(method==="structural")chains=factorTransitions(root,k=>rulesFor(k,signature),{step,maxIterations});
          else chains=factorAffineTransitions(goal,universalAffineRules(fn,signature),{step,maxIterations});
          const seen=new Set();
          for(const chain of chains){
            const recipe=compileChainedRecipe(chain,fn,method);
            if(!recipe||seen.has(recipe.role))continue;
            seen.add(recipe.role);derivedRecipes++;yield recipe;
          }
        }
        chainRecipes.set(key,lazyAlternatives(derive(),limit));
      }
      const alternatives=chainRecipes.get(key);
      for(let i=0;i<limit;i++){
        const recipe=alternatives.at(i);if(!recipe)return;
        yield recipe;
      }
    }
    // With one already emitted complete source and a unique family for
    // each role, composing those same roles cannot yield another patch.
    // Skip the redundant decoding, not any genuinely new combinations.
    if(!learned.length&&experiments.length)for(const target of targets)prepareTransitions(target);
    if(!learned.length&&!chainGoals.size&&targets.length===roles.length&&new Set(roles.map(r=>r.family)).size===roles.length){
      const sources=new Set();
      for(const r of targets)for(const entry of byRole.get(r.family)??[])sources.add(entry.key);
      if(sources.size===1){
        const coverage=whole.get(sources.values().next().value);
        if(coverage?.size===targets.length&&targets.every(r=>coverage.has(r.name)))return;
      }
    }
    function* fragments(target){
      const fn=byName.get(target.name);if(!fn)return;
      const seen=new Set();let direct=false,match;
      let indexed=roleMatches.get(target.family);
      if(!indexed){indexed=matches(byRole.get(target.family));roleMatches.set(target.family,indexed);}
      for(const {ex,lead,sourceTask} of indexed){
        const recipe=recipeFor(ex,true);
        for(const role of recipe?.roles??[]){
          const candidate=(match??=createGeneralizedRoleMatcher(program,fn,target.goals))(role);
          if(!candidate)continue;
          const key=hashObject(candidate.operation);
          if(seen.has(key))continue;
          seen.add(key);direct=true;
          yield {...candidate,origin:{experiment:ex.id,sourceTask,...lead}};
        }
      }
      const signature=transitionSignature(fn);
      // A completed local task may already have established a universal
      // identity. Fetch its compact recipe directly, without reading an
      // experiment's program pair or running transformation search.
      if(learned.length){
        synchronizeLearned();
        const restoration=restorationFor(target);
        if(restoration)for(const {id,recipe,sources,clauses,compaction,transport} of restorationLeads(restoration)){
          const operation=instantiateRestorationRecipe(recipe,program,fn,restoration,{compact:Boolean(transport)});
          if(!operation)continue;
          const key=hashObject(operation);
          if(seen.has(key))continue;
          seen.add(key);direct=true;
          yield {operation,role:recipe.identity,relative:true,
            ...(sources?{...(transport?{restorationTransport:transport}:{restorationComposition:{identity:recipe.identity,clauses,steps:sources.length,...(compaction?{compaction}:{})}}),origins:sources.map(learned=>({learned}))}:{origin:{learned:id}})};
        }
        prepareTransitions(target);
        for(const relation of algorithmGoals.get(target.name)??[]){
          for(const id of byLearned.get(signature+":"+relation.root)??[]){
            if(!learnedActive(id))continue;
            const recipe=localRecipe(id);
            if(!recipe||![algorithmSchema,componentRecipeSchema].includes(recipe.schema))continue;
            const candidate=recipe.schema===componentRecipeSchema?instantiateComponentRecipe(recipe,program,fn,relation):
              instantiateAlgorithmRecipe(recipe,program,fn,relation);
            if(!candidate)continue;
            const key=hashObject(candidate.operation);
            if(seen.has(key))continue;
            seen.add(key);direct=true;
            yield {...candidate,origin:{learned:id}};
          }
        }
        for(const relation of parametricGoals.get(target.name)??[]){
          for(const id of byLearned.get(signature+":"+relation.root)??[]){
            if(!learnedActive(id))continue;
            const recipe=localRecipe(id);
            if(!recipe)continue;
            const candidate=instantiateParametricTransition(recipe,program,fn,relation);
            if(!candidate)continue;
            const key=hashObject(candidate.operation);
            if(seen.has(key))continue;
            seen.add(key);direct=true;
            yield {...candidate,origin:{learned:id}};
          }
        }
      }
      prepareTransitions(target);
      // No equality-transform source can match a restoration-only
      // catalog. In a mixed catalog, derive transition demand only after
      // the exact relational path has actually been consumed.
      if(!transitionKnowledge)return;
      // Compose portable mathematical and algorithmic rules within the
      // same goal, without loading source experiments. The exact direct
      // match remains the cheapest first candidate.
      if(learned.length&&maxIterations>=2&&chainWork+restorationWork<maxTopologySteps){
        const roots=new Map();
        for(const relation of algorithmGoals.get(target.name)??[]){
          const [root]=shareEncodedNativeExpressionGraph(relation.pattern);
          roots.set(nativeExpressionObjectHash(root),root);
        }
        for(const relation of parametricGoals.get(target.name)??[]){
          const [root]=shareEncodedNativeExpressionGraph(relation.graph);
          roots.set(nativeExpressionObjectHash(root),root);
        }
        for(const root of roots.values()){
          for(const recipe of portableRecipes(root,fn,signature)){
            const candidate=instantiateChainedRecipe(recipe,program,fn);
            if(!candidate)continue;
            const key=hashObject(candidate.operation);
            if(seen.has(key))continue;
            seen.add(key);yield recipe.components?{...candidate,componentRecipe:recipe}:candidate;
          }
        }
      }
      for(const root of chainGoals.get(target.name)??[]){
        for(const recipe of recipesForChain(root,fn,signature,"structural")){
          const candidate=instantiateChainedRecipe(recipe,program,fn);
          if(!candidate)continue;
          const key=hashObject(candidate.operation);
          if(seen.has(key))continue;
          seen.add(key);yield candidate;
        }
      }
      // For a flat affine target without a direct fragment, or after
      // structural factorization, search its algebraic equivalence class.
      // A source-dependent relation is not a universal affine rule:
      // normalize the actual implementation independently as well.
      if(direct&&!chainGoals.has(target.name))return;
      for(const root of affineGoals.get(target.name)??[]){
        for(const recipe of recipesForChain(root,fn,signature,"integer-affine")){
          const candidate=instantiateChainedRecipe(recipe,program,fn);
          if(!candidate)continue;
          const key=hashObject(candidate.operation);
          if(seen.has(key))continue;
          seen.add(key);yield candidate;
        }
      }
      // A new literal or coefficient expression can instantiate a
      // previously established universal return transformation. Reuse the
      // existing transition index and bounded derived-recipe cache; this
      // is direct pattern matching rather than another chain search.
      for(const relation of parametricGoals.get(target.name)??[]){
        synchronizeTransitions();
        let indexed=transitionMatches.get(relation.root);
        if(!indexed){indexed=matches(byTransition.get(relation.root));transitionMatches.set(relation.root,indexed);}
        const identities=new Set();
        for(const {ex,lead,sourceTask} of indexed){
          for(const recipe of recipeFor(ex,"parametric")){
            if(recipe.signature!==signature||recipe.root!==relation.root||identities.has(recipe.identity))continue;
            identities.add(recipe.identity);
            const candidate=instantiateParametricTransition(recipe,program,fn,relation);
            if(!candidate)continue;
            const key=hashObject(candidate.operation);
            if(seen.has(key))continue;
            seen.add(key);yield {...candidate,origin:{experiment:ex.id,sourceTask,...lead}};
          }
        }
      }
    }
    const rows=targets.map(target=>lazyAlternatives(fragments(target),limit));
    // A missing row is not a reason to discard every learned component.
    // The local constructive frontier completes only missing roles.
    const available=completeComponents?rows.filter(row=>row.at(0)):rows;
    const partial=available.length!==rows.length;
    if(!available.length||available.length>maxSites)return;
    for(const selection of rankedCombinations(available)){
      // A target count is not a site count: one changed dependency may
      // cover several missing observations. Bound attempted mixed
      // combinations by the existing topology budget instead.
      if(partial&&!step())return;
      let candidate=composeFragments(selection,program,id=>learnedActive(id)?localRecipe(id):undefined,
        partial?targets.map(target=>target.name):undefined);
      if(!candidate)continue;
      if(partial){
        const completion=completeComponents(candidate.operations,maxSites);
        if(!completion)continue;
        const {operations,generatedFunctions,reusedFunctions}=completion;
        candidate={...candidate,operations,patch:hashObject(operations),
          completion:{generatedFunctions,reusedFunctions,missingRoles:rows.length-available.length}};
      }
      while(!patches.has(candidate.patch)){
        patches.add(candidate.patch);yielded++;
        const feedback=yield {goalConjunction:task,match:partial?"hybrid-composition":candidate.restorationTransports?"restoration-transport":candidate.restorationCompositions?"restoration-composition":candidate.chains?"chained":candidate.algorithms?"algorithm":candidate.parametric?"parametric":"composed",...candidate,
          ...(candidate.chains?{chainSearchSteps:chainWork,chainRecipesDerived:derivedRecipes}:{}),
          ...(restorationEconomy.recognized||restorationEconomy.requestHits?{restorationEconomy:{...restorationEconomy,searchWork:restorationWork}}:{}),
          ...(candidate.restorationCompositions||candidate.restorationTransports?{restorationSearchWork:restorationWork}:{}),operations:structuredClone(candidate.operations)};
        if(yielded>=limit)return;
        if(!partial||!feedback?.unmet?.length||!step())break;
        // Reachable callers are initially left intact. If the actual
        // screen or goal proof rejects one, construct just that missing
        // projection and retain the previous candidate's components.
        const completion=completeComponents(candidate.operations,maxSites,feedback.unmet);
        if(!completion?.generatedFunctions.length)break;
        const {operations,generatedFunctions}=completion;
        candidate={...candidate,operations,patch:hashObject(operations),completion:{
          ...candidate.completion,generatedFunctions:[...candidate.completion.generatedFunctions,...generatedFunctions]}};
      }
    }
  }
  return Object.freeze({lookup,certifyTransition,restorationRecipes,restorationCompositions,transportedRestorations});
}
