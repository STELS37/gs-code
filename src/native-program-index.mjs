// Derived program graph index. The authoritative journal is unchanged.
// Hashes occupy exactly 32 bytes each; first-occurrence revisions follow
// from the row counts. Object bodies and secondary receipt indexes are not
// duplicated. The ordinary program journal validates the restored rows.
import {createHash,randomUUID} from "node:crypto";
import {openSync,closeSync,readSync,writeSync,writeFileSync,fsyncSync,linkSync,unlinkSync,fstatSync,ftruncateSync} from "node:fs";
import path from "node:path";
import {syncDirectory} from "./native-journal.mjs";
import {deflateRawSync,inflateRawSync} from "node:zlib";
import {hashObject} from "./snapshot.mjs";
import {emptyNativePostingGroup,createNativeMemoryPostings,nativeMemorySelectionDomains,
  nativeMemorySelectionKeys,nativeMemorySelectionKey,validateNativeMemorySummary} from "./native-memory-postings.mjs";
import {nativeVerifiedBlockBytes,readNativeVerifiedBlock} from "./native-journal-pack.mjs";
import {createNativeIndexSearchWindow,openNativeMappedIndexSearch} from "./native-index-search.mjs";
import {nativeObjectPageSize,nativeObjectRecordStream,writeNativeObjectRecordStream,readNativeObjectRecordStream,
  readVerifiedNativeObjectPage,openNativeObjectPageDirectory} from "./native-journal-object-pages.mjs";

const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const natural=value=>Number.isSafeInteger(value)&&value>=0;
const fail=message=>{throw new Error("Native program index "+message);};
// Bound scratch by demand size rather than a fixed 16-bit request
// encoding. A uint32 row ordinal and <=18-bit request coordinate fit
// exactly in a binary64 integer; one larger batch can avoid rereading
// the same immutable file for each 65,536-request slice.
const sharedBatchLimit=262144;
// Use a power-of-two coordinate radix so extracting a request's
// original position requires only its low bits, not a floating divide.
const batchRadix=length=>2**(32-Math.clz32(length-1));

// One signed integer per hash names its global first-occurrence ordinal.
// Negative locations are recovered but not yet checked by a live lookup.
// Revision rows delimit the ordinal ranges; no second hash index is needed.
export const nativeObjectOrdinal=position=>position<0?-position-1:position;
export const nativeRecoveredLocation=ordinal=>-ordinal-1;

// The graph index is an ordered collection of SHA-256 identities, not a
// dictionary of general JS values. Keep the full identities in packed pages,
// and address them by their implicit first-occurrence ordinal. An open
// addressed table holds ordinals only; all comparisons remain exact.
// A single bit distinguishes recovered locations from independently
// verified ones, so establishing a recovered object never copies its key.
export function createNativeProgramLocations(){
  const pageSize=4096,keySize=32,loadFactor=0.75;
  let pages=[],verified=[],table=new Uint32Array(16),size=0,shared,sharedSize=0,sharedVerified;
  const scratch=Buffer.allocUnsafe(keySize);
  function sharedOrdinal(key){
    const ordinal=shared?.find(key);
    return ordinal!==undefined&&ordinal<sharedSize?ordinal:undefined;
  }
  function sharedPosition(ordinal){
    return sharedVerified[Math.floor(ordinal/8)]&(1<<(ordinal%8))?ordinal:nativeRecoveredLocation(ordinal);
  }
  function markShared(ordinal,established){
    const at=Math.floor(ordinal/8),mask=1<<(ordinal%8);
    if(established)sharedVerified[at]|=mask;else sharedVerified[at]&=~mask;
  }
  const pageOf=n=>Math.floor(n/pageSize),offsetOf=n=>(n%pageSize)*keySize;
  function mix(bytes,at){
    // The entire identity is compared on a hit; this mixes independent
    // digest words only to choose the initial probe position.
    return (bytes.readUInt32LE(at)^bytes.readUInt32LE(at+12)^bytes.readUInt32LE(at+28))>>>0;
  }
  function slotFor(word,slots=table){return word%slots.length;}
  function advance(slot,slots=table){return slot+1===slots.length?0:slot+1;}
  function locateBytes(bytes,at){
    let slot=slotFor(mix(bytes,at));
    for(;;slot=advance(slot)){
      const stored=table[slot];
      if(stored===0)return slot;
      const ordinal=stored-1,page=pages[pageOf(ordinal)],offset=offsetOf(ordinal);
      if(bytes.compare(page,offset,offset+keySize,at,at+keySize)===0)return slot;
    }
  }
  function locate(key){
    if(!hash(key))return -1;
    scratch.write(key,0,keySize,"hex");return locateBytes(scratch,0);
  }
  function grow(){
    const length=table.length*2;
    // A wide ordinal array is available if a graph exceeds the uint32
    // ordinal range. Small and ordinary graphs never pay that cost.
    const next=length>0x100000000?new Float64Array(length):new Uint32Array(length);
    for(let ordinal=0;ordinal<size;ordinal++){
      let slot=slotFor(mix(pages[pageOf(ordinal)],offsetOf(ordinal)),next);
      while(next[slot])slot=advance(slot,next);
      next[slot]=ordinal+1;
    }
    table=next;
  }
  function position(ordinal){
    const global=sharedSize+ordinal;
    return (verified[pageOf(ordinal)][(ordinal%pageSize)>>>3]&(1<<(ordinal&7)))!==0?
      global:nativeRecoveredLocation(global);
  }
  function mark(ordinal,established){
    const bits=verified[pageOf(ordinal)],at=(ordinal%pageSize)>>>3,mask=1<<(ordinal&7);
    if(established)bits[at]|=mask;else bits[at]&=~mask;
  }
  function append(bytes,at,established,slot){
    const ordinal=size;
    if(table[slot])fail("duplicate object location");
    if(size+1>table.length*loadFactor){grow();slot=locateBytes(bytes,at);}
    if(ordinal%pageSize===0){
      // Start small and grow only the last page.
      pages.push(Buffer.allocUnsafe(256*keySize));verified.push(new Uint8Array(pageSize/8));
    }
    const page=pageOf(ordinal),offset=offsetOf(ordinal);
    if(offset===pages[page].length){
      const next=Buffer.allocUnsafe(Math.min(pageSize*keySize,pages[page].length*2));
      pages[page].copy(next);pages[page]=next;
    }
    bytes.copy(pages[page],offset,at,at+keySize);mark(ordinal,established);
    table[slot]=ordinal+1;size++;
  }
  return Object.freeze({
    get size(){return sharedSize+size;},
    get usesShared(){return shared!==undefined;},
    has(key){return this.get(key)!==undefined;},
    get(key){
      if(shared&&!size){
        const ordinal=sharedOrdinal(key);
        return ordinal===undefined?undefined:sharedPosition(ordinal);
      }
      const slot=locate(key),stored=slot<0?0:table[slot];
      if(stored)return position(stored-1);
      const ordinal=sharedOrdinal(key);
      return ordinal===undefined?undefined:sharedPosition(ordinal);
    },
    getMany(keys){
      if(!shared)return keys.map(key=>this.get(key));
      if(!size)return shared.findMany(keys).map(ordinal=>ordinal!==undefined&&ordinal<sharedSize?sharedPosition(ordinal):undefined);
      const result=new Array(keys.length),missing=[],positions=[];
      for(let i=0;i<keys.length;i++){
        const slot=locate(keys[i]),stored=slot<0?0:table[slot];
        if(stored)result[i]=position(stored-1);
        else{missing.push(keys[i]);positions.push(i);}
      }
      const ordinals=shared.findMany(missing);
      for(let i=0;i<positions.length;i++){
        const ordinal=ordinals[i];
        result[positions[i]]=ordinal!==undefined&&ordinal<sharedSize?sharedPosition(ordinal):undefined;
      }
      return result;
    },
    set(key,value){
      if(!Number.isSafeInteger(value))fail("invalid location");
      const ordinal=nativeObjectOrdinal(value);
      const slot=locate(key);
      if(slot<0)fail("invalid object hash");
      if(table[slot]){
        if(sharedSize+table[slot]-1!==ordinal)fail("location identity changed");
        mark(ordinal-sharedSize,value>=0);return this;
      }
      const prior=sharedOrdinal(key);
      if(prior!==undefined){
        if(prior!==ordinal)fail("location identity changed");
        markShared(prior,value>=0);return this;
      }
      if(ordinal!==sharedSize+size)fail("invalid location order");
      append(scratch,0,value>=0,slot);return this;
    },
    appendVerified(key){
      const slot=locate(key);
      if(slot<0)fail("invalid object hash");
      if(sharedOrdinal(key)!==undefined)fail("duplicate object location");
      append(scratch,0,true,slot);
    },
    internVerified(key){
      // Other exact identity dictionaries use the same ordinal directory.
      // Do not probe twice for first occurrences.
      const slot=locate(key);
      if(slot<0)fail("invalid object hash");
      if(table[slot])return sharedSize+table[slot]-1;
      const prior=sharedOrdinal(key);
      if(prior!==undefined)return prior;
      const ordinal=sharedSize+size;
      append(scratch,0,true,slot);return ordinal;
    },
    attachShared(reader){
      if(shared||size||sharedSize)fail("nonempty shared location index");
      shared=reader;sharedVerified=new Uint8Array(Math.ceil(reader.count/8));
    },
    appendShared(count){
      if(!shared||!natural(count)||size||sharedSize+count>shared.count)fail("invalid shared location range");
      sharedSize+=count;
    },
    // A file just encoded from this exact resident index can replace
    // its complete prefix without dropping the local verified bits.
    adoptEncodedShared(reader){
      if(reader.count!==sharedSize+size)fail("shared index adoption count mismatch");
      const next=new Uint8Array(Math.ceil(reader.count/8));
      if(sharedVerified)next.set(sharedVerified.subarray(0,next.length));
      for(let ordinal=0;ordinal<size;ordinal++)if(position(ordinal)>=0){
        const global=sharedSize+ordinal;next[Math.floor(global/8)]|=1<<(global%8);
      }
      shared?.close();shared=reader;sharedSize=reader.count;sharedVerified=next;
      pages=[];verified=[];table=new Uint32Array(16);size=0;
    },
    assertStable(){shared?.assertStable();},
    copyHashes(target){
      if(!Buffer.isBuffer(target)||target.length!==(sharedSize+size)*keySize)fail("invalid hash target");
      if(sharedSize)shared.copyHashes(target.subarray(0,sharedSize*keySize));
      let at=sharedSize*keySize;
      for(const page of pages){
        const length=Math.min(target.length-at,page.length);
        page.copy(target,at,0,length);at+=length;
      }
    },
    appendRecovered(bytes){
      if(!Buffer.isBuffer(bytes)||bytes.length%keySize!==0)fail("invalid packed locations");
      // Restore from the canonical binary checkpoint directly. There is
      // no intermediate Set of hex strings and duplicate detection is
      // performed against the actual index, including all previous rows.
      for(let at=0;at<bytes.length;at+=keySize){
        if(shared&&sharedOrdinal(bytes.toString("hex",at,at+keySize))!==undefined)fail("duplicate object location");
        append(bytes,at,false,locateBytes(bytes,at));
      }
    },
    establish(ordinal){
      if(!natural(ordinal)||ordinal>=sharedSize+size)fail("invalid established ordinal");
      if(ordinal<sharedSize)markShared(ordinal,true);else mark(ordinal-sharedSize,true);
    },
    sortedSource(){
      const count=sharedSize+size,base=sharedSize,tail=size,prefix=shared,self=this;
      return {count,sharedObjects:base,tailObjects:tail,*rows(){
        const left=prefix?.sortedKeys(),right=self.sortedLocalKeys();
        function nextPrefix(){
          if(!left)return undefined;
          for(let row=left.next();!row.done;row=left.next())if(row.value[1]<base)return row;
          return undefined;
        }
        let a=nextPrefix(),b=right.next();
        try{
          while(a||!b.done){
            if(size!==tail||shared!==prefix||sharedSize!==base)fail("key source changed during merge");
            if(a&&(b.done||a.value[0]<b.value[0])){yield a.value;a=nextPrefix();}
            else{
              if(a&&a.value[0]===b.value[0])fail("duplicate merged key identity");
              yield [b.value[0],base+b.value[1]];b=right.next();
            }
          }
        }finally{left?.return?.();right.return?.();}
      }};
    },
    *sortedLocalKeys(){
      // The existing packed directory is the sort backing store. Only
      // the ordinal permutation is allocated, never copies of the keys.
      if(size>0xffffffff)fail("local sort exceeds ordinal range");
      const order=new Uint32Array(size);
      for(let i=0;i<size;i++)order[i]=i;
      order.sort((a,b)=>{
        const p=pages[pageOf(a)],q=pages[pageOf(b)],at=offsetOf(a),bt=offsetOf(b);
        return p.compare(q,bt,bt+keySize,at,at+keySize);
      });
      for(const ordinal of order){
        const at=offsetOf(ordinal);
        yield [pages[pageOf(ordinal)].toString("hex",at,at+keySize),ordinal];
      }
    },
    *[Symbol.iterator](){
      if(sharedSize){
        const hashes=Buffer.allocUnsafe(sharedSize*keySize);shared.copyHashes(hashes);
        for(let ordinal=0;ordinal<sharedSize;ordinal++)
          yield [hashes.toString("hex",ordinal*keySize,(ordinal+1)*keySize),sharedPosition(ordinal)];
      }
      for(let ordinal=0;ordinal<size;ordinal++){
        const at=offsetOf(ordinal);
        yield [pages[pageOf(ordinal)].toString("hex",at,at+keySize),position(ordinal)];
      }
    },
    stats(){
      const keyBytes=pages.reduce((n,p)=>n+p.byteLength,0),verificationBytes=verified.reduce((n,p)=>n+p.byteLength,0);
      const file=shared?.stats(),localVerification=verificationBytes+(sharedVerified?.byteLength??0);
      return {format:shared?"shared-file-prefix":"packed-sha256-ordinals",objects:sharedSize+size,keyBytes,slotBytes:table.byteLength,
        verificationBytes:localVerification,allocatedBytes:keyBytes+table.byteLength+localVerification+scratch.byteLength+(file?.allocatedBytes??0),
        ...(file?{sharedObjects:sharedSize,tailObjects:size,sharedFileBytes:file.fileBytes,sharedReads:file.reads,
          sharedReadBytes:file.bytesRead,sharedHits:file.hits,sharedBatches:file.batches,
          sharedPrefixMisses:file.prefixMisses,sharedDiscriminatorBytes:file.discriminatorBytes,
          nativeBatches:file.nativeBatches??0,nativeQueries:file.nativeQueries??0,nativeWindowBytes:file.nativeWindowBytes??0,
          ...(file.authenticated?{authenticated:true,authenticatedPages:file.pages,verifiedPages:file.verifiedPages,
            openingBytes:file.openingBytes,directoryBytes:file.directoryBytes,verificationMode:file.mode,
            promotedBytes:file.promotedBytes,hotEntries:file.hotEntries,hotHits:file.hotHits}:{})}: {})};
    },
    clear(){
      shared?.close();shared=undefined;sharedSize=0;sharedVerified=undefined;
      pages=[];verified=[];table=new Uint32Array(16);size=0;
    }
  });
}

