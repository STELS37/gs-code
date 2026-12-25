// Canonical, topologically ordered encoding of shared pure typed expressions.
// The graph is a storage/transport representation, not another expression
// language. Types and execution remain owned by the native frontend.
import {validateNativeExpression,evaluateNative,evaluateNativePolynomialPlan} from "./native-language.mjs";
import {nativePolynomialDemandPlan,createNativePolynomialAdmission,admitNativePolynomialOperand} from "./native-polynomial-demand.mjs";
import {canonical,hashObject,isCanonicalFragmentCache} from "./snapshot.mjs";
import {isNativeInvocation} from "./native-values.mjs";

import {nativeLazyOperators} from "./native-semantics.mjs";

import {nativeFunctions as graphKernel} from "../scripts/legacy-archive/generated/native-graph.mjs";

import {nativeResources,nativeResourceClient} from "./native-resources.mjs";

const schema="gs-code/native-expression-dag-v1";
const invalid=()=>{throw new Error("GS invalid native expression graph");};
const record=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&
  Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));

// Postorder over object identities, not over occurrences in the expanded tree.
// The callback receives already mapped children and may return any value.
export function mapNativeExpressionGraph(roots,visit,reuse){
  const values=new Map(),active=new Set();
  for(const root of roots){
    const stack=[[root,false]];
    while(stack.length){
      const [node,ready]=stack.pop();
      if(values.has(node))continue;
      if(reuse?.(node)){values.set(node,node);continue;}
      if(ready){
        values.set(node,visit(node,node.args?.map(child=>values.get(child))));
        active.delete(node);continue;
      }
      if(active.has(node))throw new Error("GS expression graph cycle");
      active.add(node);
      stack.push([node,true]);
      for(let i=(node.args?.length??0)-1;i>=0;i--)
        if(!values.has(node.args[i]))stack.push([node.args[i],false]);
    }
  }
  return roots.map(root=>values.get(root));
}
// Process-wide structural interning of compiler-owned typed nodes. The
// pool is weak: program lifetime, not a global history, owns expressions.
// Integer IDs name live child objects only; exact shallow keys avoid
// repeatedly hashing expanded expression trees or relying on hash equality.
const identities=new WeakMap(),invocationFree=new WeakSet(),pool=new Map();
let serial=0;
const reclaimed=new FinalizationRegistry(({key,ref})=>{
  if(pool.get(key)===ref)pool.delete(key);
});
function intern(node,args){
  if(identities.has(node)&&(!args||args.every((a,i)=>a===node.args[i])))return node;
  const {args:children,...fields}=node;
  const key=JSON.stringify(canonical({...fields,...(args===undefined?{}:{args:args.map(a=>identities.get(a))})}));
  let value=pool.get(key)?.deref();
  if(value)return value;
  value=Object.freeze({...fields,...(args===undefined?{}:{args:Object.freeze(args)})});
  identities.set(value,++serial);
  if(!isNativeInvocation(value)&&(args??[]).every(a=>invocationFree.has(a)))invocationFree.add(value);
  const ref=new WeakRef(value);pool.set(key,ref);reclaimed.register(value,{key,ref});
  return value;
}
// Source occurrences containing calls are retained for path-local proof
// annotations. The execution view can share even those nodes: it carries
// no assertion about which path admits a call.
export function shareNativeExpressionRoots(roots,{occurrences=false}={}){
  const reuse=occurrences?node=>invocationFree.has(node):node=>identities.has(node);
  if(roots.every(reuse))return roots;
  return mapNativeExpressionGraph(roots,(node,args)=>{
    if(occurrences&&(isNativeInvocation(node)||args?.some(a=>!invocationFree.has(a)))){
      return !args||args.every((a,i)=>a===node.args[i])?node:{...node,args};
    }
    return intern(node,args);
  },reuse);
}
// Proof-local congruence, deliberately separate from semantic identities.
// Only mathematical integer + and * may swap their two typed operands.
// Conditional children are opaque shared vertices: no path enumeration,
// distributive expansion, interval approximation or digest-based equality.
// Local exact keys make the decision independent of process-wide IDs.
export function nativeIntegerCommutativeCongruence(roots){
  const classes=new Map();let visited=0;
  const ids=mapNativeExpressionGraph(roots,(node,args)=>{
    visited++;
    const commutes=node.type==="int"&&(node.op==="add"||node.op==="mul")&&args?.length===2&&
      node.args.every(child=>child.type==="int");
    const children=commutes&&args[0]>args[1]?[args[1],args[0]]:args;
    const key=JSON.stringify(canonical(nativeExpressionObject(node,children)));
    let id=classes.get(key);
    if(id===undefined){id=classes.size;classes.set(key,id);}
    return id;
  });
  return Object.freeze({equivalent:ids.length>0&&ids.every(id=>id===ids[0]),vertices:classes.size,visited});
}

