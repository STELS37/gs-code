// Exact observations of one immutable integer sequence. The interpreter
// owns when these operators are actually reached; this algebra owns only
// the facts needed to reuse their results. No old sequence is retained.
import {createHash} from "node:crypto";
import {nativeLazyOperators,nativeStrictOperators} from "./native-semantics.mjs";
import {isNativeSequence,nativeSequenceAt,visitNativeSequenceDifferences} from "./native-persistent-sequence.mjs";
import {nativeRecordValueObject,nativeGenericSequenceType,nativeSequenceElementType,nativeEqual,nativeCollectionLength,nativeCollectionAt} from "./native-values.mjs";

// Walk only structural value edges. An integer array is an opaque leaf;
// a recognized capability can terminate the descent at any depth.
// The iterator stack bounds temporary traversal memory by nesting depth.
export function visitNativeValueObjects(value,visit){
  if(!value||typeof value!=="object")return;
  const seen=new WeakSet(),stack=[];
  function enter(v){
    if(!v||typeof v!=="object"||seen.has(v))return;
    seen.add(v);
    if(visit(v)===false||isNativeSequence(v))return;
    const type=nativeGenericSequenceType(v),element=type?nativeSequenceElementType(type):undefined;
    // A homogeneous scalar collection cannot contain a structural
    // source capability. Its type proves that without visiting cells.
    if(element==="int"||element==="bool"||element==="text")return;
    const values=type?v.values:nativeRecordValueObject(v)?Object.values(v):undefined;
    if(values?.length)stack.push(values[Symbol.iterator]());
  }
  enter(value);
  while(stack.length){
    const next=stack.at(-1).next();
    if(next.done)stack.pop();else enter(next.value);
  }
}


export function createNativeSequenceObservations({maxBytes=64*1024,valueBytes,onCollapse,onCheck}={}){
  const bytes=valueBytes??(value=>typeof value==="bigint"?32+Math.ceil(value.toString(16).length/2):8);
  function create(){return {whole:false,length:undefined,points:new Map(),bytes:96};}
  function whole(trace,collapsed=false){
    if(trace.whole)return;
    trace.whole=true;trace.length=undefined;trace.points.clear();trace.bytes=96;
    if(collapsed)onCollapse?.();
  }
  function point(trace,index,value){
    if(trace.whole||trace.points.has(index))return;
    const size=48+(typeof index==="string"?2*index.length:0)+bytes(value,typeof maxBytes==="function"?maxBytes():maxBytes);
    if(trace.bytes+size>(typeof maxBytes==="function"?maxBytes():maxBytes)){whole(trace,true);return;}
    trace.points.set(index,value);trace.bytes+=size;
  }
  function merge(target,source){
    if(!target||!source||target.whole)return;
    if(source.whole){whole(target);return;}
    if(source.length!==undefined)target.length=source.length;
    for(const [index,value] of source.points){
      point(target,index,value);
      if(target.whole)break;
    }
  }
  function valid(trace,sequence){
    if(trace.whole||!isNativeSequence(sequence)&&!nativeGenericSequenceType(sequence))return false;
    if(trace.length!==undefined){
      onCheck?.();
      if(nativeCollectionLength(sequence)!==trace.length)return false;
    }
    for(const [index,value] of trace.points){
      onCheck?.();
      if(!nativeEqual(nativeCollectionAt(sequence,index),value))return false;
    }
    return true;
  }
  // The scalar evaluator can pass the exact result of the physical
  // lookup, including absence. Recording it does not read the cell again.
  function observePoint(trace,index,value){
    if(trace.whole)return "whole";
    if(Number.isSafeInteger(index)&&index>=0&&index<4294967295){
      point(trace,index,value);return trace.whole?"whole":index;
    }
  }
  function observeKey(trace,key,value){
    trace.keyed=true;point(trace,key,value);return trace.whole?"whole":key;
  }
  function observeLength(trace,length){
    if(trace.whole)return "whole";
    trace.length=length;return "length";
  }
  function observe(trace,sequence,op,values,pointValue=v=>v){
    if(trace.whole)return "whole";
    if((op==="ints_len"||op==="seq_len")&&values[0]===sequence)return observeLength(trace,nativeCollectionLength(sequence));
    if((op==="ints_get"||op==="seq_get")&&values[0]===sequence){
      const index=Number(values[1]);
      // Outside the representable domain, fallback is independent of
      // every possible revision. Inside it, absence is an exact fact.
      if(Number.isSafeInteger(index)&&index>=0&&index<4294967295){
        if(!trace.points.has(index))point(trace,index,pointValue(nativeCollectionAt(sequence,index)));
        return trace.whole?"whole":index;
      }
      return;
    }
    if(values.includes(sequence)){whole(trace);return "whole";}
  }
  return Object.freeze({create,whole,merge,valid,observe,observePoint,observeKey,observeLength});
}