// Fixed-width integer locations indexed by full SHA-256 identities.
// Reuse the canonical ordinal directory rather than keeping a second
// hash-table implementation for memory fragments and expression vertices.
// Columns start compact and widen only a page that actually requires it.
export function createNativeHashTupleIndex(width){
  if(!natural(width)||width<1||width>16)fail("invalid tuple width");
  const directory=createNativeProgramLocations(),pageSize=4096;
  let pages=[],shared;
  function validateTuple(tuple){
    if(!Array.isArray(tuple)||tuple.length!==width||tuple.some(n=>!Number.isSafeInteger(n)||n< -1))
      fail("invalid hash tuple");
  }
  function write(ordinal,tuple){
    const page=Math.floor(ordinal/pageSize),offset=(ordinal%pageSize)*width;
    let cells=pages[page];
    if(!cells)cells=pages[page]=new Int32Array(256*width);
    const wide=tuple.some(n=>n>0x7fffffff);
    if(offset+width>cells.length||wide&&cells instanceof Int32Array){
      const length=Math.min(pageSize*width,Math.max(cells.length,offset+width,cells.length*(offset+width>cells.length?2:1)));
      const next=wide||cells instanceof Float64Array?new Float64Array(length):new Int32Array(length);
      next.set(cells);cells=pages[page]=next;
    }
    for(let i=0;i<width;i++)cells[offset+i]=tuple[i];
  }
  function read(ordinal){
    const cells=pages[Math.floor(ordinal/pageSize)],offset=(ordinal%pageSize)*width;
    // The common fragment and expression coordinates have two or
    // three columns. Avoid an iterator and callback for every lookup.
    if(width===2)return [cells[offset],cells[offset+1]];
    if(width===3)return [cells[offset],cells[offset+1],cells[offset+2]];
    const result=new Array(width);
    for(let i=0;i<width;i++)result[i]=cells[offset+i];
    return result;
  }
  return Object.freeze({
    get size(){return (shared?.count??0)+directory.size;},
    get usesShared(){return shared!==undefined;},
    has(key){return directory.has(key)||shared?.find(key)!==undefined;},
    get(key){
      if(shared&&!directory.size)return shared.findTuple(key);
      const ordinal=directory.get(key);
      return ordinal===undefined?shared?.findTuple(key):read(ordinal);
    },
    getMany(keys){
      if(!shared)return keys.map(key=>this.get(key));
      if(!directory.size)return shared.findTuples(keys);
      const result=new Array(keys.length).fill(undefined),missing=[],positions=[];
      for(let i=0;i<keys.length;i++){
        const ordinal=directory.get(keys[i]);
        if(ordinal!==undefined)result[i]=read(ordinal);
        else{missing.push(keys[i]);positions.push(i);}
      }
      const values=shared.findTuples(missing);
      for(let i=0;i<positions.length;i++)result[positions[i]]=values[i];
      return result;
    },
    insert(key,tuple){
      validateTuple(tuple);
      if(shared&&(directory.has(key)||shared.find(key)!==undefined))return false;
      const prior=directory.size,ordinal=directory.internVerified(key);
      if(ordinal!==prior)return false;
      write(ordinal,tuple);return true;
    },
    set(key,tuple){
      validateTuple(tuple);
      const prior=shared?.findTuple(key);
      if(prior){
        if(prior.some((value,i)=>value!==tuple[i]))fail("immutable shared tuple changed");
      }else write(directory.internVerified(key),tuple);
      return this;
    },
    attachShared(reader){
      if(shared||directory.size||reader.width!==width||typeof reader.findTuple!=="function")
        fail("invalid shared tuple attachment");
      shared=reader;
    },
    sortedSource(){
      const prefix=shared,count=this.size,base=prefix?.count??0,tail=directory.size;
      let cellBytes=prefix?.cellBytes??4;
      // An existing immutable section already declares its exact width.
      // Only the newly added packed coordinates can widen the next section.
      if(cellBytes===4)for(let i=0;i<tail;i++){
        if(read(i).some(n=>n>0x7fffffff)){cellBytes=8;break;}
      }
      return {count,width,cellBytes,tailObjects:tail,sharedObjects:base,
        *rows(){
          const left=prefix?.sortedTuples(),right=directory.sortedLocalKeys();
          let a=left?.next(),b=right.next();
          try{
            while(a&&!a.done||!b.done){
              if(directory.size!==tail||shared!==prefix)fail("tuple source changed during merge");
              if(a&&!a.done&&(b.done||a.value[0]<b.value[0])){
                yield a.value;a=left.next();
              }else{
                if(a&&!a.done&&a.value[0]===b.value[0])fail("duplicate merged tuple identity");
                const [key,ordinal]=b.value;
                yield [key,base+ordinal,read(ordinal)];b=right.next();
              }
            }
          }finally{left?.return?.();right.return?.();}
        }};
    },
    *[Symbol.iterator](){
      if(shared)yield* shared.orderedTuples();
      for(const [key,ordinal] of directory)yield [key,read(ordinal)];
    },
    stats(){
      const keys=directory.stats(),tupleBytes=pages.reduce((n,p)=>n+p.byteLength,0),file=shared?.stats();
      return {...keys,format:shared?"shared-file-tuples":"packed-sha256-tuples",width,tupleBytes,
        objects:(shared?.count??0)+directory.size,allocatedBytes:keys.allocatedBytes+tupleBytes+(file?.allocatedBytes??0),
        ...(file?{sharedObjects:shared.count,tailObjects:directory.size,sharedFileBytes:file.fileBytes,
          sharedReads:file.reads,sharedReadBytes:file.bytesRead,sharedHits:file.hits,
          sharedPrefixMisses:file.prefixMisses,
          ...(file.authenticated?{authenticated:true,authenticatedPages:file.pages,verifiedPages:file.verifiedPages,
            openingBytes:file.openingBytes,directoryBytes:file.directoryBytes,verificationMode:file.mode,
            promotedBytes:file.promotedBytes}: {})}: {})};
    },
    clear(){shared?.close();shared=undefined;directory.clear();pages=[];}
  });
}

export function encodeNativeProgramIndex(rows,locations,receiptByRevision,functionNames){
  const hashes=Buffer.allocUnsafe(locations.size*32);
  let offset=0,ordinal=0,revision=0;
  const namesByRevision=new Map();
  function addName(ordinal,name){
    while(revision<rows.length&&rows[revision].objectStart+rows[revision].objectCount<=ordinal)revision++;
    if(revision>=rows.length||typeof name!=="string"||!name)fail("invalid function name");
    if(!namesByRevision.has(revision))namesByRevision.set(revision,[]);
    namesByRevision.get(revision).push([ordinal-rows[revision].objectStart,name]);
  }
  if(locations.copyHashes){
    locations.copyHashes(hashes);
    // Function names are sparse metadata. Do not round-trip every
    // binary expression identity through its hexadecimal spelling.
    const names=[];
    for(const [key,name] of functionNames??[]){
      const position=locations.get(key);
      if(position!==undefined)names.push([nativeObjectOrdinal(position),name]);
    }
    names.sort((a,b)=>a[0]-b[0]);
    for(const [ordinal,name] of names)addName(ordinal,name);
  }else for(const [key,position] of locations){
    if(!hash(key)||nativeObjectOrdinal(position)!==ordinal)fail("invalid location order");
    const name=functionNames?.get(key);
    if(name!==undefined)addName(ordinal,name);
    ordinal++;
    if(hashes.write(key,offset,32,"hex")!==32)fail("invalid object hash");
    offset+=32;
  }
  let count=0;
  const metadata=Buffer.from(JSON.stringify(rows.map((row,revision)=>{
    if(row.revision!==revision||!hash(row.root)||!hash(row.semanticHash)||
      !natural(row.objectCount)||row.objectStart!==count)fail("invalid revision metadata");
    count+=row.objectCount;
    const receipt=receiptByRevision.get(revision),names=namesByRevision.get(revision);
    return [row.objectCount,row.root,row.semanticHash===row.root?null:row.semanticHash,
      ...(row.moduleAnchor?[receipt??null,names??null,1]:
        names?[receipt??null,names]:receipt===undefined?[]:[receipt])];
  })),"utf8");
  if(count!==locations.size)fail("invalid location count");
  const header=Buffer.alloc(8);header.writeBigUInt64LE(BigInt(metadata.length));
  return Buffer.concat([header,metadata,hashes]);
}

// Restore one row at a time so the existing receipt validation and indexing
// code can replay the original ordered lifecycle, without a second copy of
// the full object-location map. Caller discards any partial state on error.
export function restoreNativeProgramIndex(raw,revision,indexRow,{packedRows=false}={}){
  const shared=raw?.reader;
  if(!natural(revision)||!shared&&(!Buffer.isBuffer(raw)||raw.length<8))fail("invalid snapshot");
  let metadata,start=0,total,keys=raw;
  if(shared){
    metadata=raw.metadata;total=shared.count*32;
    if(!packedRows){keys=Buffer.allocUnsafe(total);shared.copyHashes(keys);}
  }else{
    const size=raw.readBigUInt64LE(0);
    if(size>BigInt(raw.length-8))fail("invalid metadata length");
    start=8+Number(size);metadata=JSON.parse(raw.toString("utf8",8,start));total=raw.length;
  }
  if(!Array.isArray(metadata)||metadata.length!==revision+1||(total-start)%32!==0)
    fail("invalid snapshot dimensions");
  let offset=start;
  for(let n=0;n<metadata.length;n++){
    const row=metadata[n];
    if(!Array.isArray(row)||row.length<3||row.length>6)fail("invalid revision row");
    const [count,root,semantic,receipt,names,anchor]=row;
    if(!natural(count)||count>(total-offset)/32||!hash(root)||(semantic!==null&&!hash(semantic))||
      row.length===6&&(anchor!==1||n===0)||
      row.length>=4&&!(row.length>=5&&receipt===null)&&(!receipt||typeof receipt!=="object"||Array.isArray(receipt))||
      row.length>=5&&!(row.length===6&&names===null)&&(!Array.isArray(names)||!names.length||names.some((item,i)=>
        !Array.isArray(item)||item.length!==(shared?3:2)||!natural(item[0])||item[0]>=count||
        i>0&&item[0]<=names[i-1][0]||typeof item[1]!=="string"||!item[1]||
        shared&&(!hash(item[2])||shared.find(item[2])!==offset/32+item[0]))))fail("invalid revision row");
    const functionNames=new Map();let objects;
    if(packedRows){
      objects=shared?{sharedCount:count}:raw.subarray(offset,offset+count*32);
      for(const [ordinal,name,key] of names??[]){
        const at=offset+ordinal*32;functionNames.set(shared?key:raw.toString("hex",at,at+32),name);
      }
      offset+=count*32;
    }else{
      objects=new Set();let named=0;
      for(let i=0;i<count;i++){
        const key=keys.toString("hex",offset,offset+32);offset+=32;
        if(objects.has(key))fail("duplicate object location");
        objects.add(key);
        if(names?.[named]?.[0]===i){functionNames.set(key,names[named][1]);named++;}
      }
    }
    indexRow({root,semanticHash:semantic??root,...(anchor?{moduleAnchor:true}:{}),...(receipt==null?{}:{receipt})},n,objects,true,functionNames);
  }
  if(offset!==total)fail("unused object locations");
}

const sharedMagic=Buffer.from("GSPIX001"),sharedHeader=24,sharedEntry=36;
const sharedSchema="gs-code/native-program-index-file-v1",
  tupleSchema="gs-code/native-hash-tuple-file-v1",tupleMagic=Buffer.from("GSTIX001"),
  catalogSchema="gs-code/native-memory-index-file-v1",pagedCatalogSchema="gs-code/native-memory-index-file-v2",
  authenticatedCatalogSchema="gs-code/native-memory-index-file-v3",
  selectionCatalogSchema="gs-code/native-memory-index-file-v4",
  selectionSchema="gs-code/native-memory-selection-postings-v1",
  summarySchema="gs-code/native-memory-summary-pages-v1";
const fileName=(revision,digest)=>".index-"+String(revision).padStart(16,"0")+"-"+digest+".bin";
function readExact(fd,target,offset,length,position){
  let done=0;
  while(done<length){
    const n=readSync(fd,target,offset+done,length-done,position+done);
    if(!n)fail("truncated shared index");
    done+=n;
  }
}
function writeExact(fd,bytes,position){
  for(let at=0;at<bytes.length;){
    const n=writeSync(fd,bytes,at,bytes.length-at,position+at);
    if(!n)fail("incomplete shared index write");at+=n;
  }
}
function sameFile(a,b){
  return a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mtimeNs===b.mtimeNs&&a.ctimeNs===b.ctimeNs;
}
function encodeSharedIndex(raw){
  const start=8+Number(raw.readBigUInt64LE(0)),count=(raw.length-start)/32;
  if(!natural(count)||count>0xffffffff)fail("invalid shared object count");
  const metadata=JSON.parse(raw.toString("utf8",8,start));
  let ordinal=0;
  for(const row of metadata){
    for(const name of row[4]??[]){
      const at=start+(ordinal+name[0])*32;
      name.push(raw.toString("hex",at,at+32));
    }
    ordinal+=row[0];
  }
  if(ordinal!==count)fail("invalid shared object range");
  const meta=Buffer.from(JSON.stringify(metadata),"utf8"),order=new Uint32Array(count);
  for(let i=0;i<count;i++)order[i]=i;
  order.sort((a,b)=>raw.compare(raw,start+b*32,start+b*32+32,start+a*32,start+a*32+32));
  const bytes=Buffer.allocUnsafe(sharedHeader+meta.length+count*sharedEntry);
  sharedMagic.copy(bytes);bytes.writeBigUInt64LE(BigInt(meta.length),8);bytes.writeBigUInt64LE(BigInt(count),16);
  meta.copy(bytes,sharedHeader);let offset=sharedHeader+meta.length;
  for(const ordinal of order){
    raw.copy(bytes,offset,start+ordinal*32,start+(ordinal+1)*32);
    bytes.writeUInt32LE(ordinal,offset+32);offset+=sharedEntry;
  }
  return bytes;
}

