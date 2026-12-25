import { nativeFunctionTotal, nativeDependencies, nativeArguments, NativeArgumentError, evaluateNative, evaluateNativeEntry, evaluateNativeEntries, isAdmittedNativeSequence, validateNativeProgram } from './native-language.mjs';
import { compileNativeRecordBuffer, nativeOwnedScalarCut } from './native-record-buffer.mjs';
import { nativeResources, nativeResourceClient, reserveNativeWorkspace } from './native-resources.mjs';
import { planStorageTransfers, storageBranchRequirement } from './native-storage-lifetime.mjs';
import { isNativePersistentSequence, copyNativeSequenceWords, persistNativeSequenceWords } from './native-persistent-sequence.mjs';
import { nativePointwiseCandidate, executeNativePointwiseGraph, prepareNativeDenseGraph, prepareNativeFanoutGraph, finishNativeFanoutConsumers, prepareNativeAlgebraicGraph, nativeJointMomentCandidate } from './native-sequence-demand.mjs';
import { nativeFunctions as storageLaws } from '../scripts/legacy-archive/generated/native-storage.mjs';
import { isNativeInvocation, nativeSequenceElementType, nativeScalarProductType } from './native-values.mjs';
import { shareNativeExpressionRoots, mapNativeExpressionGraph } from './native-expression-graph.mjs';

