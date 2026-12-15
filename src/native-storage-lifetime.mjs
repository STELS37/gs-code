// Storage placement is independent of the value's language or target.
// Offsets are byte offsets in a caller-owned region. Lifetimes are
// half-open intervals; the allocator never materializes the region.
import {hashObject} from "./snapshot.mjs";
import {nativeFunctions as storage} from "./generated/native-storage.mjs";
import {executeBuffer as rotateBuffer} from "./generated/native-storage-rotate.mjs";
import * as treeSeed from "./generated/native-storage-tree.mjs";
const {variants:treeVariants,reservedRecords}=treeSeed;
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
const compareSign=(a,b)=>a<b?0:a>b?2:1;
const treeModules=new Map();

// Packed records have stable numerical handles while live. Index zero
// is the null record. Recycled slots form an intrusive free list in the
// unused link field; no per-node host object survives promotion.
function createFreeExtentIndex(bySize,maximumCoordinate){
  const promoteAt=bySize?1024:4096,demoteAt=promoteAt/4;
  const width=Number(storage.storage_coordinate_width(BigInt(maximumCoordinate)));
  const Coordinate=width===4?Uint32Array:Float64Array,recordBytes=3*width+9;
  const order=orderTable[bySize?1:0];
  let flat=[],root=0,starts=null,ends=null;
  let offsets,lengths,maximums,links,heights,buffer,wasmTree,recordCapacity=0;
  let next=reservedRecords,recycled=0,count=0;
  function compare(a,b){return order[compareSign(a.length,b.length)][compareSign(a.offset,b.offset)];}
  const compareNodes=bySize?(a,b)=>order[compareSign(lengths[a],lengths[b])][1]||
    order[1][compareSign(offsets[a],offsets[b])]:
    (a,b)=>order[1][compareSign(offsets[a],offsets[b])];
  function resize(size,preserve=false){
    const [o,l,m,k,h,total]=storage.storage_record_layout(BigInt(size),BigInt(width)).map(Number);
    const old=preserve?[offsets,lengths,maximums,links,heights]:null;
    // The record kernel is relocatable within its own linear memory.
    // Host buffers beyond the wasm32 address domain retain the same
    // ordered-index semantics through the portable path.
    let memory=null;
    if(total<=4294967296){
      try{memory=new WebAssembly.Memory({initial:Math.ceil(total/65536)});}
      catch(error){if(!(error instanceof RangeError))throw error;}
    }
    buffer=memory?memory.buffer:new ArrayBuffer(total);
    offsets=new Coordinate(buffer,o,size);lengths=new Coordinate(buffer,l,size);
    maximums=new Coordinate(buffer,m,size);links=new Uint32Array(buffer,k,2*size);
    heights=new Uint8Array(buffer,h,size);
    recordCapacity=size;
    if(old)[offsets,lengths,maximums,links,heights].forEach((view,i)=>view.set(old[i]));
    if(memory){
      let module=treeModules.get(width);
      if(!module){module=new WebAssembly.Module(Buffer.from(treeVariants[width].hex,"hex"));treeModules.set(width,module);}
      wasmTree=treeSeed.bindTreeWords(width,new WebAssembly.Instance(module,{env:{memory}}).exports);
    }else wasmTree=undefined;
  }
  function newNode(offset,length){
    let id;
    if(recycled){id=recycled;recycled=links[2*id];}
    else{if(next===recordCapacity)resize(recordCapacity*2,true);id=next++;}
    offsets[id]=offset;lengths[id]=length;maximums[id]=length;
    links[2*id]=0;links[2*id+1]=0;heights[id]=1;count++;
    return id;
  }
  function refresh(n){
    const left=links[2*n],right=links[2*n+1],a=lengths[n],b=maximums[left],c=maximums[right];
    const slot=summaries[(a>=b?4:0)|(a>=c?2:0)|(b>=c?1:0)];
    maximums[n]=slot===0?a:slot===1?b:c;
    heights[n]=1+Math.max(heights[left],heights[right]);return n;
  }
  function balance(n){return heights[links[2*n]]-heights[links[2*n+1]];}
  function rotate(n,side){
    const pivot=links[2*n+side];
    rotateBuffer(links,n,pivot,side);
    refresh(n);return refresh(pivot);
  }
  function repair(n){
    refresh(n);
    const b=balance(n);if(b>=-1&&b<=1)return n;
    const child=balance(links[2*n+(b>0?0:1)]),rotation=rotations[b+2]?.[child+1];
    switch(rotation){
      case 1:return rotate(n,0);
      case 2:links[2*n]=rotate(links[2*n],1);return rotate(n,0);
      case 3:return rotate(n,1);
      case 4:links[2*n+1]=rotate(links[2*n+1],0);return rotate(n,1);
      default:fail("invalid free extent index balance");
    }
  }
  function insert(n,id){
    if(!n)return id;
    const c=compareNodes(id,n);
    if(!c)fail("duplicate free extent");
    // Recursive calls can repair links but cannot resize the record pool.
    const field=2*n+(c<0?0:1);links[field]=insert(links[field],id);
    return repair(n);
  }
  function remove(n,id){
    if(!n)fail("missing free extent");
    const c=compareNodes(id,n);
    if(c<0)links[2*n]=remove(links[2*n],id);
    else if(c>0)links[2*n+1]=remove(links[2*n+1],id);
    else{
      const left=links[2*n],right=links[2*n+1];
      if(!left)return right;
      if(!right)return left;
      // Move the successor's record handle, not its key. Boundary maps
      // keep their original identity even when a two-child node expires.
      let successor=right;while(links[2*successor])successor=links[2*successor];
      const rest=remove(right,successor);
      links[2*successor]=left;links[2*successor+1]=rest;
      return repair(successor);
    }
    return repair(n);
  }
  function updateTree(operation,id){
    if(!wasmTree)return operation==="avl_insert"?insert(root,id):remove(root,id);
    // The admitted private tree uses unsigned word handles and bounded
    // heights. All coordinates have already been checked by the arena.
    wasmTree[operation](recordCapacity,root,id,bySize?1:0,heights[root]+1);
    // The source-owned result slot is record 1, right-link field.
    return links[3];
  }
  function insertTree(offset,length){
    const id=newNode(offset,length);
    root=updateTree("avl_insert",id);starts.set(offset,id);ends.set(offset+length,id);
  }
  function slotAt(id){return id?{offset:offsets[id],length:lengths[id]}:undefined;}
  function collect(){return Array.from(starts.values(),slotAt);}
  function rebuild(slots){
    if(bySize)slots.sort(compare);else slots.sort((a,b)=>a.offset-b.offset);
    starts=new Map();ends=new Map();next=reservedRecords;recycled=0;count=0;
    resize(2**Math.ceil(Math.log2(slots.length+reservedRecords)));
    function build(lo,hi){
      if(lo===hi)return 0;
      const mid=lo+Math.floor((hi-lo)/2),slot=slots[mid],id=newNode(slot.offset,slot.length);
      starts.set(slot.offset,id);ends.set(slot.offset+slot.length,id);
      links[2*id]=build(lo,mid);links[2*id+1]=build(mid+1,hi);
      return refresh(id);
    }
    root=build(0,slots.length);flat=null;
  }
  function demote(){
    flat=collect().sort((a,b)=>a.offset-b.offset);
    root=0;starts=null;ends=null;offsets=lengths=maximums=links=heights=buffer=wasmTree=undefined;
    recordCapacity=0;next=reservedRecords;recycled=0;count=0;
  }
  function lowerOffset(offset){
    let lo=0,hi=flat.length;
    while(lo<hi){const mid=lo+Math.floor((hi-lo)/2);if(flat[mid].offset<offset)lo=mid+1;else hi=mid;}
    return lo;
  }
  function add(offset,length){
    if(flat){
      flat.splice(lowerOffset(offset),0,{offset,length});
      if(flat.length>=promoteAt)rebuild(flat);
    }else insertTree(offset,length);
  }
  function dropId(id){
    const offset=offsets[id],length=lengths[id];
    root=updateTree("avl_remove",id);
    retireId(id,offset,length);
  }
  function retireId(id,offset,length){
    starts.delete(offset);ends.delete(offset+length);
    links[2*id]=recycled;recycled=id;count--;
    if(count<=demoteAt)demote();
    else if(count*4<recordCapacity)rebuild(collect());
  }
  // Resize keeps the address-ordered key in its existing rank. Rekey
  // changes the size-ordered rank, but retains the same physical handle.
  function replaceExtent(id,offset,length){
    const oldOffset=offsets[id],oldEnd=oldOffset+lengths[id],end=offset+length;
    if(bySize)wasmTree.avl_rekey(recordCapacity,root,id,offset,length,1,heights[root]+1);
    else wasmTree.avl_resize(recordCapacity,root,id,offset,length,heights[root]+1);
    root=links[3];
    if(oldOffset!==offset){starts.delete(oldOffset);starts.set(offset,id);}
    if(oldEnd!==end){ends.delete(oldEnd);ends.set(end,id);}
  }
  function dropAt(offset,length){
    if(flat){
      const i=lowerOffset(offset);
      if(flat[i]?.offset!==offset||flat[i].length!==length)fail("missing free extent");
      flat.splice(i,1);
    }else{
      const id=starts.get(offset);
      if(!id||lengths[id]!==length)fail("missing free extent");
      dropId(id);
    }
  }
  function drop(slot){dropAt(slot.offset,slot.length);}
  function take(length){
    if(flat){
      let best=-1;
      for(let i=0;i<flat.length;i++){
        const slot=flat[i];if(slot.length<length)continue;
        if(best<0||slot.length<flat[best].length)best=i;
        if(!bySize)break;
      }
      if(best<0)return;
      const slot=flat[best],offset=slot.offset;
      slot.offset+=length;slot.length-=length;
      if(!slot.length)flat.splice(best,1);
      return offset;
    }
    if(maximums[root]<length)return;
    if(wasmTree?.avl_take&&!bySize&&width===8){
      // Wide address-order placement avoids a host transition and extra
      // wide-coordinate conversions. Retain the prior route for the
      // measured workloads without a consistent fused-path benefit.
      wasmTree.avl_take(recordCapacity,root,length,bySize?1:0,heights[root]+1);
      const n=links[5],offset=offsets[2],previousLength=lengths[2];
      if(n<reservedRecords||n>=next||previousLength<length||starts.get(offset)!==n)
        fail("invalid generated allocation receipt");
      root=links[3];
      if(previousLength===length)retireId(n,offset,previousLength);
      else{starts.delete(offset);starts.set(offset+length,n);}
      return offset;
    }
    if(wasmTree){
      const n=Number(wasmTree.avl_find(recordCapacity,root,length,heights[root]+1));
      if(n<reservedRecords||n>=next||lengths[n]<length)fail("invalid generated free extent selection");
      const offset=offsets[n],remaining=lengths[n]-length;
      if(remaining)replaceExtent(n,offset+length,remaining);else dropId(n);
      return offset;
    }
    for(let n=root;n;){
      const left=links[2*n],right=links[2*n+1];
      const c=choices[(maximums[left]>=length?4:0)|(lengths[n]>=length?2:0)|(maximums[right]>=length?1:0)];
      if(c===2){
        const offset=offsets[n],remaining=lengths[n]-length;
        dropId(n);if(remaining)add(offset+length,remaining);
        return offset;
      }
      if(c===0)return;
      n=c===1?left:right;
    }
  }
  function endingAt(end){
    if(!flat)return slotAt(ends.get(end));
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
        if(flat.length>=promoteAt)rebuild(flat);
      }
      return;
    }
    // Snapshot both extents because dropping one can compact or demote.
    const before=ends.get(offset),after=starts.get(end),
      beforeOffset=offsets[before],beforeLength=lengths[before],afterLength=lengths[after];
    if(wasmTree&&(before||after)){
      if(before&&after){
        // A drop can rebuild or demote. Resolve the surviving key again.
        dropId(after);
        const combined=beforeLength+length+afterLength;
        if(!flat&&wasmTree)replaceExtent(starts.get(beforeOffset),beforeOffset,combined);
        else{dropAt(beforeOffset,beforeLength);add(beforeOffset,combined);}
      }else if(before)replaceExtent(before,beforeOffset,beforeLength+length);
      else replaceExtent(after,offset,length+afterLength);
      return;
    }
    if(before){dropId(before);offset=beforeOffset;length+=beforeLength;}
    if(after){dropAt(end,afterLength);length+=afterLength;}
    add(offset,length);
  }
  function metadata(){
    return flat?{representation:"vector",freeExtents:flat.length,packedPayloadBytes:0,reservedBytes:0}:
      {representation:"packed-avl",freeExtents:count,coordinateBytes:width,recordBytes,recordCapacity,
        liveRecordBytes:count*recordBytes,packedPayloadBytes:recordCapacity*recordBytes,
        reservedBytes:buffer.byteLength,rotationBackend:wasmTree?"wasm":"typed-buffer",
        treeBackend:wasmTree?"gs-record-wasm":"typed-buffer",scratchRecords:reservedRecords};
  }
  return {drop,take,endingAt,release,metadata};
}

