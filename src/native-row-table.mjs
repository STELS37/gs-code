// One primary row table, with a compact physical projection for larger
// relations. The key directory is the primary access, not an extra index.
// No retained row objects coexist with packed pages. Readers obtain
// detached mathematical rows; the durable journal still sees the same
// typed values and key insertion order.
import {createNativeIntegerDirectory,createNativeTupleDirectory} from "./native-primary-directory.mjs";

import {createStorageMemory,storageSlotKernelModule,storageSharedSlotKernelModule,projectStorageCoordinates} from "./native-storage-lifetime.mjs";

let kernel;
function rowKernel(){
  if(!kernel){
    const memory=new WebAssembly.Memory({initial:1}),module=storageSharedSlotKernelModule(),
      run=new WebAssembly.Instance(storageSlotKernelModule(),{env:{memory}}).exports;
    kernel={module,run};
  }
  return kernel;
}
const S32_MIN=-2147483648n,S32_MAX=2147483647n,S64_MIN=-(1n<<63n),S64_MAX=(1n<<63n)-1n;
const fail=m=>{throw Error("GS row table: "+m);};
const publicationPlans=new WeakMap(),rootCatalogs=new WeakMap();

// The catalog is the only committed generation and root-bank selector
// for all tables sharing a physical memory domain. Host root objects
// remain adapters for page/radix structures, not a second version index.
function rootCatalogFor(domain){
  let catalog=rootCatalogs.get(domain);
  if(catalog)return catalog;
  const memory=new WebAssembly.Memory({initial:1}),
    run=new WebAssembly.Instance(storageSlotKernelModule(),{env:{memory}}).exports;
  let words=new Uint32Array(memory.buffer),busy=false;
  const base=slot=>4+4*slot;
  function ensure(length){
    if(length>words.length){
      memory.grow(Math.ceil((length-words.length)*4/65536));
      words=new Uint32Array(memory.buffer);
    }
  }
  function register(){
    if(busy)fail("reentrant root catalog publication");
    const slot=words[0],length=base(slot+1);
    ensure(length);
    if(run["row_root_register$word"](length,0)!==1||words[1]!==1||words[0]!==slot+1)
      fail("invalid root registration receipt");
    return slot;
  }
  function stamp(slot){
    const at=base(slot);return [words[at],words[at+1],words[at+2]];
  }
  function matches(slot,expected){
    const at=base(slot);
    return words[at]===expected[0]&&words[at+1]===expected[1]&&words[at+2]===expected[2];
  }
  function prepare(plans){
    if(busy)fail("reentrant root catalog publication");
    const ordered=plans.slice().sort((a,b)=>a.slot-b.slot),
      length=base(words[0]),count=ordered.length,patchLength=5*count;
    ensure(length+patchLength);
    const patch=words.subarray(length,length+patchLength);
    busy=true;
    try{
      for(let i=0;i<count;i++){
        const {slot,expected,nextBank}=ordered[i],at=5*i;
        patch[at]=slot;patch[at+1]=expected[0];patch[at+2]=expected[1];
        patch[at+3]=expected[2];patch[at+4]=nextBank;
      }
      if(run["row_root_ready$word"](length,0,patchLength,length*4,count)!==1)
        fail("invalid root publication generation");
    }catch(error){patch.fill(0);busy=false;throw error;}
    let installed=false;
    return {
      publish(){
        if(installed)fail("root catalog publication already consumed");
        if(run["row_root_publish$word"](length,0,patchLength,length*4,count)!==1||words[1]!==1)
          fail("invalid root publication receipt");
        installed=true;
      },
      close(){patch.fill(0);busy=false;}
    };
  }
  catalog=Object.freeze({register,stamp,matches,prepare,
    bank:slot=>words[base(slot)+2],
    stats:()=>({tables:words[0],catalogBytes:base(words[0])*4,reservedBytes:memory.buffer.byteLength})
  });
  rootCatalogs.set(domain,catalog);return catalog;
}
export function nativeRowRootStats(memory){
  return rootCatalogs.get(memory)?.stats()??{tables:0,catalogBytes:0,reservedBytes:0};
}

