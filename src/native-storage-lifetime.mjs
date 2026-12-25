import * as treeSeed from "../scripts/legacy-archive/generated/native-storage-tree.mjs";
import { hashObject } from './snapshot.mjs';
import { nativeFunctions as storage } from '../scripts/legacy-archive/generated/native-storage.mjs';
import { executeBuffer as rotateBuffer } from '../scripts/legacy-archive/generated/native-storage-rotate.mjs';
import { kernelHex as rowPageKernelHex } from '../scripts/legacy-archive/generated/native-row-page.mjs';
import { kernelHex } from '../scripts/legacy-archive/generated/native-storage-ownership.mjs';

// Storage placement is independent of the value's language or target.
// Offsets are byte offsets in a caller-owned region. Lifetimes are
// half-open intervals; the allocator never materializes the region.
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
  function largest(){
    if(!flat)return root?maximums[root]:0;
    let n=0;
    for(const slot of flat)if(slot.length>n)n=slot.length;
    return n;
  }
  return {drop,take,endingAt,release,metadata,largest};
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
  // A free extent ending at the current high-water mark can extend
  // into unused capacity. This exact summary is sufficient for
  // admission without attempting (and throwing from) an allocation.
  function availableBytes(){
    const tail=free?.endingAt(high/alignment);
    const trailing=capacity-(tail?tail.offset*alignment:high);
    return Math.max((free?.largest()??0)*alignment,trailing-trailing%alignment);
  }
  return {allocate,release,get byteLength(){return high;},get availableBytes(){return availableBytes();},get metadata(){return free?.metadata()??{representation:"separate",freeExtents:0,packedPayloadBytes:0,reservedBytes:0};}};
}
// Stable physical segments use the same GS extent allocator as tensor
// and lifetime planning. Growth never detaches a live typed view;
// empty segments are retired rather than kept as a second payload.
let slotKernelModule,sharedSlotKernelModule;
const sharedToLocalModules=new WeakMap();
export function storageSlotKernelModule(){
  return slotKernelModule??=new WebAssembly.Module(Buffer.from(rowPageKernelHex,"hex"));
}
function uleb(value){
  const out=[];
  do{let byte=value&127;value=Math.floor(value/128);if(value)byte|=128;out.push(byte);}while(value);
  return out;
}
function sharedMemoryBinary(bytes){
  const read=(state)=>{
    let value=0,shift=0,byte;
    do{
      if(state.at>=bytes.length||shift>28)fail("invalid wasm import encoding");
      byte=bytes[state.at++];value+=(byte&127)*2**shift;shift+=7;
    }while(byte&128);
    return value;
  };
  const state={at:8};
  while(state.at<bytes.length){
    const sectionAt=state.at++,id=bytes[sectionAt],size=read(state),bodyAt=state.at,end=bodyAt+size;
    if(end>bytes.length)fail("invalid wasm section extent");
    if(id===2){
      const body=bytes.subarray(bodyAt,end),cursor={at:0},count=readLocal(body,cursor);
      if(count!==1)fail("unexpected physical kernel imports");
      const name=()=>{const n=readLocal(body,cursor),at=cursor.at;cursor.at+=n;return body.toString("utf8",at,at+n);};
      if(name()!=="env"||name()!=="memory"||body[cursor.at++]!==2)fail("unexpected physical kernel import");
      const flags=readLocal(body,cursor),minimum=readLocal(body,cursor);
      if(flags&2)return bytes;
      if(flags&1)readLocal(body,cursor);
      if(cursor.at!==body.length)fail("unexpected physical kernel import tail");
      const content=Buffer.from([1,3,101,110,118,6,109,101,109,111,114,121,2,...uleb(3),...uleb(minimum),...uleb(65536)]);
      return Buffer.concat([bytes.subarray(0,sectionAt),Buffer.from([2,...uleb(content.length)]),content,bytes.subarray(end)]);
    }
    state.at=end;
  }
  fail("physical kernel has no imported memory");
  function readLocal(body,cursor){
    let value=0,shift=0,byte;
    do{if(cursor.at>=body.length||shift>28)fail("invalid wasm import encoding");byte=body[cursor.at++];value+=(byte&127)*2**shift;shift+=7;}while(byte&128);
    return value;
  }
}
// Every kernel bound into a shared storage domain must declare the
// imported memory as shared. Normalize generated physical modules once at
// the module boundary instead of letting callers accidentally mix ABIs.
export function storageSharedKernelModule(binary){
  const bytes=typeof binary==="string"?Buffer.from(binary,"hex"):Buffer.from(binary),
    local=new WebAssembly.Module(bytes),module=new WebAssembly.Module(sharedMemoryBinary(bytes)),
    imports=WebAssembly.Module.imports(module);
  if(imports.length!==1||imports[0].kind!=="memory")fail("invalid shared physical kernel");
  sharedToLocalModules.set(module,local);return module;
}
export function storageSharedSlotKernelModule(){
  return sharedSlotKernelModule??=storageSharedKernelModule(rowPageKernelHex);
}

