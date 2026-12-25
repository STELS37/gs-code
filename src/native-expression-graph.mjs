import { validateNativeExpression, evaluateNative, evaluateNativePolynomialPlan } from './native-language.mjs';
import { canonical, hashObject, isCanonicalFragmentCache } from './snapshot.mjs';
import { isNativeInvocation } from './native-values.mjs';
import { nativeLazyOperators } from './native-semantics.mjs';
import { nativeFunctions as graphKernel } from '../scripts/legacy-archive/generated/native-graph.mjs';
import { nativeResources, nativeResourceClient } from './native-resources.mjs';
import { isNativeArithmeticRegion } from './native-polynomial.mjs';
import { synthesizeAdditiveMomentPlan, synthesizeVectorAdditiveMomentPlan, synthesizeJointAdditiveMomentPlan, translateNativeMoments } from './native-collection-opt.mjs';
import { countedFoldRecurrence, evaluateExactMatrixRows } from './native-recurrence-state.mjs';
import { isNativePersistentSequence, nativeSequenceAt, nativeSequenceValues, reduceNativeAlignedSequenceBlocks } from './native-persistent-sequence.mjs';

// Canonical, topologically ordered encoding of shared pure typed expressions.
// The graph is a storage/transport representation, not another expression
// language. Types and execution remain owned by the native frontend.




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

// --- Merged from src/native-expression-graph.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// One exact demand algebra for length-preserving polynomial producers.
// The source IR and eager operand order remain authoritative. A producer
// can be skipped only when its element transformation is total and the
// receiving transition has an independently established refinement.

const plans=new WeakMap();
const variable=(name,type="int")=>({op:"var",type,name});
const add=(a,b)=>({op:"add",type:"int",args:[a,b]});
const replace=(body,bindings)=>mapNativeExpressionGraph([body],(node,args)=>
  node.op==="var"?bindings.get(node.name)??node:args===undefined?node:{...node,args})[0];
const mapEligible=fn=>fn&&fn.requires.length===0&&fn.resultType==="int"&&
  fn.parameters.every(p=>p.type==="int")&&isNativeArithmeticRegion(fn.body);
const candidate=e=>(e.op==="fold"||e.op==="ints_len"||e.op==="ints_get")&&
  (e.args?.[0]?.op==="map_ints"||e.args?.[0]?.op==="ints_concat");

// Specialize only coefficient expressions. Neither the declaration,
// captures, nor the consumer belongs to the numerical moment identity.
export function specializeNativeMoments(fn,captures,seed,evaluateTerm){
  const scalar=typeof seed==="bigint",
    plan=scalar?synthesizeAdditiveMomentPlan(fn):Array.isArray(seed)?synthesizeVectorAdditiveMomentPlan(fn):undefined;
  if(!plan||!scalar&&seed.length!==plan.width)return;
  const names=fn.parameters.map(p=>p.name),env=new Map(names.map((name,i)=>[name,i<3?0n:captures[i-3]])),
    evaluate=e=>evaluateTerm(e,env);
  if(!plan.unitMultiplier){
    if(scalar){
      if(evaluate(plan.multiplier)!==1n)return;
    }else{
      const linear=evaluateExactMatrixRows(plan.matrix.slice(0,plan.width).map(row=>row.filter(([j])=>j!==plan.width)),
        [0n,0n,...captures]);
      if(!linear.every((row,i)=>row.length===1&&row[0][0]===i&&row[0][1]===1n))return;
    }
  }
  const families=new Map(),rows=[],compiled=scalar?[plan]:plan.rows;
  let coefficientCount=0;
  for(const row of compiled){
    const coefficients=[];
    for(const component of row.components){
      const coefficient=evaluate(component.coefficient);
      if(!coefficient)continue;
      const {valuePower:p,indexPower:q}=component;
      families.set(p,Math.max(families.get(p)??0,q));
      coefficients.push({p,q,coefficient});coefficientCount++;
    }
    rows.push({coefficients,prefix:row.prefix});
  }
  const separable=compiled.some(row=>row.prefix)&&!compiled.some(row=>row.components.some(c=>c.indexPower>0));
  return {families,coefficientCount,separable,vector:!scalar,
    result(moments,length){
      env.set(names[2],BigInt(length));
      try{
        const values=rows.map((row,i)=>{
          let total=(scalar?seed:seed[i])+(row.prefix?evaluate(row.prefix.numerator)/row.prefix.denominator:0n);
          for(const {p,q,coefficient} of row.coefficients)total+=coefficient*moments.get(p)[q];
          return total;
        });
        return scalar?values[0]:Object.freeze(values);
      }finally{env.set(names[2],0n);}
    }};
}
export function addNativeMomentPoint(moments,value,p,index,sign){
  let contribution=p===1?value:p===2?value*value:value**BigInt(p);
  if(sign!==1n)contribution*=sign;
  moments[0]+=contribution;
  if(moments.length===1)return;
  const coordinate=BigInt(index);
  for(let j=1;j<moments.length;j++){
    contribution*=coordinate;moments[j]+=contribution;
  }
}
export function evaluateNativeMoments(plan,source){
  const entries=[...plan.families].map(([p,degree])=>[p,Array(degree+1).fill(0n)]);
  if(entries.length){
    let index=0;
    for(const value of nativeSequenceValues(source)){
      for(const [p,total] of entries)addNativeMomentPoint(total,value,p,index,1n);
      index++;
    }
  }
  return plan.result(new Map(entries),source.length);
}