// Discover a private fixed-length execution region in ordinary GS code.
// This is an execution alternative, not a new source type or a separate
// language. The mathematical array stays immutable; failed physical
// projections are discarded in their entirety before reference execution.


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
  // A collection result may itself be a demanded physical version.
  // Its synthetic call is an execution-only view of the real entry.
  const batchCut=cut??{
    producer:{op:"call",type:"ints",callee:fn.name,args:fn.parameters.map(p=>({op:"var",type:p.type,name:p.name}))},
    shape:fn,bindings:fn.parameters.map(p=>p.name)
  };
  const plan={array:array[0].name,cut,batchCut,loops,pools:new WeakMap(),unaccounted:null};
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
  const key=program.semanticHash+":"+kind+":"+JSON.stringify(projection,(_,v)=>typeof v==="bigint"?String(v):v);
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
// Representation observations belong to the compiler-owned immutable
// admission witness, never to a mutable caller array or a hash alone.
const sequenceFormats=new WeakMap();
function sequenceFormat(input){
  const admitted=isAdmittedNativeSequence(input);
  if(admitted&&sequenceFormats.has(input))return sequenceFormats.get(input);
  let lo=0n,hi=0n,format;
  let exact=true;
  for(const v of input){
    if(typeof v!=="bigint"||v< -SAFE||v>SAFE){exact=false;break;}
    if(v<lo)lo=v;if(v>hi)hi=v;
  }
  if(exact)format=lo>=S32_MIN&&hi<=S32_MAX?"s32":lo>=0n&&hi<=U32?"u32":"safe64";
  if(admitted)sequenceFormats.set(input,format);
  return format;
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
  const resident=isNativePersistentSequence(input);
  // A verified resident source supplies machine words directly. Do not
  // pre-scan all of its cells or build an intermediate admitted array.
  // A failed narrowing stays inside this private workspace.
  const narrow=knownFormat??(resident?"s32":sequenceFormat(input));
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
        if(resident){
          if(!copyNativeSequenceWords(input,view))continue;
        }else if(kind==="safe64")for(let i=0;i<input.length;i++)view[i]=input[i];
        else for(let i=0;i<input.length;i++)view[i]=Number(input[i]);
        const exports=workspace.exports(variant.module);
        const result=execute(exports,variant.signatures,view);
        return {value:result.value,execution:{
          schema:"gs-code/native-owned-region-v1",backend:"wasm",format:kind,
          records:input.length,bytes,materializedElements:result.materializedElements,
          ...(resident?{residentInputCells:input.length,materializedInputElements:0}:{}),
          ...(result.residentOutput??{}),
          iterations:work.iterations.toString(),estimatedCopiedElements:work.copies.toString(),
          hostCalls:result.hostCalls,compiledBytes:variant.bytes,
          ...(result.captureUses?{capturedOldScalars:result.captureCalls,captureUses:result.captureUses}:
            plan.cut?.captures.length?{capturedOldScalars:plan.cut.captures.length}:{}),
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
function callWords(exports,signatures,name,length,args,base){
  const signature=signatures[name];
  const words=args.map((v,i)=>signature.parameters[i]==="i64"?v:Number(v));
  return base===undefined?exports[name+"$word"](length,...words):exports[name+"$word"](length,base,...words);
}
function scalarValue(result,type,signature){
  return type==="bool"?Boolean(result):signature.result==="u32"?BigInt(result>>>0):BigInt(result);
}
// The general graph shares the same compiler, variant cache, placement
// allocator and resource pool as the smaller one-predecessor route.
const multiPrograms=new WeakMap();
// A fused output DAG has no physical intermediate collection. Keep
// only its immutable inputs and one bounded planar output tile. All
// result arrays remain private until every tile has succeeded.
function executeFanoutGraph(fanout,kind,plan,resources,workspace,stats,snapshotBytes){
  const {fn,inputs,length,outputs,args,slots,consumers}=fanout,lanes=outputs.length,
    resultCells=length*lanes,consumerCount=consumers.length;
  const reservation=reserveNativeWorkspace(resources,"native-fanout-final-outputs",32*lanes+16*resultCells);
  if(reservation.status!=="reserved")return;
  try{
    for(const selected of kind==="safe64"?["safe64"]:[kind,"safe64"]){
      const format=formats[selected],tileBudget=Math.min(65536,length*format.bytes),
        pitch=lanes?Math.min(length,Math.max(1,2**Math.floor(Math.log2(Math.max(lanes,tileBudget/format.bytes-slots.length)/lanes)))):length,
        tileCells=pitch*lanes+slots.length,geometry=inputs.map((n,i)=>({write:i,bytes:Math.max(1,n.length*format.bytes)}));
      if(slots.some(s=>typeof s.seed==="bigint"&&(s.seed<format.min||s.seed>format.max)))continue;
      geometry.push({write:inputs.length,bytes:tileCells*format.bytes});
      geometry.push({reads:geometry.map(e=>e.write)});
      let layout;
      try{layout=planStorageTransfers(geometry);}
      catch(error){if(error.message==="GS storage: no lifetime placement fits arena capacity")continue;throw error;}
      const callArgs=(start,count)=>[BigInt(start),BigInt(count),BigInt(pitch),BigInt(length),...args],
        projection=invocationProjection([{fn,args:callArgs(0,pitch)},{fn,args:callArgs(length-1,1)}],
          {relocatable:true,multiRegion:true});
      if(!projection)continue;
      try{
        const variant=getVariant(fanout.executable,cacheFor(plan,resources),selected,projection,resources);
        if(variant.unsupported)continue;
        const memory=workspace.acquire(Math.ceil(layout.requiredBytes/65536));
        if(!memory)continue;
        const tileBase=layout.offsets[inputs.length],regions=[tileCells,tileBase];
        for(let i=0;i<inputs.length;i++){
          const input=inputs[i].input.input,base=layout.offsets[i],
            view=new format.Array(memory.buffer,base,input.length);
          if(selected==="safe64")for(let j=0;j<input.length;j++)view[j]=input[j];
          else for(let j=0;j<input.length;j++)view[j]=Number(input[j]);
          regions.push(input.length,base);
        }
        const exports=workspace.exports(variant.module),signature=variant.signatures[fn.name],
          run=exports[fn.name+"$word"],values=outputs.map(()=>Array(length)),
          tiles=outputs.map((_,lane)=>new format.Array(memory.buffer,
            tileBase+Number(storageLaws.storage_tile_index(BigInt(lane),BigInt(pitch),0n))*format.bytes,pitch));
        const stateOffset=slots.length?Number(storageLaws.storage_stream_slot(BigInt(lanes),BigInt(pitch),BigInt(slots.length),0n)):pitch*lanes,
          state=new format.Array(memory.buffer,tileBase+stateOffset*format.bytes,slots.length);
        for(let i=0;i<slots.length;i++){
          const v=typeof slots[i].seed==="boolean"?BigInt(slots[i].seed):slots[i].seed;
          state[i]=selected==="safe64"?v:Number(v);
        }
        if(signature.regions!==inputs.length+1)throw Error("GS fanout: invalid region arity");
        let calls=0;
        for(let start=0;start<length;){
          const count=Number(storageLaws.storage_tile_count(BigInt(length),BigInt(start),BigInt(pitch))),
            words=callArgs(start,count).map((v,i)=>signature.parameters[i]==="i64"?v:Number(v));
          run(...regions,...words);calls++;
          for(let lane=0;lane<lanes;lane++){
            const row=tiles[lane],out=values[lane];
            if(selected==="safe64")for(let i=0;i<count;i++)out[start+i]=row[i];
            else for(let i=0;i<count;i++)out[start+i]=BigInt(row[i]);
          }
          start+=count;
        }
        for(const value of values)Object.freeze(value);
        return {value:finishNativeFanoutConsumers(fanout,values,Array.from(state,BigInt)),execution:{
          schema:"gs-code/native-owned-dag-v1",backend:"wasm",format:selected,
          groups:consumerCount,consumers:consumerCount,producerExecutions:calls,
          fallbackRequests:0,hostCalls:calls,materializedElements:resultCells,
          collectionOutputs:consumers.filter(c=>c.lane!==undefined).length,intermediateMaterializedElements:0,
          cached:variant.cached,compileNs:variant.cached?0:variant.compileNs,compiledBytes:variant.bytes,
          snapshots:inputs.length,peakSnapshotBytes:snapshotBytes,workspace:stats,
          ...(fanout.algebraic?{algebraicDemand:fanout.algebraic}:{}),
          fanoutFusion:{outputs:lanes,logicalStages:fanout.stages,sharedVersions:fanout.sharedVersions,
            scalarConsumers:consumers.filter(c=>c.lane===undefined).length,
            reductionSlots:slots.filter(s=>s.kind==="fold").length,sampleSlots:slots.filter(s=>s.kind==="sample").length,
            reductionIterations:String(fanout.reductionIterations),stateBytes:slots.length*format.bytes,
            scalarCaptureEdges:fanout.scalarCaptureEdges,algebraicChains:fanout.algebraicChains,tiles:calls,pitch,
            tileBytes:tileCells*format.bytes,sourceIterations:String(fanout.sourceIterations),
            machineIterations:String(length),eliminatedIterations:String(fanout.sourceIterations-BigInt(length)),
            estimatedFinalOutputBytes:32*lanes+16*resultCells},
          versionGraph:{components:1,stages:1,avoidedStages:fanout.sharedStages,avoidedIterations:String(fanout.avoidedIterations),
            edges:inputs.length,transfers:0,forkCopies:0,copiedBytes:0,requiredBytes:layout.requiredBytes,
            separateVersionBytes:fanout.logicalLengths.reduce((n,length)=>n+Math.ceil(Math.max(1,length*format.bytes)/8)*8,0),
            peakLiveBytes:layout.placement.peakLiveBytes,
            verifiedPlacements:layout.placement.objects,schedulesCompared:1}
        }};
      }catch(error){
        if(!(error instanceof RangeError)&&!(error instanceof WebAssembly.RuntimeError))throw error;
      }
    }
  }finally{reservation.release();}
}
function tryMultiGraph(program,requests,resources,admitted=false,pointwiseDemand=true,denseFusion=true,fanoutFusion=true,algebraicDemand=true){
  const functions=new Map(program.functions.map(f=>[f.name,f])),rows=[],snapshots=new Map(),
    identities=new WeakMap(),rawWitnesses=new WeakMap(),reservations=[];
  const stats=workspaceStats(),workspace=regionWorkspace(resources,stats);
  let snapshotBytes=0,kind;
  const requestFunction=r=>admitted?r.fn:functions.get(r?.function);
  const allowAlgebraic=denseFusion&&fanoutFusion&&algebraicDemand&&
    requests.every(r=>["int","bool"].includes(requestFunction(r)?.resultType))&&
    requests.some(r=>nativeJointMomentCandidate(program,requestFunction(r)));
  const allowPointwise=(pointwiseDemand||denseFusion)&&requests.every(r=>["int","bool","ints"].includes(requestFunction(r)?.resultType))&&
    (allowAlgebraic||requests.some(r=>nativePointwiseCandidate(program,requestFunction(r))));
  function snapshot(input){
    if(!Array.isArray(input))return;
    let source=identities.get(input);
    if(source)return source;
    const key=inputBucket(input),bucket=snapshots.get(key)??[];
    source=bucket.find(s=>sameSequence(s.input,input));
    if(!source){
      const bytes=32+16*input.length,r=reserveNativeWorkspace(resources,"native-owned-input-snapshots",bytes);
      if(r.status!=="reserved")return;
      reservations.push(r);snapshotBytes+=bytes;
      source={input};bucket.push(source);snapshots.set(key,bucket);
    }
    identities.set(input,source);return source;
  }
  try{
    for(const request of requests){
      const fn=admitted?request.fn:functions.get(request?.function);
      if(!fn||!nativeFunctionTotal(program,fn.name)||
        !["ints","int","bool"].includes(fn.resultType)||
        fn.parameters.some(p=>!["ints","int","bool"].includes(p.type)))return;
      let env=admitted?request.env:undefined;
      if(!env){
        try{env=nativeArguments(fn,request.arguments,{sequenceWitness:raw=>rawWitnesses.get(raw)});}
        catch(error){if(error instanceof NativeArgumentError)return;throw error;}
        // Resident immutable capabilities do not need array admission or
        // a witness callback. Register only actual external arrays.
        for(const p of fn.parameters)if(p.type==="ints"&&Array.isArray(request.arguments[p.name]))
          rawWitnesses.set(request.arguments[p.name],env.get(p.name));
      }
      rows.push({fn,env});
    }
    const graph=prepareNativeMultiGraph(program,rows,{snapshot,allowPointwise,algebraicOnly:allowAlgebraic&&rows.some(({env})=>[...env.values()].some(v=>Array.isArray(v)&&v.length>=64)),
      admitScalar:(v,type)=>type==="bool"?typeof v==="boolean":typeof v==="bigint"&&(allowPointwise||!!scalarDomain(v))});
    if(!graph)return;
    const algebraic=allowPointwise&&denseFusion&&fanoutFusion&&algebraicDemand?prepareNativeAlgebraicGraph(graph,{resources,sourceProgram:program}):undefined;
    if(algebraic?.values)return {value:algebraic.values,execution:{
      schema:"gs-code/native-algebraic-demand-v1",backend:"exact-recurrence-graph",
      consumers:graph.demands.length,groups:graph.demands.length,producerExecutions:0,hostCalls:0,
      materializedElements:0,intermediateMaterializedElements:0,collectionOutputs:0,fallbackRequests:0,
      snapshots:[...snapshots.values()].reduce((n,b)=>n+b.length,0),peakSnapshotBytes:snapshotBytes,
      workspace:stats,algebraicDemand:algebraic.metrics,
      versionGraph:{components:1,stages:0,forkCopies:0,copiedBytes:0,requiredBytes:0}
    }};
    if(allowPointwise&&pointwiseDemand){
      const cellReservations=[];
      let cellBytes=0,pointwise;
      try{
        pointwise=executeNativePointwiseGraph(program,graph,{reserve:bytes=>{
          const r=reserveNativeWorkspace(resources,"native-pointwise-cells",bytes);
          if(r.status!=="reserved")return false;
          cellReservations.push(r);cellBytes+=bytes;return true;
        }});
      }finally{for(const r of cellReservations)r.release();}
      if(pointwise)return {value:pointwise.values,execution:{
        schema:"gs-code/native-pointwise-demand-v1",backend:"exact-cell-graph",
        consumers:graph.demands.length,groups:graph.demands.length,
        producerExecutions:0,hostCalls:0,materializedElements:pointwise.execution.materializedElements,intermediateMaterializedElements:0,
        collectionOutputs:pointwise.execution.collectionOutputs,fallbackRequests:0,snapshots:[...snapshots.values()].reduce((n,b)=>n+b.length,0),
        peakSnapshotBytes:snapshotBytes,workspace:stats,estimatedCellCacheBytes:cellBytes,
        versionGraph:{components:1,stages:pointwise.execution.stages,forkCopies:0,copiedBytes:0,
          requiredBytes:0},pointwise:pointwise.execution
      }};
    }
    // Exact sparse and dense projections share the same graph. A
    // failed fused kernel leaves the prior physical route available.
    const prior=requests.some(r=>nativeMultiRegionCandidate(program,requestFunction(r))),
      outputNodes=new Set(graph.demands.filter(d=>d.node).map(d=>d.node)),
      mixed=graph.demands.some(d=>!d.node),
      length=[...outputNodes][0]?.length??graph.nodes.find(n=>!n.input)?.length??0,
      // Small terminal batches often favor the already compiled dense
      // route. Admission is a cost estimate, not a semantic limitation.
      worthwhileFanout=(outputNodes.size>1||mixed)&&(length>=8192||length*outputNodes.size>=65536),
      fanout=allowPointwise&&denseFusion&&fanoutFusion&&worthwhileFanout?prepareNativeFanoutGraph(graph,algebraic):undefined;
    if(!fanout&&!prior&&!allowPointwise)return;
    for(const bucket of snapshots.values())for(const source of bucket){
      const format=sequenceFormat(source.input);if(!format)return;
      kind=kind===undefined?format:kind===format?kind:"safe64";
    }
    let plan=multiPrograms.get(program);
    if(!plan){plan={pools:new WeakMap(),unaccounted:null};multiPrograms.set(program,plan);}

    if(fanout){
      const result=executeFanoutGraph(fanout,kind,plan,resources,workspace,stats,snapshotBytes);
      if(result)return result;
    }
    const dense=allowPointwise&&denseFusion?prepareNativeDenseGraph(graph):undefined;
    if(!dense&&!prior)return;
    for(const candidate of [dense,...(prior?[graph]:[])].filter(Boolean)){
      const graph=candidate;
      const orders=[graph.demands];
      const addOrder=order=>{
        if(!orders.some(prior=>prior.every((d,i)=>d===order[i])))orders.push(order);
      };
      addOrder(graph.demands.slice().sort((a,b)=>(b.deps?.length??1)-(a.deps?.length??1)||a.index-b.index));
      // Consume related versions together instead of extending their
      // lifetimes across every intervening independent demand. This is
      // a candidate, not a universal optimality claim for arbitrary DAGs.
      const newest=d=>d.node?.id??d.deps.reduce((id,n)=>Math.max(id,n.id),-1);
      addOrder(graph.demands.slice().sort((a,b)=>newest(a)-newest(b)||a.index-b.index));
      const schedules=orders.map(order=>nativeMultiGraphEvents(graph,order));
      for(const selected of kind==="safe64"?["safe64"]:[kind,"safe64"]){
        const format=formats[selected],candidates=[];
        for(const events of schedules){
          const geometry=events.map(e=>({reads:e.reads,...(e.write===undefined?{}:{
            write:e.write,bytes:Math.max(1,e.node.length*format.bytes)})}));
          let layout;
          try{layout=planStorageTransfers(geometry);}
          catch(error){if(error.message==="GS storage: no lifetime placement fits arena capacity")continue;throw error;}
          const copiedBytes=events.reduce((sum,e)=>sum+(e.node?.fn&&!layout.transfers[e.write]&&!e.node.freshFn?e.node.length*format.bytes:0),0);
          candidates.push({events,layout,copiedBytes});
        }
        candidates.sort((a,b)=>a.layout.requiredBytes-b.layout.requiredBytes||a.copiedBytes-b.copiedBytes);
        if(!candidates.length)continue;
        const {events,layout,copiedBytes}=candidates[0];
        const invocations=events.flatMap(e=>e.node?.fn?[{
          fn:!layout.transfers[e.write]&&e.node.freshFn?e.node.freshFn:e.node.fn,args:e.node.args
        }]:e.demand?.fn?[e.demand]:[]);
        const projection=invocationProjection(invocations,{relocatable:true,multiRegion:true});
        if(!projection)continue;
        try{
          const memory=workspace.acquire(Math.ceil(layout.requiredBytes/65536));
          if(!memory)continue;
          const variant=getVariant(graph.executable,cacheFor(plan,resources),selected,projection,resources);
          if(variant.unsupported)continue;
          const raw=new Uint8Array(memory.buffer),exports=workspace.exports(variant.module),signatures=variant.signatures,
            offsets=layout.offsets,versions=[],values=[],materialized=new Map();
          let calls=0,materializedElements=0,collectionOutputs=0,stages=0,forks=0,inputs=0,
            directWrites=0,avoidedCopyBytes=0,machineIterations=0n;
          function call(fn,args,regions){
            const signature=signatures[fn.name];
            if(signature.regions!==regions.length)throw Error("GS version graph: invalid region arity");
            const words=args.map((v,i)=>signature.parameters[i]==="i64"?v:Number(v));
            calls++;
            return exports[fn.name+"$word"](...regions.flatMap(r=>[r.length,r.base]),...words);
          }
          for(const e of events){
            if(e.node){
              const node=e.node,base=offsets[e.write],region={length:node.length,base};
              versions[e.write]=region;
              if(node.input){
                const input=node.input.input,view=new format.Array(memory.buffer,base,input.length);
                if(selected==="safe64")for(let i=0;i<input.length;i++)view[i]=input[i];
                else for(let i=0;i<input.length;i++)view[i]=Number(input[i]);
                inputs++;continue;
              }
              const parents=e.reads.map(id=>versions[id]),source=parents[0];
              const transfer=layout.transfers[e.write],fresh=!transfer&&node.freshFn;
              if(fresh){
                call(node.freshFn,node.args,[region,...parents]);
                directWrites++;avoidedCopyBytes+=node.length*format.bytes;
              }else{
                if(!transfer){
                  raw.copyWithin(base,source.base,source.base+node.length*format.bytes);forks++;
                }
                call(node.fn,node.args,[region,...parents.slice(1)]);
              }
              if(node.dense)machineIterations+=fresh?BigInt(node.length):node.dense.active;
              stages++;
            }else{
              const d=e.demand,regions=e.reads.map(id=>versions[id]);
              if(d.node){
                const id=e.reads[0],r=regions[0];let value=materialized.get(id);
                if(!value){
                  value=Object.freeze(Array.from(new format.Array(memory.buffer,r.base,r.length),BigInt));
                  materialized.set(id,value);materializedElements+=r.length;
                }
                values[d.index]=value;collectionOutputs++;
              }else values[d.index]=scalarValue(call(d.fn,d.args,regions),d.fn.resultType,signatures[d.fn.name]);
            }
          }
          return {value:values,execution:{
            schema:"gs-code/native-owned-dag-v1",backend:"wasm",format:selected,
            groups:graph.demands.length,consumers:graph.demands.length,producerExecutions:stages,
            fallbackRequests:0,hostCalls:calls,materializedElements,collectionOutputs,intermediateMaterializedElements:0,
            iterations:String(graph.iterations),estimatedCopiedElements:String(graph.copies),
            cached:variant.cached,compileNs:variant.cached?0:variant.compileNs,compiledBytes:variant.bytes,
            snapshots:inputs,peakSnapshotBytes:snapshotBytes,workspace:stats,
            ...(graph.denseFusion?{denseFusion:{...graph.denseFusion,
              sourceIterations:String(graph.denseFusion.sourceIterations),machineIterations:String(machineIterations),
              eliminatedIterations:String(graph.denseFusion.sourceIterations-machineIterations),
              directWrites,avoidedCopyBytes}}:{}),
            versionGraph:{components:1,stages,avoidedStages:graph.sharedStages,avoidedIterations:String(graph.avoidedIterations),
              edges:events.reduce((sum,e)=>sum+e.reads.length,0),
              transfers:layout.transfersCount,forkCopies:forks,copiedBytes,
              requiredBytes:layout.requiredBytes,separateVersionBytes:layout.separateVersionBytes,
              peakLiveBytes:layout.placement.peakLiveBytes,verifiedPlacements:layout.placement.objects,
              schedulesCompared:candidates.length}
          }};
        }catch(error){
          if(!(error instanceof RangeError)&&!(error instanceof WebAssembly.RuntimeError))throw error;
        }
      }
    }
  }finally{workspace.close();for(const r of reservations)r.release();}
}
export function tryNativeOwnedRegion(program,fn,env,functions,{resources=nativeResources,force=false,pointwiseDemand=true,denseFusion=true,algebraicDemand=true}={}){
  if(nativeMultiRegionCandidate(program,fn)||(pointwiseDemand||denseFusion)&&nativePointwiseCandidate(program,fn)||
    denseFusion&&algebraicDemand&&nativeJointMomentCandidate(program,fn)){
    const graph=tryMultiGraph(program,[{fn,env}],resources,true,pointwiseDemand,denseFusion,true,algebraicDemand);
    if(graph)return {value:graph.value[0],execution:graph.execution};
  }
  const plan=regionPlan(program,fn,functions);
  if(!plan)return;
  const input=env.get(plan.array);
  if((!Array.isArray(input)&&!isNativePersistentSequence(input))||!input.length)return;
  const work=workFor(plan,env,input.length);
  if(!force&&!work.worthwhile)return;
  const admitted=argumentsFor(fn,env);if(!admitted)return;
  const {domains,args}=admitted,projection={
    entries:[fn.name],entryDomains:{[fn.name]:domains},ownedScalarEntries:fn.resultType!=="ints"
  };
  return withPhysicalRegion(program,plan,input,work,projection,resources,(exports,signatures,view)=>{
    const result=callWords(exports,signatures,fn.name,input.length,args);
    const collection=fn.resultType==="ints";
    if(collection&&isNativePersistentSequence(input)){
      const sealed=persistNativeSequenceWords(view,input);
      return {value:sealed.value,hostCalls:1,materializedElements:0,residentOutput:{
        residentOutputCells:input.length,outputCopiedCells:sealed.copiedCells,
        outputCopiedBytes:sealed.copiedBytes,outputReusedCells:sealed.reusedCells
      }};
    }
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
function expressionBindingKey(bindings,array,env){
  return bindings.filter(name=>name!==array).map(name=>{
    const v=env.get(name);return typeof v==="boolean"?(v?"t":"f"):"i"+v;
  }).join(";");
}
function producerKey(row,env){
  return expressionBindingKey(row.plan.batchCut.bindings,row.plan.array,env);
}
// Capture on the original immutable region, before any version can
// reuse its bytes. Equal expressions with equal actual scalar bindings
// share one exact machine result. The snapshot identity is established
// by the caller, so this index never compares unrelated arrays.
function captureBatch(rows,exports,signatures,length,base){
  const values=new Map(),argumentsByRow=new Map();
  let captureCalls=0,captureUses=0;
  for(const row of rows){
    const captures=row.plan.cut?.captures;
    if(!captures?.length)continue;
    const args=captures.map((capture,i)=>{
      let bindings=values.get(capture.shape);
      if(!bindings){bindings=new Map();values.set(capture.shape,bindings);}
      const key=expressionBindingKey(capture.bindings,row.plan.array,row.env);
      captureUses++;
      if(bindings.has(key))return bindings.get(key);
      const name=row.fn.name+"$capture$"+i;
      const value=scalarValue(callWords(exports,signatures,name,length,row.args,base),
        capture.variable.type,signatures[name]);
      bindings.set(key,value);captureCalls++;
      return value;
    });
    argumentsByRow.set(row,[...row.args,...args]);
  }
  // Only pending consumers own captured scalars after this point.
  values.clear();
  return {argumentsFor(row){
    const args=argumentsByRow.get(row);
    if(args)argumentsByRow.delete(row);
    return args??row.args;
  },captureCalls,captureUses};
}
function withCaptureWorkspace(rows,resources,run){
  let bytes=0;
  for(const row of rows){
    const count=row.plan.cut?.captures.length??0;
    if(count)bytes+=64+8*row.args.length+64*count;
  }
  if(!bytes)return run();
  if(!Number.isSafeInteger(bytes))return;
  // Estimated host metadata and exact scalar words, not process RSS.
  const reservation=reserveNativeWorkspace(resources,"native-owned-old-scalars",bytes);
  if(reservation.status!=="reserved")return;
  try{return run();}finally{reservation.release();}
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
  return withCaptureWorkspace(rows,resources,()=>withPhysicalRegion(program,producer.plan,input,work,{
    entries,entryDomains,ownedScalarEntries:"parts"
  },resources,(exports,signatures)=>{
    const captures=captureBatch(rows,exports,signatures,input.length);
    callWords(exports,signatures,producer.fn.name+"$prepare",input.length,producer.args);
    const values=rows.map(row=>{
      const name=row.fn.name+"$consume",result=callWords(exports,signatures,name,input.length,captures.argumentsFor(row));
      return scalarValue(result,row.fn.resultType,signatures[name]);
    });
    return {value:values,hostCalls:rows.length+1+captures.captureCalls,materializedElements:0,consumers:rows.length,
      captureCalls:captures.captureCalls,captureUses:captures.captureUses};
  },workspace,snapshot.format));
}
// Discover closed single-input transition chains. Scalar bindings are
// actual admitted values, not expression hashes. A chain may branch at
// any computed prefix; a non-linear or data-dependent argument remains
// on the ordinary physical or mathematical route.
function transitionChain(row,functions,program){
  // Scalar-only pure expressions may be evaluated once while deriving
  // the concrete version identity. Never inspect a sequence or run a
  // potentially large recurrence just to construct a candidate graph.
  function scalarArgument(e,env){
    const pending=[e],seen=new Set();
    while(pending.length){
      const a=pending.pop();if(seen.has(a))continue;seen.add(a);
      if(seen.size>64||!["int","bool"].includes(a.type)||
        !["var","literal","if","and","or","not","add","sub","mul","neg","eq","ne","lt","lte","gt","gte"].includes(a.op)||
        a.op==="var"&&!env.has(a.name))return;
      pending.push(...(a.args??[]));
    }
    return evaluateNative(e,env,functions);
  }
  function extract(e,arrayName,bindings){
    const chain=[];
    while(e?.op==="call"&&e.type==="ints"){
      const fn=functions.get(e.callee),array=fn?.parameters.filter(p=>p.type==="ints");
      if(!fn||fn.resultType!=="ints"||array.length!==1||fn.requires.length)return;
      const args=[],env=new Map();let parent;
      for(let i=0;i<fn.parameters.length;i++){
        const p=fn.parameters[i],a=e.args[i];
        if(p.type==="ints"){parent=a;continue;}
        if(!["int","bool"].includes(p.type))return;
        const v=scalarArgument(a,bindings);
        if(p.type==="int"&&(typeof v!=="bigint"||!scalarDomain(v))||p.type==="bool"&&typeof v!=="boolean")return;
        args.push(v);env.set(p.name,v);
      }
      chain.push({fn,args,env,array:array[0].name});
      e=parent;
    }
    if(e?.op!=="var"||e.name!==arrayName)return;
    return chain.reverse();
  }
  const original=extract(row.plan.batchCut.producer,row.plan.array,row.env);
  if(!original?.length)return;
  // Forwarding and composed declarations are transparent to the
  // execution graph. Atomic stages retain their original GS bodies.
  const chain=[],pending=original.slice().reverse();let expanded=0;
  while(pending.length){
    if(++expanded>512)return;
    const stage=pending.pop(),inner=extract(stage.fn.body,stage.array,stage.env);
    if(inner?.length){for(let i=inner.length-1;i>=0;i--)pending.push(inner[i]);continue;}
    const plan=regionPlan(program,stage.fn,functions),
      work=plan?workFor(plan,stage.env,row.snapshot.input.length):{iterations:0n,copies:0n};
    chain.push({fn:stage.fn,args:stage.args,work});
  }
  return chain;
}
function invocationProjection(invocations,options){
  const ranges=new Map();
  function admit(fn,args){
    let row=ranges.get(fn.name);
    if(!row){row={fn,values:new Map()};ranges.set(fn.name,row);}
    let at=0;
    for(const p of fn.parameters){
      if(p.type==="ints")continue;
      const v=args[at++];
      if(p.type!=="int")continue;
      const prior=row.values.get(p.name);
      row.values.set(p.name,prior?[v<prior[0]?v:prior[0],v>prior[1]?v:prior[1]]:[v,v]);
    }
  }
  for(const invocation of invocations)admit(invocation.fn,invocation.args);
  const entries=[...ranges.keys()].sort(),entryDomains=Object.create(null);
  for(const name of entries){
    const domains=Object.create(null),row=ranges.get(name);
    for(const p of row.fn.parameters)if(p.type==="int"){
      const domain=scalarDomain(...row.values.get(p.name));
      if(!domain)return;
      domains[p.name]=domain;
    }
    entryDomains[name]=domains;
  }
  return {entries,entryDomains,...options};
}
function graphProjection(events){
  const invocations=[];
  for(const event of events){
    if(event.node?.fn)invocations.push(event.node);
    if(event.group)for(const row of event.group.rows)if(row.fn.resultType!=="ints")invocations.push(row);
  }
  return invocationProjection(invocations,{ownedScalarEntries:"consume",relocatable:true});
}
function versionGraphs(program,rows,functions){
  const roots=new Map(),seen=new Set();
  for(const row of rows){
    const group=row.group;
    if(!group||seen.has(group))continue;
    seen.add(group);
    const chain=transitionChain(row,functions,program);
    if(!chain)continue;
    let root=roots.get(group.snapshot);
    if(!root){root={children:new Map()};roots.set(group.snapshot,root);}
    let parent=root,first;
    for(const stage of chain){
      const key=stage.fn.name+":"+stage.args.map(v=>typeof v==="boolean"?(v?"t":"f"):"i"+v).join(";");
      let node=parent.children.get(key);
      if(!node){
        node={...stage,parent,children:new Map(),uses:0};
        parent.children.set(key,node);
      }
      node.uses++;first??=node;parent=node;
    }
    (first.demands??=[]).push({group,node:parent});
  }
  const result=new Map();
  for(const [snapshot,root] of roots)for(const first of root.children.values()){
    const demands=first.demands;
    if(demands.length<2)continue;
    const events=[{write:0}],ids=new Map([[root,0]]),readers=new Map(),order=[first];
    for(const {node,group} of demands){
      let list=readers.get(node);if(!list){list=[];readers.set(node,list);}
      list.push(group);
    }
    // Every node has one predecessor. Evaluate its scalar consumers
    // before children; run the child requiring the most slots last,
    // so that its parent can be destructively transferred to it.
    for(let i=0;i<order.length;i++)for(const child of order[i].children.values())order.push(child);
    const pressure=new Map(),children=new Map();
    for(let i=order.length-1;i>=0;i--){
      const node=order[i],list=[...node.children.values()];
      let largest=0,second=0,last=-1;
      for(let j=0;j<list.length;j++){
        const n=pressure.get(list[j]);
        if(n>=largest){second=largest;largest=n;last=j;}
        else second=Math.max(second,n);
      }
      pressure.set(node,storageBranchRequirement(largest,second));
      if(last>=0)list.push(...list.splice(last,1));
      children.set(node,list);
    }
    let stages=0,avoidedStages=0,iterations=0n,copies=0n,avoidedIterations=0n;
    const pending=[first];
    while(pending.length){
      const n=pending.pop(),id=ids.size;
      ids.set(n,id);events.push({read:ids.get(n.parent),write:id,node:n});
      stages++;avoidedStages+=n.uses-1;
      iterations+=n.work.iterations;copies+=n.work.copies;
      avoidedIterations+=BigInt(n.uses-1)*n.work.iterations;
      for(const group of readers.get(n)??[])events.push({read:id,group});
      const list=children.get(n);
      for(let i=list.length-1;i>=0;i--)pending.push(list[i]);
    }
    // The exact sharing cut alone does not imply a useful optimization.
    // Avoid duplicating the physical array merely to save a trivial call.
    if(avoidedIterations<64n)continue;
    const projection=graphProjection(events);
    if(!projection)continue;
    const graph={snapshot,events,groups:demands.map(d=>d.group),projection,
      stages,avoidedStages,iterations,copies,avoidedIterations,peakSlots:pressure.get(first)};
    for(const group of graph.groups)result.set(group,graph);
  }
  return result;
}
function executeVersionGraph(program,graph,resources,workspace){
  const {snapshot,events,groups,projection}=graph,input=snapshot.input,
    cachePlan=groups.map(g=>g.rows[0]).sort((a,b)=>a.fn.name.localeCompare(b.fn.name))[0].plan,
    rows=groups.flatMap(g=>g.rows);
  return withCaptureWorkspace(rows,resources,()=>executeCapturedVersionGraph(program,graph,resources,workspace,cachePlan,rows));
}
function executeCapturedVersionGraph(program,graph,resources,workspace,cachePlan,rows){
  const {snapshot,events,groups,projection}=graph,input=snapshot.input;
  for(const kind of snapshot.format==="safe64"?["safe64"]:[snapshot.format,"safe64"]){
    const format=formats[kind],bytes=input.length*format.bytes;
    if(!Number.isSafeInteger(bytes)||bytes>4294967296)continue;
    let layout;
    try{
      layout=planStorageTransfers(events.map(e=>({
        ...(e.read===undefined?{}:{read:e.read}),
        ...(e.write===undefined?{}:{write:e.write,bytes})
      })));
    }catch(error){
      if(error.message==="GS storage: no lifetime placement fits arena capacity")continue;
      throw error;
    }
    try{
      // For equal-sized versions the interval packing must attain the
      // independently derived tree pressure. Any disagreement is an
      // implementation fault, not a reason to publish a candidate.
      if(layout.requiredBytes!==graph.peakSlots*Math.ceil(bytes/8)*8||
        layout.placement.peakLiveBytes!==layout.requiredBytes)throw Error("GS version graph: lifetime pressure mismatch");
      const memory=workspace.acquire(Math.ceil(layout.requiredBytes/65536));
      if(!memory)continue;
      const variant=getVariant(program,cacheFor(cachePlan,resources),kind,projection,resources);
      if(variant.unsupported)continue;
      const raw=new Uint8Array(memory.buffer),offsets=layout.offsets,
        initial=new format.Array(memory.buffer,offsets[0],input.length),
        exports=workspace.exports(variant.module),signatures=variant.signatures;
      if(kind==="safe64")for(let i=0;i<input.length;i++)initial[i]=input[i];
      else for(let i=0;i<input.length;i++)initial[i]=Number(input[i]);
      const captures=captureBatch(rows,exports,signatures,input.length,offsets[0]);
      const values=new Map(),materialized=new Map();
      let forkCopies=0,consumers=0,scalarConsumers=0,materializedElements=0,collectionOutputs=0;
      for(const event of events.slice(1)){
        const source=offsets[event.read];
        if(event.node){
          const target=offsets[event.write];
          if(!layout.transfers[event.write]){
            raw.copyWithin(target,source,source+bytes);forkCopies++;
          }
          callWords(exports,signatures,event.node.fn.name,input.length,event.node.args,target);
        }else{
          values.set(event.group,event.group.rows.map(row=>{
            const {fn}=row;
            if(fn.resultType==="ints"){
              let result=materialized.get(event.read);
              if(!result){
                result=Object.freeze(Array.from(new format.Array(memory.buffer,source,input.length),BigInt));
                materialized.set(event.read,result);materializedElements+=result.length;
              }
              collectionOutputs++;return result;
            }
            scalarConsumers++;
            const value=callWords(exports,signatures,fn.name,input.length,captures.argumentsFor(row),source);
            return scalarValue(value,fn.resultType,signatures[fn.name]);
          }));
          consumers+=event.group.rows.length;
        }
      }
      return {values,execution:{
        groups:groups.length,backend:"wasm",format:kind,consumers,
        hostCalls:graph.stages+scalarConsumers+captures.captureCalls,materializedElements,collectionOutputs,
        ...(captures.captureUses?{capturedOldScalars:captures.captureCalls,captureUses:captures.captureUses}:{}),
        iterations:String(graph.iterations),estimatedCopiedElements:String(graph.copies),
        cached:variant.cached,compileNs:variant.cached?0:variant.compileNs,compiledBytes:variant.bytes,
        versionGraph:{components:1,stages:graph.stages,avoidedStages:graph.avoidedStages,
          avoidedIterations:String(graph.avoidedIterations),transfers:layout.transfersCount,
          forkCopies,copiedBytes:forkCopies*bytes,requiredBytes:layout.requiredBytes,
          separateVersionBytes:layout.separateVersionBytes,
          peakLiveBytes:layout.placement.peakLiveBytes,verifiedPlacements:layout.placement.objects}
      }};
    }catch(error){
      if(!(error instanceof RangeError)&&!(error instanceof WebAssembly.RuntimeError))throw error;
    }
  }
}
function recordRegion(stats,execution){
  const groups=execution.groups??1;
  stats.groups+=groups;stats.first??=execution;
  stats.consumers+=execution.consumers;stats.hostCalls+=execution.hostCalls;
  stats.materializedElements+=execution.materializedElements;
  stats.collectionOutputs+=execution.collectionOutputs??0;
  stats.capturedOldScalars+=execution.capturedOldScalars??0;
  stats.captureUses+=execution.captureUses??0;
  stats.iterations+=BigInt(execution.iterations);
  stats.copies+=BigInt(execution.estimatedCopiedElements);
  stats.cached&&=execution.cached;
  stats.compileNs+=execution.compileNs;
  stats.formats[execution.format]=(stats.formats[execution.format]??0)+groups;
  if(execution.versionGraph){
    const g=execution.versionGraph;
    for(const k of ["components","stages","avoidedStages","transfers","forkCopies","copiedBytes","separateVersionBytes","verifiedPlacements"])
      stats.graph[k]+=g[k];
    stats.graph.avoidedIterations+=BigInt(g.avoidedIterations);
    for(const k of ["requiredBytes","peakLiveBytes"])stats.graph[k]=Math.max(stats.graph[k],g[k]);
  }
}

// A run contains only total scalar entries with a proved demand cut.
// Independent versions may execute in first-use order; ordinary or
// partial requests separate runs. No physical result escapes the batch
// before its ordered mathematical evaluation has succeeded.
function executeOwnedRun(program,rows,functions,memo,resources,force,stats){
  const reference=()=>evaluateNativeEntries(program,rows.map(row=>row.request),memo);
  if(rows.length<2)return reference();
  const buckets=new Map(),identities=new WeakMap(),groups=new Map(),snapshots=[],
    workspace=regionWorkspace(resources,stats.workspace);
  let admittedBytes=0,witness,rawWitnesses=new WeakMap();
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
      const shape=row.plan.batchCut.shape,key=producerKey(row,env);
      let inputs=groups.get(shape);
      if(!inputs){inputs=new Map();groups.set(shape,inputs);}
      let bindings=inputs.get(snapshot);
      if(!bindings){bindings=new Map();inputs.set(snapshot,bindings);}
      let group=bindings.get(key);
      if(!group){group={rows:[],snapshot,work};bindings.set(key,group);}
      group.rows.push(row);row.group=group;

    }
    // Release the planning indexes before running any producer. Only
    // a group's remaining uses own its admitted input from this point.
    const graphs=versionGraphs(program,rows,functions),pending=new Set();
    const canExecuteGroup=g=>g.rows.length>=2&&g.rows[0].fn.resultType!=="ints";
    for(const row of rows)if(row.group&&(canExecuteGroup(row.group)||graphs.has(row.group)))pending.add(row.group);
    const completed=new Set();
    function finishGroup(group,values){
      group.rows.forEach((member,i)=>{member.value=values[i];member.done=true;retire(member);});
      group.rows.length=0;pending.delete(group);
    }
    buckets.clear();groups.clear();witness=undefined;rawWitnesses=undefined;
    for(const row of rows){
      if(row.done)continue;
      const group=row.group;
      const graph=graphs.get(group);
      if(graph&&!completed.has(graph)){
        completed.add(graph);
        const result=executeVersionGraph(program,graph,resources,workspace);
        if(result){
          recordRegion(stats,result.execution);
          for(const g of graph.groups)finishGroup(g,result.values.get(g));
          if(!pending.size)workspace.close();
          continue;
        }
        for(const g of graph.groups)if(!canExecuteGroup(g))pending.delete(g);
      }
      if(group&&canExecuteGroup(group)&&!group.failed){
        const result=executeGroup(program,group,resources,workspace);
        pending.delete(group);
        if(!pending.size)workspace.close();
        if(result){recordRegion(stats,result.execution);finishGroup(group,result.value);continue;}
        group.failed=true;
      }
      if(!pending.size)workspace.close();
      row.value=row.env?evaluateNativeEntry(row.fn,row.env,functions,memo):
        evaluateNativeEntries(program,[row.request],memo)[0];
      row.done=true;retire(row);
    }
    return rows.map(row=>row.value);
  }finally{close();}
}
export function evaluateNativeOwnedBatch(program,requests,memo,{resources=nativeResources,force=false,pointwiseDemand=true,denseFusion=true,fanoutFusion=true,algebraicDemand=true}={}){
  const functions=new Map(program.functions.map(f=>[f.name,f]));
  if(requests.some(r=>nativeMultiRegionCandidate(program,functions.get(r?.function))||
    (pointwiseDemand||denseFusion)&&nativePointwiseCandidate(program,functions.get(r?.function))||
    denseFusion&&fanoutFusion&&algebraicDemand&&nativeJointMomentCandidate(program,functions.get(r?.function)))){
    const graph=tryMultiGraph(program,requests,resources,false,pointwiseDemand,denseFusion,fanoutFusion,algebraicDemand);
    if(graph)return graph;
  }
  const values=[],
    stats={groups:0,consumers:0,hostCalls:0,iterations:0n,copies:0n,cached:true,compileNs:0,materializedElements:0,collectionOutputs:0,
      snapshots:0,peakSnapshotBytes:0,capturedOldScalars:0,captureUses:0,formats:Object.create(null),workspace:workspaceStats(),
      graph:{components:0,stages:0,avoidedStages:0,avoidedIterations:0n,transfers:0,
        forkCopies:0,copiedBytes:0,requiredBytes:0,separateVersionBytes:0,peakLiveBytes:0,verifiedPlacements:0}};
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
      plan=fn&&["int","bool","ints"].includes(fn.resultType)?regionPlan(program,fn,functions):undefined;
    if(plan?.batchCut){flushOrdinary();rows.push({fn,plan,request});}
    else{flushOwned();ordinary.push(request);}
  }
  flushOwned();flushOrdinary();
  if(!stats.groups)return {value:values};
  const common={groups:stats.groups,producerExecutions:stats.groups,consumers:stats.consumers,
    fallbackRequests:requests.length-stats.consumers,hostCalls:stats.hostCalls,materializedElements:stats.materializedElements,
    collectionOutputs:stats.collectionOutputs,intermediateMaterializedElements:0,
    ...(stats.captureUses?{capturedOldScalars:stats.capturedOldScalars,captureUses:stats.captureUses}:{}),
    iterations:stats.iterations.toString(),estimatedCopiedElements:stats.copies.toString(),
    cached:stats.cached,compileNs:stats.compileNs,formats:stats.formats,
    snapshots:stats.snapshots,peakSnapshotBytes:stats.peakSnapshotBytes,workspace:stats.workspace,
    ...(stats.graph.components?{versionGraph:{...stats.graph,avoidedIterations:String(stats.graph.avoidedIterations)}}:{})};
  return {value:values,execution:stats.groups===1?{...stats.first,...common}:
    {schema:"gs-code/native-owned-schedule-v1",backend:"wasm",...common}};
}

// --- Merged from src/native-owned-sequence.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Pure sequence state transitions with a compiler-owned private buffer.
// The recognizer is shared by the evaluator, emitter and length verifier.
// No caller-provided certificate is trusted. A step can append a fixed
// suffix or replace one existing cell, optionally under a pure guard.
// Every admitted operand read precedes mutation.
const cache=new WeakMap();
export function nativeSequenceBuilderPlan(fn,{totalCall}={}){
  if(!fn)return;
  // Contextual total-call evidence belongs to the caller's program,
  // not to a function-only cached recognizer.
  const immutable=Object.isFrozen(fn)&&!totalCall;
  if(immutable&&cache.has(fn))return cache.get(fn);
  let plan;
  const {body,parameters,requires,resultType}=fn;
  if(resultType==="ints"&&parameters[0]?.type==="ints"&&!requires.length){
    const isPrefix=e=>e?.op==="var"&&e.name===parameters[0].name;
    let update=body,guard,when;
    if(body.op==="if"){
      const [condition,yes,no]=body.args;
      if(isPrefix(no)){update=yes;guard=condition;when=true;}
      else if(isPrefix(yes)){update=no;guard=condition;when=false;}
    }
    const [prefix,second,third]=update.args??[];
    if(isPrefix(prefix)){
      const append=update.op==="ints_concat"&&second.op==="ints"&&second.args.length>0;
      const set=update.op==="ints_set"&&third!==undefined;
      const terms=append?second.args:set?[second,third]:undefined;
      if(terms?.every(e=>e.type==="int")){
        const roots=guard?[guard,...terms]:terms;
        const seen=new Set(),reads=new Set(),pending=roots.slice();
        let pure=true,indexedReads=true,independent=true;
        while(pending.length){
          const e=pending.pop();
          if(seen.has(e))continue;
          seen.add(e);
          if(e.op==="var")reads.add(e.name);
          if(isPrefix(e))independent=false;
          if(isNativeInvocation(e)&&!(e.op==="call"&&totalCall?.(e.callee))){pure=false;break;}
          for(let i=0;i<(e.args?.length??0);i++){
            const a=e.args[i];
            if(a.op==="var"&&a.name===parameters[0].name&&
              !(i===0&&(e.op==="ints_get"||e.op==="ints_len")))indexedReads=false;
            pending.push(a);
          }
        }
        if(pure){
          // Inlining must not expand compact DAGs or materialize/scan the
          // mutable prefix. These are cost decisions, not language limits.
          const occurrences=roots.slice();
          let work=0,inline=indexedReads;
          while(occurrences.length){
            if(++work>4*seen.size+16){inline=false;break;}
            for(const a of occurrences.pop().args??[])occurrences.push(a);
          }
          plan=Object.freeze({kind:append?"append":"set",parameters:Object.freeze(parameters.map(p=>p.name)),
            suffix:Object.freeze(terms.slice()),width:append?terms.length:0,inline,independent,reads:Object.freeze([...reads]),...(guard?{guard,when}:{})});
        }
      }
    }
  }
  if(immutable)cache.set(fn,plan);
  return plan;
}
// A variable-width suffix is still a private builder when neither its
// value nor its guard reads the accumulator. The caller establishes
// totality of the entire transition, including nested collection calls.
export function nativeConcatBuilderPlan(fn){
  if(!fn||fn.requires.length||fn.parameters[0]?.type!==fn.resultType||
    !(nativeSequenceElementType(fn.resultType)||fn.resultType==="text"))return;
  const name=fn.parameters[0].name,prefix=e=>e?.op==="var"&&e.name===name;
  let update=fn.body,guard,when;
  if(update.op==="if"){
    const [condition,yes,no]=update.args;
    if(prefix(no)){update=yes;guard=condition;when=true;}
    else if(prefix(yes)){update=no;guard=condition;when=false;}
  }
  if(!["ints_concat","seq_concat","text_concat"].includes(update.op)||!prefix(update.args[0]))return;
  const suffix=update.args[1],pending=guard?[suffix,guard]:[suffix],seen=new Set();
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(prefix(e))return;
    for(const a of e.args??[])pending.push(a);
  }
  return {suffix,guard,when};
}
export function nativeAppendPlan(fn){
  const plan=nativeSequenceBuilderPlan(fn);
  return plan?.kind==="append"&&!plan.guard?plan:undefined;
}
export function executeNativeAppend(plan,op,source,seed,captures,evaluate){
  const counted=op==="iterate";
  if(counted?source<=0n:source.length===0)return seed;
  const state=seed.slice(),env=new Map([[plan.parameters[0],state]]);
  const captureStart=counted?2:3;
  for(let j=0;j<captures.length;j++)env.set(plan.parameters[captureStart+j],captures[j]);
  function step(index,value){
    if(!counted)env.set(plan.parameters[1],value);
    env.set(plan.parameters[counted?1:2],index);
    if(plan.guard&&evaluate(plan.guard,env)!==plan.when)return;
    const values=plan.suffix.map(e=>evaluate(e,env));
    if(plan.kind==="set"){
      const [at,item]=values;
      if(at>=0n&&at<BigInt(state.length))state[Number(at)]=item;
    }else for(const v of values)state.push(v);
  }
  if(counted){
    for(let i=0n;i<source;i++)step(i);
  }else{
    const text=typeof source==="string";
    for(let i=0;i<source.length;i++)step(BigInt(i),text?BigInt(source.charCodeAt(i)):source[i]);
  }
  return Object.freeze(state);
}

// Shape-only induction for length proofs. Index/value expressions may
// contain calls; the proof caller establishes their totality separately.
// This deliberately does not enable an execution or mutation optimization.
export function nativeFixedSequenceLength(fn,resolve,memo=new Map()){
  if(!fn||fn.resultType!=="ints"||fn.parameters[0]?.type!=="ints"||fn.requires.length)return;
  if(memo.has(fn))return memo.get(fn);
  // Mark the unresolved entry before traversing dependencies. Canonical
  // GS has an acyclic call graph, but this also keeps shape inference total.
  memo.set(fn,undefined);
  const name=fn.parameters[0].name,seen=new Set(),pending=[fn.body];
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;seen.add(e);
    if(e.op==="var"&&e.name===name)continue;
    if(e.op==="ints_set"){pending.push(e.args[0]);continue;}
    if(e.op==="map_ints"){pending.push(e.args[0]);continue;}
    if(e.op==="if"){pending.push(e.args[1],e.args[2]);continue;}
    if(typeof resolve==="function"&&["call","iterate","fold"].includes(e.op)&&
      nativeFixedSequenceLength(resolve(e.callee),resolve,memo)){
      pending.push(e.args[e.op==="call"?0:1]);continue;
    }
    return;
  }
  const result=Object.freeze({kind:"set"});memo.set(fn,result);return result;
}

// --- Merged from src/native-owned-sequence.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Execution-only multi-input graph of immutable collection versions.
// The canonical source program is not rewritten. Only demanded, total
// expressions become physical stages; every remaining operation keeps
// the ordinary evaluator when the projection cannot establish ownership.

const plans=new WeakMap();
const scalarTypes=new Set(["int","bool"]);
const pureScalar=new Set(["var","literal","if","and","or","not","add","sub","mul","neg","eq","ne","lt","lte","gt","gte"]);
class Unsupported extends Error {}
const decline=()=>{throw new Unsupported();};

function programPlan(program){
  let plan=plans.get(program);
  if(!plan){
    plan={functions:new Map(program.functions.map(f=>[f.name,f])),candidates:new Map(),
      sinks:new Map(),transitions:new Map(),executables:new Map(),names:new Set(program.functions.map(f=>f.name))};
    plans.set(program,plan);
  }
  return plan;
}
export function nativeMultiRegionCandidate(program,fn){
  if(!fn)return false;
  const plan=programPlan(program),known=plan.candidates.get(fn.name);
  if(known!==undefined)return known;
  let multi=false,valid=nativeFunctionTotal(program,fn.name),pending=[fn.name],seen=new Set();
  while(valid&&pending.length){
    const name=pending.pop();if(seen.has(name))continue;seen.add(name);
    const f=plan.functions.get(name);
    if(!f||!["ints","int","bool"].includes(f.resultType)||
      f.parameters.some(p=>!["ints","int","bool"].includes(p.type))){valid=false;break;}
    multi||=f.parameters.filter(p=>p.type==="ints").length>1;
    pending.push(...nativeDependencies(f));
  }
  const result=valid&&multi&&fn.parameters.some(p=>p.type==="ints");
  plan.candidates.set(fn.name,result);return result;
}

// Total scalar wrappers are transparent to this demand cut. Keep
// collection producers and iteration declarations in their ordinary
// canonical form; substitute only scalar calls consuming regions.
export function nativeRegionScalarExpression(root,program,functions,allScalar=false,typedProducts=false){
  const expanded=new Map(),mandatory=new WeakMap(),
    scalar=typedProducts?nativeScalarProductType:t=>scalarTypes.has(t),
    sequence=typedProducts?t=>nativeSequenceElementType(t)!==undefined:t=>t==="ints";
  let work=0;
  const tick=()=>{if(++work>8192)decline();};
  // Do not turn a strict collection argument into an optional producer.
  // A region variable is already admitted; other expressions must
  // remain demanded on every lazy alternative after substitution.
  function required(template){
    if(mandatory.has(template))return mandatory.get(template);
    const names=mapNativeExpressionGraph([template],(e,args)=>{
      tick();
      if(e.op==="var")return new Set([e.name]);
      if(!args?.length)return new Set();
      const out=new Set(args[0]);
      if(e.op==="if"){
        for(const name of args[1])if(args[2].has(name))out.add(name);
      }else if(e.op!=="and"&&e.op!=="or"){
        for(const arg of args.slice(1))for(const name of arg)out.add(name);
      }
      return out;
    })[0];
    mandatory.set(template,names);return names;
  }
  function expand(body,depth){
    if(depth>64)decline();
    return mapNativeExpressionGraph([body],(e,args)=>{
      tick();
      if(e.op==="call"&&scalar(e.type)&&(allScalar||e.args.some(a=>sequence(a.type)))){
        const fn=functions.get(e.callee);
        if(!fn||fn.requires.length||!nativeFunctionTotal(program,fn.name)||
          fn.parameters.some(p=>!sequence(p.type)&&!scalar(p.type)))decline();
        let template=expanded.get(fn.name);
        if(!template){template=expand(fn.body,depth+1);expanded.set(fn.name,template);}
        if(!allScalar&&args.some((arg,i)=>sequence(arg.type)&&arg.op!=="var"&&!required(template).has(fn.parameters[i].name)))
          return {...e,args};
        const bindings=new Map(fn.parameters.map((p,i)=>[p.name,args[i]]));
        return mapNativeExpressionGraph([template],(node,children)=>{
          tick();
          if(node.op==="var"){
            if(!bindings.has(node.name))decline();
            return bindings.get(node.name);
          }
          return children?{...node,args:children}:node;
        })[0];
      }
      return args?{...e,args}:e;
    })[0];
  }
  try{return shareNativeExpressionRoots([expand(root,0)])[0];}
  catch(error){if(!(error instanceof Unsupported))throw error;}
}

// Compute the demanded record coordinates over the canonical execution
// DAG. A whole-value consumer dominates narrower paths; reconstructions
// and conditional alternatives transport their output demand backwards.
// The plan is a conservative observation cut, not a source rewrite.
const recordReadPlans=new WeakMap();
function recordDemandPlan(root,invocation,select){
  if(!invocation&&!select&&recordReadPlans.has(root))return recordReadPlans.get(root);
  const ordered=[],demands=new Map(),reads=new Map(),variables=new Map();
  mapNativeExpressionGraph([root],e=>{ordered.push(e);});
  function add(e,path){
    let paths=demands.get(e);
    if(!paths){paths=new Map();demands.set(e,paths);}
    if(paths.has("[]"))return;
    const key=JSON.stringify(path);
    if(!path.length||paths.size>=32||path.length>64){paths.clear();paths.set("[]",[]);}
    else paths.set(key,path);
  }
  add(root,[]);
  for(let i=ordered.length-1;i>=0;i--){
    const e=ordered[i],paths=demands.get(e);
    if(!paths)continue;
    const args=e.args??[],whole=paths.has("[]");
    if(e.op==="var"){
      // Interned variables normally share one node; retain the union
      // even when an execution graph supplies distinct occurrences.
      let known=variables.get(e.name);
      if(!known)variables.set(e.name,known=new Map());
      for(const [key,path] of paths)known.set(key,path);
      if(known.has("[]"))variables.set(e.name,new Map([["[]",[]]]));
    }else if(e.op==="field"&&args[1]?.op==="literal"){
      for(const path of paths.values())add(args[0],[args[1].value,...path]);
    }else if(e.op==="record"&&!whole){
      for(let j=0;j<args.length;j+=2)
        for(const path of paths.values())if(path[0]===args[j].value)add(args[j+1],path.slice(1));
    }else if(e.op==="if"){
      add(args[0],[]);
      const choice=select?.(args[0]);
      for(const path of paths.values()){
        if(choice!==false)add(args[1],path);
        if(choice!==true)add(args[2],path);
      }
    }else if(e.op==="and"||e.op==="or"){
      add(args[0],[]);
      const choice=select?.(args[0]);
      if(choice===undefined||choice===(e.op==="and"))add(args[1],[]);
    }else if(e.op==="seq_get"&&!whole&&nativeScalarProductType(e.type)){
      const sorted=[...paths.values()].sort((a,b)=>a.length-b.length||(JSON.stringify(a)<JSON.stringify(b)?-1:1)),
        minimal=[];
      for(const path of sorted)if(!minimal.some(p=>p.every((name,j)=>name===path[j])))minimal.push(path);
      reads.set(e,minimal.sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:1));
      add(args[0],[]);add(args[1],[]);
      for(const path of minimal)add(args[2],path);
    }else{
      const admitted=invocation?.(e);
      if(admitted)for(let j=0;j<args.length;j++){
        // Only an admitted invocation supplies a narrower exact
        // argument demand. Unrecognized operands keep whole demand.
        const needed=admitted[j];
        if(needed===undefined)add(args[j],[]);
        else for(const path of needed)add(args[j],path);
      }
      else for(const arg of args)add(arg,[]);
    }
  }
  const result={reads,variables:new Map([...variables].map(([name,paths])=>[name,[...paths.values()]]))};
  if(!invocation&&!select)recordReadPlans.set(root,result);
  return result;
}
export const nativeRecordReadPaths=(root,invocation,select)=>recordDemandPlan(root,invocation,select).reads;
export const nativeRecordVariablePaths=root=>recordDemandPlan(root).variables;

