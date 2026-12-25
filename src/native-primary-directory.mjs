// Adaptive primary integer directory. Only canonical integer coordinates
// and physical addresses are retained; the primary row owns the key.
// The stable insertion-order chain links physical slots, not key copies.
// Every new block and link patch is prepared before durable publication.
import {projectStorageCoordinates,storageSharedSlotKernelModule,storageSharedKernelModule} from "./native-storage-lifetime.mjs";
import {kernelHex} from "../scripts/legacy-archive/generated/native-primary-directory.mjs";
import {kernelHex as residentHex} from "../scripts/legacy-archive/generated/native-primary-directory-resident.mjs";
let residentModule;
import {kernelHex as sortHex} from "../scripts/legacy-archive/generated/native-primary-sort.mjs";
import {kernelHex as orderHex} from "../scripts/legacy-archive/generated/native-primary-order.mjs";
let machine;
function layout(){
  if(!machine){
    const memory=new WebAssembly.Memory({initial:1}),
      run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
    const width=Number(run.primary_key_page_width());
    machine={memory,run,width,promote:Number(run.primary_key_page_promote()),demote:Number(run.primary_key_page_demote()),
      scratch:new Uint32Array(memory.buffer,0,3*width)};
  }
  return machine;
}
const U32=0xffffffff;
const fail=message=>{throw Error("GS primary directory: "+message);};
function keyCoordinate(key){
  // The engine supplies its already validated canonical single-int key
  // or a typed integer lane from an ordered secondary access.
  if(typeof key==="string"){
    if(!key.startsWith('["')||!key.endsWith('"]'))fail("invalid canonical integer key");
    const decimal=key.slice(2,-2),v=Number(decimal);
    if(Number.isSafeInteger(v)&&String(v)===decimal)return v;
    const wide=BigInt(decimal);
    if(String(wide)!==decimal)fail("noncanonical integer key");
    return wide;
  }
  if(typeof key==="bigint"){
    const v=Number(key);return Number.isSafeInteger(v)?v:key;
  }
  if(Number.isSafeInteger(key))return key;
  fail("invalid integer key coordinate");
}
// One insertion-order representation shared by all primary directories.
// A page keeps maximal contiguous runs until explicit link lanes are
// actually cheaper. A run is (physical start, length, prev, next).
let orderMachine;
function primaryOrderMachine(){
  if(!orderMachine){
    const {memory}=layout();
    const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(orderHex,"hex")),{env:{memory}}).exports;
    orderMachine={run,words:new Uint32Array(memory.buffer,0,769)};
  }
  return orderMachine;
}
export function createNativeSlotOrder(width){
  if(!Number.isSafeInteger(width)||width<1)fail("invalid order page width");
  const links=new Map(),emptyRoot=Object.freeze([0,0,0]);let root=emptyRoot;
  const maxRuns=16,repackRuns=8;
  const stats={orderAppendRanges:0,orderExpandedPages:0,orderNativeExpansions:0,
    orderShapeChecks:0,orderNativeShapes:0,orderRecompressedPages:0,orderShapeElisions:0};
  const blockOf=coordinate=>Math.floor((coordinate-1)/width),baseOf=block=>block*width+1;
  function locate(runs,offset){
    if(runs.length===4)return offset<runs[0]?~0:offset<runs[0]+runs[1]?0:~4;
    let lo=0,hi=runs.length/4;
    while(lo<hi){const mid=(lo+hi)>>>1;if(runs[4*mid]<=offset)lo=mid+1;else hi=mid;}
    const at=4*(lo-1);
    return lo&&offset<runs[at]+runs[at+1]?at:~(lo*4);
  }
  function rangeAt(coordinate){
    const address=coordinate-1,block=blockOf(coordinate),offset=address%width,page=links.get(block);
    if(page.runs){
      const at=locate(page.runs,offset);
      return [address,page.runs[at]+page.runs[at+1]-offset,page.runs[at+3]];
    }
    let end=offset,after=page.next[end],base=baseOf(block);
    while(end+1<width&&after===base+end+1)after=page.next[++end];
    return [address,end-offset+1,after];
  }
  function* ranges(){
    // A suspended reader retains coordinates, never the retired
    // physical extent of the last visited order page.
    for(let coordinate=root[0];coordinate;){
      const range=rangeAt(coordinate);
      coordinate=range.pop();yield range;
    }
  }
  function* values(){
    for(const [address,n] of ranges())for(let i=0;i<n;i++)yield address+i;
  }
  function prepare(changes,scope){
    const linkPatches=new Map();let [first,last,nextSize]=root;
    const work=Object.fromEntries(Object.keys(stats).map(key=>[key,0]));
    function touchPage(block){
      let page=linkPatches.get(block);
      if(!page){
        const old=links.get(block);
        page=old?old.runs?{runs:Array.from(old.runs),live:old.live}:
          {prev:old.prev.slice(),next:old.next.slice(),live:old.live,adjacent:old.adjacent}:{runs:[],live:0};
        linkPatches.set(block,page);
      }
      return page;
    }
    function touchLink(coordinate){
      const block=blockOf(coordinate),offset=(coordinate-1)%width;
      return [touchPage(block),offset,block];
    }
    function occupied(page,offset,coordinate){
      return page.runs?locate(page.runs,offset)>=0:first===coordinate||page.prev[offset]!==0||page.next[offset]!==0;
    }
    function linkAt(page,side,offset,base){
      if(!page.runs)return page[side][offset];
      const r=page.runs,at=locate(r,offset);
      if(at<0)return 0;
      return side==="prev"?offset===r[at]?r[at+2]:base+offset-1:
        offset===r[at]+r[at+1]-1?r[at+3]:base+offset+1;
    }
    function setLink(page,side,offset,value,block){
      if(side==="next"&&offset+1<width){
        const neighbor=baseOf(block)+offset+1;
        page.adjacent+=Number(value===neighbor)-Number(page.next[offset]===neighbor);
      }
      if(value>U32&&page[side] instanceof Uint32Array)page[side]=Float64Array.from(page[side]);
      page[side][offset]=value;
    }
    function writeLink(coordinate,side,value){
      const [page,offset,block]=touchLink(coordinate);
      if(page.runs){
        const r=page.runs,at=locate(r,offset);
        if(at<0)fail("missing order slot");
        if(side==="prev"&&offset===r[at]){r[at+2]=value;return;}
        if(side==="next"&&offset===r[at]+r[at+1]-1){r[at+3]=value;return;}
        if(linkAt(page,side,offset,baseOf(block))!==value)fail("inconsistent interior order link");
      }else setLink(page,side,offset,value,block);
    }
    function removeSlot(coordinate){
      const [page,offset,block]=touchLink(coordinate);
      if(!occupied(page,offset,coordinate))fail("missing order slot");
      const prev=linkAt(page,"prev",offset,baseOf(block)),next=linkAt(page,"next",offset,baseOf(block));
      if(page.runs){
        const r=page.runs,at=locate(r,offset),start=r[at],end=start+r[at+1],before=r[at+2],after=r[at+3];
        const left=offset-start,right=end-offset-1;
        if(left&&right)r.splice(at,4,start,left,before,coordinate,offset+1,right,coordinate,after);
        else if(left){r[at+1]=left;r[at+3]=coordinate;}
        else if(right){r[at]=offset+1;r[at+1]=right;r[at+2]=coordinate;}
        else r.splice(at,4);
      }else{page.prev[offset]=0;setLink(page,"next",offset,0,block);}
      page.live--;
      return [prev,next];
    }
    function insertRange(page,block,start,count,before,after){
      const base=baseOf(block);
      if(!page.live&&!page.runs){delete page.prev;delete page.next;delete page.adjacent;page.runs=[];}
      if(page.runs){
        const r=page.runs,found=locate(r,start),at=~found;
        if(found>=0||at<r.length&&r[at]<start+count)fail("occupied physical coordinate");
        r.splice(at,0,start,count,before,after);
      }else{
        for(let i=0;i<count;i++)if(occupied(page,start+i,base+start+i))fail("occupied physical coordinate");
        for(let i=0;i<count;i++){
          setLink(page,"prev",start+i,i?base+start+i-1:before,block);
          setLink(page,"next",start+i,i===count-1?after:base+start+i+1,block);
        }
      }
      page.live+=count;
    }
    function unlink(coordinate){
      const [prev,next]=removeSlot(coordinate);
      if(prev)writeLink(prev,"next",next);else first=next;
      if(next)writeLink(next,"prev",prev);else last=prev;
      nextSize--;
    }
    function appendRange(begin,end){
      const block=blockOf(begin),page=touchPage(block),base=baseOf(block),start=begin-base,count=end-begin+1;
      work.orderAppendRanges++;
      // The overwhelmingly common append extends a run or introduces
      // one fresh page, without allocating or expanding link arrays.
      if(page.runs&&last&&last===begin-1&&blockOf(last)===block){
        const r=page.runs,at=locate(r,start-1);
        if(at>=0&&r[at]+r[at+1]===start&&r[at+3]===0&&(at+4===r.length||r[at+4]>=start+count)){
          r[at+1]+=count;page.live+=count;last=end;nextSize+=count;return;
        }
      }
      insertRange(page,block,start,count,last,0);
      if(last)writeLink(last,"next",begin);else first=begin;
      last=end;nextSize+=count;
    }
    function relocate(old,next){
      const [page,offset,block]=touchLink(next);
      if(occupied(page,offset,next))fail("occupied physical coordinate");
      const [prev,after]=removeSlot(old);
      insertRange(page,block,offset,1,prev,after);
      if(prev)writeLink(prev,"next",next);else first=next;
      if(after)writeLink(after,"prev",next);else last=next;
    }
    let begin=0,end=0;
    function flush(){if(begin){appendRange(begin,end);begin=end=0;}}
    for(const [old,next] of changes){
      if(old===next)continue;
      if(old&&(!Number.isSafeInteger(old-1)||old<1)||next&&(!Number.isSafeInteger(next-1)||next<1))
        fail("invalid physical order coordinate");
      if(!old&&next){
        if(begin&&next===end+1&&blockOf(next)===blockOf(begin))end=next;
        else{flush();begin=end=next;}
      }else{
        flush();
        if(old&&next)relocate(old,next);else if(old)unlink(old);
      }
    }
    flush();
    function normalize(page,block){
      const r=page.runs,base=baseOf(block);let out=0;
      for(let at=0;at<r.length;at+=4){
        const start=r[at],n=r[at+1],prev=r[at+2],next=r[at+3];
        if(out&&r[out-4]+r[out-3]===start&&r[out-1]===base+start&&prev===base+start-1){
          r[out-3]+=n;r[out-1]=next;
        }else{r[out++]=start;r[out++]=n;r[out++]=prev;r[out++]=next;}
      }
      r.length=out;
    }
    function materialize(page,block){
      const r=page.runs,base=baseOf(block),n=r.length/4;
      const narrow=base+width-1<=U32&&r.every((v,i)=>i%4<2||v<=U32);
      const Data=narrow?Uint32Array:Float64Array,prev=new Data(width),next=new Data(width);
      if(narrow&&width===128){
        const {run,words}=primaryOrderMachine();
        try{
          words[256]=n;words.set(r,257);
          if(run.primary_order_unpack(769,0,BigInt(base),BigInt(n))!==1)fail("invalid native order expansion receipt");
          prev.set(words.subarray(0,128));next.set(words.subarray(128,256));work.orderNativeExpansions++;
        }finally{words.fill(0);}
      }else for(let at=0;at<r.length;at+=4){
        const start=r[at],end=start+r[at+1];
        for(let i=start;i<end;i++){
          prev[i]=i===start?r[at+2]:base+i-1;
          next[i]=i===end-1?r[at+3]:base+i+1;
        }
      }
      page.prev=prev;page.next=next;page.adjacent=page.live-n;delete page.runs;work.orderExpandedPages++;
    }
    function compress(page,block){
      // A page contains disjoint ascending paths, never a cycle.
      // Their count is exactly live vertices minus internal edges.
      // Maintain the edge count with each link write, eliminating an
      // entire scan when the page cannot possibly compress yet.
      const predicted=page.live-page.adjacent;
      if(!Number.isInteger(predicted)||predicted<1||predicted>page.live)fail("inconsistent order run count");
      if(predicted>repackRuns){work.orderShapeElisions++;return;}
      const base=baseOf(block);
      let r;work.orderShapeChecks++;
      if(width===128&&base+127<=U32&&page.prev instanceof Uint32Array&&page.next instanceof Uint32Array){
        const {run,words}=primaryOrderMachine();
        try{
          words.set(page.prev);words.set(page.next,128);
          if(run.primary_order_pack(769,0,BigInt(base),BigInt(first<=U32?first:0))!==1)fail("invalid native order packing receipt");
          const n=words[256];work.orderNativeShapes++;
          if(n!==predicted)fail("inconsistent native order run count");
          r=Array.from(words.subarray(257,257+4*n));
        }finally{words.fill(0);}
      }else{
        r=[];let lastSlot=-2;
        for(let i=0;i<width;i++){
          const prev=page.prev[i],next=page.next[i];
          if(!prev&&!next&&base+i!==first)continue;
          if(lastSlot===i-1&&prev===base+i-1&&r.at(-1)===base+i){r[r.length-3]++;r[r.length-1]=next;}
          else r.push(i,1,prev,next);
          lastSlot=i;
        }
      }
      let live=0;for(let i=1;i<r.length;i+=4)live+=r[i];
      if(live!==page.live||r.length/4!==predicted)fail("inconsistent packed order occupancy");
      page.runs=r;delete page.prev;delete page.next;delete page.adjacent;work.orderRecompressedPages++;
    }
    for(const [block,page] of linkPatches)if(page.live){
      if(page.runs){normalize(page,block);if(page.runs.length>maxRuns*4)materialize(page,block);}
      else compress(page,block);
    }
    let nextRoot=root;
    if(scope){
      // Only final coordinates become resident. Temporary expansion
      // and normalization use one private working representation.
      for(const [block,page] of linkPatches){
        const old=links.get(block);
        if(old)dropPage(old,scope);
        if(!page.live)continue;
        if(page.runs){
          const Type=page.runs.some(v=>v>U32)?Float64Array:Uint32Array;
          page.runs=scope.allocate(Type,page.runs.length,page.runs);
        }else{
          page.prev=scope.allocate(page.prev.constructor,width,page.prev);
          page.next=scope.allocate(page.next.constructor,width,page.next);
        }
      }
      if(first!==root[0]||last!==root[1]||nextSize!==root[2]){
        nextRoot=nextSize?scope.allocate(Float64Array,3,[first,last,nextSize]):emptyRoot;
        if(root!==emptyRoot)scope.drop(root);
      }
    }else if(first!==root[0]||last!==root[1]||nextSize!==root[2])nextRoot=[first,last,nextSize];
    return {pages:linkPatches.size,publish(){
      for(const [block,page] of linkPatches){if(page.live)links.set(block,page);else links.delete(block);}
      root=nextRoot;
      for(const key of Object.keys(work))stats[key]+=work[key];
    }};
  }
  function dropPage(page,scope){
    if(page.runs)scope.drop(page.runs);
    else{scope.drop(page.prev);scope.drop(page.next);}
  }
  function retire(scope){
    for(const page of links.values())dropPage(page,scope);
    if(root!==emptyRoot)scope.drop(root);
    return ()=>{links.clear();root=emptyRoot;};
  }
  function storage(){
    let orderRunPages=0,orderRunSlots=0,orderRuns=0,orderExplicitPages=0,orderBufferBytes=0,orderRunBufferBytes=0;
    for(const page of links.values()){
      if(page.runs){orderRunPages++;orderRunSlots+=page.live;orderRuns+=page.runs.length/4;orderRunBufferBytes+=page.runs.byteLength??0;}
      else{orderExplicitPages++;orderBufferBytes+=page.prev.byteLength+page.next.byteLength;}
    }
    return {orderRunPages,orderRunSlots,orderRuns,orderExplicitPages,orderBufferBytes,orderRunBufferBytes,orderRootBytes:root.byteLength??0,...stats};
  }
  return Object.freeze({get size(){return root[2];},get pages(){return links.size;},values,ranges,prepare,storage,retire,
    bytes(){const s=storage();return s.orderBufferBytes+s.orderRunBufferBytes+s.orderRootBytes;}});
}

