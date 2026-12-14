// Factor an exact result relation by learned, typed one-hole transitions.
// The relation graph is a search key; the implementation comes from the
// source experiment's body recipe and is verified in the receiving program.
import {hashObject} from "./snapshot.mjs";
import {nativeExactGoalResults} from "./native-language.mjs";
import {createNativeIntegerBasis} from "./native-polynomial.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,
  shareEncodedNativeExpressionGraph,nativeExpressionObjectHash} from "./native-expression-graph.mjs";

export const transitionBase="$base";
export const transitionSignature=fn=>hashObject([fn.parameters.map(p=>p.type),fn.resultType]);
const isBase=e=>e.op==="var"&&e.name===transitionBase;
export const transitionRoot=e=>e.op+":"+e.type+":"+(e.args?.length??0);
function exactRoots(goals){
  const out=[];
  for(const goal of goals){
    if(goal.domain!=="baseline")continue;
    const [guard,...post]=goal.graph?shareEncodedNativeExpressionGraph(goal.graph):[goal.when,...goal.ensures];
    if(guard.op!=="literal"||guard.value!==true)continue;
    for(const predicate of post)out.push(...nativeExactGoalResults(predicate));
  }
  return out;
}
function containsBefore(root){
  return mapNativeExpressionGraph([root],(e,children)=>
    e.op==="var"&&e.name==="before.result"||Boolean(children?.some(Boolean)))[0];
}
export function transitionFamilies(goals){
  const roots=exactRoots(goals).filter(e=>e.args?.length&&containsBefore(e));
  const keys=new Set(roots.map(transitionRoot));
  if(roots.some(isRingTransition))keys.add("integer-ring");
  return [...keys].sort();
}
export function relativeGoalTransitions(goals,fn){
  const names=new Map(fn.parameters.map((p,i)=>["arg."+p.name,"$"+i]));
  names.set("before.result",transitionBase);
  const result=new Map();
  for(const root of exactRoots(goals)){
    if(root.type!==fn.resultType||!root.args?.length||!containsBefore(root))continue;
    const [normalized]=mapNativeExpressionGraph([root],(e,args)=>{
      if(e.op==="var")return {...e,name:names.get(e.name)??e.name};
      return args===undefined?e:{...e,args};
    });
    const graph=encodeNativeExpressionGraph([normalized]),identity=hashObject(graph);
    result.set(identity,{identity,root:transitionRoot(normalized),graph});
  }
  return [...result.values()].sort((a,b)=>a.identity.localeCompare(b.identity));
}
// Longest path from the distinguished input. A real chain of two or more
// non-identity transitions cannot have a shorter path.
function depthIndex(root){
  const depths=new Map();
  mapNativeExpressionGraph([root],(e,args)=>{
    const depth=isBase(e)?0:(args??[]).reduce((d,n)=>n<0?d:Math.max(d,n+1),-1);
    depths.set(e,depth);return depth;
  });
  return depths;
}
export const transitionDepth=root=>depthIndex(root).get(root);
function sameFields(a,b){
  const {args:aa,...af}=a,{args:ba,...bf}=b;
  return (aa?.length??0)===(ba?.length??0)&&hashObject(af)===hashObject(bf);
}
// Structural matching over graph vertices, not expanded occurrences.
// Multiple references to the hole must bind to the same typed subgraph.
export function matchTransition(pattern,target,step=()=>true){
  if(isBase(pattern))return;
  const pairs=[[pattern,target]],seen=new Map();let binding,bindingHash;
  while(pairs.length){
    const [a,b]=pairs.pop();
    if(!step())return;
    if(a.type!==b.type)return;
    if(isBase(a)){
      const hash=nativeExpressionObjectHash(b);
      if(binding!==undefined&&hash!==bindingHash)return;
      binding=b;bindingHash=hash;continue;
    }
    let targets=seen.get(a);
    if(!targets)seen.set(a,targets=new Set());
    if(targets.has(b))continue;
    targets.add(b);
    if(!sameFields(a,b))return;
    for(let i=0;i<(a.args?.length??0);i++)pairs.push([a.args[i],b.args[i]]);
  }
  return binding;
}
// Each backward edge strictly reduces the goal graph to an existing
// descendant. Enumerate shortest chains first, sharing edge discovery
// across repeated subgoals, without generating forward permutations.
export function* factorTransitions(root,available,{step=()=>true,maxIterations=12}={}){
  if(maxIterations<2)return;
  const depths=depthIndex(root);
  if(depths.get(root)<2)return;
  const edges=new Map(),queue=[{root,depth:0,next:null}];
  for(let i=0;i<queue.length;i++){
    if(!step())return;
    const state=queue[i];
    if(isBase(state.root)){
      if(state.depth<2)continue;
      const chain=[];
      for(let p=state;p.next;p=p.next)chain.push(p.rule);
      yield chain;continue;
    }
    if(state.depth>=maxIterations)continue;
    const key=nativeExpressionObjectHash(state.root);
    let incoming=edges.get(key);
    if(!incoming){
      incoming=[];
      for(const rule of available(transitionRoot(state.root))){
        if(!step())return;
        const prefix=matchTransition(rule.pattern,state.root,step);
        if(prefix&&depths.get(prefix)>=0)incoming.push({prefix,rule});
      }
      edges.set(key,incoming);
    }
    for(const {prefix,rule} of incoming){
      if(!step())return;
      queue.push({root:prefix,depth:state.depth+1,next:state,rule});
    }
  }
}

