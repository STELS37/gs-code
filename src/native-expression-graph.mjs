// Canonical, topologically ordered encoding of shared pure typed expressions.
// The graph is a storage/transport representation, not another expression
// language. Types and execution remain owned by the native frontend.
import {validateNativeExpression,evaluateNative} from "./native-language.mjs";
import {canonical,hashObject} from "./snapshot.mjs";
import {isNativeInvocation} from "./native-values.mjs";

import {nativeLazyOperators} from "./native-semantics.mjs";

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

export function encodeNativeExpressionGraph(roots){
  const nodes=[],byKey=new Map();
  const indices=mapNativeExpressionGraph(roots,(node,args)=>{
    const {args:children,...fields}=node;
    const value=Object.freeze({...fields,...(args===undefined?{}:{args:Object.freeze(args)})});
    const key=JSON.stringify(canonical(value));
    if(byKey.has(key))return byKey.get(key);
    const id=nodes.length;nodes.push(value);byKey.set(key,id);return id;
  });
  return Object.freeze({schema,nodes:Object.freeze(nodes),roots:Object.freeze(indices)});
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
export function nativeExpressionGraphHash(roots){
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
    const validated=validateNativeExpression({...n,args:n.args.map((a,i)=>({op:"var",type:a.type,name:"$"+i}))},local);
    return intern(validated,n.args);
  });
}
export function nativeExpressionTransport(node){
  const graph=encodeNativeExpressionGraph([node]);
  const stats=nativeExpressionGraphStats(graph);
  return stats.expandedBytes>2*stats.graphBytes?graph:node;
}

// Demand-driven and memoized for the current immutable binding environment.
// The canonical evaluator still owns all operators and lazy branch semantics.
function graphEvaluator(env,functions,calls){
  const values=new Map();
  const resolve=node=>{
    if(!values.has(node))throw new Error("GS missing evaluated graph child");
    return values.get(node);
  };
  // Demand stack, not recursive expansion. Only the selected conditional
  // branch and necessary short-circuit operand become live dependencies.
  return root=>{
    const stack=[{node:root,next:0}];
    while(stack.length){
      const frame=stack.at(-1),{node}=frame,args=node.args??[];
      if(values.has(node)){stack.pop();continue;}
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
    return resolve(root);
  };
}
export function evaluateNativeGraph(roots,env,functions=new Map(),calls=new Map()){
  return roots.map(graphEvaluator(env,functions,calls));
}
export function everyNativeGraph(roots,env,functions=new Map(),calls=new Map()){
  return roots.every(graphEvaluator(env,functions,calls));
}
