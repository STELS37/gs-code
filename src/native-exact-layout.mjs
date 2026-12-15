// One recursive physical layout for exact native values. Fixed products
// retain the canonical coordinate ABI; variable children add counted
// regions, not a second language type or an encoded text representation.
import {hasFixedCoordinates,coordinates,pathKey} from "./native-fixed-projection.mjs";
import {typedRecordCoordinate} from "./native-value-coordinates.mjs";
import {nativeRecordFields,nativeChoiceCases,nativeSequenceElementType,nativeSequenceValue,nativeCollectionStorage,variant} from "./native-values.mjs";

const fail=m=>{throw Error("GS exact layout: "+m);};
// A physical capacity miss is not a mathematical admission failure.
// The resident executor may safely choose another admitted layout.
export class ExactArenaCapacityError extends RangeError {
  constructor(message){super(message);this.name="ExactArenaCapacityError";}
}
const scalar=t=>t==="int"||t==="bool";
export const magnitudeBits=n=>{n=BigInt(n??0);return n===0n?0:(n<0n?-n:n).toString(2).length;};
export const exactLimbCount=bits=>Math.max(1,Math.ceil(bits/16));
export const own=(v,k)=>v&&Object.hasOwn(v,k)?v[k]:undefined;
export function physicalExtent(n){
  if(!Number.isSafeInteger(n)||n<0||n>2147483648)fail("collection exceeds the packed byte address domain");
  return n;
}
export function exactValueType(type){
  if(hasFixedCoordinates(type)||type==="text")return true;
  const element=nativeSequenceElementType(type);
  if(element)return exactValueType(element);
  const fields=nativeRecordFields(type)??nativeChoiceCases(type);
  return !!fields&&fields.every(f=>exactValueType(f.type));
}
export function exactSequenceElement(type){
  const e=type==="text"?"int":nativeSequenceElementType(type);
  return e&&exactValueType(e)?e:undefined;
}
export function fixedExactShape(type,widths){
  let words=0;
  const rows=coordinates(type).map((c,i)=>{
    const bits=c.maxTag!==undefined?magnitudeBits(c.maxTag):c.type==="bool"?1:widths[i];
    if(!Number.isSafeInteger(bits)||bits<0)fail("invalid coordinate bit capacity");
    const limbs=exactLimbCount(bits),v={...c,bits,limbs,words:limbs+1,offset:words};
    words=physicalExtent(words+v.words);return v;
  });
  return {type,coordinates:rows,words:Math.max(1,words)};
}
// A borrowed ragged sequence has a relative offset directory followed
// by contiguous actual rows. Each row keeps its existing counted
// fixed-coordinate ABI; no pointer or address survives relocation.
export function compactExactInputType(type){
  const row=nativeSequenceElementType(type),element=row&&exactSequenceElement(row);
  return !!element&&hasFixedCoordinates(element);
}
export function exactSequenceShape(type,element,maxCount,payloadWords){
  if(type==="text"){
    // UTF-16 is already a canonical unsigned 16-bit coordinate. Do
    // not allocate a sign lane for every character in a text span.
    element={type:"int",coordinates:[{path:[],type:"int",bits:16,limbs:1,words:1,offset:0,codeUnit:true}],words:1};
  }
  physicalExtent(maxCount);
  if(payloadWords!==undefined){
    if(!compactExactInputType(type)||element.kind!=="sequence"||!element.element.coordinates)
      fail("compact input requires a sequence of counted fixed-coordinate rows");
    const directoryWords=physicalExtent(2+2*(maxCount+1));
    return {type,kind:"sequence",element,maxCount,
      compact:{directoryWords,payloadWords:physicalExtent(payloadWords)},
      words:physicalExtent(directoryWords+payloadWords)};
  }
  return {type,kind:"sequence",element,maxCount,words:physicalExtent(2+maxCount*element.words)};
}
// Tight upper bound on the aggregate number of elements in a
// compact directory: every occupied row needs a two-word count.
// Binary search solves the monotone integer capacity inequality
// without multiplying independent maxima into a rectangular area.
export function compactAggregateCount(shape){
  if(!shape.compact)return;
  const width=BigInt(shape.element.element.words),length=BigInt(shape.element.maxCount),
    rows=BigInt(shape.maxCount),budget=BigInt(shape.compact.payloadWords);
  if(!length||!rows)return 0;
  let lo=0n,hi=rows*length;
  if(hi>budget/width)hi=budget/width;
  while(lo<hi){
    const mid=(lo+hi+1n)/2n,headers=(mid+length-1n)/length;
    if(mid*width+2n*headers<=budget)lo=mid;
    else hi=mid-1n;
  }
  return Number(lo);
}
export function exactRecordShape(type,children){
  let words=0;
  const fields=nativeRecordFields(type).map((f,i)=>{
    const shape=children[i],field={name:f.name,shape,offset:words};words=physicalExtent(words+shape.words);return field;
  });
  return {type,kind:"record",fields,words:Math.max(1,words)};
}
export function exactChoiceShape(type,children){
  const cases=nativeChoiceCases(type),tag=fixedExactShape("int",[magnitudeBits(cases.length-1)]).coordinates[0],
    tagSlot={...tag,maxTag:cases.length-1};
  // Inactive alternatives have no mathematical storage lifetime. All
  // alternatives borrow the same payload extent behind the exact tag.
  return {type,kind:"choice",tag:tagSlot,cases:cases.map((c,i)=>({name:c.name,shape:children[i],offset:tag.words})),
    words:physicalExtent(tag.words+children.reduce((n,s)=>Math.max(n,s.words),0))};
}
function checkSpec(spec,label){
  if(spec!==undefined&&typeof spec!=="number"&&(!spec||typeof spec!=="object"||Array.isArray(spec)))fail("invalid "+label+" capacity");
  if(typeof spec==="number"&&(!Number.isSafeInteger(spec)||spec<0))fail("invalid "+label+" capacity");
}
function shapeBuilder(type,bitSpec,countSpec,{defaultBits=64,defaultCount=64,rootSequenceBits=true,payloadWords}={}){
  checkSpec(bitSpec,"bit");checkSpec(countSpec,"length");
  const usedBits=new Set(),usedCounts=new Set();
  function setting(spec,path,used,otherwise){
    const key=path.join(".");used.add(key);
    return (typeof spec==="number"?spec:own(spec,key))??otherwise;
  }
  function walk(t,bp,cp,root=false){
    if(hasFixedCoordinates(t)){
      return fixedExactShape(t,coordinates(t).map(c=>setting(bitSpec,[...bp,...c.path],usedBits,defaultBits)));
    }
    const element=exactSequenceElement(t);
    if(element){
      const n=setting(countSpec,cp,usedCounts,defaultCount);
      const child=t==="text"?fixedExactShape("int",[16]):walk(element,root&&rootSequenceBits?bp:[...bp,"$item"],[...cp,"$item"]);
      return exactSequenceShape(t,child,n,root?payloadWords:undefined);
    }
    const fields=nativeRecordFields(t);
    if(fields)return exactRecordShape(t,fields.map(f=>walk(f.type,[...bp,f.name],[...cp,f.name])));
    const cases=nativeChoiceCases(t);
    if(cases){usedBits.add([...bp,"$tag"].join("."));return exactChoiceShape(t,cases.map(c=>walk(c.type,[...bp,"$case",c.name],[...cp,"$case",c.name])));}
    fail("unsupported exact value "+t);
  }
  const result=walk(type,[],[],true);
  for(const [spec,used,label] of [[bitSpec,usedBits,"bit"],[countSpec,usedCounts,"length"]])
    if(spec&&typeof spec==="object"&&Object.keys(spec).some(k=>!used.has(k)))fail("unknown "+label+" capacity coordinate");
  return result;
}
export const exactArgumentShape=(type,bits,lengths,payloadWords)=>{
  if(payloadWords!==undefined&&!compactExactInputType(type))fail("unsupported compact input type");
  return shapeBuilder(type,bits,lengths,{payloadWords});
};
// Observe aggregate actual payload independently of the rectangular
// upper bound. This also works when the padded product cannot fit
// the physical address domain at all.
export function exactCompactPayload(type,bits,lengths,value){
  if(!compactExactInputType(type))return;
  const shape=exactArgumentShape(type,bits,lengths,0),row=shape.element;
  let words=0;
  for(const item of nativeCollectionStorage(value)){
    const n=row.type==="text"?item.length:nativeCollectionStorage(item).length;
    words=physicalExtent(words+2+n*row.element.words);
  }
  return {words,directoryWords:shape.compact.directoryWords,
    paddedWords:2n+BigInt(shape.maxCount)*BigInt(row.words)};
}
export const emptyExactShape=type=>shapeBuilder(type,0,0,{defaultBits:0,defaultCount:0});
export function mergeExactShapes(type,shapes){
  if(!shapes.length)return emptyExactShape(type);
  if(shapes.some(s=>s.type!==type))fail("incompatible exact value shapes");
  if(hasFixedCoordinates(type))return fixedExactShape(type,coordinates(type).map((c,i)=>shapes.reduce((b,s)=>Math.max(b,s.coordinates[i].bits),0)));
  if(exactSequenceElement(type))return exactSequenceShape(type,mergeExactShapes(exactSequenceElement(type),shapes.map(s=>s.element)),shapes.reduce((n,s)=>Math.max(n,s.maxCount),0));
  if(nativeRecordFields(type))return exactRecordShape(type,nativeRecordFields(type).map((f,i)=>mergeExactShapes(f.type,shapes.map(s=>s.fields[i].shape))));
  return exactChoiceShape(type,nativeChoiceCases(type).map((c,i)=>mergeExactShapes(c.type,shapes.map(s=>s.cases[i].shape))));
}
export function exactValueCapacities(type,value){
  const bits=Object.create(null),lengths=Object.create(null),max=(map,path,n)=>{
    const k=path.join(".");map[k]=Math.max(map[k]??0,n);
  };
  function visit(t,v,bp,cp,root=false){
    if(hasFixedCoordinates(t)){
      for(const c of coordinates(t))if(c.type==="int"&&c.maxTag===undefined)
        max(bits,[...bp,...c.path],magnitudeBits(v===undefined?0:typedRecordCoordinate(v,t,c.path)));
      return;
    }
    const element=exactSequenceElement(t);
    if(element){
      const n=v===undefined?0:t==="text"?v.length:nativeCollectionStorage(v).length;
      max(lengths,cp,n);
      if(t!=="text"){
        const b=root?bp:[...bp,"$item"],c=[...cp,"$item"];
        // Observe the empty type once so unselected shapes have zero
        // capacities rather than inheriting arbitrary defaults.
        if(!n)visit(element,undefined,b,c);
        else for(const x of nativeCollectionStorage(v))visit(element,x,b,c);
      }
      return;
    }
    const fields=nativeRecordFields(t);
    if(fields){for(const f of fields)visit(f.type,v?.[f.name],[...bp,f.name],[...cp,f.name]);return;}
    for(const c of nativeChoiceCases(t))visit(c.type,v?.tag===c.name?v.value:undefined,[...bp,"$case",c.name],[...cp,"$case",c.name]);
  }
  visit(type,value,[],[],true);
  return {bits:scalar(type)?bits[""]??0:bits,lengths};
}
export function packExactValue(shape,value,offset,writeSlot,writeCount,name){
  if(shape.coordinates){
    for(const c of shape.coordinates)writeSlot(c,offset+c.offset,typedRecordCoordinate(value,shape.type,c.path),name+"."+c.path.join("."));
  }else if(shape.kind==="sequence"){
    const items=shape.type==="text"?value:nativeCollectionStorage(value);
    if(items.length>shape.maxCount)throw new ExactArenaCapacityError("GS exact layout: argument exceeds physical collection capacity: "+name);
    writeCount(offset,items.length);
    if(shape.compact){
      const {directoryWords,payloadWords}=shape.compact,row=shape.element;
      let used=0,i=0;
      writeCount(offset+2,0);
      for(const item of items){
        const count=row.type==="text"?item.length:nativeCollectionStorage(item).length,
          extent=2+count*row.element.words;
        if(used+extent>payloadWords)throw new ExactArenaCapacityError("GS exact layout: argument exceeds compact payload capacity: "+name);
        packExactValue(row,item,offset+directoryWords+used,writeSlot,writeCount,name);
        used+=extent;writeCount(offset+2+2*++i,used);
      }
      return;
    }
    if(shape.type==="text"){
      for(let i=0;i<items.length;i++)packExactValue(shape.element,BigInt(items.charCodeAt(i)),offset+2+i*shape.element.words,writeSlot,writeCount,name);
    }else{
      let i=0;for(const item of items)packExactValue(shape.element,item,offset+2+i++*shape.element.words,writeSlot,writeCount,name);
    }
  }else if(shape.kind==="record"){
    for(const f of shape.fields)packExactValue(f.shape,value[f.name],offset+f.offset,writeSlot,writeCount,name+"."+f.name);
  }else{
    const i=shape.cases.findIndex(c=>c.name===value.tag),c=shape.cases[i];
    if(!c)fail("invalid choice value");
    writeSlot(shape.tag,offset,BigInt(i),name+".$tag");
    packExactValue(c.shape,value.value,offset+c.offset,writeSlot,writeCount,name+"."+c.name);
  }
}
export function unpackExactValue(shape,offset,readSlot,readCount){
  if(shape.coordinates){
    const rows=new Map(shape.coordinates.map(c=>[pathKey(c.path),c]));
    const read=path=>{const c=rows.get(pathKey(path));return readSlot({...c,offset:offset+c.offset});};
    function construct(type,path){
      if(scalar(type))return read(path);
      const fields=nativeRecordFields(type);
      if(fields)return Object.freeze(Object.fromEntries(fields.map(f=>[f.name,construct(f.type,[...path,f.name])])));
      const tag=read([...path,"$tag"]),c=nativeChoiceCases(type)?.[Number(tag)];
      if(tag<0n||!c)fail("invalid packed choice result tag");
      return variant(type,c.name,construct(c.type,[...path,"$case",c.name]));
    }
    return construct(shape.type,[]);
  }
  if(shape.kind==="sequence"){
    const n=readCount(offset);
    if(n>shape.maxCount)fail("invalid packed result count");
    let values;
    if(shape.compact){
      const {directoryWords,payloadWords}=shape.compact,row=shape.element;
      let start=readCount(offset+2);if(start!==0)fail("invalid compact result directory");
      values=[];
      for(let i=0;i<n;i++){
        const end=readCount(offset+2+2*(i+1)),a=offset+directoryWords+start;
        if(end<start+2||end>payloadWords)fail("invalid compact result span");
        const count=readCount(a);
        if(count>row.maxCount||end-start!==2+count*row.element.words)fail("invalid compact result row extent");
        values.push(unpackExactValue(row,a,readSlot,readCount));start=end;
      }
    }else values=Array.from({length:n},(_,i)=>unpackExactValue(shape.element,offset+2+i*shape.element.words,readSlot,readCount));
    if(shape.type==="text"){
      const chunks=[];for(let i=0;i<n;i+=4096)chunks.push(String.fromCharCode(...values.slice(i,i+4096).map(Number)));
      return chunks.join("");
    }
    return nativeSequenceValue(shape.type,values);
  }
  if(shape.kind==="record")return Object.freeze(Object.fromEntries(shape.fields.map(f=>[f.name,unpackExactValue(f.shape,offset+f.offset,readSlot,readCount)])));
  const tag=readSlot({...shape.tag,offset}),c=shape.cases[Number(tag)];
  if(tag<0n||!c)fail("invalid packed choice result tag");
  return variant(shape.type,c.name,unpackExactValue(c.shape,offset+c.offset,readSlot,readCount));
}