export function createNativeIntegerDirectory(keyAt){
  const {width,promote,demote,run,scratch}=layout(),segments=new Map(),wide=new Map(),order=createNativeSlotOrder(width);
  const values=order.values;
  const stats={densePromotions:0,denseDemotions:0,patchedBlocks:0,patchedOrderBlocks:0,machineBlockPatches:0};
  function location(key){
    const segment=Math.floor(key/width);
    return [segment,key-segment*width];
  }
  function single(offset,value){
    const encoded=value*width+offset;
    return Number.isSafeInteger(encoded)?encoded:{offset,value};
  }
  function singletonParts(segment){
    return typeof segment==="number"?[segment%width,Math.floor(segment/width)]:[segment.offset,segment.value];
  }
  function count(segment){
    if(!segment)return 0;
    if(segment.data)return segment.count;
    if(segment.sparse)return segment.sparse.length/2;
    if(segment instanceof Map)return segment.size;
    return 1;
  }
  function coordinate(segment,offset){
    if(!segment)return 0;
    if(segment.data)return segment.data[offset];
    if(segment.sparse){
      const values=segment.sparse;let lo=0,hi=values.length/2;
      while(lo<hi){const mid=(lo+hi)>>>1;if(values[2*mid]<offset)lo=mid+1;else hi=mid;}
      return values[2*lo]===offset?values[2*lo+1]:0;
    }
    if(segment instanceof Map)return segment.get(offset)??0;
    const [at,value]=singletonParts(segment);return at===offset?value:0;
  }
  function* members(segment){
    if(!segment)return;
    if(segment.data){
      for(let i=0;i<width;i++)if(segment.data[i])yield [i,segment.data[i]];
    }else if(segment.sparse){
      for(let i=0;i<segment.sparse.length;i+=2)yield [segment.sparse[i],segment.sparse[i+1]];
    }else if(segment instanceof Map)yield* segment;
    else yield singletonParts(segment);
  }
  function getCoordinate(key){
    if(typeof key==="bigint")return wide.get(key)??0;
    const [block,offset]=location(key);
    return coordinate(segments.get(block),offset);
  }
  function get(key){const coordinate=getCoordinate(keyCoordinate(key));return coordinate?coordinate-1:undefined;}
  function* entries(){for(const address of values())yield [keyAt(address),address];}
  function* keys(){for(const address of values())yield keyAt(address);}
  function prepare(changes,scope){
    const patches=new Map(),widePatches=new Map(),blocks=new Map(),orderChanges=[];
    const work={densePromotions:0,denseDemotions:0,patchedBlocks:0,patchedOrderBlocks:0,machineBlockPatches:0};
    for(const [raw,address] of changes){
      const key=keyCoordinate(raw),old=getCoordinate(key),next=address===undefined?0:address+1;
      if(next&&(!Number.isSafeInteger(address)||address<0))fail("invalid physical address");
      if(old===next)continue;
      orderChanges.push([old,next]);
      if(typeof key==="bigint")widePatches.set(key,next);
      else{
        const [block,offset]=location(key);
        let patch=patches.get(block);
        if(!patch){patch=new Map();patches.set(block,patch);}
        patch.set(offset,next);
      }
    }
    for(const [block,patch] of patches){
      const old=segments.get(block);let n=count(old);
      for(const [offset,value] of patch)n+=Number(!!value)-Number(!!coordinate(old,offset));
      let result;
      const dense=old?.data?n>=demote:n>=promote;
      if(n&&dense){
        const needsWide=old?.data instanceof Float64Array||[...members(old),...patch].some(([,value])=>value>U32);
        const Data=needsWide?Float64Array:Uint32Array,data=scope?scope.allocate(Data,width):new Data(width);
        if(old?.data)data.set(old.data);else for(const [offset,value] of members(old))data[offset]=value;
        if(!needsWide&&patch.size>=8){
          if(scope){
            const binding=scope.bind(data,residentModule??=storageSharedKernelModule(residentHex),2*width);
            const workArea=binding.workspace??binding.patch,apply=binding.run["primary_key_page_resident$word"];
            let i=0;
            function flush(){
              if(!i)return;
              if(apply(width,binding.base,2*i,workArea.byteOffset,i)!==1)fail("invalid resident primary patch receipt");
              i=0;
            }
            try{
              for(const [offset,value] of patch){
                workArea[2*i]=offset;workArea[2*i+1]=value;
                if(++i===workArea.length/2)flush();
              }
              flush();work.machineBlockPatches++;
            }finally{workArea.fill(0);}
          }else{
            // Compatibility path for standalone, detached directories.
            try{
              scratch.set(data);let i=0;
              for(const [offset,value] of patch){scratch[width+i]=offset;scratch[2*width+i]=value;i++;}
              if(run.primary_key_page_apply(scratch.length,0,BigInt(i))!==1)fail("invalid native patch receipt");
              data.set(scratch.subarray(0,width));work.machineBlockPatches++;
            }finally{scratch.fill(0);}
          }
        }else for(const [offset,value] of patch)data[offset]=value;
        result={data,count:n};
        if(!old?.data)work.densePromotions++;
      }else if(n){
        const sparse=new Map(members(old));
        for(const [offset,value] of patch){if(value)sparse.set(offset,value);else sparse.delete(offset);}
        if(n===1){const [offset,value]=sparse.entries().next().value;result=single(offset,value);}
        else if(scope){
          const entries=[...sparse].sort((a,b)=>a[0]-b[0]),Type=entries.some(([,v])=>v>U32)?Float64Array:Uint32Array,
            data=scope.allocate(Type,2*entries.length);
          for(let i=0;i<entries.length;i++){data[2*i]=entries[i][0];data[2*i+1]=entries[i][1];}
          result={sparse:data};
        }else result=sparse;
        if(old?.data)work.denseDemotions++;
      }else if(old?.data)work.denseDemotions++;
      if(scope&&(old?.data||old?.sparse))scope.drop(old.data??old.sparse);
      blocks.set(block,result);
    }
    const prepared=order.prepare(orderChanges,scope);
    work.patchedBlocks=blocks.size;work.patchedOrderBlocks=prepared.pages;
    // No allocation of arrays, computation, or key decoding beyond
    // this boundary. Row page publication installs matching slots.
    return ()=>{
      for(const [block,page] of blocks){if(page===undefined)segments.delete(block);else segments.set(block,page);}
      for(const [key,coordinate] of widePatches){if(coordinate)wide.set(key,coordinate);else wide.delete(key);}
      prepared.publish();
      for(const key of Object.keys(work))stats[key]+=work[key];
    };
  }
  function storage(){
    const result={directoryKind:"integer-pages",directoryBytes:0,directoryDensePages:0,directoryDenseKeys:0,
      directorySparseKeys:wide.size,directoryWideKeys:wide.size,directoryOrderPages:order.pages,...stats};
    for(const page of segments.values()){
      if(page?.data){result.directoryDensePages++;result.directoryDenseKeys+=page.count;result.directoryBytes+=page.data.byteLength;}
      else{result.directorySparseKeys+=count(page);result.directoryBytes+=page?.sparse?.byteLength??0;}
    }
    const orderStats=order.storage();
    result.directoryBytes+=orderStats.orderBufferBytes+orderStats.orderRunBufferBytes+orderStats.orderRootBytes;
    return {...result,...orderStats};
  }
  function retire(scope){
    for(const page of segments.values())if(page?.data||page?.sparse)scope.drop(page.data??page.sparse);
    const clearOrder=order.retire(scope);
    return ()=>{segments.clear();wide.clear();clearOrder();};
  }
  return Object.freeze({get size(){return order.size;},get,has:key=>get(key)!==undefined,prepare,storage,retire,values,ranges:order.ranges,keys,entries,[Symbol.iterator]:entries});
}


