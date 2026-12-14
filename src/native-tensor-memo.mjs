// Exact memoization of reconstructible tensor computations. Eager mode
// interns the dependency DAG. Adaptive mode anchors costly contractions to
// their actual admitted operands, so evicting an upstream graph identity
// cannot invalidate an otherwise reusable result. Cost estimates affect
// retention only; equality is always independently checked on full bits.
import {createHash} from "node:crypto";
import {nativeResourceClient,createNativeUtilityQueue} from "./native-resources.mjs";

const states=new WeakMap(),schema="gs-code/native-tensor-memo-v1";
const fail=m=>{throw new Error("GS tensor memo: "+m);};
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const validSize=n=>Number.isSafeInteger(n)&&n>=0;
const clockNs=()=>performance.now()*1e6;
const counters=()=>({hits:0,misses:0,inputHits:0,inputMisses:0,inputBytesCompared:0,immutableInputs:0,
  scalarProductsEliminated:0,restoredBytes:0,storedKernels:0,storedBytes:0,retentionSkipped:0,
  retentionRejected:0,measuredKernelNs:0,measuredCopyNs:0,estimatedAvoidedNs:0,
  sharedContractionHits:0,sharedContractionStores:0,crossRouteHits:0,measuredQualificationNs:0});
const graphProof="exact-admitted-inputs-and-ordered-dag-v1",valueProof="exact-operand-bits-and-ordered-contraction-v1";
const elapsed=(clock,start)=>{const v=clock()-start;return Number.isFinite(v)?Math.max(0,v):0;};
const fingerprint=view=>createHash("sha256").update(view).digest("hex");
function account(totals,metrics){for(const k of Object.keys(totals))totals[k]+=metrics[k];}
function hit(metrics,node,out,products){
  metrics.hits++;metrics.scalarProductsEliminated+=products;metrics.restoredBytes+=out.byteLength;
  metrics.hitOperations[node.op]=(metrics.hitOperations[node.op]??0)+1;
}
function parameterIds(){
  const ids=new WeakMap();let serial=0n;
  return parameter=>{let id=ids.get(parameter);if(id===undefined){id=String(++serial);ids.set(parameter,id);}return id;};
}

