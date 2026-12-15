// Discover a private fixed-length execution region in ordinary GS code.
// This is an execution alternative, not a new source type or a separate
// language. The mathematical array stays immutable; failed physical
// projections are discarded in their entirety before reference execution.
import {nativeFunctionTotal,nativeDependencies,nativeArguments,NativeArgumentError} from "./native-language.mjs";
import {compileNativeRecordBuffer,nativeOwnedScalarCut} from "./native-record-buffer.mjs";
import {nativeSequenceBuilderPlan} from "./native-append.mjs";
import {nativeResources,nativeResourceClient,reserveNativeWorkspace} from "./native-resources.mjs";

const SAFE=9007199254740991n,U32=4294967295n,S32_MIN=-2147483648n,S32_MAX=2147483647n;
const programs=new WeakMap();
const formats=Object.freeze({
  s32:{bytes:4,min:S32_MIN,max:S32_MAX,Array:Int32Array},
  u32:{bytes:4,min:0n,max:U32,Array:Uint32Array},
  safe64:{bytes:8,min:-SAFE,max:SAFE,Array:BigInt64Array}
});
const scalarDomain=(minimum,maximum=minimum)=>{
  for(const [lo,hi] of [[0n,255n],[-128n,127n],[0n,65535n],[-32768n,32767n],
    [0n,S32_MAX],[S32_MIN,S32_MAX],[0n,U32],[0n,SAFE],[-SAFE,SAFE]])
    if(minimum>=lo&&maximum<=hi)return [lo,hi];
};
function regionPlan(program,fn,functions){
  let cache=programs.get(program);
  if(!cache){cache=new Map();programs.set(program,cache);}
  if(cache.has(fn.name))return cache.get(fn.name);
  const array=fn.parameters.filter(p=>p.type==="ints");
  if(!["int","bool","ints"].includes(fn.resultType)||array.length!==1||
    fn.parameters.some(p=>!["ints","int","bool"].includes(p.type))||
    !nativeFunctionTotal(program,fn.name)){
    cache.set(fn.name,null);return;
  }
  const cut=fn.resultType==="ints"?undefined:nativeOwnedScalarCut(fn);
  if(fn.resultType!=="ints"&&!cut){cache.set(fn.name,null);return;}
  // Follow ordinary call edges, including wrappers around loops. Keep
  // loop-count observations as expressions in the root's parameters.
  // Counts which cannot be resolved cheaply are a cost uncertainty,
  // never a reason to alter the program's semantics.
  const loops=[],pending=[{fn:cut?{...fn,body:cut.producer}:fn,bindings:new Map(fn.parameters.map(p=>[p.name,{op:"var",name:p.name}]))}];
  let inspected=0;
  function resolve(e,bindings){
    return e?.op==="literal"?e:e?.op==="var"?bindings.get(e.name):undefined;
  }
  while(pending.length&&inspected<512){
    const {fn:current,bindings}=pending.pop(),seen=new Set(),nodes=[current.body];
    while(nodes.length&&++inspected<512){
      const e=nodes.pop();if(seen.has(e))continue;seen.add(e);
      if(e.op==="iterate"&&e.type==="ints"){
        const count=resolve(e.args[0],bindings);
        if(count)loops.push({count,simple:!!nativeSequenceBuilderPlan(functions.get(e.callee))?.inline});
      }
      if(e.op==="call"&&e.type==="ints"){
        const f=functions.get(e.callee);
        pending.push({fn:f,bindings:new Map(f.parameters.map((p,i)=>[p.name,resolve(e.args[i],bindings)]))});
      }
      nodes.push(...(e.args??[]));
    }
  }
  if(!loops.length){cache.set(fn.name,null);return;}
  const allowed=new Set(["var","literal","call","iterate","if","and","or","not",
    "ints_set","ints_get","ints_len","add","sub","mul","neg","eq","ne","lt","lte","gt","gte"]);
  const seenFns=new Set(),todo=[fn.name];
  while(todo.length){
    const name=todo.pop();if(seenFns.has(name))continue;seenFns.add(name);
    const f=functions.get(name);
    if(!f||f.requires.length||f.parameters.filter(p=>p.type==="ints").length>1||
      f.parameters.some(p=>!["int","bool","ints"].includes(p.type))||
      !["int","bool","ints"].includes(f.resultType)){cache.set(fn.name,null);return;}
    todo.push(...nativeDependencies(f));
    const seen=new Set(),nodes=[f.body];
    while(nodes.length){
      const e=nodes.pop();if(seen.has(e))continue;seen.add(e);
      if(!allowed.has(e.op)){cache.set(fn.name,null);return;}
      nodes.push(...(e.args??[]));
    }
  }
  const plan={array:array[0].name,cut,loops,pools:new WeakMap(),unaccounted:null};
  cache.set(fn.name,plan);return plan;
}
function workFor(plan,env,length){
  let iterations=0n,copies=0n;
  for(const {count,simple} of plan.loops){
    const n=count.op==="literal"?BigInt(count.value):env.get(count.name);
    if(typeof n!=="bigint"||n<=0n)continue;
    iterations+=n;
    if(!simple)copies+=n*BigInt(length);
  }
  // A small edit should remain a small edit. Complex updates eliminate
  // repeated full-array copying; even simple private builders can use
  // the machine route for sufficiently large recurrence workloads.
  return {iterations,copies,worthwhile:iterations>=2048n||copies>=131072n&&iterations>=64n};
}
function cacheFor(plan,resources){
  if(resources===false)return plan.unaccounted??=( {variants:new Map(),bytes:0,client:null} );
  let cache=plan.pools.get(resources);
  if(!cache){cache={variants:new Map(),bytes:0,client:null};plan.pools.set(resources,cache);}
  return cache;
}
function getVariant(program,cache,kind,projection,resources){
  const key=kind+":"+JSON.stringify(projection,(_,v)=>typeof v==="bigint"?String(v):v);
  const known=cache.variants.get(key);
  if(known){cache.variants.delete(key);cache.variants.set(key,known);return {...known,cached:true};}
  // Compile one canonical closed region; the existing physical compiler
  // verifies ownership, exact machine ranges and storage representation.
  const started=process.hrtime.bigint();
  let variant;
  try{
    const code=compileNativeRecordBuffer(program,{
      fields:[{base:0,stride:formats[kind].bytes,offset:0,kind}],
      ...projection,wordABI:true
    });
    variant={module:new WebAssembly.Module(code.bytes),signatures:code.wordSignatures,
      bytes:code.bytes.byteLength,compileNs:Number(process.hrtime.bigint()-started)};
  }catch(error){
    if(!String(error.message).startsWith("GS record buffer: ")&&!(error instanceof WebAssembly.CompileError))throw error;
    variant={unsupported:true,bytes:0,compileNs:Number(process.hrtime.bigint()-started)};
  }
  // The program's lifetime owns this cache. A resource client can evict
  // the entire set or individual old variants without losing any state.
  if(!cache.client)cache.client=nativeResourceClient(resources,"native-owned-regions",target=>{
    while(cache.bytes>target&&cache.variants.size){
      const k=cache.variants.keys().next().value,v=cache.variants.get(k);
      cache.variants.delete(k);cache.bytes-=v.bytes;
    }
    return cache.bytes;
  });
  // Avoid retaining a large collection of specialized argument boxes.
  while(cache.variants.size>=6){
    const k=cache.variants.keys().next().value,v=cache.variants.get(k);
    cache.variants.delete(k);cache.bytes-=v.bytes;
  }
  cache.variants.set(key,variant);cache.bytes+=variant.bytes;
  cache.client.update(cache.bytes);
  return {...variant,cached:false};
}
// Every projection owns exactly one temporary, admitted region. Failed
// narrow or wide projections publish neither a collection nor a scalar.
function withPhysicalRegion(program,plan,input,work,projection,resources,execute){
  let lo=0n,hi=0n;
  for(const v of input){
    if(typeof v!=="bigint"||v< -SAFE||v>SAFE)return;
    if(v<lo)lo=v;if(v>hi)hi=v;
  }
  const narrow=lo>=S32_MIN&&hi<=S32_MAX?"s32":lo>=0n&&hi<=U32?"u32":"safe64";
  for(const kind of narrow==="safe64"?[narrow]:[narrow,"safe64"]){
    const format=formats[kind],bytes=input.length*format.bytes,pages=Math.ceil(bytes/65536);
    if(!Number.isSafeInteger(bytes)||bytes>4294967296)continue;
    const reservation=reserveNativeWorkspace(resources,"native-owned-sequence-workspace",pages*65536);
    if(reservation.status!=="reserved")continue;
    try{
      const variant=getVariant(program,cacheFor(plan,resources),kind,projection,resources);
      if(variant.unsupported)continue;
      const memory=new WebAssembly.Memory({initial:pages,maximum:pages}),view=new format.Array(memory.buffer,0,input.length);
      if(kind==="safe64")for(let i=0;i<input.length;i++)view[i]=input[i];
      else for(let i=0;i<input.length;i++)view[i]=Number(input[i]);
      const exports=new WebAssembly.Instance(variant.module,{env:{memory}}).exports;
      const result=execute(exports,variant.signatures,view);
      return {value:result.value,execution:{
        schema:"gs-code/native-owned-region-v1",backend:"wasm",format:kind,
        records:input.length,bytes,materializedElements:result.materializedElements,
        iterations:work.iterations.toString(),estimatedCopiedElements:work.copies.toString(),
        hostCalls:result.hostCalls,compiledBytes:variant.bytes,
        cached:variant.cached,compileNs:variant.cached?0:variant.compileNs,
        ...(result.consumers===undefined?{}:{producerExecutions:1,consumers:result.consumers})
      }};
    }catch(error){
      if(!(error instanceof RangeError)&&!(error instanceof WebAssembly.RuntimeError))throw error;
    }finally{reservation.release();}
  }
}
function argumentsFor(fn,env){
  const domains=Object.create(null),args=[];
  for(const p of fn.parameters){
    if(p.type==="ints")continue;
    const v=env.get(p.name);
    if(p.type==="int"){
      const d=scalarDomain(v);if(!d)return;
      domains[p.name]=d;
    }
    args.push(v);
  }
  return {domains,args};
}
function callWords(exports,signatures,name,length,args){
  const signature=signatures[name];
  const words=args.map((v,i)=>signature.parameters[i]==="i64"?v:Number(v));
  return exports[name+"$word"](length,...words);
}
function scalarValue(result,type,signature){
  return type==="bool"?Boolean(result):signature.result==="u32"?BigInt(result>>>0):BigInt(result);
}
export function tryNativeOwnedRegion(program,fn,env,functions,{resources=nativeResources,force=false}={}){
  const plan=regionPlan(program,fn,functions);
  if(!plan)return;
  const input=env.get(plan.array);
  if(!Array.isArray(input)||!input.length)return;
  const work=workFor(plan,env,input.length);
  if(!force&&!work.worthwhile)return;
  const admitted=argumentsFor(fn,env);if(!admitted)return;
  const {domains,args}=admitted,projection={
    entries:[fn.name],entryDomains:{[fn.name]:domains},ownedScalarEntries:fn.resultType!=="ints"
  };
  return withPhysicalRegion(program,plan,input,work,projection,resources,(exports,signatures,view)=>{
    const result=callWords(exports,signatures,fn.name,input.length,args);
    const collection=fn.resultType==="ints";
    return {value:collection?Object.freeze(Array.from(view,BigInt)):
      scalarValue(result,fn.resultType,signatures[fn.name]),
      hostCalls:1,materializedElements:collection?input.length:0};
  });
}

