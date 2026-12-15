// Discover a private fixed-length execution region in ordinary GS code.
// This is an execution alternative, not a new source type or a separate
// language. The mathematical array stays immutable; failed physical
// projections are discarded in their entirety before reference execution.
import {nativeFunctionTotal,nativeDependencies} from "./native-language.mjs";
import {compileNativeRecordBuffer} from "./native-record-buffer.mjs";
import {nativeSequenceBuilderPlan} from "./native-append.mjs";
import {nativeResources,nativeResourceClient,reserveNativeWorkspace} from "./native-resources.mjs";

const SAFE=9007199254740991n,U32=4294967295n,S32_MIN=-2147483648n,S32_MAX=2147483647n;
const programs=new WeakMap();
const formats=Object.freeze({
  s32:{bytes:4,min:S32_MIN,max:S32_MAX,Array:Int32Array},
  u32:{bytes:4,min:0n,max:U32,Array:Uint32Array},
  safe64:{bytes:8,min:-SAFE,max:SAFE,Array:BigInt64Array}
});
const scalarDomain=v=>{
  for(const [lo,hi] of [[0n,255n],[-128n,127n],[0n,65535n],[-32768n,32767n],
    [0n,S32_MAX],[S32_MIN,S32_MAX],[0n,U32],[0n,SAFE],[-SAFE,SAFE]])
    if(v>=lo&&v<=hi)return [lo,hi];
};
function regionPlan(program,fn,functions){
  let cache=programs.get(program);
  if(!cache){cache=new Map();programs.set(program,cache);}
  if(cache.has(fn.name))return cache.get(fn.name);
  const array=fn.parameters.filter(p=>p.type==="ints");
  if(fn.resultType!=="ints"||array.length!==1||
    fn.parameters.some(p=>!["ints","int","bool"].includes(p.type))||
    !nativeFunctionTotal(program,fn.name)){
    cache.set(fn.name,null);return;
  }
  // Follow ordinary call edges, including wrappers around loops. Keep
  // loop-count observations as expressions in the root's parameters.
  // Counts which cannot be resolved cheaply are a cost uncertainty,
  // never a reason to alter the program's semantics.
  const loops=[],pending=[{fn,bindings:new Map(fn.parameters.map(p=>[p.name,{op:"var",name:p.name}]))}];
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
  const plan={array:array[0].name,loops,pools:new WeakMap(),unaccounted:null};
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
function getVariant(program,fn,cache,kind,domains,resources){
  const key=kind+":"+Object.values(domains).map(r=>r.join("/")).join(",");
  const known=cache.variants.get(key);
  if(known){cache.variants.delete(key);cache.variants.set(key,known);return {...known,cached:true};}
  // Compile one canonical closed region; the existing physical compiler
  // verifies ownership, exact machine ranges and storage representation.
  const started=process.hrtime.bigint();
  let variant;
  try{
    const code=compileNativeRecordBuffer(program,{
      fields:[{base:0,stride:formats[kind].bytes,offset:0,kind}],
      entries:[fn.name],entryDomains:{[fn.name]:domains},wordABI:true
    });
    variant={module:new WebAssembly.Module(code.bytes),signature:code.wordSignatures[fn.name],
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
export function tryNativeOwnedRegion(program,fn,env,functions,{resources=nativeResources,force=false}={}){
  const plan=regionPlan(program,fn,functions);
  if(!plan)return;
  const input=env.get(plan.array);
  if(!Array.isArray(input)||!input.length)return;
  const work=workFor(plan,env,input.length);
  if(!force&&!work.worthwhile)return;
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
  let lo=0n,hi=0n;
  for(const v of input){
    if(typeof v!=="bigint"||v< -SAFE||v>SAFE)return;
    if(v<lo)lo=v;if(v>hi)hi=v;
  }
  const narrow=lo>=S32_MIN&&hi<=S32_MAX?"s32":lo>=0n&&hi<=U32?"u32":"safe64";
  for(const kind of narrow==="safe64"?[narrow]:[narrow,"safe64"]){
    const format=formats[kind],bytes=input.length*format.bytes,pages=Math.ceil(bytes/65536);
    if(!Number.isSafeInteger(bytes)||bytes>4294967296)continue;
    // Workspace is temporary. The input and returned mathematical
    // result are never part of the disposable compiled-code cache.
    const reservation=reserveNativeWorkspace(resources,"native-owned-sequence-workspace",pages*65536);
    if(reservation.status!=="reserved")continue;
    try{
      const variant=getVariant(program,fn,cacheFor(plan,resources),kind,domains,resources);
      if(variant.unsupported)continue;
      const memory=new WebAssembly.Memory({initial:pages,maximum:pages}),view=new format.Array(memory.buffer,0,input.length);
      if(kind==="safe64")for(let i=0;i<input.length;i++)view[i]=input[i];
      else for(let i=0;i<input.length;i++)view[i]=Number(input[i]);
      const run=new WebAssembly.Instance(variant.module,{env:{memory}}).exports[fn.name+"$word"];
      const words=args.map((v,i)=>variant.signature.parameters[i]==="i64"?v:Number(v));
      try{run(input.length,...words);}
      catch(error){
        if(error instanceof WebAssembly.RuntimeError)continue;
        throw error;
      }
      return {value:Object.freeze(Array.from(view,BigInt)),execution:{
        schema:"gs-code/native-owned-region-v1",backend:"wasm",format:kind,
        records:input.length,bytes,iterations:work.iterations.toString(),
        estimatedCopiedElements:work.copies.toString(),hostCalls:1,compiledBytes:variant.bytes,
        cached:variant.cached,compileNs:variant.cached?0:variant.compileNs
      }};
    }catch(error){
      if(!(error instanceof RangeError))throw error;
    }finally{reservation.release();}
  }
}