export function createNativeTensorMemo({maxBytes=16*1024*1024,maxEntries=4096,resources,policy="eager",minGainNs=2500}={}){
  if(!validSize(maxBytes)||!validSize(maxEntries)||!validSize(minGainNs)||!["eager","adaptive"].includes(policy))fail("invalid capacity or policy");
  if(policy==="adaptive")return createAdaptiveMemo({maxBytes,maxEntries,resources,minGainNs});
  const records=new Map(),parameterId=parameterIds();
  let serial=0n,bytes=0,payloadBytes=0,resultBytes=0,evictions=0,resultEvictions=0,closed=false;
  const totals=counters(),token=()=>String(++serial),entryBytes=key=>128+2*key.length;
  function remove(key){
    const record=records.get(key);if(!record)return;
    records.delete(key);bytes-=record.bytes;payloadBytes-=record.payload?.byteLength??0;evictions++;
    if(record.kind==="op"&&record.payload){resultBytes-=record.payload.byteLength;resultEvictions++;}
  }
  function reclaim(target){
    while(bytes>target&&records.size)remove(records.keys().next().value);
    return bytes;
  }
  const client=nativeResourceClient(resources,"tensor-computation-memo",reclaim);
  const update=()=>client.update(bytes),ensure=()=>{if(closed)fail("closed cache");};
  function touch(key,record){records.delete(key);records.set(key,record);}
  function insert(key,payload,kind="op"){
    const record={key,id:token(),kind,bytes:entryBytes(key)};
    const size=record.bytes+(payload?.byteLength??0);
    if(closed||size>maxBytes||maxEntries===0)return record;
    while(records.size>=maxEntries||bytes+size>maxBytes)remove(records.keys().next().value);
    if(payload){record.payload=Buffer.from(payload);record.bytes=size;payloadBytes+=payload.byteLength;}
    records.set(key,record);bytes+=record.bytes;update();
    return record;
  }
  function input(shape,value,parameter,metrics){
    if(closed)return token();
    if(parameter){metrics.immutableInputs++;return "p:"+parameterId(parameter);}
    if(!(value instanceof Float32Array))fail("expected admitted f32 input");
    const view=raw(value);
    if(entryBytes("")+view.byteLength>maxBytes||maxEntries===0){metrics.inputMisses++;return token();}
    const key=JSON.stringify(["input",shape,fingerprint(view)]),record=records.get(key);
    if(record){
      metrics.inputBytesCompared+=view.byteLength;
      if(record.payload.equals(view)){touch(key,record);metrics.inputHits++;return record.id;}
      metrics.inputMisses++;return token();
    }
    metrics.inputMisses++;return insert(key,view,"input").id;
  }
  function operation(key){
    const record=records.get(key);
    if(record){touch(key,record);return record;}
    return insert(key);
  }
  function publish(record,value,metrics){
    if(closed||records.get(record.key)!==record||record.payload)return false;
    const view=raw(value);
    if(record.bytes+view.byteLength>maxBytes){metrics.retentionRejected++;return false;}
    touch(record.key,record);reclaim(maxBytes-view.byteLength);
    if(records.get(record.key)!==record){update();return false;}
    record.payload=Buffer.from(view);record.bytes+=view.byteLength;
    payloadBytes+=view.byteLength;resultBytes+=view.byteLength;bytes+=view.byteLength;update();
    if(records.get(record.key)===record){metrics.storedBytes+=view.byteLength;return true;}return false;
  }
  function describe(){return {schema,policy,maxBytes,maxEntries,entries:records.size,estimatedBytes:bytes,payloadBytes,resultBytes,identityBytes:bytes-resultBytes,evictions,resultEvictions,closed,...totals};}
  function run(scope){
    const ids=new Map(),pending=new Map(),metrics={proof:graphProof,...counters(),hitOperations:{}};
    function bind(id,shape,value,parameter){ids.set(id,input(shape,value,parameter,metrics));}
    function before(id,node,args,shapes,out,{variant,cacheable=true,products=0}){
      const dependencies=args.map(a=>ids.get(a));
      if(dependencies.some(x=>x===undefined))fail("missing dependency identity");
      const key=JSON.stringify(["op",scope,variant,node.op,node.shape,shapes,dependencies]),record=operation(key);
      ids.set(id,record.id);
      if(!cacheable)return false;
      if(record.payload){
        if(record.payload.byteLength!==out.byteLength)fail("invalid cached result extent");
        raw(out).set(record.payload);hit(metrics,node,out,products);return true;
      }
      metrics.misses++;pending.set(id,record);return false;
    }
    function after(id,out){const record=pending.get(id);if(!record)return;pending.delete(id);if(publish(record,out,metrics))metrics.storedKernels++;}
    return runHandle(bind,before,after,metrics,totals,describe,false);
  }
  const handle=Object.freeze({describe,clear(){ensure();reclaim(0);update();return describe();},close(){if(closed)return;reclaim(0);closed=true;client.close();}});
  states.set(handle,{ensure,describe,run,proof:graphProof});return handle;
}