// Independent scalar requests can share the same physical producer.
// Compare exact alpha-normalized producer DAGs and every producer binding,
// not a digest, sample, or the names of the surrounding declarations.
function sameBinding(a,b){
  return a===b||Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
}
export function tryNativeOwnedBatch(program,requests,{resources=nativeResources,force=false}={}){
  if(!Array.isArray(requests)||requests.length<2)return;
  const functions=new Map(program.functions.map(f=>[f.name,f])),rows=[];
  let shape;
  // Discover the entire common region before admitting any arguments.
  // Mixed or partial batches keep their original ordered evaluator.
  for(const request of requests){
    const fn=functions.get(request?.function);
    if(!fn||!["int","bool"].includes(fn.resultType))return;
    const plan=regionPlan(program,fn,functions);
    if(!plan?.cut||shape&&shape!==plan.cut.shape)return;
    shape=plan.cut.shape;rows.push({fn,plan,request});
  }
  const entryDomains=Object.create(null),ranges=new Map();
  let bindings,input,work;
  for(const row of rows){
    let env;
    try{env=nativeArguments(row.fn,row.request.arguments,{sequenceWitness:input});}
    catch(error){if(error instanceof NativeArgumentError)return;throw error;}
    const admitted=argumentsFor(row.fn,env);
    if(!admitted)return;
    row.args=admitted.args;
    const current=row.plan.cut.bindings.map(name=>env.get(name)),array=env.get(row.plan.array);
    if(!Array.isArray(array)||!array.length)return;
    if(!bindings){
      bindings=current;input=array;work=workFor(row.plan,env,array.length);
      if(!force&&!work.worthwhile)return;
    }else if(!sameBinding(input,array)||!current.every((v,i)=>sameBinding(v,bindings[i])))return;
    // Each distinct function gets one admitted box covering every
    // consumer invocation, including scalar parameters not in the producer.
    let r=ranges.get(row.fn.name);
    if(!r){r=new Map();ranges.set(row.fn.name,r);}
    for(const p of row.fn.parameters)if(p.type==="int"){
      const v=env.get(p.name),prior=r.get(p.name);
      r.set(p.name,prior?[v<prior[0]?v:prior[0],v>prior[1]?v:prior[1]]:[v,v]);
    }
  }
  const entries=[...ranges.keys()].sort();
  for(const name of entries){
    const domains=Object.create(null);
    for(const [parameter,[lo,hi]] of ranges.get(name)){
      const domain=scalarDomain(lo,hi);if(!domain)return;
      domains[parameter]=domain;
    }
    entryDomains[name]=domains;
  }
  const producer=rows.find(row=>row.fn.name===entries[0]);
  return withPhysicalRegion(program,producer.plan,input,work,{
    entries,entryDomains,ownedScalarEntries:"parts"
  },resources,(exports,signatures)=>{
    callWords(exports,signatures,producer.fn.name+"$prepare",input.length,producer.args);
    const values=rows.map(({fn,args})=>{
      const name=fn.name+"$consume",result=callWords(exports,signatures,name,input.length,args);
      return scalarValue(result,fn.resultType,signatures[name]);
    });
    return {value:values,hostCalls:rows.length+1,materializedElements:0,consumers:rows.length};
  });
}