// One reusable selector workspace, not one eligibility cache per
// (request size, segment). It holds only a transient capacity vector.
let segmentSelector;
function chooseStorageSegment(segments,bytes){
  if(!segments.length)return 0;
  const count=segments.length,length=Math.max(4,count);
  if(!segmentSelector){
    const memory=new WebAssembly.Memory({initial:Math.ceil(length*4/65536)}),
      run=new WebAssembly.Instance(storageSlotKernelModule(),{env:{memory}}).exports;
    segmentSelector={memory,choose:run["storage_segment_choose$word"]};
  }
  const {memory,choose}=segmentSelector;
  if(memory.buffer.byteLength<length*4)memory.grow(Math.ceil((length*4-memory.buffer.byteLength)/65536));
  const limits=new Uint32Array(memory.buffer,0,length);
  for(let i=0;i<count;i++)limits[i]=segments[i].arena.availableBytes;
  return choose(length,0,count,bytes);
}

export function createStorageMemory({sharedMemory="auto"}={}){
  if(sharedMemory!=="auto"&&sharedMemory!==true&&sharedMemory!==false)fail("invalid shared memory strategy");
  const segments=new Map(),domains=new Map(),classes=new Map(),bufferDomains=new WeakMap(),viewIdentities=new WeakMap();
  const types=new Set([Uint8Array,Int8Array,Uint8ClampedArray,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array,BigInt64Array,BigUint64Array]);
  let liveBytes=0,liveExtents=0,reservedBytes=0,nextSegment=1,nextDomain=1,nextExtentIdentity=1;
  function rememberBuffer(domain){bufferDomains.set(domain.memory.buffer,domain);}
  function grow(domain,requiredBytes){
    const pages=Math.ceil(requiredBytes/65536),current=domain.memory.buffer.byteLength/65536;
    if(pages>domain.capacityPages)fail("physical memory domain capacity exceeded");
    if(pages>current){
      if(!domain.shared)fail("nonshared physical domain cannot grow");
      domain.memory.grow(pages-current);rememberBuffer(domain);
    }
  }
  function domainCanFit(domain,size){
    return domain.shared&&(domain.free.some(range=>range[1]>=size)||domain.nextOffset+size<=domain.capacityBytes);
  }
  function spanDirectoryLayout(capacityBytes){
    let capacity=Math.max(1,Math.floor((capacityBytes-32)/1056));
    for(let i=0;i<8;i++){
      const bytes=Math.ceil((4*(1+5*capacity))/65536)*65536,
        next=Math.max(1,Math.floor((capacityBytes-32-bytes)/1056));
      if(next===capacity)return {capacity,bytes};
      capacity=next;
    }
    fail("physical span directory layout did not converge");
  }
  function fitDomain(size,startPages){
    let capacityPages=startPages;
    for(let i=0;i<8;i++){
      const layout=spanDirectoryLayout(capacityPages*65536),
        needed=Math.ceil((size+32+layout.bytes)/65536);
      if(needed<=capacityPages)return {capacityPages,layout};
      capacityPages=needed;
    }
    fail("physical memory domain layout did not converge");
  }
  function createDomain(size){
    if(nextDomain>4294967295)fail("physical memory domain identity exhausted");
    const requiredPages=Math.ceil((size+32)/65536);
    let shared=sharedMemory!==false,memory,fit=fitDomain(size,shared?Math.max(256,requiredPages):requiredPages);
    if(shared){
      try{memory=new WebAssembly.Memory({initial:1,maximum:fit.capacityPages,shared:true});}
      catch(error){if(sharedMemory===true)throw error;shared=false;fit=fitDomain(size,requiredPages);}
    }
    if(!shared)memory=new WebAssembly.Memory({initial:fit.capacityPages,maximum:fit.capacityPages});
    const {capacityPages,layout}=fit,domain={id:nextDomain++,memory,shared,capacityPages,
      capacityBytes:capacityPages*65536,nextOffset:32+layout.bytes,directoryBase:8,
      directoryCapacity:layout.capacity,directoryBytes:layout.bytes,
      free:[],segments:new Map(),instances:new WeakMap()};
    if(shared)grow(domain,domain.nextOffset);
    domain.patch=new Uint32Array(memory.buffer,0,8);
    domain.directory=new Uint32Array(memory.buffer,32,1+layout.capacity*5);
    domains.set(domain.id,domain);rememberBuffer(domain);return domain;
  }
  function takeRegion(domain,size){
    let best=-1;
    for(let i=0;i<domain.free.length;i++)
      if(domain.free[i][1]>=size&&(best<0||domain.free[i][1]<domain.free[best][1]))best=i;
    let base;
    if(best>=0){
      const range=domain.free[best];base=range[0];
      if(range[1]===size)domain.free.splice(best,1);
      else{range[0]+=size;range[1]-=size;}
    }else{base=domain.nextOffset;domain.nextOffset+=size;}
    grow(domain,base+size);return base;
  }
  function releaseRegion(domain,base,size){
    let i=0;while(i<domain.free.length&&domain.free[i][0]<base)i++;
    let start=base,length=size;
    if(i>0&&domain.free[i-1][0]+domain.free[i-1][1]===base){
      const prior=domain.free[i-1];start=prior[0];length+=prior[1];domain.free.splice(--i,1);
    }
    if(i<domain.free.length&&start+length===domain.free[i][0]){
      length+=domain.free[i][1];domain.free.splice(i,1);
    }
    domain.free.splice(i,0,[start,length]);
  }
  function instanceForDomain(domain,module){
    const selected=domain.shared?module:(sharedToLocalModules.get(module)??module);
    let run=domain.instances.get(selected);
    if(!run){run=new WebAssembly.Instance(selected,{env:{memory:domain.memory}}).exports;domain.instances.set(selected,run);}
    return run;
  }
  function instance(s,module){return instanceForDomain(s.domain,module);}
  function spanDirectoryInsert(b){
    const s=b.s,domain=s.domain,header=s.base+b.offset,start=header+32,
      before=domain.directory[0],run=instanceForDomain(domain,storageSharedSlotKernelModule()),
      words=domain.memory.buffer.byteLength/4;
    if(run["row_span_directory_insert$word"](words,0,domain.directoryBase,domain.directoryCapacity,
      start,b.stride,b.header[6],s.id,header)!==1||
      domain.patch[0]!==1||domain.directory[0]!==before+1)fail("invalid GS span-directory insertion");
    b.registered=true;
  }
  function spanDirectoryRemove(b){
    if(!b.registered)return;
    const s=b.s,domain=s.domain,header=s.base+b.offset,start=header+32,
      before=domain.directory[0],run=instanceForDomain(domain,storageSharedSlotKernelModule()),
      words=domain.memory.buffer.byteLength/4;
    if(run["row_span_directory_remove$word"](words,0,domain.directoryBase,start,s.id,header)!==1||
      domain.patch[0]!==1||domain.directory[0]!==before-1)fail("invalid GS span-directory retirement");
    b.registered=false;
  }
  function segment(bytes){
    const size=Math.ceil(Math.max(bytes+32,Math.min(1048576,65536*2**Math.min(4,segments.size)))/65536)*65536;
    if(nextSegment>4294967295)fail("physical segment identity exhausted");
    let domain=[...domains.values()].find(d=>domainCanFit(d,size));
    if(!domain)domain=createDomain(size);
    const base=takeRegion(domain,size),arena=createStorageArena({alignment:8,capacity:size});
    arena.allocate(32);
    const s={memory:domain.memory,domain,base,arena,size,live:0,id:nextSegment++,instances:domain.instances,
      spans:new Map(),patch:new Uint32Array(domain.memory.buffer,base,8)};
    domain.segments.set(s.id,s);segments.set(s.id,s);reservedBytes+=size;
    return s;
  }
  function reserve(bytes){
    if(!positive(bytes)||bytes>4294967296-32)fail("physical segment capacity exceeded");
    const candidates=Array.from(segments.values()),i=chooseStorageSegment(candidates,bytes);
    if(i<0||i>segments.size)fail("invalid segment selection receipt");
    const s=i===candidates.length?segment(bytes):candidates[i];
    return {s,offset:s.arena.allocate(bytes)};
  }
  function releaseBlock(b){
    const {s,offset,size,group}=b;
    spanDirectoryRemove(b);
    group.available.delete(b);s.spans.delete(offset);s.arena.release(offset,size);s.live--;
    if(!--group.spans)classes.delete(b.stride);
    if(!s.live){
      segments.delete(s.id);s.domain.segments.delete(s.id);reservedBytes-=s.size;
      releaseRegion(s.domain,s.base,s.size);
      if(!s.domain.segments.size)domains.delete(s.domain.id);
    }
  }
  function retireSlot(b,index){
    const {s,header,run,offset}=b;
    if(run["row_span_release$word"](8,s.base+offset,index)!==1||header[7]!==1)fail("invalid physical extent release");
    if(!header[5])releaseBlock(b);else b.group.available.add(b);
  }
  function locate(domain,offset,bytes){
    if(!Number.isSafeInteger(offset)||offset<32||!positive(bytes)||offset+bytes>domain.memory.buffer.byteLength)
      fail("physical coordinate outside shared memory");
    const run=instanceForDomain(domain,storageSharedSlotKernelModule()),words=domain.memory.buffer.byteLength/4;
    if(run["row_span_directory_lookup$word"](words,0,domain.directoryBase,domain.directoryCapacity,offset,bytes)!==1)
      fail("invalid GS span-directory lookup");
    const [status,segment,header,index,stride,slots]=domain.patch;
    if(status===2)fail("absent physical span coordinate");
    if(status!==1)fail("invalid physical extent coordinate");
    // The kernel owns address and occupancy resolution. The host only
    // connects its returned physical identity to the live backing views.
    const s=domain.segments.get(segment),b=s?.spans.get(header-s.base);
    if(!b||!b.registered||b.stride!==stride||b.header[6]!==slots||!b.tokens[index])
      fail("invalid GS span-directory receipt");
    return {s,b,index,bytes,domain};
  }
  function locateView(view){
    if(!view||!types.has(view.constructor))fail("invalid physical view");
    const known=viewIdentities.get(view);
    if(known){
      const {s,b,index,domain,token,offset,bytes}=known;
      if(view.byteOffset!==offset||view.byteLength!==bytes||domain.segments.get(s.id)!==s||
        s.spans.get(b.offset)!==b||b.tokens[index]!==token||
        !(b.header[index>>>5]&(1<<(index&31))))fail("stale physical view identity");
      return {s,b,index,bytes,domain};
    }
    const domain=bufferDomains.get(view.buffer);
    if(!domain)fail("unknown physical memory domain");
    const located=locate(domain,view.byteOffset,view.byteLength),token=located.b.tokens[located.index];
    if(!token)fail("missing physical extent identity");
    viewIdentities.set(view,{...located,offset:view.byteOffset,token});
    return located;
  }
  function resolve(domainId,offset,Type,count){
    const domain=domains.get(domainId);
    if(!domain)fail("unknown physical memory domain");
    if(!types.has(Type)||!positive(count)||!Number.isSafeInteger(count))fail("invalid physical view representation");
    const bytes=Type.BYTES_PER_ELEMENT*count;
    if(offset%Type.BYTES_PER_ELEMENT)fail("misaligned physical view");
    const location=locate(domain,offset,bytes),buffer=domain.memory.buffer,view=new Type(buffer,offset,count);
    viewIdentities.set(view,{...location,offset,token:location.b.tokens[location.index]});
    bufferDomains.set(buffer,domain);
    return view;
  }
  function resolveVariable(domainId,offset){
    const first=resolve(domainId,offset,Uint32Array,6),count=first[4];
    if(count>128)fail("invalid variable column population");
    const header=resolve(domainId,offset,Uint32Array,6+count),total=header[5+count],
      length=6+count+Math.ceil(total/2);
    return resolve(domainId,offset,Uint32Array,length);
  }
  function resolveNode(domainId,offset){
    const header=resolve(domainId,offset,Uint32Array,4),length=header[3];
    if(length<4||length>1073741823)fail("invalid resident node extent");
    return resolve(domainId,offset,Uint32Array,length);
  }
  function release(view){
    const {b,index,bytes}=locateView(view);
    b.tokens[index]=0;retireSlot(b,index);liveExtents--;liveBytes-=bytes;
  }
  function allocate(Type,count,source){
    if(!types.has(Type))fail("invalid physical extent representation");
    const bytes=Type.BYTES_PER_ELEMENT*count;
    if(!positive(bytes)||!positive(count)||!Number.isSafeInteger(bytes))fail("invalid physical extent");
    const stride=aligned(bytes,8);
    let group=classes.get(stride);
    if(!group)group={available:new Set(),spans:0};
    const {available}=group;let b=available.values().next().value;
    if(!b){
      const slots=Math.max(1,Math.min(128,Math.floor(8192/stride))),size=32+slots*stride,{s,offset}=reserve(size);
      b={s,offset,size,stride,group,tokens:new Float64Array(slots),header:new Uint32Array(s.memory.buffer,s.base+offset,8),run:instance(s,storageSharedSlotKernelModule())};
      s.spans.set(offset,b);
      s.live++;group.spans++;classes.set(stride,group);
      try{
        // Register only an initialized extent: the directory kernel
        // consumes the admitted slot count from its authoritative header.
        if(b.run["row_span_init$word"](8,s.base+offset,slots)!==1||b.header[7]!==1)
          fail("invalid physical span initialization");
        spanDirectoryInsert(b);
      }catch(error){releaseBlock(b);throw error;}
      available.add(b);
    }
    const {header,run}=b;
    if(run["row_span_take$word"](8,b.s.base+b.offset)!==1||header[7]!==1)fail("invalid physical extent claim");
    const index=header[4];
    if(nextExtentIdentity>Number.MAX_SAFE_INTEGER)fail("physical extent identity exhausted");
    b.tokens[index]=nextExtentIdentity++;
    if(header[5]===header[6])available.delete(b);
    const offset=b.s.base+b.offset+32+index*stride,buffer=b.s.memory.buffer;
    let view;
    try{view=new Type(buffer,offset,count);}
    catch(error){retireSlot(b,index);throw error;}
    viewIdentities.set(view,{s:b.s,b,index,bytes,domain:b.s.domain,offset,token:b.tokens[index]});
    bufferDomains.set(buffer,b.s.domain);
    liveExtents++;liveBytes+=bytes;
    try{
      if(source===undefined||source.length!==count)new Uint8Array(buffer,offset,bytes).fill(0);
      if(source!==undefined)view.set(source);
    }catch(error){release(view);throw error;}
    return view;
  }
  function bind(view,module,workspaceWords=8){
    const {s}=locateView(view);
    if(!positive(workspaceWords)||workspaceWords>1073741823)fail("invalid machine workspace");
    if(workspaceWords>8&&(s.workspace?.length??0)<workspaceWords){
      if(s.workspace){s.arena.release(s.workspaceOffset,s.workspaceBytes);s.workspace=undefined;}
      const bytes=workspaceWords*4;
      if(s.arena.availableBytes>=aligned(bytes,8)){
        s.workspaceOffset=s.arena.allocate(bytes);s.workspaceBytes=bytes;
        s.workspace=new Uint32Array(s.memory.buffer,s.base+s.workspaceOffset,workspaceWords);
      }
    }
    return {run:instance(s,module),base:view.byteOffset,patch:s.domain.patch,workspace:s.workspace??s.domain.patch};
  }
  function identity(view){
    const known=viewIdentities.get(view);
    if(known)return known.token;
    locateView(view);
    return viewIdentities.get(view).token;
  }
  function coordinate(view){
    const {domain}=locateView(view);return [domain.id,view.byteOffset];
  }
  function bindSegment(view,module){
    const {s,domain}=locateView(view);
    return {run:instance(s,module),segment:domain.id,words:domain.memory.buffer.byteLength/4,
      offset:view.byteOffset,patch:domain.patch};
  }
  return Object.freeze({allocate,release,bind,bindSegment,coordinate,identity,resolve,resolveVariable,resolveNode,
    metrics:()=>({liveBytes,liveExtents,reservedBytes,segments:segments.size}),
    placementMetrics:()=>{
      let spans=0,segmentWorkspaceBytes=0;
      for(const d of domains.values())segmentWorkspaceBytes+=d.patch.byteLength;
      for(const s of segments.values()){spans+=s.live;segmentWorkspaceBytes+=s.workspace?.byteLength??0;}
      return {sizeClasses:classes.size,spans,domains:domains.size,
        selectorWorkspaceBytes:segmentSelector?.memory.buffer.byteLength??0,segmentWorkspaceBytes,coordinateRegistryEntries:0};
    }});
}


