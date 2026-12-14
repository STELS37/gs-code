// Read-only GGUF v2/v3 index and bounded tensor access. No dependency on a
// particular inference engine, model registry, or quantization toolchain.
import {openSync,closeSync,fstatSync,readSync} from "node:fs";
import {nativeTensorGGMLType,createNativeTensorGGMLWeights,readNativeTensorGGMLColumn} from "./native-tensor-packed.mjs";
const fail=m=>{throw new Error("GS GGUF: "+m);};
const schema="gs-code/native-gguf-v1";
const integer=(x,what)=>{
  const n=typeof x==="bigint"?Number(x):x;
  if(!Number.isSafeInteger(n)||n<0)fail("invalid "+what);
  return n;
};
const product=(a,what)=>a.reduce((p,v)=>integer(p*v,what),1);
function readExact(fd,buffer,position){
  let at=0;while(at<buffer.length){const n=readSync(fd,buffer,at,buffer.length-at,position+at);if(!n)fail("unexpected end of file");at+=n;}
  return buffer;
}
function cursor(fd,size){
  const buffer=Buffer.allocUnsafe(Math.min(size,65536));let base=-1,end=-1,p=0;
  function seek(n){if(!Number.isSafeInteger(n)||n<0||n>size)fail("invalid file position");p=n;}
  function take(n){
    const next=p+integer(n,"read length");
    if(!Number.isSafeInteger(next)||next>size)fail("truncated metadata");
    let value;
    if(n>buffer.length)value=readExact(fd,Buffer.allocUnsafe(n),p);
    else{
      if(p<base||next>end){base=p;end=p+Math.min(buffer.length,size-p);readExact(fd,buffer.subarray(0,end-base),p);}
      value=buffer.subarray(p-base,next-base);
    }
    p=next;return value;
  }
  const u32=()=>take(4).readUInt32LE(),u64=()=>integer(take(8).readBigUInt64LE(),"uint64");
  const string=()=>{const n=u64();return take(n).toString("utf8");};
  const skip=n=>seek(p+n);
  return {take,u32,u64,string,skip,get position(){return p;},size};
}
const scalarBytes=Object.freeze({0:1,1:1,2:2,3:2,4:4,5:4,6:4,7:1,10:8,11:8,12:8});
function scalar(c,type){
  const b=c.take(scalarBytes[type]);
  switch(type){
    case 0:return b.readUInt8();
    case 1:return b.readInt8();
    case 2:return b.readUInt16LE();
    case 3:return b.readInt16LE();
    case 4:return b.readUInt32LE();
    case 5:return b.readInt32LE();
    case 6:return b.readFloatLE();
    case 7:{const v=b[0];if(v>1)fail("invalid boolean");return Boolean(v);}
    case 10:case 11:{const v=type===10?b.readBigUInt64LE():b.readBigInt64LE();return v>=BigInt(Number.MIN_SAFE_INTEGER)&&v<=BigInt(Number.MAX_SAFE_INTEGER)?Number(v):v.toString();}
    case 12:return b.readDoubleLE();
    default:fail("unsupported metadata value type "+type);
  }
}
function metadataValue(c,type,includeTokenizer,key){
  if(type===8)return c.string();
  if(type!==9){
    if(!Object.hasOwn(scalarBytes,type))fail("unsupported metadata value type "+type);
    return scalar(c,type);
  }
  const itemType=c.u32(),count=c.u64();
  if(itemType!==8&&!Object.hasOwn(scalarBytes,itemType))fail("unsupported metadata array type "+itemType);
  // Large tokenizer tables are not needed for a tensor inventory. Skip their
  // bytes without retaining them. Small arrays remain available to adapters.
  const retain=count<=256||includeTokenizer&&key.startsWith("tokenizer.");
  if(itemType===8){
    if(count>Math.floor((c.size-c.position)/8))fail("truncated string array");
    if(retain)return Array.from({length:count},()=>c.string());
    for(let i=0;i<count;i++)c.skip(c.u64());
  }else{
    if(retain)return Array.from({length:count},()=>scalar(c,itemType));
    c.skip(product([count,scalarBytes[itemType]],"metadata array bytes"));
  }
  return Object.freeze({arrayType:itemType,count,omitted:true});
}
function readShard(path,includeTokenizer){
  const fd=openSync(path,"r");
  try{
    const stat=fstatSync(fd);if(!stat.isFile())fail("expected a regular file");
    const c=cursor(fd,integer(stat.size,"file size"));
    if(c.take(4).toString("ascii")!=="GGUF")fail("invalid magic");
    const version=c.u32();if(version!==2&&version!==3)fail("unsupported version "+version);
    const tensorCount=c.u64(),metadataCount=c.u64(),metadata=Object.create(null),tensors=[];
    if(metadataCount>Math.floor((stat.size-c.position)/13))fail("invalid metadata count");
    for(let i=0;i<metadataCount;i++){
      const key=c.string(),type=c.u32();
      if(Object.hasOwn(metadata,key))fail("duplicate metadata key "+key);
      metadata[key]=metadataValue(c,type,includeTokenizer,key);
    }
    if(tensorCount>Math.floor((stat.size-c.position)/24))fail("invalid tensor count");
    const names=new Set(),alignment=metadata["general.alignment"]??32;
    if(!Number.isSafeInteger(alignment)||alignment<=0||alignment>2**31||(BigInt(alignment)&BigInt(alignment-1))!==0n)fail("invalid alignment");
    for(let i=0;i<tensorCount;i++){
      const name=c.string(),rank=c.u32();
      if(!name||names.has(name)||rank<1||rank>4)fail("invalid tensor name or rank");
      names.add(name);
      const dimensions=Array.from({length:rank},()=>c.u64());
      if(dimensions.some(d=>!d))fail("zero tensor dimension");
      const type=c.u32(),offset=c.u64(),layout=nativeTensorGGMLType(type);
      if(offset%alignment)fail("misaligned tensor "+name);
      if(layout&&dimensions[0]%layout.elements)fail("invalid quantized row width "+name);
      const elements=product(dimensions,"tensor elements");
      const bytes=layout?product([elements/layout.elements,layout.bytes],"tensor bytes"):null;
      tensors.push({name,dimensions:Object.freeze(dimensions),type,format:layout?.format??"unsupported:"+type,elements,bytes,offset});
    }
    const dataOffset=Math.ceil(c.position/alignment)*alignment;
    if(dataOffset>stat.size)fail("truncated alignment padding");
    const sorted=[...tensors].sort((a,b)=>a.offset-b.offset);
    for(let i=0;i<sorted.length;i++){
      const t=sorted[i],limit=sorted[i+1]?.offset??stat.size-dataOffset;
      if(t.offset>=limit||limit>stat.size-dataOffset||t.bytes!==null&&t.bytes>limit-t.offset)fail("overlapping or truncated tensor "+t.name);
    }
    return {fd,path,stat,version,alignment,dataOffset,metadata:Object.freeze(metadata),tensors};
  }catch(e){closeSync(fd);throw e;}
}
// Split models are opened as a checked collection. For conventional split
// filenames a first-shard path is enough; the actual metadata is verified.
export function openNativeGGUF(paths,{includeTokenizer=false}={}){
  if(typeof paths==="string"){
    const match=paths.match(/-(\d{5})-of-(\d{5})\.gguf$/i);
    if(match&&Number(match[2])>1){
      const count=Number(match[2]),prefix=paths.slice(0,-match[0].length),suffix=match[2];
      paths=Array.from({length:count},(_,i)=>prefix+"-"+String(i+1).padStart(5,"0")+"-of-"+suffix+".gguf");
    }else paths=[paths];
  }
  if(!Array.isArray(paths)||!paths.length||new Set(paths).size!==paths.length||paths.some(p=>typeof p!=="string"||!p))fail("expected distinct GGUF paths");
  const shards=[],lookup=new Map();let closed=false;
  try{
    for(const path of paths)shards.push(readShard(path,includeTokenizer));
    const count=shards[0].metadata["split.count"]??1;
    if(count!==shards.length)fail("incomplete split model");
    const numbers=new Set();
    for(let i=0;i<shards.length;i++){
      const s=shards[i],number=s.metadata["split.no"]??0;
      if((s.metadata["split.count"]??1)!==count||!Number.isSafeInteger(number)||number<0||number>=count||numbers.has(number))fail("inconsistent split metadata");
      numbers.add(number);
    }
    shards.sort((a,b)=>(a.metadata["split.no"]??0)-(b.metadata["split.no"]??0));
    const metadata=shards[0].metadata;
    for(let i=0;i<shards.length;i++){
      const s=shards[i],expected=s.metadata["split.tensors.count"];
      if(s.metadata["general.architecture"]!==undefined&&s.metadata["general.architecture"]!==metadata["general.architecture"]||
        expected!==undefined&&expected!==metadata["split.tensors.count"])fail("inconsistent model metadata across shards");
      for(const t of s.tensors){
        if(lookup.has(t.name))fail("duplicate tensor "+t.name);
        const descriptor=Object.freeze({...t,shard:i,position:s.dataOffset+t.offset});
        lookup.set(t.name,descriptor);
      }
    }
    if(metadata["split.tensors.count"]!==undefined&&metadata["split.tensors.count"]!==lookup.size)fail("split tensor count mismatch");
    function assertUnchanged(){
      if(closed)fail("model is closed");
      for(const s of shards){
        const now=fstatSync(s.fd);
        if(now.size!==s.stat.size||now.mtimeMs!==s.stat.mtimeMs||now.ctimeMs!==s.stat.ctimeMs)fail("model file changed");
      }
    }
    function tensor(name){
      if(closed)fail("model is closed");
      const t=lookup.get(name);if(!t)fail("unknown tensor "+name);
      if(t.bytes===null)fail("unsupported tensor format "+t.format);
      return t;
    }
    function bytes(t,offset,length){
      if(closed)fail("model is closed");
      const end=integer(offset+length,"tensor read end");
      if(offset<0||length<0||end>t.bytes)fail("tensor read out of bounds");
      const s=shards[t.shard],now=fstatSync(s.fd);
      if(now.size!==s.stat.size||now.mtimeMs!==s.stat.mtimeMs||now.ctimeMs!==s.stat.ctimeMs)fail("model file changed");
      return readExact(s.fd,Buffer.allocUnsafe(length),t.position+offset);
    }
    function matrix(name,{slice=[]}={}){
      const t=tensor(name),[k,n=1,...outer]=t.dimensions;
      if(!Array.isArray(slice)||slice.length!==outer.length||slice.some((x,i)=>!Number.isSafeInteger(x)||x<0||x>=outer[i]))fail("invalid matrix slice for "+name);
      let index=0,stride=1;
      for(let i=0;i<outer.length;i++){index+=slice[i]*stride;stride*=outer[i];}
      const layout=nativeTensorGGMLType(t.type),length=k/layout.elements*layout.bytes*n;
      return createNativeTensorGGMLWeights(bytes(t,index*length,length),{shape:[k,n],format:t.format});
    }
    function row(name,column,{slice=[]}={}){
      const t=tensor(name),[k,n=1,...outer]=t.dimensions;
      if(!Number.isSafeInteger(column)||column<0||column>=n||!Array.isArray(slice)||slice.length!==outer.length||slice.some((x,i)=>!Number.isSafeInteger(x)||x<0||x>=outer[i]))fail("invalid row or slice");
      let index=0,stride=1;
      for(let i=0;i<outer.length;i++){index+=slice[i]*stride;stride*=outer[i];}
      const layout=nativeTensorGGMLType(t.type),length=k/layout.elements*layout.bytes;
      return readNativeTensorGGMLColumn(createNativeTensorGGMLWeights(bytes(t,(index*n+column)*length,length),{shape:[k,1],format:t.format}),0);
    }
    const descriptors=Object.freeze([...lookup.values()]);
    const formats=Object.create(null);
    for(const t of descriptors)formats[t.format]=(formats[t.format]??0)+1;
    return Object.freeze({schema,metadata,tensors:descriptors,
      describe(){return {schema,architecture:metadata["general.architecture"]??null,name:metadata["general.name"]??null,
        shards:shards.map(s=>({path:s.path,version:s.version,bytes:s.stat.size,tensors:s.tensors.length})),
        fileBytes:shards.reduce((sum,s)=>sum+s.stat.size,0),tensorCount:descriptors.length,formats,
        supportedTensorCount:descriptors.filter(t=>t.bytes!==null).length,
        metadata:Object.fromEntries(Object.entries(metadata).filter(([k])=>!k.startsWith("tokenizer.")))};},
      matrix,row,assertUnchanged,close(){if(!closed){closed=true;for(const s of shards)closeSync(s.fd);}}});
  }catch(e){for(const s of shards)closeSync(s.fd);throw e;}
}