const objectHashes=new WeakMap();
export function nativeExpressionObject(node,children){
  const {args,...fields}=node;
  return {kind:"expression",...fields,...(children===undefined?{}:{children})};
}
// Hash unique vertices, not paths. Cache exclusively on immutable interned
// nodes; external objects can never supply their own validation provenance.
export function nativeExpressionObjectHash(root){
  const local=new WeakMap(),active=new Set(),stack=[[root,false]];
  const get=node=>local.get(node)??objectHashes.get(node);
  while(stack.length){
    const [node,ready]=stack.pop();
    if(get(node)!==undefined)continue;
    if(!node||typeof node!=="object"||Array.isArray(node))invalid();
    if(ready){
      const hash=hashObject(nativeExpressionObject(node,node.args?.map(get)));
      local.set(node,hash);
      if(identities.has(node))objectHashes.set(node,hash);
      active.delete(node);
      continue;
    }
    if(active.has(node))throw new Error("GS expression graph cycle");
    active.add(node);stack.push([node,true]);
    for(let i=(node.args?.length??0)-1;i>=0;i--)if(get(node.args[i])===undefined)
      stack.push([node.args[i],false]);
  }
  return get(root);
}

export function nativeExpressionReferenceStats(roots){
  const counts=new Map();
  const totals=mapNativeExpressionGraph(roots,(node,args)=>{
    counts.set(node,1);
    return (args??[]).reduce((sum,n)=>Math.min(Number.MAX_SAFE_INTEGER,sum+n),1);
  });
  return {uniqueNodes:counts.size,occurrences:totals.reduce((sum,n)=>Math.min(Number.MAX_SAFE_INTEGER,sum+n),0)};
}