// The same integer polynomial kernel used by the native compiler
// establishes equality of relative recipes for arbitrary base results and
// positional integer arguments. Unlike a source-specific proof, this
// identity is independent of the original function's contracts or body.
const ringOps=new Set(["neg","add","sub","mul"]),exhausted=Symbol("research polynomial work");
export function isRingTransition(root){
  return mapNativeExpressionGraph([root],(e,args)=>e.type==="int"&&(
    e.op==="var"||e.op==="literal"||ringOps.has(e.op)&&args.every(Boolean)))[0];
}
const termKey=powers=>powers.join(",");
const compare=(a,b)=>a<b?-1:a>b?1:0;
function affine(scale,offset){
  const ordered=offset.filter(t=>t.coefficient!==0n).sort((a,b)=>compare(termKey(a.powers),termKey(b.powers)));
  return {scale,offset:ordered,key:scale+";"+ordered.map(t=>termKey(t.powers)+"="+t.coefficient).join(";")};
}
const identityAffine=affine(1n,[]);
export function affineTransition(root,fn,step=()=>true){
  if(!isRingTransition(root))return;
  const names=[transitionBase,...fn.parameters.map((p,i)=>"$"+i)];
  const allowed=new Set([transitionBase,...fn.parameters.flatMap((p,i)=>p.type==="int"?["$"+i]:[])]);
  let valid=true;
  mapNativeExpressionGraph([root],e=>{if(e.op==="var"&&!allowed.has(e.name))valid=false;});
  if(!valid)return;
  const tick=(n=1)=>{if(!step(n))throw exhausted;};
  try{
    const basis=createNativeIntegerBasis(names,tick),terms=basis.terms(basis.normalForm(root));
    let scale=0n;const offset=[];
    for(const term of terms){
      tick();
      if(term.powers[0]===0){
        if(term.powers.length!==2||term.powers[1]!==1)return;
        scale=term.coefficient;
      }else offset.push(term);
    }
    if(scale===0n)return; // no inverse in the integer-affine monoid
    const result=affine(scale,offset);
    return result;
  }catch(error){
    if(error===exhausted||error instanceof RangeError)return;
    throw error;
  }
}
function coefficientWork(n){return 1+Math.ceil((n<0n?-n:n).toString(2).length/64);}
// Find P such that suffix(P(B)) equals the requested map, using exact
// coefficient division. No rounding, sampling or rational approximation.
function affinePrefix(goal,suffix,step){
  const a=suffix.scale;
  if(!step(coefficientWork(goal.scale)+coefficientWork(a))||goal.scale%a!==0n)return;
  const terms=new Map();
  for(const [sign,offset] of [[1n,goal.offset],[-1n,suffix.offset]])for(const {powers,coefficient} of offset){
    if(!step(powers.length+coefficientWork(coefficient)))return;
    const key=termKey(powers),old=terms.get(key);
    terms.set(key,{powers,coefficient:(old?.coefficient??0n)+sign*coefficient});
  }
  const offset=[];
  for(const term of terms.values()){
    if(!step(coefficientWork(term.coefficient)+coefficientWork(a))||term.coefficient%a!==0n)return;
    offset.push({powers:term.powers,coefficient:term.coefficient/a});
  }
  return affine(goal.scale/a,offset);
}
// Backward factorization over canonical affine relations. Reuse an
// inversion result for a repeated state, keep ordered alternative
// implementations, and avoid cycles along each path. The existing
// topology/iteration budgets bound exploration of the infinite monoid.
export function* factorAffineTransitions(goal,rules,{step=()=>true,maxIterations=12}={}){
  if(!goal||goal.key===identityAffine.key)return;
  const edges=new Map(),queue=[{goal,depth:0,next:null}];
  for(let i=0;i<queue.length;i++){
    if(!step())return;
    const state=queue[i];
    if(state.goal.key===identityAffine.key){
      const chain=[];
      for(let p=state;p.next;p=p.next)chain.push(p.rule);
      yield chain;continue;
    }
    if(state.depth>=maxIterations)continue;
    let incoming=edges.get(state.goal.key);
    if(!incoming){
      incoming=[];
      for(const rule of rules){
        const prefix=affinePrefix(state.goal,rule.affine,step);
        if(prefix&&prefix.key!==state.goal.key)incoming.push({prefix,rule});
      }
      edges.set(state.goal.key,incoming);
    }
    for(const {prefix,rule} of incoming){
      if(!step())return;
      let cycle=false;
      for(let p=state;p;p=p.next)if(p.goal.key===prefix.key){cycle=true;break;}
      if(!cycle)queue.push({goal:prefix,depth:state.depth+1,next:state,rule});
    }
  }
}