export function createStorageArena({alignment=4,capacity=Number.MAX_SAFE_INTEGER,strategy="best-fit",reuse=true}={}){
  if(!positive(alignment)||!natural(capacity)||!["first-fit","best-fit"].includes(strategy))fail("invalid arena parameters");
  const free=reuse?createFreeExtentIndex(strategy==="best-fit",Math.floor(capacity/alignment)):null,active=new Map();let high=0;
  function allocate(bytes){
    if(!positive(bytes))fail("invalid allocation size");
    const length=aligned(bytes,alignment);
    const unitOffset=free?.take(length/alignment);
    let offset=unitOffset===undefined?undefined:unitOffset*alignment;
    if(offset===undefined){
      const tail=free?.endingAt(high/alignment);
      offset=tail?tail.offset*alignment:high;
      if(!storage.storage_fits(BigInt(offset),BigInt(length),BigInt(capacity)))fail("arena capacity exceeded");
      if(tail)free.drop(tail);high=offset+length;
    }
    if(active.has(offset))fail("overlapping active allocation");
    active.set(offset,length);return offset;
  }
  function release(offset,bytes){
    if(!positive(bytes)||active.get(offset)!==aligned(bytes,alignment))fail("unknown or mismatched live allocation");
    const length=active.get(offset);active.delete(offset);
    free?.release(offset/alignment,length/alignment);
  }
  return {allocate,release,get byteLength(){return high;},get metadata(){return free?.metadata()??{representation:"separate",freeExtents:0,packedPayloadBytes:0,reservedBytes:0};}};
}
// Dynamic ownership for immutable acyclic values. An owner is either
// an explicit lease or an edge from a live parent. New nodes can depend
// only on already-live nodes; consequently zero-count retirement is
// complete without tracing cycles, weak references or a host GC.
export function createStorageOwnership({arena,equal=Object.is}={}){
  if(typeof equal!=="function"||arena&&
    (typeof arena.allocate!=="function"||typeof arena.release!=="function"))fail("invalid ownership domain");
  const nodes=new Map(),leases=new Map();
  let closed=false,liveBytes=0,peakBytes=0,edges=0,created=0,retired=0,generation=0;
  function requireOpen(){if(closed)fail("ownership domain closed");}
  function nodeOf(lease){
    const node=leases.get(lease);
    if(!node)fail("unknown or released owner");
    return node;
  }
  function step(node,acquire){
    if(acquire&&node.owners===Number.MAX_SAFE_INTEGER||!acquire&&!node.owners)
      fail("invalid owner count");
    node.owners=Number(storage.storage_owner_step(BigInt(node.owners),acquire));
  }
  function admit(node){
    if(node.owners===Number.MAX_SAFE_INTEGER)fail("owner count exhausted");
  }
  function leaseFor(node){
    admit(node);
    const lease=Object.freeze({
      get key(){return nodeOf(lease).key;},
      get value(){return nodeOf(lease).value;},
      get offset(){return nodeOf(lease).offset;},
      get bytes(){return nodeOf(lease).bytes;},
      retain(){requireOpen();return leaseFor(nodeOf(lease));},
      close(){
        const held=leases.get(lease);
        if(!held)return false;
        leases.delete(lease);drop(held);
        return held.owners===0;
      }
    });
    step(node,true);leases.set(lease,node);return lease;
  }
  function drop(node){
    const pending=[node];
    while(pending.length){
      const current=pending.pop();
      step(current,false);
      if(current.owners)continue;
      nodes.delete(current.key);
      if(current.bytes)arena.release(current.offset,current.bytes);
      liveBytes-=current.bytes;edges-=current.children.length;retired++;generation++;
      for(const child of current.children)pending.push(child);
      // Closed leases never keep the retired payload or descendants alive.
      current.children=[];current.value=undefined;
    }
  }
  function acquire(key,{value,bytes=0,children=[]}={}){
    requireOpen();
    if(key===undefined||!natural(bytes)||bytes&&!arena||!Array.isArray(children))
      fail("invalid owned value");
    const dependencies=[...new Set(children.map(nodeOf))];
    let node=nodes.get(key);
    if(node){
      const known=new Set(node.children);
      if(node.bytes!==bytes||!equal(node.value,value)||known.size!==dependencies.length||
        dependencies.some(child=>!known.has(child)))fail("immutable owner identity differs");
      return leaseFor(node);
    }
    for(const child of dependencies)admit(child);
    if(!Number.isSafeInteger(liveBytes+bytes))fail("owned extent overflow");
    const offset=bytes?arena.allocate(bytes):undefined;
    node={key,value,bytes,offset,children:dependencies,owners:0};
    for(const child of dependencies)step(child,true);
    nodes.set(key,node);edges+=dependencies.length;liveBytes+=bytes;created++;generation++;
    peakBytes=Math.max(peakBytes,liveBytes);
    return leaseFor(node);
  }
  return Object.freeze({
    acquire,
    retain(key){requireOpen();const node=nodes.get(key);return node?leaseFor(node):undefined;},
    values(){requireOpen();return Array.from(nodes.values(),node=>node.value);},
    generation:()=>generation,
    metrics:()=>({liveNodes:nodes.size,leases:leases.size,edges,liveBytes,peakBytes,created,retired,
      ...(arena?{arenaBytes:arena.byteLength}:{})}),
    close(){
      if(closed)return;
      // Each external lease is released exactly once. Shared children
      // disappear only when the last live incoming edge disappears.
      for(const lease of leases.keys())lease.close();
      closed=true;
      if(nodes.size||edges||liveBytes)fail("ownership graph did not retire");
    }
  });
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

// Each event creates at most one version and reads at most one earlier
// version. Read and write coexist at that event unless the parent is
// transferred at its last use. All other overlap is checked by the
// existing byte-lifetime verifier.
export function planStorageTransfers(events,{alignment=8,capacity=4294967296}={}){
  if(!Array.isArray(events)||!events.length)fail("invalid version events");
  const versions=[],reads=[],ends=[],expected=[],predecessors=[];
  let multi=false;
  for(let i=0;i<events.length;i++){
    const e=events[i],write=e.write,parents=e.reads??(e.read===undefined||e.read===-1?[]:[e.read]);
    if(!Array.isArray(parents)||parents.some(read=>!Number.isSafeInteger(read)||read<0||read>=versions.length)||
      e.reads!==undefined&&e.read!==undefined)fail("invalid version read");
    if(e.reads!==undefined)multi=true;
    predecessors.push(parents);
    if(write!==undefined){
      if(write!==versions.length||!positive(e.bytes))fail("invalid version production");
      versions.push({start:i,bytes:e.bytes});expected.push(BigInt(i+1));
    }else if(!parents.length)fail("empty version event");
    for(const read of parents){expected[read]=BigInt(i+1);reads.push(BigInt(read));ends.push(BigInt(i+1));}
  }
  if(!versions.length)fail("missing version production");
  const seed=versions.map(v=>BigInt(v.start+1));
  const last=multi?storage.storage_edge_uses(reads,ends,seed):
    storage.storage_last_uses(predecessors.map(p=>BigInt(p[0]??-1)),seed);
  if(last.length!==expected.length||last.some((n,i)=>n!==expected[i]))fail("invalid GS last-use schedule");
  const objects=[],owners=[],transfers=[];
  for(let i=0;i<events.length;i++){
    const e=events[i],node=e.write;
    if(node===undefined)continue;
    const parents=predecessors[i],parent=parents[0],old=versions[parent];
    const end=Number(last[node]);
    const exclusive=old&&old.bytes===e.bytes&&(multi?
      storage.storage_transfer_edges(last[parent],BigInt(i),BigInt(parents.filter(p=>p===parent).length)):
      storage.storage_transfer(last[parent],BigInt(i)));
    if(exclusive){
      const object=objects[owners[parent]];
      if(object.end!==i+1)fail("invalid lifetime transfer");
      owners[node]=owners[parent];object.end=end;transfers[node]=true;
    }else{
      owners[node]=objects.length;
      objects.push({id:String(objects.length),bytes:e.bytes,start:i,end});
      transfers[node]=false;
    }
  }
  const placed=planStorageLifetimes(objects,{alignment,capacity}),
    byId=new Map(placed.placements.map(p=>[Number(p.id),p.offset]));
  return {offsets:owners.map(id=>byId.get(id)),transfers,lastUses:last.map(Number),
    lifetimes:objects,placement:placed.evidence,requiredBytes:placed.evidence.requiredBytes,
    separateVersionBytes:versions.reduce((sum,v)=>sum+aligned(v.bytes,alignment),0),
    transfersCount:transfers.filter(Boolean).length};
}

// The child with the greatest pressure is executed last, when its
// parent can hand off ownership. Earlier children need one extra slot
// for that parent. The rule itself is source-owned and bootstrap-proved.
export function storageBranchRequirement(largest,second){
  if(!natural(largest)||!natural(second)||second>largest)fail("invalid branch pressure");
  return Number(storage.storage_branch_requirement(BigInt(largest),BigInt(second)));
}
