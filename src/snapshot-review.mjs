// A disposable, immutable comparison result belongs to an ordered pair
// of semantic roots, not to the agent that first requested it.
import {performance} from "node:perf_hooks";
import {nativeResourceClient} from "./native-resources.mjs";
import {compareAccess} from "./change.mjs";

// Comparison results contain ordinary records and arrays. Count the
// retained object graph once, freezing nested results so no consumer can
// mutate a report seen by another agent. This is a memory weight, not an
// exact V8 heap measurement; shared strings may be counted more than once.
function sealReport(report){
  let bytes=0;
  const seen=new WeakSet(),pending=[report];
  while(pending.length){
    const value=pending.pop();
    if(typeof value==="string"){bytes+=24+value.length*2;continue;}
    if(value===null||typeof value!=="object"){bytes+=8;continue;}
    if(seen.has(value)){bytes+=8;continue;}
    seen.add(value);bytes+=64;
    if(Array.isArray(value)){
      bytes+=value.length*8;
      for(const child of value)pending.push(child);
    }else for(const [key,child] of Object.entries(value)){
      bytes+=24+key.length*2;pending.push(child);
    }
    Object.freeze(value);
  }
  return bytes;
}

export function createSnapshotReviewCache(resources){
  const entries=new Map();
  let estimatedBytes=0,hits=0,misses=0,builds=0,evictions=0,bypasses=0,failures=0,
    computeNs=0,savedNs=0,closed=false;
  function remove(key){
    const entry=entries.get(key);
    if(entry){entries.delete(key);estimatedBytes-=entry.bytes;}
  }
  // Participate in the same resource policy as decoded blocks, compiler
  // state and native computations. Only reconstructible reports are
  // registered; the pinned roots themselves are never reclaimed here.
  const resource=nativeResourceClient(resources,"snapshot-review",target=>{
    while(estimatedBytes>target&&entries.size){
      remove(entries.keys().next().value);evictions++;
    }
    return estimatedBytes;
  });
  function review(before,after){
    if(closed)throw Error("Snapshot review cache closed");
    const key=before.snapshotHash+":"+after.snapshotHash;
    return resource.run(()=>{
      const entry=entries.get(key);
      if(entry){
        hits++;entries.delete(key);entries.set(key,entry);
        savedNs+=entry.costNs;resource.observe(entry.costNs);
        return entry.report;
      }
      misses++;
      const started=performance.now();
      let report,bytes;
      try{
        report=compareAccess(before,after);
        bytes=sealReport(report)+key.length*2+256;
      }catch(error){failures++;throw error;}
      const costNs=Math.max(0,Math.round((performance.now()-started)*1e6));
      builds++;computeNs+=costNs;
      // A report larger than the entire current allowance would never
      // survive release; avoid displacing smaller useful resident data.
      if(bytes>resources.budget()){bypasses++;return report;}
      entries.set(key,{report,bytes,costNs});estimatedBytes+=bytes;
      resource.update(estimatedBytes);
      resource.observe(costNs);
      return report;
    });
  }
  return Object.freeze({review,
    stats:()=>({entries:entries.size,estimatedBytes,hits,misses,builds,evictions,bypasses,failures,computeNs,savedNs}),
    close(){if(!closed){closed=true;entries.clear();estimatedBytes=0;resource.close();}}});
}
