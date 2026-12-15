// Derived program graph index. The authoritative journal is unchanged.
// Hashes occupy exactly 32 bytes each; first-occurrence revisions follow
// from the row counts. Object bodies and secondary receipt indexes are not
// duplicated. The ordinary program journal validates the restored rows.
const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const natural=value=>Number.isSafeInteger(value)&&value>=0;
const fail=message=>{throw new Error("Native program index "+message);};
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
  let pages=[],verified=[],table=new Uint32Array(16),size=0;
  const scratch=Buffer.allocUnsafe(keySize);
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
    return (verified[pageOf(ordinal)][(ordinal%pageSize)>>>3]&(1<<(ordinal&7)))!==0?
      ordinal:nativeRecoveredLocation(ordinal);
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
    get size(){return size;},
    has(key){const slot=locate(key);return slot>=0&&table[slot]!==0;},
    get(key){
      const slot=locate(key),stored=slot<0?0:table[slot];
      return stored===0?undefined:position(stored-1);
    },
    set(key,value){
      if(!Number.isSafeInteger(value))fail("invalid location");
      const ordinal=nativeObjectOrdinal(value);
      const slot=locate(key);
      if(slot<0)fail("invalid object hash");
      if(table[slot]){
        if(table[slot]-1!==ordinal)fail("location identity changed");
        mark(ordinal,value>=0);return this;
      }
      if(ordinal!==size)fail("invalid location order");
      append(scratch,0,value>=0,slot);return this;
    },
    appendVerified(key){
      const slot=locate(key);
      if(slot<0)fail("invalid object hash");
      append(scratch,0,true,slot);
    },
    copyHashes(target){
      if(!Buffer.isBuffer(target)||target.length!==size*keySize)fail("invalid hash target");
      let at=0;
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
      for(let at=0;at<bytes.length;at+=keySize)append(bytes,at,false,locateBytes(bytes,at));
    },
    establish(ordinal){
      if(!natural(ordinal)||ordinal>=size)fail("invalid established ordinal");
      mark(ordinal,true);
    },
    *[Symbol.iterator](){
      for(let ordinal=0;ordinal<size;ordinal++){
        const at=offsetOf(ordinal);
        yield [pages[pageOf(ordinal)].toString("hex",at,at+keySize),position(ordinal)];
      }
    },
    stats(){
      const keyBytes=pages.reduce((n,p)=>n+p.byteLength,0),verificationBytes=verified.reduce((n,p)=>n+p.byteLength,0);
      return {format:"packed-sha256-ordinals",objects:size,keyBytes,slotBytes:table.byteLength,verificationBytes,
        allocatedBytes:keyBytes+table.byteLength+verificationBytes+scratch.byteLength};
    },
    clear(){pages=[];verified=[];table=new Uint32Array(16);size=0;}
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
      ...(names?[receipt??null,names]:receipt===undefined?[]:[receipt])];
  })),"utf8");
  if(count!==locations.size)fail("invalid location count");
  const header=Buffer.alloc(8);header.writeBigUInt64LE(BigInt(metadata.length));
  return Buffer.concat([header,metadata,hashes]);
}

// Restore one row at a time so the existing receipt validation and indexing
// code can replay the original ordered lifecycle, without a second copy of
// the full object-location map. Caller discards any partial state on error.
export function restoreNativeProgramIndex(raw,revision,indexRow,{packedRows=false}={}){
  if(!Buffer.isBuffer(raw)||raw.length<8||!natural(revision))fail("invalid snapshot");
  const size=raw.readBigUInt64LE(0);
  if(size>BigInt(raw.length-8))fail("invalid metadata length");
  const start=8+Number(size),metadata=JSON.parse(raw.toString("utf8",8,start));
  if(!Array.isArray(metadata)||metadata.length!==revision+1||(raw.length-start)%32!==0)
    fail("invalid snapshot dimensions");
  let offset=start;
  for(let n=0;n<metadata.length;n++){
    const row=metadata[n];
    if(!Array.isArray(row)||row.length<3||row.length>5)fail("invalid revision row");
    const [count,root,semantic,receipt,names]=row;
    if(!natural(count)||count>(raw.length-offset)/32||!hash(root)||(semantic!==null&&!hash(semantic))||
      row.length>=4&&!(row.length===5&&receipt===null)&&(!receipt||typeof receipt!=="object"||Array.isArray(receipt))||
      row.length===5&&(!Array.isArray(names)||!names.length||names.some((item,i)=>
        !Array.isArray(item)||item.length!==2||!natural(item[0])||item[0]>=count||
        i>0&&item[0]<=names[i-1][0]||typeof item[1]!=="string"||!item[1])))fail("invalid revision row");
    const functionNames=new Map();let objects;
    if(packedRows){
      objects=raw.subarray(offset,offset+count*32);
      for(const [ordinal,name] of names??[]){
        const at=offset+ordinal*32;functionNames.set(raw.toString("hex",at,at+32),name);
      }
      offset+=count*32;
    }else{
      objects=new Set();let named=0;
      for(let i=0;i<count;i++){
        const key=raw.toString("hex",offset,offset+32);offset+=32;
        if(objects.has(key))fail("duplicate object location");
        objects.add(key);
        if(names?.[named]?.[0]===i){functionNames.set(key,names[named][1]);named++;}
      }
    }
    indexRow({root,semanticHash:semantic??root,...(receipt==null?{}:{receipt})},n,objects,true,functionNames);
  }
  if(offset!==raw.length)fail("unused object locations");
}