// Replace the maximal demanded collections of a scalar expression with
// region parameters. Lazy non-variable collections must be demanded
// on every alternative; a pure but optional long recurrence is not hoisted.
function scalarSink(plan,fn,program){
  if(plan.sinks.has(fn.name))return plan.sinks.get(fn.name);
  const root=nativeRegionScalarExpression(fn.body,program,plan.functions)??shareNativeExpressionRoots([fn.body])[0],
    collections=[],seen=new Set(),pending=[root];
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.type==="ints"){collections.push(e);continue;}
    const args=e.args??[];for(let i=args.length-1;i>=0;i--)pending.push(args[i]);
  }
  if(!collections.length){plan.sinks.set(fn.name,null);return;}
  const mandatory=mapNativeExpressionGraph([root],(node,args)=>{
    if(node.type==="ints")return new Set([node]);
    if(!args?.length)return new Set();
    const out=new Set(args[0]);
    if(node.op==="if"){
      for(const e of args[1])if(args[2].has(e))out.add(e);
    }else if(node.op!=="and"&&node.op!=="or")for(let i=1;i<args.length;i++)for(const e of args[i])out.add(e);
    return out;
  })[0];
  if(collections.some(e=>e.op!=="var"&&!mandatory.has(e))){plan.sinks.set(fn.name,null);return;}
  const scalar=fn.parameters.filter(p=>p.type!=="ints"),names=new Set(scalar.map(p=>p.name)),substitutions=new Map();
  for(const e of collections){
    let name="gs_region_"+substitutions.size;
    while(names.has(name))name+="_";
    names.add(name);substitutions.set(e,{op:"var",type:"ints",name});
  }
  let name="gs_region_sink_"+fn.name;
  while(plan.names.has(name))name+="_";
  plan.names.add(name);
  const body=mapNativeExpressionGraph([root],(node,args)=>substitutions.get(node)??
    (args?{...node,args}:node))[0];
  const sink={name,parameters:[...substitutions.values()].map(e=>({name:e.name,type:"ints"})).concat(scalar),
    resultType:fn.resultType,requires:[],ensures:[],body};
  const result={fn:sink,collections,scalar};plan.sinks.set(fn.name,result);return result;
}