// An authenticated directory is the physical analogue of the ordered
// block directory used by snapshot Merkle identities. The checkpoint
// binds its root; a publisher validates the entire generation before
// making it available. Consumers authenticate the compact directory
// and then only the demanded pages, including exact negative ranges.
const authenticatedKeySchema="gs-code/native-program-index-pages-v1",keyDirectoryRow=96,keyPageEntries=128;
const shaBytes=bytes=>createHash("sha256").update(bytes).digest("hex");
const keyDirectoryRoot=({content,headerHash,directoryHash,pageEntries})=>
  hashObject([authenticatedKeySchema,content,headerHash,directoryHash,pageEntries]);
function sharedTupleDecoder(width,cellBytes){
  return (buffer,at)=>{
    if(cellBytes===4){
      if(width===2)return [buffer.readInt32LE(at),buffer.readInt32LE(at+4)];
      if(width===3)return [buffer.readInt32LE(at),buffer.readInt32LE(at+4),buffer.readInt32LE(at+8)];
    }
    const result=new Array(width);
    for(let i=0;i<width;i++)result[i]=cellBytes===4?buffer.readInt32LE(at+i*4):buffer.readDoubleLE(at+i*8);
    return result;
  };
}
function createAuthenticatedKeyDirectory(count,entryBytes){
  const directory=Buffer.allocUnsafe(Math.ceil(count/keyPageEntries)*keyDirectoryRow),
    header=createHash("sha256");
  let rows=0,within=0,digest;
  return {
    header(bytes){header.update(bytes);},
    entries(bytes){
      if(bytes.length%entryBytes)fail("invalid authenticated row bytes");
      for(let at=0;at<bytes.length;){
        if(rows>=count)fail("too many authenticated rows");
        const position=Math.floor(rows/keyPageEntries)*keyDirectoryRow;
        if(!within){digest=createHash("sha256");bytes.copy(directory,position,at,at+32);}
        const take=Math.min(keyPageEntries-within,(bytes.length-at)/entryBytes,count-rows),
          end=at+take*entryBytes;
        digest.update(bytes.subarray(at,end));rows+=take;within+=take;at=end;
        if(within===keyPageEntries||rows===count){
          bytes.copy(directory,position+32,end-entryBytes,end-entryBytes+32);
          digest.digest().copy(directory,position+64);within=0;
        }
      }
    },
    finish(content){
      if(rows!==count||content.objects!==count)fail("incomplete authenticated directory");
      const body={content,headerHash:header.digest("hex"),directoryHash:shaBytes(directory),pageEntries:keyPageEntries};
      return {directory,descriptor:{schema:authenticatedKeySchema,digest:keyDirectoryRoot(body),
        bytes:content.bytes+directory.length,objects:count,...body}};
    }
  };
}
function authenticatedKeyDirectory(bytes,content){
  const entryBytes=36+(content.width??0)*(content.cellBytes??0),
    start=sharedHeader+Number(bytes.readBigUInt64LE(8)),builder=createAuthenticatedKeyDirectory(content.objects,entryBytes);
  builder.header(bytes.subarray(0,start));builder.entries(bytes.subarray(start));return builder.finish(content);
}
function openAuthenticatedKeyIndex(file,descriptor,{verifyAll=false,sectionOffset=0,fileBytes=descriptor?.bytes,
  validateTuple,validateKey,discriminate=true,nativeBatch=false}={}){
  const {content,headerHash,directoryHash,pageEntries,objects:count,bytes}=descriptor,
    tuples=content?.schema===tupleSchema,width=tuples?content.width:0,cellBytes=tuples?content.cellBytes:0;
  if(![sharedSchema,tupleSchema].includes(content?.schema)||!hash(content.digest)||!hash(headerHash)||!hash(directoryHash)||
    !natural(count)||count>0xffffffff||content.objects!==count||pageEntries!==keyPageEntries||
    !natural(content.bytes)||!natural(bytes)||!natural(fileBytes)||!natural(sectionOffset)||sectionOffset+bytes>fileBytes||
    bytes!==content.bytes+Math.ceil(count/pageEntries)*keyDirectoryRow||
    tuples&&(!natural(width)||width<1||width>16||![4,8].includes(cellBytes)||
      !natural(content.metadataBytes)||content.metadataBytes<1)||
    descriptor.digest!==keyDirectoryRoot(descriptor))fail("invalid authenticated shared index descriptor");
  const tupleBytes=width*cellBytes,entryBytes=36+tupleBytes,readTuple=sharedTupleDecoder(width,cellBytes);
  let fd=openSync(file,"r");
  try{
    const initial=fstatSync(fd,{bigint:true});
    if(!initial.isFile()||initial.size!==BigInt(fileBytes))fail("shared index size mismatch");
    const pages=Math.ceil(count/pageEntries),directoryBytes=pages*keyDirectoryRow;
    let directory=Buffer.allocUnsafe(directoryBytes);
    readExact(fd,directory,0,directory.length,sectionOffset+content.bytes);
    if(shaBytes(directory)!==directoryHash)fail("shared index directory fingerprint mismatch");
    for(let p=0;p<pages;p++){
      const at=p*keyDirectoryRow;
      if(directory.compare(directory,at+32,at+64,at,at+32)>0||
        p&&directory.compare(directory,at,at+32,at-keyDirectoryRow+32,at-keyDirectoryRow+64)>=0)
        fail("invalid authenticated key ranges");
    }
    const header=Buffer.allocUnsafe(sharedHeader);readExact(fd,header,0,header.length,sectionOffset);
    const length=Number(header.readBigUInt64LE(8)),start=sectionOffset+sharedHeader+length;
    if(!header.subarray(0,8).equals(tuples?tupleMagic:sharedMagic)||!natural(length)||Number(header.readBigUInt64LE(16))!==count||
      start-sectionOffset+count*entryBytes!==content.bytes)fail("invalid authenticated shared index dimensions");
    const meta=Buffer.allocUnsafe(length);readExact(fd,meta,0,length,sectionOffset+sharedHeader);
    if(createHash("sha256").update(header).update(meta).digest("hex")!==headerHash)fail("shared index header fingerprint mismatch");
    const decoded=tuples?inflateRawSync(meta,{maxOutputLength:content.metadataBytes}):meta;
    if(tuples&&decoded.length!==content.metadataBytes)fail("invalid shared metadata size");
    const metadata=JSON.parse(decoded.toString("utf8"));
    if(!sameFile(initial,fstatSync(fd,{bigint:true})))fail("shared index changed during opening");
    const key=Buffer.allocUnsafe(32),cache=new Map(),capacity=16,hot=new Map(),hotCapacity=1024,
      pageBytes=pageEntries*entryBytes;
    let reads=0,bytesRead=0,hits=0,batches=0,prefixMisses=0,verifiedPages=0,cacheBytes=0,
      promoted,closed=false,promotionUnavailable=false,activeScans=0,promotedBytes=0,hotHits=0,
      checking=verifyAll,demandBytes=0;
    function assertStable(){
      if(closed)fail("closed shared index");
      if(promoted)return promoted.assertStable();
      if(fd===undefined)fail("closed shared index");
      const current=fstatSync(fd,{bigint:true});
      // An unlinked old generation is still the same immutable inode.
      if(current.size!==initial.size||current.mtimeNs!==initial.mtimeNs||
        current.dev!==initial.dev||current.ino!==initial.ino)fail("shared index changed after opening; reopen the store");
    }
    function load(page){
      if(fd===undefined)fail("closed shared index");
      let buffer=cache.get(page);
      if(buffer){cache.delete(page);cache.set(page,buffer);hits++;return buffer;}
      const rows=Math.min(pageEntries,count-page*pageEntries),at=page*keyDirectoryRow;
      buffer=Buffer.allocUnsafe(rows*entryBytes);
      readExact(fd,buffer,0,buffer.length,start+page*pageBytes);
      reads++;bytesRead+=buffer.length;if(!checking)demandBytes+=buffer.length;
      if(!createHash("sha256").update(buffer).digest().equals(directory.subarray(at+64,at+96)))
        fail("shared index page fingerprint mismatch");
      if(buffer.compare(directory,at,at+32,0,32)!==0||
        buffer.compare(directory,at+32,at+64,buffer.length-entryBytes,buffer.length-entryBytes+32)!==0)
        fail("shared index page boundary mismatch");
      verifiedPages++;
      if(cache.size===capacity){
        const first=cache.keys().next().value;cacheBytes-=cache.get(first).length;cache.delete(first);
      }
      cache.set(page,buffer);cacheBytes+=buffer.length;return buffer;
    }
    function route(){
      // Find the first authenticated range whose last key is >= demand.
      let lo=0,hi=pages;
      while(lo<hi){
        const middle=lo+Math.floor((hi-lo)/2),at=middle*keyDirectoryRow;
        if(key.compare(directory,at+32,at+64)>0)lo=middle+1;else hi=middle;
      }
      if(lo===pages||key.compare(directory,lo*keyDirectoryRow,lo*keyDirectoryRow+32)<0){prefixMisses++;return -1;}
      return lo;
    }
    function search(buffer){
      let lo=0,hi=buffer.length/entryBytes;
      while(lo<hi){
        const middle=lo+Math.floor((hi-lo)/2),at=middle*entryBytes,cmp=key.compare(buffer,at,at+32);
        if(cmp===0){
          const ordinal=buffer.readUInt32LE(at+32);
          if(ordinal>=count)fail("invalid authenticated object ordinal");
          return tuples?{ordinal,tuple:readTuple(buffer,at+36)}:ordinal;
        }
        if(cmp<0)hi=middle;else lo=middle+1;
      }
    }
    function remember(value,ordinal){
      if(hot.size===hotCapacity)hot.delete(hot.keys().next().value);
      hot.set(value,ordinal);return ordinal;
    }
    function cached(value){
      const ordinal=hot.get(value);hot.delete(value);hot.set(value,ordinal);hotHits++;return ordinal;
    }
    function maybePromote(demand=0){
      if(!count||promoted||checking||promotionUnavailable||activeScans||closed)return;
      // For dense demand, one contiguous verification and the established
      // exact-prefix router cost less than repeatedly hashing the same pages.
      // The whole content digest is committed by the authenticated root.
      if(demandBytes<content.bytes/4&&demand<Math.max(128,pages*2))return;
      assertStable();
      let replacement;
      try{
        replacement=openNativeSharedProgramIndex(file,content,{fileBytes,sectionOffset,discriminate,nativeBatch}).reader;
      }catch(error){
        // A newer checkpoint may have retired this pathname. The old
        // descriptor remains sufficient for authenticated page demand.
        if(error.code==="ENOENT"){promotionUnavailable=true;return;}
        throw error;
      }
      try{closeSync(fd);}
      catch(error){replacement.close();throw error;}
      fd=undefined;promoted=replacement;promotedBytes=content.bytes;
      cache.clear();hot.clear();cacheBytes=0;directory=undefined;
    }
    const resultOf=(value,wantTuple)=>!tuples||value===undefined?value:
      wantTuple?value.tuple.slice():value.ordinal;
    function find(value,wantTuple=false){
      if(closed)fail("closed shared index");
      if(!hash(value))return undefined;
      if(promoted)return wantTuple?promoted.findTuple(value):promoted.find(value);
      if(hot.has(value))return resultOf(cached(value),wantTuple);
      maybePromote();
      if(promoted)return wantTuple?promoted.findTuple(value):promoted.find(value);
      key.write(value,0,32,"hex");
      const page=route();return resultOf(remember(value,page<0?undefined:search(load(page))),wantTuple);
    }
    function findMany(values,wantTuples=false){
      if(closed)fail("closed shared index");
      if(promoted)return wantTuples?promoted.findTuples(values):promoted.findMany(values);
      if(values.length<8)return values.map(value=>find(value,wantTuples));
      maybePromote(values.length);
      if(promoted)return wantTuples?promoted.findTuples(values):promoted.findMany(values);
      if(values.length>sharedBatchLimit){
        const result=[];
        for(let start=0;start<values.length;start+=sharedBatchLimit)for(const row of findMany(values.slice(start,start+sharedBatchLimit),wantTuples))result.push(row);
        return result;
      }
      batches++;
      const result=new Array(values.length).fill(undefined),order=new Float64Array(values.length),radix=batchRadix(values.length),mask=radix-1,inverse=1/radix;
      let selectedCount=0;
      for(let i=0;i<values.length;i++){
        if(!hash(values[i]))continue;
        if(hot.has(values[i])){result[i]=resultOf(cached(values[i]),wantTuples);continue;}
        key.write(values[i],0,32,"hex");const page=route();
        if(page>=0)order[selectedCount++]=page*radix+i;
        else remember(values[i],undefined);
      }
      order.subarray(0,selectedCount).sort();
      for(let i=0;i<selectedCount;){
        const page=Math.floor(order[i]*inverse),buffer=load(page);
        do{
          const position=order[i++]&mask;key.write(values[position],0,32,"hex");result[position]=resultOf(remember(values[position],search(buffer)),wantTuples);
        }while(i<selectedCount&&Math.floor(order[i]*inverse)===page);
      }
      return result;
    }
    function* sortedKeys(wantTuples=false){
      assertStable();
      if(promoted){yield* (wantTuples?promoted.sortedTuples():promoted.sortedKeys());return;}
      activeScans++;
      try{
        for(let page=0;page<pages;page++){
          const buffer=load(page);
          for(let at=0;at<buffer.length;at+=entryBytes)
            yield [buffer.toString("hex",at,at+32),buffer.readUInt32LE(at+32),
              ...(wantTuples?[readTuple(buffer,at+36)]:[])];
        }
        assertStable();
      }finally{activeScans--;}
    }
    if(verifyAll){
      // This is the publication-time proof obligation: every ordinal
      // occurs once, and every range contains exactly its sorted keys.
      const seen=new Uint8Array(Math.ceil(count/8)),digest=createHash("sha256").update(header).update(meta);
      let previous;
      for(let page=0;page<pages;page++){
        const buffer=load(page);digest.update(buffer);
        for(let at=0;at<buffer.length;at+=entryBytes){
          const ordinal=buffer.readUInt32LE(at+32),value=buffer.toString("hex",at,at+32);
          if(ordinal>=count||seen[ordinal>>>3]&(1<<(ordinal&7))||previous!==undefined&&value<=previous)
            fail("invalid authenticated key order or ordinal");
          seen[ordinal>>>3]|=1<<(ordinal&7);previous=value;
          validateKey?.(buffer,at,ordinal);
          if(tuples){
            const tuple=readTuple(buffer,at+36);
            if(tuple.some(n=>!Number.isSafeInteger(n)||n< -1))fail("invalid shared integer tuple");
            validateTuple?.(tuple,ordinal,metadata);
          }
        }
      }
      if(digest.digest("hex")!==content.digest)fail("shared index content fingerprint mismatch");
      if(!sameFile(initial,fstatSync(fd,{bigint:true})))fail("shared index changed during verification");
      checking=false;
    }
    const reader=Object.freeze({count,find:value=>find(value),findMany:values=>findMany(values),
      sortedKeys:()=>sortedKeys(),assertStable,
      ...(tuples?{width,cellBytes,findTuple:value=>find(value,true),findTuples:values=>findMany(values,true),
        sortedTuples:()=>sortedKeys(true),
        *orderedTuples(){
          if(promoted){yield* promoted.orderedTuples();return;}
          const ordered=Buffer.allocUnsafe(count*(32+tupleBytes));
          for(const [value,ordinal,tuple] of sortedKeys(true)){
            const at=ordinal*(32+tupleBytes);ordered.write(value,at,32,"hex");
            for(let i=0;i<width;i++){
              const offset=at+32+i*cellBytes;
              if(cellBytes===4)ordered.writeInt32LE(tuple[i],offset);else ordered.writeDoubleLE(tuple[i],offset);
            }
          }
          for(let i=0;i<count;i++){
            const at=i*(32+tupleBytes);
            yield [ordered.toString("hex",at,at+32),readTuple(ordered,at+32)];
          }
        }}:{}),
      copyHashes(target){
        if(!Buffer.isBuffer(target)||target.length%32||target.length/32>count)fail("invalid shared copy target");
        assertStable();
        if(promoted)return promoted.copyHashes(target);
        for(let page=0;page<pages;page++){
          const buffer=load(page);
          for(let at=0;at<buffer.length;at+=entryBytes){
            const ordinal=buffer.readUInt32LE(at+32);
            if(ordinal>=count)fail("invalid authenticated object ordinal");
            if(ordinal*32<target.length)buffer.copy(target,ordinal*32,at,at+32);
          }
        }
        assertStable();
      },
      stats(){
        const full=promoted?.stats();
        return {fileBytes:bytes,reads:reads+(full?.reads??0),bytesRead:bytesRead+(full?.bytesRead??0),
          hits:hits+hotHits+(full?.hits??0),batches:batches+(full?.batches??0),
          prefixMisses:prefixMisses+(full?.prefixMisses??0),discriminatorBytes:full?.discriminatorBytes??0,
          allocatedBytes:(directory?.byteLength??0)+key.byteLength+cacheBytes+hot.size*(160+(tuples?48+tupleBytes:0))+(full?.allocatedBytes??0),
          authenticated:true,pages,verifiedPages,directoryBytes,openingBytes:directoryBytes+sharedHeader+length,
          mode:promoted?"full":"demand",promotedBytes,hotEntries:hot.size,hotHits,
          nativeBatches:full?.nativeBatches??0,nativeQueries:full?.nativeQueries??0,nativeWindowBytes:full?.nativeWindowBytes??0};
      },
      close(){
        if(closed)return;closed=true;
        if(fd!==undefined){closeSync(fd);fd=undefined;}
        promoted?.close();promoted=undefined;directory=undefined;cache.clear();hot.clear();cacheBytes=0;
      }
    });
    return {reader,metadata};
  }catch(error){if(fd!==undefined)closeSync(fd);throw error;}
}