// One physical coordinate block format for sparse page groups and
// radix children. The machine owns the membership and availability
// bitplanes; allocation size is decided from the exact net edits.
export function projectStorageCoordinates(scope,old,patch,headerWords=0){
  let membership=old?.[headerWords]??0;
  for(let i=0;i<patch.length;i+=4){
    const bit=1<<patch[i];membership=patch[i+1]?(membership|bit)>>>0:(membership&~bit)>>>0;
  }
  if(!membership){if(old)scope.drop(old);return undefined;}
  const length=2+2*(32-Math.clz32(membership)),record=scope.allocate(Uint32Array,headerWords+length);
  if(old)record.set(old.subarray(0,record.length));
  const allowed=length===66?4294967295:2**((length-2)/2)-1;
  record[headerWords]&=allowed;record[headerWords+1]&=allowed;
  const binding=scope.bind(record,storageSharedSlotKernelModule(),128),area=binding.workspace??binding.patch,
    limit=Math.min(area.length,128);
  try{
    for(let i=0;i<patch.length;i+=limit){
      const part=patch.slice(i,i+limit);area.set(part);
      if(binding.run["row_catalog_patch$word"](length,binding.base+4*headerWords,part.length,area.byteOffset,part.length/4)!==1)
        fail("invalid physical coordinate patch receipt");
    }
  }finally{area.fill(0);}
  if(record[headerWords]!==membership)fail("inconsistent physical coordinate membership");
  if(old)scope.drop(old);
  return record;
}

