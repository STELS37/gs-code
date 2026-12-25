// Host bindings for the GS-owned intrusive graph. The host names values
// and owns payloads; the machine region is authoritative for counts,
// outgoing edges, the retirement worklist and recycled edge records.
import {kernelHex} from "../scripts/legacy-archive/generated/native-storage-ownership.mjs";
import {storageSharedKernelModule} from "./native-storage-lifetime.mjs";

const fail=reason=>{throw new Error("GS storage: "+reason);};
const recordWords=4,headerWords=8,maxWords=1073741808;
let module;
export function createStorageOwnershipRecords(memory){
  let words,retainWord,dropWord,drainWord,base,high=headerWords,live=0;
  let calls=0,drains=0,retiredRecords=0,peakWords=0;
  function reserve(records){
    if(!Number.isSafeInteger(records)||records<0)fail("invalid ownership record demand");
    const required=high+recordWords*Math.max(0,records-(words?.[5]??0));
    if(required>maxWords)fail("ownership region capacity exceeded");
    if(words&&required<=words.length)return;
    const size=Math.min(maxWords,Math.max(64,required,(words?.length??0)*2));
    const next=memory.allocate(Uint32Array,size);
    let binding;
    try{
      if(words)next.set(words.subarray(0,high));
      module??=storageSharedKernelModule(kernelHex);
      binding=memory.bind(next,module);
    }catch(error){memory.release(next);throw error;}
    if(words)memory.release(words);
    words=next;base=binding.base;
    retainWord=binding.run["owner_retain$word"];dropWord=binding.run["owner_drop$word"];drainWord=binding.run["owner_drain$word"];
    peakWords=Math.max(peakWords,size);
  }
  function claim(){
    let p=words[4];
    if(p){words[4]=words[p];words[5]--;}
    else{p=high;high+=recordWords;}
    words.fill(0,p,p+recordWords);
    return p;
  }
  function recycle(p){
    words[p]=words[4];words[4]=p;words[5]++;
  }
  function count(p){return words[p];}
  function admit(p){
    const n=count(p);
    if(!n||n===4294967295)fail("owner count exhausted");
  }
  function retain(p){
    admit(p);calls++;
    if(!retainWord(words.length,base,p)||words[3])fail("invalid ownership machine state");
  }
  function create(children){
    reserve(children.length+1);
    const p=claim();
    words[p]=1;
    let head=0;
    for(const child of children){
      const edge=claim();
      words[edge]=child;words[edge+1]=head;head=edge;
      retain(child);
    }
    words[p+1]=head;live++;
    return p;
  }
  function matches(p,children){
    const ids=new Set(children);
    for(let edge=words[p+1];edge;edge=words[edge+1]){
      if(!ids.delete(words[edge]))return false;
    }
    return ids.size===0;
  }
  function release(p,childCount,retire){
    // The first machine invocation performs the decrement and an
    // initial local quantum. A non-retiring owner skips the work loop.
    let budget=Math.min(65536,Math.max(1,childCount));
    calls++;
    if(!dropWord(words.length,base,p,budget)||words[3])fail("invalid ownership machine state");
    if(words[p])return false;
    drains++;
    while(words[0]||words[2]){
      budget=Math.min(65536,budget*2);
      calls++;drains++;
      if(!drainWord(words.length,base,budget)||words[3])fail("invalid ownership machine state");
    }
    let error;
    while(words[1]){
      const id=words[1];words[1]=words[id+2];
      try{retire(id);}catch(cause){error??=cause;}
      recycle(id);live--;retiredRecords++;
    }
    releaseEmpty();
    if(error)throw error;
    return true;
  }
  function releaseEmpty(){
    if(!live&&words){
      memory.release(words);words=retainWord=dropWord=drainWord=undefined;base=0;high=headerWords;
    }
  }
  return Object.freeze({reserve,create,admit,retain,matches,release,releaseEmpty,
    metrics:()=>({liveRecords:live,regionBytes:words?.byteLength??0,
      usedWords:high,freeRecords:words?.[5]??0,peakRegionBytes:peakWords*4,
      machineCalls:calls,cascadeCalls:drains,retiredRecords})});
}