// The immutable sorted key file is the checkpoint's location payload, not
// an additional copy of a compressed checkpoint. The OS caches its pages
// once across processes. Each reader retains only a prefix directory, a
// bounded bucket buffer, and local verification bits. No native addon.
export function openNativeSharedProgramIndex(file,descriptor,{discriminate=true,sectionOffset=0,fileBytes=descriptor?.bytes,validateTuple,validateKey,nativeBatch=false}={}){
  const tuples=descriptor?.schema===tupleSchema,width=tuples?descriptor.width:0,cellBytes=tuples?descriptor.cellBytes:0;
  if(![sharedSchema,tupleSchema].includes(descriptor?.schema)||!hash(descriptor.digest)||
    !natural(descriptor.bytes)||!natural(descriptor.objects)||!natural(sectionOffset)||!natural(fileBytes)||
    sectionOffset+descriptor.bytes>fileBytes||
    tuples&&(!natural(width)||width<1||width>16||![4,8].includes(cellBytes)||
      !natural(descriptor.metadataBytes)||descriptor.metadataBytes<1))
    fail("invalid shared index descriptor");
  const tupleBytes=width*cellBytes,sharedEntry=36+tupleBytes;
  const readTuple=sharedTupleDecoder(width,cellBytes);
  let fd=openSync(file,"r");
  try{
    const initial=fstatSync(fd,{bigint:true});
    if(initial.size!==BigInt(fileBytes)||!initial.isFile())fail("shared index size mismatch");
    const header=Buffer.allocUnsafe(sharedHeader);readExact(fd,header,0,header.length,sectionOffset);
    if(!header.subarray(0,8).equals(tuples?tupleMagic:sharedMagic))fail("invalid shared index header");
    const metaLength=Number(header.readBigUInt64LE(8)),count=Number(header.readBigUInt64LE(16)),
      start=sectionOffset+sharedHeader+metaLength;
    if(!natural(metaLength)||!natural(count)||count!==descriptor.objects||count>0xffffffff||
      sharedHeader+metaLength+count*sharedEntry!==descriptor.bytes)fail("invalid shared index dimensions");
    const meta=Buffer.allocUnsafe(metaLength);readExact(fd,meta,0,metaLength,sectionOffset+sharedHeader);
    const decoded=tuples?inflateRawSync(meta,{maxOutputLength:descriptor.metadataBytes}):meta;
    if(tuples&&decoded.length!==descriptor.metadataBytes)fail("invalid shared metadata size");
    const metadata=JSON.parse(decoded.toString("utf8"));
    const digest=createHash("sha256").update(header).update(meta);
    // Small tuple tables should not each pay a 256 KiB routing directory.
    // The program representation retains its original 16-bit routing.
    const prefixBits=tuples&&count<16384?8:16,bucketCount=2**prefixBits,
      prefixOf=(buffer,at)=>prefixBits===8?buffer[at]:buffer.readUInt16BE(at),
      discriminatorAt=prefixBits/8;
    const directory=new Uint32Array(bucketCount+1),seen=new Uint8Array(Math.ceil(count/8)),
      discriminators=discriminate?new Uint8Array(count):undefined;
    const block=Buffer.allocUnsafe(2048*sharedEntry),previous=Buffer.allocUnsafe(32);
    let prefix=0;
    for(let base=0;base<count;base+=2048){
      const n=Math.min(2048,count-base),length=n*sharedEntry;
      readExact(fd,block,0,length,start+base*sharedEntry);digest.update(block.subarray(0,length));
      for(let i=0;i<n;i++){
        const at=i*sharedEntry,ordinal=block.readUInt32LE(at+32),p=prefixOf(block,at);
        if(ordinal>=count||(seen[Math.floor(ordinal/8)]&(1<<(ordinal%8)))||
          (base+i>0&&previous.compare(block,at,at+32)>=0))fail("invalid shared index key order or ordinal");
        seen[Math.floor(ordinal/8)]|=1<<(ordinal%8);
        validateKey?.(block,at,ordinal);
        if(tuples){
          const tuple=readTuple(block,at+36);
          if(tuple.some(n=>!Number.isSafeInteger(n)||n< -1))fail("invalid shared integer tuple");
          validateTuple?.(tuple,ordinal,metadata);
        }
        while(prefix<=p)directory[prefix++]=base+i;
        if(discriminators)discriminators[base+i]=block[at+discriminatorAt];
        block.copy(previous,0,at,at+32);
      }
    }
    while(prefix<=bucketCount)directory[prefix++]=count;
    if(digest.digest("hex")!==descriptor.digest||!sameFile(initial,fstatSync(fd,{bigint:true})))fail("shared index fingerprint mismatch");
    const key=Buffer.allocUnsafe(32),one=Buffer.allocUnsafe(sharedEntry);
    let bucket=Buffer.allocUnsafe(64*1024),nativeWindow,nativeBatches=0,nativeQueries=0;
    // Exact small hot cache. It is deliberately bounded independently of
    // project size; neither a hash prefix nor a truncated fingerprint can
    // establish a location.
    const hotCount=tuples&&count<16384?256:1024,ways=4,sets=hotCount/ways,hotKeys=Buffer.allocUnsafe(hotCount*32),
      hotOrdinals=new Uint32Array(hotCount),hotNext=new Uint8Array(sets),hotTuples=tuples?Buffer.allocUnsafe(hotCount*tupleBytes):undefined;
    const blockEntries=Math.floor(bucket.length/sharedEntry);
    let loadedStart=-1,loadedEnd=-1,reads=0,bytesRead=0,hits=0,batches=0,prefixMisses=0,tupleSlot=-1;
    const hotSet=()=>((key.readUInt32LE(0)^key.readUInt32LE(12)^key.readUInt32LE(28))>>>0)%sets;
    function cached(){
      const first=hotSet()*ways;
      for(let slot=first;slot<first+ways;slot++){
        const ordinal=hotOrdinals[slot];
        if(ordinal&&key.compare(hotKeys,slot*32,slot*32+32)===0){hits++;tupleSlot=slot;return ordinal-1;}
      }
    }
    function retain(ordinal,bytes,at){
      if(ordinal!==undefined){
        const set=hotSet(),first=set*ways;
        let slot=first;
        while(slot<first+ways&&hotOrdinals[slot])slot++;
        if(slot===first+ways){slot=first+hotNext[set];hotNext[set]=(hotNext[set]+1)%ways;}
        key.copy(hotKeys,slot*32);hotOrdinals[slot]=ordinal+1;tupleSlot=slot;
        if(tuples)bytes.copy(hotTuples,slot*tupleBytes,at+36,at+sharedEntry);
      }
      return ordinal;
    }
    function readRange(first,end){
      const length=(end-first)*sharedEntry;
      readExact(fd,bucket,0,length,start+first*sharedEntry);
      loadedStart=first;loadedEnd=end;reads++;bytesRead+=length;
    }
    function search(first,end,bulk=false,wantTuple=false){
      if(first===end)return undefined;
      const local=end-first<=blockEntries;
      if(local&&(first<loadedStart||end>loadedEnd))readRange(first,end);
      let lo=first,hi=end;
      while(lo<hi){
        const middle=lo+Math.floor((hi-lo)/2),bytes=local?bucket:one,
          at=local?(middle-loadedStart)*sharedEntry:0;
        if(!local){readExact(fd,one,0,sharedEntry,start+middle*sharedEntry);reads++;bytesRead+=sharedEntry;}
        const cmp=key.compare(bytes,at,at+32);
        if(cmp===0){
          const ordinal=bytes.readUInt32LE(at+32);
          return bulk?(wantTuple?readTuple(bytes,at+36):ordinal):retain(ordinal,bytes,at);
        }
        if(cmp<0)hi=middle;else lo=middle+1;
      }
    }
    // The verified sorted file implies a monotone third byte within
    // each 16-bit prefix. One byte per object can prove an absent 24-bit
    // prefix without any file read. Positive candidates still compare
    // every byte of the SHA-256 identity before returning an ordinal.
    function narrowedStart(p,value=key[discriminatorAt]){
      let lo=directory[p],hi=directory[p+1];
      if(!discriminators)return lo;
      while(lo<hi){
        const mid=lo+Math.floor((hi-lo)/2);
        if(discriminators[mid]<value)lo=mid+1;else hi=mid;
      }
      return lo;
    }
    function narrowedEnd(p,first,value=key[discriminatorAt]){
      const end=directory[p+1];
      if(!discriminators)return end;
      let at=first;
      while(at<end&&discriminators[at]===value)at++;
      return at;
    }
    function searchPrefix(p){
      const first=narrowedStart(p),end=narrowedEnd(p,first);
      if(first===end){prefixMisses++;return undefined;}
      return search(first,end);
    }
    function find(value){
      if(fd===undefined)fail("closed shared index");
      if(!hash(value))return undefined;
      key.write(value,0,32,"hex");
      const prior=cached();
      if(prior!==undefined)return prior;
      const p=prefixOf(key,0);
      return searchPrefix(p);
    }
    const tupleResult=ordinal=>ordinal===undefined?undefined:readTuple(hotTuples,tupleSlot*tupleBytes);
    const findTuple=value=>tupleResult(find(value));
    function findMany(values,wantTuples=false){
      if(fd===undefined)fail("closed shared index");
      if(values.length<8||values.length<64&&values.length*32<count)
        return values.map(wantTuples?findTuple:find);
      if(values.length>sharedBatchLimit){
        const result=[];
        for(let at=0;at<values.length;at+=sharedBatchLimit)
          for(const value of findMany(values.slice(at,at+sharedBatchLimit),wantTuples))result.push(value);
        return result;
      }
      batches++;
      const result=new Array(values.length).fill(undefined),order=new Float64Array(values.length),
        ends=new Uint32Array(values.length),bridge=Math.floor(4096/sharedEntry),radix=batchRadix(values.length),
        mask=radix-1,inverse=1/radix,bulk=values.length>=hotCount*4;
      let selectedCount=0;
      for(let i=0;i<values.length;i++){
        const value=values[i];
        if(!hash(value))continue;
        key.write(value,0,32,"hex");
        const prior=cached();
        if(prior!==undefined){result[i]=wantTuples?tupleResult(prior):prior;continue;}
        const p=prefixOf(key,0),first=narrowedStart(p),end=narrowedEnd(p,first);
        if(first===end){prefixMisses++;continue;}
        // Exact candidate ordinals, not merely their 16-bit prefixes.
        // The 32-bit ordinal and bounded input index fit exactly in a
        // Float64 integer, so native typed-array sorting needs no comparator.
        order[selectedCount++]=first*radix+i;ends[i]=end;
      }
      order.subarray(0,selectedCount).sort();
      for(let i=0;i<selectedCount;){
        const first=Math.floor(order[i]*inverse);
        let j=i+1,through=ends[order[i]&mask];
        if(through-first<=blockEntries)while(j<selectedCount){
          const next=Math.floor(order[j]*inverse),end=ends[order[j]&mask];
          const union=Math.max(through,end);
          // Pay at most one page-sized intervening gap to eliminate an
          // additional positioned read. Never inflate a sparse range
          // beyond the existing bounded read buffer.
          if(union-first>blockEntries||next-through>bridge)break;
          through=union;j++;
        }
        if(j>i+1&&(first<loadedStart||through>loadedEnd))readRange(first,through);
        if(nativeBatch&&j-i>=8&&through-first<=blockEntries){
          if(!nativeWindow){
            nativeWindow=createNativeIndexSearchWindow();
            // The previous window remains usable. All subsequent file
            // reads go directly into the borrowed GS physical region.
            if(loadedStart>=0)bucket.copy(nativeWindow.bytes,0,0,(loadedEnd-loadedStart)*sharedEntry);
            bucket=nativeWindow.bytes;
          }
          for(;i<j;){
            const end=Math.min(j,i+nativeWindow.capacity);
            for(let at=i;at<end;at++){
              const n=order[at]&mask;
              nativeWindow.set(at-i,values[n],Math.floor(order[at]*inverse)-loadedStart,ends[n]-loadedStart);
            }
            nativeWindow.run(end-i,sharedEntry,loadedEnd-loadedStart);
            nativeBatches++;nativeQueries+=end-i;
            for(let at=i;at<end;at++){
              const n=order[at]&mask,match=nativeWindow.result(at-i);
              if(match===undefined)continue;
              const offset=match*sharedEntry;
              const ordinal=bucket.readUInt32LE(offset+32);
              if(bulk)result[n]=wantTuples?readTuple(bucket,offset+36):ordinal;
              else{
                // GS has established the complete key equality, so
                // reuse the matching bytes rather than decoding hex again.
                bucket.copy(key,0,offset,offset+32);
                const found=retain(ordinal,bucket,offset);
                result[n]=wantTuples?tupleResult(found):found;
              }
            }
            i=end;
          }
          continue;
        }
        for(;i<j;i++){
          const n=order[i]&mask,from=Math.floor(order[i]*inverse);
          key.write(values[n],0,32,"hex");
          // A bulk scan should not replace the small interactive
          // working set with thousands of one-off keys. The first pass
          // already resolved existing exact cache hits.
          if(bulk)result[n]=search(from,ends[n],true,wantTuples);
          else{
            const prior=cached(),found=prior!==undefined?prior:search(from,ends[n]);
            result[n]=wantTuples?tupleResult(found):found;
          }
        }
      }
      return result;
    }
    const reader=Object.freeze({count,find,findMany:values=>findMany(values),
      // The fully checked immutable generation may be borrowed by a
      // native file-backed session. The existing exact prefix router is
      // shared; there is no extra key table or index file. The session
      // owns its lease independently of this synchronous reader.
      async openMappedLookup(options={}){
        this.assertStable();
        const mapped=await openNativeMappedIndexSearch({...options,fileDescriptor:fd,offset:start,rows:count,entryBytes:sharedEntry});
        let closed=false;
        return Object.freeze({pid:mapped.pid,manifest:mapped.manifest,capacity:mapped.capacity,
          async findMany(values){
            if(closed)fail("closed mapped lookup");
            if(!Array.isArray(values))fail("expected mapped key demand");
            return mapped.findKeys(values,(bytes,at)=>{
              const p=prefixOf(bytes,at),value=bytes[at+discriminatorAt],
                lo=narrowedStart(p,value),hi=narrowedEnd(p,lo,value);
              if(lo===hi)return false;
              bytes.writeUInt32LE(lo,at+32);bytes.writeUInt32LE(hi,at+36);
              return true;
            });
          },
          stats:mapped.stats,
          close(){closed=true;return mapped.close();},
          abort(){closed=true;return mapped.abort();}});
      },
      *sortedKeys(){
        this.assertStable();
        const buffer=Buffer.allocUnsafe(2048*sharedEntry);
        for(let base=0;base<count;base+=2048){
          const n=Math.min(2048,count-base);
          readExact(fd,buffer,0,n*sharedEntry,start+base*sharedEntry);
          for(let i=0;i<n;i++){
            const at=i*sharedEntry;
            yield [buffer.toString("hex",at,at+32),buffer.readUInt32LE(at+32)];
          }
        }
        this.assertStable();
      },
      ...(tuples?{width,cellBytes,findTuple,findTuples:values=>findMany(values,true),
        *sortedTuples(){
          this.assertStable();
          const buffer=Buffer.allocUnsafe(2048*sharedEntry);
          for(let base=0;base<count;base+=2048){
            const n=Math.min(2048,count-base);
            readExact(fd,buffer,0,n*sharedEntry,start+base*sharedEntry);
            for(let i=0;i<n;i++){
              const at=i*sharedEntry;
              yield [buffer.toString("hex",at,at+32),buffer.readUInt32LE(at+32),readTuple(buffer,at+36)];
            }
          }
          this.assertStable();
        },
        *orderedTuples(){
          // Only checkpoint construction needs all rows in original
          // first-occurrence order. Ordinary lookup retains no coordinate array.
          this.assertStable();
          const ordered=Buffer.allocUnsafe(count*(32+tupleBytes)),buffer=Buffer.allocUnsafe(2048*sharedEntry);
          for(let base=0;base<count;base+=2048){
            const n=Math.min(2048,count-base);
            readExact(fd,buffer,0,n*sharedEntry,start+base*sharedEntry);
            for(let i=0;i<n;i++){
              const at=i*sharedEntry,ordinal=buffer.readUInt32LE(at+32),dest=ordinal*(32+tupleBytes);
              buffer.copy(ordered,dest,at,at+32);buffer.copy(ordered,dest+32,at+36,at+sharedEntry);
            }
          }
          this.assertStable();
          for(let ordinal=0;ordinal<count;ordinal++){
            const at=ordinal*(32+tupleBytes);
            yield [ordered.toString("hex",at,at+32),readTuple(ordered,at+32)];
          }
        }
      }:{}),
      assertStable(){
        if(fd===undefined)fail("closed shared index");
        const current=fstatSync(fd,{bigint:true});
        // Unlinking an old generation changes ctime, not its bytes.
        if(current.size!==initial.size||current.mtimeNs!==initial.mtimeNs||
          current.dev!==initial.dev||current.ino!==initial.ino)fail("shared index changed after opening; reopen the store");
      },
      copyHashes(target){
        if(fd===undefined||!Buffer.isBuffer(target)||target.length%32!==0||target.length/32>count)fail("invalid shared copy target");
        const buffer=Buffer.allocUnsafe(2048*sharedEntry);
        for(let base=0;base<count;base+=2048){
          const n=Math.min(2048,count-base);
          readExact(fd,buffer,0,n*sharedEntry,start+base*sharedEntry);
          for(let i=0;i<n;i++){
            const at=i*sharedEntry,ordinal=buffer.readUInt32LE(at+32);
            if(ordinal*32<target.length)buffer.copy(target,ordinal*32,at,at+32);
          }
        }
      },
      stats:()=>({fileBytes:descriptor.bytes,reads,bytesRead,hits,batches,prefixMisses,
        discriminatorBytes:discriminators?.byteLength??0,
        allocatedBytes:directory.byteLength+(nativeWindow?.allocatedBytes??bucket.byteLength)+key.byteLength+one.byteLength+hotKeys.byteLength+hotOrdinals.byteLength+hotNext.byteLength+
          (discriminators?.byteLength??0)+(hotTuples?.byteLength??0),
        nativeBatches,nativeQueries,nativeWindowBytes:nativeWindow?.allocatedBytes??0}),
      close(){
        if(fd!==undefined){closeSync(fd);fd=undefined;}
        nativeWindow=undefined;bucket=Buffer.alloc(0);
      }
    });
    return {reader,metadata};
  }catch(error){if(fd!==undefined)closeSync(fd);throw error;}
}