// Dynamic ownership for immutable acyclic values. An owner is either
// an explicit lease or an edge from a live parent. New nodes can depend
// only on already-live nodes; consequently zero-count retirement is
// complete without tracing cycles, weak references or a host GC.
let sharedOwnershipMemory;
export function createStorageOwnership({arena,equal=Object.is,onChange}={}){
  if(typeof equal!=="function"||onChange!==undefined&&typeof onChange!=="function"||arena&&
    (typeof arena.allocate!=="function"||typeof arena.release!=="function"))fail("invalid ownership domain");
  const nodes=new Map(),addresses=[],leases=new Map(),
    records=createStorageOwnershipRecords(sharedOwnershipMemory??=createStorageMemory());
  let closed=false,liveBytes=0,peakBytes=0,edges=0,created=0,retired=0,generation=0;
  function requireOpen(){if(closed)fail("ownership domain closed");}
  function nodeOf(lease){
    const node=leases.get(lease);
    if(!node)fail("unknown or released owner");
    return node;
  }
  function leaseFor(node,initial=false){
    if(!initial)records.retain(node.address);
    const lease=Object.freeze({
      get key(){return nodeOf(lease).key;},
      get value(){return nodeOf(lease).value;},
      get offset(){return nodeOf(lease).offset;},
      get bytes(){return nodeOf(lease).bytes;},
      retain(){requireOpen();return leaseFor(nodeOf(lease));},
      close(){
        const held=leases.get(lease);
        if(!held)return false;
        leases.delete(lease);return records.release(held.address,held.childCount,retire);
      }
    });
    leases.set(lease,node);return lease;
  }
  function retire(address){
    const node=addresses[address/4];
    if(!node)fail("unknown retired ownership record");
    addresses[address/4]=undefined;nodes.delete(node.key);
    if(!nodes.size)addresses.length=0;
    liveBytes-=node.bytes;edges-=node.childCount;retired++;generation++;
    const value=node.value;node.value=undefined;
    if(node.bytes)arena.release(node.offset,node.bytes);
    onChange?.(-1,node.key,value);
  }
  function validateNode(key,bytes,children){
    if(key===undefined||!natural(bytes)||bytes&&!arena||!Array.isArray(children))
      fail("invalid owned value");
  }
  function createNode(key,value,bytes,dependencies){
    for(const address of dependencies)records.admit(address);
    if(!Number.isSafeInteger(liveBytes+bytes))fail("owned extent overflow");
    records.reserve(dependencies.length+1);
    let offset,address;
    try{
      offset=bytes?arena.allocate(bytes):undefined;
      address=records.create(dependencies);
    }catch(error){
      if(offset!==undefined)arena.release(offset,bytes);
      records.releaseEmpty();throw error;
    }
    const node={key,value,bytes,offset,address,childCount:dependencies.length};
    nodes.set(key,node);addresses[address/4]=node;
    edges+=dependencies.length;liveBytes+=bytes;created++;generation++;
    peakBytes=Math.max(peakBytes,liveBytes);
    return node;
  }
  function acquire(key,{value,bytes=0,children=[]}={}){
    requireOpen();validateNode(key,bytes,children);
    const dependencies=[...new Set(children.map(lease=>nodeOf(lease).address))];
    const prior=nodes.get(key);
    if(prior){
      if(prior.bytes!==bytes||!equal(prior.value,value)||prior.childCount!==dependencies.length||
        !records.matches(prior.address,dependencies))fail("immutable owner identity differs");
      return leaseFor(prior);
    }
    const node=createNode(key,value,bytes,dependencies);
    try{onChange?.(1,key,value);return leaseFor(node,true);}
    catch(error){records.release(node.address,node.childCount,retire);throw error;}
  }
  // Adopt a trusted immutable identity graph by its actual edges. The
  // descriptor is consulted only for missing nodes. Temporary machine
  // owners make the operation atomic on failure, without manufacturing
  // one public host lease for every edge or recursing on the host stack.
  function acquireGraph(key,describe){
    requireOpen();
    if(key===undefined||typeof describe!=="function")fail("invalid ownership graph");
    const prior=nodes.get(key);if(prior)return leaseFor(prior);
    const pending=[{key}],active=new Set(),fresh=[];
    let root,lease;
    try{
      while(pending.length){
        const frame=pending.at(-1);
        if(!frame.children){
          if(nodes.has(frame.key)){pending.pop();continue;}
          if(active.has(frame.key))fail("cyclic immutable ownership graph");
          active.add(frame.key);
          const {value,bytes=0,children=[]}=describe(frame.key);
          validateNode(frame.key,bytes,children);
          frame.value=value;frame.bytes=bytes;frame.children=[...new Set(children)];frame.next=0;
        }
        if(frame.next<frame.children.length){
          const child=frame.children[frame.next++];
          if(!nodes.has(child))pending.push({key:child});
          continue;
        }
        const dependencies=frame.children.map(child=>nodes.get(child).address);
        const node=createNode(frame.key,frame.value,frame.bytes,dependencies);
        fresh.push(node);onChange?.(1,node.key,node.value);
        active.delete(frame.key);pending.pop();
      }
      root=nodes.get(key);lease=leaseFor(root,true);
      return lease;
    }finally{
      // A child still has its temporary owner until all parent edges
      // exist. Drop in reverse creation order; no unrelated live node
      // can disappear during a partially admitted graph rollback.
      for(let i=fresh.length-1;i>=0;i--){
        const node=fresh[i];if(lease&&node===root)continue;
        records.release(node.address,node.childCount,retire);
      }
    }
  }
  return Object.freeze({
    acquire,acquireGraph,
    retain(key){requireOpen();const node=nodes.get(key);return node?leaseFor(node):undefined;},
    values(){requireOpen();return Array.from(nodes.values(),node=>node.value);},
    generation:()=>generation,
    metrics:()=>({liveNodes:nodes.size,leases:leases.size,edges,liveBytes,peakBytes,created,retired,
      ...(arena?{arenaBytes:arena.byteLength}:{})}),
    storageMetrics:()=>records.metrics(),
    close(){
      if(closed)return;
      // The packed graph executes the complete cascading release.
      // Host callbacks only discard payload identities and extents.
      for(const lease of leases.keys())lease.close();
      closed=true;records.releaseEmpty();
      if(nodes.size||addresses.length||edges||liveBytes)fail("ownership graph did not retire");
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

// --- Merged from src/native-storage-lifetime.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Host bindings for the GS-owned intrusive graph. The host names values
// and owns payloads; the machine region is authoritative for counts,
// outgoing edges, the retirement worklist and recycled edge records.

const _r11g1_fail=reason=>{throw new Error("GS storage: "+reason);};
const recordWords=4,headerWords=8,maxWords=1073741808;
let module;
export function createStorageOwnershipRecords(memory){
  let words,retainWord,dropWord,drainWord,base,high=headerWords,live=0;
  let calls=0,drains=0,retiredRecords=0,peakWords=0;
  function reserve(records){
    if(!Number.isSafeInteger(records)||records<0)_r11g1_fail("invalid ownership record demand");
    const required=high+recordWords*Math.max(0,records-(words?.[5]??0));
    if(required>maxWords)_r11g1_fail("ownership region capacity exceeded");
    if(words&&required<=words.length)return;
    const size=Math.min(maxWords,Math.max(64,required,(words?.length??0)*2));
    const next=memory.allocate(Uint32Array,size);
    let binding;
    try{
      if(words)next.set(words.subarray(0,high));
      module??=storageSharedKernelModule(kernelHex);
      binding=memory.bind(next,module);
    }catch(error){memory.release(next);throw error;}
    if(words)memory.release(words);
    words=next;base=binding.base;
    retainWord=binding.run["owner_retain$word"];dropWord=binding.run["owner_drop$word"];drainWord=binding.run["owner_drain$word"];
    peakWords=Math.max(peakWords,size);
  }
  function claim(){
    let p=words[4];
    if(p){words[4]=words[p];words[5]--;}
    else{p=high;high+=recordWords;}
    words.fill(0,p,p+recordWords);
    return p;
  }
  function recycle(p){
    words[p]=words[4];words[4]=p;words[5]++;
  }
  function count(p){return words[p];}
  function admit(p){
    const n=count(p);
    if(!n||n===4294967295)_r11g1_fail("owner count exhausted");
  }
  function retain(p){
    admit(p);calls++;
    if(!retainWord(words.length,base,p)||words[3])_r11g1_fail("invalid ownership machine state");
  }
  function create(children){
    reserve(children.length+1);
    const p=claim();
    words[p]=1;
    let head=0;
    for(const child of children){
      const edge=claim();
      words[edge]=child;words[edge+1]=head;head=edge;
      retain(child);
    }
    words[p+1]=head;live++;
    return p;
  }
  function matches(p,children){
    const ids=new Set(children);
    for(let edge=words[p+1];edge;edge=words[edge+1]){
      if(!ids.delete(words[edge]))return false;
    }
    return ids.size===0;
  }
  function release(p,childCount,retire){
    // The first machine invocation performs the decrement and an
    // initial local quantum. A non-retiring owner skips the work loop.
    let budget=Math.min(65536,Math.max(1,childCount));
    calls++;
    if(!dropWord(words.length,base,p,budget)||words[3])_r11g1_fail("invalid ownership machine state");
    if(words[p])return false;
    drains++;
    while(words[0]||words[2]){
      budget=Math.min(65536,budget*2);
      calls++;drains++;
      if(!drainWord(words.length,base,budget)||words[3])_r11g1_fail("invalid ownership machine state");
    }
    let error;
    while(words[1]){
      const id=words[1];words[1]=words[id+2];
      try{retire(id);}catch(cause){error??=cause;}
      recycle(id);live--;retiredRecords++;
    }
    releaseEmpty();
    if(error)throw error;
    return true;
  }
  function releaseEmpty(){
    if(!live&&words){
      memory.release(words);words=retainWord=dropWord=drainWord=undefined;base=0;high=headerWords;
    }
  }
  return Object.freeze({reserve,create,admit,retain,matches,release,releaseEmpty,
    metrics:()=>({liveRecords:live,regionBytes:words?.byteLength??0,
      usedWords:high,freeRecords:words?.[5]??0,peakRegionBytes:peakWords*4,
      machineCalls:calls,cascadeCalls:drains,retiredRecords})});
}
