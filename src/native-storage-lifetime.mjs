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

// One ordered index per placement strategy. The finite control tables are
// specializations of GS rules over comparison facts, not independent rules.
const facts=(i,j)=>!!(i&(1<<j));
const orderTable=Array.from({length:2},(_,size)=>Array.from({length:3},(_,l)=>
  Int8Array.from({length:3},(_,a)=>Number(storage.storage_order(!!size,BigInt(l-1),BigInt(a-1))))));
const choices=Uint8Array.from({length:8},(_,i)=>Number(storage.storage_choice(facts(i,2),facts(i,1),facts(i,0))));
const summaries=Uint8Array.from({length:8},(_,i)=>Number(storage.storage_summary_slot(facts(i,2),facts(i,1),facts(i,0))));
const rotations=Array.from({length:5},(_,i)=>Uint8Array.from({length:3},(_,j)=>Number(storage.storage_rotation(BigInt(i-2),BigInt(j-1)))));
const height=n=>n?.height??0,maximum=n=>n?.maximum??0;
const balance=n=>height(n.left)-height(n.right);
const compareSign=(a,b)=>a<b?0:a>b?2:1;
function refresh(n){
  const a=n.slot.length,b=maximum(n.left),c=maximum(n.right);
  const slot=summaries[(a>=b?4:0)|(a>=c?2:0)|(b>=c?1:0)];
  n.maximum=slot===0?a:slot===1?b:c;
  n.height=1+Math.max(height(n.left),height(n.right));return n;
}
function rotateLeft(n){
  const r=n.right;n.right=r.left;r.left=refresh(n);return refresh(r);
}
function rotateRight(n){
  const l=n.left;n.left=l.right;l.right=refresh(n);return refresh(l);
}
function repair(n){
  refresh(n);
  const b=balance(n);
  if(b>=-1&&b<=1)return n;
  const child=balance(b>0?n.left:n.right),rotation=rotations[b+2]?.[child+1];
  switch(rotation){
    case 1:return rotateRight(n);
    case 2:n.left=rotateLeft(n.left);return rotateRight(n);
    case 3:return rotateLeft(n);
    case 4:n.right=rotateRight(n.right);return rotateLeft(n);
    default:fail("invalid free extent index balance");
  }
}
function createFreeExtentIndex(bySize){
  // Contiguous small indexes have lower constant costs. Best-fit scans
  // the entire vector, whereas first-fit can often stop much earlier.
  // Hysteresis drops the obsolete representation without thrashing.
  const promoteAt=bySize?1024:4096,demoteAt=promoteAt/4;
  let flat=[],root=null,starts=null,ends=null;
  const order=orderTable[bySize?1:0];
  const compare=(a,b)=>order[compareSign(a.length,b.length)][compareSign(a.offset,b.offset)];
  function insert(n,slot){
    if(!n)return {slot,left:null,right:null,height:1,maximum:slot.length};
    const c=compare(slot,n.slot);
    if(!c)fail("duplicate free extent");
    if(c<0)n.left=insert(n.left,slot);else n.right=insert(n.right,slot);
    return repair(n);
  }
  function remove(n,slot){
    if(!n)fail("missing free extent");
    const c=compare(slot,n.slot);
    if(c<0)n.left=remove(n.left,slot);
    else if(c>0)n.right=remove(n.right,slot);
    else{
      if(!n.left)return n.right;
      if(!n.right)return n.left;
      let successor=n.right;while(successor.left)successor=successor.left;
      n.slot=successor.slot;n.right=remove(n.right,n.slot);
    }
    return repair(n);
  }
  function insertTree(slot){
    root=insert(root,slot);
    starts.set(slot.offset,slot);ends.set(slot.offset+slot.length,slot);
  }
  function promote(){
    const slots=flat;
    if(bySize)slots.sort(compare);
    starts=new Map();ends=new Map();
    function build(lo,hi){
      if(lo===hi)return null;
      const mid=lo+Math.floor((hi-lo)/2),slot=slots[mid];
      starts.set(slot.offset,slot);ends.set(slot.offset+slot.length,slot);
      return refresh({slot,left:build(lo,mid),right:build(mid+1,hi),height:1,maximum:slot.length});
    }
    root=build(0,slots.length);flat=null;
  }
  function demote(){
    flat=[...starts.values()].sort((a,b)=>a.offset-b.offset);
    root=null;starts=null;ends=null;
  }
  function lowerOffset(offset){
    let lo=0,hi=flat.length;
    while(lo<hi){const mid=lo+Math.floor((hi-lo)/2);if(flat[mid].offset<offset)lo=mid+1;else hi=mid;}
    return lo;
  }
  function add(slot){
    if(flat){
      flat.splice(lowerOffset(slot.offset),0,slot);
      if(flat.length>=promoteAt)promote();
    }else insertTree(slot);
  }
  function drop(slot){
    if(flat){
      const i=flat.indexOf(slot);if(i<0)fail("missing free extent");
      flat.splice(i,1);
    }else{
      root=remove(root,slot);starts.delete(slot.offset);ends.delete(slot.offset+slot.length);
      if(starts.size<=demoteAt)demote();
    }
  }
  function take(length){
    if(flat){
      let best=-1;
      for(let i=0;i<flat.length;i++){
        const slot=flat[i];
        if(slot.length<length)continue;
        if(best<0||slot.length<flat[best].length)best=i;
        if(!bySize)break;
      }
      if(best<0)return;
      const slot=flat[best],offset=slot.offset;
      // Exact safe-integer lowering of the GS partition law: the
      // selected length is nonnegative and no larger than the extent.
      slot.offset+=length;slot.length-=length;
      if(!slot.length)flat.splice(best,1);
      return offset;
    }
    for(let n=root;n;){
      const c=choices[(maximum(n.left)>=length?4:0)|(n.slot.length>=length?2:0)|(maximum(n.right)>=length?1:0)];
      if(c===2){
        const slot=n.slot,offset=slot.offset;
        const remaining=Number(storage.storage_remaining(BigInt(slot.length),BigInt(length)));
        drop(slot);
        if(remaining)add({offset:offset+length,length:remaining});
        return offset;
      }
      if(c===0)return;
      n=c===1?n.left:n.right;
    }
  }
  function endingAt(end){
    if(!flat)return ends.get(end);
    // This is used for the high-water tail, which can only be last.
    const slot=flat.at(-1);return slot&&slot.offset+slot.length===end?slot:undefined;
  }
  function release(offset,length){
    const end=offset+length;
    if(flat){
      const i=lowerOffset(offset),before=flat[i-1],after=flat[i];
      if(before&&before.offset+before.length===offset){
        before.length+=length;
        if(after&&after.offset===end){before.length+=after.length;flat.splice(i,1);}
      }else if(after&&after.offset===end){after.offset=offset;after.length+=length;}
      else{
        flat.splice(i,0,{offset,length});
        if(flat.length>=promoteAt)promote();
      }
      return;
    }
    const before=ends.get(offset),after=starts.get(end);
    if(before){drop(before);offset=before.offset;length+=before.length;}
    if(after){drop(after);length+=after.length;}
    add({offset,length});
  }
  return {drop,take,endingAt,release};
}

export function createStorageArena({alignment=4,capacity=Number.MAX_SAFE_INTEGER,strategy="best-fit",reuse=true}={}){
  if(!positive(alignment)||!natural(capacity)||!["first-fit","best-fit"].includes(strategy))fail("invalid arena parameters");
  const free=reuse?createFreeExtentIndex(strategy==="best-fit"):null,active=new Map();let high=0;
  function allocate(bytes){
    if(!positive(bytes))fail("invalid allocation size");
    const length=aligned(bytes,alignment);
    let offset=free?.take(length);
    if(offset===undefined){
      const tail=free?.endingAt(high);
      offset=tail?tail.offset:high;
      if(!storage.storage_fits(BigInt(offset),BigInt(length),BigInt(capacity)))fail("arena capacity exceeded");
      if(tail)free.drop(tail);high=offset+length;
    }
    if(active.has(offset))fail("overlapping active allocation");
    active.set(offset,length);return offset;
  }
  function release(offset,bytes){
    if(!positive(bytes)||active.get(offset)!==aligned(bytes,alignment))fail("unknown or mismatched live allocation");
    const length=active.get(offset);active.delete(offset);
    free?.release(offset,length);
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