function stageSharedAttachment(directory,revision,descriptor,parts,verify,{verifyStaged=false}={}){
  return {descriptor,bytes:descriptor.bytes,publish(){
    const file=path.join(directory,fileName(revision,descriptor.digest)),temporary=path.join(directory,".stage-index-"+randomUUID());
    let fd;
    try{
      fd=openSync(temporary,"wx",0o600);
      for(const bytes of parts)writeFileSync(fd,bytes);
      fsyncSync(fd);closeSync(fd);fd=undefined;
      if(verifyStaged){const checked=verify(temporary);checked.reader.close();}
      try{linkSync(temporary,file);}
      catch(error){
        if(error.code!=="EEXIST")throw error;
        // Concurrent builders must have published the exact same content.
        const existing=verify(file);existing.reader.close();
      }
      syncDirectory(directory);
    }finally{
      if(fd!==undefined)closeSync(fd);
      try{unlinkSync(temporary);}catch(error){if(error.code!=="ENOENT")throw error;}
    }
  }};
}
export function createNativeSharedProgramIndexCodec(directory,{minObjects=32768,authenticatedPages=false}={}){
  if(!natural(minObjects)||minObjects<1)fail("invalid shared checkpoint threshold");
  return Object.freeze({
    stage(raw,revision){
      const start=8+Number(raw.readBigUInt64LE(0)),objects=(raw.length-start)/32;
      if(objects<minObjects||objects>0xffffffff)return undefined;
      const bytes=encodeSharedIndex(raw),digest=createHash("sha256").update(bytes).digest("hex");
      const descriptor={schema:sharedSchema,digest,bytes:bytes.length,objects};
      if(authenticatedPages){
        const authenticated=authenticatedKeyDirectory(bytes,descriptor),root=authenticated.descriptor;
        return stageSharedAttachment(directory,revision,root,[bytes,authenticated.directory],
          file=>openAuthenticatedKeyIndex(file,root,{verifyAll:true}),{verifyStaged:true});
      }
      return stageSharedAttachment(directory,revision,descriptor,[bytes],file=>openNativeSharedProgramIndex(file,descriptor));
    },
    open(descriptor,revision,options){
      if(![sharedSchema,authenticatedKeySchema].includes(descriptor?.schema)||!hash(descriptor.digest)||!natural(revision))
        fail("invalid shared checkpoint");
      const file=path.join(directory,fileName(revision,descriptor.digest));
      return descriptor.schema===authenticatedKeySchema?openAuthenticatedKeyIndex(file,descriptor,options):
        openNativeSharedProgramIndex(file,descriptor,options);
    }
  });
}

