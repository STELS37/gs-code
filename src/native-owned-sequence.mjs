// Discover a private fixed-length execution region in ordinary GS code.
// This is an execution alternative, not a new source type or a separate
// language. The mathematical array stays immutable; failed physical
// projections are discarded in their entirety before reference execution.
import {nativeFunctionTotal,nativeDependencies,nativeArguments,NativeArgumentError,evaluateNativeEntry,evaluateNativeEntries} from "./native-language.mjs";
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
function sequenceFormat(input){
  let lo=0n,hi=0n;
  for(const v of input){
    if(typeof v!=="bigint"||v< -SAFE||v>SAFE)return;
    if(v<lo)lo=v;if(v>hi)hi=v;
  }
  return lo>=S32_MIN&&hi<=S32_MAX?"s32":lo>=0n&&hi<=U32?"u32":"safe64";
}

// One scoped physical workspace serves successive exclusive regions.
// Its high-water mark is reserved in page increments. The logical
// extent of each entry remains its exact record count, never the size
// of a previously executed region.
function regionWorkspace(resources,stats){
  let memory,pages=0,instances=new WeakMap();
  const reservations=[];
  return {
    acquire(required){
      if(memory&&required<=pages){stats.reuses++;return memory;}
      const reservation=reserveNativeWorkspace(resources,"native-owned-sequence-workspace",(required-pages)*65536);
      if(reservation.status!=="reserved")return;
      try{
        if(memory){memory.grow(required-pages);stats.growths++;}
        else{memory=new WebAssembly.Memory({initial:required});stats.allocations++;}
        pages=required;reservations.push(reservation);
        stats.peakBytes=Math.max(stats.peakBytes,pages*65536);
        return memory;
      }catch(error){reservation.release();throw error;}
    },
    exports(module){
      let value=instances.get(module);
      if(!value){value=new WebAssembly.Instance(module,{env:{memory}}).exports;instances.set(module,value);stats.instances++;}
      return value;
    },
    close(){
      memory=undefined;instances=new WeakMap();pages=0;
      for(const r of reservations)r.release();
      reservations.length=0;
    }
  };
}
const workspaceStats=()=>({allocations:0,growths:0,reuses:0,instances:0,peakBytes:0});

