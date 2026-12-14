// Shared accounting for disposable resident computation across native
// subsystems. Authoritative state is never registered here. Clients pin
// their working set through operations and reclaim only at safe boundaries.
const defaultBudget=64*1024*1024;
function capacity(n){
  if(!Number.isSafeInteger(n)||n<0)throw new Error("Invalid native resource capacity");
  return n;
}
export function createNativeResourcePool({maxBytes=defaultBudget}={}){
  maxBytes=capacity(maxBytes);
  const clients=new Map();
  let scopedBudget=Infinity;
  const effectiveBudget=()=>Math.min(maxBytes,scopedBudget);
  let serial=0,clock=0,used=0,trimming=false,reclaims=0,reclaimedBytes=0,errors=0;
  function remove(id){
    const entry=clients.get(id);
    if(entry){used-=entry.bytes;clients.delete(id);}
  }
  const registry=new FinalizationRegistry(remove);
  function account(entry,bytes){
    bytes=capacity(bytes);
    used+=bytes-entry.bytes;entry.bytes=bytes;
  }
  function sweep(){
    for(const [id,entry] of clients)if(!entry.ref.deref())remove(id);
  }
  function trim(){
    if(trimming||used<=effectiveBudget())return;
    trimming=true;
    try{
      sweep();
      // Reconstructible acceleration structures are reclaimed before
      // compact computed evidence. Within a tier use recent demand.
      // A callback may release indivisible index or pack units.
      const candidates=[...clients.values()].filter(c=>!c.pins&&c.bytes)
        .sort((a,b)=>a.priority-b.priority||a.last-b.last);
      for(const entry of candidates){
        if(used<=effectiveBudget())break;
        if(entry.pins||!clients.has(entry.id))continue;
        const client=entry.ref.deref();
        if(!client){remove(entry.id);continue;}
        const before=entry.bytes,target=Math.max(0,before-(used-effectiveBudget()));
        try{
          const retained=client.reclaim(target);
          if(!Number.isSafeInteger(retained)||retained<0||retained>before)
            throw new Error("Invalid native reclaim accounting");
          account(entry,retained);
          if(retained<before){reclaims++;reclaimedBytes+=before-retained;}
        }catch{
          // Memory optimization cannot turn a committed transaction into
          // an apparent failure. Retain conservative accounting and expose
          // the failed reclaim attempt; another client may still release.
          errors++;
        }
      }
    }finally{trimming=false;}
  }
  function register(kind,reclaim,{priority=0}={}){
    if(typeof kind!=="string"||!kind||typeof reclaim!=="function")throw new Error("Invalid native resource client");
    if(!Number.isSafeInteger(priority)||priority<0)throw new Error("Invalid native resource priority");
    const id=++serial,entry={id,kind,priority,bytes:0,pins:0,last:++clock,ref:undefined};
    let closed=false;
    const ensure=()=>{if(closed)throw new Error("Native resource client closed");};
    const client=Object.freeze({
      reclaim,
      begin(){ensure();entry.pins++;},
      update(bytes){ensure();account(entry,bytes);if(!entry.pins)trim();},
      end(){
        ensure();if(!entry.pins)throw new Error("Unbalanced native resource pin");
        entry.pins--;entry.last=++clock;if(!entry.pins)trim();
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
      const kind=kinds[entry.kind]??={clients:0,estimatedBytes:0,pinnedBytes:0};
      kind.clients++;kind.estimatedBytes+=entry.bytes;
      if(entry.pins){kind.pinnedBytes+=entry.bytes;pinnedBytes+=entry.bytes;}
    }
    return {maxBytes:effectiveBudget(),...(scopedBudget<maxBytes?{configuredMaxBytes:maxBytes}:{}),estimatedBytes:used,pinnedBytes,overBudgetBytes:Math.max(0,used-effectiveBudget()),
      clients:clients.size,reclaims,reclaimedBytes,reclaimErrors:errors,kinds};
  }
  // A synchronous workload may temporarily reduce the disposable-cache
  // allowance without changing the persistent pool configuration.
  function withBudget(bytes,fn){
    bytes=capacity(bytes);
    if(typeof fn!=="function")throw Error("Invalid native resource operation");
    const previous=scopedBudget;
    scopedBudget=Math.min(previous,bytes);
    try{trim();return fn();}finally{scopedBudget=previous;trim();}
  }
  return Object.freeze({register,stats,trim,withBudget,setBudget(bytes){maxBytes=capacity(bytes);trim();return stats();}});
}
// All ordinary sessions in one process share this default pool. A caller
// can supply an isolated pool for a workload or disable shared accounting.
export const nativeResources=createNativeResourcePool();
export function nativeResourceClient(pool,kind,reclaim,options){
  if(pool===false)return {begin(){},end(){},update(){},run:fn=>fn(),close(){}};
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