// Keep optional wire receipts beside their owning graph. The source
// node keys are weak: graph lifetime does not retain a second source DAG.
const expressionGraphEncodings=new WeakMap();
export function nativeExpressionGraphEncodingStats(graph){
  const receipt=expressionGraphEncodings.get(graph);
  return receipt?{...receipt.stats}:undefined;
}
export function encodeNativeExpressionGraph(roots,{prior,fragmentCache}={}){
  if(fragmentCache!==undefined&&!isCanonicalFragmentCache(fragmentCache))invalid();
  const nodes=[],byKey=new Map(),old=fragmentCache?expressionGraphEncodings.get(prior):undefined,
    records=fragmentCache?new WeakMap():undefined;
  let encoded=0,reused=0;
  const indices=mapNativeExpressionGraph(roots,(node,args)=>{
    const cached=old?.records.get(node),previous=cached?.value.args;
    let value,key,immutable;
    if(cached&&(previous===undefined?args===undefined:
        args!==undefined&&previous.length===args.length&&previous.every((v,i)=>v===args[i]))){
      value=cached.value;key=cached.key;immutable=true;reused++;
      fragmentCache.remember(value);
    }else{
      const {args:children,...fields}=node;
      value=Object.freeze({...fields,...(args===undefined?{}:{args:Object.freeze(args)})});
      // The same compact canonical JSON acts as both the exact dedup
      // key and a retained input to the unchanged SHA-256 fingerprint.
      key=fragmentCache?.remember(value)??JSON.stringify(canonical(value));encoded++;
      immutable=fragmentCache?.immutable(node);
    }
    let id=byKey.get(key);
    if(id===undefined){id=nodes.length;nodes.push(value);byKey.set(key,id);}
    if(immutable)records.set(node,{key,value});
    return id;
  });
  const graph=nativeExpressionGraphEnvelope(nodes,indices);
  if(records)expressionGraphEncodings.set(graph,{records,stats:{wireRecordsEncoded:encoded,wireRecordsReused:reused}});
  return graph;
}
// Shared wire envelope for topologically ordered canonical projections.
export function nativeExpressionGraphEnvelope(nodes,roots){
  return Object.freeze({schema,nodes:Object.freeze(nodes),roots:Object.freeze(roots)});
}
export function nativeExpressionGraphStats(graph){
  const counts=[],depths=[],sizes=[],cap=Number.MAX_SAFE_INTEGER;
  for(const n of graph.nodes){
    let count=1,depth=0;
    let bytes=Buffer.byteLength(JSON.stringify(n.args===undefined?n:{...n,args:[]}))+
      Math.max(0,(n.args?.length??0)-1);
    for(const id of n.args??[]){
      count=Math.min(cap,count+counts[id]);depth=Math.max(depth,1+depths[id]);
      bytes=Math.min(cap,bytes+sizes[id]);
    }
    counts.push(count);depths.push(depth);sizes.push(bytes);
  }
  const sum=(values,initial=0)=>graph.roots.reduce((n,id)=>Math.min(cap,n+values[id]),initial);
  return {nodes:graph.nodes.length,expandedNodes:sum(counts),
    depth:graph.roots.reduce((n,id)=>Math.max(n,depths[id]),0),
    expandedBytes:sum(sizes,graph.roots.length+1),
    graphBytes:Buffer.byteLength(JSON.stringify(graph))};
}
// Wire graph identities differ from the recursive object hash and must
// retain their historical encoding. Most predicate requests hash one
// canonical root. Its immutable lifetime already owns the result, so
// avoid re-encoding the same DAG for every consumer. External mutable
// roots and multi-root ordering continue through the ordinary encoder.
const singleGraphHashes=new WeakMap();
export function nativeExpressionGraphHash(roots){
  if(roots.length===1&&identities.has(roots[0])){
    const root=roots[0],known=singleGraphHashes.get(root);
    if(known!==undefined)return known;
    const hash=hashObject(encodeNativeExpressionGraph(roots));
    singleGraphHashes.set(root,hash);return hash;
  }
  return hashObject(encodeNativeExpressionGraph(roots));
}
// The compiler's own encoder already establishes the reference order and
// types. Reconstruct one immutable object per canonical node, so even a
// previously expanded input tree becomes shared before execution.
export function shareEncodedNativeExpressionGraph(graph){
  const nodes=[];
  for(const n of graph.nodes){
    const {args,...fields}=n;
    nodes.push(intern(fields,args?.map(id=>nodes[id])));
  }
  return graph.roots.map(id=>nodes[id]);
}

