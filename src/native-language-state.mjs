// Model-local canonical causal addresses and weak materializations.
// A history is a persistent sequence of compact token runs. Incremental
// digests only locate candidates; exact token comparison proves equality.
// Different numerical states at the same address remain distinct.
import {createHash} from "node:crypto";
import {equalNativeTensorBits} from "./native-tensor-numeric.mjs";
const fail=m=>{throw Error("GS language state graph: "+m);};
export function createNativeLanguageStateGraph({empty,equivalent}){
  if(!Array.isArray(empty)||typeof equivalent!=="function")fail("invalid state graph");
  const histories=new Map(),materializations=new WeakMap(),owned=new WeakSet(),pathData=new WeakMap();
  let pathsCreated=1,pathsUnified=0,pathComparisons=0,pathComparisonNs=0,
    materializationsCreated=1,unified=0,comparisons=0,comparisonNs=0,distinctVariants=0,
    pathEntries=0,stateEntries=0,tokenBytes=0;
  // Weak indexes never keep tensor payloads alive. Finalizers remove
  // only their own entry, even if a replacement has since been installed.
  function remove({map,key,ref,kind,bucket,bytes}){
    if(map.get(key)!==ref)return;
    map.delete(key);
    if(kind==="path"){
      pathEntries--;tokenBytes-=bytes;
      if(!map.size&&histories.get(bucket)===map)histories.delete(bucket);
    }else stateEntries--;
  }
  const cleanup=new FinalizationRegistry(remove);
  function track(map,key,value,kind,bucket,bytes=0){
    const ref=new WeakRef(value);
    map.set(key,ref);
    if(kind==="path"){pathEntries++;tokenBytes+=bytes;}else stateEntries++;
    cleanup.register(value,{map,key,ref,kind,bucket,bytes},ref);
  }
  function node(path,payload,id){
    const result=Object.freeze({id,path,length:path.length,states:Object.freeze(payload)});
    owned.add(result);return result;
  }
  const emptyPath=Object.freeze({length:0});
  pathData.set(emptyPath,{hash:createHash("sha256").update("GS language causal tokens v1\0")});
  const root=node(emptyPath,empty,0);
  // Compare backward across different run boundaries. A shared ancestor
  // proves the entire remaining prefix in constant time.
  function samePath(a,b){
    if(a.length!==b.length)return false;
    let x=pathData.get(a),y=pathData.get(b),ai=x.segment?.length??0,bi=y.segment?.length??0;
    while(a.length&&b.length){
      if(a===b&&ai===bi)return true;
      const n=Math.min(ai,bi);
      if(!equalNativeTensorBits(x.segment,y.segment,ai-n,bi-n,n))return false;
      ai-=n;bi-=n;
      if(!ai){a=x.parent;x=pathData.get(a);ai=x.segment?.length??0;}
      if(!bi){b=y.parent;y=pathData.get(b);bi=y.segment?.length??0;}
    }
    return a===emptyPath&&b===emptyPath;
  }
  function advance(parent,tokens){
    if(!owned.has(parent)||!tokens?.length||!Number.isSafeInteger(parent.length+tokens.length))fail("invalid causal transition");
    const segment=Uint32Array.from(tokens,t=>{
      if(!Number.isSafeInteger(t)||t<0||t>0xffffffff)fail("invalid token edge");
      return t;
    }),hash=pathData.get(parent.path).hash.copy();
    // Process-local lookup; the exact u32 comparison is independent
    // of the digest and of how callers partition the token stream.
    hash.update(Buffer.from(segment.buffer,segment.byteOffset,segment.byteLength));
    const length=parent.length+segment.length,key=length+":"+hash.copy().digest("hex"),
      proposed=Object.freeze({length});
    pathData.set(proposed,{parent:parent.path,segment,hash});
    let map=histories.get(key);
    if(map){
      for(const [id,ref] of map){
        const candidate=ref.deref();
        if(!candidate)continue; // finalizer owns metadata reclamation
        const started=performance.now();pathComparisons++;
        const equal=samePath(proposed,candidate);
        pathComparisonNs+=(performance.now()-started)*1e6;
        if(equal){pathsUnified++;return candidate;}
      }
    }else{map=new Map();histories.set(key,map);}
    track(map,pathsCreated++,proposed,"path",key,segment.byteLength);return proposed;
  }
  function intern(path,states){
    if(!pathData.has(path)||!Array.isArray(states)||states.length!==root.states.length)fail("invalid materialization");
    if(path===emptyPath){
      if(states===root.states||equivalent(states,root.states))return root;
      fail("inconsistent empty materialization");
    }
    let map=materializations.get(path);if(!map){map=new Map();materializations.set(path,map);}
    let variants=0;
    for(const [key,ref] of map){
      const candidate=ref.deref();
      if(!candidate){
        cleanup.unregister(ref);remove({map,key,ref,kind:"state"});continue;
      }
      variants++;
      const started=performance.now();comparisons++;
      const equal=states===candidate.states||equivalent(states,candidate.states);
      comparisonNs+=(performance.now()-started)*1e6;
      if(equal){unified++;return candidate;}
    }
    if(variants)distinctVariants++;
    const result=node(path,states,materializationsCreated++);
    track(map,result.id,result,"state");return result;
  }
  function describe(){
    return {schema:"gs-code/native-language-state-graph-v1",pathsCreated,pathsUnified,pathComparisons,pathComparisonNs,
      materializationsCreated,unifiedMaterializations:unified,distinctVariants,comparisons,comparisonNs,
      weakPathEntries:pathEntries,weakStateEntries:stateEntries,historyTokenBytes:tokenBytes,
      accounting:"Weak index entries and compact history runs may include dead objects until collection; state payload is owned by live cursors or retained checkpoints. JS/hash metadata is not included in token bytes."};
  }
  return Object.freeze({root,advance,intern,describe});
}
