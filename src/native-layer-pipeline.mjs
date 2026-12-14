// Execute the same ordered semantic generator with a bounded asynchronous
// lookahead. The existing staging owner enforces live bytes and range count.
const fail=m=>{throw Error("GS layer pipeline: "+m);};
const size=n=>Number.isSafeInteger(n)&&n>=0;
export function validateNativeLayerPipeline({prefetchBytes,prefetchDepth,prefetchRequests}){
  if(![prefetchBytes,prefetchDepth,prefetchRequests].every(size))fail("invalid prefetch budget");
}
export function runNativeLayerSerial(runner){
  let next=runner.next();
  try{while(!next.done)next=runner.next();return next.value;}
  finally{runner.return();}
}
export async function runNativeLayerPipeline(runner,{layerCount,prefetch,check=()=>{},
  prefetchBytes=32*1024*1024,prefetchDepth=1,prefetchRequests=32}={}){
  validateNativeLayerPipeline({prefetchBytes,prefetchDepth,prefetchRequests});
  if(!size(layerCount)||typeof prefetch!=="function"||typeof check!=="function")fail("invalid pipeline");
  const pending=new Map();
  let waitMs=0,admissionMs=0,peakLookahead=0;
  try{
    let next=runner.next(),index=0;
    while(!next.done){
      const i=next.value;
      if(i!==index++||i>=layerCount)fail("invalid ordered stage");
      const current=pending.get(i);
      if(current){
        const t=performance.now();await current.wait();waitMs+=performance.now()-t;
      }
      check();
      if(prefetchBytes&&prefetchRequests){
        const admission=[];
        for(let j=i+1;j<Math.min(layerCount,i+1+prefetchDepth);j++){
          if(pending.has(j))continue;
          const batch=prefetch(j,{maxBytes:prefetchBytes,maxRequests:prefetchRequests});
          if(batch.requestedReads){
            pending.set(j,batch);peakLookahead=Math.max(peakLookahead,j-i);
            if(batch.admitted)admission.push(batch.admitted());
          }else batch.close();
        }
        // Await the start, not completion, of speculative I/O. The
        // synchronous runner can then overlap the actual reads.
        if(admission.length){const t=performance.now();await Promise.all(admission);admissionMs+=performance.now()-t;}
      }
      check();
      next=runner.next();
      if(current){await current.close();pending.delete(i);}
    }
    if(index!==layerCount)fail("incomplete ordered stages");
    return {result:next.value,waitMs,admissionMs,peakLookahead};
  }finally{
    try{runner.return();}finally{await Promise.all([...pending.values()].map(b=>b.close()));}
  }
}