// Decode references and shape once. Read-only goals then validate each
// operator locally; program edits instead validate the entire function in
// its real signature and call environment.
export function isNativeExpressionGraph(input){return input?.schema===schema;}
function readExpressionGraph(graph,visit){
  if(!record(graph,["schema","nodes","roots"])||!isNativeExpressionGraph(graph)||
    !Array.isArray(graph.nodes)||!Array.isArray(graph.roots)||!graph.roots.length)invalid();
  const nodes=[];
  const ref=(id,limit)=>Number.isSafeInteger(id)&&id>=0&&id<limit;
  for(const n of graph.nodes){
    if(!n||typeof n!=="object"||Array.isArray(n))invalid();
    if(Object.hasOwn(n,"args")){
      if(!record(n,isNativeInvocation(n)?["op","type","callee","args"]:["op","type","args"])||
        !Array.isArray(n.args)||!n.args.every(id=>ref(id,nodes.length)))invalid();
      nodes.push(visit({...n,args:n.args.map(id=>nodes[id])}));
    }else{
      if(!record(n,n.op==="literal"?["op","type","value"]:["op","type","name"])||
        !["literal","var"].includes(n.op))invalid();
      nodes.push(visit({...n}));
    }
  }
  if(!graph.roots.every(id=>ref(id,nodes.length)))invalid();
  return graph.roots.map(id=>nodes[id]);
}
export function unpackNativeExpressionGraph(graph){return readExpressionGraph(graph,n=>n);}
export function decodeNativeExpressionGraph(graph,bindings){
  return readExpressionGraph(graph,n=>{
    if(isNativeInvocation(n))throw new Error("GS function calls in contracts are not implemented in this fragment");
    if(!n.args)return validateNativeExpression(n,bindings);
    const local=new Map(n.args.map((a,i)=>["$"+i,a.type]));
    // Record labels are compile-time operands, never arbitrary dynamic
    // values. Keep them when checking the local node signature.
    const validated=validateNativeExpression({...n,args:n.args.map((a,i)=>
      n.op==="record"&&i%2===0||n.op==="field"&&i===1||n.op==="seq"&&i===0||n.op==="variant"&&i<2||["is_case","case_get"].includes(n.op)&&i===1?a:{op:"var",type:a.type,name:"$"+i})},local);
    const args=n.op==="record"?validated.args.map(a=>a.op==="var"?n.args[Number(a.name.slice(1))]:a):n.args;
    return intern(validated,args);
  });
}
export function nativeExpressionTransport(node){
  const graph=encodeNativeExpressionGraph([node]);
  const stats=nativeExpressionGraphStats(graph);
  return stats.expandedBytes>2*stats.graphBytes?graph:node;
}

// Compact indexed execution view. Canonical semantic nodes are shared,
// never copied into another IR. GS computes the CSR offsets and physical
// index widths. Typed buffers are private, so callers cannot mutate edges.
function packedIndices(values,maximum){
  const width=Number(graphKernel.graph_reference_width(BigInt(maximum)));
  const Storage=width===1?Uint8Array:width===2?Uint16Array:width===4?Uint32Array:Float64Array;
  return Storage.from(values,Number);
}
export function prepareNativeExpressionGraph(roots,{budget=Infinity,maxNodes=Infinity}={}){
  const nodes=[],degrees=[],references=[],exhausted=Symbol("packed topology budget");
  let rootIds;
  try{
    rootIds=mapNativeExpressionGraph(shareNativeExpressionRoots(roots),(node,args)=>{
      const id=nodes.length;
      // Stop speculative preparation if even the smallest packed index
      // would exceed the disposable working-set estimate.
      if(id>=maxNodes||9*(id+1)+references.length+(args?.length??0)+roots.length+1>budget)throw exhausted;
      nodes.push(node);degrees.push(BigInt(args?.length??0));
      for(const ref of args??[])references.push(ref);
      return id;
    });
  }catch(error){if(error===exhausted)return;throw error;}
  const offsets=packedIndices(graphKernel.graph_offsets(degrees),references.length);
  const edges=packedIndices(references,Math.max(0,nodes.length-1));
  const entries=packedIndices(rootIds,Math.max(0,nodes.length-1));
  const topologyBytes=offsets.byteLength+edges.byteLength+entries.byteLength;

  if(topologyBytes+8*nodes.length>budget)return;
  const stats=Object.freeze({nodes:nodes.length,edges:edges.length,roots:entries.length,
    offsetWidth:offsets.BYTES_PER_ELEMENT,referenceWidth:edges.BYTES_PER_ELEMENT,topologyBytes,
    estimatedBytes:topologyBytes+8*nodes.length});
  function evaluator(env,functions,calls){
    // Values and demand state are invocation-local. Only the read-only
    // topology survives execution, including exceptional or nested calls.
    const values=Array(nodes.length),ready=new Uint8Array(nodes.length),stack=[],next=[];
    let current;
    const resolve=(child,index)=>{
      const ordinal=index??nodes[current].args.indexOf(child);
      const id=edges[offsets[current]+ordinal];
      if(!ready[id])throw new Error("GS missing evaluated graph child");
      return values[id];
    };
    return id=>{
      let level=0;stack[0]=id;next[0]=0;
      while(level>=0){
        const vertex=stack[level];
        if(ready[vertex]){level--;continue;}
        const node=nodes[vertex],start=offsets[vertex],length=offsets[vertex+1]-start;
        if(next[level]<length){
          let index=next[level]++;
          if(index===1){
            const selection=nativeLazyOperators[node.op];
            if(selection){index=selection[values[edges[start]]?1:0];next[level]=length;}
          }
          const child=edges[start+index];
          if(!ready[child]){stack[++level]=child;next[level]=0;}
          continue;
        }
        current=vertex;values[vertex]=evaluateNative(node,env,functions,calls,resolve);
        ready[vertex]=1;level--;
      }
      return values[id];
    };
  }
  return Object.freeze({stats,
    evaluate(env,functions=new Map(),calls=new Map()){
      const run=evaluator(env,functions,calls);
      return Array.from(entries,run);
    },
    every(env,functions=new Map(),calls=new Map()){
      const run=evaluator(env,functions,calls);
      return entries.every(run);
    }
  });
}