// Lower the already expanded, total typed scalar graph once to
// positional continuations. This is a transitional host execution plan,
// not a second arithmetic language: strict/lazy operators are the
// generated GS semantic kernel. Collection reads preserve eager index
// and fallback evaluation and report the exact physical value once.
// The occurrence budget bounds expanded execution of shared subtrees;
// complex graphs remain on the ordinary evaluator.
export function compileNativeObservedTerm(root,parameters,resolveLeaf){
  const slots=new Map(parameters.map((p,i)=>[p.name,i])),plans=new Map();
  let work=0;
  function lower(e,depth=0){
    if(depth>128||++work>2048)return;
    if(plans.has(e))return plans.get(e);
    let run=resolveLeaf?.(e),cost=1;
    if(run){
      const plan={run,cost};plans.set(e,plan);return plan;
    }
    if(e.op==="literal"&&["int","bool"].includes(e.type)){
      const v=e.type==="int"?BigInt(e.value):e.value;run=()=>v;
    }else if(e.op==="var"&&slots.has(e.name)){
      const i=slots.get(e.name);run=state=>state[i];
    }else{
      const children=(e.args??[]).map(a=>lower(a,depth+1));
      if(children.some(p=>!p))return;
      cost+=children.reduce((n,p)=>n+p.cost,0);
      if(cost>4096)return;
      const [a,b,c]=children.map(p=>p.run);
      if(e.op==="ints_get"&&children.length===3){
        run=(s,observe)=>{
          const values=a(s,observe),index=Number(b(s,observe)),fallback=c(s,observe);
          if(observe?.get)return observe.get(values,index)??fallback;
          const value=nativeSequenceAt(values,index);
          observe?.point?.(values,index,value);
          return value??fallback;
        };
      }else if(e.op==="ints_len"&&children.length===1){
        run=(s,observe)=>{
          const values=a(s,observe),length=values.length;
          observe?.length?.(values,length);return BigInt(length);
        };
      }else if(nativeLazyOperators[e.op]&&children.length>=2){
        const selection=nativeLazyOperators[e.op];
        run=(s,observe)=>{
          const guard=a(s,observe),next=selection[guard?1:0];
          return next===0?guard:children[next].run(s,observe);
        };
      }else{
        const rule=nativeStrictOperators[e.op];
        if(!rule||!e.args.every(x=>["int","bool"].includes(x.type)))return;
        const fn=typeof rule==="function"?rule:rule[e.args[0].type];
        if(!fn||fn.length!==children.length)return;
        if(children.length===1)run=(s,observe)=>fn(a(s,observe));
        else if(children.length===2)run=(s,observe)=>fn(a(s,observe),b(s,observe));
        else return;
      }
    }
    const plan={run,cost};plans.set(e,plan);return plan;
  }
  return lower(root)?.run;
}

// The exact read law of a total positional scalar expression is the
// set of base reads it performs, including the guard of each lazy
// alternative. Arithmetic whose value never determines a read drops
// out. Intern complete tuples, not fingerprints, and retain the
// structural value of every index/guard/fallback that can affect a
// subsequent read. The compiled scalar operator table is the authority
// for strictness and branch selection.
export function createNativeObservedReadLaws(){
  const interned=new Map();
  function intern(tuple){
    const key=JSON.stringify(tuple);
    let id=interned.get(key);
    if(id===undefined){id=interned.size+1;interned.set(key,id);}
    return id;
  }
  const union=sets=>[...new Set(sets.flat())].sort((a,b)=>a-b);
  const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  return (roots,parameters,bindings,varyingSlot=1)=>{
    const slots=new Map(parameters.map((p,i)=>[p.name,i])),plans=new Map();
    let work=0;
    function lower(e,depth=0){
      if(depth>128||++work>4096)return;
      if(plans.has(e))return plans.get(e);
      let value,reads=[],varying=false,readVaries=false;
      if(e.op==="var"&&slots.has(e.name)){
        const at=slots.get(e.name);
        value=intern(["binding",e.type,bindings[at]]);varying=at===varyingSlot;
      }else if(e.op==="literal"&&["int","bool"].includes(e.type)){
        value=intern(["literal",e.type,e.type==="int"?String(BigInt(e.value)):e.value]);
      }else{
        const children=(e.args??[]).map(a=>lower(a,depth+1));
        if(children.some(p=>!p))return;
        const values=children.map(p=>p.value),effects=children.map(p=>p.reads),
          lazy=nativeLazyOperators[e.op],strict=nativeStrictOperators[e.op];
        varying=children.some(p=>p.varying);
        readVaries=children.some(p=>p.readVaries);
        if(e.op==="ints_get"&&children.length===3){
          reads=union([...effects,[intern(["point",values[0],values[1]])]]);
          readVaries||=children[0].varying||children[1].varying;
        }else if(e.op==="ints_len"&&children.length===1){
          reads=union([...effects,[intern(["length",values[0]])]]);
          readVaries||=children[0].varying;
        }else if(lazy&&children.length>=2){
          const branch=lazy.map(i=>i===0?[]:effects[i]);
          if(branch.some(v=>!v))return;
          const identical=same(branch[0],branch[1]);
          reads=identical?union([effects[0],branch[0]]):
            union([effects[0],[intern(["choice",values[0],...branch])]]);
          // The choice is irrelevant to observation when both
          // alternatives have the same exact read law.
          if(!identical)readVaries||=children[0].varying;
        }else if(strict&&e.args.every(x=>["int","bool"].includes(x.type))){
          const rule=typeof strict==="function"?strict:strict[e.args[0]?.type];
          if(!rule||rule.length!==children.length||children.length<1||children.length>2)return;
          reads=union(effects);
        }else return;
        value=intern(["value",e.op,e.type,values]);
      }
      const plan={value,reads,varying,readVaries};plans.set(e,plan);return plan;
    }
    const result=roots.map(e=>lower(e));
    if(result.some(p=>!p))return;
    return {key:intern(["read-law",union(result.map(p=>p.reads))]),
      varies:result.some(p=>p.readVaries)};
  };
}

