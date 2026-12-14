// Storage placement is independent of the value's language or target.
// Offsets are byte offsets in a caller-owned region. Lifetimes are
// half-open intervals; the allocator never materializes the region.
import {hashObject} from "./snapshot.mjs";
import {nativeFunctions as storage} from "./generated/native-storage.mjs";
const fail=reason=>{throw new Error("GS storage: "+reason);};
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>natural(n)&&n>0;
const aligned=(n,a)=>{
  const remainder=n%a;
  if(!remainder)return n;
  const v=Number(storage.storage_align(BigInt(n),BigInt(remainder),BigInt(a)));
  if(!natural(v))fail("alignment overflow");
  return v;
};
// Both endpoints have already been established to fit the exact host
// integer domain. The general mathematical rule is in storage.gs.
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
      if(!storage.storage_fits(BigInt(offset),BigInt(length),BigInt(capacity)))fail("arena capacity exceeded");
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
    if(!o||typeof o.id!=="string"||!o.id||ids.has(o.id)||!positive(o.bytes)||!natural(o.start)||!natural(o.end)||o.end<=o.start)
      fail("invalid object lifetime");
    ids.add(o.id);return {id:o.id,bytes:o.bytes,start:o.start,end:o.end,length:aligned(o.bytes,alignment)};
  });
}
const byEnd=rows=>rows.slice().sort((a,b)=>a.end-b.end);
function overlapError(a,b){fail("simultaneously live objects overlap: "+a.id+" and "+b.id);}
function checkPairs(rows){
  const live=[];
  for(const o of rows){
    for(let i=live.length-1;i>=0;i--)if(live[i].end<=o.start)live.splice(i,1);
    for(const p of live)if(intersects(o.offset,o.length,p.offset,p.length))overlapError(o,p);
    live.push(o);
  }
}

// The native fold executes maximum-end tree commands over a private indexed
// state. The host supplies only sorted row coordinates and topological
// indices. Query all active starts below the new extent's end; any maximum
// end strictly above its start proves overlap. Expire before activation.
// Batches are proportional to tree size, so state copies and command
// storage remain O(n log n) work / O(n) space rather than retaining the
// complete O(n log n) instruction stream.
function checkTree(rows,expiry,base){
  const ranked=rows.slice().sort((a,b)=>a.offset-b.offset);
  const rank=new Map(ranked.map((o,i)=>[o,i]));
  const span=2*base,B=BigInt(base),S=BigInt(span);
  const starts=ranked.map(o=>BigInt(o.offset)),ends=ranked.map(o=>BigInt(o.offset+o.length));
  let state=Object.freeze(Array(span+1).fill(0n)),commands=[];
  function flush(){
    if(!commands.length)return;
    state=storage.storage_tree_apply(commands,state,B,S,starts,ends);
    commands=[];
    if(state[span]!==0n){
      const o=ranked[Number(state[span]-1n)];
      const p=rows.find(p=>p!==o&&p.start<o.end&&o.start<p.end&&
        !storage.storage_disjoint(BigInt(o.offset),BigInt(o.length),BigInt(p.offset),BigInt(p.length)));
      if(!p)fail("invalid sweep conflict evidence");
      overlapError(o,p);
    }
  }
  function emit(command){commands.push(BigInt(command));if(commands.length>=span)flush();}
  function update(o,insert){
    let node=base+rank.get(o);
    emit(insert?node:-span-node);
    while(node>1){node=Math.floor(node/2);emit(node);}
  }
  function prefix(end){
    let lo=0,hi=ranked.length;
    while(lo<hi){const mid=lo+Math.floor((hi-lo)/2);if(ranked[mid].offset<end)lo=mid+1;else hi=mid;}
    let left=base,right=base+lo;
    while(left<right){
      if(left%2)emit(-left++);
      if(right%2)emit(-(--right));
      left=Math.floor(left/2);right=Math.floor(right/2);
    }
  }
  let at=0;
  for(const o of rows){
    while(at<expiry.length&&expiry[at].end<=o.start)update(expiry[at++],false);
    emit(span+rank.get(o));prefix(o.offset+o.length);update(o,true);
  }
  flush();
}