// Memory catalogs have two domains (whole fragments and typed expression
// nodes). Each sorted section uses the very same exact-key reader as a
// program checkpoint. Integer coordinates are inlined beside the key,
// so retrieving a tuple does not require a second positioned read.
function encodeTupleSection(rows,metadata,width){
  if(!Array.isArray(rows)||rows.length>0xffffffff)fail("invalid tuple rows");
  const count=rows.length,order=new Uint32Array(count);
  let cellBytes=4;
  for(let i=0;i<count;i++){
    const row=rows[i];
    if(!Array.isArray(row)||row.length!==width+1||!hash(row[0]))fail("invalid tuple row");
    for(let j=1;j<row.length;j++){
      const n=row[j];if(!Number.isSafeInteger(n)||n< -1)fail("invalid tuple coordinate");
      if(n>0x7fffffff)cellBytes=8;
    }
    order[i]=i;
  }
  order.sort((a,b)=>rows[a][0]<rows[b][0]?-1:rows[a][0]>rows[b][0]?1:0);
  const raw=Buffer.from(JSON.stringify(metadata),"utf8"),meta=deflateRawSync(raw),entryBytes=36+width*cellBytes,
    bytes=Buffer.allocUnsafe(sharedHeader+meta.length+count*entryBytes);
  tupleMagic.copy(bytes);bytes.writeBigUInt64LE(BigInt(meta.length),8);bytes.writeBigUInt64LE(BigInt(count),16);
  meta.copy(bytes,sharedHeader);
  let previous,at=sharedHeader+meta.length;
  for(const ordinal of order){
    const row=rows[ordinal];
    if(previous===row[0])fail("duplicate tuple identity");
    previous=row[0];bytes.write(row[0],at,32,"hex");bytes.writeUInt32LE(ordinal,at+32);
    for(let i=0;i<width;i++){
      const offset=at+36+i*cellBytes;
      if(cellBytes===4)bytes.writeInt32LE(row[i+1],offset);else bytes.writeDoubleLE(row[i+1],offset);
    }
    at+=entryBytes;
  }
  return {bytes,descriptor:{schema:tupleSchema,digest:createHash("sha256").update(bytes).digest("hex"),
    bytes:bytes.length,objects:count,width,cellBytes,metadataBytes:raw.length}};
}
// Same GSTIX001 bytes as encodeTupleSection, emitted in sorted key order.
// The source owns the first-occurrence ordinals. The writer retains only
// one output block and the source's bounded input pages/local permutation.
function streamTupleSection(source,metadata,write,authenticated=false){
  const {count,width,cellBytes}=source;
  if(!natural(count)||count>0xffffffff||![2,3].includes(width)||![4,8].includes(cellBytes))
    fail("invalid streamed tuple dimensions");
  const raw=Buffer.from(JSON.stringify(metadata),"utf8"),meta=deflateRawSync(raw),entryBytes=36+width*cellBytes,
    header=Buffer.allocUnsafe(sharedHeader),block=Buffer.allocUnsafe(Math.floor(65536/entryBytes)*entryBytes),
    digest=createHash("sha256");
  tupleMagic.copy(header);header.writeBigUInt64LE(BigInt(meta.length),8);header.writeBigUInt64LE(BigInt(count),16);
  let bytes=0,offset=0,rows=0,jsonBytes=0,previous;
  function emit(buffer){
    digest.update(buffer);write(buffer);bytes+=buffer.length;
  }
  const directory=authenticated?createAuthenticatedKeyDirectory(count,entryBytes):undefined;
  directory?.header(header);directory?.header(meta);
  function emitRows(bytes){directory?.entries(bytes);emit(bytes);}
  emit(header);emit(meta);
  for(const [key,ordinal,tuple] of source.rows()){
    if(rows>=count||!hash(key)||previous!==undefined&&previous>=key||
      !natural(ordinal)||ordinal>=count||!Array.isArray(tuple)||tuple.length!==width)
      fail("invalid streamed tuple row");
    previous=key;block.write(key,offset,32,"hex");block.writeUInt32LE(ordinal,offset+32);
    // ASCII keys and integer coordinates make the legacy JSON byte
    // count exact without assembling any of the location arrays.
    let rowBytes=68;
    for(let i=0;i<width;i++){
      const n=tuple[i],at=offset+36+i*cellBytes;
      if(!Number.isSafeInteger(n)||n< -1||cellBytes===4&&n>0x7fffffff)fail("invalid streamed tuple coordinate");
      if(cellBytes===4)block.writeInt32LE(n,at);else block.writeDoubleLE(n,at);
      rowBytes+=1+String(n).length;
    }
    // [ "64-byte key", firstCoordinate, ... ] without whitespace:
    // 2 brackets + 2 quotes + 64 characters + one comma per coordinate.
    jsonBytes+=rowBytes+(rows?1:0);
    rows++;offset+=entryBytes;
    if(offset===block.length){emitRows(block);offset=0;}
  }
  if(rows!==count)fail("incomplete streamed tuple section");
  if(offset)emitRows(block.subarray(0,offset));
  const content={schema:tupleSchema,digest:digest.digest("hex"),bytes,objects:count,width,cellBytes,
    metadataBytes:raw.length},wrapped=directory?.finish(content);
  if(wrapped)write(wrapped.directory);
  return {descriptor:wrapped?.descriptor??content,jsonBytes,bufferBytes:block.length};
}
// The primary record identity section needs no coordinate column:
// its first-occurrence ordinal is the logical record sequence minus one.
function streamKeySection(source,write,authenticated=false){
  const {count}=source;
  if(!natural(count)||count>0xffffffff)fail("invalid streamed key count");
  const meta=Buffer.from("null"),header=Buffer.allocUnsafe(sharedHeader),
    block=Buffer.allocUnsafe(Math.floor(65536/sharedEntry)*sharedEntry),digest=createHash("sha256");
  sharedMagic.copy(header);header.writeBigUInt64LE(BigInt(meta.length),8);header.writeBigUInt64LE(BigInt(count),16);
  let bytes=0,rows=0,offset=0,previous;
  const emit=buffer=>{digest.update(buffer);write(buffer);bytes+=buffer.length;};
  const directory=authenticated?createAuthenticatedKeyDirectory(count,sharedEntry):undefined;
  directory?.header(header);directory?.header(meta);
  function emitRows(bytes){directory?.entries(bytes);emit(bytes);}
  emit(header);emit(meta);
  for(const [key,ordinal] of source.rows()){
    if(rows>=count||!hash(key)||previous!==undefined&&previous>=key||!natural(ordinal)||ordinal>=count)
      fail("invalid streamed primary key");
    previous=key;block.write(key,offset,32,"hex");block.writeUInt32LE(ordinal,offset+32);
    rows++;offset+=sharedEntry;
    if(offset===block.length){emitRows(block);offset=0;}
  }
  if(rows!==count)fail("incomplete streamed key section");
  if(offset)emitRows(block.subarray(0,offset));
  const content={schema:sharedSchema,digest:digest.digest("hex"),bytes,objects:count},wrapped=directory?.finish(content);
  if(wrapped)write(wrapped.directory);
  return wrapped?.descriptor??content;
}
function createSelectionProjection(){
  const domains=Object.fromEntries(nativeMemorySelectionDomains.map(name=>[name,createNativeMemoryPostings()]));
  let records=0;
  return {get records(){return records;},
    append(summary){
      records++;
      for(const [domain,key] of nativeMemorySelectionKeys(summary))domains[domain].append(key,records);
    },
    stats:()=>Object.fromEntries(nativeMemorySelectionDomains.map(domain=>{
      const {groups,entries}=domains[domain].stats();return [domain,{groups,entries}];
    })),
    *groups(){
      for(const domain of nativeMemorySelectionDomains)
        for(const [key,group] of domains[domain].localGroups())yield {domain,key,group};
    },
    clear(){for(const group of Object.values(domains))group.clear();records=0;}
  };
}
function* selectionLayout(projection){
  let offset=0;
  for(const {domain,key,group} of projection.groups()){
    let first,last,count=0;
    for(const sequence of group){
      if(count&&sequence<=last)fail("invalid selection posting order");
      if(!count)first=sequence;last=sequence;count++;
    }
    if(!count||count!==group.size||first<1||last>projection.records)fail("invalid selection posting group");
    const range=last-first+1===count,pair=!range&&count===2,
      external=!range&&!pair,tuple=[first,count,range?-1:pair?last:offset];
    yield {key:nativeMemorySelectionKey(domain,key),group,tuple,external};
    if(external)offset+=count;
  }
}
const selectionIdentity=({records,directory,values})=>hashObject([selectionSchema,records,directory,values]);
function writeSharedSelections(fd,base,projection){
  if(fstatSync(fd).size!==base)fail("invalid selection section base");
  const keys=createNativeHashTupleIndex(3);
  let count=0,position=base;
  const write=bytes=>{writeExact(fd,bytes,position);position+=bytes.length;};
  try{
    for(const row of selectionLayout(projection)){
      if(!keys.insert(row.key,row.tuple))fail("duplicate selection key");
      if(row.external)count+=row.tuple[1];
    }
    if(!natural(count)||!natural(count*4))fail("invalid selection value count");
    const metadata={records:projection.records,domains:projection.stats(),values:count},
      directory=streamTupleSection(keys.sortedSource(),metadata,write,true).descriptor,
      rawBytes=count*4,digests=Buffer.allocUnsafe(Math.ceil(rawBytes/nativeVerifiedBlockBytes)*32),
      buffer=Buffer.allocUnsafe(nativeVerifiedBlockBytes);
    let used=0,emitted=0,pages=0;
    function flush(){
      if(!used)return;
      const bytes=buffer.subarray(0,used);
      createHash("sha256").update(bytes).digest().copy(digests,pages++*32);
      write(bytes);used=0;
    }
    for(const row of selectionLayout(projection))if(row.external)
      for(const sequence of row.group){
        buffer.writeUInt32LE(sequence,used);used+=4;emitted++;
        if(used===buffer.length)flush();
      }
    flush();
    if(emitted!==count||pages*32!==digests.length)fail("incomplete selection values");
    write(digests);
    const values={count,bytes:rawBytes+digests.length,directoryHash:shaBytes(digests)},
      body={records:projection.records,directory,values};
    return {schema:selectionSchema,digest:selectionIdentity(body),bytes:position-base,...body};
  }finally{keys.clear();}
}
function openSharedSelections(file,descriptor,base,fileBytes,projection,{nativeBatch=false}={}){
  const {records,directory,values}=descriptor??{},rawBytes=values?.count*4;
  if(descriptor?.schema!==selectionSchema||!natural(records)||records<1||records>0xffffffff||
    directory?.schema!==authenticatedKeySchema||directory.content?.schema!==tupleSchema||directory.content.width!==3||
    !natural(directory.bytes)||!natural(values?.count)||!natural(rawBytes)||!hash(values.directoryHash)||
    values.bytes!==rawBytes+Math.ceil(rawBytes/nativeVerifiedBlockBytes)*32||
    descriptor.bytes!==directory.bytes+values.bytes||base+descriptor.bytes!==fileBytes||
    descriptor.digest!==selectionIdentity(descriptor))fail("invalid selection section descriptor");
  let opened,fd,closed=false;
  const cache=new Map(),capacity=8,groupCacheSize=128,
    groupCaches=Object.fromEntries(nativeMemorySelectionDomains.map(domain=>[domain,new Map()]));
  let reads=0,hits=0,used=0,groupHits=0,groupMisses=0,groupBatches=0,groupEntries=0,groupBytes=0;
  function validateTuple(tuple){
    const [first,count,offset]=tuple;
    if(!natural(first)||!first||first>records||!natural(count)||!count||count>records||
      (offset===-1?first+count-1>records:
        count===1||count===2&&(offset<=first||offset>records)||
        count>=3&&(!natural(offset)||offset>values.count-count)))
      fail("invalid selection group coordinates");
  }
  try{
    opened=openAuthenticatedKeyIndex(file,directory,{sectionOffset:base,fileBytes,verifyAll:!!projection,validateTuple,nativeBatch});
    const meta=opened.metadata,domains=meta?.domains;
    if(meta?.records!==records||meta.values!==values.count||!domains||
      Object.keys(domains).length!==nativeMemorySelectionDomains.length||
      nativeMemorySelectionDomains.some(domain=>!natural(domains[domain]?.groups)||!natural(domains[domain]?.entries)||
        domains[domain].groups>domains[domain].entries)||
      nativeMemorySelectionDomains.reduce((n,domain)=>n+domains[domain].groups,0)!==directory.objects)
      fail("invalid selection metadata");
    const valueBase=base+directory.bytes,digests=Buffer.allocUnsafe(Math.ceil(rawBytes/nativeVerifiedBlockBytes)*32);
    fd=openSync(file,"r");
    if(fstatSync(fd,{bigint:true}).size!==BigInt(fileBytes))fail("selection file size mismatch");
    readExact(fd,digests,0,digests.length,valueBase+rawBytes);
    if(shaBytes(digests)!==values.directoryHash)fail("selection value directory fingerprint mismatch");
    function block(page){
      if(closed)fail("closed shared selections");
      let bytes=cache.get(page);
      if(bytes){hits++;cache.delete(page);cache.set(page,bytes);return bytes;}
      bytes=readNativeVerifiedBlock(fd,valueBase,rawBytes,digests,page,"Native selection value block");reads++;
      if(cache.size===capacity){
        const key=cache.keys().next().value;used-=cache.get(key).length;cache.delete(key);
      }
      cache.set(page,bytes);used+=bytes.length;return bytes;
    }
    const cells=nativeVerifiedBlockBytes/4;
    function view(tuple){
      if(tuple===undefined)return emptyNativePostingGroup;
      validateTuple(tuple);
      const [first,size,offset]=tuple;
      if(offset===-1)return Object.freeze({size,has:n=>natural(n)&&n>=first&&n<first+size,
        *[Symbol.iterator](){for(let n=first;n<first+size;n++)yield n;}});
      if(size===2)return Object.freeze({size,has:n=>n===first||n===offset,*[Symbol.iterator](){yield first;yield offset;}});
      return Object.freeze({size,has(n){
        if(!natural(n)||n<first||n>records)return false;
        // Keep the already verified block while the search remains in it.
        let lo=0,hi=size,page=-1,bytes;
        while(lo<hi){
          const mid=lo+Math.floor((hi-lo)/2),ordinal=offset+mid,next=Math.floor(ordinal/cells);
          if(next!==page){page=next;bytes=block(page);}
          const value=bytes.readUInt32LE(ordinal%cells*4);
          if(!value||value>records)fail("invalid selection ordinal");
          if(value===n)return true;
          if(value<n)lo=mid+1;else hi=mid;
        }
        return false;
      },*[Symbol.iterator](){
        let previous=0;
        for(let i=offset;i<offset+size;){
          const page=Math.floor(i/cells),bytes=block(page),end=Math.min(offset+size,(page+1)*cells);
          for(;i<end;i++){
            const value=bytes.readUInt32LE(i%cells*4);
            if(value<=previous||value>records)fail("invalid selection ordinal order");
            previous=value;yield value;
          }
        }
      }});
    }
    if(projection){
      if(projection.records!==records||hashObject(projection.stats())!==hashObject(domains))
        fail("selection projection metadata mismatch");
      let groups=0,externalValues=0;
      for(const row of selectionLayout(projection)){
        const tuple=opened.reader.findTuple(row.key);
        if(!tuple||tuple.some((value,i)=>value!==row.tuple[i]))fail("selection group differs from summaries");
        const actual=view(tuple)[Symbol.iterator]();
        for(const value of row.group){
          const next=actual.next();
          if(next.done||next.value!==value)fail("selection posting differs from summaries");
        }
        if(!actual.next().done)fail("trailing selection postings");
        if(row.external)externalValues+=row.tuple[1];
        groups++;
      }
      if(groups!==directory.objects||externalValues!==values.count)fail("incomplete selection projection");
    }
    function domainReader(name){
      const groups=groupCaches[name];
      function cached(key){
        if(closed)fail("closed shared selections");
        const entry=groups.get(key);
        if(entry===undefined)return undefined;
        groupHits++;groups.delete(key);groups.set(key,entry);return entry.group;
      }
      function remember(key,group){
        // Store only immutable scalar keys and immutable tuple views.
        // The cache never retains physical value blocks.
        if(typeof key!=="string"&&typeof key!=="number")return group;
        const bytes=typeof key==="string"?key.length*2:8;
        if(bytes>2048)return group;
        if(groups.has(key)){
          const old=groups.get(key);groupBytes-=old.bytes;groupEntries--;groups.delete(key);
        }
        if(groups.size===groupCacheSize){
          const oldest=groups.keys().next().value;groupBytes-=groups.get(oldest).bytes;
          groups.delete(oldest);groupEntries--;
        }
        groups.set(key,{group,bytes:bytes+160});groupBytes+=bytes+160;groupEntries++;
        return group;
      }
      function get(key){
        if(closed)fail("closed shared selections");
        if(key===undefined)return emptyNativePostingGroup;
        const prior=cached(key);if(prior!==undefined)return prior;
        groupMisses++;
        return remember(key,view(opened.reader.findTuple(nativeMemorySelectionKey(name,key))));
      }
      return Object.freeze({get,
        getMany(keys){
          if(closed)fail("closed shared selections");
          if(keys.length<8)return keys.map(get);
          const result=new Array(keys.length),pending=new Map(),unique=[],hashes=[];
          for(let i=0;i<keys.length;i++){
            const key=keys[i];
            if(key===undefined){result[i]=emptyNativePostingGroup;continue;}
            const prior=cached(key);
            if(prior!==undefined){result[i]=prior;continue;}
            let positions=pending.get(key);
            if(!positions){
              positions=[];pending.set(key,positions);unique.push(key);
              hashes.push(nativeMemorySelectionKey(name,key));groupMisses++;
            }
            positions.push(i);
          }
          if(hashes.length){
            groupBatches++;
            const tuples=opened.reader.findTuples(hashes);
            for(let i=0;i<unique.length;i++){
              const key=unique[i],group=remember(key,view(tuples[i]));
              for(const position of pending.get(key))result[position]=group;
            }
          }
          return result;
        },
        stats:()=>({...domains[name]})});
    }
    const readers=Object.fromEntries(nativeMemorySelectionDomains.map(name=>[name,domainReader(name)]));
    return Object.freeze({records,
      domain(name){
        if(!nativeMemorySelectionDomains.includes(name))fail("invalid selection domain");
        return readers[name];
      },
      stats(){
        const keys=opened.reader.stats();
        return {records,groups:directory.objects,values:values.count,fileBytes:descriptor.bytes,
          allocatedBytes:keys.allocatedBytes+digests.length+used,directory:keys,
          valueReads:reads,valueHits:hits,valueCacheBytes:used,valueDirectoryBytes:digests.length,
          groupCacheEntries:groupEntries,groupCacheEstimatedBytes:groupBytes,groupHits,groupMisses,groupBatches};
      },
      close(){
        if(closed)return;closed=true;opened.reader.close();
        if(fd!==undefined){closeSync(fd);fd=undefined;}cache.clear();used=0;
        for(const groups of Object.values(groupCaches))groups.clear();groupBytes=groupEntries=0;
      }});
  }catch(error){opened?.reader.close();if(fd!==undefined)closeSync(fd);throw error;}
}
function catalogIdentity(sections){return hashObject([catalogSchema,sections]);}
// Summary pages reuse the journal's authenticated ordered object format.
// Verification scans the logical rows once, retaining only page hashes
// and a temporary numeric shape projection for tuple validation.
const summaryHistorySchema="gs-code/native-memory-summary-history-v1";
function summaryHistoryCertificate(history,through){
  const {projectIdentity}=history,recordHash=history.recordHash(through);
  if(!hash(projectIdentity)||!natural(through)||!hash(recordHash))fail("invalid summary program history");
  return {schema:summaryHistorySchema,projectIdentity,through,recordHash};
}
function openSharedSummaryPages(file,descriptor,base,fileBytes,{verifyAll=false,collectSelections=false,history}={}){
  if(descriptor?.schema!==summarySchema||!natural(descriptor.revision)||!natural(descriptor.records)||
    !descriptor.records||descriptor.records>0xffffffff||!natural(descriptor.bytes)||!descriptor.bytes||
    !hash(descriptor.recordHash)||base+descriptor.bytes>fileBytes)fail("invalid summary pages descriptor");
  const pageSize=descriptor.pageSize??nativeObjectPageSize,proof=descriptor.proof,validation=proof?.validation,
    pages=Math.ceil(descriptor.records/pageSize),shapeBytes=Math.ceil(descriptor.records/8),
    contentBytes=proof?proof.contentBytes:descriptor.bytes;
  if(!natural(pageSize)||pageSize<1||pageSize>nativeObjectPageSize||
    !natural(contentBytes)||!contentBytes||proof&&(!hash(proof.headerHash)||!hash(proof.directoryHash)||
      !natural(proof.occurrences)||contentBytes+pages*32+shapeBytes!==descriptor.bytes))
    fail("invalid summary page size or proof");
  let historyValidation;
  if(validation){
    if(validation.schema!==summaryHistorySchema||!hash(validation.projectIdentity)||!natural(validation.through)||
      !hash(validation.recordHash))fail("invalid summary history certificate");
    if(history){
      const current=summaryHistoryCertificate(history,validation.through);
      if(current.projectIdentity!==validation.projectIdentity||current.recordHash!==validation.recordHash)
        fail("summary program history commitment mismatch");
      historyValidation=Object.freeze(current);
    }
  }
  let fd=openSync(file,"r");
  try{
    const initial=fstatSync(fd,{bigint:true});
    if(initial.size!==BigInt(fileBytes)||pages*24>=contentBytes)fail("summary file size mismatch");
    let prefix,kinds,keys,verified,proofVerified,openingBytes=0,occurrences=0,
      handoffBits=new Uint8Array(shapeBytes),checkedRows=0,
      selectionProjection=collectSelections?createSelectionProjection():undefined,
      taskFacts=validation&&verifyAll?new Map():undefined;
    let latestRevision=0;
    if(proof){
      const directory=Buffer.allocUnsafe(pages*32+shapeBytes);
      readExact(fd,directory,0,directory.length,base+contentBytes);
      if(shaBytes(directory)!==proof.directoryHash)fail("summary proof fingerprint mismatch");
      proofVerified=openNativeObjectPageDirectory(fd,base,contentBytes,descriptor.revision,
        {count:descriptor.records,pageSize,headerHash:proof.headerHash,recordHash:descriptor.recordHash,
          retainedSchema:summarySchema,pageDigests:directory.subarray(0,pages*32)});
      openingBytes=directory.length+proofVerified.openingBytes;
      if(!verifyAll){
        handoffBits.set(directory.subarray(pages*32));occurrences=proof.occurrences;verified=proofVerified;
      }
    }
    if(!verified){
      prefix=new Float64Array(descriptor.records+1);kinds=new Uint8Array(descriptor.records);
      keys=Buffer.allocUnsafe(descriptor.records*32);
      const entry=readNativeObjectRecordStream(fd,base,contentBytes,descriptor.revision,summarySchema,
        {physicalPages:true,pageSize,observePage(rows,start){
          for(let i=0;i<rows.length;i++){
            const at=start+i,row=rows[i],count=row?.goalCount??row?.operationCount;
            if(at!==checkedRows++||at>=descriptor.records||!["task","handoff"].includes(row?.kind)||!natural(count)||
              !natural(prefix[at]+count)||!hash(row.id))fail("invalid summary page row");
            prefix[at+1]=prefix[at]+count;kinds[at]=row.kind==="task"?1:2;
            if(row.kind==="handoff")handoffBits[Math.floor(at/8)]|=1<<(at%8);
            keys.write(row.id,at*32,32,"hex");
            if(taskFacts){
              validateNativeMemorySummary(row,{revisionHash:history?.revisionHash,taskOf:id=>taskFacts.get(id),
                restored:true,sharedRow:true});
              if(row.kind==="task")taskFacts.set(row.id,{kind:"task",revision:row.revision,goalsHash:row.goalsHash});
              latestRevision=Math.max(latestRevision,row.revision);
            }
            selectionProjection?.append(row);
          }
        }});
      verified=entry?.[nativeObjectRecordStream];occurrences=prefix[descriptor.records];openingBytes+=contentBytes;
      if(entry?.recordHash!==descriptor.recordHash||verified?.count!==descriptor.records||checkedRows!==descriptor.records)
        fail("summary page fingerprint mismatch");
      if(taskFacts){
        if(latestRevision!==validation.through)fail("summary history coverage mismatch");
        taskFacts.clear();
      }
      if(proof){
        for(let page=0;page<pages;page++)if(proofVerified.physicalPages.digestAt(page)!==verified.physicalPages.digestAt(page))
          fail("summary proof page mismatch");
        // Compare the shape to the same authenticated bytes, not a second
        // unauthenticated read of the file.
        const expected=Buffer.allocUnsafe(pages*32+shapeBytes);
        for(let page=0;page<pages;page++)expected.write(verified.physicalPages.digestAt(page),page*32,32,"hex");
        Buffer.from(handoffBits).copy(expected,pages*32);
        if(occurrences!==proof.occurrences||shaBytes(expected)!==proof.directoryHash)fail("summary proof shape mismatch");
      }
    }
    if(!sameFile(initial,fstatSync(fd,{bigint:true})))fail("summary file changed during opening");
    const count=descriptor.records;
    function isHandoff(sequence){
      const ordinal=sequence-1;
      return natural(ordinal)&&ordinal<count&&(handoffBits[ordinal>>>3]&(1<<(ordinal&7)))!==0;
    }
    function popcount(byte){
      byte-=byte>>>1&0x55;byte=(byte&0x33)+(byte>>>2&0x33);return (byte+(byte>>>4))&15;
    }
    let handoffCount=0;
    for(const byte of handoffBits)handoffCount+=popcount(byte);
    const kindGroups=Object.fromEntries(["task","handoff"].map(kind=>{
      const handoff=kind==="handoff";
      return [kind,Object.freeze({size:handoff?handoffCount:count-handoffCount,
        has:sequence=>natural(sequence)&&sequence>=1&&sequence<=count&&isHandoff(sequence)===handoff,
        *[Symbol.iterator](){
          for(let i=0;i<handoffBits.length;i++){
            let byte=handoff?handoffBits[i]:~handoffBits[i]&255;
            if(i===handoffBits.length-1&&count%8)byte&=(1<<(count%8))-1;
            while(byte){
              const bit=31-Math.clz32(byte&-byte);yield i*8+bit+1;byte&=byte-1;
            }
          }
        }})];
    }));
    const shape=Object.freeze({records:count,occurrences,handoffBytes:handoffBits.byteLength,isHandoff,
      kind:kind=>Object.hasOwn(kindGroups,kind)?kindGroups[kind]:emptyNativePostingGroup});
    // The independently checked publication directory or the full scan
    // supplies exactly the same physical page reader.
    proofVerified=undefined;
    const cache=new Map(),budget=2*1024*1024;
    let used=0,reads=0,hits=0,batches=0;
    function at(ordinal){
      if(fd===undefined)fail("closed summary pages");
      if(!natural(ordinal)||ordinal>=descriptor.records)return undefined;
      const page=Math.floor(ordinal/pageSize);
      let cached=cache.get(page);
      if(cached){cache.delete(page);cache.set(page,cached);hits++;}
      else{
        const row=readVerifiedNativeObjectPage(fd,base,verified,ordinal);
        // A cached page is immutable, just like its checked file.
        for(const summary of row.objects){
          if(Array.isArray(summary.functions))Object.freeze(summary.functions);
          Object.freeze(summary);
        }
        cached={objects:Object.freeze(row.objects),bytes:row.rawBytes};reads++;
        while(cache.size&&(used+cached.bytes>budget||cache.size>=8)){
          const first=cache.keys().next().value;used-=cache.get(first).bytes;cache.delete(first);
        }
        cache.set(page,cached);used+=cached.bytes;
      }
      return cached.objects[ordinal%pageSize];
    }
    function getMany(ordinals){
      if(fd===undefined)fail("closed summary pages");
      if(ordinals.length<8)return ordinals.map(at);
      if(ordinals.length>65536){
        const result=[];
        for(let start=0;start<ordinals.length;start+=65536)
          for(const row of getMany(ordinals.slice(start,start+65536)))result.push(row);
        return result;
      }
      batches++;
      // Sort positions, not decoded rows. One verified decode per
      // requested page, even for a deliberately interleaved query.
      const result=new Array(ordinals.length).fill(undefined),order=[];
      for(let i=0;i<ordinals.length;i++)if(natural(ordinals[i])&&ordinals[i]<descriptor.records)order.push(i);
      order.sort((a,b)=>ordinals[a]-ordinals[b]);
      for(let i=0;i<order.length;){
        const ordinal=ordinals[order[i]],page=Math.floor(ordinal/pageSize);
        at(ordinal);const rows=cache.get(page).objects;
        do{
          const position=order[i++];result[position]=rows[ordinals[position]%pageSize];
        }while(i<order.length&&Math.floor(ordinals[order[i]]/pageSize)===page);
      }
      return result;
    }
    const reader=Object.freeze({length:descriptor.records,at,getMany,shape,pageSize,
      ...(historyValidation?{historyValidation}:{}),
      pageDigest:page=>verified.physicalPages.digestAt(page),
      *[Symbol.iterator](){
        for(let i=0;i<descriptor.records;i+=pageSize){
          at(i);const rows=cache.get(Math.floor(i/pageSize)).objects;
          yield* rows;
        }
      },
      stats:()=>({records:descriptor.records,fileBytes:descriptor.bytes,pages:verified.physicalPages.length,
        cachedPages:cache.size,cachedBytes:used,reads,hits,batches,shapeBytes:shape.handoffBytes,
        verificationBytes:verified.physicalPages.allocatedBytes,
        authenticated:!!proof,openingBytes,openingDecodedRows:checkedRows}),
      close(){if(fd!==undefined){closeSync(fd);fd=undefined;}cache.clear();used=0;}
    });
    const result={reader,prefix,kinds,keys,selectionProjection};
    // Do not retain verification scratch through reader closures.
    prefix=kinds=keys=selectionProjection=undefined;return result;
  }catch(error){if(fd!==undefined)closeSync(fd);throw error;}
}
function pagedCatalogIdentity(sections,primary,summaries){return hashObject([pagedCatalogSchema,sections,primary,summaries]);}
const authenticatedCatalogIdentity=(sections,primary,summaries,postings)=>
  postings?hashObject([selectionCatalogSchema,sections,primary,summaries,postings]):
    hashObject([authenticatedCatalogSchema,sections,primary??null,summaries??null]);
