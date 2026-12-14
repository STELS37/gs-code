// Storage placement is independent of the value's language or target.
// Offsets are byte offsets in a caller-owned region. Lifetimes are
// half-open intervals; the allocator never materializes the region.
import {hashObject} from "./snapshot.mjs";
const fail=reason=>{throw new Error("GS storage: "+reason);};
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>natural(n)&&n>0;
const aligned=(n,a)=>{const v=Math.ceil(n/a)*a;if(!natural(v))fail("alignment overflow");return v;};
const intersects=(a,n,b,m)=>a<b+m&&b<a+n;

export function createStorageArena({alignment=4,capacity=Number.MAX_SAFE_INTEGER,strategy="best-fit",reuse=true}={}){
  if(!positive(alignment)||!natural(capacity)||!["first-fit","best-fit"].includes(strategy))fail("invalid arena parameters");
  const free=[],active=new Map();let high=0;
  function allocate(bytes){
    if(!positive(bytes))fail("invalid allocation size");
    const length=aligned(bytes,alignment);
    let best=-1;
    if(reuse)for(let i=0;i<free.length;i++){
      if(free[i].length<length)continue;
      if(best<0||free[i].length<free[best].length)best=i;
      if(strategy==="first-fit")break;
    }
    let offset;
    if(best>=0){
      const slot=free[best];offset=slot.offset;slot.offset+=length;slot.length-=length;
      if(!slot.length)free.splice(best,1);
    }else{
      const tail=reuse&&free.length&&free.at(-1).offset+free.at(-1).length===high?free.at(-1):undefined;
      offset=tail?tail.offset:high;
      if(length>capacity-offset)fail("arena capacity exceeded");
      if(tail)free.pop();high=offset+length;
    }
    if(active.has(offset))fail("overlapping active allocation");
    active.set(offset,length);return offset;
  }
  function release(offset,bytes){
    if(!positive(bytes)||active.get(offset)!==aligned(bytes,alignment))fail("unknown or mismatched live allocation");
    const length=active.get(offset);active.delete(offset);
    if(!reuse)return;
    let i=0;while(i<free.length&&free[i].offset<offset)i++;
    free.splice(i,0,{offset,length});
    if(i&&free[i-1].offset+free[i-1].length===offset){free[i-1].length+=length;free.splice(i,1);i--;}
    if(i+1<free.length&&free[i].offset+free[i].length===free[i+1].offset){free[i].length+=free[i+1].length;free.splice(i+1,1);}
  }
  return {allocate,release,get byteLength(){return high;}};
}
function checkedObjects(objects,alignment){
  if(!Array.isArray(objects)||!positive(alignment))fail("invalid lifetime domain");
  const ids=new Set();
  return objects.map(o=>{
    if(typeof o.id!=="string"||!o.id||ids.has(o.id)||!positive(o.bytes)||!natural(o.start)||!natural(o.end)||o.end<=o.start)
      fail("invalid object lifetime");
    ids.add(o.id);return {id:o.id,bytes:o.bytes,start:o.start,end:o.end,length:aligned(o.bytes,alignment)};
  });
}
// Independent placement certificate: rederive bounds and lifetimes from
// the source objects and inspect every simultaneously live pair. No
// allocator internals, free-list state, or candidate counters are trusted.
export function verifyStorageLifetimes(objects,placements,{alignment=4,capacity=Number.MAX_SAFE_INTEGER}={}){
  const rows=checkedObjects(objects,alignment);
  if(!natural(capacity)||!Array.isArray(placements)||placements.length!==rows.length)fail("invalid placement coverage");
  const offsets=new Map();
  for(const p of placements){if(!p||offsets.has(p.id)||!natural(p.offset)||p.offset%alignment)fail("invalid placement offset");offsets.set(p.id,p.offset);}
  const live=[];let high=0,peak=0,naive=0,liveBytes=0,pairs=0;
  for(const o of rows.sort((a,b)=>a.start-b.start||a.end-b.end||a.id.localeCompare(b.id))){
    const offset=offsets.get(o.id);
    if(offset===undefined||o.length>capacity-offset)fail("placement outside arena");
    for(let i=live.length-1;i>=0;i--)if(live[i].end<=o.start){liveBytes-=live[i].length;live.splice(i,1);}
    for(const p of live){pairs++;if(intersects(offset,o.length,p.offset,p.length))fail("simultaneously live objects overlap: "+o.id+" and "+p.id);}
    live.push({...o,offset});liveBytes+=o.length;peak=Math.max(peak,liveBytes);high=Math.max(high,offset+o.length);naive+=o.length;
    if(!natural(naive))fail("storage size overflow");
  }
  return {status:"verified",proof:"byte-extent-and-half-open-lifetime-disjointness-v1",objects:rows.length,alignment,capacity,
    separateBytes:naive,peakLiveBytes:peak,requiredBytes:high,comparedLivePairs:pairs,
    layoutHash:hashObject(rows.map(o=>({id:o.id,bytes:o.bytes,start:o.start,end:o.end,offset:offsets.get(o.id)})))};
}
export function planStorageLifetimes(objects,{alignment=4,capacity=Number.MAX_SAFE_INTEGER,reuse=true}={}){
  const rows=checkedObjects(objects,alignment).sort((a,b)=>a.start-b.start||b.length-a.length||a.id.localeCompare(b.id)),candidates=[];
  for(const strategy of reuse?["best-fit","first-fit"]:["first-fit"]){
    const arena=createStorageArena({alignment,capacity,strategy,reuse}),live=[],placements=[];
    try{
      for(const o of rows){
        for(let i=live.length-1;i>=0;i--)if(live[i].end<=o.start){arena.release(live[i].offset,live[i].bytes);live.splice(i,1);}
        const offset=arena.allocate(o.bytes);placements.push({id:o.id,offset});live.push({...o,offset});
      }
    }catch(error){if(error.message!=="GS storage: arena capacity exceeded")throw error;continue;}
    const evidence=verifyStorageLifetimes(objects,placements,{alignment,capacity});
    candidates.push({strategy,reuse,placements,evidence});
  }
  candidates.sort((a,b)=>a.evidence.requiredBytes-b.evidence.requiredBytes);
  if(!candidates.length)fail("no lifetime placement fits arena capacity");
  return candidates[0];
}
