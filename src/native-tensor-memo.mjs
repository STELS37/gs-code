// Reconstructible pure computation memo. Identity is an exact, interned
// dependency tuple; hashes only index admitted input bytes. Cached buffers
// are privately owned and copied into the verified execution layout.
import {createHash} from "node:crypto";
import {nativeResourceClient} from "./native-resources.mjs";

const states=new WeakMap(),schema="gs-code/native-tensor-memo-v1";
const fail=m=>{throw new Error("GS tensor memo: "+m);};
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const validSize=n=>Number.isSafeInteger(n)&&n>=0;
const entryBytes=key=>128+2*key.length; // estimated JS metadata, exact payload bytes

export function createNativeTensorMemo({maxBytes=16*1024*1024,maxEntries=4096,resources}={}){
  if(!validSize(maxBytes)||!validSize(maxEntries))fail("invalid capacity");
  const records=new Map(),parameters=new WeakMap();
  let serial=0n,bytes=0,payloadBytes=0,evictions=0,closed=false;
  const totals={hits:0,misses:0,inputHits:0,inputMisses:0,scalarProductsEliminated:0,restoredBytes:0};
  const token=()=>String(++serial);
  function remove(key){
    const record=records.get(key);if(!record)return;
    records.delete(key);bytes-=record.bytes;payloadBytes-=record.payload?.byteLength??0;evictions++;
  }
  function reclaim(target){
    while(bytes>target&&records.size)remove(records.keys().next().value);
    return bytes;
  }
  const client=nativeResourceClient(resources,"tensor-computation-memo",reclaim);
  const update=()=>client.update(bytes);
  const ensure=()=>{if(closed)fail("closed cache");};
  function touch(key,record){records.delete(key);records.set(key,record);}
  function insert(key,payload){
    const record={key,id:token(),bytes:entryBytes(key)};
    const size=record.bytes+(payload?.byteLength??0);
    if(closed||size>maxBytes||maxEntries===0)return record;
    while(records.size>=maxEntries||bytes+size>maxBytes)remove(records.keys().next().value);
    if(payload){record.payload=Buffer.from(payload);record.bytes=size;payloadBytes+=payload.byteLength;}
    records.set(key,record);bytes+=record.bytes;update();
    return record;
  }
  function input(shape,value,parameter,metrics){
    if(closed)return token();
    if(parameter){
      let id=parameters.get(parameter);
      if(id===undefined){id=token();parameters.set(parameter,id);}
      metrics.immutableInputs++;
      return id;
    }
    if(!(value instanceof Float32Array))fail("expected admitted f32 input");
    const view=raw(value);
    if(entryBytes("")+view.byteLength>maxBytes||maxEntries===0){metrics.inputMisses++;return token();}
    const key=JSON.stringify(["input",shape,createHash("sha256").update(view).digest("hex")]),record=records.get(key);
    if(record){
      // No trust in the fingerprint: verify the entire admitted bit sequence.
      metrics.inputBytesCompared+=view.byteLength;
      if(record.payload.equals(view)){touch(key,record);metrics.inputHits++;return record.id;}
      metrics.inputMisses++;return token();
    }
    metrics.inputMisses++;return insert(key,view).id;
  }
  function operation(key){
    const record=records.get(key);
    if(record){touch(key,record);return record;}
    return insert(key);
  }
  function publish(record,value){
    if(closed||records.get(record.key)!==record||record.payload)return false;
    const view=raw(value);
    if(record.bytes+view.byteLength>maxBytes)return false;
    touch(record.key,record);reclaim(maxBytes-view.byteLength);
    if(records.get(record.key)!==record){update();return false;}
    record.payload=Buffer.from(view);record.bytes+=view.byteLength;
    payloadBytes+=view.byteLength;bytes+=view.byteLength;update();
    return records.get(record.key)===record;
  }
  function describe(){
    return {schema,maxBytes,maxEntries,entries:records.size,estimatedBytes:bytes,payloadBytes,evictions,closed,...totals};
  }
  const handle=Object.freeze({describe,clear(){ensure();reclaim(0);update();return describe();},
    close(){if(closed)return;reclaim(0);closed=true;client.close();}});
  states.set(handle,{ensure,input,operation,publish,describe,totals});
  return handle;
}
export function beginNativeTensorMemoRun(handle,scope){
  if(handle===undefined)return;
  const state=states.get(handle);if(!state)fail("expected a native tensor memo handle");state.ensure();
  const ids=new Map(),pending=new Map(),metrics={proof:"exact-admitted-inputs-and-ordered-dag-v1",
    hits:0,misses:0,inputHits:0,inputMisses:0,inputBytesCompared:0,immutableInputs:0,scalarProductsEliminated:0,
    restoredBytes:0,storedKernels:0,hitOperations:{}};
  function bind(id,shape,value,parameter){
    ids.set(id,state.input(shape,value,parameter,metrics));
  }
  function before(id,node,args,shapes,out,{variant,cacheable=true,products=0}){
    const dependencies=args.map(a=>ids.get(a));
    if(dependencies.some(x=>x===undefined))fail("missing dependency identity");
    // No commutative sorting, approximation, or reliance on graph-local IDs.
    const key=JSON.stringify(["op",scope,variant,node.op,node.shape,shapes,dependencies]);
    const record=state.operation(key);ids.set(id,record.id);
    if(!cacheable)return false;
    if(record.payload){
      if(record.payload.byteLength!==out.byteLength)fail("invalid cached result extent");
      raw(out).set(record.payload);metrics.hits++;metrics.scalarProductsEliminated+=products;
      metrics.restoredBytes+=out.byteLength;metrics.hitOperations[node.op]=(metrics.hitOperations[node.op]??0)+1;
      return true;
    }
    metrics.misses++;pending.set(id,record);return false;
  }
  function after(id,out){
    const record=pending.get(id);if(!record)return;
    pending.delete(id);if(state.publish(record,out))metrics.storedKernels++;
  }
  function finish(){
    for(const k of Object.keys(state.totals))state.totals[k]+=metrics[k];
    return {...metrics,cache:state.describe()};
  }
  return {bind,before,after,finish,get scalarProductsEliminated(){return metrics.scalarProductsEliminated;},get hits(){return metrics.hits;}};
}

export function describeNativeTensorMemo(handle){
  const state=states.get(handle);if(!state)fail("expected a native tensor memo handle");state.ensure();return state.describe();
}
export function summarizeNativeTensorMemo(handle,reports){
  if(handle===undefined)return;
  const result={proof:"exact-admitted-inputs-and-ordered-dag-v1",hits:0,misses:0,inputHits:0,inputMisses:0,
    inputBytesCompared:0,immutableInputs:0,scalarProductsEliminated:0,restoredBytes:0,storedKernels:0,hitOperations:{}};
  for(const r of reports){
    if(!r)continue;
    for(const k of Object.keys(result))if(typeof result[k]==="number")result[k]+=r[k]??0;
    for(const [name,count] of Object.entries(r.hitOperations??{}))result.hitOperations[name]=(result.hitOperations[name]??0)+count;
  }
  return {...result,cache:describeNativeTensorMemo(handle)};
}
