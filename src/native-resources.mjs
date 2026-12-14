// Shared accounting for disposable resident computation across native
// subsystems. Authoritative state is never registered here. Clients pin
// their working set through operations and reclaim only at safe boundaries.
const defaultBudget=64*1024*1024;
function capacity(n){
  if(!Number.isSafeInteger(n)||n<0)throw new Error("Invalid native resource capacity");
  return n;
}
export function createNativeResourcePool({maxBytes=defaultBudget,policy="auto",halfLife=32,feedbackEntries=256,feedbackWindow=32}={}){
  maxBytes=capacity(maxBytes);
  if(!["auto","adaptive","lru"].includes(policy)||!Number.isSafeInteger(halfLife)||halfLife<1||!Number.isSafeInteger(feedbackEntries)||feedbackEntries<1||!Number.isSafeInteger(feedbackWindow)||feedbackWindow<16)throw Error("Invalid resource retention policy");
  const clients=new Map();
  let scopedBudget=Infinity;
  const effectiveBudget=()=>Math.min(maxBytes,scopedBudget);
  let serial=0,clock=0,used=0,trimming=false,reclaims=0,reclaimedBytes=0,errors=0,observations=0,peakAccountedBytes=0,evictedUtilityNs=0;
  const decayed=entry=>entry.benefit*2**(-(clock-entry.observedAt)/halfLife);
  const replayable=entry=>entry.atomic&&entry.retainHistory;
  let otherBytes=0,activePins=0,selectedPolicy=policy==="auto"?"adaptive":policy;
  const compareRank=(a,b)=>Number(b.oversize)-Number(a.oversize)||a.entry.priority-b.entry.priority||
    a.score-b.score||a.entry.last-b.entry.last||a.entry.id-b.entry.id;
  const rankItem=(entry,choice,budget,bytes)=>({entry,oversize:entry.atomic&&bytes>budget,
    score:choice==="adaptive"?decayed(entry)/bytes:0});
  function rank(entries,choice,budget){
    return [...entries].filter(c=>!c.pins&&c.bytes>0)
      .map(entry=>rankItem(entry,choice,budget,entry.bytes))
      .sort(compareRank).map(c=>c.entry);
  }
  // Alternative policies replay only serialized, fixed-size atomic demands.
  // The shadows contain integer IDs and byte counts, never cached payloads.
  // Both see the same observed cost estimates and ranking implementation.
  const feedback=policy==="auto"?{
    shadows:["adaptive","lru"].map(name=>({name,resident:new Map(),bytes:0,misses:0,estimatedMissNs:0,recentMissNs:0,window:[],windowIndex:0})),
    active:false,samples:0,epochSamples:0,switches:0,resets:0,actualMisses:0,actualEstimatedMissNs:0,
    generation:0,lastResetReason:null,lastDecision:null
  }:undefined;
  const drop=(shadow,id)=>{
    const bytes=shadow.resident.get(id);
    if(bytes!==undefined){shadow.bytes-=bytes;shadow.resident.delete(id);}
  };
  function resetFeedback(reason){
    if(!feedback)return;
    feedback.generation++;
    if(feedback.active){
      feedback.resets++;feedback.lastResetReason=reason;
      for(const s of feedback.shadows){s.resident.clear();s.bytes=0;s.recentMissNs=0;s.window.length=0;s.windowIndex=0;}
      feedback.active=false;feedback.epochSamples=0;
    }
    selectedPolicy="adaptive";
  }
  function replayTrim(s,budget){
    if(s.bytes<=budget)return;
    // A replayable client is indivisible. The common case needs one
    // victim: select it in one pass, without building and sorting arrays.
    let first;
    for(const [id,bytes] of s.resident){
      const entry=clients.get(id);
      if(!entry){drop(s,id);continue;}
      const item=rankItem(entry,s.name,budget,bytes);
      if(!first||compareRank(item,first)<0)first=item;
    }
    if(s.bytes<=budget)return;
    if(!first)throw Error("Invalid resource replay accounting");
    drop(s,first.entry.id);
    if(s.bytes<=budget)return;
    const rest=[];
    for(const [id,bytes] of s.resident)rest.push(rankItem(clients.get(id),s.name,budget,bytes));
    rest.sort(compareRank);
    for(const {entry} of rest){if(s.bytes<=budget)break;drop(s,entry.id);}
  }
  function learn(entry){
    if(!feedback)return;
    if(scopedBudget!==Infinity||activePins||otherBytes||!replayable(entry)||!entry.bytes||
        !entry.beginEligible||entry.beginGeneration!==feedback.generation||entry.observations!==entry.beginObservations+1){
      resetFeedback("non-serial-or-unmeasured-demand");return;
    }
    const budget=effectiveBudget();
    if(!feedback.active){
      // Start at actual contention. In the no-pressure path no shadow
      // allocations, per-access scans or counterfactual rankings are needed.
      if(used<=budget)return;
      sweep();
      if(used<=budget)return;
      const resident=[];
      for(const c of clients.values())if(c.bytes){
        if(!replayable(c)||resident.length>=feedbackEntries){resetFeedback("metadata-capacity");return;}
        resident.push(c);
      }
      for(const s of feedback.shadows){
        for(const c of resident){s.resident.set(c.id,c.bytes);s.bytes+=c.bytes;}
        replayTrim(s,budget);
      }
      feedback.active=true;return;
    }
    const cost=entry.sampleNs;
    for(const s of feedback.shadows){
      const previous=s.resident.get(entry.id),miss=previous===undefined;
      if(miss){s.misses++;s.estimatedMissNs+=cost;}
      const sample=miss?cost:0;
      if(s.window.length<feedbackWindow)s.window.push(sample);
      else{s.recentMissNs-=s.window[s.windowIndex];s.window[s.windowIndex]=sample;s.windowIndex=(s.windowIndex+1)%feedbackWindow;}
      s.recentMissNs=Math.max(0,s.recentMissNs+sample);
      s.resident.set(entry.id,entry.bytes);s.bytes+=entry.bytes-(previous??0);
      replayTrim(s,budget);
      if(s.resident.size>feedbackEntries){resetFeedback("metadata-capacity");return;}
    }
    feedback.samples++;feedback.epochSamples++;
    if(entry.beginBytes===0){feedback.actualMisses++;feedback.actualEstimatedMissNs+=cost;}
    // Choose using a bounded recent window so a phase that has ended
    // cannot indefinitely dominate a new workload. Do not force a physical copy or
    // evict solely to make actual residency equal to either shadow.
    if(feedback.epochSamples>=16&&feedback.epochSamples%8===0){
      const current=feedback.shadows.find(s=>s.name===selectedPolicy),
        alternative=feedback.shadows.find(s=>s.name!==selectedPolicy);
      if(alternative.recentMissNs<current.recentMissNs*.9){
        feedback.lastDecision=Object.freeze({sample:feedback.samples,from:selectedPolicy,to:alternative.name,
          previousEstimatedNs:current.recentMissNs,alternativeEstimatedNs:alternative.recentMissNs});
        selectedPolicy=alternative.name;feedback.switches++;
      }
    }
  }
  function feedbackReport(){
    if(!feedback)return {};
    return {selectedPolicy,feedback:{active:feedback.active,samples:feedback.samples,epochSamples:feedback.epochSamples,
      switches:feedback.switches,resets:feedback.resets,lastResetReason:feedback.lastResetReason,lastDecision:feedback.lastDecision,
      actualMisses:feedback.actualMisses,actualEstimatedMissNs:feedback.actualEstimatedMissNs,
      metadataEntries:feedback.shadows.reduce((n,s)=>n+s.resident.size,0),maxEntriesPerPolicy:feedbackEntries,windowSamples:feedbackWindow,
      alternatives:Object.fromEntries(feedback.shadows.map(s=>[s.name,{residentEntries:s.resident.size,
        residentBytes:s.bytes,misses:s.misses,estimatedMissNs:s.estimatedMissNs,recentMissNs:s.recentMissNs}]))}};
  }
  function remove(id){
    const entry=clients.get(id);
    if(entry){used-=entry.bytes;activePins-=entry.pins;if(!replayable(entry))otherBytes-=entry.bytes;clients.delete(id);
      if(feedback)for(const s of feedback.shadows)drop(s,id);if(entry.pins)resetFeedback("closed-active-client");}
  }
  const registry=new FinalizationRegistry(remove);
  function account(entry,bytes){
    bytes=capacity(bytes);
    if(!entry.retainHistory&&bytes<entry.bytes)entry.benefit*=bytes/entry.bytes;
    if(!replayable(entry)){otherBytes+=bytes-entry.bytes;if(bytes!==entry.bytes)resetFeedback("mixed-resource-accounting");}
    used+=bytes-entry.bytes;entry.bytes=bytes;peakAccountedBytes=Math.max(peakAccountedBytes,used);
  }
  function sweep(){
    for(const [id,entry] of clients)if(!entry.ref.deref())remove(id);
  }
  function trim({choice=selectedPolicy,maxEvictedUtilityNs=Infinity}={}){
    if(trimming||used<=effectiveBudget())return;
    trimming=true;
    try{
      sweep();
      // Explicit semantic priority tiers remain intact. Within a tier,
      // measured decaying savings per byte determine retention. Unknown
      // entries retain their previous LRU order. Freeze scores for a pass.
      const candidates=rank(clients.values(),choice,effectiveBudget());
      let allowance=maxEvictedUtilityNs;
      for(const entry of candidates){
        if(used<=effectiveBudget())break;
        if(entry.pins||!clients.has(entry.id))continue;
        const client=entry.ref.deref();
        if(!client){remove(entry.id);continue;}
        const before=entry.bytes,target=Math.max(0,before-(used-effectiveBudget()));
        // Reclaim callbacks can discard an entire non-atomic entry too.
        // Charge its full resident utility before attempting reclamation.
        const utility=decayed(entry);
        if(utility>allowance)break;
        try{
          const retained=client.reclaim(target);
          if(!Number.isSafeInteger(retained)||retained<0||retained>before)
            throw new Error("Invalid native reclaim accounting");
          if(retained<before){
            reclaims++;reclaimedBytes+=before-retained;
            const lost=utility*(before-retained)/before;
            evictedUtilityNs+=lost;allowance=Math.max(0,allowance-lost);
          }
          if(replayable(entry)&&retained!==0)resetFeedback("non-atomic-reclaim");
          account(entry,retained);
        }catch{
          // Memory optimization cannot turn a committed transaction into
          // an apparent failure. Retain conservative accounting and expose
          // the failed reclaim attempt; another client may still release.
          errors++;resetFeedback("reclaim-error");
        }
      }
    }finally{trimming=false;}
  }
  function register(kind,reclaim,{priority=0,retainHistory=false,atomic=false}={}){
    if(typeof kind!=="string"||!kind||typeof reclaim!=="function")throw new Error("Invalid native resource client");
    if(!Number.isSafeInteger(priority)||priority<0)throw new Error("Invalid native resource priority");
    if(typeof retainHistory!=="boolean"||typeof atomic!=="boolean")throw Error("Invalid resource retention options");
    const id=++serial,entry={id,kind,priority,retainHistory,atomic,bytes:0,pins:0,last:++clock,benefit:0,observedAt:clock,observations:0,sampleNs:0,beginBytes:0,beginObservations:0,beginGeneration:0,beginEligible:false,expectedBytes:0,ref:undefined};
    let closed=false;
    const ensure=()=>{if(closed)throw new Error("Native resource client closed");};
    const client=Object.freeze({
      reclaim,
      begin(){
        ensure();
        if(activePins||!replayable(entry))resetFeedback("nested-or-mixed-demand");
        if(!entry.pins){entry.beginBytes=entry.bytes;entry.beginObservations=entry.observations;
          if(feedback){entry.beginGeneration=feedback.generation;entry.beginEligible=!activePins&&replayable(entry);}}
        entry.pins++;activePins++;
      },
      update(bytes){ensure();if(bytes!==entry.bytes)resetFeedback("external-accounting");account(entry,bytes);if(!entry.pins)trim();},
      // A pinned temporary workspace is not a retention decision. Under
      // ordinary cache pressure compare its utility at release; a scoped
      // execution budget still trims before the physical allocation.
      reserve(bytes){
        ensure();if(!entry.pins)throw Error("Native resource reservation requires a pin");
        if(feedback&&replayable(entry)&&bytes){
          if(entry.expectedBytes&&entry.expectedBytes!==bytes)resetFeedback("resized-atomic-demand");
          entry.expectedBytes=bytes;
        }
        account(entry,bytes);if(scopedBudget!==Infinity)trim();
      },
      observe(benefitNs){
        ensure();
        if(!Number.isFinite(benefitNs)||benefitNs<0)throw Error("Invalid resource benefit");
        clock++;entry.benefit=Math.min(Number.MAX_SAFE_INTEGER,decayed(entry)+benefitNs);
        entry.observedAt=clock;entry.observations++;entry.last=clock;entry.sampleNs=benefitNs;observations++;
        if(!entry.pins)resetFeedback("unleased-observation");
      },
      end(){
        ensure();if(!entry.pins)throw new Error("Unbalanced native resource pin");
        entry.pins--;activePins--;entry.last=++clock;if(!entry.pins){learn(entry);trim();}
      },
      run(fn){
        client.begin();
        try{return fn();}finally{client.end();}
      },
      close(){
        if(closed)return;
        closed=true;registry.unregister(client);remove(id);
      }
    });
    entry.ref=new WeakRef(client);clients.set(id,entry);
    registry.register(client,id,client);return client;
  }
  function stats(){
    sweep();
    const kinds=Object.create(null);
    let pinnedBytes=0;
    for(const entry of clients.values()){
      const kind=kinds[entry.kind]??={clients:0,estimatedBytes:0,pinnedBytes:0,measuredClients:0,estimatedUtilityNs:0};
      kind.clients++;kind.estimatedBytes+=entry.bytes;
      if(entry.bytes&&entry.observations){kind.measuredClients++;kind.estimatedUtilityNs+=decayed(entry);}
      if(entry.pins){kind.pinnedBytes+=entry.bytes;pinnedBytes+=entry.bytes;}
    }
    return {maxBytes:effectiveBudget(),...(scopedBudget<maxBytes?{configuredMaxBytes:maxBytes}:{}),estimatedBytes:used,pinnedBytes,overBudgetBytes:Math.max(0,used-effectiveBudget()),
      policy,halfLife,observations,peakAccountedBytes,evictedUtilityNs,...feedbackReport(),
      clients:clients.size,reclaims,reclaimedBytes,reclaimErrors:errors,kinds};
  }
  // A synchronous workload may temporarily reduce the disposable-cache
  // allowance without changing the persistent pool configuration.
  function withBudget(bytes,fn){
    bytes=capacity(bytes);
    if(typeof fn!=="function")throw Error("Invalid native resource operation");
    const previous=scopedBudget;
    scopedBudget=Math.min(previous,bytes);resetFeedback("scoped-budget");
    try{trim();return fn();}finally{scopedBudget=previous;trim();}
  }
  // A nonmutating quote for adding a pinned, temporary working set.
  // Use the SAME retention policy as trim, not a second cache ranking.
  // Partial non-atomic clients may in fact release a different amount;
  // the final reservation checks actual accounted bytes.
  function quoteWorkspace(bytes){
    bytes=capacity(bytes);sweep();
    const budget=effectiveBudget(),need=Math.max(0,used+bytes-budget);
    let remaining=need,reclaimBytes=0,evictedUtilityNs=0;
    for(const entry of need?rank(clients.values(),selectedPolicy,budget):[]){
      if(!remaining)break;
      const release=entry.atomic?entry.bytes:Math.min(entry.bytes,remaining);
      remaining=Math.max(0,remaining-release);reclaimBytes+=release;
      // The callback may reclaim more than requested. Quote its full
      // utility as a conservative upper estimate of opportunity cost.
      evictedUtilityNs+=decayed(entry);
    }
    return {bytes,budget,accountedBytes:used,reclaimBytes,evictedUtilityNs,
      feasible:remaining===0,shortfallBytes:remaining,policy:selectedPolicy};
  }
  function reserveWorkspace(kind,bytes,{maxEvictedUtilityNs=Infinity}={}){
    if(!(maxEvictedUtilityNs>=0))throw new Error("Invalid workspace utility allowance");
    const quote=quoteWorkspace(bytes);
    if(!quote.feasible||quote.evictedUtilityNs>maxEvictedUtilityNs)
      return {status:"deferred",reason:quote.feasible?"workspace-opportunity-cost":"workspace-capacity",quote};
    const client=register(kind,()=>0);
    let closed=false,extent=bytes;
    const release=()=>{
      if(closed)return;closed=true;
      client.update(0);client.end();client.close();
    };
    function shrink(bytes){
      bytes=capacity(bytes);
      if(closed||bytes>extent)throw Error("Invalid workspace shrink");
      if(bytes!==extent){client.update(bytes);extent=bytes;}
    }
    client.begin();
    try{
      // Do not use withBudget across an await: its scope is synchronous.
      // The pinned reservation composes with overlapping asynchronous
      // work and is released before any subsequent operation is admitted.
      client.update(bytes);
      trim({choice:quote.policy,maxEvictedUtilityNs});
      if(used>effectiveBudget()){
        release();return {status:"deferred",reason:"workspace-reclaim-incomplete",quote};
      }
      return {status:"reserved",quote,release,shrink,get bytes(){return extent;}};
    }catch(error){release();throw error;}
  }
  return Object.freeze({register,stats,trim,withBudget,quoteWorkspace,reserveWorkspace,budget:effectiveBudget,setBudget(bytes){bytes=capacity(bytes);if(bytes!==maxBytes)resetFeedback("budget-change");maxBytes=bytes;trim();return stats();}});
}
// All ordinary sessions in one process share this default pool. A caller
// can supply an isolated pool for a workload or disable shared accounting.
export const nativeResources=createNativeResourcePool();
export function quoteNativeWorkspace(pool,bytes){
  if(pool===false)return {bytes,feasible:true,reclaimBytes:0,evictedUtilityNs:0,shortfallBytes:0,policy:"unaccounted"};
  return (pool??nativeResources).quoteWorkspace(bytes);
}
export function reserveNativeWorkspace(pool,kind,bytes,options){
  if(pool===false){
    let extent=capacity(bytes),closed=false;
    return {status:"reserved",quote:quoteNativeWorkspace(false,bytes),get bytes(){return extent;},
      shrink(bytes){bytes=capacity(bytes);if(closed||bytes>extent)throw Error("Invalid workspace shrink");extent=bytes;},
      release(){closed=true;}};
  }
  return (pool??nativeResources).reserveWorkspace(kind,bytes,options);
}
export function nativeResourceClient(pool,kind,reclaim,options){
  if(pool===false)return {begin(){},end(){},update(){},reserve(){},observe(){},run:fn=>fn(),close(){}};
  return (pool??nativeResources).register(kind,reclaim,options);
}