// Inline iteration expressions use the same stage ABI as named
// declarations. The normalized callable is independent of the concrete
// seed expression and runtime values, so distinct callers can share it.
function iterationStage(plan,e){
  const key=e.op+":"+e.callee,known=plan.transitions.get(key);
  if(known)return known;
  const step=plan.functions.get(e.callee),map=e.op==="map_ints";
  if(!step||step.requires.length||step.parameters[0]?.type!==(map?"int":"ints")||
    step.parameters[1]?.type!=="int"||step.resultType!==(map?"int":"ints"))decline();
  const parameters=[{name:"s",type:"ints"},...(map?[]:[{name:"n",type:"int"}]),
    ...step.parameters.slice(2).map((p,i)=>({name:"c"+i,type:p.type}))];
  const vars=parameters.map(p=>({op:"var",type:p.type,name:p.name}));
  let name="gs_region_"+e.op+"_"+e.callee;
  while(plan.names.has(name))name+="_";
  plan.names.add(name);
  const fn={name,parameters,resultType:"ints",requires:[],ensures:[],
    body:{op:e.op,type:"ints",callee:e.callee,args:map?vars:[vars[1],vars[0],...vars.slice(2)]}};
  plan.transitions.set(key,fn);return fn;
}

// Scalar bindings can be reduced without touching physical data. Length
// is known geometry, not a materialized array read. The evaluator owns the
// arithmetic and lazy semantics; this planner does not reimplement them.
function scalarBinding(e,env,functions){
  let steps=0;
  function read(node){
    if(++steps>128||!scalarTypes.has(node.type))decline();
    if(node.op==="ints_len"){
      const a=node.args[0],value=a.op==="var"?env.get(a.name):undefined;
      if(!value||typeof value!=="object"||!Number.isSafeInteger(value.length))decline();
      return BigInt(value.length);
    }
    if(!pureScalar.has(node.op)||node.op==="var"&&!env.has(node.name))decline();
    return evaluateNative(node,env,functions,new Map(),read);
  }
  const value=read(e);
  if(typeof value!=="bigint"&&typeof value!=="boolean")decline();
  return value;
}
export function nativeRegionScalarBinding(e,env,functions){
  try{return scalarBinding(e,env,functions);}
  catch(error){if(!(error instanceof Unsupported))throw error;}
}
function stageWork(fn,env,functions,length){
  const seen=new Set(),pending=[fn.body];let iterations=0n,copies=0n;
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.op==="map_ints"&&e.type==="ints")iterations+=BigInt(length);
    if(e.op==="iterate"&&e.type==="ints"){
      let n;
      try{n=scalarBinding(e.args[0],env,functions);}catch(error){if(!(error instanceof Unsupported))throw error;}
      if(typeof n==="bigint"&&n>0n){
        iterations+=n;
        if(!nativeSequenceBuilderPlan(functions.get(e.callee))?.inline)copies+=n*BigInt(length);
      }
    }
    pending.push(...(e.args??[]));
  }
  return {iterations,copies};
}
const scalarKey=v=>typeof v==="boolean"?(v?"t":"f"):"i"+v;