// Physical fingerprint of the canonical tuple encoding. Bounded scratch
// handles arbitrarily long UTF-16 strings, including unpaired code units.
// This is an indexing hint, not a cryptographic identifier or equality.
export function nativePrimaryKeyFingerprint(key,seed){
  if(typeof key!=="string")fail("expected canonical tuple key");
  const {run,scratch}=layout();
  let state=seed>>>0,base=0;
  try{
    while(key.length-base>scratch.length){
      for(let i=0;i<scratch.length;i++)scratch[i]=key.charCodeAt(base+i);
      state=run["primary_key_hash$word"](scratch.length,0,scratch.length,state)>>>0;
      base+=scratch.length;
    }
    const count=key.length-base;
    for(let i=0;i<count;i++)scratch[i]=key.charCodeAt(base+i);
    return run["primary_key_fingerprint$word"](scratch.length,0,count,state)>>>0;
  }finally{scratch.fill(0,0,Math.min(key.length,scratch.length));}
}

// The exact tuple directory uses immutable radix branches. A leaf
// retains only fingerprints and physical coordinates. Growth splits
// that leaf; shrinkage merges adjacent leaves. No global redistribution
// or resident copy of the canonical key strings is necessary.
let sortMachine;
function primarySortMachine(){
  if(!sortMachine){
    const {memory}=layout();
    const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(sortHex,"hex")),{env:{memory}}).exports.primary_sort;
    sortMachine={run,words:new Uint32Array(memory.buffer,0,529)};
  }
  return sortMachine;
}
export function createNativeTupleDirectory(keyAt,{seed=(Math.random()*4294967296)>>>0,fingerprint,memory}={}){
  const {width}=layout(),order=createNativeSlotOrder(width),values=order.values;
  const hash=fingerprint??(key=>nativePrimaryKeyFingerprint(key,seed));
  const leafLimit=96,mergeLimit=48;
  let root;
  const stats={tupleRepartitions:0,tuplePatchedPartitions:0,tupleRepartitionRows:0,tupleMachineSorts:0,
    tupleMachineSortRows:0,tupleSortedInputRows:0,tupleMergeRows:0,tupleBranchCopies:0};
  function fingerprintOf(key){
    const h=hash(key);
    if(!Number.isInteger(h)||h<0||h>U32)fail("invalid primary fingerprint");
    return h;
  }
  const digit=(h,depth,bits)=>(h>>>(32-depth-bits))&((1<<bits)-1);
  function branchWidth(count,depth,min,max){
    // Use enough prefix bits to keep the child occupancy near 64.
    // If the requested prefix is identical, include its first varying
    // bit when possible, rather than creating redundant unary levels.
    const common=Math.clz32((min^max)>>>0)-depth;
    return Math.min(4,32-depth,Math.max(1,Math.ceil(Math.log2(count/64)),common+1));
  }
  const resident=node=>node instanceof Uint32Array;
  const isLeaf=node=>!!node&&(resident(node)?node[0]<=2:!!node.hashes);
  const countOf=node=>resident(node)?node[1]+4294967296*node[2]:node.count;
  const bitsOf=node=>resident(node)?node[0]-4:node.bits;
  const extentOf=node=>resident(node)?node:node.extent;
  function leafData(node){
    if(!resident(node))return node;
    const count=node[1],wide=node[0]===2,start=4+count*(wide?2:1);
    return {count,addresses:wide?new Float64Array(node.buffer,node.byteOffset+16,count):node.subarray(4,start),
      hashes:node.subarray(start,start+count)};
  }
  function describeNode(extent,tag,count,scope){
    const {run,base}=scope.bind(extent,storageSharedSlotKernelModule());
    if(run["row_radix_header$word"](extent.length,base,tag,count>>>0,Math.floor(count/4294967296))!==1||
      extent[0]!==tag||countOf(extent)!==count||extent[3]!==extent.length)fail("invalid resident radix descriptor");
    // The binding retains only the owning typed extent, not a second
    // node object with copies of kind, population, lanes or child links.
    return extent;
  }
  function childAt(node,d){
    if(!resident(node))return node.children[d];
    const at=6+2*d;
    return at<node.length&&node[at]?memory.resolveNode(node[at],node[at+1]):undefined;
  }
  function* childrenOf(node){
    if(!resident(node)){yield* node.children;return;}
    for(let d=0;d<(1<<bitsOf(node));d++)yield childAt(node,d);
  }
  function branch(count,bits,children,work){
    const scope=work.scope;
    if(!scope)return {count,bits,children};
    const patch=[];
    for(let d=0;d<children.length;d++)if(children[d]){
      const [segment,offset]=scope.coordinate(extentOf(children[d]));
      patch.push(d,segment,offset,0);
    }
    return describeNode(projectStorageCoordinates(scope,undefined,patch,4),4+bits,count,scope);
  }
  function find(key,h){
    let leaf=root,depth=0,ordinal;
    if(resident(leaf)){
      // One machine call per actual segment, including the terminal
      // fingerprint search. Scratch is cleared before a host key read.
      for(;;){
        const {run,segment,words,offset,patch}=memory.bindSegment(leaf,storageSharedSlotKernelModule());
        let status,nextSegment,nextOffset,nextDepth;
        try{
          if(run["row_radix_traverse$word"](words,0,segment,offset,h,depth)!==1)
            fail("invalid radix traversal receipt");
          [status,nextSegment,nextOffset,nextDepth,ordinal]=patch;
        }finally{patch.fill(0);}
        if(status===2)return 0;
        if(status!==1&&status!==3)fail("invalid resident radix traversal");
        if(segment!==nextSegment||offset!==nextOffset)leaf=memory.resolveNode(nextSegment,nextOffset);
        if(status===1)break;
        depth=nextDepth;
      }
    }else{
      while(leaf&&!isLeaf(leaf)){
        const bits=bitsOf(leaf);leaf=childAt(leaf,digit(h,depth,bits));depth+=bits;
      }
    }
    if(!leaf)return 0;
    if(resident(leaf)){
      const count=leaf[1],wide=leaf[0]===2,start=4+count*(wide?2:1);
      let lo=ordinal,hi=count;
      if(lo>=hi||leaf[start+lo]!==h)fail("inconsistent radix leaf receipt");
      const wideAddresses=wide?new Float64Array(leaf.buffer,leaf.byteOffset+16,count):undefined;
      const at=i=>wide?wideAddresses[i]:leaf[4+i];
      // Fingerprints only eliminate non-candidates. Even the common
      // unique hit must agree with the full canonical key.
      const first=at(lo),actual=keyAt(first-1);
      if(actual===key)return first;
      if(actual>key)return 0;
      lo++;
      while(lo<hi){
        const mid=Math.floor((lo+hi)/2);
        if(leaf[start+mid]>h){hi=mid;continue;}
        const coordinate=at(mid),actual=keyAt(coordinate-1);
        if(actual===key)return coordinate;
        if(actual<key)lo=mid+1;else hi=mid;
      }
      return 0;
    }
    let lo=0,hi=leaf.hashes.length;
    while(lo<hi){
      const mid=Math.floor((lo+hi)/2),fingerprint=leaf.hashes[mid];
      if(fingerprint<h){lo=mid+1;continue;}
      if(fingerprint>h){hi=mid;continue;}
      const coordinate=leaf.addresses[mid],actual=keyAt(coordinate-1);
      if(actual===key)return coordinate;
      if(actual<key)lo=mid+1;else hi=mid;
    }
    return 0;
  }
  function get(key){const coordinate=find(key,fingerprintOf(key));return coordinate?coordinate-1:undefined;}
  function* entries(){for(const address of values())yield [keyAt(address),address];}
  function* keys(){for(const address of values())yield keyAt(address);}
  function keyOf(record){return record[2]??(record[2]=keyAt(record[1]-1));}
  function compare(a,b){
    if(a[0]!==b[0])return a[0]-b[0];
    const x=keyOf(a),y=keyOf(b);return x<y?-1:x>y?1:0;
  }
  // Sort only the unsorted inputs to a leaf. The native kernel moves
  // ordinal lanes, so arbitrary-width physical addresses stay exact.
  // Only actual equal-fingerprint runs need host key comparisons.
  function sortRange(records,start,end,work){
    const n=end-start;
    if(n<2)return;
    work.tupleSortedInputRows+=n;
    let min=U32,max=0;
    for(let i=start;i<end;i++){const h=records[i][0];min=Math.min(min,h);max=Math.max(max,h);}
    if(n>=8&&n<=128&&min!==max){
      const {run,words}=primarySortMachine(),passes=Math.ceil((32-Math.clz32((min^max)>>>0))/4);
      try{
        for(let i=0;i<n;i++){words[i]=records[start+i][0];words[128+i]=i;}
        if(run(529,0,BigInt(n),BigInt(passes))!==1)fail("invalid primary sort receipt");
        const bank=(passes%2)*256,sorted=Array(n);
        for(let i=0;i<n;i++)sorted[i]=records[start+words[bank+128+i]];
        for(let i=0;i<n;){
          let j=i+1;
          while(j<n&&sorted[j][0]===sorted[i][0])j++;
          if(j-i>1){
            const equal=sorted.slice(i,j).sort(compare);
            for(let k=0;k<equal.length;k++)sorted[i+k]=equal[k];
          }
          i=j;
        }
        for(let i=0;i<n;i++)records[start+i]=sorted[i];
        work.tupleMachineSorts++;work.tupleMachineSortRows+=n;
      }finally{words.fill(0);}
    }else{
      const sorted=records.slice(start,end).sort(compare);
      for(let i=0;i<n;i++)records[start+i]=sorted[i];
    }
  }
  function allocateLeaf(count,wide,work){
    const Type=wide?Float64Array:Uint32Array,scope=work.scope;
    if(!scope)return {count,hashes:new Uint32Array(count),addresses:new Type(count)};
    // A single self-describing extent owns both lanes. The four-word
    // header preserves eight-byte alignment for wide safe integers.
    const tag=wide?2:1;
    return describeNode(scope.allocate(Uint32Array,4+count*(tag+1)),tag,count,scope);
  }
  function retireLeaf(node,scope){
    if(scope&&node)scope.drop(extentOf(node));
  }
  function leafFrom(records,start,end,work){
    const count=end-start;if(!count)return;
    sortRange(records,start,end,work);
    let wide=false;
    for(let i=start;i<end;i++)if(records[i][1]>U32){wide=true;break;}
    const leaf=allocateLeaf(count,wide,work),{hashes,addresses}=leafData(leaf);
    for(let i=0;i<count;i++){hashes[i]=records[start+i][0];addresses[i]=records[start+i][1];}
    work.tuplePatchedPartitions++;
    return leaf;
  }
  // In-place radix partitioning of transient records. A single staging
  // vector is rearranged, without building a second vector per branch.
  function partitionRange(records,start,end,depth,bits){
    const fanout=1<<bits,counts=new Uint32Array(fanout),bounds=new Uint32Array(fanout+1);
    for(let i=start;i<end;i++)counts[digit(records[i][0],depth,bits)]++;
    bounds[0]=start;
    for(let d=0;d<fanout;d++)bounds[d+1]=bounds[d]+counts[d];
    const next=bounds.slice(0,fanout);
    for(let d=0;d<fanout;d++)while(next[d]<bounds[d+1]){
      const at=next[d],dest=digit(records[at][0],depth,bits);
      if(dest===d){next[d]++;continue;}
      const other=next[dest]++,record=records[at];
      records[at]=records[other];records[other]=record;
    }
    return bounds;
  }
  function buildRange(records,start,end,depth,work){
    const count=end-start;
    if(count<=leafLimit||depth===32)return leafFrom(records,start,end,work);
    let min=U32,max=0;
    for(let i=start;i<end;i++){const h=records[i][0];min=Math.min(min,h);max=Math.max(max,h);}
    // Full fingerprint collisions retain their exact sorted leaf.
    if(min===max)return leafFrom(records,start,end,work);
    const bits=branchWidth(count,depth,min,max),bounds=partitionRange(records,start,end,depth,bits),children=Array(1<<bits);
    work.tupleRepartitions++;work.tupleRepartitionRows+=count;
    for(let d=0;d<children.length;d++)if(bounds[d]<bounds[d+1])
      children[d]=buildRange(records,bounds[d],bounds[d+1],depth+bits,work);
    return branch(count,bits,children,work);
  }
  function splitSorted(leaf,depth,work){
    const {count,hashes,addresses}=leafData(leaf),min=hashes[0],max=hashes[count-1];
    if(count<=leafLimit||min===max||depth===32)return leaf;
    const bits=branchWidth(count,depth,min,max),children=Array(1<<bits);
    work.tupleRepartitions++;work.tupleRepartitionRows+=count;
    for(let start=0;start<count;){
      const d=digit(hashes[start],depth,bits);
      let end=start+1;
      while(end<count&&digit(hashes[end],depth,bits)===d)end++;
      const part=addresses.subarray(start,end),wide=part instanceof Float64Array&&part.some(coordinate=>coordinate>U32);
      const child=allocateLeaf(end-start,wide,work),data=leafData(child);
      data.hashes.set(hashes.subarray(start,end));data.addresses.set(part);
      children[d]=splitSorted(child,depth+bits,work);
      start=end;
    }
    retireLeaf(leaf,work.scope);
    return branch(count,bits,children,work);
  }
  function patchLeaf(node,edits,start,end,depth,work){
    if(!node)return buildRange(edits,start,end,depth,work);
    // Defer old committed extent retirement until publication.
    retireLeaf(node,work.scope);
    node=leafData(node);
    const removed=new Set(),added=[];
    let count=node.count,wide=false;
    for(let i=start;i<end;i++){
      const record=edits[i],old=record[3];
      if(old){removed.add(old);count--;}
      if(record[1]){added.push(record);count++;if(record[1]>U32)wide=true;}
    }
    if(!count){work.tuplePatchedPartitions++;return;}
    if(!wide&&node.addresses instanceof Float64Array)
      for(const coordinate of node.addresses)if(coordinate>U32&&!removed.has(coordinate)){wide=true;break;}
    // If a leaf must split, its resident old records are small unless
    // they were a true collision. The split is local to this one leaf.
    if(count>leafLimit&&depth<32&&added.length>128){
      let first,variation=false;
      function note(h){if(first===undefined)first=h;else if(first!==h)variation=true;}
      for(let i=0;i<node.count&&!variation;i++)if(!removed.has(node.addresses[i]))note(node.hashes[i]);
      for(const record of added)note(record[0]);
      if(variation){
        const records=[];
        for(let i=0;i<node.count;i++)if(!removed.has(node.addresses[i]))records.push([node.hashes[i],node.addresses[i]]);
        for(const record of added)records.push(record);
        return buildRange(records,0,records.length,depth,work);
      }
    }
    // The old leaf is already sorted. Sort only newly inserted values
    // and merge; deletions alone perform no sorting whatsoever.
    sortRange(added,0,added.length,work);
    const result=allocateLeaf(count,wide,work),data=leafData(result);
    let old=0,next=0,out=0,oldKey;
    while(out<count){
      while(old<node.count&&removed.has(node.addresses[old])){old++;oldKey=undefined;}
      const record=added[next];
      let useOld=old<node.count;
      if(useOld&&record){
        const h=node.hashes[old];
        if(h>record[0])useOld=false;
        else if(h===record[0]){
          oldKey??=keyAt(node.addresses[old]-1);
          useOld=oldKey<keyOf(record);
        }
      }
      if(useOld){
        data.hashes[out]=node.hashes[old];data.addresses[out]=node.addresses[old++];
        oldKey=undefined;
      }else{
        if(!record)fail("invalid tuple merge cardinality");
        data.hashes[out]=record[0];data.addresses[out]=record[1];next++;
      }
      out++;
    }
    work.tuplePatchedPartitions++;work.tupleMergeRows+=count;
    return splitSorted(result,depth,work);
  }
  function patch(node,edits,start,end,depth,work){
    if(start===end)return node;
    if(!node||isLeaf(node))return patchLeaf(node,edits,start,end,depth,work);
    const bits=bitsOf(node),bounds=partitionRange(edits,start,end,depth,bits),children=Array.from(childrenOf(node));
    if(work.scope)work.scope.drop(extentOf(node));
    let count=0,live=0,allLeaves=true,only;
    work.tupleBranchCopies++;
    for(let d=0;d<children.length;d++){
      const child=children[d]=patch(children[d],edits,bounds[d],bounds[d+1],depth+bits,work);
      if(child){count+=countOf(child);live++;only=child;if(!isLeaf(child))allLeaves=false;}
    }
    if(!live)return;
    if(live===1&&allLeaves){
      work.tupleRepartitions++;
      return only;
    }
    if(allLeaves&&count<=mergeLimit){
      // Child ranges are disjoint and ordered by their radix digit.
      // Their concatenation is already in exact leaf order.
      const result=allocateLeaf(count,children.some(c=>c&&(resident(c)?c[0]===2:c.addresses instanceof Float64Array)),work),
        data=leafData(result);
      let at=0;
      for(const child of children)if(child){
        const prior=leafData(child);
        data.hashes.set(prior.hashes,at);data.addresses.set(prior.addresses,at);at+=prior.count;
        retireLeaf(child,work.scope);
      }
      work.tupleRepartitions++;work.tupleRepartitionRows+=count;work.tuplePatchedPartitions++;
      return result;
    }
    return branch(count,bits,children,work);
  }
  function prepare(changes,scope){
    const edits=[];
    const work=Object.fromEntries(Object.keys(stats).map(k=>[k,0]));work.scope=scope;
    for(const [key,address] of changes){
      const h=fingerprintOf(key),old=find(key,h),next=address===undefined?0:address+1;
      if(next&&(!Number.isSafeInteger(address)||address<0))fail("invalid physical address");
      if(old!==next)edits.push([h,next,key,old]);
    }
    const prepared=order.prepare((function*(){for(const [,next,,old] of edits)yield [old,next];})(),scope);
    // Order is prepared before the transient records are radix-partitioned.
    // A new child receives insertions only, since old addresses belong
    // to an existing leaf. Rejected preparation leaves the old root intact.
    const updated=patch(root,edits,0,edits.length,0,work);
    return ()=>{
      root=updated;prepared.publish();
      for(const k of Object.keys(stats))stats[k]+=work[k];
    };
  }
  function storage(){
    const orderStats=order.storage();
    let bytes=orderStats.orderBufferBytes+orderStats.orderRunBufferBytes+orderStats.orderRootBytes,max=0,collisions=0,buckets=0,branches=0,depth=0,branchBytes=0,leafHeaderBytes=0;
    function visit(node,d){
      if(!node)return;
      depth=Math.max(depth,d);
      if(isLeaf(node)){
        const {count,hashes,addresses}=leafData(node);
        buckets++;bytes+=hashes.byteLength+addresses.byteLength;max=Math.max(max,count);
        if(resident(node))leafHeaderBytes+=16;
        for(let i=1;i<count;i++)if(hashes[i-1]===hashes[i])collisions++;
      }else{branches++;branchBytes+=extentOf(node)?.byteLength??0;for(const child of childrenOf(node))visit(child,d+1);}
    }
    visit(root,0);
    return {directoryKind:"tuple-pages",directoryBytes:bytes+branchBytes+leafHeaderBytes,directoryBranchBytes:branchBytes,directoryLeafHeaderBytes:leafHeaderBytes,directoryDensePages:0,directoryDenseKeys:0,
      directorySparseKeys:0,directoryWideKeys:0,directoryOrderPages:order.pages,
      directoryTupleKeys:order.size,directoryTuplePartitions:Math.max(1,buckets),directoryTupleBuckets:buckets,
      directoryTupleMaxBucket:max,directoryFingerprintCollisions:collisions,directoryTupleBranches:branches,directoryTupleDepth:depth,...stats,...orderStats};
  }
  function retire(scope){
    function visit(node){
      if(!node)return;
      if(isLeaf(node))retireLeaf(node,scope);
      else{for(const child of childrenOf(node))visit(child);if(scope)scope.drop(extentOf(node));}
    }
    visit(root);const clearOrder=order.retire(scope);
    return ()=>{root=undefined;clearOrder();};
  }
  return Object.freeze({get size(){return order.size;},get,has:key=>get(key)!==undefined,prepare,storage,retire,values,ranges:order.ranges,keys,entries,[Symbol.iterator]:entries});
}