// Compact hierarchical coverage of observed ordinal points. The
// exact leaves retain the ordinary read facts; internal nodes may
// coalesce intervals to bound memory. Coverage is a conservative
// invalidation witness only: a hit never establishes value equality.
function compactCoverage(ranges,limit){
  const sorted=ranges.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),merged=[];
  for(const [start,end] of sorted){
    if(start>=end)continue;
    const last=merged.at(-1);
    if(last&&start<=last[1])last[1]=Math.max(last[1],end);
    else merged.push([start,end]);
  }
  if(merged.length<=limit)return merged;
  const size=Math.ceil(merged.length/limit),result=[];
  for(let i=0;i<merged.length;i+=size)
    result.push([merged[i][0],merged[Math.min(i+size,merged.length)-1][1]]);
  return result;
}
export function nativeObservationCoverage(trace,limit=128){
  return {whole:trace.whole,length:trace.length,
    ranges:trace.whole?[]:compactCoverage([...trace.points.keys()].map(i=>[i,i+1]),limit)};
}
export function mergeNativeObservationCoverage(a,b,limit=128){
  if(!a)return b;
  if(!b)return a;
  const whole=a.whole||b.whole;
  return {whole,length:a.length??b.length,
    ranges:whole?[]:compactCoverage([...a.ranges,...b.ranges],limit)};
}
// Edits use old/new ordinal coordinates. A splice can change every
// following coordinate, including previously absent points. Keeping
// that suffix in the impact is conservative even across several edits
// or when later edits happen to restore the original values.
export function nativeObservationImpact(path){
  const ranges=[];
  for(const delta of path)for(const {at,next,remove,insert} of delta.edits){
    const start=Math.min(at,next??at);
    if(remove!==insert.length)ranges.push([start,4294967295]);
    else if(remove)ranges.push([start,Math.max(at+remove,(next??at)+insert.length)]);
  }
  return compactCoverage(ranges,Infinity);
}
// A derived immutable value may still have a live earlier root. Its
// shared storage proves unchanged intervals without an invented delta.
// If the exact difference is too large, use ordinary leaf observations.
export function nativeObservationDifferences(before,after,limit=4096,equal=(a,b)=>a===b){
  const end=Math.min(before.length,after.length),ranges=[];
  const complete=visitNativeSequenceDifferences(before,after,0,end,equal,index=>{
    ranges.push([index,index+1]);return ranges.length<limit;
  });
  if(!complete)return null;
  if(before.length!==after.length)ranges.push([end,4294967295]);
  return compactCoverage(ranges,Infinity);
}
export function nativeObservationPointAffected(index,impact){
  let lo=0,hi=impact.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(impact[mid][1]<=index)lo=mid+1;else hi=mid;}
  return lo<impact.length&&impact[lo][0]<=index;
}
export function nativeObservationIntersects(coverage,impact){
  if(coverage.whole)return true;
  const a=coverage.ranges,b=impact;
  // Sparse changes usually have many fewer intervals than a root's
  // read coverage. Binary search the ordered, disjoint coverage.
  for(const [start,end] of b){
    let lo=0,hi=a.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(a[mid][1]<=start)lo=mid+1;else hi=mid;}
    if(lo<a.length&&a[lo][0]<end)return true;
  }
  return false;
}

