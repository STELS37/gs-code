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
    if(trimming||used<=maxBytes)return;
    trimming=true;
    try{
      sweep();
      // Reconstructible acceleration structures are reclaimed before
      // compact computed evidence. Within a tier use recent demand.
      // A callback may release indivisible index or pack units.
      const candidates=[...clients.values()].filter(c=>!c.pins&&c.bytes)
        .sort((a,b)=>a.priority-b.priority||a.last-b.last);
      for(const entry of candidates){
        if(used<=maxBytes)break;
        if(entry.pins||!clients.has(entry.id))continue;
        const client=entry.ref.deref();
        if(!client){remove(entry.id);continue;}
        const before=entry.bytes,target=Math.max(0,before-(used-maxBytes));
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
    return {maxBytes,estimatedBytes:used,pinnedBytes,overBudgetBytes:Math.max(0,used-maxBytes),
      clients:clients.size,reclaims,reclaimedBytes,reclaimErrors:errors,kinds};
  }
  return Object.freeze({register,stats,trim,setBudget(bytes){maxBytes=capacity(bytes);trim();return stats();}});
}
// All ordinary sessions in one process share this default pool. A caller
// can supply an isolated pool for a workload or disable shared accounting.
export const nativeResources=createNativeResourcePool();
export function nativeResourceClient(pool,kind,reclaim,options){
  if(pool===false)return {begin(){},end(){},update(){},run:fn=>fn(),close(){}};
  return (pool??nativeResources).register(kind,reclaim,options);
}
