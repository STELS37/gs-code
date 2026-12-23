// Closed algorithm graphs reuse the existing learned record space. A
// source call graph contributes a shared typed computation, not names or
// source declarations. Total ordinary calls can be substituted without
// losing eager argument definedness. Receiving edits remain body edits.
import {hashObject} from "./snapshot.mjs";
import {nativeExactGoalResults,nativeFunctionTotal,nativeNodeIdentity,validateNativeProgram,nativeDependencies,nativeIntegerResultBound} from "./native-language.mjs";
import {isNativeType,isNativeInvocation,nativeRecordFields} from "./native-values.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,decodeNativeExpressionGraph,
  shareEncodedNativeExpressionGraph,shareNativeExpressionRoots,nativeExpressionObjectHash,nativeExpressionTransport,nativeExpressionGraphStats} from "./native-expression-graph.mjs";
import {transitionSignature,isRingTransition} from "./evolution-chain.mjs";
import {createNativeVerifier,reuseEstablishedNativeContracts,verifyNativeRelationCertificate,interfaceConjuncts,normalizeNativeTotalObservation,semanticInterfaceView} from "./native-proof.mjs";
import {nativeConstructiveResults} from "./native-constructive.mjs";

export const algorithmSchema="gs-code/evolution-algorithm-v1";
const baseSlot="$base",compare=(a,b)=>a<b?-1:a>b?1:0;
const graphRoot=pattern=>"algorithm:"+hashObject(pattern);
const identityOf=r=>hashObject([algorithmSchema,r.signature,r.relative,r.pattern,r.template]);
const signatureOf=r=>hashObject([r.inputTypes,r.resultType]);
const namesOf=fn=>new Map(fn.parameters.map((p,i)=>["arg."+p.name,"$"+i]));
function relative(root){
  return mapNativeExpressionGraph([root],(n,args)=>n.op==="var"&&n.name===baseSlot||Boolean(args?.some(Boolean)))[0];
}
export function algorithmGoalTransitions(goals,fn){
  const names=namesOf(fn);names.set("before.result",baseSlot);
  const result=new Map();
  for(const goal of goals){
    const [guard,...post]=goal.graph?shareEncodedNativeExpressionGraph(goal.graph):[goal.when,...goal.ensures];
    if(guard.op!=="literal"||guard.value!==true)continue;
    for(const predicate of post)for(const root of nativeExactGoalResults(predicate)){
      if(root.type!==fn.resultType||!root.args?.length)continue;
      const [normalized]=mapNativeExpressionGraph([root],(n,args)=>n.op==="var"?{...n,name:names.get(n.name)}:
        args===undefined?n:{...n,args});
      const pattern=encodeNativeExpressionGraph([normalized]),key=graphRoot(pattern);
      result.set(key,{root:key,pattern,relative:relative(normalized)});
    }
  }
  return [...result.values()].sort((a,b)=>compare(a.root,b.root));
}

// Expand a closed acyclic call graph by positional substitution. The memo
// shares repeated invocations with identical actual DAG roots; expansion
// never enumerates repeated expression paths. The source function's old
// body is a distinguished input only when the exact goal uses it.
function stableBaseDependencies(fn,old,next){
  const seen=new Set(),pending=nativeDependencies(fn);
  while(pending.length){
    const name=pending.pop();
    if(seen.has(name))continue;
    seen.add(name);
    const previous=old.get(name),current=next.get(name);
    if(!previous||previous.semanticHash!==current?.semanticHash)return false;
    pending.push(...nativeDependencies(previous));
  }
  return true;
}
function closeBody(before,after,program,usesBase,old,functions){
  const memo=new Map();
  const oldHash=usesBase&&stableBaseDependencies(before,old,functions)?nativeExpressionObjectHash(before.body):undefined;
  let work=0,expanded=0;
  const exhausted=Symbol("algorithm closure work");
  const tick=()=>{if(++work>100000)throw exhausted;};
  function expand(root,env){
    return mapNativeExpressionGraph([root],(node,args)=>{
      tick();

      if(node.op==="var")return env.get(node.name);
      if(args?.some(a=>a===undefined))return;
      if(isNativeInvocation(node)){
        // Iteration carries a named step declaration and cannot be erased
        // by ordinary substitution. Retain the existing native semantics.
        if(node.op!=="call"||!nativeFunctionTotal(program,node.callee))return;
        const fn=functions.get(node.callee);
        if(!fn)return;
        const key=hashObject([node.callee,args.map(nativeExpressionObjectHash)]);
        if(memo.has(key))return memo.get(key);
        const body=expand(fn.body,new Map(fn.parameters.map((p,i)=>[p.name,args[i]])));
        const shared=body?shareNativeExpressionRoots([body])[0]:undefined;
        memo.set(key,shared);expanded++;
        return shared;
      }
      return args===undefined?node:{...node,args};
    })[0];
  }
  try{
    const env=new Map(after.parameters.map((p,i)=>[p.name,{op:"var",type:p.type,name:"$"+i}]));
    // Capture the historical result before expanding dependencies: a
    // callee inside the captured subgraph is not part of the new recipe.
    const base={op:"var",type:before.resultType,name:baseSlot};
    env.set(baseSlot,base);
    const [template]=oldHash===undefined?[after.body]:mapNativeExpressionGraph([after.body],(node,args)=>
      nativeExpressionObjectHash(node)===oldHash?base:args===undefined?node:{...node,args});
    const root=expand(template,env);
    return root?{root,expanded}:undefined;
  }catch(error){if(error===exhausted||error instanceof RangeError)return;throw error;}
}
export function* acceptedAlgorithmAlternatives(before,after,goals){
  const old=new Map(before.functions.map(f=>[f.name,f])),next=new Map(after.functions.map(f=>[f.name,f])),groups=new Map();
  for(const goal of goals){
    if(!groups.has(goal.function))groups.set(goal.function,[]);
    groups.get(goal.function).push(goal);
  }
  for(const [name,list] of groups){
    const a=old.get(name),b=next.get(name);
    if(!a||!b||transitionSignature(a)!==transitionSignature(b)||
      nativeExpressionObjectHash(a.body)===nativeExpressionObjectHash(b.body))continue;
    const closures=new Map();
    for(const target of algorithmGoalTransitions(list,a)){
      if(!closures.has(target.relative))closures.set(target.relative,closeBody(a,b,after,target.relative,old,next));
      const closed=closures.get(target.relative);
      if(!closed)continue;
      const [pattern]=shareEncodedNativeExpressionGraph(target.pattern);
      // Preserve the smaller, stronger polynomial abstraction for the
      // already supported relative ring transformations. A genuine call
      // closure or non-ring computation adds a new algorithmic capability.
      if(!closed.expanded&&isRingTransition(pattern))continue;
      if(!closed.expanded&&relative(closed.root)!==target.relative)continue;
      const recipe={schema:algorithmSchema,signature:transitionSignature(a),inputTypes:a.parameters.map(p=>p.type),
        resultType:a.resultType,relative:target.relative,pattern:target.pattern,
        template:encodeNativeExpressionGraph([closed.root]),parameters:0,root:target.root};
      recipe.identity=identityOf(recipe);
      yield [recipe];
    }
  }
}