// Exact moments of an admitted immutable numeric source. The resource
// pool owns reconstructible summaries, not the input collection. Identity
// is a weak key and the summary key contains range and power; coefficients
// and the requesting computation do not belong to it.
const momentPools=new WeakMap();
let unaccountedMoments;
function momentCache(resources){
  let c=resources===false?unaccountedMoments:momentPools.get(resources);
  if(c)return c;
  c={ids:new WeakMap(),serial:0,entries:new Map(),bytes:0};
  c.client=nativeResourceClient(resources,"native-polynomial-moments",target=>{
    while(c.bytes>target&&c.entries.size){
      const key=c.entries.keys().next().value;
      c.bytes-=c.entries.get(key).bytes;c.entries.delete(key);
    }
    return c.bytes;
  });
  if(resources===false)unaccountedMoments=c;else momentPools.set(resources,c);
  return c;
}
// Specialize the shared partition over several independent numeric
// sources. Independent index terms retain their proved discrete prefix.
export function specializeNativeJointMoments(fn,evaluateTerm){
  const plan=synthesizeJointAdditiveMomentPlan(fn);
  if(!plan)return;
  const env=new Map(),families=new Map(),components=[];
  for(const component of plan.components){
    const coefficient=evaluateTerm(component.coefficient,env);
    if(!coefficient)continue;
    const key=JSON.stringify(component.powers),degree=component.indexPower,
      prior=families.get(key);
    if(!prior||prior.degree<degree)families.set(key,{powers:component.powers,degree});
    components.push({key,degree,coefficient});
  }
  return {families,coordinateCount:fn.parameters.length-2,
    result(moments,length){
      env.set(fn.parameters[1].name,BigInt(length));
      try{
        let value=plan.prefix?evaluateTerm(plan.prefix.numerator,env)/plan.prefix.denominator:0n;
        for(const {key,degree,coefficient} of components)value+=coefficient*moments.get(key)[degree];
        return value;
      }finally{env.clear();}
    }};
}

// All numerical requests use the same sparse monomial identity. Zero
// powers are absent. Factors are ordered by immutable source identity;
// aliases combine their powers. Reordering arguments therefore changes
// neither the cache entry nor its resource residency.
// Coordinate streams are exact affine maps of the logical row. Their
// physical first cell, stride and length identify numerical summaries;
// the caller's absolute index origin does not.
function momentPosition(f,row){return Number(f.intercept+BigInt(f.stride)*BigInt(row));}
function momentIdentity(cache,sources,origins,strides,powers,start,end){
  const factors=new Map();
  for(const [index,power] of powers){
    if(!power)continue;
    const source=sources[index],origin=origins[index],stride=end-start<=1?0:strides[index],
      intercept=BigInt(origin)-BigInt(start)*BigInt(stride);
    let id=cache.ids.get(source);
    if(id===undefined){id=++cache.serial;cache.ids.set(source,id);}
    const coordinate=id+":"+stride+":"+intercept,existing=factors.get(coordinate);
    if(existing)existing.power+=power;
    else factors.set(coordinate,{id,coordinate,source,origin,stride,intercept,power});
  }
  const ordered=[...factors.values()].sort((a,b)=>a.id-b.id||a.origin-b.origin||a.stride-b.stride);
  return {key:JSON.stringify([end-start,ordered.map(f=>[f.id,f.origin,f.stride,f.power])]),factors:ordered};
}

