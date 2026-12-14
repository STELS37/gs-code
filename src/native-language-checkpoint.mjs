// Exact checkpoints for sequence engines whose state cannot be truncated
// algebraically (recurrent, hybrid, or other history-dependent execution).
// The engine supplies its physical state-union accounting and fork/restore
// operations; this cache never copies or interprets component tensors.
import {nativeResourceClient,nativeResources} from "./native-resources.mjs";
const fail=m=>{throw Error("GS language checkpoint: "+m);};
const size=n=>Number.isSafeInteger(n)&&n>=0;
const samePrefix=(a,b)=>a.length<=b.length&&a.every((t,i)=>t===b[i]);
export function createNativeLanguageCheckpointCache({config,layerCount,describeSessions,scope,check=()=>{},
    resources=nativeResources,capacityBytes=64*1024*1024,maxEntries=32}={}){
  if(!size(config?.vocabSize)||!config.vocabSize||!size(layerCount)||!layerCount||
    typeof describeSessions!=="function"||typeof scope!=="function"||!size(capacityBytes)||!size(maxEntries)||!maxEntries)
    fail("invalid configuration");
  const entries=new Set();
  let closed=false,requests=0,hits=0,exactHits=0,reusedTokens=0,insertions=0,evictions=0,reclaimedBytes=0;
  function ensure(){if(closed)fail("closed cache");check();}
  function storage(extra=[]){
    const state=describeSessions([...entries].map(e=>e.session).concat(extra)),
      metadataPayloadBytes=[...entries].reduce((n,e)=>n+e.tokens.byteLength+e.logits.byteLength,0);
    return {state,metadataPayloadBytes,payloadBytes:state.physicalStateBytes+metadataPayloadBytes};
  }
  const describe=()=>({schema:"gs-code/native-language-checkpoint-cache-v1",capacityBytes,maxEntries,entries:entries.size,
    ...storage(),requests,hits,exactHits,reusedTokens,insertions,evictions,reclaimedBytes,
    accounting:"Unique retained recurrent buffers, PLE history, attention pages/indexes, token IDs and endpoint logits; live external contexts and model weights are separate."});
  const touch=e=>{entries.delete(e);entries.add(e);};
  function reclaim(target){
    let bytes=storage().payloadBytes,before=bytes;
    while(bytes>target&&entries.size){entries.delete(entries.values().next().value);evictions++;bytes=storage().payloadBytes;}
    reclaimedBytes+=before-bytes;return bytes;
  }
  const client=nativeResourceClient(resources,"language-checkpoints",reclaim);
  function lookup(ids,key){
    let best;
    for(const e of entries)if(e.key===key&&samePrefix(e.tokens,ids)&&(!best||best.tokens.length<=e.tokens.length))best=e;
    return best;
  }
  function restore(session,ids,options){
    ensure();
    const key=scope(options),best=lookup(ids,key),skip=best?.tokens.length??0,exactHit=skip===ids.length;
    // Do not truncate a recurrent state even when a longer checkpoint
    // shares all requested tokens. Only a stored boundary is a witness.
    if(best){
      const started=performance.now();
      session.restore(best.session);
      const result=exactHit?{schema:"gs-code/native-language-checkpoint-step-v1",length:skip,
        revision:session.describe().revision,shape:[1,config.vocabSize],data:best.logits.slice(),
        metrics:{tokens:0,logitRows:0,placement:{readBytes:0}}}:undefined;
      requests++;hits++;reusedTokens+=skip;if(exactHit)exactHits++;
      touch(best);client.observe(Math.max(0,best.computeNs-(performance.now()-started)*1e6));
      return {reusedTokens:skip,matchedTokens:skip,computedTokens:ids.length-skip,exactHit,eliminatedLayerRows:skip*layerCount,result};
    }
    requests++;
    return {reusedTokens:0,matchedTokens:0,computedTokens:ids.length,exactHit:false,eliminatedLayerRows:0};
  }
  function retain(ids,session,result,options,{computeNs=0}={}){
    ensure();
    if(!capacityBytes||!ids.length)return false;
    const key=scope(options),prior=lookup(ids,key);
    if(prior?.tokens.length===ids.length){touch(prior);return true;}
    if(session.describe().length!==ids.length||!(result?.data instanceof Float32Array)||
      result.data.length!==config.vocabSize)fail("inconsistent endpoint");
    const budget=resources===false?capacityBytes:Math.min(capacityBytes,resources.budget());
    if(ids.length*4+result.data.byteLength>budget)return false;
    const snapshot=session.fork(),physical=describeSessions([snapshot]).physicalStateBytes;
    if(physical+ids.length*4+result.data.byteLength>budget)return false;
    const entry={key,tokens:Uint32Array.from(ids),session:snapshot,logits:result.data.slice(),computeNs:Math.max(0,computeNs)};
    return client.run(()=>{
      entries.add(entry);insertions++;
      while(entries.size>maxEntries||storage().payloadBytes>budget){entries.delete(entries.values().next().value);evictions++;}
      client.observe(entry.computeNs);client.update(storage().payloadBytes);
      return entries.has(entry);
    })&&entries.has(entry);
  }
  function clear(){ensure();entries.clear();client.update(0);return describe();}
  function close(){if(!closed){closed=true;entries.clear();client.close();}}
  return Object.freeze({restore,retain,describe,clear,close});
}
