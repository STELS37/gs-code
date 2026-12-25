// Model-local canonical causal addresses and weak materializations.
// A history is a persistent sequence of compact token runs. Incremental
// digests only locate candidates; exact token comparison proves equality.
// Different numerical states at the same address remain distinct.
import {createHash} from "node:crypto";
import {equalNativeTensorBits} from "./native-language-model.mjs";
import {nativeResourceClient,nativeResources} from "./native-resources.mjs";
const fail=m=>{throw Error("GS language state graph: "+m);};
export function createNativeLanguageStateGraph({empty,equivalent,resources=nativeResources,transitionCapacityBytes=16*1024*1024}){
  if(!Array.isArray(empty)||typeof equivalent!=="function"||!Number.isSafeInteger(transitionCapacityBytes)||transitionCapacityBytes<0)
    fail("invalid state graph");
  const histories=new Map(),materializations=new WeakMap(),owned=new WeakSet(),pathData=new WeakMap(),advances=new WeakMap();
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
  pathData.set(emptyPath,{id:0,hash:createHash("sha256").update("GS language causal tokens v1\0")});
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
  function certifyAdvance(parent,path){
    let destinations=advances.get(parent);
    if(!destinations){destinations=new WeakSet();advances.set(parent,destinations);}
    destinations.add(path);return path;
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
    pathData.set(proposed,{id:pathsCreated,parent:parent.path,segment,hash});
    let map=histories.get(key);
    if(map){
      for(const [id,ref] of map){
        const candidate=ref.deref();
        if(!candidate)continue; // finalizer owns metadata reclamation
        const started=performance.now();pathComparisons++;
        const equal=samePath(proposed,candidate);
        pathComparisonNs+=(performance.now()-started)*1e6;
        if(equal){pathsUnified++;return certifyAdvance(parent,candidate);}
      }
    }else{map=new Map();histories.set(key,map);}
    track(map,pathsCreated++,proposed,"path",key,segment.byteLength);return certifyAdvance(parent,proposed);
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
  // Transition receipts own only detached output payload. Their endpoints
  // are weak: the graph never becomes a second cache of model state.
  const transitions=new Map(),conflicted=new WeakMap();
  function conflicts(parent,path){
    let paths=conflicted.get(parent);if(!paths){paths=new WeakMap();conflicted.set(parent,paths);}
    let scopes=paths.get(path);if(!scopes){scopes=new Set();paths.set(path,scopes);}
    return scopes;
  }
  let transitionClient,transitionBytes=0,transitionHits=0,transitionMisses=0,transitionStores=0,
    transitionEvictions=0,transitionReclaimedBytes=0,transitionConflictCount=0,closed=false;
  const edgeCleanup=new FinalizationRegistry(({key,record})=>{
    if(transitions.get(key)!==record)return;
    removeTransition(key);transitionClient?.update(transitionBytes);
  });
  function removeTransition(key){
    const r=transitions.get(key);if(!r)return;
    transitions.delete(key);edgeCleanup.unregister(r.sourceToken);edgeCleanup.unregister(r.targetToken);
    transitionBytes-=r.bytes;transitionEvictions++;
  }
  function reclaimTransitions(target){
    const before=transitionBytes;
    while(transitionBytes>target&&transitions.size)removeTransition(transitions.keys().next().value);
    transitionReclaimedBytes+=before-transitionBytes;return transitionBytes;
  }
  function edgeKey(parent,path,scope){
    if(!owned.has(parent)||!advances.get(parent)?.has(path)||typeof scope!=="string")fail("invalid transition identity");
    return JSON.stringify([parent.id,pathData.get(path).id,scope]);
  }
  function findTransition(parent,path,scope,rows){
    if(rows!==1&&rows!==path.length-parent.length)fail("invalid transition output demand");
    const key=edgeKey(parent,path,scope),r=transitions.get(key),target=r?.target.deref();
    if(closed||!transitionCapacityBytes||conflicted.get(parent)?.get(path)?.has(scope)){transitionMisses++;return;}
    if(r&&(!target||r.source.deref()!==parent)){
      removeTransition(key);transitionClient?.update(transitionBytes);
    }
    if(!target||r.source.deref()!==parent||r.rows<rows){transitionMisses++;return;}
    const started=performance.now(),data=r.data.slice((r.rows-rows)*r.vocab),routing=r.routing.map(l=>({
      layer:l.layer,routing:{ids:l.routing.ids.slice(),weights:l.routing.weights.slice(),shape:l.routing.shape.slice()},
      metrics:{reused:true,tokens:0}}));
    transitions.delete(key);transitions.set(key,r);transitionHits++;
    transitionClient.run(()=>transitionClient.observe(Math.max(0,r.computeNs-(performance.now()-started)*1e6)));
    return {node:target,data,shape:[rows,r.vocab],perLayer:routing};
  }
  function rememberTransition(parent,path,scope,target,result,{computeNs=0}={}){
    const key=edgeKey(parent,path,scope);
    if(closed||!transitionCapacityBytes||conflicted.get(parent)?.get(path)?.has(scope))return false;
    if(!owned.has(target)||target.path!==path||target.length<=parent.length)fail("invalid transition target");
    const rows=result.shape?.[0],vocab=result.shape?.[1],data=result.data,
      routing=result.metrics?.perLayer??[];
    if(!Number.isSafeInteger(rows)||rows<1||!Number.isSafeInteger(vocab)||vocab<1||
      !(data instanceof Float32Array)||data.length!==rows*vocab||!Number.isFinite(computeNs)||computeNs<0||
      !Array.isArray(routing)||routing.some(l=>!ArrayBuffer.isView(l.routing?.ids)||!(l.routing?.weights instanceof Float32Array)||!Array.isArray(l.routing?.shape)))
      fail("invalid transition receipt");
    if(rows!==1&&rows!==target.length-parent.length)fail("invalid transition output extent");
    // A route's finite ordered contractions are replayable independently
    // of batch composition. Do not move exceptional outputs into that
    // equivalence class.
    const prior=transitions.get(key),previousTarget=prior?.target.deref();
    if(!data.every(Number.isFinite)||routing.some(l=>!l.routing.weights.every(Number.isFinite))){
      if(previousTarget){conflicts(parent,path).add(scope);removeTransition(key);transitionClient?.update(transitionBytes);transitionConflictCount++;}
      return false;
    }
    if(prior&&previousTarget){
      const n=Math.min(rows,prior.rows)*vocab;
      if(previousTarget!==target||prior.vocab!==vocab||
        !equalNativeTensorBits(prior.data,data,prior.data.length-n,data.length-n,n)||
        prior.routing.length!==routing.length||routing.some((l,i)=>{
          const p=prior.routing[i];return p.layer!==l.layer||p.routing.shape.length!==l.routing.shape.length||
            p.routing.shape.some((n,j)=>n!==l.routing.shape[j])||!equalNativeTensorBits(p.routing.ids,l.routing.ids)||
            !equalNativeTensorBits(p.routing.weights,l.routing.weights);
        })){
        conflicts(parent,path).add(scope);removeTransition(key);transitionClient?.update(transitionBytes);transitionConflictCount++;return false;
      }
      if(prior.rows>=rows)return true;
    }
    const bytes=data.byteLength+routing.reduce((n,l)=>n+l.routing.ids.byteLength+l.routing.weights.byteLength+128,0)+256+key.length*2,
      budget=resources===false?transitionCapacityBytes:Math.min(transitionCapacityBytes,resources.budget());
    if(bytes>budget)return false;
    transitionClient??=nativeResourceClient(resources,"language-transitions",reclaimTransitions);
    const record={source:new WeakRef(parent),target:new WeakRef(target),sourceToken:{},targetToken:{},rows,vocab,bytes,computeNs,
      data:data.slice(),routing:routing.map(l=>({layer:l.layer,routing:{ids:l.routing.ids.slice(),weights:l.routing.weights.slice(),shape:l.routing.shape.slice()}}))};
    transitionClient.run(()=>{
      if(prior)removeTransition(key);
      reclaimTransitions(budget-bytes);
      transitions.set(key,record);transitionBytes+=bytes;transitionStores++;
      edgeCleanup.register(parent,{key,record},record.sourceToken);
      edgeCleanup.register(target,{key,record},record.targetToken);
      transitionClient.update(transitionBytes);transitionClient.observe(computeNs);
    });
    return transitions.get(key)===record;
  }
  function close(){
    if(closed)return;closed=true;reclaimTransitions(0);transitionClient?.close();
  }
  function describe(){
    return {schema:"gs-code/native-language-state-graph-v1",pathsCreated,pathsUnified,pathComparisons,pathComparisonNs,
      materializationsCreated,unifiedMaterializations:unified,distinctVariants,comparisons,comparisonNs,
      weakPathEntries:pathEntries,weakStateEntries:stateEntries,historyTokenBytes:tokenBytes,
      transitions:{entries:transitions.size,estimatedBytes:transitionBytes,capacityBytes:transitionCapacityBytes,
        hits:transitionHits,misses:transitionMisses,stores:transitionStores,evictions:transitionEvictions,
        reclaimedBytes:transitionReclaimedBytes,conflicts:transitionConflictCount,retainedStateBytes:0},
      accounting:"Weak index entries and compact history runs may include dead objects until collection; state payload is owned by live cursors or retained checkpoints. JS/hash metadata is not included in token bytes."};
  }
  return Object.freeze({root,advance,intern,findTransition,rememberTransition,describe,close});
}
