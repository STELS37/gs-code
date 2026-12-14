// One asynchronous admission queue over an existing transactional batch
// executor. Neither batching nor transport changes the numeric contract.
import {generateNativeLanguageSessionTokensAsync} from "./native-language-model.mjs";
const fail=m=>{throw Error("GS language dispatch: "+m);};
const size=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>size(n)&&n>0;
const abortError=()=>Object.assign(Error("GS language dispatch: request cancelled"),{name:"AbortError",code:"GS_REQUEST_CANCELLED"});
// Compress common causal paths into maximal runs between branches and
// endpoints. The root is an opaque, engine-proven state identity, not a
// token hash or a context length. Never join equal suffixes of different
// histories. Work is linear in the submitted token rows.
export function planNativeLanguageSharedPrefixes(requests){
  if(!Array.isArray(requests)||!requests.length)fail("invalid prefix requests");
  const roots=new Map(),segments=[],paths=requests.map(()=>[]),terminal=new Set();
  let logicalRows=0,evaluatedRows=0;
  for(const [i,r] of requests.entries()){
    if(r.root===undefined||!positive(r.tokens?.length))fail("invalid prefix request");
    logicalRows+=r.tokens.length;
    let group=roots.get(r.root);if(!group){group=[];roots.set(r.root,group);}
    group.push(i);
  }
  const tasks=[];
  function split(members,offset,parent){
    const groups=new Map();
    for(const i of members){
      const tokens=requests[i].tokens;
      if(offset===tokens.length){terminal.add(parent);continue;}
      const token=tokens[offset];let group=groups.get(token);
      if(!group){group=[];groups.set(token,group);}group.push(i);
    }
    for(const group of groups.values())tasks.push({members:group,offset,parent});
  }
  for(const members of roots.values())split(members,0,null);
  for(let at=0;at<tasks.length;at++){
    const {members,offset,parent}=tasks[at],rootIndex=members[0],first=requests[rootIndex].tokens;
    let end=first.length;
    for(let j=1;j<members.length;j++){
      const tokens=requests[members[j]].tokens,limit=Math.min(end,tokens.length);
      let p=offset+1;while(p<limit&&tokens[p]===first[p])p++;end=p;
    }
    const index=segments.length,tokens=first.slice(offset,end);
    segments.push({rootIndex,parent,tokens,offset:evaluatedRows});
    evaluatedRows+=tokens.length;
    for(const i of members)paths[i].push(index);
    split(members,end,index);
  }
  return {segments,paths,terminal,logicalRows,evaluatedRows,eliminatedRows:logicalRows-evaluatedRows,rootGroups:roots.size};
}