// Decode exactly the canonical typed relation and implementation before
// making a synthetic proof obligation. Signatures and derived metadata
// are checked, even if a record's outer content hash is valid.
function decodeRecipe(recipe){
  try{
    if(recipe?.schema!==algorithmSchema||!Array.isArray(recipe.inputTypes)||
      recipe.inputTypes.some(t=>!isNativeType(t))||!isNativeType(recipe.resultType)||
      typeof recipe.relative!=="boolean"||recipe.parameters!==0||
      recipe.signature!==signatureOf(recipe)||recipe.identity!==identityOf(recipe)||
      recipe.root!==graphRoot(recipe.pattern))return;
    const bindings=new Map(recipe.inputTypes.map((type,i)=>["$"+i,type]));
    if(recipe.relative)bindings.set(baseSlot,recipe.resultType);
    const roots=[recipe.pattern,recipe.template].map(graph=>{
      if(graph?.roots?.length!==1)throw new Error("Expected a single algorithm root");
      const [node]=decodeNativeExpressionGraph(graph,bindings);
      if(node.type!==recipe.resultType||hashObject(encodeNativeExpressionGraph([node]))!==hashObject(graph))
        throw new Error("Noncanonical algorithm graph");
      return node;
    });
    if(relative(roots[0])!==recipe.relative)return;
    return roots;
  }catch{return;}
}
export function validAlgorithmRecipe(recipe){return Boolean(decodeRecipe(recipe));}

export async function verifyAlgorithmRecipe(recipe,{resources}={}){
  const roots=decodeRecipe(recipe);if(!roots)return false;
  const parameters=recipe.inputTypes.map((type,i)=>({name:"p"+i,type}));
  if(recipe.relative)parameters.push({name:"base",type:recipe.resultType});
  const names=new Map(recipe.inputTypes.map((_,i)=>["$"+i,"p"+i]));names.set(baseSlot,"base");
  const programs=roots.map(root=>{
    const [body]=mapNativeExpressionGraph([root],(node,args)=>node.op==="var"?{...node,name:names.get(node.name)}:
      args===undefined?node:{...node,args});
    return validateNativeProgram({schema:nativeGraphSchema,functions:[{name:"algorithm",parameters,resultType:recipe.resultType,
      requires:[],ensures:[],body}]});
  });
  const verifier=await createNativeVerifier({solver:"native",proofSpace:false,...(resources?{resources}:{})});
  try{
    const goal="algorithm=before.result",selector={kind:"goal",goal};
    const report=await verifier.verifyGoals(programs[0],programs[1],[goal]);
    if(report.status!=="proven")return false;
    // When the ordinary native verifier emits a portable proof, replay
    // it independently as well. Other constructive native proofs retain
    // the same established status used by the rest of GS.
    const certificate=await verifier.relationCertificate(programs[0],programs[1],selector);
    return certificate.status!=="available"||
      verifyNativeRelationCertificate(programs[0],programs[1],selector,certificate.certificate).status==="verified";
  }finally{await verifier.close();}
}

export function instantiateAlgorithmRecipe(recipe,program,fn,target){
  if(recipe.signature!==transitionSignature(fn)||recipe.root!==target.root||recipe.relative!==target.relative||
    hashObject(recipe.pattern)!==hashObject(target.pattern))return;
  const roots=decodeRecipe(recipe);if(!roots)return;
  const slots=new Map(fn.parameters.map((p,i)=>["$"+i,p.name]));
  const [body]=mapNativeExpressionGraph([roots[1]],(node,args)=>{
    if(node.op==="var")return node.name===baseSlot?fn.body:{...node,name:slots.get(node.name)};
    return args===undefined?node:{...node,args};
  });
  if(nativeExpressionObjectHash(body)===nativeExpressionObjectHash(fn.body))return;
  return {operation:{kind:"replace-expression",target:{function:fn.name,section:"body",path:[]},
    expectedNode:nativeNodeIdentity(program,fn.body),expression:program.schema===nativeGraphSchema?nativeExpressionTransport(body):body},
    role:recipe.identity,relative:recipe.relative,algorithm:{identity:recipe.identity,nodes:recipe.template.nodes.length,
      specification:recipe.root}};
}