// Gather the demanded monomial families before scanning. An ordered
// boundary sweep shares overlapping ranges, including different local
// index origins. Each demanded source cell and each distinct power at
// that cell is read or computed once. Only finished summaries enter
// the resource-accounted cache.
// The exact numeric summaries of resident input blocks belong to the
// same bounded demand scope as all other derived values. Their identity
// contains only source node capabilities, relative views and powers.
// Neither a source revision, a coefficient, nor an absolute index is
// part of a block key. Translate the moment vector when joining blocks.
function residentMomentSegment(items,start,end,summary,metrics){
  const sources=[],origins=[],strides=[],indices=new Map(),demands=items.map(item=>{
    const factors=item.factors.map(f=>{
      if(!indices.has(f.coordinate)){
        indices.set(f.coordinate,sources.length);sources.push(f.source);origins.push(momentPosition(f,start));strides.push(f.stride);
      }
      return {column:indices.get(f.coordinate),power:f.power};
    });
    return {item,factors,columns:factors.map(f=>f.column),degree:item.degree};
  }),work={};
  function key(d,views,count){
    const factors=new Map();
    for(let i=0;i<views.length;i++){
      const v=views[i],id=summary.id(v.node),coordinate=id+":"+v.offset+":"+v.stride,
        prior=factors.get(coordinate);
      if(prior)prior.power+=d.factors[i].power;
      else factors.set(coordinate,{id,offset:v.offset,stride:v.stride,power:d.factors[i].power});
    }
    return "joint-moment-block:"+JSON.stringify([count,
      [...factors.values()].sort((a,b)=>a.id-b.id||a.offset-b.offset||a.stride-b.stride)
        .map(f=>[f.id,f.offset,f.stride,f.power])]);
  }
  const empty=d=>Array(d.degree+1).fill(0n);
  const results=reduceNativeAlignedSequenceBlocks(sources,start,end,demands,{
    empty,
    read(d,views,count){
      const value=summary.get(key(d,views,count));
      if(value?.length>d.degree)return value;
    },
    write(d,views,count,total){
      const k=key(d,views,count),prior=summary.get(k);
      if(prior?.length>=total.length)return;
      const bytes=64+total.reduce((n,v)=>n+32+Math.ceil(v.toString(16).length/2),0);
      if(!summary.put(k,Object.freeze(total),bytes)&&metrics)
        metrics.blockRetentionMisses=(metrics.blockRetentionMisses??0)+1;
    },
    block(missing,columns,count){
      // Share powers of the same source at each row across all missing
      // moment families. No intermediate input or output vector.
      const values=new Map(missing.map(d=>[d,empty(d)])),powerIds=new Map(),powers=[],row=new Map(),
        assignments=missing.map(d=>d.factors.map(f=>{
          const k=f.column+":"+f.power;
          if(!powerIds.has(k)){powerIds.set(k,powers.length);powers.push({...f});}
          return powerIds.get(k);
        }));
      for(let i=0;i<count;i++){
        for(const [c,v] of columns)row.set(c,v.values[v.offset+i*v.stride]);
        for(const f of powers){
          const x=row.get(f.column);
          f.value=f.power===1?x:f.power===2?x*x:x**BigInt(f.power);
        }
        const index=BigInt(i);
        for(let j=0;j<missing.length;j++){
          const d=missing[j],total=values.get(d),ids=assignments[j];
          let term=ids.length?powers[ids[0]].value:1n;
          for(let k=1;k<ids.length;k++)term*=powers[ids[k]].value;
          total[0]+=term;
          for(let q=1;q<total.length;q++){term*=index;total[q]+=term;}
        }
      }
      return values;
    },
    combine(d,left,right,cut){
      const shifted=translateNativeMoments(right.slice(0,d.degree+1),BigInt(cut));
      return shifted.map((v,i)=>v+left[i]);
    }
  },work,origins,strides);
  for(const d of demands){
    const item=d.item,total=translateNativeMoments(results.get(d).slice(0,d.degree+1),BigInt(start-item.start));
    for(let i=0;i<total.length;i++)item.total[i]+=total[i];
  }
  if(metrics){
    metrics.sourceReads+=work.sourceReads??0;
    for(const [from,to] of [["reusedBlocks","blockHits"],["reusedElements","blockReusedElements"],
      ["evaluatedBlocks","blockBuilds"],["evaluatedElements","blockEvaluatedRows"],["compositions","blockCompositions"]])
      metrics[to]=(metrics[to]??0)+(work[from]??0);
  }
}