export function createNativeLanguageDispatcher({openSession,stepBatch,config,stopTokens=[],checkpointCache},{
  maxBatchRequests=8,maxBatchTokens=128,maxOutputBytes=32*1024*1024,maxWaitMs=2,
  maxQueuedRequests=256,maxQueuedTokens=config?.maxSequenceLength,reuseTransitions=false
}={}){
  if(typeof openSession!=="function"||typeof stepBatch!=="function"||!positive(config?.vocabSize)||!positive(config?.maxSequenceLength)||
    ![maxBatchRequests,maxBatchTokens,maxOutputBytes,maxQueuedRequests,maxQueuedTokens].every(positive)||
    !Number.isFinite(maxWaitMs)||maxWaitMs<0||maxWaitMs>2147483647||typeof reuseTransitions!=="boolean")fail("invalid configuration");
  const c=Object.freeze({...config}),stops=[...stopTokens],owned=new WeakSet(),pending=new WeakMap();
  let queue=[],queuedTokens=0,timer,immediate,closed=false,running=false,serial=0,
    submitted=0,completed=0,failed=0,cancelled=0,waves=0,sharedWaves=0,sharedRequests=0,
    totalRows=0,evaluatedRows=0,eliminatedRows=0,eliminatedLayerRows=0,evaluatedOutputRows=0,prefixSharedWaves=0,
    transitionHits=0,transitionReusedRows=0,transitionOnlyWaves=0,
    outputBytes=0,peakQueued=0,peakWaveRows=0,peakWaveRequests=0,peakWaveOutputBytes=0,
    totalQueueMs=0,totalExecutionMs=0,sourceReadBytes=0,oversizedWaves=0;
  const limits=Object.freeze({maxBatchRequests,maxBatchTokens,maxOutputBytes,maxWaitMs,maxQueuedRequests,maxQueuedTokens});
  const now=()=>performance.now();
  function describe(){return {schema:"gs-code/native-language-dispatch-v1",limits,closed,running,queuedRequests:queue.length,queuedTokens,
    submitted,completed,failed,cancelled,waves,sharedWaves,sharedRequests,totalRows,evaluatedRows,eliminatedRows,
    eliminatedLayerRows,evaluatedOutputRows,prefixSharedWaves,transitionHits,transitionReusedRows,transitionOnlyWaves,outputBytes,peakQueued,
    peakWaveRows,peakWaveRequests,peakWaveOutputBytes,totalQueueMs,totalExecutionMs,sourceReadBytes,oversizedWaves,
    accounting:"Wave output and row targets; excludes persistent model state, kernel workspace and OS cache. Oversized individual steps run alone."};}
  function checkOwned(session){if(closed)fail("closed dispatcher");if(!owned.has(session))fail("unknown session");}
  function open(){if(closed)fail("closed dispatcher");const s=openSession();owned.add(s);return s;}
  function fork(session,options){checkOwned(session);if(pending.has(session))fail("session has a pending step");const s=session.fork(options);owned.add(s);return s;}
  function clearTimer(){
    if(timer!==undefined){clearTimeout(timer);timer=undefined;}
    if(immediate!==undefined){clearImmediate(immediate);immediate=undefined;}
  }
  function settle(job,error,result){
    if(job.done)return;
    job.done=true;pending.delete(job.session);job.signal?.removeEventListener("abort",job.abort);
    if(error){if(error.code==="GS_REQUEST_CANCELLED")cancelled++;else failed++;job.reject(error);}
    else{completed++;job.resolve(result);}
  }
  function remove(job){
    const i=queue.indexOf(job);
    if(i<0)return false;
    queue.splice(i,1);queuedTokens-=job.tokens.length;return true;
  }
  function selection(){
    if(!queue.length)return [];
    const first=queue[0],group=[first];let rows=first.tokens.length,bytes=first.bytes;
    if(rows>maxBatchTokens||bytes>maxOutputBytes)return group;
    for(let i=1;i<queue.length&&group.length<maxBatchRequests;i++){
      const j=queue[i];if(j.key!==first.key)continue;
      if(rows+j.tokens.length>maxBatchTokens||bytes+j.bytes>maxOutputBytes)break;
      rows+=j.tokens.length;bytes+=j.bytes;group.push(j);
    }
    return group;
  }
  function schedule(){
    if(running||closed||!queue.length){if(!queue.length||closed)clearTimer();return;}
    const group=selection(),rows=group.reduce((n,j)=>n+j.tokens.length,0),bytes=group.reduce((n,j)=>n+j.bytes,0),
      delay=Math.max(0,queue[0].queuedAt+maxWaitMs-now());
    if(group.length>=maxBatchRequests||rows>=maxBatchTokens||bytes>=maxOutputBytes||delay===0){
      if(immediate===undefined){clearTimer();immediate=setImmediate(()=>{immediate=undefined;drain();});}
    }else if(timer===undefined&&immediate===undefined)timer=setTimeout(()=>{timer=undefined;drain();},Math.ceil(delay));
  }
  function drain(){
    if(closed||running||!queue.length)return;
    clearTimer();running=true;
    const group=selection(),started=now(),valid=[];
    for(const job of group){
      remove(job);
      try{
        if(job.signal?.aborted)throw abortError();
        const state=job.session.describe();
        if(state.revision!==job.revision)fail("stale revision");
        if(state.length+job.tokens.length>c.maxSequenceLength)fail("context length exceeded");
        valid.push(job);
      }catch(error){settle(job,error);}
    }
    try{
      if(valid.length){
        const wave=++serial,rows=valid.reduce((n,j)=>n+j.tokens.length,0),bytes=valid.reduce((n,j)=>n+j.bytes,0);
        waves++;if(valid.length>1){sharedWaves++;sharedRequests+=valid.length;}
        if(rows>maxBatchTokens||bytes>maxOutputBytes)oversizedWaves++;
        peakWaveRows=Math.max(peakWaveRows,rows);peakWaveRequests=Math.max(peakWaveRequests,valid.length);
        peakWaveOutputBytes=Math.max(peakWaveOutputBytes,bytes);
        const begin=now(),batch=stepBatch(valid.map(j=>({session:j.session,tokens:j.tokens,expectedRevision:j.revision})),valid[0].options),
          elapsed=now()-begin;
        if(!Array.isArray(batch.results)||batch.results.length!==valid.length)fail("invalid batch result coverage");
        const sharing=batch.metrics?.prefixSharing,transition=batch.metrics?.transitionReuse,physicalRows=sharing?.evaluatedRows??rows,
          physicalOutputs=sharing?.evaluatedOutputRows??bytes/(c.vocabSize*4);
        totalExecutionMs+=elapsed;totalRows+=rows;evaluatedRows+=physicalRows;eliminatedRows+=rows-physicalRows;
        eliminatedLayerRows+=sharing?.eliminatedLayerRows??0;evaluatedOutputRows+=physicalOutputs;
        if((sharing?.eliminatedRows??0)>(transition?.reusedTokens??0))prefixSharedWaves++;
        transitionHits+=transition?.hits??0;transitionReusedRows+=transition?.reusedTokens??0;
        if(transition?.hits&&!physicalRows)transitionOnlyWaves++;
        outputBytes+=bytes;sourceReadBytes+=batch.metrics?.placement?.readBytes??0;
        for(const [i,job] of valid.entries()){
          const result=batch.results[i],queueMs=Math.max(0,started-job.queuedAt);
          totalQueueMs+=queueMs;
          // Shared wave costs are reported once by the dispatcher. A
          // member receipt does not pretend that all weight reads belong
          // to that member; wave ID identifies the common execution.
          settle(job,null,{...result,metrics:{...result.metrics,dispatch:{wave,requests:valid.length,rows,evaluatedRows:physicalRows,eliminatedRows:rows-physicalRows,
            evaluatedOutputRows:physicalOutputs,outputBytes:bytes,queueMs,executionMs:elapsed,...(sharing?{prefixSharing:structuredClone(sharing)}:{}),
            ...(transition?{transitionReuse:structuredClone(transition)}:{})}}});
        }
      }
    }catch(error){for(const job of valid)settle(job,error);}
    finally{running=false;schedule();}
  }
  function step(session,tokens,{backend="auto",groupTokens=true,logits="last",tileColumns=8192,expectedRevision,reuseTransitions:reuse=reuseTransitions,signal}={}){
    return new Promise((resolve,reject)=>{
      checkOwned(session);
      if(pending.has(session))fail("session has a pending step");
      if(signal?.aborted)throw abortError();
      if(signal!==undefined&&(typeof signal.addEventListener!=="function"||typeof signal.removeEventListener!=="function"))fail("invalid cancellation signal");
      if(!(Array.isArray(tokens)||tokens instanceof Uint32Array)||!tokens.length)fail("invalid token IDs");
      const ids=Array.from(tokens);
      if(!ids.every(t=>size(t)&&t<c.vocabSize))fail("invalid token IDs");
      const state=session.describe(),revision=expectedRevision??state.revision;
      if(!size(revision)||revision!==state.revision)fail("stale revision");
      if(state.length+tokens.length>c.maxSequenceLength)fail("context length exceeded");
      if(typeof backend!=="string"||typeof groupTokens!=="boolean"||!["last","all"].includes(logits)||!positive(tileColumns)||typeof reuse!=="boolean")fail("invalid step options");
      const bytes=(logits==="last"?1:tokens.length)*c.vocabSize*4;
      if(!positive(bytes)||queue.length>=maxQueuedRequests||queuedTokens+tokens.length>maxQueuedTokens)fail("queue capacity exceeded");
      const options={backend,groupTokens,logits,tileColumns,reuseTransitions:reuse},key=JSON.stringify(options),job={session,tokens:Uint32Array.from(ids),revision,
        signal,options,key,bytes,queuedAt:now(),resolve,reject,done:false};
      job.abort=()=>{if(remove(job)){settle(job,abortError());schedule();}};
      signal?.addEventListener("abort",job.abort,{once:true});
      pending.set(session,job);queue.push(job);queuedTokens+=job.tokens.length;
      submitted++;peakQueued=Math.max(peakQueued,queue.length);
      schedule();
    });
  }
  function release(session){
    checkOwned(session);const job=pending.get(session);
    if(job&&remove(job))settle(job,abortError());
    owned.delete(session);schedule();
  }
  async function generate(prompt,{maxNewTokens=32,stopTokens=stops,backend="auto",groupTokens=true,tileColumns=8192,reusePrefix=false,reuseTransitions:reuse=reusePrefix&&reuseTransitions,signal}={}){
    if(signal?.aborted)throw abortError();
    const session=open(),dispatch={waves:0,sharedWaves:0,queueMs:0,executionMs:0,transitionHits:0,transitionReusedRows:0};
    const facade={describe:()=>session.describe(),
      fork:()=>session.fork(),
      restore:saved=>{checkOwned(session);if(signal?.aborted)throw abortError();return session.restore(saved);},
      stepAsync:async(tokens,options)=>{
      const result=await step(session,tokens,{...options,reuseTransitions:reuse,signal}),d=result.metrics.dispatch;
      dispatch.waves++;if(d.requests>1)dispatch.sharedWaves++;
      dispatch.queueMs+=d.queueMs;dispatch.executionMs+=d.executionMs;
      if(result.metrics.transitionReuse){dispatch.transitionHits++;dispatch.transitionReusedRows+=result.metrics.transitionReuse.reusedTokens;}
      return result;
    }};
    try{
      const result=await generateNativeLanguageSessionTokensAsync(facade,c,prompt,{maxNewTokens,stopTokens,
        ...(reusePrefix&&checkpointCache?{checkpointCache}:{}),stepOptions:{backend,groupTokens,tileColumns}});
      if(signal?.aborted)throw abortError();
      return {...result,metrics:{...result.metrics,dispatch}};
    }finally{if(!closed)release(session);}
  }
  function close(){
    if(closed)return;
    closed=true;clearTimer();
    for(const j of queue)settle(j,abortError());
    queue=[];queuedTokens=0;
  }
  return Object.freeze({open,fork,step,generate,release,describe,close});
}