// Read-through placement of immutable source matrices. Byte accounting
// covers compact payloads retained by this cache, not OS page cache.
export function createNativeGGUFMatrixCache(source,{capacityBytes=64*1024*1024}={}){
  if(!Number.isSafeInteger(capacityBytes)||capacityBytes<0)fail("invalid compact cache capacity");
  const descriptors=new Map(source.tensors.map(t=>[t.name,t])),entries=new Map(),contents=new Map();
  let residentBytes=0,peakResidentBytes=0,hits=0,misses=0,evictions=0,bypasses=0,readBytes=0,sharedBytes=0;
  function remove(key,evict){
    const item=entries.get(key);
    entries.delete(key);
    if(--item.refs===0){contents.delete(item.weight.identity);residentBytes-=item.weight.storageBytes;}
    if(evict)evictions++;
  }
  function get(name,{slice=[]}={}){
    source.assertUnchanged();
    const desc=descriptors.get(name);
    if(!desc||desc.bytes===null)fail("unknown or unsupported matrix "+name);
    const outer=desc.dimensions.slice(2);
    if(!Array.isArray(slice)||slice.length!==outer.length||slice.some((x,i)=>!Number.isSafeInteger(x)||x<0||x>=outer[i]))fail("invalid matrix slice");
    const key=JSON.stringify([name,slice]);
    if(entries.has(key)){
      const item=entries.get(key);entries.delete(key);entries.set(key,item);hits++;return item.weight;
    }
    misses++;
    const bytes=desc.bytes/outer.reduce((a,b)=>a*b,1);
    // Do not evict useful residents for an oversized, one-shot matrix.
    if(bytes<=capacityBytes)while(residentBytes+bytes>capacityBytes&&entries.size)remove(entries.keys().next().value,true);
    const weight=source.matrix(name,{slice});
    readBytes+=weight.storageBytes;
    if(weight.storageBytes!==bytes)fail("unexpected compact storage size");
    if(weight.storageBytes>capacityBytes){bypasses++;return weight;}
    let item=contents.get(weight.identity);
    if(item)sharedBytes+=weight.storageBytes;
    else{
      item={weight,refs:0};contents.set(weight.identity,item);
      residentBytes+=weight.storageBytes;peakResidentBytes=Math.max(peakResidentBytes,residentBytes);
    }
    item.refs++;entries.set(key,item);return item.weight;
  }
  function describe(){return {capacityBytes,residentBytes,peakResidentBytes,entries:entries.size,uniqueMatrices:contents.size,hits,misses,evictions,bypasses,
    readBytes,contentDeduplicatedBytes:sharedBytes,accounting:"Compact payloads retained by this cache; excludes live caller handles, temporary reads and OS page cache."};}
  return Object.freeze({get,describe,clear(){for(const key of entries.keys())remove(key,false);return describe();}});
}