// A constant coordinate belongs to the coefficient, not to the
// varying data family. The all-constant basis is the ordered sum of
// unit moments; use the existing exact translation law and binary
// composition instead of visiting every row.
function unitMomentVector(length,degree){
  let n=BigInt(length),size=1n,used=0n,total=Array(degree+1).fill(0n),
    block=[1n,...Array(degree).fill(0n)];
  while(n){
    if(n&1n){
      const shifted=translateNativeMoments(block,used);
      total=total.map((v,i)=>v+shifted[i]);used+=size;
    }
    n>>=1n;
    if(n){const shifted=translateNativeMoments(block,size);block=block.map((v,i)=>v+shifted[i]);size*=2n;}
  }
  return total;
}
const scaledMoments=(total,scale)=>scale===1n?total:Object.freeze(total.map(v=>scale*v));

export function evaluateNativeMomentBatch(requests,{resources=nativeResources,metrics,blockSummary}={}){
  if(!requests.length)return [];
  const cache=blockSummary?{ids:new WeakMap(),serial:0}:momentCache(resources),misses=new Map(),answers=[],
    constants=new WeakMap(),units=new Map();
  function fixed(source,index){
    let entries=constants.get(source);
    if(!entries){entries=new Map();constants.set(source,entries);}
    if(!entries.has(index)){
      entries.set(index,nativeSequenceAt(source,index));
      if(metrics){metrics.sourceReads++;metrics.constantReads=(metrics.constantReads??0)+1;}
    }
    return entries.get(index);
  }
  const hit=shared=>{
    if(metrics){metrics.momentHits++;if(shared)metrics.momentShares=(metrics.momentShares??0)+1;}
  };
  for(const {sources,start,end,families,origins=sources.map(()=>start),strides=sources.map(()=>1)} of requests){
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||
      origins.length!==sources.length||strides.length!==sources.length||
      sources.some((s,i)=>{
        if(!(Array.isArray(s)||blockSummary&&isNativePersistentSequence(s))||!Object.isFrozen(s)||
          !Number.isSafeInteger(origins[i])||!Number.isSafeInteger(strides[i]))return true;
        if(start===end)return false;
        const first=origins[i],last=BigInt(first)+BigInt(strides[i])*BigInt(end-start-1);
        return first<0||first>=s.length||last<0n||last>=BigInt(s.length);
      }))throw new Error("GS moments: expected admitted immutable source range");
    const values=new Map();answers.push(values);
    for(const [label,{powers,degree}] of families){
      let scale=1n;
      const varying=[];
      // A singleton has no varying coordinates either, but keeping its
      // normal one-cell identity lets existing numeric block summaries
      // share the same demand as a larger partition's boundary leaf.
      for(const [i,p] of powers){
        if(end-start>1&&strides[i]===0)scale*=fixed(sources[i],origins[i])**BigInt(p);
        else varying.push([i,p]);
      }
      if(varying.length!==powers.length&&metrics)metrics.constantFamilies=(metrics.constantFamilies??0)+1;
      if(start===end||scale===0n){values.set(label,Object.freeze(Array(degree+1).fill(0n)));continue;}
      if(!varying.length){
        const k=end-start+":"+degree;
        if(!units.has(k))units.set(k,Object.freeze(unitMomentVector(end-start,degree)));
        values.set(label,scaledMoments(units.get(k),scale));
        if(metrics)metrics.constantOnlyFamilies=(metrics.constantOnlyFamilies??0)+1;
        continue;
      }
      const {key,factors}=momentIdentity(cache,sources,origins,strides,varying,start,end),
        prior=cache.entries?.get(key);
      if(prior&&prior.total.length>degree){
        cache.entries.delete(key);cache.entries.set(key,prior);values.set(label,scaledMoments(prior.total,scale));hit(false);continue;
      }
      let item=misses.get(key);
      if(!item){
        item={key,factors,start,end,degree,outputs:[]};misses.set(key,item);
      }else{item.degree=Math.max(item.degree,degree);hit(true);}
      item.outputs.push([values,label,scale]);
    }
  }
  const events=new Map(),active=new Set();
  function event(index){
    if(!events.has(index))events.set(index,{add:[],remove:[]});
    return events.get(index);
  }
  for(const item of misses.values()){
    item.total=Array(item.degree+1).fill(0n);
    if(item.start<item.end){
      event(item.start).add.push(item);
      event(item.end).remove.push(item);
    }
  }
  const boundaries=[...events.keys()].sort((a,b)=>a-b);
  if(metrics&&boundaries.length)metrics.momentSweeps=(metrics.momentSweeps??0)+1;
  for(let at=0;at+1<boundaries.length;at++){
    const start=boundaries[at],end=boundaries[at+1],e=events.get(start);
    for(const item of e.remove)active.delete(item);
    for(const item of e.add)active.add(item);
    if(!active.size)continue;
    const items=[...active];
    if(blockSummary){
      residentMomentSegment(items,start,end,blockSummary,metrics);
      if(metrics){
        metrics.momentRows=(metrics.momentRows??0)+end-start;
        metrics.momentPasses=(metrics.momentPasses??0)+1;
      }
      continue;
    }
    const columns=new Map(),cells=[],powers=[],row=[];
    for(const item of items){
      item.indices=item.factors.map(f=>{
        if(!columns.has(f.coordinate)){
          columns.set(f.coordinate,{source:cells.length,exponents:new Map()});cells.push(f);
        }
        const c=columns.get(f.coordinate);
        if(!c.exponents.has(f.power)){
          c.exponents.set(f.power,powers.length);powers.push({source:c.source,power:f.power});
        }
        return c.exponents.get(f.power);
      });
    }
    if(cells.length===1&&powers.length===items.length&&items.every(item=>item.factors.length===1)){
      // Keep the lean univariate path when no power is duplicated.
      const {source,stride}=cells[0],origin=momentPosition(cells[0],start);
      for(let i=start;i<end;i++){
        const value=source[origin+(i-start)*stride];
        for(const item of items)addNativeMomentPoint(item.total,value,item.factors[0].power,i-item.start,1n);
      }
    }else{
      const origins=cells.map(f=>momentPosition(f,start));
      for(let i=start;i<end;i++){
        for(let c=0;c<cells.length;c++)row[c]=cells[c].source[origins[c]+(i-start)*cells[c].stride];
        for(const factor of powers){
          const value=row[factor.source],p=factor.power;
          factor.value=p===1?value:p===2?value*value:value**BigInt(p);
        }
        for(const item of items){
          let contribution=item.indices.length?powers[item.indices[0]].value:1n;
          for(let j=1;j<item.indices.length;j++)contribution*=powers[item.indices[j]].value;
          item.total[0]+=contribution;
          if(item.degree){
            const coordinate=BigInt(i-item.start);
            for(let q=1;q<item.total.length;q++){contribution*=coordinate;item.total[q]+=contribution;}
          }
        }
      }
    }
    if(metrics){
      metrics.sourceReads+=(end-start)*cells.length;
      metrics.momentRows=(metrics.momentRows??0)+end-start;
      metrics.momentPasses=(metrics.momentPasses??0)+1;
    }
  }
  if(metrics){
    metrics.momentBuilds+=misses.size;
    metrics.jointMomentBuilds=(metrics.jointMomentBuilds??0)+
      [...misses.values()].filter(item=>item.factors.length>1).length;
  }
  for(const {key,total,outputs} of misses.values()){
    if(blockSummary){
      const frozen=Object.freeze(total);
      for(const [values,label,scale] of outputs)values.set(label,scaledMoments(frozen,scale));
      continue;
    }
    const prior=cache.entries.get(key);
    if(prior){cache.entries.delete(key);cache.bytes-=prior.bytes;}
    const frozen=Object.freeze(total),bytes=96+key.length*2+total.reduce((n,v)=>n+32+Math.ceil(v.toString(16).length/2),0);
    while(cache.entries.size>=128){
      const oldest=cache.entries.keys().next().value;
      cache.bytes-=cache.entries.get(oldest).bytes;cache.entries.delete(oldest);
    }
    cache.entries.set(key,{total:frozen,bytes});cache.bytes+=bytes;
    for(const [values,label,scale] of outputs)values.set(label,scaledMoments(frozen,scale));
  }
  if(!blockSummary&&misses.size)cache.client.update(cache.bytes);
  return answers;
}
export function evaluateNativeMomentRange(plan,source,start=0,end=source.length,options){
  const families=new Map([...plan.families].map(([p,degree])=>[p,{powers:[[0,p]],degree}]));
  const [moments]=evaluateNativeMomentBatch([{sources:[source],start,end,families}],options);
  return plan.result(moments,end-start);
}