// A relational restoration is a universal retraction onto a declared
// result relation. Its base coordinate is an arbitrary *defined* old
// value, not a source expression or a particular example. It shares the
// learned journal, independent admission proof and receiving repair path
// with exact algorithm identities.
export const restorationSchema="gs-code/evolution-restoration-v1";
const resultSlot="$result",truth={op:"literal",type:"bool",value:true};
const variable=(name,type)=>({op:"var",type,name});
const conjunction=terms=>{
  if(!terms.length)return truth;
  while(terms.length>1){
    const next=[];
    for(let i=0;i<terms.length;i+=2)next.push(i+1<terms.length?
      {op:"and",type:"bool",args:[terms[i],terms[i+1]]}:terms[i]);
    terms=next;
  }
  return terms[0];
};
const rewriteNames=(roots,names)=>mapNativeExpressionGraph(roots,(n,args)=>n.op==="var"?
  {...n,name:names.get(n.name)??n.name}:args===undefined?n:{...n,args});
const normalizedGraph=terms=>encodeNativeExpressionGraph(interfaceConjuncts(terms));
const sameTerms=(a,b)=>hashObject(normalizedGraph(a))===hashObject(normalizedGraph(b))||
  semanticView(a).key===semanticView(b).key;
const restorationRoot=pattern=>"restoration:"+hashObject(pattern);
// Derived identities are intentionally not part of learned record hashes.
// Immutable typed arrays own their memoized semantic projection.
const semanticViews=new WeakMap();
function semanticView(terms){
  const cached=semanticViews.get(terms);if(cached)return cached;
  const view=semanticInterfaceView(terms);
  if(Object.isFrozen(terms))semanticViews.set(terms,view);
  return view;
}
export const restorationSemanticKey=target=>semanticView(target.posts).key;
export const restorationSemanticTaskKey=target=>hashObject([target.signature,restorationSemanticKey(target),semanticView(target.requires).key]);
export const restorationSemanticClauses=target=>semanticView(target.posts).terms.map(nativeExpressionObjectHash);
function semanticAdmission(required,available){
  const syntactic=new Set(available.map(nativeExpressionObjectHash));
  if(required.every(e=>syntactic.has(nativeExpressionObjectHash(e))))return true;
  const current=semanticView(available),needed=semanticView(required),
    admitted=new Set(current.terms.map(nativeExpressionObjectHash));
  if(needed.terms.every(e=>admitted.has(nativeExpressionObjectHash(e))))return true;
  // A conjunction is unchanged when the added predicate is already a
  // consequence in the exact normalized fragment. No heuristic model
  // or satisfiability result is used to assert implication.
  return semanticInterfaceView([...current.terms,...needed.terms]).key===current.key;
}
const restorationIdentity=r=>hashObject([restorationSchema,r.signature,r.pattern,r.admission,r.template]);
function preservation(posts,resultType,before=baseSlot,after=resultSlot){
  const old=conjunction(rewriteNames(posts,new Map([[resultSlot,before]])));
  return {op:"or",type:"bool",args:[{op:"not",type:"bool",args:[old]},
    {op:"eq",type:"bool",args:[variable(before,resultType),variable(after,resultType)]}]};
}
// Recognize the ordinary pair of restoration and preservation goals,
// modulo exactly the same conjunction normalization used by composition.
// A restoration request is independent of the source body and receiving
// function name. Retain the full typed contract and task predicate graphs
// in this *syntactic* cache key. Semantic matching remains a separate
// operation; a cached negative recognition cannot hide a different task.
export function restorationRequestKey(fn,goals){
  return hashObject(["gs-code/restoration-request-v1",fn.parameters,fn.resultType,
    fn.requires.map(nativeExpressionObjectHash),fn.ensures.map(nativeExpressionObjectHash),
    goals.map(g=>[g.domain,g.graph??[nativeExpressionObjectHash(g.when),...g.ensures.map(nativeExpressionObjectHash)]])]);
}
export function restorationTarget(fn,goals){
  if(!fn.ensures.length||!goals.some(g=>g.domain==="inputs"))return;
  const names=new Map(fn.parameters.map((p,i)=>[p.name,"$"+i]));names.set("result",resultSlot);
  let callable=false;
  mapNativeExpressionGraph([...fn.requires,...fn.ensures],n=>{callable||=isNativeInvocation(n);});
  if(callable)return;
  const requires=interfaceConjuncts(rewriteNames(fn.requires,names)),posts=interfaceConjuncts(rewriteNames(fn.ensures,names));
  if(!posts.length)return;
  const coordinates=namesOf(fn);coordinates.set("after.result","$after");coordinates.set("before.result","$before");
  const normalized=goals.map(g=>{
    const [when,...ensures]=rewriteNames(g.graph?shareEncodedNativeExpressionGraph(g.graph):[g.when,...g.ensures],coordinates);
    return {domain:g.domain,when,ensures};
  });
  const repair=normalized.some(g=>g.domain==="inputs"&&sameTerms([g.when],requires)&&
    sameTerms(rewriteNames(g.ensures,new Map([["$after",resultSlot]])),posts));
  // The preservation implication is source-order-sensitive syntactically
  // inside its disjunction. Compare the historical original conjunction;
  // its mathematical projection is canonical only at the interface.
  const originalPosts=rewriteNames(fn.ensures,names);
  const preserve=normalized.some(g=>g.domain==="baseline"&&sameTerms([g.when],[])&&
    (sameTerms(g.ensures,[preservation(posts,fn.resultType,"$before","$after")])||
      sameTerms(g.ensures,[preservation(originalPosts,fn.resultType,"$before","$after")])));
  if(!repair||!preserve)return;
  const pattern=encodeNativeExpressionGraph(posts);
  return {signature:transitionSignature(fn),inputTypes:fn.parameters.map(p=>p.type),resultType:fn.resultType,
    root:restorationRoot(pattern),pattern,requires:Object.freeze(requires),posts:Object.freeze(posts)};
}
export function* acceptedRestorationTargets(before,after,goals){
  const next=new Map(after.functions.map(f=>[f.name,f])),groups=new Map();
  for(const goal of goals){
    if(!groups.has(goal.function))groups.set(goal.function,[]);
    groups.get(goal.function).push(goal);
  }
  for(const fn of before.functions){
    const current=next.get(fn.name),list=groups.get(fn.name);
    if(!current||!list||transitionSignature(fn)!==transitionSignature(current)||
      nativeExpressionObjectHash(fn.body)===nativeExpressionObjectHash(current.body))continue;
    const target=restorationTarget(fn,list);
    if(target)yield {...target,sourceFunction:fn,acceptedBodyHash:nativeExpressionObjectHash(current.body)};
  }
}
export function* restorationAlternatives(target){
  const baseline=variable(baseSlot,target.resultType);
  const rows=[{guard:truth,predicates:target.posts}],seen=new Set();
  // Prefer a proof with no admission dependence, then the original
  // admission. Both are checked over every value of the old result.
  for(const body of nativeConstructiveResults({baseline,rows,resultName:resultSlot,isolate:nativeIntegerResultBound,force:true})){
    const template=encodeNativeExpressionGraph([body]);
    for(const requires of [[],target.requires]){
      const admission=encodeNativeExpressionGraph([conjunction(requires)]);
      const recipe={schema:restorationSchema,signature:target.signature,inputTypes:target.inputTypes,
        resultType:target.resultType,relative:true,pattern:target.pattern,admission,template,parameters:0,root:target.root};
      recipe.identity=restorationIdentity(recipe);
      if(seen.has(recipe.identity))continue;
      seen.add(recipe.identity);yield recipe;
    }
  }
}
const residentRestorations=new WeakMap();
function decodeRestoration(recipe){
  const retained=residentRestorations.get(recipe);
  if(retained)return retained;
  try{
    if(recipe?.schema!==restorationSchema||!Array.isArray(recipe.inputTypes)||
      recipe.inputTypes.some(t=>!isNativeType(t))||!isNativeType(recipe.resultType)||
      recipe.relative!==true||recipe.parameters!==0||recipe.signature!==signatureOf(recipe)||
      recipe.identity!==restorationIdentity(recipe)||recipe.root!==restorationRoot(recipe.pattern))return;
    const bindings=new Map(recipe.inputTypes.map((type,i)=>["$"+i,type]));
    const posts=decodeNativeExpressionGraph(recipe.pattern,new Map([...bindings,[resultSlot,recipe.resultType]]));
    const guard=decodeNativeExpressionGraph(recipe.admission,bindings);
    const body=decodeNativeExpressionGraph(recipe.template,new Map([...bindings,[baseSlot,recipe.resultType]]));
    if(!posts.length||posts.some(e=>e.type!=="bool")||guard.length!==1||guard[0].type!=="bool"||
      body.length!==1||body[0].type!==recipe.resultType||
      hashObject(normalizedGraph(posts))!==hashObject(recipe.pattern)||
      hashObject(encodeNativeExpressionGraph(guard))!==hashObject(recipe.admission)||
      hashObject(encodeNativeExpressionGraph(body))!==hashObject(recipe.template))return;
    const requires=interfaceConjuncts(guard);
    if(hashObject(encodeNativeExpressionGraph([conjunction(requires)]))!==hashObject(recipe.admission))return;
    return {posts:Object.freeze(posts),requires:Object.freeze(requires),body:body[0]};
  }catch{return;}
}
export function validRestorationRecipe(recipe){return Boolean(decodeRestoration(recipe));}
// The existing size-bounded recipe cache owns this immutable value.
// Its typed DAG projection follows that lifetime through a weak key;
// arbitrary mutable imports still receive a full validation.
export function prepareRestorationRecipe(recipe){
  const retained=structuredClone(recipe),decoded=decodeRestoration(retained);
  if(!decoded)return;
  const freeze=value=>{
    if(value&&typeof value==="object"){
      for(const child of Object.values(value))freeze(child);
      Object.freeze(value);
    }
    return value;
  };
  freeze(retained);
  residentRestorations.set(retained,decoded);
  return retained;
}
function applicableRestoration(recipe,target){
  if(recipe.signature!==target.signature)return;
  const decoded=decodeRestoration(recipe);if(!decoded)return;
  const exact=recipe.root===target.root&&hashObject(recipe.pattern)===hashObject(target.pattern);
  if(!exact&&semanticView(decoded.posts).key!==semanticView(target.posts).key)return;
  if(semanticAdmission(decoded.requires,target.requires))return decoded;
}
export function restorationApplicable(recipe,target){return Boolean(applicableRestoration(recipe,target));}
// The canonical interface clauses are the inverted index of this
// relation, not individual source program paths.
export function restorationSemanticIndex(recipe){
  const view=semanticInterfaceView(shareEncodedNativeExpressionGraph(recipe.pattern));
  return {key:view.key,clauses:view.terms.map(nativeExpressionObjectHash)};
}
export function restorationClauseKeys(recipe){return shareEncodedNativeExpressionGraph(recipe.pattern).map(nativeExpressionObjectHash);}
// Compose projections over the same typed coordinates. Coverage is a
// search heuristic: even complete coverage does not establish that a
// later projection preserves a previous guarantee. Every emitted
// candidate must still pass the receiving proof, and any durable
// composite is independently certified as a universal retraction.
export function* composeRestorationRecipes(target,available,{step=()=>true,maxIterations=12}={}){
  if(maxIterations<2)return;
  const posts=semanticView(target.posts).terms;
  if(posts.length<2)return;
  const wanted=new Map(posts.map((term,i)=>[nativeExpressionObjectHash(term),1n<<BigInt(i)])),
    all=(1n<<BigInt(wanted.size))-1n;
  const fragments=[],seen=new Set();
  for(const {id,recipe} of available){
    if(!step())return;
    const instance=id+":"+recipe.identity;
    if(seen.has(instance)||recipe.signature!==target.signature)continue;
    seen.add(instance);
    const decoded=decodeRestoration(recipe);
    if(!decoded||!semanticAdmission(decoded.requires,target.requires))continue;
    const keys=semanticView(decoded.posts).terms.map(nativeExpressionObjectHash);
    if(!keys.every(key=>wanted.has(key)))continue;
    const mask=keys.reduce((m,k)=>m|wanted.get(k),0n);
    if(!mask||mask===all)continue;
    fragments.push({id,mask,keys,body:decoded.body,requires:decoded.requires,cost:recipe.template.nodes.length});
  }
  if(fragments.reduce((m,f)=>m|f.mask,0n)!==all)return;
  const size=bits=>{let count=0;while(bits){bits&=bits-1n;count++;}return count;};
  const exhausted=Symbol("restoration composition effort");
  const charge=(n=1)=>{if(!step(n))throw exhausted;};
  const outputs=new Set();
  // Enumerate only paths that add a missing clause. The first candidate
  // greedily uses the broadest cheap fragment; alternate orders remain
  // available lazily if the verifier finds interference.
  function* search(mask,body,requires,chain){
    charge();
    if(mask===all){
      const raw=encodeNativeExpressionGraph([body]),templates=[raw];
      // Independent product updates often create nested intermediate
      // constructors. Reuse the verifier's exact structural observation
      // normalizer to remove them, not a separate projection algebra.
      let compaction;
      if(raw.nodes.some(n=>["record","field","ints","ints_get","ints_set","ints_len","ints_concat"].includes(n.op))&&step(raw.nodes.length)){
        const compact=encodeNativeExpressionGraph([normalizeNativeTotalObservation(body,{maxWork:512})]);
        const before=nativeExpressionGraphStats(raw),after=nativeExpressionGraphStats(compact);
        if(after.nodes<=before.nodes&&after.expandedNodes<=before.expandedNodes&&
          (after.nodes<before.nodes||after.expandedNodes<before.expandedNodes||after.graphBytes<before.graphBytes)){
          templates.unshift(compact);
          compaction={beforeNodes:before.nodes,afterNodes:after.nodes,beforeOccurrences:before.expandedNodes,
            afterOccurrences:after.expandedNodes,beforeBytes:before.graphBytes,afterBytes:after.graphBytes};
        }
      }
      const admission=encodeNativeExpressionGraph([conjunction(interfaceConjuncts(requires))]);
      for(const template of templates){
        const recipe={schema:restorationSchema,signature:target.signature,inputTypes:target.inputTypes,
          resultType:target.resultType,relative:true,pattern:target.pattern,admission,template,parameters:0,root:target.root};
        recipe.identity=restorationIdentity(recipe);
        if(!outputs.has(recipe.identity)){
          outputs.add(recipe.identity);
          yield {recipe,sources:chain.map(f=>f.id),clauses:wanted.size,
            ...(template!==raw&&compaction?{compaction}:{})};
        }
      }
      return;
    }
    if(chain.length>=maxIterations)return;
    const eligible=[];
    for(const f of fragments){
      charge();
      const added=size(f.mask&~mask);
      if(added)eligible.push({f,added});
    }
    eligible.sort((a,b)=>b.added-a.added||a.f.cost-b.f.cost||compare(a.f.id,b.f.id));
    for(const {f} of eligible){
      const [next]=shareNativeExpressionRoots(mapNativeExpressionGraph([f.body],(node,args)=>{
        charge();
        return node.op==="var"&&node.name===baseSlot?body:args===undefined?node:{...node,args};
      }));
      yield* search(mask|f.mask,next,[...requires,...f.requires],[...chain,f]);
    }
  }
  try{yield* search(0n,variable(baseSlot,target.resultType),[],[]);}
  catch(error){if(error!==exhausted)throw error;}
}
// A coordinate is a typed leaf of a product, or an entire non-product
// value. Field names and enclosing products are local wiring, not part
// of a portable mathematical law. Do not confuse a whole record with
// one of its fields or abstract a computed expression as a free input.
function restorationCoordinate(node){
  const path=[],type=node.type;
  if(nativeRecordFields(type))return;
  let root=node;
  while(root.op==="field"){
    const name=root.args?.[1];
    if(name?.op!=="literal"||name.type!=="text"||typeof name.value!=="string"||path.length>=32)return;
    path.unshift(name.value);root=root.args[0];
  }
  if(root.op!=="var")return;
  return {name:root.name,path,type,key:JSON.stringify([root.name,path,type]),expression:node};
}
function coordinateObservations(roots){
  const seen=new Set(),coordinates=new Map(),pending=[...roots];
  while(pending.length){
    const n=pending.pop();
    if(seen.has(n))continue;
    seen.add(n);
    if(seen.size>512||isNativeInvocation(n))return;
    const coordinate=restorationCoordinate(n);
    if(coordinate){coordinates.set(coordinate.key,coordinate);continue;}
    // A record-valued variable consumed as a whole is not a leaf.
    if(n.op==="var")return;
    pending.push(...(n.args??[]));
  }
  return [...coordinates.values()];
}
function coordinateRewrite(roots,bindings){
  // Map children in postorder, but match the original observation,
  // not the rebuilt field path whose root may already be substituted.
  return mapNativeExpressionGraph(roots,(node,args)=>{
    const coordinate=restorationCoordinate(node),replacement=coordinate&&bindings.get(coordinate.key);
    return replacement??(args===undefined?node:{...node,args});
  });
}
const coordinateKey=(name,path,type)=>JSON.stringify([name,path,type]);
function viewForCoordinates(terms,requires,result){
  const observed=coordinateObservations(terms);
  if(!observed)return;
  const inputs=observed.filter(c=>c.name!==resultSlot);
  if(inputs.length>16||observed.some(c=>c.name===resultSlot?c.key!==result.key:!/^\$\d+$/.test(c.name)))return;
  // Canonical order depends on each coordinate's occurrence in the
  // mathematical relation, not its original argument position or path.
  // Equal fingerprints are symmetric candidates; exact relation hashes
  // and the receiving verifier still determine applicability.
  const common=new Map([[result.key,variable(resultSlot,result.type)],
    ...inputs.map(c=>[c.key,variable("$coordinate",c.type)])]);
  const ranked=inputs.map(c=>{
    if(inputs.length===1)return {coordinate:c,rank:""};
    const selected=new Map(common);selected.set(c.key,variable("$selected",c.type));
    return {coordinate:c,rank:semanticInterfaceView(coordinateRewrite(terms,selected)).key};
  }).sort((a,b)=>compare(a.rank,b.rank)||compare(a.coordinate.type,b.coordinate.type)||compare(a.coordinate.key,b.coordinate.key));
  const slots=ranked.map(x=>x.coordinate);
  const bindings=new Map([[result.key,variable(resultSlot,result.type)],
    ...slots.map((c,i)=>[c.key,variable("$"+i,c.type)])]);
  const posts=semanticInterfaceView(coordinateRewrite(terms,bindings)).terms;
  const admission=[];
  let completeAdmission=true;
  for(const term of requires){
    const coords=coordinateObservations([term]);
    if(!coords||coords.some(c=>c.name===resultSlot||!bindings.has(c.key))){completeAdmission=false;continue;}
    admission.push(...coordinateRewrite([term],bindings));
  }
  const inputTypes=slots.map(c=>c.type),pattern=encodeNativeExpressionGraph(posts);
  return {signature:hashObject([inputTypes,result.type]),inputTypes,resultType:result.type,
    root:restorationRoot(pattern),pattern,posts:Object.freeze(posts),
    requires:Object.freeze(semanticInterfaceView(admission).terms),
    slots,result,bindings,completeAdmission};
}
// Independent result coordinates are a product of obligations. A
// coupled observation is deliberately not split into unrelated laws.
export function restorationCoordinateViews(target){
  if(target.posts.length>128||target.requires.length>128)return;
  const posts=semanticView(target.posts).terms,requires=semanticView(target.requires).terms;
  if(!coordinateObservations(posts))return;
  const groups=new Map();
  for(const term of posts){
    const observed=coordinateObservations([term]);
    if(!observed)return;
    const outputs=observed.filter(c=>c.name===resultSlot);
    if(outputs.length!==1)return;
    const result=outputs[0];
    if(!groups.has(result.key))groups.set(result.key,{result,terms:[]});
    groups.get(result.key).terms.push(term);
  }
  const views=[];
  for(const {result,terms} of groups.values()){
    const view=viewForCoordinates(terms,requires,result);
    if(!view)return;
    views.push(view);
  }
  return views.sort((a,b)=>compare(a.result.key,b.result.key));
}
function projectedRecipeTarget(recipe,decoded){
  const views=restorationCoordinateViews({posts:decoded.posts,requires:decoded.requires});
  return views?.length===1&&views[0].completeAdmission?views[0]:undefined;
}
export function restorationCoordinateIndex(recipe){
  const posts=shareEncodedNativeExpressionGraph(recipe.pattern);
  const requires=interfaceConjuncts(shareEncodedNativeExpressionGraph(recipe.admission));
  const view=projectedRecipeTarget(recipe,{posts,requires});
  return view?view.signature+":"+restorationSemanticKey(view):undefined;
}
const label=value=>({op:"literal",type:"text",value});
function coordinateRead(root,path){
  let value=root;
  for(const name of path){
    const field=nativeRecordFields(value.type)?.find(f=>f.name===name);
    if(!field)return;
    value={op:"field",type:field.type,args:[value,label(name)]};
  }
  return value;
}
// Project a verified universal law, not a sample from its former
// implementation. Its output and every original admission predicate
// must depend only on the retained input leaves and selected old result.
export function projectRestorationRecipe(recipe){
  const decoded=decodeRestoration(recipe);if(!decoded)return;
  const view=projectedRecipeTarget(recipe,decoded);if(!view)return;
  const projected=coordinateRead(decoded.body,view.result.path);if(!projected)return;
  const body=normalizeNativeTotalObservation(projected,{maxWork:512});
  const observations=coordinateObservations([body]);if(!observations)return;
  const bindings=new Map(view.bindings);
  const old=coordinateKey(baseSlot,view.result.path,view.result.type);
  bindings.set(old,variable(baseSlot,view.result.type));
  if(observations.some(c=>c.name===resultSlot||!bindings.has(c.key)))return;
  const template=encodeNativeExpressionGraph(coordinateRewrite([body],bindings));
  const admission=encodeNativeExpressionGraph([conjunction(view.requires)]);
  const projectedRecipe={schema:restorationSchema,signature:view.signature,inputTypes:view.inputTypes,
    resultType:view.resultType,relative:true,pattern:view.pattern,admission,template,parameters:0,root:view.root};
  projectedRecipe.identity=restorationIdentity(projectedRecipe);
  return prepareRestorationRecipe(projectedRecipe);
}
function coordinateChanges(selected){
  const root={children:new Map()};
  for(const [path,value] of selected){
    let branch=root;
    for(const field of path){
      if(!branch.children.has(field))branch.children.set(field,{children:new Map()});
      branch=branch.children.get(field);
    }
    branch.value=value;
  }
  return root;
}
function rebuildCoordinates(root,changes){
  if(changes?.value)return changes.value;
  const fields=nativeRecordFields(root.type);
  if(!fields||!changes?.children.size)return root;
  return {op:"record",type:root.type,args:fields.flatMap(({name,type})=>
    [label(name),rebuildCoordinates({op:"field",type,args:[root,label(name)]},changes.children.get(name))])};
}
// Lift a known subrelation into the coordinate space of a larger
// conjunction. A positional slot is renamed, never equated with another
// slot, and the subrelation's admission remains part of its evidence.
function liftCoordinateRecipe(recipe,sub,view){
  const decoded=applicableRestoration(recipe,sub);if(!decoded)return;
  const names=new Map(sub.slots.map((c,i)=>["$"+i,c.name]));
  if(sub.slots.some(c=>c.path.length||!/^\$\d+$/.test(c.name)))return;
  const pattern=normalizedGraph(rewriteNames(decoded.posts,names)),
    admission=encodeNativeExpressionGraph([conjunction(interfaceConjuncts(rewriteNames(decoded.requires,names)))]),
    template=encodeNativeExpressionGraph(rewriteNames([decoded.body],names));
  const lifted={schema:restorationSchema,signature:view.signature,inputTypes:view.inputTypes,resultType:view.resultType,
    relative:true,pattern,admission,template,parameters:0,root:restorationRoot(pattern)};
  lifted.identity=restorationIdentity(lifted);
  return lifted;
}
function* coordinateAlternatives(view,lookup,{step,maxIterations}){
  yield* lookup(view);
  if(semanticView(view.posts).terms.length<2||maxIterations<2)return;
  // Subrelations can have different input support. First lift each
  // independently established atom into the complete coordinate space;
  // then use the ordinary composition search, including alternate orders.
  function* available(){
    for(const term of view.posts){
      if(!step())return;
      const sub=restorationCoordinateViews({posts:[term],requires:view.requires})?.[0];
      if(!sub)continue;
      for(const {id,recipe} of lookup(sub,true)){
        if(!step())return;
        const lifted=liftCoordinateRecipe(recipe,sub,view);
        if(lifted)yield {id,recipe:lifted};
      }
    }
  }
  for(const lead of composeRestorationRecipes(view,available(),{step,maxIterations})){
    // Individually feasible bounds may have a nonempty intersection
    // only under an additional receiver admission predicate. Try the
    // unconditionally composed theorem first, then the projected
    // receiving admission, never the whole concrete function ABI.
    const admission=encodeNativeExpressionGraph([conjunction(view.requires)]);
    let admittedRecipe;
    if(hashObject(admission)!==hashObject(lead.recipe.admission)){
      admittedRecipe={...lead.recipe,admission};
      admittedRecipe.identity=restorationIdentity(admittedRecipe);
    }
    yield {...lead,composition:{...lead,...(admittedRecipe?{admittedRecipe}:{})}};
  }
}
// Rewire independently applicable leaf laws into the original result
// product. The original base and all untouched fields remain shared.
// No new persistent specialization is required for the receiving ABI.
export function* transportRestorationRecipes(target,lookup,{step=()=>true,maxIterations=12,complete=false}={}){
  const views=restorationCoordinateViews(target);if(!views?.length)return;
  // Materialize the first available alternative for each independent
  // coordinate. Only construct missing coordinates if at least one
  // actual learned law is available; a wholly new task belongs to the
  // ordinary constructive path. Replay alternatives within this search
  // without decoding the same source graph for each sibling choice.
  const families=new Map();
  const rows=views.map(view=>{
    const key=restorationSemanticTaskKey(view);
    if(families.has(key))return families.get(key);
    const iterator=coordinateAlternatives(view,lookup,{step,maxIterations});
    const first=iterator.next(),row={view,iterator,items:first.done?[]:[first.value],done:first.done};
    families.set(key,row);return row;
  });
  if(!rows.some(row=>row.items.length)||(!complete&&rows.some(row=>row.done)))return;
  // Equal missing coordinates share a single abstract constructor,
  // regardless of the number of fields receiving that mathematical law.
  for(const row of families.values())if(row.done){
    const {view}=row;
    function* construct(){
      for(const recipe of restorationAlternatives(view)){
        if(!step())return;
        const admission=encodeNativeExpressionGraph([conjunction(view.requires)]);
        let admittedRecipe;
        if(hashObject(admission)!==hashObject(recipe.admission)){
          admittedRecipe={...recipe,admission};
          admittedRecipe.identity=restorationIdentity(admittedRecipe);
        }
        yield {recipe,generated:{recipe,...(admittedRecipe?{admittedRecipe}:{})}};
      }
    }
    row.iterator=construct();row.done=false;
  }
  function* alternatives(row){
    for(let i=0;;i++){
      if(i===row.items.length&&!row.done){
        const next=row.iterator.next();
        row.done=next.done;
        if(!row.done)row.items.push(next.value);
      }
      if(i>=row.items.length)return;
      yield row.items[i];
    }
  }
  const base=variable(baseSlot,target.resultType),outputs=new Set(),selected=[];
  function* search(index){
    if(!step())return;
    if(index===views.length){
      const changes=[],requires=[];
      for(const {view,recipe,id} of selected){
        const decoded=applicableRestoration(recipe,view);if(!decoded)return;
        const slots=new Map(view.slots.map((c,i)=>["$"+i,c.expression]));
        slots.set(baseSlot,coordinateRead(base,view.result.path));
        const [value]=mapNativeExpressionGraph([decoded.body],(n,args)=>n.op==="var"?
          slots.get(n.name):args===undefined?n:{...n,args});
        changes.push([view.result.path,value]);
        requires.push(...mapNativeExpressionGraph(decoded.requires,(n,args)=>n.op==="var"?
          slots.get(n.name):args===undefined?n:{...n,args}));
      }
      const body=normalizeNativeTotalObservation(rebuildCoordinates(base,coordinateChanges(changes)),{maxWork:512});
      const template=encodeNativeExpressionGraph([body]),
        admission=encodeNativeExpressionGraph([conjunction(interfaceConjuncts(requires))]);
      const recipe={schema:restorationSchema,signature:target.signature,inputTypes:target.inputTypes,resultType:target.resultType,
        relative:true,pattern:target.pattern,admission,template,parameters:0,root:target.root};
      recipe.identity=restorationIdentity(recipe);
      if(outputs.has(recipe.identity))return;
      outputs.add(recipe.identity);
      const directSources=[...new Set(selected.filter(x=>!x.composition&&!x.generated).map(x=>x.id))],
        compositions=selected.filter(x=>x.composition).map(x=>x.composition),
        generatedCoordinates=selected.filter(x=>x.generated),
        generated=[...new Map(generatedCoordinates.map(x=>[x.generated.recipe.identity,x.generated])).values()];
      yield {recipe,directSources,compositions,generated,
        sources:[...new Set(selected.filter(x=>!x.generated).flatMap(x=>x.sources??[x.id]))],
        transport:{coordinates:views.length,inputCoordinates:views.reduce((n,v)=>n+v.slots.length,0),
          receivingInputs:target.inputTypes.length,
          ...(generated.length?{generatedCoordinates:generatedCoordinates.length,generatedLaws:generated.length,
            reusedCoordinates:views.length-generatedCoordinates.length}:{}),
          ...(compositions.length?{composedCoordinates:compositions.length,steps:compositions.reduce((n,c)=>n+c.sources.length,0)}:{})}};
      return;
    }
    const view=views[index];
    for(const lead of alternatives(rows[index])){
      if(!step())return;
      if(!applicableRestoration(lead.recipe,view))continue;
      selected.push({...lead,view});
      yield* search(index+1);selected.pop();
    }
  }
  yield* search(0);
}
export async function verifyRestorationRecipe(recipe,{resources,evidenceVerifier,onReuse}={}){
  const decoded=decodeRestoration(recipe);if(!decoded)return false;
  const parameters=recipe.inputTypes.map((type,i)=>({name:"p"+i,type}));
  parameters.push({name:"base",type:recipe.resultType});
  const names=new Map(recipe.inputTypes.map((_,i)=>["$"+i,"p"+i]));
  names.set(baseSlot,"base");names.set(resultSlot,"result");
  const program=validateNativeProgram({schema:nativeGraphSchema,functions:[{name:"restore",parameters,
    resultType:recipe.resultType,requires:rewriteNames(decoded.requires,names),
    ensures:rewriteNames([...decoded.posts,preservation(decoded.posts,recipe.resultType)],names),
    body:rewriteNames([decoded.body],names)[0]}]});
  if(await reuseEstablishedNativeContracts(evidenceVerifier,program)){
    onReuse?.();return true;
  }
  const verifier=await createNativeVerifier({solver:"native",proofSpace:false,...(resources?{resources}:{})});
  try{return (await verifier.checkProgram(program)).status==="proven";}finally{await verifier.close();}
}
function restorationBody(recipe,fn,target,{compact=false}={}){
  const decoded=applicableRestoration(recipe,target);if(!decoded)return;
  const slots=new Map(fn.parameters.map((p,i)=>["$"+i,p.name]));
  const body=mapNativeExpressionGraph([decoded.body],(n,args)=>n.op==="var"?
    n.name===baseSlot?fn.body:{...n,name:slots.get(n.name)}:args===undefined?n:{...n,args})[0];
  // The abstract product may have become a concrete constructor after
  // substituting the receiver's body. Reuse the exact total-observation
  // normalizer once more, but never erase a partial call's admission.
  if(compact){
    let partial=false;
    mapNativeExpressionGraph([body],n=>{partial||=isNativeInvocation(n);});
    if(!partial){
      const reduced=normalizeNativeTotalObservation(body,{maxWork:512});
      if(reduced!==body){
        const before=nativeExpressionGraphStats(encodeNativeExpressionGraph([body])),
          after=nativeExpressionGraphStats(encodeNativeExpressionGraph([reduced]));
        if(after.nodes<=before.nodes&&after.expandedNodes<=before.expandedNodes&&
          (after.nodes<before.nodes||after.expandedNodes<before.expandedNodes))return reduced;
      }
    }
  }
  return body;
}
// Publication knows the actual accepted implementation. Reconstruct the
// matching abstract witness rather than recertifying alternative orders
// that were already rejected during local search.
export function matchesAcceptedRestoration(recipe,target,options){
  if(!target.sourceFunction)return false;
  const body=restorationBody(recipe,target.sourceFunction,target,options);
  return !!body&&nativeExpressionObjectHash(body)===target.acceptedBodyHash;
}
export function instantiateRestorationRecipe(recipe,program,fn,target,options){
  const body=restorationBody(recipe,fn,target,options);
  if(!body||nativeExpressionObjectHash(body)===nativeExpressionObjectHash(fn.body))return;
  return {kind:"replace-expression",target:{function:fn.name,section:"body",path:[]},
    expectedNode:nativeNodeIdentity(program,fn.body),expression:program.schema===nativeGraphSchema?nativeExpressionTransport(body):body};
}
