// Derived reuse of research solutions as typed body replacements. A
// published proof is search evidence here, never authority to change a
// different program: the ordinary edit verifier checks the local candidate.
import {hashObject} from "./snapshot.mjs";
import {nativeNodeIdentity} from "./native-language.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {nativeExpressionTransport} from "./native-expression-graph.mjs";
import {evolutionTaskKey} from "./evolution-analysis.mjs";
import {generalizedGoalIndex,compileGeneralizedRecipe,instantiateGeneralizedRecipe,
  createGeneralizedRoleMatcher,compileChainedRecipe,instantiateChainedRecipe} from "./evolution-generalize.mjs";
import {transitionFamilies,relativeGoalTransitions,transitionSignature,transitionDepth,
  factorTransitions,isRingTransition,affineTransition,factorAffineTransitions} from "./evolution-chain.mjs";
import {shareEncodedNativeExpressionGraph,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
import {compileParametricTransitions,instantiateParametricTransition,verifyParametricTransition,learnedTransitionBody} from "./evolution-parametric.mjs";
import {algorithmSchema,algorithmGoalTransitions,validAlgorithmRecipe,instantiateAlgorithmRecipe} from "./evolution-algorithm.mjs";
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
    yield rows.map((row,j)=>row.at(indices[j]));
    for(let j=node.dimension;j<rows.length;j++)if(rows[j].at(indices[j]+1))
      queue.push({parent:node,dimension:j});
  }
}
function composeFragments(fragments,program,readRecipe){
  const operations=materializePortableComponents(program,fragments,readRecipe);
  if(!operations)return;
  const sources=new Map(),learnedSources=new Map(),chains=[],parametric=[],algorithms=[];
  for(const f of fragments){
    const name=f.operation.target.function;
    const steps=f.chain??[{role:f.role,origin:f.origin}];
    if(f.chain)chains.push({function:name,transformation:f.role,length:steps.length,method:f.method,
      ...(f.composition?{composition:f.composition}:{})});
    if(f.parametric)parametric.push({function:name,...f.parametric});
    if(f.algorithm)algorithms.push({function:name,...f.algorithm});
    for(const [step,entry] of steps.entries()){
      const {experiment,evidence,proofEvaluator,current,sourceTask,learned}=entry.origin;
      if(learned){
        if(!learnedSources.has(learned))learnedSources.set(learned,{record:learned,roles:[]});
        learnedSources.get(learned).roles.push({function:name,transformation:entry.role,
          ...(f.chain?{step,relation:entry.relation,...(entry.vertex?{vertex:entry.vertex,replacement:entry.replacement}:{})}:{})});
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
    sources:[...sources.values()].sort((a,b)=>a.experiment.localeCompare(b.experiment)),
    ...(learnedSources.size?{learnedSources:[...learnedSources.values()].sort((a,b)=>a.record.localeCompare(b.record))}:{})};
}
// Lazily index only experiments with typed goals. Retain sparse immutable
// recipes rather than reparsing whole programs on each lookup. The cache is
// bounded by serialized size and entry count, and never persisted.
export function createEvolutionRepairLookup({experiments,summary,read,readProgram,evidenceFor,evaluatorIdentity,
  learned=[],learnedActive=()=>true,cacheBytes=4*1024*1024,cacheEntries=256}){
  const byGoal=new Map(),byFamily=new Map(),byRole=new Map(),byTransition=new Map(),recipes=new Map();
  const byLearned=new Map(),byPortableRoot=new Map(),byComponentRoot=new Map();let learnedPosition=0;
  let position=0,familyPosition=0,transitionPosition=0,residentBytes=0;
  function synchronizeLearned(){
    while(learnedPosition<learned.length){
      const id=learned[learnedPosition++],s=summary(id),key=s.signature+":"+s.root;
      if(!byLearned.has(key))byLearned.set(key,[]);
      byLearned.get(key).push(id);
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
    const value=build();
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
      return (recipe.schema===algorithmSchema?validAlgorithmRecipe(recipe):recipe.schema===componentRecipeSchema?
        validComponentRecipe(recipe):certifyTransition(recipe))?recipe:undefined;
    });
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
  function* lookup({program,goals,maxSites,limit=4,requiredFunctions,
    maxTopologySteps=limit*128,maxIterations=12}){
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
    const byName=new Map(program.functions.map(f=>[f.name,f])),roleMatches=new Map(),chainGoals=new Map(),affineGoals=new Map(),
      parametricGoals=new Map(),algorithmGoals=new Map();
    for(const target of targets){
      const fn=byName.get(target.name);if(!fn)continue;
      const relations=relativeGoalTransitions(target.goals,fn);
      if(learned.length){
        const algorithms=algorithmGoalTransitions(target.goals,fn);
        if(algorithms.length)algorithmGoals.set(target.name,algorithms);
      }
      const ring=relations.filter(t=>isRingTransition(shareEncodedNativeExpressionGraph(t.graph)[0]));
      if(ring.length)parametricGoals.set(target.name,ring);
      if(maxIterations<2||maxTopologySteps<=0)continue;
      const roots=relations.map(t=>shareEncodedNativeExpressionGraph(t.graph)[0]);
      const structural=roots.filter(root=>transitionDepth(root)>=2),arithmetic=roots.filter(isRingTransition);
      if(structural.length)chainGoals.set(target.name,structural);
      if(arithmetic.length)affineGoals.set(target.name,arithmetic);
    }
    let chainWork=0;
    const step=(n=1)=>{
      if(!Number.isSafeInteger(n)||n<0||n>maxTopologySteps-chainWork){chainWork=maxTopologySteps;return false;}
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
      if(chainWork>=maxTopologySteps)return;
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
      const match=createGeneralizedRoleMatcher(program,fn,target.goals),seen=new Set();let direct=false;
      let indexed=roleMatches.get(target.family);
      if(!indexed){indexed=matches(byRole.get(target.family));roleMatches.set(target.family,indexed);}
      for(const {ex,lead,sourceTask} of indexed){
        const recipe=recipeFor(ex,true);
        for(const role of recipe?.roles??[]){
          const candidate=match(role);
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
      // Compose portable mathematical and algorithmic rules within the
      // same goal, without loading source experiments. The exact direct
      // match remains the cheapest first candidate.
      if(learned.length&&maxIterations>=2&&chainWork<maxTopologySteps){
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
    for(const selection of rankedCombinations(rows)){
      const candidate=composeFragments(selection,program,id=>learnedActive(id)?localRecipe(id):undefined);
      if(!candidate||patches.has(candidate.patch))continue;
      patches.add(candidate.patch);yielded++;
      yield {goalConjunction:task,match:candidate.chains?"chained":candidate.algorithms?"algorithm":candidate.parametric?"parametric":"composed",...candidate,
        ...(candidate.chains?{chainSearchSteps:chainWork,chainRecipesDerived:derivedRecipes}:{}),operations:structuredClone(candidate.operations)};
      if(yielded>=limit)return;
    }
  }
  return Object.freeze({lookup,certifyTransition});
}