// Cost-ranked value boundaries. Inputs are reference-counted immutable byte
// snapshots; results own their exact comparison evidence, not graph IDs.
// A bounded frequency sketch only predicts utility (never proves equality).
function createAdaptiveMemo({maxBytes,maxEntries,resources,minGainNs}){
  const policy="adaptive",records=new Map(),snapshots=new Map(),priority=createNativeUtilityQueue(),parameterId=parameterIds(),totals=counters();
  let bytes=0,payloadBytes=0,resultBytes=0,evictions=0,closed=false,copyNsPerByte=.2,sketch,observations=0;
  const sketchCapacity=Math.min(8192,Math.floor(maxBytes/128));
  const copyCost=n=>600+n*copyNsPerByte;
  function observeCopy(n,ns){
    if(n>=1024&&ns>0)copyNsPerByte=.875*copyNsPerByte+.125*Math.max(.05,Math.min(10,ns/n));
  }
  function hashes(key){
    let a=0x811c9dc5,b=0x9e3779b9;
    for(let i=0;i<key.length;i++){const c=key.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b^c,0x85ebca6b);}
    return [a>>>0,b>>>0];
  }
  function frequency(key,increment){
    if(!sketch)return 1;
    const [a,b]=hashes(key),i=a%sketch.length,j=b%sketch.length;
    if(increment){
      if(sketch[i]<15)sketch[i]++;
      if(j!==i&&sketch[j]<15)sketch[j]++;
    }
    return Math.max(1,Math.min(sketch[i],sketch[j]));
  }
  function score(record,freq){
    // The full evidence size is a conservative denominator even when
    // several projections share the same operand snapshot.
    return Math.max(0,record.computeNs-copyCost(record.payloadSize)-minGainNs/2)*freq/Math.max(64,record.costBytes);
  }
  function release(s){
    if(--s.refs!==0)return;
    snapshots.delete(s.key);bytes-=s.bytes;payloadBytes-=s.payload.byteLength;
  }
  function remove(key){
    const r=records.get(key);if(!r)return;
    priority.remove(key);records.delete(key);
    bytes-=r.bytes;payloadBytes-=r.payload.byteLength;resultBytes-=r.payload.byteLength;evictions++;
    for(const s of r.snapshots)release(s);
  }
  function reclaim(target){
    while(bytes>target&&records.size)remove(priority.peek().key);
    if(bytes>target&&sketch){bytes-=sketch.byteLength;sketch=undefined;observations=0;}
    return bytes;
  }
  const client=nativeResourceClient(resources,"tensor-computation-memo",reclaim);
  const update=()=>client.update(bytes),ensure=()=>{if(closed)fail("closed cache");};
  function note(key){
    if(!sketch&&sketchCapacity>=16&&bytes+sketchCapacity<=maxBytes){
      sketch=new Uint8Array(sketchCapacity);bytes+=sketch.byteLength;update();
    }
    if(sketch&&++observations>=sketch.length*4){
      for(let i=0;i<sketch.length;i++)sketch[i]>>=1;
      observations=0;
      for(const [k,r] of records)priority.set(k,score(r,frequency(k,false)));
    }
    return frequency(key,true);
  }
  // Admission plans enough victims before changing any stored payload.
  // Shared operand evidence is counted as freed only after its last owner.
  function victims(required,keep,utility){
    if(required>maxBytes||maxEntries===0)return;
    const popped=[],counts=new Map();let freed=0;
    while(bytes+required-freed>maxBytes||records.size-popped.length>=maxEntries){
      const low=priority.peek();
      if(!low||low.priority>utility){
        for(const v of popped)priority.set(v.key,v.priority);
        return;
      }
      const v=priority.pop(),r=records.get(v.key);popped.push(v);freed+=r.bytes;
      for(const s of r.snapshots){
        const count=(counts.get(s)??0)+1;counts.set(s,count);
        if(count===s.refs&&!keep.has(s))freed+=s.bytes;
      }
    }
    return popped;
  }
  function publish(candidate,out,metrics,clock,computeNs){
    metrics.measuredKernelNs+=computeNs;
    if(closed||records.has(candidate.key))return false;
    const view=raw(out),payloadSize=view.byteLength,unique=new Map();
    for(const operand of candidate.operands)if(operand.view)unique.set(operand.key,operand);
    const evidence=[...unique.values()],metadata=192+2*candidate.key.length+16*evidence.length+2*(candidate.origin?.length??0),
      costBytes=metadata+payloadSize+evidence.reduce((n,s)=>n+s.view.byteLength+96+2*s.key.length,0);
    // Admission cost depends on actual copies (both input evidence and output).
    const newEvidence=evidence.filter(s=>!snapshots.has(s.key)),copied=payloadSize+newEvidence.reduce((n,s)=>n+s.view.byteLength,0),
      minimum=copyCost(payloadSize)+(candidate.freq===1?copyCost(copied):0)+minGainNs+(candidate.qualificationNs??0);
    if(computeNs<=minimum){metrics.retentionSkipped++;return false;}
    const required=metadata+payloadSize+newEvidence.reduce((n,s)=>n+s.view.byteLength+96+2*s.key.length,0),
      keep=new Set(evidence.map(s=>snapshots.get(s.key)).filter(Boolean)),
      description={computeNs,payloadSize,costBytes},utility=score(description,candidate.freq);
    const planned=victims(required,keep,utility);
    if(!planned){metrics.retentionRejected++;return false;}
    // Copy before commit; no caller-visible buffer becomes cache-owned.
    let output,created;
    const start=clock();
    try{
      output=Buffer.from(view);
      created=newEvidence.map(s=>({key:s.key,payload:Buffer.from(s.view),bytes:s.view.byteLength+96+2*s.key.length,refs:0}));
    }catch(e){
      for(const v of planned)priority.set(v.key,v.priority);
      if(e instanceof RangeError){metrics.retentionRejected++;return false;}throw e;
    }
    const ns=elapsed(clock,start);metrics.measuredCopyNs+=ns;observeCopy(copied,ns);
    for(const s of created){snapshots.set(s.key,s);bytes+=s.bytes;payloadBytes+=s.payload.byteLength;}
    const owned=evidence.map(s=>snapshots.get(s.key));for(const s of owned)s.refs++;
    for(const v of planned)remove(v.key);
    const record={...description,key:candidate.key,payload:output,snapshots:owned,bytes:metadata+payloadSize,
      ...(candidate.shared?{origin:candidate.origin}:{})};
    records.set(record.key,record);priority.set(record.key,score(record,candidate.freq));
    bytes+=record.bytes;payloadBytes+=payloadSize;resultBytes+=payloadSize;
    // Seed global retention with measured potential saving; subsequent
    // hits contribute the observed net saving of this cache.
    client.observe(Math.max(0,computeNs-copyCost(payloadSize)));update();
    if(records.get(record.key)===record){metrics.storedBytes+=copied;if(candidate.shared)metrics.sharedContractionStores++;return true;}return false;
  }
  function describe(){return {schema,policy,maxBytes,maxEntries,entries:records.size,estimatedBytes:bytes,payloadBytes,resultBytes,
    identityBytes:bytes-resultBytes,operandSnapshots:snapshots.size,evictions,resultEvictions:evictions,closed,minGainNs,copyNsPerByte,
    frequencyBytes:sketch?.byteLength??0,retainedResults:records.size,...totals};}
  function run(scope,clock,contractionPolicy){
    const bindings=new Map(),fingerprints=new Map(),pending=new Map(),metrics={proof:valueProof,...counters(),hitOperations:{}};
    function bind(id,shape,value,parameter){if(parameter){bindings.set(id,parameterId(parameter));metrics.immutableInputs++;}}
    function before(id,node,args,shapes,out,{variant,cacheable=true,products=0,values}){
      // The current measured policy targets expensive pure contractions.
      // Their outputs have independent storage, so admitted input views
      // remain valid through the kernel and can be snapshotted afterwards.
      if(!cacheable||products<1024||!["matmul","matmul_rows"].includes(node.op)||!values)return false;
      const operands=[],seenViews=new Map();
      for(let i=0;i<args.length;i++){
        const arg=args[i],p=bindings.get(arg);
        if(p!==undefined){operands.push({key:"p:"+p});continue;}
        const value=values[i];if(!(value instanceof Float32Array))return false;
        // Reject overlap even if a future layout adds in-place contractions.
        if(value.buffer===out.buffer&&value.byteOffset<out.byteOffset+out.byteLength&&out.byteOffset<value.byteOffset+value.byteLength)return false;
        const view=raw(value);let key=fingerprints.get(arg);
        if(key===undefined){key="v:"+view.byteLength+":"+fingerprint(view);fingerprints.set(arg,key);}
        const prior=seenViews.get(key);
        if(prior&&!prior.equals(view))return false;
        seenViews.set(key,view);
        const snapshot=snapshots.get(key);
        if(snapshot){
          metrics.inputBytesCompared+=view.byteLength;
          if(!snapshot.payload.equals(view)){metrics.inputMisses++;return false;}
          metrics.inputHits++;
        }else metrics.inputMisses++;
        operands.push({key,view});
      }
      const identity=[node.op,node.shape,shapes,operands.map(s=>s.key)];
      // The runtime admits these contractions under one ordered f32 policy.
      // Packed interpretation remains semantic; backend and threads do not.
      const shared=typeof contractionPolicy==="string"&&Array.isArray(variant)&&variant.length===3&&
        (variant[0]==="host"||variant[0]==="wasm-native"),
        origin=shared?String(scope[1])+":"+variant[0]:undefined,
        physicalKey=()=>JSON.stringify(["op",scope,variant,...identity]);
      let key=shared?JSON.stringify(["finite-ordered-contraction",contractionPolicy,variant.slice(1),...identity]):physicalKey(),
        record=records.get(key);
      if(!record&&shared){
        const physical=physicalKey(),prior=records.get(physical);
        if(prior){key=physical;record=prior;}
      }
      const freq=note(key);
      if(record){
        // Snapshot ownership guarantees that every dynamic operand was
        // compared above. A digest collision never authorizes a hit.
        if(record.payload.byteLength!==out.byteLength)fail("invalid cached result extent");
        const start=clock();raw(out).set(record.payload);
        const ns=elapsed(clock,start);metrics.measuredCopyNs+=ns;observeCopy(out.byteLength,ns);
        const saved=Math.max(0,record.computeNs-ns);
        metrics.estimatedAvoidedNs+=saved;client.observe(saved);
        priority.set(key,score(record,freq));
        if(record.origin!==undefined){metrics.sharedContractionHits++;if(record.origin!==origin)metrics.crossRouteHits++;}
        hit(metrics,node,out,products);return true;
      }
      metrics.misses++;pending.set(id,{key,operands,freq,start:clock(),shared,origin,physicalKey});return false;
    }
    function after(id,out){
      const item=pending.get(id);if(!item)return;pending.delete(id);
      const computeNs=elapsed(clock,item.start);
      if(item.shared){
        const started=clock();let finite=true;
        for(let i=0;i<out.length;i++)if(!Number.isFinite(out[i])){finite=false;break;}
        item.qualificationNs=elapsed(clock,started);metrics.measuredQualificationNs+=item.qualificationNs;
        // Exceptional results retain physical identity, including NaN bits.
        if(!finite){item.key=item.physicalKey();item.freq=note(item.key);item.shared=false;item.origin=undefined;}
      }
      if(publish(item,out,metrics,clock,computeNs))metrics.storedKernels++;
    }
    return runHandle(bind,before,after,metrics,totals,describe,true);
  }
  const handle=Object.freeze({describe,clear(){ensure();reclaim(0);update();return describe();},close(){if(closed)return;reclaim(0);closed=true;client.close();}});
  states.set(handle,{ensure,describe,run,proof:valueProof});return handle;
}
function runHandle(bind,before,after,metrics,totals,describe,valueAnchored){
  return {bind,before,after,valueAnchored,finish(){account(totals,metrics);return {...metrics,cache:describe()};},
    get scalarProductsEliminated(){return metrics.scalarProductsEliminated;},get hits(){return metrics.hits;}};
}
export function beginNativeTensorMemoRun(handle,scope,{clock=clockNs,contractionPolicy}={}){
  if(handle===undefined)return;
  const state=states.get(handle);if(!state)fail("expected a native tensor memo handle");state.ensure();return state.run(scope,clock,contractionPolicy);
}
export function describeNativeTensorMemo(handle){
  const state=states.get(handle);if(!state)fail("expected a native tensor memo handle");state.ensure();return state.describe();
}
export function summarizeNativeTensorMemo(handle,reports){
  if(handle===undefined)return;
  const state=states.get(handle);if(!state)fail("expected a native tensor memo handle");state.ensure();
  const result={proof:state.proof,...counters(),hitOperations:{}};
  for(const r of reports){
    if(!r)continue;
    for(const k of Object.keys(result))if(typeof result[k]==="number")result[k]+=r[k]??0;
    for(const [name,count] of Object.entries(r.hitOperations??{}))result.hitOperations[name]=(result.hitOperations[name]??0)+count;
  }
  return {...result,cache:state.describe()};
}