function openSharedMemoryIndex(file,descriptor,{verifyAll=false,history,nativeBatch=false}={}){
  const sections=descriptor?.sections,sharedSelections=descriptor?.schema===selectionCatalogSchema,
    authenticated=descriptor?.schema===authenticatedCatalogSchema||sharedSelections,
    summaryDescriptor=descriptor?.summaries,primaryDescriptor=descriptor?.primary,selectionDescriptor=descriptor?.postings,
    paged=descriptor?.schema===pagedCatalogSchema||authenticated&&summaryDescriptor!==undefined,
    body=section=>authenticated?section?.content:section,
    validSection=(section,schema,width)=>natural(section?.bytes)&&
      (!authenticated||section.schema===authenticatedKeySchema)&&body(section)?.schema===schema&&
      (width===undefined||body(section).width===width),
    openSection=(section,options)=>authenticated?
      openAuthenticatedKeyIndex(file,section,{...options,verifyAll,nativeBatch}):openNativeSharedProgramIndex(file,section,{...options,nativeBatch});
  if(![catalogSchema,pagedCatalogSchema,authenticatedCatalogSchema,selectionCatalogSchema].includes(descriptor?.schema)||
    (sharedSelections?selectionDescriptor?.schema!==selectionSchema||!natural(selectionDescriptor.bytes)||
      !paged||selectionDescriptor.records!==summaryDescriptor.records:selectionDescriptor!==undefined)||
    !Array.isArray(sections)||sections.length!==2||sections.some((section,i)=>!validSection(section,tupleSchema,i+2))||
    (paged?!validSection(primaryDescriptor,sharedSchema)||primaryDescriptor.objects!==summaryDescriptor?.records||
      authenticated&&!summaryDescriptor?.proof:
      summaryDescriptor!==undefined||primaryDescriptor!==undefined)||
    descriptor.digest!==(authenticated?authenticatedCatalogIdentity(sections,primaryDescriptor,summaryDescriptor,selectionDescriptor):
      paged?pagedCatalogIdentity(sections,primaryDescriptor,summaryDescriptor):catalogIdentity(sections))||
    descriptor.bytes!==sections.reduce((n,s)=>n+s.bytes,0)+(paged?summaryDescriptor?.bytes+primaryDescriptor.bytes:0)+(selectionDescriptor?.bytes??0))
    fail("invalid shared memory index descriptor");
  let whole,expressions,summaryPages,identities,positions,prefix,kinds,selections,selectionProjection;
  try{
    if(paged){
      const base=sections[0].bytes+sections[1].bytes,
        opened=openSharedSummaryPages(file,summaryDescriptor,base+primaryDescriptor.bytes,descriptor.bytes,
          {verifyAll:!authenticated||verifyAll,collectSelections:sharedSelections&&verifyAll,history});
      summaryPages=opened.reader;prefix=opened.prefix;kinds=opened.kinds;
      selectionProjection=opened.selectionProjection;opened.selectionProjection=undefined;
      // Verify that the sorted exact-key directory is a bijection to
      // the authenticated ordered summary rows. Temporary packed bytes
      // are discarded before the resident reader is returned.
      identities=openSection(primaryDescriptor,{fileBytes:descriptor.bytes,sectionOffset:base,
        validateKey(buffer,at,ordinal){
          if(buffer.compare(opened.keys,ordinal*32,ordinal*32+32,at,at+32)!==0)
            fail("primary key differs from summary identity");
        }});
      if(identities.metadata!==null)fail("invalid primary key metadata");
      opened.keys=opened.prefix=opened.kinds=undefined;
    }
    function validateFragment(tuple,ordinal,metadata){
      if(!prefix){
        if(!Array.isArray(metadata?.summaries))fail("invalid memory summaries");
        prefix=new Float64Array(metadata.summaries.length+1);
        for(let i=0;i<metadata.summaries.length;i++){
          const count=metadata.summaries[i].goalCount??metadata.summaries[i].operationCount;
          if(!natural(count)||!natural(prefix[i]+count))fail("invalid fragment occurrence count");
          prefix[i+1]=prefix[i]+count;
        }
      }
      if(!positions){
        const total=prefix[prefix.length-1];
        positions=total<=0xffffffff?new Uint32Array(sections[0].objects):new Float64Array(sections[0].objects);
      }
      const [sequence,slot]=tuple;
      if(sequence<1||sequence>=prefix.length||slot<0||slot>=prefix[sequence]-prefix[sequence-1])
        fail("invalid shared fragment location");
      positions[ordinal]=prefix[sequence-1]+slot;
    }
    whole=openSection(sections[0],{fileBytes:descriptor.bytes,validateTuple:validateFragment});
    if(positions)for(let i=1;i<positions.length;i++)
      if(positions[i]<=positions[i-1])fail("invalid shared fragment ownership order");
    positions=undefined;
    const metadata=whole.metadata,summaries=paged?summaryPages:metadata?.summaries;
    if(paged?Object.hasOwn(metadata,"summaries"):!Array.isArray(summaries))fail("invalid shared memory summaries");
    expressions=openSection(sections[1],{fileBytes:descriptor.bytes,sectionOffset:sections[0].bytes,
      validateTuple(tuple){
        const [sequence,slot,node]=tuple,summary=paged?undefined:summaries[sequence-1],
          valid=paged?sequence>=1&&sequence<prefix.length&&kinds[sequence-1]!==0:["task","handoff"].includes(summary?.kind),
          count=paged&&valid?prefix[sequence]-prefix[sequence-1]:summary?.goalCount??summary?.operationCount;
        if(sequence<1||!valid||node<0||!(slot===-1||slot>=0&&slot<count))
          fail("invalid shared expression location");
      }});
    prefix=kinds=undefined;
    if(expressions.metadata!==null)fail("invalid expression catalog metadata");
    if(sharedSelections){
      selections=openSharedSelections(file,selectionDescriptor,descriptor.bytes-selectionDescriptor.bytes,
        descriptor.bytes,selectionProjection,{nativeBatch});
      selectionProjection?.clear();selectionProjection=undefined;
    }
    return {metadata:paged?{...metadata,summaries}:metadata,
      readers:{fragments:whole.reader,expressions:expressions.reader,...(paged?{summaries:summaryPages,identities:identities.reader}:{}),
        ...(selections?{selections}:{})},
      reader:{close(){whole.reader.close();expressions.reader.close();summaryPages?.close();identities?.reader.close();selections?.close();}}};
  }catch(error){
    whole?.reader.close();expressions?.reader.close();summaryPages?.close();identities?.reader.close();selections?.close();
    selectionProjection?.clear();throw error;
  }
}
export function createNativeSharedMemoryIndexCodec(directory,{minObjects=32768,authenticatedPages=false,history}={}){
  if(!natural(minObjects)||minObjects<1)fail("invalid shared memory index threshold");
  if(history&&(!hash(history.projectIdentity)||typeof history.revisionHash!=="function"||typeof history.recordHash!=="function"))
    fail("invalid shared summary history authority");
  return Object.freeze({
    stage(raw,revision){
      // Every location has a 64-character key. Small snapshots cannot
      // reach the file threshold; avoid a second JSON parse for them.
      if(raw.length<minObjects*64)return undefined;
      const snapshot=JSON.parse(raw.toString("utf8")),fragments=snapshot.fragments,expressions=fragments?.expressions;
      if(!Array.isArray(fragments?.locations)||!Array.isArray(expressions?.locations))fail("invalid memory index snapshot");
      if(fragments.locations.length+expressions.locations.length<minObjects)return undefined;
      const first=encodeTupleSection(fragments.locations,{summaries:snapshot.summaries,
        fragments:{stats:fragments.stats,expressions:{stats:expressions.stats}}},2),
        second=encodeTupleSection(expressions.locations,null,3),sections=[first.descriptor,second.descriptor],
        descriptor={schema:catalogSchema,digest:catalogIdentity(sections),bytes:first.bytes.length+second.bytes.length,sections};
      return stageSharedAttachment(directory,revision,descriptor,[first.bytes,second.bytes],file=>openSharedMemoryIndex(file,descriptor));
    },
    stageDirect(snapshot,revision,{acceptAttachment}={}){
      const {summaries,fragments,expressions,primary,pagedSummaries=false,summaryPageSize=nativeObjectPageSize,
        sharedSelections=false}=snapshot,
        first=fragments.locations,second=expressions.locations;
      if(pagedSummaries&&primary?.count!==summaries.length)fail("invalid paged primary source");
      if(sharedSelections&&(!authenticatedPages||!pagedSummaries))fail("shared selections require authenticated primary pages");
      if(first.count+second.count+(pagedSummaries?primary.count:0)<minObjects)return undefined;
      const meta={...(pagedSummaries?{}:{summaries}),fragments:{stats:fragments.stats,expressions:{stats:expressions.stats}}},
        temporary=path.join(directory,".stage-index-"+randomUUID());
      let fd,discarded=false,selectionProjection;
      const discard=()=>{
        if(discarded)return;
        try{unlinkSync(temporary);}catch(error){if(error.code!=="ENOENT")throw error;}
        discarded=true;
      };
      try{
        fd=openSync(temporary,"wx",0o600);
        const write=bytes=>writeFileSync(fd,bytes),
          a=streamTupleSection(first,meta,write,authenticatedPages),b=streamTupleSection(second,null,write,authenticatedPages),
          sections=[a.descriptor,b.descriptor],base=a.descriptor.bytes+b.descriptor.bytes;
        let summaryBytes=0,summaryDescriptor,summaryMetrics,primaryDescriptor,selectionDescriptor;
        if(pagedSummaries){
          primaryDescriptor=streamKeySection(primary,write,authenticatedPages);
          let emitted=0,occurrences=0,latestRevision=0;
          selectionProjection=sharedSelections?createSelectionProjection():undefined;
          const handoffs=authenticatedPages?Buffer.alloc(Math.ceil(summaries.length/8)):undefined,
            summaryBase=base+primaryDescriptor.bytes;
          const written=writeNativeObjectRecordStream(fd,{schema:summarySchema,kind:"agent-memory",revision,
            payload:{schema:summarySchema}},summaries.length,function*(){
            for(const row of summaries){
              if(handoffs){
                const count=row?.goalCount??row?.operationCount;
                if(!["task","handoff"].includes(row?.kind)||!natural(count)||!natural(occurrences+count)||!hash(row.id))
                  fail("invalid streamed summary shape");
                occurrences+=count;
                if(row.kind==="handoff")handoffs[emitted>>>3]|=1<<(emitted&7);
              }
              if(history)latestRevision=Math.max(latestRevision,row.revision);
              selectionProjection?.append(row);
              summaryBytes+=Buffer.byteLength(JSON.stringify(row))+(emitted++?1:0);yield row;
            }
          },{base:summaryBase,pageSize:summaryPageSize,authenticate:authenticatedPages});
          summaryMetrics=written.metrics;
          let proof,storedBytes=written.metrics.storedBytes;
          if(written.proof){
            const directory=Buffer.concat([written.proof.pageDigests,handoffs]);
            proof={contentBytes:storedBytes,headerHash:written.proof.headerHash,directoryHash:shaBytes(directory),occurrences,
              ...(history?{validation:summaryHistoryCertificate(history,latestRevision)}:{})};
            writeExact(fd,directory,summaryBase+storedBytes);storedBytes+=directory.length;
          }
          summaryDescriptor={schema:summarySchema,revision,records:summaries.length,bytes:storedBytes,
            recordHash:written.entry.recordHash,...(proof?{proof}:{}),
            ...(summaryPageSize!==nativeObjectPageSize?{pageSize:summaryPageSize}:{})};
        }
        const primaryBytes=base+(primaryDescriptor?.bytes??0)+(summaryDescriptor?.bytes??0);
        if(selectionProjection){
          selectionDescriptor=writeSharedSelections(fd,primaryBytes,selectionProjection);
          selectionProjection.clear();selectionProjection=undefined;
        }
        const describe=()=>({schema:selectionDescriptor?selectionCatalogSchema:
            authenticatedPages?authenticatedCatalogSchema:pagedSummaries?pagedCatalogSchema:catalogSchema,
          digest:authenticatedPages?authenticatedCatalogIdentity(sections,primaryDescriptor,summaryDescriptor,selectionDescriptor):
            pagedSummaries?pagedCatalogIdentity(sections,primaryDescriptor,summaryDescriptor):catalogIdentity(sections),
          bytes:primaryBytes+(selectionDescriptor?.bytes??0),sections,
          ...(pagedSummaries?{primary:primaryDescriptor,summaries:summaryDescriptor}:{}),
          ...(selectionDescriptor?{postings:selectionDescriptor}:{})}),
          rawBytes=Buffer.byteLength(JSON.stringify({summaries:pagedSummaries?[]:summaries,fragments:{stats:fragments.stats,locations:[],
            expressions:{stats:expressions.stats,locations:[]}}}))+a.jsonBytes+b.jsonBytes+summaryBytes;
        let descriptor=describe(),selectionOmittedBytes=0;
        // Sharing the secondary projection must not sacrifice an already
        // economical primary catalog. Discard only the optional section
        // using the recovery protocol's exact admission calculation.
        if(selectionDescriptor&&acceptAttachment&&!acceptAttachment({descriptor,bytes:descriptor.bytes,rawBytes})){
          selectionOmittedBytes=selectionDescriptor.bytes;selectionDescriptor=undefined;
          ftruncateSync(fd,primaryBytes);descriptor=describe();
        }
        fsyncSync(fd);closeSync(fd);fd=undefined;
        return {descriptor,bytes:descriptor.bytes,rawBytes,discard,
          metrics:{streamed:true,objects:first.count+second.count,
            mergedObjects:first.sharedObjects+second.sharedObjects,sortedObjects:first.tailObjects+second.tailObjects,
            outputBufferBytes:Math.max(a.bufferBytes,b.bufferBytes,selectionDescriptor?nativeVerifiedBlockBytes:0),
            ...(selectionDescriptor?{selectionGroups:selectionDescriptor.directory.objects,
              selectionValues:selectionDescriptor.values.count,selectionBytes:selectionDescriptor.bytes}:{}),
            ...(selectionOmittedBytes?{selectionOmittedBytes}:{}),
            ...(summaryMetrics?{summaryPages:summaryMetrics.pages,summaryRecords:summaryMetrics.records,
              summaryBytes:summaryMetrics.storedBytes,peakSummaryPageRecords:summaryMetrics.peakPageRecords,
              summaryPageSize,
              primaryObjects:primary.count,primaryMerged:primary.sharedObjects,primarySorted:primary.tailObjects}:{})},
          publish({adopt=false}={}){
            // Keep the independently verified descriptor open when the
            // caller is about to adopt this exact immutable generation.
            // Linking the file changes its name/link count, not the bytes.
            let opened=openSharedMemoryIndex(temporary,descriptor,{verifyAll:true,history});
            try{
              const file=path.join(directory,fileName(revision,descriptor.digest));
              try{linkSync(temporary,file);}
              catch(error){
                if(error.code!=="EEXIST")throw error;
                const existing=openSharedMemoryIndex(file,descriptor,{verifyAll:true,history});
                opened.reader.close();opened=existing;
              }
              syncDirectory(directory);discard();
              if(adopt){const result=opened;opened=undefined;return result;}
            }finally{opened?.reader.close();}
          }};
      }catch(error){
        if(fd!==undefined)closeSync(fd);
        selectionProjection?.clear();discard();throw error;
      }
    },
    open(descriptor,revision,options){
      if(!hash(descriptor?.digest)||!natural(revision))fail("invalid shared memory checkpoint");
      return openSharedMemoryIndex(path.join(directory,fileName(revision,descriptor.digest)),descriptor,{...options,history});
    }
  });
}
