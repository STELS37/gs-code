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

export function encodeNativeProgramIndex(rows,locations,receiptByRevision){
  const hashes=Buffer.allocUnsafe(locations.size*32);
  let offset=0,ordinal=0;
  for(const [key,position] of locations){
    if(!hash(key)||nativeObjectOrdinal(position)!==ordinal++)fail("invalid location order");
    if(hashes.write(key,offset,32,"hex")!==32)fail("invalid object hash");
    offset+=32;
  }
  let count=0;
  const metadata=Buffer.from(JSON.stringify(rows.map((row,revision)=>{
    if(row.revision!==revision||!hash(row.root)||!hash(row.semanticHash)||
      !natural(row.objectCount)||row.objectStart!==count)fail("invalid revision metadata");
    count+=row.objectCount;
    const receipt=receiptByRevision.get(revision);
    return [row.objectCount,row.root,row.semanticHash===row.root?null:row.semanticHash,
      ...(receipt===undefined?[]:[receipt])];
  })),"utf8");
  if(count!==locations.size)fail("invalid location count");
  const header=Buffer.alloc(8);header.writeBigUInt64LE(BigInt(metadata.length));
  return Buffer.concat([header,metadata,hashes]);
}

// Restore one row at a time so the existing receipt validation and indexing
// code can replay the original ordered lifecycle, without a second copy of
// the full object-location map. Caller discards any partial state on error.
export function restoreNativeProgramIndex(raw,revision,indexRow){
  if(!Buffer.isBuffer(raw)||raw.length<8||!natural(revision))fail("invalid snapshot");
  const size=raw.readBigUInt64LE(0);
  if(size>BigInt(raw.length-8))fail("invalid metadata length");
  const start=8+Number(size),metadata=JSON.parse(raw.toString("utf8",8,start));
  if(!Array.isArray(metadata)||metadata.length!==revision+1||(raw.length-start)%32!==0)
    fail("invalid snapshot dimensions");
  let offset=start;
  for(let n=0;n<metadata.length;n++){
    const row=metadata[n];
    if(!Array.isArray(row)||row.length<3||row.length>4)fail("invalid revision row");
    const [count,root,semantic,receipt]=row;
    if(!natural(count)||count>(raw.length-offset)/32||!hash(root)||(semantic!==null&&!hash(semantic))||
      row.length===4&&(!receipt||typeof receipt!=="object"||Array.isArray(receipt)))fail("invalid revision row");
    const objects=new Set();
    for(let i=0;i<count;i++){
      const key=raw.toString("hex",offset,offset+32);offset+=32;
      if(objects.has(key))fail("duplicate object location");
      objects.add(key);
    }
    indexRow({root,semanticHash:semantic??root,...(receipt===undefined?{}:{receipt})},n,objects,true);
  }
  if(offset!==raw.length)fail("unused object locations");
}
