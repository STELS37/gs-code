// One-shot read-ahead of immutable matrix ranges. The source's asynchronous
// reader creates the original private packed handle; no intermediate copy.
// Staging is separate from retention: speculative reads do not count as
// demand, displace the resident set, or acquire an immortal cache identity.
import {nativeResources,nativeResourceClient} from "./native-resources.mjs";
const fail=m=>{throw Error("GS matrix prefetch: "+m);};
const capacity=n=>Number.isSafeInteger(n)&&n>=0;
export function createNativeMatrixPrefetch(source,{resources=nativeResources,onRead=()=>{}}={}){
  if(typeof source.matrixAsync!=="function")fail("source has no asynchronous reader");
  const staged=new Map(),batches=new Set(),tasks=new Set();
  let bytes=0,peakBytes=0,closed=false,pinned=false,scheduledReads=0,scheduledBytes=0,
    completedReads=0,completedBytes=0,consumedReads=0,consumedBytes=0,discardedBytes=0,failedReads=0,
    skippedBytes=0,skippedReads=0,pendingDemandReads=0;
  const client=nativeResourceClient(resources,"tensor-gguf-prefetch",()=>bytes);
  function account(next){
    if(next>0&&!pinned){client.begin();pinned=true;}
    bytes=next;peakBytes=Math.max(peakBytes,bytes);
    if(pinned){
      client.reserve(bytes);
      if(!bytes){pinned=false;client.end();if(closed)client.close();}
    }
  }
  function release(item){
    if(staged.get(item.key)===item)staged.delete(item.key);
    if(item.released)return;
    item.released=true;item.weight=undefined;account(bytes-item.bytes);
  }
  function discard(item){
    item.discard=true;
    if(item.done&&!item.released){
      if(item.weight)discardedBytes+=item.bytes;
      release(item);
    }
  }
  function take(key){
    const item=staged.get(key);
    if(!item)return;
    if(!item.done){pendingDemandReads++;discard(item);return;}
    if(!item.weight||item.discard)return;
    const w=item.weight;consumedReads++;consumedBytes+=item.bytes;release(item);return w;
  }
  function start(requests,{maxBytes=32*1024*1024,maxRequests=32}={}){
    if(closed)fail("closed staging");
    if(!capacity(maxBytes)||!capacity(maxRequests))fail("invalid staging capacity");
    // Only spend currently free shared bytes on speculation. Other active
    // clients can subsequently reserve memory, as with ordinary pinned
    // working sets; in-flight reads cannot be reclaimed mid-write.
    const headroom=resources===false?maxBytes:Math.max(0,resources.budget()-resources.stats().estimatedBytes);
    const allowance=Math.max(0,Math.min(maxBytes-bytes,headroom)),items=[];
    let reserved=0;
    for(const request of requests){
      if(staged.has(request.key))continue;
      if(items.length>=maxRequests||request.bytes>allowance-reserved){
        skippedReads++;skippedBytes+=request.bytes;continue;
      }
      const item={...request,done:false,released:false,discard:false,weight:undefined,error:undefined};
      items.push(item);staged.set(item.key,item);reserved+=item.bytes;
    }
    account(bytes+reserved);scheduledReads+=items.length;scheduledBytes+=reserved;
    const settled=Promise.all(items.map(async item=>{
      try{
        const weight=await source.matrixAsync(item.name,{slice:item.slice,columns:item.columns});
        if(weight.storageBytes!==item.bytes)fail("unexpected compact storage size");
        item.weight=weight;completedReads++;completedBytes+=item.bytes;onRead(item.bytes);
      }catch(error){item.error=error;failedReads++;}
      finally{
        item.done=true;
        if(item.discard||item.error){if(item.weight)discardedBytes+=item.bytes;release(item);}
      }
    }));
    tasks.add(settled);settled.then(()=>tasks.delete(settled),()=>tasks.delete(settled));
    let ended=false;
    const batch=Object.freeze({
      requestedReads:items.length,requestedBytes:reserved,
      async wait(){await settled;const failed=items.find(i=>i.error);if(failed)throw failed.error;},
      close(){
        if(!ended){ended=true;for(const item of items)discard(item);batches.delete(batch);}
        return settled;
      }
    });
    if(items.length)batches.add(batch);
    return batch;
  }
  function clear(){for(const b of batches)b.close();}
  function close(){
    if(!closed){closed=true;clear();if(!pinned)client.close();}
    if(tasks.size)return Promise.allSettled([...tasks]);
  }
  return Object.freeze({start,take,discard(key){const item=staged.get(key);if(item)discard(item);},clear,close,describe:()=>({stagedBytes:bytes,peakStagedBytes:peakBytes,stagedEntries:staged.size,
    scheduledReads,scheduledBytes,completedReads,completedBytes,consumedReads,consumedBytes,discardedBytes,failedReads,
    skippedReads,skippedBytes,pendingDemandReads})});
}