// Independent placement certificate. The dense path uses the exact maximum
// of active ends over a prefix of address order, which covers every live
// pair without enumerating it. Sparse paths use direct pair comparisons.
// No allocator state, free-list, or candidate counter is trusted.
export function verifyStorageLifetimes(objects,placements,{alignment=4,capacity=Number.MAX_SAFE_INTEGER}={}){
  const rows=checkedObjects(objects,alignment).sort((a,b)=>a.start-b.start||a.end-b.end||a.id.localeCompare(b.id));
  if(!natural(capacity)||!Array.isArray(placements)||placements.length!==rows.length)fail("invalid placement coverage");
  const offsets=new Map();
  for(const p of placements){if(!p||offsets.has(p.id)||!natural(p.offset)||p.offset%alignment)fail("invalid placement offset");offsets.set(p.id,p.offset);}
  let high=0,naive=0;
  for(const o of rows){
    const offset=offsets.get(o.id);
    if(offset===undefined||o.length>capacity-offset)fail("placement outside arena");
    o.offset=offset;
    high=Math.max(high,offset+o.length);naive+=o.length;
    if(!natural(naive))fail("storage size overflow");
  }
  const expiry=byEnd(rows);
  let at=0,liveCount=0,liveBytes=0,peak=0,pairs=0;
  for(const o of rows){
    while(at<expiry.length&&expiry[at].end<=o.start){liveBytes-=expiry[at++].length;liveCount--;}
    pairs+=liveCount++;liveBytes+=o.length;peak=Math.max(peak,liveBytes);
  }
  let base=1;while(base<rows.length)base*=2;
  // Compare work estimates rather than using the tree for every tiny
  // lifetime set. The two paths establish the identical certificate.
  if(pairs>rows.length*32*(1+Math.log2(base))&&2*base+1<=0xffffffff)checkTree(rows,expiry,base);
  else if(pairs)checkPairs(rows);
  return {status:"verified",proof:"byte-extent-and-half-open-lifetime-disjointness-v1",objects:rows.length,alignment,capacity,
    separateBytes:naive,peakLiveBytes:peak,requiredBytes:high,comparedLivePairs:pairs,
    layoutHash:hashObject(rows.map(o=>({id:o.id,bytes:o.bytes,start:o.start,end:o.end,offset:o.offset})))};
}
export function planStorageLifetimes(objects,{alignment=4,capacity=Number.MAX_SAFE_INTEGER,reuse=true}={}){
  const rows=checkedObjects(objects,alignment).sort((a,b)=>a.start-b.start||b.length-a.length||a.id.localeCompare(b.id)),candidates=[];
  const expiry=byEnd(rows);
  for(const strategy of reuse?["best-fit","first-fit"]:["first-fit"]){
    const arena=createStorageArena({alignment,capacity,strategy,reuse}),live=new Map(),placements=[];
    let at=0;
    try{
      for(const o of rows){
        while(at<expiry.length&&expiry[at].end<=o.start){
          const p=expiry[at++];arena.release(live.get(p),p.bytes);live.delete(p);
        }
        const offset=arena.allocate(o.bytes);placements.push({id:o.id,offset});live.set(o,offset);
      }
    }catch(error){if(error.message!=="GS storage: arena capacity exceeded")throw error;continue;}
    const evidence=verifyStorageLifetimes(objects,placements,{alignment,capacity});
    candidates.push({strategy,reuse,placements,evidence});
  }
  candidates.sort((a,b)=>a.evidence.requiredBytes-b.evidence.requiredBytes);
  if(!candidates.length)fail("no lifetime placement fits arena capacity");
  return candidates[0];
}