// Every projection owns an admitted logical region. A failed attempt
// publishes neither a collection nor a scalar, and the next attempt
// initializes every record before entering the compiled module.
function withPhysicalRegion(program,plan,input,work,projection,resources,execute,sharedWorkspace,knownFormat){
  const narrow=knownFormat??sequenceFormat(input);
  if(!narrow)return;
  const workspace=sharedWorkspace??regionWorkspace(resources,workspaceStats());
  try{
    for(const kind of narrow==="safe64"?[narrow]:[narrow,"safe64"]){
      const format=formats[kind],bytes=input.length*format.bytes,pages=Math.ceil(bytes/65536);
      if(!Number.isSafeInteger(bytes)||bytes>4294967296)continue;
      try{
        const memory=workspace.acquire(pages);
        if(!memory)continue;
        const variant=getVariant(program,cacheFor(plan,resources),kind,projection,resources);
        if(variant.unsupported)continue;
        const view=new format.Array(memory.buffer,0,input.length);
        if(kind==="safe64")for(let i=0;i<input.length;i++)view[i]=input[i];
        else for(let i=0;i<input.length;i++)view[i]=Number(input[i]);
        const exports=workspace.exports(variant.module);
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
      }
    }
  }finally{if(!sharedWorkspace)workspace.close();}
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

// A cheap sequence projection selects a candidate bucket, never an
// equality proof. All admitted cells are compared before two snapshots
// acquire the same identity. Scalar bindings use exact typed map keys.
function sameSequence(a,b){
  return a===b||a.length===b.length&&a.every((v,i)=>v===b[i]);
}
function inputBucket(a){
  return a.length+":"+a[0]+":"+a[Math.floor(a.length/2)]+":"+a[a.length-1];
}
function producerKey(row,env){
  return row.plan.cut.bindings.filter(name=>name!==row.plan.array).map(name=>{
    const v=env.get(name);return typeof v==="boolean"?(v?"t":"f"):"i"+v;
  }).join(";");
}
function executeGroup(program,group,resources,workspace){
  const {rows,snapshot,work}=group,input=snapshot.input,
    entryDomains=Object.create(null),ranges=new Map();
  for(const row of rows){
    let r=ranges.get(row.fn.name);
    if(!r){r=new Map();ranges.set(row.fn.name,r);}
    for(const p of row.fn.parameters)if(p.type==="int"){
      const v=row.env.get(p.name),prior=r.get(p.name);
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
  },workspace,snapshot.format);
}
function recordRegion(stats,execution){
  stats.groups++;stats.first??=execution;
  stats.consumers+=execution.consumers;stats.hostCalls+=execution.hostCalls;
  stats.iterations+=BigInt(execution.iterations);
  stats.copies+=BigInt(execution.estimatedCopiedElements);
  stats.cached&&=execution.cached;
  stats.compileNs+=execution.compileNs;
  stats.formats[execution.format]=(stats.formats[execution.format]??0)+1;
}

// A run contains only total scalar entries with a proved demand cut.
// Independent versions may execute in first-use order; ordinary or
// partial requests separate runs. No physical result escapes the batch
// before its ordered mathematical evaluation has succeeded.
function executeOwnedRun(program,rows,functions,memo,resources,force,stats){
  const reference=()=>evaluateNativeEntries(program,rows.map(row=>row.request),memo);
  const seen=new Set();
  if(rows.length<2||!rows.some(row=>{
    const shape=row.plan.cut.shape,known=seen.has(shape);seen.add(shape);return known;
  }))return reference();
  const buckets=new Map(),identities=new WeakMap(),groups=new Map(),snapshots=[],
    workspace=regionWorkspace(resources,stats.workspace);
  let admittedBytes=0,witness,remainingGroups=0,rawWitnesses=new WeakMap();
  function close(){
    workspace.close();buckets.clear();groups.clear();witness=undefined;rawWitnesses=undefined;
    for(const snapshot of snapshots){snapshot.input=undefined;snapshot.reservation.release();}
    for(const row of rows){row.env=undefined;row.args=undefined;row.snapshot=undefined;row.group=undefined;}
  }
  function abandon(){close();return reference();}
  function retire(row){
    const snapshot=row.snapshot;
    if(!snapshot)return;
    row.snapshot=undefined;row.env=undefined;row.args=undefined;
    if(--snapshot.remaining===0){
      admittedBytes-=snapshot.bytes;snapshot.input=undefined;snapshot.reservation.release();
    }
  }
  try{
    for(const row of rows){
      let env,rawInput;
      try{env=nativeArguments(row.fn,row.request.arguments,{sequenceWitness:raw=>{
        rawInput=raw;return rawWitnesses.get(raw)?.input??witness;
      }});}
      catch(error){if(error instanceof NativeArgumentError)return abandon();throw error;}
      const array=env.get(row.plan.array),admitted=argumentsFor(row.fn,env);
      if(!Array.isArray(array)||!array.length||!admitted)continue;
      const work=workFor(row.plan,env,array.length);
      if(!force&&!work.worthwhile)continue;
      let snapshot=identities.get(array);
      if(!snapshot){
        const key=inputBucket(array),bucket=buckets.get(key)??[];
        snapshot=bucket.find(s=>sameSequence(array,s.input));
        if(!snapshot){
          const format=sequenceFormat(array);
          if(!format)continue;
          // Account for retained references and exact safe-integer
          // payloads as an estimate, not a claim about V8 object RSS.
          const bytes=32+16*array.length,
            reservation=reserveNativeWorkspace(resources,"native-owned-input-snapshots",bytes);
          if(reservation.status!=="reserved")return abandon();
          snapshot={input:array,format,bytes,reservation,remaining:0};
          bucket.push(snapshot);buckets.set(key,bucket);snapshots.push(snapshot);
          admittedBytes+=bytes;stats.snapshots++;
          stats.peakSnapshotBytes=Math.max(stats.peakSnapshotBytes,admittedBytes);
        }
        identities.set(array,snapshot);
      }
      if(rawInput)rawWitnesses.set(rawInput,snapshot);
      witness=snapshot.input;env.set(row.plan.array,witness);
      row.env=env;row.args=admitted.args;row.snapshot=snapshot;snapshot.remaining++;
      const shape=row.plan.cut.shape,key=producerKey(row,env);
      let inputs=groups.get(shape);
      if(!inputs){inputs=new Map();groups.set(shape,inputs);}
      let bindings=inputs.get(snapshot);
      if(!bindings){bindings=new Map();inputs.set(snapshot,bindings);}
      let group=bindings.get(key);
      if(!group){group={rows:[],snapshot,work};bindings.set(key,group);}
      group.rows.push(row);row.group=group;
      if(group.rows.length===2)remainingGroups++;
    }
    // Release the planning indexes before running any producer. Only
    // a group's remaining uses own its admitted input from this point.
    buckets.clear();groups.clear();witness=undefined;rawWitnesses=undefined;
    for(const row of rows){
      if(row.done)continue;
      const group=row.group;
      if(group&&group.rows.length>=2&&!group.failed){
        const result=executeGroup(program,group,resources,workspace);
        if(--remainingGroups===0)workspace.close();
        if(result){
          recordRegion(stats,result.execution);
          group.rows.forEach((member,i)=>{
            member.value=result.value[i];member.done=true;retire(member);
          });
          group.rows.length=0;continue;
        }
        group.failed=true;
      }
      row.value=row.env?evaluateNativeEntry(row.fn,row.env,functions,memo):
        evaluateNativeEntries(program,[row.request],memo)[0];
      row.done=true;retire(row);
    }
    return rows.map(row=>row.value);
  }finally{close();}
}
export function evaluateNativeOwnedBatch(program,requests,memo,{resources=nativeResources,force=false}={}){
  const functions=new Map(program.functions.map(f=>[f.name,f])),values=[],
    stats={groups:0,consumers:0,hostCalls:0,iterations:0n,copies:0n,cached:true,compileNs:0,
      snapshots:0,peakSnapshotBytes:0,formats:Object.create(null),workspace:workspaceStats()};
  let rows=[],ordinary=[];
  function flushOwned(){
    if(!rows.length)return;
    for(const value of executeOwnedRun(program,rows,functions,memo,resources,force,stats))values.push(value);
    rows=[];
  }
  function flushOrdinary(){
    if(!ordinary.length)return;
    for(const value of evaluateNativeEntries(program,ordinary,memo))values.push(value);
    ordinary=[];
  }
  for(const request of requests){
    const fn=functions.get(request?.function),
      plan=fn&&["int","bool"].includes(fn.resultType)?regionPlan(program,fn,functions):undefined;
    if(plan?.cut){flushOrdinary();rows.push({fn,plan,request});}
    else{flushOwned();ordinary.push(request);}
  }
  flushOwned();flushOrdinary();
  if(!stats.groups)return {value:values};
  const common={groups:stats.groups,producerExecutions:stats.groups,consumers:stats.consumers,
    fallbackRequests:requests.length-stats.consumers,hostCalls:stats.hostCalls,materializedElements:0,
    iterations:stats.iterations.toString(),estimatedCopiedElements:stats.copies.toString(),
    cached:stats.cached,compileNs:stats.compileNs,formats:stats.formats,
    snapshots:stats.snapshots,peakSnapshotBytes:stats.peakSnapshotBytes,workspace:stats.workspace};
  return {value:values,execution:stats.groups===1?{...stats.first,...common}:
    {schema:"gs-code/native-owned-schedule-v1",backend:"wasm",...common}};
}