// A batch is admitted and locked before the durable callback. Every
// installation consumes prepared data only; no old physical extent
// retires until every table's new root has been installed.
export function publishNativeRowTables(publications,beforeInstall){
  const plans=[],tables=new Set(),groups=new Map();
  // Finish consuming the input before checking any source root.
  // A custom iterable cannot invalidate an already checked plan.
  const batch=Array.from(publications);
  for(const publish of batch){
    const plan=publicationPlans.get(publish);
    if(!plan)fail("unknown primary publication");
    if(tables.has(plan.table))fail("duplicate primary table publication");
    plan.check();
    plans.push(plan);tables.add(plan.table);
    let group=groups.get(plan.catalog);
    if(!group){group=[];groups.set(plan.catalog,group);}
    group.push(plan);
  }
  const prepared=[];
  let locked=0,installing=false;
  try{
    for(const plan of plans){plan.lock();locked++;}
    // Admission and workspace growth precede the durable boundary.
    // Each domain publishes all its root generations in one GS call.
    for(const [catalog,group] of groups)prepared.push(catalog.prepare(group));
    beforeInstall?.();
    installing=true;
    for(const plan of plans)plan.install();
    for(const batch of prepared)batch.publish();
    for(const plan of plans)plan.retire();
  }catch(error){
    // A refusal at the durable boundary leaves all committed roots
    // untouched. Reclaim the selected candidates deterministically.
    if(!installing)for(let i=0;i<locked;i++)plans[i].abort();
    throw error;
  }finally{
    for(const batch of prepared)batch.close();
    for(let i=0;i<locked;i++)plans[i].unlock();
  }
}
// The logical page address resolves through an owned resident block
// into its actual segment and header offset. Only one sparse host
// block reference remains per 32 logical pages. Availability is a
// second bitplane of that same record, not a separate hosted set.
function createResidentPageCatalog(memory,capacity,headerWords){
  const blocks=new Map(),width=32;
  const blockOf=id=>Math.floor(id/width),slotOf=id=>id%width;
  function get(id){
    const record=blocks.get(blockOf(id)),slot=slotOf(id),at=2+2*slot;
    if(!record||at>=record.length||!record[at])return undefined;
    return memory.resolve(record[at],record[at+1],Uint32Array,headerWords);
  }
  function has(id){
    const record=blocks.get(blockOf(id)),at=2+2*slotOf(id);
    return !!record&&at<record.length&&record[at]!==0;
  }
  function* coordinates(lane){
    for(const [block,record] of blocks){
      let bits=record[lane];
      while(bits){
        const bit=bits&-bits;
        yield block*width+31-Math.clz32(bit);
        bits=(bits&(bits-1))>>>0;
      }
    }
  }
  function* values(){for(const id of coordinates(0))yield get(id);}
  function prepare(pagePatches,scope){
    const grouped=new Map();
    let released=0;
    for(const [id,{page,live}] of pagePatches){
      const block=blockOf(id),slot=slotOf(id),at=2+2*slot,old=blocks.get(block),
        before=old?.[at]??0,beforeOffset=old?.[at+1]??0,
        partial=live>0&&live<capacity;
      let segment=0,offset=0;
      if(live)[segment,offset]=memory.coordinate(page.mask);
      else if(before)released++;
      if(before===segment&&beforeOffset===offset&&Boolean((old?.[1]??0)&(1<<slot))===partial)continue;
      let patch=grouped.get(block);
      if(!patch){patch=[];grouped.set(block,patch);}
      patch.push(slot,segment,offset,Number(partial));
    }
    const replacements=[];
    for(const [block,patch] of grouped)replacements.push([block,projectStorageCoordinates(scope,blocks.get(block),patch)]);
    return {released,publish(){
      for(const [block,record] of replacements){if(record)blocks.set(block,record);else blocks.delete(block);}
    }};
  }
  function retire(scope){
    for(const record of blocks.values())scope.drop(record);
    return ()=>blocks.clear();
  }
  function storage(){
    let bytes=0;
    for(const record of blocks.values())bytes+=record.byteLength;
    return {pageCatalogBytes:bytes,pageCatalogBlocks:blocks.size};
  }
  return Object.freeze({get,has,values,available:()=>coordinates(1),prepare,retire,storage,
    get size(){let count=0;for(const record of blocks.values()){let bits=record[0];while(bits){count++;bits=(bits&(bits-1))>>>0;}}return count;}});
}

