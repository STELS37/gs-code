// Parametric recipes are derived, not assumed from one successful example.
// Abstract equal integer constants in a learned exact result relation and
// its implementation, then establish the entire symbolic identity using the
// same exact integer polynomial kernel as the compiler. A coincidental
// equality for the original constants cannot certify this recipe.
import {hashObject} from "./snapshot.mjs";
import {createNativeIntegerBasis} from "./native-polynomial.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,
  shareEncodedNativeExpressionGraph,nativeExpressionObjectHash,decodeNativeExpressionGraph} from "./native-expression-graph.mjs";
import {isRingTransition,transitionSignature,transitionRoot} from "./evolution-chain.mjs";
import {instantiateChainedRecipe,compileGeneralizedRecipe} from "./evolution-generalize.mjs";

const schema="gs-code/evolution-parametric-transition-v1",prefix="$parameter";
const exhausted=Symbol("parametric polynomial work");
const compare=(a,b)=>a<b?-1:a>b?1:0;
const identityOf=({signature,pattern,template})=>hashObject([schema,signature,pattern,template]);

// The proof concerns the abstract return computation, for every integer
// value of the base, positional arguments and all independent parameters.
// Contracts, definedness of the receiving computation and collateral
// behavior remain obligations of the ordinary local program verifier.
export function verifyParametricTransition(recipe){
  if(recipe?.schema!==schema||recipe.identity!==identityOf(recipe))return false;
  // Received identities are untrusted typed graphs, not internal shared
  // expression objects. Validate node shape, edges, arity and canonical
  // integer literals before asking the polynomial kernel.
  let pattern,body;
  try{
    const bindings=new Map();
    for(const graph of [recipe.pattern,recipe.template]){
      if(graph?.roots?.length!==1||!Array.isArray(graph.nodes))return false;
      for(const node of graph.nodes)if(node.op==="var")bindings.set(node.name,"int");
    }
    [pattern]=decodeNativeExpressionGraph(recipe.pattern,bindings);
    [body]=decodeNativeExpressionGraph(recipe.template,bindings);
  }catch{return false;}
  if(!isRingTransition(pattern)||!isRingTransition(body)||
    recipe.root!==undefined&&recipe.root!==transitionRoot(pattern)||
    hashObject(encodeNativeExpressionGraph([pattern]))!==hashObject(recipe.pattern)||
    hashObject(encodeNativeExpressionGraph([body]))!==hashObject(recipe.template))return false;
  const names=new Set(),slots=new Set(),used=new Set();
  mapNativeExpressionGraph([pattern],node=>{
    if(node.op==="var"){names.add(node.name);if(node.name.startsWith(prefix))slots.add(node.name);}
  });
  mapNativeExpressionGraph([body],node=>{
    if(node.op==="var"){names.add(node.name);if(node.name.startsWith(prefix))used.add(node.name);}
  });
  if((slots.size>0&&!used.size)||[...used].some(name=>!slots.has(name))||
    slots.size!==recipe.parameters||[...slots].some((_,i)=>!slots.has(prefix+i))||
    [...names].some(name=>name!=="$base"&&!/^\$\d+$/.test(name)&&!slots.has(name)))return false;
  let work=0;
  const tick=(n=1)=>{if(!Number.isSafeInteger(n)||n<0||(work+=n)>100000)throw exhausted;};
  try{
    const basis=createNativeIntegerBasis([...names].sort(compare),tick);
    return basis.normalForm(pattern)===basis.normalForm(body);
  }catch(error){if(error===exhausted||error instanceof RangeError)return false;throw error;}
}

function* parametricTransitionAlternatives(generalized,{includeFixed=false}={}){
  for(const role of generalized?.roles??[]){
    if(!role.relative||!role.template)continue;
    const [body]=shareEncodedNativeExpressionGraph(role.template);
    if(!isRingTransition(body))continue;
    for(const relation of role.transitions??[]){
      const [pattern]=shareEncodedNativeExpressionGraph(relation.graph);
      if(!isRingTransition(pattern))continue;
      // Topological canonical order, independent of the literal's spelling
      // or magnitude. Equal source values bind to the same parameter.
      const slots=new Map();
      for(const node of relation.graph.nodes)if(node.op==="literal"&&node.type==="int"&&!slots.has(node.value))
        slots.set(node.value,prefix+slots.size);
      if(!slots.size&&!includeFixed)continue;
      const abstract=root=>mapNativeExpressionGraph([root],(node,args)=>
        node.op==="literal"&&node.type==="int"&&slots.has(node.value)?
          {op:"var",type:"int",name:slots.get(node.value)}:
          args===undefined?node:{...node,args})[0];
      const value={schema,signature:role.signature,pattern:encodeNativeExpressionGraph([abstract(pattern)]),
        template:encodeNativeExpressionGraph([abstract(body)]),parameters:slots.size};
      value.identity=identityOf(value);
      const provenance={sourceRole:role.role,sourceRelation:relation.identity,root:relation.root};
      const alternatives=[{...value,...provenance}];
      if(includeFixed&&slots.size){
        // A fixed relation can still be universally valid in the base
        // and arguments even when abstracting equal literals is invalid.
        const fixed={schema,signature:role.signature,pattern:relation.graph,template:role.template,parameters:0};
        fixed.identity=identityOf(fixed);
        alternatives.push({...fixed,...provenance});
      }
      yield alternatives;
    }
  }
}
export function compileParametricTransitions(generalized,certify=verifyParametricTransition,options={}){
  const results=[];
  for(const alternatives of parametricTransitionAlternatives(generalized,options)){
    const selected=alternatives.find(recipe=>certify(recipe));
    if(selected)results.push(selected);
  }
  return results;
}