// Indexed minimum-priority queue for reconstructible storage. Clients
// choose their own utility units; the queue only implements ordering.
// Stable tie order avoids retaining a growing history of stale heap keys.
export function createNativeUtilityQueue(){
  const heap=[],positions=new Map();let serial=0;
  const less=(a,b)=>a.priority<b.priority||a.priority===b.priority&&a.order<b.order;
  function swap(a,b){
    [heap[a],heap[b]]=[heap[b],heap[a]];
    positions.set(heap[a].key,a);positions.set(heap[b].key,b);
  }
  function repair(i){
    while(i>0){
      const p=(i-1)>>1;if(!less(heap[i],heap[p]))break;
      swap(i,p);i=p;
    }
    while(i*2+1<heap.length){
      let j=i*2+1;if(j+1<heap.length&&less(heap[j+1],heap[j]))j++;
      if(!less(heap[j],heap[i]))break;
      swap(i,j);i=j;
    }
  }
  function set(key,priority){
    if(!Number.isFinite(priority))throw Error("Invalid native utility priority");
    const i=positions.get(key);
    if(i===undefined){
      positions.set(key,heap.length);heap.push({key,priority,order:++serial});repair(heap.length-1);
    }else{heap[i].priority=priority;heap[i].order=++serial;repair(i);}
  }
  function remove(key){
    const i=positions.get(key);if(i===undefined)return;
    const entry=heap[i],last=heap.pop();positions.delete(key);
    if(i<heap.length){heap[i]=last;positions.set(last.key,i);repair(i);}
    return {key:entry.key,priority:entry.priority};
  }
  const peek=()=>heap.length?{key:heap[0].key,priority:heap[0].priority}:undefined;
  return Object.freeze({set,remove,peek,pop(){return heap.length?remove(heap[0].key):undefined;},get size(){return heap.length;}});
}