// Compact variable columns share one GS-built sparse offset directory.
// Text uses exact UTF-16 code units; wide integers use the existing
// signed-magnitude base-65536 convention. No retained host strings
// or arbitrary-width integer maps are needed for committed pages.
function popcount(word){
  const a=word-((word>>>1)&0x55555555),b=(a&0x33333333)+((a>>>2)&0x33333333);
  return (Math.imul((b+(b>>>4))&0x0f0f0f0f,0x01010101)>>>24)&63;
}
function variableOrdinal(column,slot){
  if(!column)return -1;
  const word=slot>>>5,bit=1<<(slot&31),mask=column[word];
  if(!(mask&bit))return -1;
  let rank=popcount(mask&(bit-1));
  for(let i=0;i<word;i++)rank+=popcount(column[i]);
  return rank;
}
function variableUnits(column,slot){
  const i=variableOrdinal(column,slot);
  if(i<0)return undefined;
  const start=column[5+i],end=column[6+i],base=column.byteOffset+4*(6+column[4]);
  return new Uint16Array(column.buffer,base+2*start,end-start);
}
function packVariable(scope,values){
  let count=0,total=0;
  for(const value of values)if(value!==undefined){count++;total+=value.length;}
  const column=scope.allocate(Uint32Array,6+count+Math.ceil(total/2)),
    units=new Uint16Array(column.buffer,column.byteOffset+4*(6+count),total);
  let i=0,at=0;
  for(let slot=0;slot<values.length;slot++){
    const value=values[slot];
    if(value===undefined)continue;
    column[slot>>>5]|=1<<(slot&31);column[5+i++]=value.length;
    if(typeof value==="string")for(let j=0;j<value.length;j++)units[at+j]=value.charCodeAt(j);
    else units.set(value,at);
    at+=value.length;
  }
  column[4]=count;
  const binding=scope.bind(column,storageSharedSlotKernelModule());
  if(binding.run["row_variable_build$word"](column.length,binding.base)!==1||column[5+count]!==total)
    fail("invalid variable column offset receipt");
  return column;
}
function textAt(column,slot){
  const units=variableUnits(column,slot);
  if(units===undefined)return undefined;
  let result="";
  for(let i=0;i<units.length;i+=8192)result+=String.fromCharCode(...units.subarray(i,i+8192));
  return result;
}
function textEquals(column,slot,value){
  const units=variableUnits(column,slot);
  if(units===undefined||value===undefined)return units===undefined&&value===undefined;
  if(units.length!==value.length)return false;
  for(let i=0;i<units.length;i++)if(units[i]!==value.charCodeAt(i))return false;
  return true;
}
function packText(scope,column,edits,capacity){
  return packVariable(scope,Array.from({length:capacity},(_,i)=>edits.has(i)?edits.get(i):variableUnits(column,i)));
}
function spillAt(spill,slot){
  if(!spill)return undefined;
  if(spill instanceof Map)return spill.get(slot);
  const units=variableUnits(spill,slot);
  if(!units)return undefined;
  let value=0n;
  for(let i=units.length-1;i>0;i--)value=(value<<16n)|BigInt(units[i]);
  return units[0]?-value:value;
}
function copySpill(spill,capacity){
  if(!spill)return undefined;
  if(spill instanceof Map)return new Map(spill);
  const result=new Map();
  for(let i=0;i<capacity;i++){
    const value=spillAt(spill,i);if(value!==undefined)result.set(i,value);
  }
  return result;
}
function packSpill(scope,spill,capacity){
  const values=Array(capacity);
  for(const [slot,original] of spill){
    let value=original<0n?-original:original;
    const units=[original<0n?1:0];
    while(value){units.push(Number(value&65535n));value>>=16n;}
    values[slot]=units;
  }
  return packVariable(scope,values);
}
function integerColumn(scope,capacity){return {data:scope.allocate(Int32Array,capacity),spill:undefined};}
function integerAt(column,slot){
  return spillAt(column.spill,slot)??(column.data instanceof Int32Array?BigInt(column.data[slot]):column.data[slot]);
}
function integerWrite(scope,column,slot,value){
  if(value<S64_MIN||value>S64_MAX){
    (column.spill??=new Map()).set(slot,value);
    column.data[slot]=column.data instanceof Int32Array?0:0n;
  }else{
    if(column.spill?.delete(slot)&&!column.spill.size)column.spill=undefined;
    if(column.data instanceof Int32Array&&(value<S32_MIN||value>S32_MAX)){
      const old=column.data,next=scope.allocate(BigInt64Array,old.length);
      for(let i=0;i<old.length;i++)next[i]=BigInt(old[i]);
      column.data=next;scope.drop(old);
    }
    column.data[slot]=column.data instanceof Int32Array?Number(value):value;
  }
}
export function createNativeRowTable(fields,entries,{mode="auto",expectedRows=0,name,key,memory=createStorageMemory()}={}){
  if(!["auto","objects","packed"].includes(mode))fail("unknown storage projection");
  const machine=rowKernel(),{run}=machine,capacity=Number(run.row_page_slots()),wordBits=Number(run.row_page_word_bits()),words=capacity/wordBits;
  const layout=fields.map(f=>({name:f.name,type:f.type}));
  if(!layout.every(f=>["int","bool","text"].includes(f.type)))fail("invalid scalar row layout");
  const fieldSlots=new Map(layout.map((f,i)=>[f.name,i])),projections=new WeakMap();
  const makeProjection=indices=>({indices,names:indices.map(i=>layout[i].name),
    template:Object.fromEntries(indices.map(i=>[layout[i].name,undefined]))});
  const fullProjection=makeProjection(layout.map((_,i)=>i));
  function projection(names){
    if(!names)return fullProjection;
    let p=projections.get(names);
    if(!p){
      const indices=names.map(name=>fieldSlots.get(name));
      if(indices.some(i=>i===undefined))fail("unknown projected row field");
      p=makeProjection(indices);projections.set(names,p);
    }
    return p;
  }
  const catalog=rootCatalogFor(memory),banks=[undefined,undefined,undefined],candidates=new Set(),
    headerWords=words+1+3*layout.length;
  const releaseView=memory.release;
  let slot,busy=false;
  const current=()=>banks[catalog.bank(slot)];
  const stamp=()=>catalog.stamp(slot),matches=expected=>catalog.matches(slot,expected);
  // A transaction owns only fresh extents until publication. Retirement
  // belongs to the previous root and is applied only after installation.
  function physicalKey(view){return memory.identity(view);}
  function makeScope(){
    const created=new Map(),retired=new Map(),released=new Set();
    return {get created(){return new Set(created.values());},
      allocate(Type,n,source){const view=memory.allocate(Type,n,source);created.set(physicalKey(view),view);return view;},
      bind:(view,module,workspaceWords)=>memory.bind(view,module,workspaceWords),
      coordinate:memory.coordinate,resolve:memory.resolve,resolveVariable:memory.resolveVariable,resolveNode:memory.resolveNode,
      drop(view){
        const id=physicalKey(view);
        if(released.has(id)||retired.has(id))return;
        const fresh=created.get(id);
        if(fresh){created.delete(id);releaseView(fresh);released.add(id);}
        else retired.set(id,view);
      },
      abort(){for(const [id,view] of created){releaseView(view);released.add(id);}created.clear();retired.clear();},
      commit(){for(const [id,view] of retired){if(!released.has(id)){releaseView(view);released.add(id);}}created.clear();retired.clear();}
    };
  }
  function buffers(page){
    if(!page)return [];
    const result=[],seen=new Set(),add=view=>{
      if(!view)return;
      const id=physicalKey(view);
      if(!seen.has(id)){seen.add(id);result.push(view);}
    };
    add(page instanceof Uint32Array?page:page.mask);
    for(let i=0;i<layout.length;i++){
      const column=columnAt(page,i);
      if(!column)continue;
      if(layout[i].type==="int"){
        add(column.data);
        if(column.spill instanceof Uint32Array)add(column.spill);
        if(column.bundle)add(column.bundle);
      }else add(column);
    }
    return result;
  }
  function retireCandidate(candidate,status){
    candidates.delete(candidate);
    candidate.scope.abort();candidate.publication=undefined;candidate.status=status;
  }
  // The relation engine explicitly discards refused candidates. This
  // fallback also releases abandoned public table capabilities.
  const abandoned=new FinalizationRegistry(candidate=>{
    if(candidate.status==="pending")retireCandidate(candidate,"consumed");
  });
  const keyColumns=key?.map(name=>fieldSlots.get(name)),
    keyColumn=keyColumns?.length===1?keyColumns[0]:undefined,
    integerKey=keyColumn!==undefined&&layout[keyColumn].type==="int";
  const newState=()=>{
    const state={pages:createResidentPageCatalog(memory,capacity,headerWords),nextPage:0};
    state.directory=integerKey?createNativeIntegerDirectory(address=>{
      const column=columnAt(state.pages.get(pageAddress(address)),keyColumn),slot=address%capacity;
      // The exact canonical decimal is identical for the packed number
      // and its mathematical integer; avoid allocating an intermediate
      // BigInt merely to serialize a narrow key.
      return '["'+String(spillAt(column.spill,slot)??column.data[slot])+'"]';
    }):keyColumns?.length?createNativeTupleDirectory(address=>{
      const page=state.pages.get(pageAddress(address)),slot=address%capacity;
      return JSON.stringify(keyColumns.map(i=>{
        const col=columnAt(page,i),type=layout[i].type;
        if(type==="int")return String(spillAt(col.spill,slot)??col.data[slot]);
        return readCell(page,i,slot);
      }));
    },{memory}):new Map();
    return state;
  };
  const stats={publishedBatches:0,copiedPages:0,copiedColumns:0,allocatedPages:0,releasedPages:0,promotions:0,slotClaims:0,slotReleases:0,
    compactions:0,compactedRows:0,initialPageMasks:0,claimMachineCalls:0,releaseMachineCalls:0,combinedOwnershipCalls:0,bitMachineCalls:0,bitPatchCells:0,scalarPatchCells:0,discardedPageEdits:0};
  const slotAddress=(page,slot)=>page*capacity+slot;
  const pageAddress=address=>Math.floor(address/capacity);
  const bitIndex=slot=>slot%wordBits,wordIndex=slot=>Math.floor(slot/wordBits);
  const bitAt=(column,slot)=>!!((column[wordIndex(slot)]>>>bitIndex(slot))&1);
  // Net bit patches are prepared per physical column, not published
  // bit by bit. The machine consumes two disjoint four-word masks.
  function applyBits(column,patch){
    const binding=memory.bind(column,machine.module);
    try{
      binding.patch.set(patch);
      if(binding.run.row_page_bits_project(words,binding.base,8,0)!==1)fail("invalid resident bit patch receipt");
    }finally{binding.patch.fill(0);}
  }
  function prefix(column,n){
    const binding=memory.bind(column,machine.module);
    if(binding.run["row_page_prefix_counted$word"](column.length,binding.base,n)!==1||column[4]!==n)fail("invalid resident prefix");
  }
  function makePage(scope,id){
    return {id,mask:scope.allocate(Uint32Array,headerWords),columns:layout.map(f=>f.type==="int"?integerColumn(scope,capacity):
      f.type==="bool"?scope.allocate(Uint32Array,words):undefined)};
  }
  function columnAt(page,i){
    if(!(page instanceof Uint32Array))return page.columns[i];
    const at=words+1+3*i,tag=page[at],domain=page[at+1],offset=page[at+2];
    if(tag===3)return memory.resolve(domain,offset,Uint32Array,words);
    if(tag===4)return memory.resolveVariable(domain,offset);
    if(tag===5||tag===6){
      const bundle=memory.resolve(domain,offset,Uint32Array,6);
      return {bundle,data:memory.resolve(bundle[2],bundle[3],tag===5?Int32Array:BigInt64Array,capacity),
        spill:memory.resolveVariable(bundle[4],bundle[5])};
    }
    return {data:memory.resolve(domain,offset,tag===1?Int32Array:BigInt64Array,capacity),spill:undefined};
  }
  function describePage(scope,page){
    // Finalize auxiliary extents before borrowing segment scratch.
    for(let i=0;i<layout.length;i++){
      const column=page.columns[i],type=layout[i].type;
      if(type==="text"&&!column)page.columns[i]=packVariable(scope,[]);
      else if(type==="int"&&column.spill instanceof Map){
        column.spill=packSpill(scope,column.spill,capacity);
        const [ds,dp]=scope.coordinate(column.data),[ss,sp]=scope.coordinate(column.spill);
        column.bundle=projectStorageCoordinates(scope,undefined,[0,ds,dp,0,1,ss,sp,0]);
 
      }
    }
    const mask=page.mask,binding=scope.bind(mask,machine.module,128),area=binding.workspace??binding.patch,
      limit=Math.floor(Math.min(area.length,128)/3);
    let first=0,count=0;
    function flush(){
      if(!count)return;
      if(binding.run["row_page_columns_patch$word"](mask.length,binding.base,Math.max(4,3*count),area.byteOffset,first,count)!==1)
        fail("invalid physical column descriptor receipt");
      for(let j=0;j<3*count;j++)if(mask[words+1+3*first+j]!==area[j])fail("inconsistent physical column descriptor");
      first+=count;count=0;
    }
    try{
      for(let i=0;i<layout.length;i++){
        const column=page.columns[i],type=layout[i].type,at=3*count;
        const data=type==="int"?(column.bundle??column.data):column,
          tag=type==="text"?4:type==="bool"?3:(column.bundle?4:0)+(column.data instanceof Int32Array?1:2),
          [segment,offset]=scope.coordinate(data);
        area[at]=tag;area[at+1]=segment;area[at+2]=offset;
        if(++count===limit)flush();
      }
      flush();
    }finally{area.fill(0);}
  }
  function readCell(page,i,slot){
    const column=columnAt(page,i),type=layout[i].type;
    return type==="int"?integerAt(column,slot):type==="bool"?bitAt(column,slot):textAt(column,slot);
  }
  function readPageEntry(page,slot,p=fullProjection){
    const row={...p.template};
    for(let i=0;i<p.indices.length;i++)row[p.names[i]]=readCell(page,p.indices[i],slot);
    return {row};
  }
  function readEntry(state,address,p){
    return readPageEntry(state.pages.get(pageAddress(address)),address%capacity,p);
  }
  function projectedKey(state,address,indices){
    const page=state.pages.get(pageAddress(address)),slot=address%capacity;
    return JSON.stringify(indices.map(i=>{
      const value=readCell(page,i,slot);
      return typeof value==="bigint"?String(value):value;
    }));
  }
  function* physicalRanges(state){
    if(state.directory.ranges){yield* state.directory.ranges();return;}
    let start,count=0,block;
    for(const address of state.directory.values()){
      const nextBlock=pageAddress(address);
      if(count&&address===start+count&&nextBlock===block)count++;
      else{
        if(count)yield [start,count];
        start=address;count=1;block=nextBlock;
      }
    }
    if(count)yield [start,count];
  }
  function packedGet(state,key,p){
    const address=state.directory.get(key);
    return address===undefined?undefined:readEntry(state,address,p);
  }
  function* ownedIterator(source,expected=stamp()){
    const iterator=source[Symbol.iterator]();
    try{
      for(;;){
        if(!matches(expected))fail("expired primary page iterator");
        const next=iterator.next();
        if(next.done)return;
        yield next.value;
      }
    }finally{iterator.return?.();}
  }
  function* packedEntries(state,p){
    for(const [key,address] of ownedIterator(state.directory))yield [key,readEntry(state,address,p)];
  }
  // Stage at page/column granularity, before the durable callback.
  // Directory updates preserve insertion order; a touched page owns
  // only modified columns, retaining all unchanged immutable arrays.
  // The committed state is never mutated during preparation.
  function stage(scope,state,changes,{initial=false,compact=false}={}){
    const pagePatches=new Map(),directoryPatches=new Map(),localAvailable=new Set();
    const available=state.pages.available();
    let nextPage=state.nextPage,initialPage;
    const work={copiedPages:0,copiedColumns:0,allocatedPages:0,releasedPages:0,slotClaims:0,slotReleases:0,initialPageMasks:0,claimMachineCalls:0,releaseMachineCalls:0,combinedOwnershipCalls:0,bitMachineCalls:0,bitPatchCells:0,scalarPatchCells:0,discardedPageEdits:0};
    function touch(id){
      let p=pagePatches.get(id);
      if(p)return p;
      const mask=state.pages.get(id);
      if(!mask)fail("missing primary page");
      p={page:{id,mask,columns:layout.map((_,i)=>columnAt(mask,i))},live:mask[4],maskWritable:false,fresh:false};
      pagePatches.set(id,p);work.copiedPages++;
      return p;
    }
    function ownMask(p){
      if(!p.maskWritable){p.page.mask=scope.allocate(Uint32Array,headerWords,p.page.mask);p.maskWritable=true;}
      return p.page.mask;
    }
    function ownColumn(p,i){
      if(!p.fresh){
        const col=p.page.columns[i];
        p.page.columns[i]=layout[i].type==="int"?{data:scope.allocate(col.data.constructor,capacity,col.data),spill:copySpill(col.spill,capacity)}:
          scope.allocate(Uint32Array,words,col);
        work.copiedColumns++;p.descriptorDirty=true;
      }
      return p.page.columns[i];
    }
    function stageRow(p,slot,row){
      const rows=p.rowEdits??=Array(capacity);
      if(!p.fresh&&rows[slot]===undefined)(p.editedSlots??=[]).push(slot);
      rows[slot]=row;
    }
    // The kernel owns admission and the final occupancy/count receipt.
    // The host's pending count is only a dispatch hint while collecting
    // net edits; it must agree before a candidate page can be published.
    function transition(p,n,consume){
      const count=p.live+n,mask=ownMask(p),binding=memory.bind(mask,machine.module),patch=binding.patch;
      try{
        patch.fill(0,0,words);
        if(p.releasePatch)patch.set(p.releasePatch);
        if(n)for(let w=0;w<words;w++)patch[words+w]=mask[w];
        if(binding.run["row_page_transition_resident$word"](mask.length,binding.base,words,0,n)!==1||
          mask[4]!==count)fail("inconsistent primary page ownership transition");
        p.live=mask[4];
        if(n){
          // The machine selected these slots. Project the exact set
          // difference in canonical ascending order, without another
          // free-slot search or a variable-length receipt buffer.
          let i=0;
          for(let w=0;w<words;w++){
            let bits=(mask[w]&~(patch[words+w]&~patch[w]))>>>0;
            while(bits){
              const bit=bits&-bits;
              consume(w*wordBits+31-Math.clz32(bit),i++);
              bits=(bits&(bits-1))>>>0;
            }
          }
          if(i!==n)fail("inconsistent batch free slots");
        }
        if(p.releasePatch){work.releaseMachineCalls++;if(n)work.combinedOwnershipCalls++;delete p.releasePatch;}
      }finally{patch.fill(0);}
    }
    function flushReleases(p){
      if(!p.releasePatch)return;
      if(p.live)transition(p,0);
      else delete p.releasePatch;
    }
    function allocatePage(){
      const id=nextPage++;
      if(!Number.isSafeInteger(slotAddress(id,capacity-1)))fail("unrepresentable primary page address");
      const p={page:makePage(scope,id),live:0,maskWritable:true,fresh:true};
      pagePatches.set(id,p);work.allocatedPages++;
      return p;
    }
    function freePage(){
      for(const id of localAvailable){
        const p=pagePatches.get(id);
        if(p.live<capacity)return p;
        localAvailable.delete(id);
      }
      for(let next=available.next();!next.done;next=available.next()){
        const id=next.value,p=pagePatches.get(id);
        if((p?.live??state.pages.get(id)[4])<capacity)return p??touch(id);
      }
      return allocatePage();
    }
    function claimInitial(){
      if(!initialPage||initialPage.live===capacity)initialPage=allocatePage();
      const slot=initialPage.live++;work.slotClaims++;
      return {p:initialPage,slot};
    }
    function release(p,slot){
      const w=wordIndex(slot),bit=1<<bitIndex(slot);
      if(!bitAt(p.page.mask,slot)||p.releasePatch&&(p.releasePatch[w]&bit))fail("releasing an absent primary slot");
      (p.releasePatch??=new Uint32Array(4))[w]|=bit;
      stageRow(p,slot,null);
      p.live--;work.slotReleases++;localAvailable.add(p.page.id);
    }
    // Coalesce consecutive insertions without crossing another net
    // edit. A batch selects exactly the slots repeated claims would
    // select, in the same order and on the same candidate page.
    const pending=[];
    let pendingPage;
    function insert(p,slot,key,entry){
      stageRow(p,slot,entry.row);directoryPatches.set(key,slotAddress(p.page.id,slot));
    }
    function flushInsertions(){
      const n=pending.length;
      if(!n)return;
      const p=pendingPage,empty=p.live===0&&!p.releasePatch;
      // A newly empty page uses the contiguous prefix specialization.
      // Otherwise releases and claims are one validated machine
      // transition, not two independently applied ownership changes.
      const consume=(slot,i)=>{
        if(slot>=capacity||i>=n)fail("inconsistent batch free slots");
        const [key,entry]=pending[i];insert(p,slot,key,entry);
      };
      if(empty){
        prefix(ownMask(p),n);p.live=n;
        for(let i=0;i<n;i++)consume(i,i);
      }else transition(p,n,consume);
      work.claimMachineCalls++;
      work.slotClaims+=n;
      if(p.live<capacity)localAvailable.add(p.page.id);else localAvailable.delete(p.page.id);
      pending.length=0;pendingPage=undefined;
    }
    for(const item of changes){
      const [key,entry]=item;
      if(initial){
        if(directoryPatches.has(key))fail("duplicate initial key"+(name?" in "+name:""));
        if(entry){const {p,slot}=claimInitial();insert(p,slot,key,entry);}
        continue;
      }
      const address=state.directory.get(key);
      if(address===undefined&&entry){
        pendingPage??=freePage();
        pending.push(item);
        if(pending.length===capacity-pendingPage.live)flushInsertions();
        continue;
      }
      flushInsertions();
      if(address!==undefined){
        if(!entry){release(touch(pageAddress(address)),address%capacity);directoryPatches.set(key,undefined);}
        else stageRow(touch(pageAddress(address)),address%capacity,entry.row);
      }
    }
    flushInsertions();
    // The private page owns only the final row intent for each edited
    // slot. Discard dead pages without copying their columns. Otherwise
    // project each column once against the committed physical values.
    // No delete/reinsert cycle writes transient cell values.
    const bitPatch=new Uint32Array(8);
    for(const p of pagePatches.values()){
      const rows=p.rowEdits;
      if(!p.live){
        work.discardedPageEdits+=p.editedSlots?.length??0;
      }else if(rows){
        flushReleases(p);
        const n=p.fresh?p.live:p.editedSlots.length,slots=p.editedSlots;
        for(let i=0;i<layout.length;i++){
          const column=p.page.columns[i],{name,type}=layout[i];
          if(type==="bool"){
            // A fresh exclusive column is itself the zero-origin set
            // mask. Build that mask in its final location; applying
            // (0 | set) & ~0 again cannot change the result.
            const patch=p.fresh?column:bitPatch;
            let changed=0;if(!p.fresh)patch.fill(0);
            for(let j=0;j<n;j++){
              const slot=p.fresh?j:slots[j],row=rows[slot],w=wordIndex(slot),bit=bitIndex(slot),
                value=row!==null&&row[name],before=!!((column[w]>>>bit)&1);
              if(value===before)continue;
              patch[value?w:4+w]|=1<<bit;changed++;
            }
            if(changed){
              if(!p.fresh){applyBits(ownColumn(p,i),patch);work.bitMachineCalls++;}
              work.bitPatchCells+=changed;
            }
          }else if(type==="text"){
            const edits=new Map();
            for(let j=0;j<n;j++){
              const slot=p.fresh?j:slots[j],row=rows[slot],value=row===null?undefined:row[name];
              if(textEquals(column,slot,value))continue;
              edits.set(slot,value);work.scalarPatchCells++;
            }
            if(edits.size){
              p.page.columns[i]=packText(scope,column,edits,capacity);
              if(!p.fresh)work.copiedColumns++;
              p.descriptorDirty=true;
            }
          }else{
            let writable;
            for(let j=0;j<n;j++){
              const slot=p.fresh?j:slots[j],row=rows[slot],value=row===null?0n:row[name];
              if(integerAt(column,slot)===value)continue;
              writable??=ownColumn(p,i);integerWrite(scope,writable,slot,value);
              work.scalarPatchCells++;
            }
          }
        }
      }
      delete p.rowEdits;delete p.editedSlots;delete p.releasePatch;
    }
    if(initial)for(const {page,live} of pagePatches.values()){
      // Initialization owns every page exclusively. All occupied slots
      // are a contiguous prefix; per-row free-bit searches are redundant.
      prefix(page.mask,live);work.initialPageMasks++;
    }
    // Only a transient pending count remains in the host patch. The
    // installed page has one authoritative population in its GS header.
    for(const {page,live} of pagePatches.values())
      if(live&&page.mask[4]!==live)fail("inconsistent prepared page population");
    // Fragmentation is decided from actual candidate occupancy, not
    // historical high water. A sparse resident layout can be repacked
    // from its exact candidate rows before the same durable boundary.
    // Never compact small changes merely because a free slot exists.
    if(compact&&state.pages.size>=8){
      let pageCount=state.pages.size,rowCount=state.directory.size;
      for(const [id,{live}] of pagePatches){
        if(state.pages.has(id)){if(!live)pageCount--;}else if(live)pageCount++;
      }
      for(const [key,address] of directoryPatches){
        if(address===undefined)rowCount--;else if(!state.directory.has(key))rowCount++;
      }
      if(pageCount>=8&&rowCount*2<pageCount*capacity&&pageCount-Math.ceil(rowCount/capacity)>=4){
        const replacement=newState(),view={pages:{get:id=>pagePatches.get(id)?.page??state.pages.get(id)}};
        function* candidate(){
          for(const [key,address] of state.directory){
            const next=directoryPatches.has(key)?directoryPatches.get(key):address;
            if(next!==undefined)yield [key,readEntry(view,next)];
          }
          for(const [key,address] of directoryPatches)
            if(address!==undefined&&!state.directory.has(key))yield [key,readEntry(view,address)];
        }
        const temporary=[...scope.created],publish=stage(scope,replacement,candidate(),{initial:true});
        // Compaction replaces the entire root; its intermediate page
        // edits are not retained as a second physical representation.
        for(const view of temporary)scope.drop(view);
        for(const page of state.pages.values())for(const view of buffers(page))scope.drop(view);
        const clearDirectory=state.directory.retire?.(scope)??(()=>state.directory.clear()),clearPages=state.pages.retire(scope);
        pagePatches.clear();directoryPatches.clear();
        const install=()=>{
          publish();stats.compactions++;stats.compactedRows+=rowCount;
          stats.releasedPages+=state.pages.size;
        };
        install.root={packed:replacement};
        // The previous bank remains readable until the machine
        // publishes the new generation and bank.
        install.retire=()=>{clearPages();clearDirectory();};
        return install;
      }
    }
    // Finalize self-describing headers before publishing coordinates.
    // A column-only edit copies the small header, not other columns.
    for(const p of pagePatches.values())if(p.live&&(p.maskWritable||p.descriptorDirty)){
      ownMask(p);describePage(scope,p.page);
    }
    // Each replaced extent retires at publication; untouched columns
    // remain the same physical allocation. Dead fresh extents retire
    // now, before the durability boundary.
    for(const [id,{page,live}] of pagePatches){
      const previous=state.pages.get(id);
      if(!previous&&live)continue;
      const prior=buffers(previous),next=buffers(page);
      if(!live){
        const all=new Map([...prior,...next].map(view=>[physicalKey(view),view]));
        for(const view of all.values())scope.drop(view);
      }else{
        const retained=new Set(next.map(physicalKey));
        for(const view of prior)if(!retained.has(physicalKey(view)))scope.drop(view);
      }
    }
    // Prepare the primary coordinate and stable-order blocks before
    // durable publication, together with the matching row pages.
    const pageCatalog=state.pages.prepare(pagePatches,scope);
    const publishDirectory=state.directory.prepare?.(directoryPatches,scope)??(()=>{
      for(const [key,address] of directoryPatches){
        if(address===undefined)state.directory.delete(key);else state.directory.set(key,address);
      }
    });
    // Publication is only a bounded installation of prepared pages
    // and primary coordinates. No decoding, promotion, or row writes.
    return ()=>{
      pageCatalog.publish();work.releasedPages+=pageCatalog.released;
      publishDirectory();
      state.nextPage=state.pages.size?nextPage:0;
      stats.publishedBatches++;
      for(const key of Object.keys(work))stats[key]+=work[key];
    };
  }
  function objectEntries(source){
    const map=new Map();
    for(const [key,entry] of source){
      if(map.has(key))fail("duplicate initial key"+(name?" in "+name:""));
      map.set(key,entry);
    }
    return map;
  }
  if(mode==="packed"||mode==="auto"&&expectedRows>=capacity){
    const scope=makeScope();
    try{
      const packed=newState();stage(scope,packed,entries,{initial:true})();
      slot=catalog.register();banks[1]={packed};scope.commit();
    }catch(error){scope.abort();throw error;}
  }else{
    const objects=objectEntries(entries);
    slot=catalog.register();banks[1]={objects};
  }
  function prepareCandidate(scope,changes){
    const {packed,objects}=current();
    if(packed)return stage(scope,packed,changes,{compact:true});
    // Consume the caller's iterable once, before the durable boundary.
    // The same immutable net edits drive promotion and installation.
    changes=new Map(changes);
    if(mode==="auto"){
      let size=objects.size;
      for(const [key,entry] of changes){const present=objects.has(key);if(present&&!entry)size--;else if(!present&&entry)size++;}
      if(size>=capacity){
        const next=newState();
        function* candidate(){
          for(const [key,entry] of objects){
            const current=changes.has(key)?changes.get(key):entry;
            if(current)yield [key,current];
          }
          for(const [key,entry] of changes)if(entry&&!objects.has(key))yield [key,entry];
        }
        const publish=stage(scope,next,candidate(),{initial:true});
        const install=()=>{publish();stats.promotions++;};
        install.root={packed:next};return install;
      }
    }
    return ()=>{for(const [key,entry] of changes){if(entry)objects.set(key,entry);else objects.delete(key);}stats.publishedBatches++;};
  }
  // A candidate owns a single publication of the exact source root.
  // Consuming or invalidating the capability also drops its retained
  // page/column references, even if the caller keeps the closure.
  function prepare(changes){
    if(busy)fail("reentrant primary page transaction");
    const candidate={scope:makeScope(),status:"pending",expected:stamp()};
    busy=true;
    try{candidate.publication=prepareCandidate(candidate.scope,changes);}
    catch(error){candidate.scope.abort();throw error;}
    finally{busy=false;}
    candidates.add(candidate);
    const nextBank=candidate.publication.root?3-candidate.expected[2]:candidate.expected[2];
    let retirement;
    const plan={
      table:candidates,catalog,slot,expected:candidate.expected,nextBank,
      check(){
        if(candidate.status==="stale"){candidate.status="consumed";fail("stale primary page transaction");}
        if(candidate.status!=="pending")fail("primary page transaction already consumed");
        if(busy)fail("reentrant primary page transaction");
        if(!matches(candidate.expected)){abandoned.unregister(candidate);retireCandidate(candidate,"consumed");fail("stale primary page transaction");}
      },
      lock(){busy=true;},
      unlock(){busy=false;},
      install(){
        abandoned.unregister(candidate);
        const install=candidate.publication;candidate.publication=undefined;
        candidates.delete(candidate);candidate.status="consumed";
        install();
        if(install.root)banks[nextBank]=install.root;
        retirement=install.retire;
      },
      retire(){
        for(const other of candidates){abandoned.unregister(other);retireCandidate(other,"stale");}
        if(nextBank!==candidate.expected[2])banks[candidate.expected[2]]=undefined;
        retirement?.();retirement=undefined;
        candidate.scope.commit();
      },
      abort(){
        if(candidate.status!=="pending")return false;
        abandoned.unregister(candidate);retireCandidate(candidate,"consumed");return true;
      }
    };
    const publish=()=>publishNativeRowTables([publish]);
    publish.discard=()=>{
      if(candidate.status!=="pending")return false;
      if(busy)fail("reentrant primary page transaction");
      return plan.abort();
    };
    publicationPlans.set(publish,plan);
    abandoned.register(publish,candidate,candidate);
    return publish;
  }
  function* allEntries(){
    const {packed,objects}=current();
    if(packed)yield* packedEntries(packed);else yield* ownedIterator(objects);
  }
  // Borrow a bounded batch of physical slots, not decoded row objects.
  // The caller cannot access or mutate committed column buffers.
  function scanPacked(fields,keys,batchSize,consume){
    const {packed}=current();
    if(!packed)return false;
    const expected=stamp();
    const indices=fields.map(f=>{
      const i=fieldSlots.get(f.name);
      if(i===undefined||layout[i].type!==f.type)fail("invalid physical projection");
      return i;
    });
    if(!Number.isSafeInteger(batchSize)||batchSize<1||batchSize>capacity)fail("invalid physical batch extent");
    // Describe a physical batch by its contiguous spans. Full-page
    // scans need only one page lookup and one span per machine batch.
    // Scattered secondary accesses use the same representation.
    const pages=Array(batchSize),slots=new Uint8Array(batchSize),counts=new Uint8Array(batchSize),origins=new Uint8Array(batchSize);
    let length=0,spans=0;
    function flush(){
      if(!length)return true;
      const count=length,spanCount=spans;
      let active=true,admitted;
      const assertBorrow=()=>{
        if(!active||!matches(expected))fail("expired physical page borrow");
      };
      try{admitted=consume({
        length:count,spanCount,
        valueAt(row,column){
          assertBorrow();
          if(!Number.isInteger(row)||row<0||row>=count||!Number.isInteger(column)||column<0||column>=indices.length)
            fail("invalid fold coordinate");
          let lo=0,hi=spanCount;
          while(lo+1<hi){const mid=(lo+hi)>>>1;if(origins[mid]<=row)lo=mid;else hi=mid;}
          return readCell(pages[lo],indices[column],slots[lo]+row-origins[lo]);
        },
        copyTo(target,base,stride,atom,max){
          assertBorrow();
          if(!(target instanceof BigInt64Array)||!Number.isSafeInteger(base)||base<0||
            stride<count||base+stride*indices.length>target.length)fail("invalid fold workspace");
          for(let j=0;j<indices.length;j++){
            const col=indices[j],type=fields[j].type,offset=base+j*stride;
            for(let k=0;k<spanCount;k++){
              const c=columnAt(pages[k],col),start=slots[k],end=start+counts[k],dest=offset+origins[k]-start;
              if(type==="int"){
                if(c.data instanceof Int32Array&&!c.spill&&max>=2147483648n){
                  for(let i=start;i<end;i++)target[dest+i]=BigInt(c.data[i]);
                }else for(let i=start;i<end;i++){
                  const v=integerAt(c,i);
                  if(v< -max||v>max)return false;
                  target[dest+i]=v;
                }
              }else if(type==="bool"){
                for(let i=start;i<end;i++)target[dest+i]=bitAt(c,i)?1n:0n;
              }else{
                for(let i=start;i<end;i++){const value=atom(textAt(c,i));assertBorrow();target[dest+i]=value;}
              }
            }
          }
          return true;
        }
      });assertBorrow();}finally{
        // Invalidate escaped views even when the consumer throws.
        active=false;pages.fill(undefined,0,spanCount);
        length=spans=0;
      }
      return admitted;
    }
    function accept(address,count){
      if(address===undefined)fail("absent physical member");
      const page=packed.pages.get(pageAddress(address));
      let slot=address%capacity;
      while(count){
        const take=Math.min(count,batchSize-length),last=spans-1;
        if(spans&&pages[last]===page&&slots[last]+counts[last]===slot)counts[last]+=take;
        else{
          pages[spans]=page;slots[spans]=slot;counts[spans]=take;origins[spans]=length;spans++;
        }
        length+=take;slot+=take;count-=take;
        if(length===batchSize&&!flush())return false;
      }
      return true;
    }
    if(keys===undefined){
      for(const [address,count] of physicalRanges(packed))if(!accept(address,count))return false;
    }else{
      for(const key of keys)if(!accept(packed.directory.get(key),1))return false;
    }
    return flush();
  }
  function storage(){
    const {packed,objects}=current();
    const result={mode:packed?"packed":"objects",rows:packed?packed.directory.size:objects.size,pages:0,slots:0,packedBytes:0,
      s32Cells:0,s64Cells:0,booleanBits:0,wideCells:0,textSlots:0,textPayloadBytes:0,widePayloadBytes:0,wideDescriptorBytes:0,
      directoryKind:"canonical-map",directoryBytes:0,directoryDensePages:0,directoryDenseKeys:0,
      directorySparseKeys:0,directoryWideKeys:0,directoryOrderPages:0,pageCatalogBytes:0,pageCatalogBlocks:0,pageDescriptorBytes:0,
      ...stats,...packed?.directory.storage?.(),...packed?.pages.storage()};
    if(!packed)return result;
    result.packedBytes+=result.pageCatalogBytes;
    for(const page of packed.pages.values()){
      result.pages++;result.slots+=capacity;result.packedBytes+=page.byteLength;
      result.pageDescriptorBytes+=page.byteLength-4*(words+1);
      for(let i=0;i<layout.length;i++){
        const col=columnAt(page,i),type=layout[i].type;
        if(type==="int"){
          result.packedBytes+=col.data.byteLength;
          result[col.data instanceof Int32Array?"s32Cells":"s64Cells"]+=capacity;
          if(col.spill){
            result.wideCells+=col.spill[4];result.widePayloadBytes+=col.spill.byteLength;
            result.wideDescriptorBytes+=col.bundle.byteLength;
            result.packedBytes+=col.spill.byteLength+col.bundle.byteLength;
          }
        }else if(type==="bool"){result.packedBytes+=col.byteLength;result.booleanBits+=capacity;}
        else{result.textSlots+=capacity;result.textPayloadBytes+=col.byteLength;result.packedBytes+=col.byteLength;}
      }
    }
    return result;
  }
  return Object.freeze({
    get size(){const {packed,objects}=current();return packed?packed.directory.size:objects.size;},
    get packed(){return !!current().packed;},
    get numericDirectory(){return !!current().packed&&integerKey;},
    scanPacked,
    has(key){const {packed,objects}=current();return packed?packed.directory.has(key):objects.has(key);},
    get(key){const {packed,objects}=current();return packed?packedGet(packed,key):objects.get(key);},
    getProjected(key,names){const {packed,objects}=current();return packed?packedGet(packed,key,projection(names)):objects.get(key);},
    *projectedEntries(names){const {packed,objects}=current();if(packed)yield* packedEntries(packed,projection(names));else yield* ownedIterator(objects);},
    *keyEntries(names){
      const {packed,objects}=current();
      if(packed){
        const {indices}=projection(names);
        for(const [key,address] of ownedIterator(packed.directory))yield [key,projectedKey(packed,address,indices)];
      }else{
        for(const [key,{row}] of ownedIterator(objects))yield [key,JSON.stringify(names.map(name=>{
          const value=row[name];return typeof value==="bigint"?String(value):value;
        }))];
      }
    },
    keys(){const {packed,objects}=current();return ownedIterator(packed?packed.directory.keys():objects.keys(),stamp());},
    entries:allEntries,[Symbol.iterator]:allEntries,
    *values(){
      const {packed,objects}=current();
      if(packed){
        const expected=stamp();
        for(const [address,count] of ownedIterator(physicalRanges(packed),expected)){
          const id=pageAddress(address),slot=address%capacity;
          for(let i=0;i<count;i++){
            if(!matches(expected))fail("expired primary page iterator");
            // Only a coordinate crosses a suspended yield, not a view
            // that could keep an entire retired segment resident.
            yield readPageEntry(packed.pages.get(id),slot+i);
          }
        }
      }else yield* ownedIterator(objects.values());
    },
    prepare,storage,memoryStats:()=>memory.metrics(),
    rootVersion(){const [low,high,bank]=stamp();return {coordinate:slot,generation:String(BigInt(high)*4294967296n+BigInt(low)),bank};},
    rootCatalogStats:catalog.stats
  });
}
