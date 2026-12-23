// Bounded two-touch admission of derived point results. Dependencies
// describe observations (including absent rows and empty buckets), not
// a global revision. Reverse subscriptions exist only for resident results.
export const wholeRelation=Symbol("whole relation");

function integer(value,name,minimum=0){
  if(!Number.isSafeInteger(value)||value<minimum)throw new Error("Invalid relation residency "+name);
  return value;
}
export function createRelationMemo(options={}, {adaptive=true}={}){
  const enabled=options!==false;
  if(enabled&&(!options||typeof options!=="object"||Array.isArray(options)))throw new Error("Invalid relation memo options");
  const maxEntries=enabled?integer(options.maxEntries??1024,"maxEntries"):0;
  const maxBytes=enabled?integer(options.maxBytes??4*1024*1024,"maxBytes"):0;
  const idleOperations=enabled?integer(options.idleOperations??4096,"idleOperations",1):1;
  const minWork=enabled?integer(options.minWork??12,"minWork"):0;
  const probationLimit=Math.floor(maxBytes/8);
  const resident=new Map(),probation=new Map(),subscriptions=new Map(),managedGroups=new Map(),managedProjections=new Map(),maintenance=new Map();
  let clock=0,bytes=0,probationBytes=0;
  const counters={hits:0,misses:0,admissions:0,invalidations:0,evictions:0,expired:0,rejected:0,incrementalUpdates:0,incrementalFallbacks:0,adaptiveSuspensions:0,adaptiveSkippedRoots:0,maintenanceWork:0,resourceEvictions:0};
  const chargeKey=key=>typeof key==="string"?2*key.length:0;
  function forget(key,reason){
    const record=resident.get(key);
    if(!record)return;
    resident.delete(key);bytes-=record.bytes;
    if(record.managed){
      const group=managedGroups.get(record.relation);
      group.delete(record.id);managedProjections.delete(record.relation);
      if(!group.size){managedGroups.delete(record.relation);maintenance.delete(record.relation);}
    }
    for(const [owner,keys] of record.dependencies){
      const watched=subscriptions.get(owner);
      for(const id of keys){
        const set=watched.get(id);
        set.delete(key);
        if(!set.size)watched.delete(id);
      }
      if(!watched.size)subscriptions.delete(owner);
    }
    if(reason)counters[reason]++;
    // An invalidation discards the value, not evidence of repeated demand.
    // Keep only a small probation key so its next computation can readmit.
    if(reason==="invalidations")rememberProbation(key);
  }
  function forgetProbation(key){
    const record=probation.get(key);
    if(record){probation.delete(key);probationBytes-=record.bytes;}
  }
  function rememberProbation(key){
    const size=96+chargeKey(key);
    if(size>probationLimit)return;
    forgetProbation(key);probation.set(key,{last:clock,bytes:size});probationBytes+=size;
    while(probation.size>maxEntries||probationBytes>probationLimit)forgetProbation(probation.keys().next().value);
  }
  function expire(map,remove){
    for(const [key,record] of map){
      if(clock-record.last<=idleOperations)break;
      remove(key);
    }
  }
  function advance(){
    if(!maxEntries||!maxBytes)return;
    clock++;
    expire(resident,key=>forget(key,"expired"));
    expire(probation,forgetProbation);
  }
  function trace(){
    const dependencies=new Map();
    let used=0,overflow=false;
    return {
      get dependencies(){return dependencies;},get bytes(){return used;},get overflow(){return overflow;},
      observe(owner,key){
        if(overflow)return;
        let keys=dependencies.get(owner);
        if(keys?.has(key))return;
        used+=128+chargeKey(key);
        if(used>maxBytes){
          overflow=true;dependencies.clear();return;
        }
        if(!keys){keys=new Set();dependencies.set(owner,keys);}
        keys.add(key);
      }
    };
  }
  function admitMaintenance(relation,cost){
    if(!adaptive)return undefined;
    const benefit=Math.max(32,cost);
    let state=maintenance.get(relation);
    if(!state){state={credit:0,scale:benefit,cap:4*benefit};maintenance.set(relation,state);}
    // Refine the cost estimate only on measured computations. A hit
    // uses its already observed cost and needs no estimation or lookup.
    state.scale=Math.max(32,Math.ceil((3*state.scale+benefit)/4));
    state.cap=4*Math.max(state.scale,benefit);
    state.credit=Math.min(state.cap,state.credit+benefit);
    return state;
  }
  function maintenanceCredit(relation){
    return adaptive?(maintenance.get(relation)?.credit??0):Infinity;
  }
  function begin(relation,id,managed=false){
    if(!maxEntries||!maxBytes)return undefined;
    const key=relation+"\0"+id,existing=resident.get(key);
    if(existing){
      counters.hits++;resident.delete(key);existing.last=clock;resident.set(key,existing);
      if(existing.maintenance){
        const state=existing.maintenance;
        state.credit=Math.min(state.cap,state.credit+existing.benefit);
      }
      return {hit:true,value:existing.value};
    }
    counters.misses++;
    const repeated=probation.has(key);
    return {key,relation,id,managed,repeated,trace:repeated&&!managed?trace():undefined};
  }
  function rowBytes(entry){
    if(!entry)return 32;
    let bytes=96;
    for(const [key,value] of Object.entries(entry.row)){
      bytes+=64+chargeKey(key);
      if(typeof value==="string")bytes+=chargeKey(value);
      else if(typeof value==="bigint")bytes+=Math.ceil(value.toString(2).length/8);
    }
    if(typeof entry.members==="bigint")bytes+=Math.ceil(entry.members.toString(2).length/8);
    // Extrema retain ordered multiplicities, not just their visible scalar.
    // Charge their complete logical size even when immutable blocks share.
    return bytes+(entry.extremaBytes??0);
  }
  function finish(ticket,value,work){
    if(!ticket||ticket.hit)return;
    const {key,relation,id,managed,repeated,trace}=ticket;
    // Index construction is not counted as repeatable point evaluation.
    const avoided=work.derivedLookups+work.bucketLookups+2*work.groupRows+3*work.joinPairs;
    if(avoided<minWork){forgetProbation(key);return;}
    if(!repeated){
      rememberProbation(key);return;
    }
    forgetProbation(key);
    const size=192+chargeKey(key)+rowBytes(value)+(managed?128:trace.bytes);
    if(trace?.overflow||size>maxBytes){counters.rejected++;return;}
    while(resident.size>=maxEntries||bytes+size>maxBytes)forget(resident.keys().next().value,"evictions");
    const dependencies=trace?.dependencies??new Map();
    const state=managed?admitMaintenance(relation,avoided):undefined;
    resident.set(key,{relation,id,managed,value,dependencies,last:clock,bytes:size,
      maintenance:state,benefit:Math.max(32,avoided)});bytes+=size;
    if(managed){
      if(!managedGroups.has(relation))managedGroups.set(relation,new Map());
      managedGroups.get(relation).set(id,key);managedProjections.delete(relation);
    }
    for(const [owner,keys] of dependencies){
      if(!subscriptions.has(owner))subscriptions.set(owner,new Map());
      const watched=subscriptions.get(owner);
      for(const id of keys){
        if(!watched.has(id))watched.set(id,new Set());
        watched.get(id).add(key);
      }
    }
    counters.admissions++;
  }
  // A shared equality holds over the entire current demand set. Cache only
  // this compact projection, not a second set of group identities. Dropping
  // or admitting any managed key invalidates the projection immediately.
  function managedProjection(relation){
    if(managedProjections.has(relation))return managedProjections.get(relation);
    let first,positions;
    for(const id of managedGroups.get(relation)?.keys()??[]){
      const values=JSON.parse(id);
      if(!first){first=values;positions=values.map((_,i)=>i);}
      else positions=positions.filter(i=>first[i]===values[i]);
      if(!positions.length)break;
    }
    const result=positions?.length?{positions,values:positions.map(i=>first[i])}:null;
    managedProjections.set(relation,result);return result;
  }
  function managedEntry(relation,id){
    const key=managedGroups.get(relation)?.get(id);
    return key===undefined?undefined:{key,value:resident.get(key).value};
  }
  function stageManagedFallback(relation,out){
    for(const key of managedGroups.get(relation)?.values()??[])out.add(key);
  }
  function publishManaged(patches,fallbacks,policy){
    // Policy is staged together with the exact transaction. Suspended
    // roots retain no outdated result. Keep only their bounded probation
    // keys: the next actual computation can readmit with fresh credit,
    // never with the spent balance of the previous write phase.
    if(policy){
      counters.adaptiveSkippedRoots+=policy.skipped;
      for(const [name,spent] of policy.charges){
        counters.maintenanceWork+=spent;
        const state=maintenance.get(name);
        if(state)state.credit=Math.max(0,state.credit-spent);
      }
      for(const name of policy.suspended){
        counters.adaptiveSuspensions++;
        const keys=[...managedGroups.get(name)?.values()??[]];
        for(const key of keys)forget(key,"invalidations");
      }
    }
    for(const key of fallbacks){
      if(resident.has(key)){forget(key,"invalidations");counters.incrementalFallbacks++;}
    }
    for(const [key,value] of patches){
      const old=resident.get(key);
      if(!old?.managed)continue;
      const size=192+chargeKey(key)+rowBytes(value)+128;
      if(bytes-old.bytes+size>maxBytes){
        forget(key,"invalidations");counters.incrementalFallbacks++;continue;
      }
      bytes+=size-old.bytes;old.bytes=size;old.value=value;
      counters.incrementalUpdates++;
    }
  }
  const estimatedBytes=()=>bytes+probationBytes;
  function reclaim(target){
    while(estimatedBytes()>target&&probation.size)forgetProbation(probation.keys().next().value);
    while(estimatedBytes()>target&&resident.size)forget(resident.keys().next().value,"resourceEvictions");
    return estimatedBytes();
  }
  function collect(owner,id,out){
    for(const key of subscriptions.get(owner)?.get(id)??[])out.add(key);
  }
  function invalidate(keys){for(const key of keys)forget(key,"invalidations");}
  function discardRelation(relation){
    for(const [key,record] of resident)if(record.relation===relation)forget(key);
    const prefix=relation+"\0";
    for(const key of probation.keys())if(key.startsWith(prefix))forgetProbation(key);
  }
  return Object.freeze({advance,begin,finish,collect,invalidate,discardRelation,estimatedBytes,reclaim,
    hasManaged:()=>managedGroups.size>0,managedRelations:()=>managedGroups.keys(),managedProjection,managedEntry,stageManagedFallback,publishManaged,maintenanceCredit,
    watches:owner=>subscriptions.has(owner),
    stats:()=>({enabled:!!(maxEntries&&maxBytes),entries:resident.size,estimatedBytes:bytes,probation:probation.size,
      probationEstimatedBytes:probationBytes,managedGroups:managedGroups.size,managedEntries:[...managedGroups.values()].reduce((n,g)=>n+g.size,0),adaptive,maintenanceCredit:[...maintenance.values()].reduce((n,m)=>n+m.credit,0),maxEntries,maxBytes,idleOperations,minWork,...counters})});
}