// An inexpensive direct expression is useful when every local dependency
// is demanded on every branch. Reuse the language's lazy operator table
// to establish this fact; conditional-only dependencies stay on the
// ordinary demand stack. This plan is disposable execution metadata.
const bindingDemandPlans=new WeakMap();
function bindingDemandPlan(bindings){
  if(bindingDemandPlans.has(bindings))return bindingDemandPlans.get(bindings);
  const entries=[...bindings],direct=new Map(),intervals=new Map(),
    indices=new Map(entries.map(([name],i)=>[name,i])),variables=new Map(entries.map(([name,e])=>
      [name,Object.freeze({op:"var",type:e.type,name})]));
  const summaries=mapNativeExpressionGraph(entries.map(([,e])=>e),(node,children)=>{
    if(node.op==="var"&&variables.has(node.name)){
      const refs=new Set([node.name]);return {all:refs,must:refs,size:1};
    }
    if(!children?.length)return {all:new Set(),must:new Set(),size:1};
    const all=new Set(),must=new Set(),selection=nativeLazyOperators[node.op];
    let size=1;
    for(const child of children){size=Math.min(65,size+child.size);for(const name of child.all)all.add(name);}
    if(selection){
      for(const name of children[0].must)must.add(name);
      const left=children[selection[0]],right=children[selection[1]];
      for(const name of left.must)if(right.must.has(name))must.add(name);
    }else for(const child of children)for(const name of child.must)must.add(name);
    return {all,must,size};
  });
  entries.forEach(([name],i)=>{
    const {all,must,size}=summaries[i];
    if(size>64||all.size!==must.size)return;
    const dependencies=[...all];
    direct.set(name,dependencies.map(n=>variables.get(n)));
    // A contiguous topological interval can replace the individual
    // demand frames only if its entire coverage follows from required
    // dependencies. Unrelated intervening definitions are never forced.
    const ranges=dependencies.map(n=>intervals.get(n));
    if(ranges.some(r=>r===undefined))return;
    ranges.push([i,i]);ranges.sort((a,b)=>a[0]-b[0]);
    let end=ranges[0][1];
    for(let j=1;j<ranges.length;j++){
      if(ranges[j][0]>end+1)return;
      end=Math.max(end,ranges[j][1]);
    }
    intervals.set(name,[ranges[0][0],end]);
  });
  const plan={entries,direct,intervals,indices};
  bindingDemandPlans.set(bindings,plan);return plan;
}
// Demand-driven and memoized for the current immutable binding environment.
// The canonical evaluator still owns all operators and lazy branch semantics.
function graphEvaluator(env,functions,calls,metrics,bindings){
  const values=new Map(),localValues=bindings?new Map():undefined,
    bindingPlan=bindings?bindingDemandPlan(bindings):undefined;
  const localEnv=bindings?{get:name=>localValues.has(name)?localValues.get(name):env.get(name)}:undefined;
  let pending;
  if(bindingPlan?.intervals.size){
    pending=new Uint32Array(bindingPlan.entries.length+1);
    for(let i=0;i<pending.length;i++)pending[i]=i;
  }
  // Successor links skip already evaluated coordinates across overlapping
  // demanded intervals, without rescanning an established prefix.
  function missing(i){
    let root=i;while(pending[root]!==root)root=pending[root];
    while(pending[i]!==i){const next=pending[i];pending[i]=root;i=next;}
    return root;
  }
  function rememberLocal(name,value){
    localValues.set(name,value);
    if(pending){const index=bindingPlan.indices.get(name);pending[index]=missing(index+1);}
    if(metrics)metrics.bindingEvaluations=(metrics.bindingEvaluations??0)+1;
  }
  function evaluateInterval([start,end]){
    for(let i=missing(start);i<=end;i=missing(i)){
      const [name,definition]=bindingPlan.entries[i];
      if(!values.has(definition))values.set(definition,evaluateNative(definition,localEnv,functions,calls));
      rememberLocal(name,values.get(definition));
    }
  }
  const resolve=node=>{
    if(!values.has(node))throw new Error("GS missing evaluated graph child");
    return values.get(node);
  };
  // Demand stack, not recursive expansion. Only the selected conditional
  // branch and necessary short-circuit operand become live dependencies.
  return (root,completed)=>{
    const stack=[{node:root,next:0}];
    while(stack.length){
      const frame=stack.at(-1),{node}=frame,args=node.args??[];
      if(values.has(node)){stack.pop();continue;}
      // Compiler-owned local coordinates are definitions in this same
      // pure graph. Demand them with the existing stack, not a recursive
      // environment callback. Multiple observations share the value.
      const definition=node.op==="var"?bindings?.get(node.name):undefined;
      if(definition){
        if(!localValues.has(node.name)){
          const interval=bindingPlan.intervals.get(node.name);
          if(interval){evaluateInterval(interval);values.set(node,localValues.get(node.name));stack.pop();continue;}
          if(!values.has(definition)){
            const dependencies=bindingPlan.direct.get(node.name);
            if(dependencies){
              while(frame.next<dependencies.length&&localValues.has(dependencies[frame.next].name))frame.next++;
              if(frame.next<dependencies.length){stack.push({node:dependencies[frame.next],next:0});continue;}
              values.set(definition,evaluateNative(definition,localEnv,functions,calls));
            }else{stack.push({node:definition,next:0});continue;}
          }
          rememberLocal(node.name,resolve(definition));
        }
        values.set(node,localValues.get(node.name));stack.pop();continue;
      }
      if(frame.next===0&&!frame.plan){
        const plan=nativePolynomialDemandPlan(node,functions);
        if(plan){frame.plan=plan;frame.admission=createNativePolynomialAdmission();}
      }
      if(frame.plan){
        if(frame.next<frame.plan.operands.length){
          const operand=frame.plan.operands[frame.next];
          if(!values.has(operand))stack.push({node:operand,next:0});
          else{admitNativePolynomialOperand(frame.plan,frame.admission,resolve(operand));frame.next++;}
        }else{
          values.set(node,evaluateNativePolynomialPlan(frame.plan,frame.admission,functions,calls));stack.pop();
        }
        continue;
      }
      if(frame.next<args.length){
        const i=frame.next++;
        let child=args[i];
        if(i===1){
          const selection=nativeLazyOperators[node.op];
          if(selection){
            child=args[selection[resolve(args[0])?1:0]];
            frame.next=args.length;
          }
        }
        if(child!==undefined&&!values.has(child))stack.push({node:child,next:0});
        continue;
      }
      values.set(node,evaluateNative(node,env,functions,calls,resolve));
      stack.pop();
    }
    if(metrics)metrics.visited=values.size;
    if(typeof completed==="function")completed(root,values);
    return resolve(root);
  };
}
// A packed plan is a disposable execution view, not another authoritative
// graph. Only live, repeated, call-free roots are retained automatically.
// The reference path also remains available after resource eviction.
const hotGraphs=new WeakMap();