// Sealed numerical evidence: mutable typed buffers never escape this
// module. Hashes select equality candidates; exact structural/byte
// equality is required before sharing a payload. Only the demand
// scope owns retained payloads and their resource accounting.
const packedPayloads=new WeakMap();
function sealPayload(kind,data){
  const hash=createHash("sha256"),tokens=[];let bytes=128;
  const emit=token=>tokens.push(token);
  function flush(){if(tokens.length){hash.update(tokens.join(""));tokens.length=0;}}
  function visit(v){
    if(ArrayBuffer.isView(v)){
      const raw=Buffer.from(v.buffer,v.byteOffset,v.byteLength);
      emit("T"+v.constructor.name+":"+v.length+":");flush();hash.update(raw);
      bytes+=96+raw.length;return;
    }
    if(v!==null&&typeof v==="object"){
      if(Array.isArray(v)){
        emit("A"+v.length+":");bytes+=32+8*v.length;
        for(const item of v)visit(item);
      }else{
        const keys=Object.keys(v);
        emit("O"+keys.length+":");bytes+=32+16*keys.length;
        for(const k of keys){emit(JSON.stringify(k));visit(v[k]);}
      }
      return;
    }
    const token=typeof v==="bigint"?v.toString(16):String(v);
    emit(typeof v+":"+token.length+":"+token);
    bytes+=typeof v==="bigint"?32+Math.ceil(token.length/2):typeof v==="string"?32+2*token.length:8;
  }
  emit(kind+":");visit(data);flush();
  const result=Object.freeze({kind,bytes,digest:hash.digest("hex")});
  packedPayloads.set(result,data);return result;
}
export function equalNativeObservationPayload(a,b){
  if(a===b)return true;
  if(a.kind!==b.kind||a.digest!==b.digest)return false;
  function equal(x,y){
    if(x===y)return true;
    if(x===null||y===null||typeof x!=="object"||typeof y!=="object")return false;
    if(ArrayBuffer.isView(x)||ArrayBuffer.isView(y))
      return x.constructor===y.constructor&&x.byteLength===y.byteLength&&
        Buffer.from(x.buffer,x.byteOffset,x.byteLength).equals(Buffer.from(y.buffer,y.byteOffset,y.byteLength));
    if(Array.isArray(x)!==Array.isArray(y))return false;
    const keys=Object.keys(x),other=Object.keys(y);
    return keys.length===other.length&&keys.every((k,i)=>k===other[i]&&equal(x[k],y[k]));
  }
  return equal(packedPayloads.get(a),packedPayloads.get(b));
}
// Ordinal streams use an implicit arithmetic progression when possible,
// otherwise the narrowest exact unsigned differences from their minimum.
function ordinalColumn(values){
  const n=values.length,first=values[0]??0,step=n>1?values[1]-first:0;
  if(values.every((v,i)=>v===first+step*i))return {n,first,step};
  let base=first,max=first;
  for(const v of values){base=Math.min(base,v);max=Math.max(max,v);}
  const width=max-base,C=width<=255?Uint8Array:width<=65535?Uint16Array:Uint32Array;
  return {n,base,data:C.from(values,v=>v-base)};
}
const ordinalAt=(column,i)=>column.data?column.base+column.data[i]:column.first+column.step*i;
function ordinalLowerBound(column,value){
  if(!column.data&&column.step>0)return Math.max(0,Math.min(column.n,Math.ceil((value-column.first)/column.step)));
  let lo=0,hi=column.n;
  while(lo<hi){const mid=(lo+hi)>>>1;if(ordinalAt(column,mid)<value)lo=mid+1;else hi=mid;}
  return lo;
}
const widths=[
  [Uint8Array,0n,255n],[Int8Array,-128n,127n],
  [Uint16Array,0n,65535n],[Int16Array,-32768n,32767n],
  [Uint32Array,0n,4294967295n],[Int32Array,-2147483648n,2147483647n],
  [BigUint64Array,0n,(1n<<64n)-1n],[BigInt64Array,-(1n<<63n),(1n<<63n)-1n]
];
function integerColumn(values){
  const n=values.length,first=values[0];
  if(values.every(v=>v===first))return {n,constant:first};
  let lo,hi,absent=false;
  for(const v of values){
    if(v===undefined){absent=true;continue;}
    // Typed observations carry exact canonical encodings, never host identities.
    if(typeof v==="string")return {n,wide:Object.freeze(values.slice())};
    if(lo===undefined||v<lo)lo=v;
    if(hi===undefined||v>hi)hi=v;
  }
  const direct=widths.find(([,a,b])=>lo>=a&&hi<=b),
    delta=widths.find(([,a,b])=>a===0n&&hi-lo<=b);
  // A common base also compresses very wide integers whose differences
  // fit a machine word. No conversion to Number precedes range proof.
  const relative=delta&&(!direct||delta[0].BYTES_PER_ELEMENT<direct[0].BYTES_PER_ELEMENT),
    chosen=relative?delta:direct;
  if(!chosen)return {n,wide:Object.freeze(values.slice())};
  const C=chosen[0],base=relative?lo:0n,wide=C.BYTES_PER_ELEMENT===8,
    missing=absent?new Uint32Array(Math.ceil(n/32)):undefined,data=new C(n);
  for(let i=0;i<n;i++){
    const v=values[i];
    if(v===undefined){missing[i>>>5]|=1<<(i&31);continue;}
    data[i]=wide?v-base:Number(v-base);
  }
  return {n,base,data,...(missing?{missing}:{})};
}
function integerAt(column,i){
  if(Object.hasOwn(column,"constant"))return column.constant;
  if(column.wide)return column.wide[i];
  if(column.missing&&(column.missing[i>>>5]&(1<<(i&31))))return undefined;
  return column.base+BigInt(column.data[i]);
}
export const packNativeObservationRows=rows=>sealPayload("rows",integerColumn(rows));
export function unpackNativeObservationRows(payload){
  const c=packedPayloads.get(payload);
  return Array.from({length:c.n},(_,i)=>integerAt(c,i));
}
// Sparse row incidence has a compact singleton form and a compressed
// adjacency-list form. Dense masks use fixed-width machine words when
// that is smaller. All alternatives represent the identical relation.
function incidenceColumn(masks,rows){
  const count=masks.length,positions=[],offsets=[0];
  let singleton=true;
  for(let bits of masks){
    const start=positions.length;
    while(bits){const bit=bits&-bits;positions.push(bit.toString(2).length-1);bits^=bit;}
    offsets.push(positions.length);singleton&&=positions.length===start+1;
  }
  if(singleton)return {single:ordinalColumn(positions)};
  const words=Math.ceil(rows/32),C=rows<=256?Uint8Array:Uint16Array,
    O=positions.length<=65535?Uint16Array:Uint32Array;
  if(positions.length*C.BYTES_PER_ELEMENT+offsets.length*O.BYTES_PER_ELEMENT<=count*words*4)
    return {offsets:O.from(offsets),positions:C.from(positions)};
  const data=new Uint32Array(count*words);
  for(let i=0;i<count;i++){
    let mask=masks[i];
    for(let w=0;w<words;w++){data[i*words+w]=Number(mask&4294967295n);mask>>=32n;}
  }
  return {words,data};
}
function incidenceAt(column,i){
  if(!column)return 0n;
  if(column.single)return 1n<<BigInt(ordinalAt(column.single,i));
  let result=0n;
  if(column.offsets){
    for(let j=column.offsets[i];j<column.offsets[i+1];j++)result|=1n<<BigInt(column.positions[j]);
  }else{
    for(let w=column.words-1;w>=0;w--)result=(result<<32n)|BigInt(column.data[i*column.words+w]);
  }
  return result;
}
function packKeys(reads,uses,rows){
  if(reads.whole)return sealPayload("key-coverage",{whole:true,keys:[]});
  const keys=[...reads.points.keys()].sort(),data={whole:false,keys,
    values:integerColumn(keys.map(k=>reads.points.get(k)))};
  if(uses)data.incidence=incidenceColumn(keys.map(k=>uses.get(k)??0n),rows);
  return sealPayload("key-points",data);
}
const keyedPayload=p=>p?.kind==="key-points"||p?.kind==="key-coverage";
// A bounded conservative key coverage has no false negatives: each
// exact string sets two deterministic coordinates, and parent union
// is bitwise OR. Collisions only request ordinary exact leaf checks.
const KEY_WORDS=128,KEY_BITS=KEY_WORDS*32;
function keyCoordinates(key){
  let a=2166136261,b=0x9e3779b9;
  for(let i=0;i<key.length;i++){
    const c=key.charCodeAt(i);
    a=Math.imul(a^c,16777619);
    b=Math.imul(b+c,0x85ebca6b);b^=b>>>13;
  }
  return [(a>>>0)%KEY_BITS,(b>>>0)%KEY_BITS];
}
function keyCoverageAdd(mask,key){
  for(const bit of keyCoordinates(key))mask[bit>>>5]|=1<<(bit&31);
}
function keyCoverageMayContain(mask,key){
  return keyCoordinates(key).every(bit=>!!(mask[bit>>>5]&(1<<(bit&31))));
}
function keyLowerBound(keys,value){
  let lo=0,hi=keys.length;
  while(lo<hi){const mid=lo+Math.floor((hi-lo)/2);if(keys[mid]<value)lo=mid+1;else hi=mid;}
  return lo;
}
export function packNativeObservation(reads,uses,lengthUses,rows){
  if(reads.keyed)return packKeys(reads,uses,rows);
  if(reads.whole)return sealPayload("coverage",{whole:true,length:undefined,ranges:ordinalColumn([])});
  const points=[...reads.points.keys()].sort((a,b)=>a-b),
    data={whole:false,length:reads.length,coordinates:ordinalColumn(points),
      values:integerColumn(points.map(i=>reads.points.get(i)))};
  if(uses){data.incidence=incidenceColumn(points.map(i=>uses.get(i)??0n),rows);data.lengthUses=lengthUses;}
  return sealPayload("points",data);
}
export function nativePackedObservationInfo(payload){
  const d=packedPayloads.get(payload);
  return {whole:d.whole,length:d.length,exact:payload.kind==="points"||payload.kind==="key-points",incidence:!!d.incidence,
    lengthUses:d.lengthUses??0n,hasPoints:!!(d.coordinates?.n||d.ranges?.n||d.keys?.length||d.mask)};
}
function packedRanges(payload){
  const d=packedPayloads.get(payload);
  if(d.whole)return [];
  if(d.ranges){
    const result=[];
    for(let i=0;i<d.ranges.n;i+=2)result.push([ordinalAt(d.ranges,i),ordinalAt(d.ranges,i+1)]);
    return result;
  }
  const c=d.coordinates;
  // Implicit consecutive ordinals already describe one exact range.
  // Do not enumerate their points merely to establish its coverage.
  if(!c.data&&(c.n<=1||c.step===1))return c.n?[[c.first,c.first+c.n]]:[];
  const result=[];
  for(let i=0;i<d.coordinates.n;i++){
    const point=ordinalAt(d.coordinates,i),last=result.at(-1);
    if(last&&last[1]===point)last[1]++;
    else result.push([point,point+1]);
  }
  return result;
}
// Both packed operands already supply sorted, disjoint intervals.
// Preserve exactly the same compaction as compactCoverage, without
// re-sorting their union or enumerating an implicit progression.
function unionPackedRanges(a,b,limit){
  const merged=[];let i=0,j=0;
  while(i<a.length||j<b.length){
    const next=j===b.length||i<a.length&&a[i][0]<=b[j][0]?a[i++]:b[j++];
    const last=merged.at(-1);
    if(last&&next[0]<=last[1])last[1]=Math.max(last[1],next[1]);
    else merged.push(next.slice());
  }
  if(merged.length<=limit)return merged;
  const size=Math.ceil(merged.length/limit),result=[];
  for(let i=0;i<merged.length;i+=size)
    result.push([merged[i][0],merged[Math.min(i+size,merged.length)-1][1]]);
  return result;
}
export function mergeNativePackedObservation(a,b,limit=128,prior){
  if(!a&&!b)throw new Error("Expected observation evidence");
  if(keyedPayload(a)||keyedPayload(b)){
    const x=a&&packedPayloads.get(a),y=b&&packedPayloads.get(b);
    const whole=!!(x?.whole||y?.whole);let keys=[],mask;
    if(!whole){
      keys=[...new Set([...(x?.keys??[]),...(y?.keys??[])])].sort();
      if(x?.mask||y?.mask||keys.length>limit||keys.reduce((n,k)=>n+2*k.length+32,0)>8192){
        mask=new Uint32Array(KEY_WORDS);
        for(const d of [x,y])if(d?.mask)for(let i=0;i<KEY_WORDS;i++)mask[i]|=d.mask[i];
        for(const key of keys)keyCoverageAdd(mask,key);
        keys=[];
      }
    }
    for(const p of [prior,a,b])if(p?.kind==="key-coverage"){
      const d=packedPayloads.get(p);
      if(d.whole===whole&&d.keys.length===keys.length&&keys.every((k,i)=>k===d.keys[i])&&
        (mask?d.mask&&mask.every((word,i)=>word===d.mask[i]):!d.mask))return p;
    }
    return sealPayload("key-coverage",{whole,keys,...(mask?{mask}:{})});
  }
  if(a===b&&a.kind==="coverage")return a;
  const x=a&&packedPayloads.get(a),y=b&&packedPayloads.get(b),
    whole=!!(x?.whole||y?.whole),length=whole?undefined:x?.length??y?.length,
    ranges=whole?[]:unionPackedRanges(a?packedRanges(a):[],b?packedRanges(b):[],limit);
  // A union that leaves an existing coverage unchanged needs no new
  // digest, buffer or allocation. This is common along repaired paths.
  for(const p of [prior,a,b])if(p?.kind==="coverage"){
    const d=packedPayloads.get(p),c=d.ranges;
    if(d.whole===whole&&d.length===length&&c.n===2*ranges.length&&
      ranges.every(([start,end],i)=>start===ordinalAt(c,i*2)&&end===ordinalAt(c,i*2+1)))return p;
  }
  return sealPayload("coverage",{whole,length,ranges:ordinalColumn(ranges.flat())});
}
// Replace only the observations of rows actually re-executed. The
// unchanged coordinate/incidence columns can survive a value repair.
// If a branch selects different coordinates, construct a new canonical
// relation; no previous source object or speculative read is required.
export function repairNativePackedObservation(prior,mask,reads,uses,lengthUses,rows){
  const d=prior&&packedPayloads.get(prior);
  if(!d)return reads?packNativeObservation(reads,uses,lengthUses,rows):undefined;
  if(reads?.whole)return packNativeObservation(reads);
  if(keyedPayload(prior)){
    if(!d.incidence)throw new Error("Expected exact key incidence");
    const points=new Map(),masks=new Map();
    for(let i=0;i<d.keys.length;i++){
      const k=d.keys[i],bits=(incidenceAt(d.incidence,i)&~mask)|(uses?.get(k)??0n);
      if(bits){points.set(k,reads?.points.has(k)?reads.points.get(k):integerAt(d.values,i));masks.set(k,bits);}
    }
    for(const [k,value] of reads?.points??[]){points.set(k,value);masks.set(k,(masks.get(k)??0n)|uses.get(k));}
    return points.size?packKeys({keyed:true,points,whole:false},masks,rows):undefined;
  }
  if(!d.incidence)throw new Error("Expected exact row incidence");
  const nextLengthUses=(d.lengthUses&~mask)|lengthUses,
    length=nextLengthUses?(lengthUses?reads.length:d.length):undefined,
    points=[],values=[],masks=[];
  let sameShape=nextLengthUses===d.lengthUses,unchanged=length===d.length,added=0;
  const newPoints=reads?.points;
  for(let i=0;i<d.coordinates.n;i++){
    const point=ordinalAt(d.coordinates,i),oldMask=incidenceAt(d.incidence,i),
      nextMask=(oldMask&~mask)|(uses?.get(point)??0n);
    if(!nextMask){sameShape=false;unchanged=false;continue;}
    const old=integerAt(d.values,i),value=newPoints?.has(point)?newPoints.get(point):old;
    if(newPoints?.has(point))added++;
    points.push(point);values.push(value);masks.push(nextMask);
    sameShape&&=nextMask===oldMask;unchanged&&=value===old;
  }
  if(newPoints&&added<newPoints.size){
    for(const [point,value] of newPoints){
      const i=ordinalLowerBound(d.coordinates,point);
      if(i<d.coordinates.n&&ordinalAt(d.coordinates,i)===point)continue;
      points.push(point);values.push(value);masks.push(uses.get(point));sameShape=false;unchanged=false;
    }
  }
  if(!points.length&&!nextLengthUses)return undefined;
  if(sameShape){
    if(unchanged)return prior;
    return sealPayload("points",{...d,length,values:integerColumn(values)});
  }
  const order=points.map((point,i)=>[point,i]).sort((a,b)=>a[0]-b[0]);
  return sealPayload("points",{whole:false,length,coordinates:ordinalColumn(order.map(([point])=>point)),
    values:integerColumn(order.map(([,i])=>values[i])),
    incidence:incidenceColumn(order.map(([,i])=>masks[i]),rows),lengthUses:nextLengthUses});
}
export function stripNativeObservationIncidence(payload){
  const d=packedPayloads.get(payload);
  if(!d.incidence)return payload;
  const {incidence,lengthUses,...base}=d;
  return sealPayload(payload.kind,base);
}
export function nativePackedObservationIntersects(payload,impact){
  const d=packedPayloads.get(payload);
  if(d.whole)return true;
  if(keyedPayload(payload)){
    if(d.mask){for(const key of impact)if(keyCoverageMayContain(d.mask,key))return true;return false;}
    for(const key of impact){const i=keyLowerBound(d.keys,key);if(d.keys[i]===key)return true;}
    return false;
  }
  if(d.coordinates){
    for(const [start,end] of impact){
      const i=ordinalLowerBound(d.coordinates,start);
      if(i<d.coordinates.n&&ordinalAt(d.coordinates,i)<end)return true;
    }
    return false;
  }
  const c=d.ranges;
  for(const [start,end] of impact){
    let lo=0,hi=c.n/2;
    while(lo<hi){const mid=(lo+hi)>>>1;if(ordinalAt(c,mid*2+1)<=start)lo=mid+1;else hi=mid;}
    if(lo<c.n/2&&ordinalAt(c,lo*2)<end)return true;
  }
  return false;
}
export function* nativePackedObservationEntries(payload,impact=null){
  const d=packedPayloads.get(payload),c=d.coordinates;
  if(payload.kind==="key-points"){
    if(impact===null){
      for(let i=0;i<d.keys.length;i++)yield [d.keys[i],integerAt(d.values,i),incidenceAt(d.incidence,i)];
    }else for(const key of impact){
      const i=keyLowerBound(d.keys,key);
      if(d.keys[i]===key)yield [key,integerAt(d.values,i),incidenceAt(d.incidence,i)];
    }
    return;
  }
  if(!c)return;
  function* interval(start,end){
    for(let i=start;i<end;i++)yield [ordinalAt(c,i),integerAt(d.values,i),incidenceAt(d.incidence,i)];
  }
  if(impact===null){yield* interval(0,c.n);return;}
  for(const [start,end] of impact)yield* interval(ordinalLowerBound(c,start),ordinalLowerBound(c,end));
}
export function validNativePackedObservation(payload,sequence,onCheck,impact=null,readPoint=nativeSequenceAt){
  const d=packedPayloads.get(payload);
  if(d.whole||!d.coordinates&&payload.kind!=="key-points")return false;
  if(d.length!==undefined){
    onCheck?.();if(nativeCollectionLength(sequence)!==d.length)return false;
  }
  for(const [point,value] of nativePackedObservationEntries(payload,impact)){
    onCheck?.();if(readPoint(sequence,point)!==value)return false;
  }
  return true;
}