// Structural beta substitution of total pointwise producers. Each leaf
// has an independent origin in every enclosing map and in the fold.
// Origins are captures, not parts of the raw data-moment identity.
function segmentStep(segment,fold,foldCaptures){
  const a=variable("$acc",fold.resultType),v=variable("$value"),i=variable("$index"),
    parameters=[{name:a.name,type:a.type},{name:v.name,type:"int"},{name:i.name,type:"int"}],sources=[];
  function capture(source){
    const name="$c"+sources.length;parameters.push({name,type:"int"});sources.push(source);return variable(name);
  }
  const index=offsets=>offsets.length?add(i,capture({offsets})):i;
  let value=v;
  for(const {node,offsets} of segment.stages){
    const args=[value,index(offsets),...node.captures.map(operand=>capture({operand}))];
    value=replace(node.fn.body,new Map(node.fn.parameters.map((p,j)=>[p.name,args[j]])));
  }
  const args=[a,value,index(segment.offsets),...foldCaptures.map(operand=>capture({operand}))],
    [body]=shareNativeExpressionRoots([replace(fold.body,new Map(fold.parameters.map((p,j)=>[p.name,args[j]])))]);
  const step=Object.freeze({name:fold.name,parameters:Object.freeze(parameters.map(Object.freeze)),
    resultType:fold.resultType,requires:Object.freeze([]),ensures:Object.freeze([]),body,
    schema:"gs-code/native-execution-graph-v1",
    semanticHash:hashObject([parameters.map(p=>p.type),nativeExpressionObjectHash(body)])});
  const moments=fold.resultType==="int"?synthesizeAdditiveMomentPlan(step):synthesizeVectorAdditiveMomentPlan(step),
    counted=moments?undefined:countedFoldRecurrence(step);
  if(!moments&&!counted)return;
  return {step,sources,counted};
}
// After a stable filter prefix every length-preserving map and the
// receiving fold have the same ordinal. Reuse the existing composed
// segment certificate and its coefficient-independent moment basis.
// A weak declaration trie retains only symbolic compositions, never
// admitted values or sequence roots. Coefficient changes need no new
// polynomial certificate.
const ordinalStreamPlans=new WeakMap();
function ordinalStreamComposition(stages,fold,captures){
  const cacheable=Object.isFrozen(fold)&&stages.every(s=>Object.isFrozen(s.fn));
  let node;
  if(cacheable){
    if(!ordinalStreamPlans.has(fold))ordinalStreamPlans.set(fold,{next:new WeakMap()});
    node=ordinalStreamPlans.get(fold);
    for(const {fn} of stages){
      if(!node.next.has(fn))node.next.set(fn,{next:new WeakMap()});
      node=node.next.get(fn);
    }
    if(Object.hasOwn(node,"composed"))return node.composed;
  }
  let index=0;
  const admit=xs=>xs.map(()=>index++),
    segment={offsets:[],stages:stages.map(s=>({offsets:[],node:{fn:s.fn,captures:admit(s.captures)}}))},
    composed=segmentStep(segment,fold,admit(captures));
  if(node)node.composed=composed;
  return composed;
}
export function specializeNativeOrdinalStream(stages,fold,captures,seed,evaluateTerm){
  if(typeof seed!=="bigint"||!fold||fold.resultType!=="int"||fold.requires.length||
    fold.parameters.some(p=>p.type!=="int")||!isNativeArithmeticRegion(fold.body)||
    captures.length!==fold.parameters.length-3||captures.some(v=>typeof v!=="bigint")||
    stages.some(s=>!mapEligible(s.fn)||s.captures.length!==s.fn.parameters.length-2||
      s.captures.some(v=>typeof v!=="bigint")))return;
  const values=[...stages.flatMap(s=>s.captures),...captures],
    composed=ordinalStreamComposition(stages,fold,captures);
  if(!composed)return;
  const bound=composed.sources.map(s=>values[s.operand]),
    plan=specializeNativeMoments(composed.step,bound,seed,evaluateTerm);
  if(plan)return plan;
  // A wholly value-independent polynomial has only a discrete prefix,
  // not a numerical moment family. Retain the filtered cardinality.
  const recurrence=composed.counted;
  if(recurrence&&recurrence.schema!=="gs-code/affine-state-recurrence-v1"){
    return {families:new Map(),result(_moments,length){
      const env=new Map([[recurrence.parameters[recurrence.index],BigInt(length)],
        ...recurrence.parameters.slice(recurrence.index+1).map((name,i)=>[name,bound[i]])]);
      return seed+evaluateTerm(recurrence.numerator,env)/recurrence.denominator;
    }};
  }
}