const medianTiming=xs=>{const ordered=xs.slice().sort((a,b)=>a-b),middle=ordered.length>>1;return (ordered[middle-1]+ordered[middle])/2;};
function hotGraphResult(root,env,functions,calls){
  if(!identities.has(root)||!invocationFree.has(root)||!root.args?.some(a=>a.args?.length))return;
  let entry=hotGraphs.get(root);
  if(!entry){entry={uses:0,plan:null,resource:null,baseline:0,reference:[],samples:[]};hotGraphs.set(root,entry);}
  if(entry.plan){
    const plan=entry.plan,started=performance.now();
    const result=entry.resource.run(()=>{
      const value=plan.evaluate(env,functions,calls);
      entry.resource.observe(Math.max(0,(entry.baseline-(performance.now()-started))*1e6));
      return value;
    });
    // Include lease overhead when checking whether the prepared path
    // actually pays off. Reconsider a loss rather than retaining it forever.
    if(entry.samples.length<8){
      entry.samples.push(performance.now()-started);
      if(entry.plan&&entry.samples.length===8&&medianTiming(entry.samples)>=entry.baseline*0.95){
        entry.plan=null;entry.uses=-32;entry.resource.update(0);
      }
    }
    return result;
  }
  if(++entry.uses<25)return;
  if(nativeResources.budget()===0){entry.uses=0;entry.reference.length=0;return;}
  const metrics={},started=performance.now(),value=graphEvaluator(env,functions,calls,metrics)(root);
  entry.reference.push(performance.now()-started);
  if(entry.reference.length<8)return [value];
  const baseline=medianTiming(entry.reference);
  entry.uses=0;entry.reference.length=0;
  if(metrics.visited>=128){
    const plan=prepareNativeExpressionGraph([root],{budget:nativeResources.budget(),maxNodes:metrics.visited*4});
    if(plan){
      entry.resource??=nativeResourceClient(nativeResources,"expression-execution-plan",()=>{
        entry.plan=null;entry.uses=0;return 0;
      },{atomic:true,retainHistory:true});
      entry.plan=plan;entry.baseline=baseline;entry.samples.length=0;
      entry.resource.run(()=>entry.resource.reserve(plan.stats.estimatedBytes));
    }
  }else entry.uses=-128;
  return [value];
}
export function createNativeBoundGraphEvaluator(env,bindings,metrics,functions=new Map()){
  return graphEvaluator(env,functions,new Map(),metrics,bindings);
}
export function evaluateNativeGraph(roots,env,functions=new Map(),calls=new Map(),completed){
  if(roots.length===1&&!completed){
    const packed=hotGraphResult(roots[0],env,functions,calls);
    if(packed)return packed;
  }
  const evaluate=graphEvaluator(env,functions,calls);
  return roots.map(root=>evaluate(root,completed));
}
export function everyNativeGraph(roots,env,functions=new Map(),calls=new Map()){
  return roots.every(graphEvaluator(env,functions,calls));
}