// Structural paths use the same integer-sequence read algebra. A
// projection already owns its committed input, so a whole subvalue can
// be checked against that input without retaining a second copy.
const absent=Symbol("absent structural path");
function atPath(value,path){
  for(const part of path){
    if(typeof part==="number"){
      if(!nativeGenericSequenceType(value)||part<0||part>=value.values.length)return absent;
      value=nativeCollectionAt(value,part);
    }else{
      if(!nativeRecordValueObject(value)||!Object.hasOwn(value,part))return absent;
      value=value[part];
    }
  }
  return value;
}
export function createNativeValueObservations({maxBytes=64*1024}={}){
  const integers=createNativeSequenceObservations({maxBytes});
  const create=()=>({whole:false,paths:new Map(),bytes:96});
  const limit=()=>typeof maxBytes==="function"?maxBytes():maxBytes;
  function collapse(trace){trace.whole=true;trace.paths.clear();trace.bytes=96;}
  function entry(trace,path){
    if(trace.whole)return;
    const key=JSON.stringify(path),prior=trace.paths.get(key);
    if(prior)return prior;
    const bytes=80+2*key.length;
    if(trace.bytes+bytes>limit()){collapse(trace);return;}
    const fact={path:path.slice(),whole:false,presence:false,length:false};
    trace.paths.set(key,fact);trace.bytes+=bytes;return fact;
  }
  function whole(trace,path){
    if(!path.length){collapse(trace);return;}
    const fact=entry(trace,path);
    if(!fact)return;
    fact.whole=true;
    if(fact.reads){trace.bytes-=fact.reads.bytes;delete fact.reads;}
  }
  function presence(trace,path){const fact=entry(trace,path);if(fact)fact.presence=true;}
  function length(trace,path){const fact=entry(trace,path);if(fact)fact.length=true;}
  function integer(trace,path,value,op,args){
    const fact=entry(trace,path);
    if(!fact||fact.whole)return;
    if(!fact.reads){fact.reads=integers.create();trace.bytes+=fact.reads.bytes;}
    const before=fact.reads.bytes;
    integers.observe(fact.reads,value,op,args);
    trace.bytes+=fact.reads.bytes-before;
    if(trace.bytes>limit())collapse(trace);
    else if(fact.reads.whole)whole(trace,path);
  }
  function valid(trace,before,after){
    if(trace.whole)return nativeEqual(before,after);
    for(const fact of trace.paths.values()){
      const a=atPath(before,fact.path),b=atPath(after,fact.path);
      if(fact.presence&&(a===absent)!==(b===absent))return false;
      if(fact.whole){if(a===absent||b===absent){if(a!==b)return false;}else if(!nativeEqual(a,b))return false;continue;}
      if(fact.length&&(!nativeGenericSequenceType(a)||!nativeGenericSequenceType(b)||a.values.length!==b.values.length))return false;
      if(fact.reads&&(a===absent||b===absent||!integers.valid(fact.reads,b)))return false;
    }
    return true;
  }
  return Object.freeze({create,whole,presence,length,integer,valid});
}