// Build exact producer identities from admitted arrays and typed scalar
// values. Source declarations with nested collection calls are transparent
// at this boundary; atomic stages use their canonical GS bodies unchanged.
export function prepareNativeMultiGraph(program,requests,{snapshot,admitScalar,allowPointwise=false,algebraicOnly=false}){
  const plan=programPlan(program),functions=plan.functions,nodes=[],intern=new Map(),inputs=new Map(),sinks=new Map();
  let work=0,uses=0,sharedStages=0,avoidedIterations=0n,iterations=0n,copies=0n,multi=false;
  function input(value){
    const source=snapshot(value);if(!source)decline();
    let node=inputs.get(source);
    if(!node){node={id:nodes.length,length:value.length,input:source};nodes.push(node);inputs.set(source,node);}
    return node;
  }
  function collection(e,env){
    if(++work>8192)decline();
    if(e.op==="var"){
      const node=env.get(e.name);if(!node||typeof node!=="object")decline();
      return node;
    }
    if(e.type!=="ints")decline();
    if(e.op==="if")return collection(e.args[scalarBinding(e.args[0],env,functions)?1:2],env);
    if(e.op==="iterate"||e.op==="map_ints"){
      const fn=iterationStage(plan,e);
      if(!nativeFunctionTotal(program,e.callee))decline();
      const map=e.op==="map_ints",seed=e.args[map?0:1],values=[collection(seed,env)];
      if(!map)values.push(scalarBinding(e.args[0],env,functions));
      for(const a of e.args.slice(map?1:2))
        values.push(a.type==="ints"?collection(a,env):scalarBinding(a,env,functions));
      sinks.set(fn.name,fn);
      return appendStage(fn,values);
    }
    if(e.op!=="call")decline();
    const fn=functions.get(e.callee);if(!fn)decline();
    return invoke(fn,e.args.map((a,i)=>fn.parameters[i].type==="ints"?collection(a,env):scalarBinding(a,env,functions)));
  }
  function invoke(fn,values){
    if(++work>8192||fn.resultType!=="ints"||fn.requires.length||!nativeFunctionTotal(program,fn.name))decline();
    const env=new Map(fn.parameters.map((p,i)=>[p.name,values[i]]));
    // A forwarding declaration can select any immutable input. A
    // mutating stage below still owns only its first collection.
    if(fn.body.op==="var"||fn.body.op==="call")return collection(fn.body,env);
    if(fn.body.op==="if"&&allowPointwise){
      let choice;
      try{choice=scalarBinding(fn.body.args[0],env,functions);}
      catch(error){if(!(error instanceof Unsupported))throw error;}
      if(typeof choice==="boolean")return collection(fn.body.args[choice?1:2],env);
    }
    if(["iterate","map_ints"].includes(fn.body.op)){
      const seed=fn.body.args[fn.body.op==="iterate"?1:0],
        owner=fn.parameters.find(p=>p.type==="ints");
      if(seed.op!=="var"||seed.name!==owner?.name)return collection(fn.body,env);
    }
    return appendStage(fn,values);
  }
  function appendStage(fn,values){
    if(++work>8192||fn.parameters.some(p=>p.type!=="ints"&&!scalarTypes.has(p.type)))decline();
    const env=new Map(fn.parameters.map((p,i)=>[p.name,values[i]])),deps=[],args=[];
    for(let i=0;i<fn.parameters.length;i++){
      const p=fn.parameters[i],v=values[i];
      if(p.type==="ints"){if(!v||typeof v!=="object")decline();deps.push(v);}
      else{if(!admitScalar(v,p.type))decline();args.push(v);}
    }
    if(!deps.length)decline();
    multi||=deps.length>1;
    uses++;
    const key=JSON.stringify([fn.name,deps.map(n=>n.id),args.map(scalarKey)]);
    let node=intern.get(key);
    if(node){sharedStages++;avoidedIterations+=node.work.iterations;return node;}
    const estimate=stageWork(fn,env,functions,deps[0].length);
    iterations+=estimate.iterations;copies+=estimate.copies;
    node={id:nodes.length,fn,deps,args,length:deps[0].length,work:estimate};
    nodes.push(node);intern.set(key,node);return node;
  }
  try{
    const demands=requests.map(({fn,env},index)=>{
      if(!fn||!nativeFunctionTotal(program,fn.name)||
        !["ints","int","bool"].includes(fn.resultType)||
        fn.parameters.some(p=>!["ints","int","bool"].includes(p.type)))decline();
      const bindings=new Map(fn.parameters.map(p=>{
        const v=env.get(p.name);
        if(p.type==="ints")return [p.name,input(v)];
        if(!admitScalar(v,p.type))decline();
        return [p.name,v];
      }));
      if(fn.resultType==="ints")return {index,node:invoke(fn,fn.parameters.map(p=>bindings.get(p.name)))};
      const sink=scalarSink(plan,fn,program);if(!sink)decline();
      const deps=sink.collections.map(e=>collection(e,bindings)),args=sink.scalar.map(p=>bindings.get(p.name));
      multi||=deps.length>1;sinks.set(sink.fn.name,sink.fn);
      return {index,fn:sink.fn,deps,args};
    });
    if(!algebraicOnly&&(!uses||(!multi&&!allowPointwise)||
      (allowPointwise?iterations<64n:iterations<2048n&&(iterations<64n||copies<131072n))))return;
    // A small synthetic declaration set is validated against the same
    // canonical signatures. The original functions and identity remain
    // untouched; generated names do not depend on runtime values.
    const names=[...sinks.keys()].sort(),key=names.join("\u0000");
    let executable=plan.executables.get(key)?.deref();
    if(executable){plan.executables.delete(key);}
    else executable=validateNativeProgram({schema:program.schema,functions:[...program.functions,...names.map(name=>sinks.get(name))]});
    // Generated declarations have stable identities and immutable bodies.
    // Weak retention avoids keeping a second copy of large source graphs.
    while(plan.executables.size>=8)plan.executables.delete(plan.executables.keys().next().value);
    plan.executables.set(key,new WeakRef(executable));
    const validated=new Map(executable.functions.map(f=>[f.name,f]));
    for(const node of nodes)if(node.fn)node.fn=validated.get(node.fn.name);
    for(const demand of demands)if(demand.fn)demand.fn=validated.get(demand.fn.name);
    return {nodes,demands,executable,iterations,copies,sharedStages,avoidedIterations};
  }catch(error){if(!(error instanceof Unsupported))throw error;}
}

// Topological, demand-driven scheduling. Sources are loaded only on
// first use. Compare original demand order with a high fan-in-first
// order using the same independently verified physical allocator.
export function nativeMultiGraphEvents(graph,order=graph.demands){
  const events=[],ids=new Map();
  function ensure(node){
    const pending=[node];
    while(pending.length){
      const n=pending[pending.length-1];
      if(ids.has(n)){pending.pop();continue;}
      const missing=n.deps?.find(p=>!ids.has(p));
      if(missing){pending.push(missing);continue;}
      const write=ids.size;ids.set(n,write);pending.pop();
      events.push({write,node:n,reads:n.deps?.map(p=>ids.get(p))??[]});
    }
    return ids.get(node);
  }
  for(const d of order){
    if(d.node)events.push({demand:d,reads:[ensure(d.node)]});
    else events.push({demand:d,reads:d.deps.map(ensure)});
  }
  return events;
}