export function nativePolynomialDemandPlan(expression,functions){
  if(!candidate(expression))return;
  const prior=plans.get(expression);
  if(prior&&prior.dependencies.every(([name,fn])=>functions.get(name)===fn))return prior.plan;
  const dependencies=[],lookup=name=>{const fn=functions.get(name);dependencies.push([name,fn]);return fn;};
  const operands=[],nodes=[],checkpoints=[],segments=[];
  let virtual=0,work=0,plan;
  const exhausted=Symbol("polynomial demand effort");
  function operand(expression){operands.push(expression);return operands.length-1;}
  function node(fields){
    const n={...fields,id:nodes.length};nodes.push(n);
    const at=operands.length-1;
    (checkpoints[at]??=[]).push(n);return n;
  }
  function producer(e){
    if(++work>64)throw exhausted;
    if(e.op==="map_ints"){
      const fn=lookup(e.callee);
      if(mapEligible(fn)){
        const input=producer(e.args[0]),captures=e.args.slice(1).map(operand);
        virtual++;return node({kind:"map",input,fn,captures});
      }
    }
    if(e.op==="ints_concat"){
      const left=producer(e.args[0]),right=producer(e.args[1]);
      virtual++;return node({kind:"concat",left,right});
    }
    return node({kind:"leaf",operand:operand(e)});
  }
  function collect(n,offsets=[],maps=[]){
    if(n.kind==="leaf"){
      segments.push({operand:n.operand,id:n.id,offsets,
        stages:maps.slice().reverse().map(({node,origin})=>({node,offsets:offsets.slice(origin)}))});
    }else if(n.kind==="map")collect(n.input,offsets,[...maps,{node:n,origin:offsets.length}]);
    else{collect(n.left,offsets,maps);collect(n.right,[...offsets,n.left.id],maps);}
  }
  try{
    const root=producer(expression.args[0]);
    if(virtual){
      collect(root);
      const tail=expression.args.slice(1).map(operand);
      if(expression.op==="fold"){
        const fn=lookup(expression.callee);
        if(fn&&fn.requires.length===0&&["int","ints"].includes(fn.resultType)&&
          fn.parameters.slice(1).every(p=>p.type==="int")){
          const composed=segments.map(segment=>segmentStep(segment,fn,tail.slice(1)));
          if(composed.every(Boolean))plan={op:expression.op,operands,checkpoints,segments,root:root.id,tail,composed};
        }
      }else plan={op:expression.op,operands,checkpoints,segments,root:root.id,tail};
    }
  }catch(error){if(error!==exhausted)throw error;}
  if(Object.isFrozen(expression))plans.set(expression,{dependencies,plan});
  return plan;
}
export function createNativePolynomialAdmission(){return {values:[],lengths:[],persistent:[]};}
export function admitNativePolynomialOperand(plan,admission,value){
  const {values,lengths,persistent}=admission,index=values.length;
  values.push(value);
  // Check each producer at the point where the original eager evaluator
  // would finish it. In particular a concat overflow cannot be reordered
  // past a later capture or fallback that may fail.
  for(const n of plan.checkpoints[index]??[]){
    if(n.kind==="leaf"){
      lengths[n.id]=value.length;persistent[n.id]=isNativePersistentSequence(value);
    }else if(n.kind==="map"){
      lengths[n.id]=lengths[n.input.id];persistent[n.id]=persistent[n.input.id]&&lengths[n.id]>=1024;
    }else{
      const a=lengths[n.left.id],b=lengths[n.right.id],p=persistent[n.left.id]||persistent[n.right.id];
      if(a+b>4294967295){
        if(p)throw new Error("GS persistent sequence: unrepresentable sequence length");
        throw new RangeError("Invalid array length");
      }
      lengths[n.id]=a+b;persistent[n.id]=p&&(a===0?persistent[n.right.id]:b===0?persistent[n.left.id]:true);
    }
  }
}
export function executeNativePolynomialDemand(plan,{values,lengths},runtime){
  const {evaluateTerm,evaluateStep,observe,moment,counted}=runtime,
    offset=ids=>ids.reduce((sum,id)=>sum+lengths[id],0),length=lengths[plan.root];
  // Length and point observations are sufficient for selection and every
  // origin. Do not observe or materialize any unselected mapped element.
  for(const segment of plan.segments)observe?.("ints_len",[values[segment.operand]]);
  if(plan.op==="ints_len")return BigInt(length);
  if(plan.op==="ints_get"){
    const [index,fallback]=plan.tail.map(i=>values[i]);
    if(index<0n||index>=BigInt(length))return fallback;
    const coordinate=Number(index);
    for(const segment of plan.segments){
      const local=coordinate-offset(segment.offsets);
      if(local<0||local>=lengths[segment.id])continue;
      const source=values[segment.operand];
      observe?.("ints_get",[source,BigInt(local),fallback]);
      let value=nativeSequenceAt(source,local);
      for(const {node,offsets} of segment.stages)value=evaluateStep(node.fn,
        [value,BigInt(local+offset(offsets)),...node.captures.map(i=>values[i])]);
      return value;
    }
    throw new Error("Invalid polynomial demand coordinate");
  }
  let seed=values[plan.tail[0]];
  for(let s=0;s<plan.segments.length;s++){
    const segment=plan.segments[s],source=values[segment.operand];
    if(!source.length)continue;
    const {step,sources,counted:recurrence}=plan.composed[s],
      captures=sources.map(c=>c.offsets?BigInt(offset(c.offsets)):values[c.operand]);
    observe?.("fold",[source,seed,...captures],step);
    if(recurrence){
      seed=counted(BigInt(source.length),seed,captures,recurrence,(a,i,...cs)=>evaluateStep(step,[a,0n,i,...cs]));
      continue;
    }
    const specialized=specializeNativeMoments(step,captures,seed,evaluateTerm);
    if(specialized){seed=moment?.(source,specialized)??evaluateNativeMoments(specialized,source);continue;}
    // A capture-specialized nonidentity multiplier or a mismatched
    // vector seed remains the exact composed step, including its first
    // shape-establishing transition. No materialized producer is needed.
    let i=0n;
    for(const value of nativeSequenceValues(source))seed=evaluateStep(step,[seed,value,i++,...captures]);
  }
  return seed;
}