// The durable learned value contains only the abstract mathematical
// transformation. Neither project identity, concrete program nor source
// task provenance enters its content identity.
export function learnedTransitionBody(recipe){
  const {schema,identity,signature,pattern,template,parameters}=recipe;
  return {schema,identity,signature,pattern,template,parameters,
    root:transitionRoot(shareEncodedNativeExpressionGraph(pattern)[0])};
}
export function* acceptedTransitionAlternatives(before,after,goals){
  const old=new Map(before.functions.map(fn=>[fn.name,fn])),next=new Map(after.functions.map(fn=>[fn.name,fn]));
  const groups=new Map();
  for(const goal of goals){
    if(!groups.has(goal.function))groups.set(goal.function,[]);
    groups.get(goal.function).push(goal);
  }
  for(const [name,list] of groups){
    const a=old.get(name),b=next.get(name);
    if(!a||!b||transitionSignature(a)!==transitionSignature(b)||
      a.parameters.some((p,i)=>p.name!==b.parameters[i].name)||
      nativeExpressionObjectHash(a.body)===nativeExpressionObjectHash(b.body))continue;
    // Only the goal role is relevant. Its captured base is abstracted
    // by the existing generalizer; residual invocations cannot enter an
    // integer-ring identity. Unrelated committed edits are not copied.
    const generalized=compileGeneralizedRecipe({functions:[a]},{functions:[b]},list,
      {operations:[{target:{function:name,section:"body",path:[]}}]});
    for(const alternatives of parametricTransitionAlternatives(generalized,{includeFixed:true}))
      yield alternatives.map(learnedTransitionBody);
  }
}

// Match the pattern DAG to a receiving exact relation without expanding
// its occurrences. Each typed parameter can bind an arbitrary pure
// integer-ring expression, not just another integer literal. Repeated
// occurrences must bind identically; no fitting against sample values.
function bindParameters(pattern,target){
  const pending=[[pattern,target]],seen=new Map(),bindings=new Map();
  let work=0;
  while(pending.length){
    if(++work>100000)return;
    const [a,b]=pending.pop();
    if(a.type!==b.type)return;
    if(a.op==="var"&&a.name.startsWith(prefix)){
      const hash=nativeExpressionObjectHash(b),prior=bindings.get(a.name);
      if(prior&&prior.hash!==hash)return;
      bindings.set(a.name,{root:b,hash});continue;
    }
    let targets=seen.get(a);
    if(!targets)seen.set(a,targets=new Set());
    if(targets.has(b))continue;
    targets.add(b);
    if(a.op!==b.op||a.name!==b.name||a.value!==b.value||(a.args?.length??0)!==(b.args?.length??0))return;
    for(let i=0;i<(a.args?.length??0);i++)pending.push([a.args[i],b.args[i]]);
  }
  return bindings;
}
export function instantiateParametricTransition(recipe,program,fn,target){
  if(recipe.signature!==transitionSignature(fn)||recipe.root!==target.root)return;
  const [root]=shareEncodedNativeExpressionGraph(target.graph);
  if(!isRingTransition(root))return;
  const [pattern]=shareEncodedNativeExpressionGraph(recipe.pattern),
    bindings=bindParameters(pattern,root);
  if(!bindings||bindings.size!==recipe.parameters)return;
  const [body]=mapNativeExpressionGraph(shareEncodedNativeExpressionGraph(recipe.template),(node,args)=>
    node.op==="var"&&node.name.startsWith(prefix)?bindings.get(node.name).root:
      args===undefined?node:{...node,args});
  const bound=encodeNativeExpressionGraph([body]);
  const result=instantiateChainedRecipe({template:bound,signature:recipe.signature,role:recipe.identity,relative:true},program,fn);
  if(!result)return;
  return {...result,parametric:{identity:recipe.identity,
    ...(recipe.sourceRole?{sourceRole:recipe.sourceRole,sourceRelation:recipe.sourceRelation}:{}),
    parameters:recipe.parameters,proof:"integer-ring",binding:hashObject([...bindings].sort(([a],[b])=>compare(a,b)).map(([name,value])=>[name,value.hash]))}};
}
