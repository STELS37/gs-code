// Canonical program object graph shared by all persistence adapters.
// A revision root is independent of the physical storage format.
import {hashObject} from "./snapshot.mjs";
import {isProxy} from "node:util/types";
import {validateNativeProgram,nativeProgramIdentityIndex} from "./native-language.mjs";
import {shareNativeExpressionRoots,nativeExpressionObject,nativeExpressionObjectHash,nativeExpressionGraphEnvelope} from "./native-expression-graph.mjs";

export const isNativeObjectHash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const isHash=isNativeObjectHash;
const programFunctions=new WeakMap();
export const nativeGraphSchema="gs-code/native-v1";
const wireSchema="gs-code/native-program-dag-v1";
export function nativeFunctionObject(fn,{graph=false}={}){
  const {body,requires,ensures,semanticHash,...fields}=fn;
  return {kind:"function",...fields,...(graph?{}:{semanticHash}),body:nativeExpressionObjectHash(body),
    requires:requires.map(nativeExpressionObjectHash),ensures:ensures.map(nativeExpressionObjectHash)};
}
export function nativeFunctionIndex(refs,prior){
  const levels=[];
  let children=refs,level=0,rehashed=0,reused=0;
  do{
    const chunks=[];
    // The empty program uses the same authenticated leaf, with zero children.
    for(let i=0;i<Math.max(1,children.length);i+=32){
      const slice=children.slice(i,i+32),old=prior?.levels[level]?.[i/32];
      if(old&&old.value.children.length===slice.length&&old.value.children.every((h,j)=>h===slice[j])){
        chunks.push(old);reused++;
      }else{
        const value=Object.freeze({kind:"function-index",level,children:Object.freeze(slice)});
        chunks.push(Object.freeze({value,hash:hashObject(value)}));rehashed++;
      }
    }
    levels.push(Object.freeze(chunks));children=chunks.map(n=>n.hash);level++;
  }while(children.length>1);
  return Object.freeze({root:children[0],levels:Object.freeze(levels),rehashed,reused});
}
export function nativeProgramRoot(schema,refs,index,semanticHash){
  return {kind:"program",schema,...(schema===nativeGraphSchema?{}:{semanticHash}),
    functionCount:refs.length,functionsRoot:index.root};
}
// The portable graph is exactly a set of ordinary content-addressed
// storage objects, not a second interpretation of program semantics.
export function exportNativeProgramGraph(input){
  const program=validateNativeProgram(input);
  const objects=[];
  const {saved}=encodeProgramObjects(program,(hash,value)=>{objects.push([hash,value]);return true;});
  return {schema:wireSchema,root:saved.root,semanticHash:program.semanticHash,objects};
}
export function isNativeProgramGraph(input){return input?.schema===wireSchema;}
export function importNativeProgramGraph(input){
  if(!isNativeProgramGraph(input)||!isHash(input.root)||!isHash(input.semanticHash)||
    !Array.isArray(input.objects)||Object.keys(input).some(k=>!["schema","root","semanticHash","objects"].includes(k)))
    throw new Error("Invalid native program graph");
  const objects=new Map();
  for(const item of input.objects){
    if(!Array.isArray(item)||item.length!==2||!isHash(item[0])||objects.has(item[0])||hashObject(item[1])!==item[0])
      throw new Error("Native graph object fingerprint mismatch");
    objects.set(item[0],item[1]);
  }
  return decodeProgramObjects({root:input.root,semanticHash:input.semanticHash,revision:0,parent:null},h=>objects.get(h)).program;
}

export function encodeProgramObjects(input,storeObject,prior=new Map()){
    const program=validateNativeProgram(input);
    function put(value,state,hash=hashObject(value)){
      if(!state.seen.has(hash)){
        const inserted=storeObject(hash,value);
        state.inserted+=inserted?1:0;
        state.reused+=inserted?0:1;
        state.seen.add(hash);
      }
      return hash;
    }
    const refs=new Map();
    let reusedFunctions=0;
    const state={seen:new Set(),inserted:0,reused:0};
    const expressions=new WeakMap();
    let expressionReferenceHits=0,expressionObjectsHashed=0;
    const expression=e=>{
      if(expressions.has(e)){expressionReferenceHits++;return expressions.get(e);}
      const hash=put(nativeExpressionObject(e,e.args?.map(expression)),state,nativeExpressionObjectHash(e));
      expressions.set(e,hash);expressionObjectsHashed++;return hash;
    };
    const graph=program.schema===nativeGraphSchema;
    const functions=program.functions.map(f=>{
      let ref=prior.get(f.semanticHash);
      if(ref){
        reusedFunctions++;
        if(!state.seen.has(ref)){state.seen.add(ref);state.reused++;}
      }else{
        const {body,requires,ensures}=f;
        for(const root of shareNativeExpressionRoots([body,...requires,...ensures]))expression(root);
        const value=nativeFunctionObject(f,{graph});
        ref=put(value,state,graph?f.semanticHash:undefined);
      }
      refs.set(f.semanticHash,ref);
      return ref;
    });
    const index=graph?nativeProgramIdentityIndex(program):nativeFunctionIndex(functions);
    for(const level of index.levels)for(const {hash,value} of level)put(value,state,hash);
    const root=put(nativeProgramRoot(program.schema,functions,index,program.semanticHash),state,
      graph?program.semanticHash:undefined);
    programFunctions.set(program,new Map(program.functions.map((f,i)=>[functions[i],f])));
    return {saved:{root,inserted:state.inserted,reused:state.reused,reusedFunctions,
      serializedFunctions:program.functions.length-reusedFunctions,objectsVisited:state.seen.size,
      expressionReferenceHits,expressionObjectsHashed},refs};
}

// A content identity can be reused only while its complete data is immutable.
// Adapter objects are borrowed: never freeze them in place or cache their
// mutable identities. Capture ordinary data properties without invoking user
// code, preserve sharing, and seal the owned result. Frozen plain data can be
// reused after the same check. Weak provenance lives only as long as the data.
const ownedObjectData=new WeakSet(),admittedObjectHashes=new WeakMap();
function ownObjectData(root){
  // The common resident-page path needs neither a traversal nor temporary maps.
  if(ownedObjectData.has(root))return root;
  if(!root||typeof root!=="object"||isProxy(root)||Array.isArray(root))
    throw new Error("Invalid native object data root");
  const mapped=new Map(),active=new Set(),stack=[{value:root}];
  const scalar=value=>value===null||value===undefined||typeof value==="string"||
    typeof value==="boolean"||typeof value==="number"&&Number.isFinite(value);
  const resolve=value=>value&&typeof value==="object"?mapped.get(value):value;
  while(stack.length){
    const frame=stack.pop(),value=frame.value;
    if(scalar(value))continue;
    if(typeof value!=="object"||isProxy(value))throw new Error("Invalid native object data");
    if(mapped.has(value))continue;
    if(ownedObjectData.has(value)){mapped.set(value,value);continue;}
    if(frame.entries){
      const entries=frame.entries.map(([key,child])=>[key,resolve(child)]);
      const unchanged=Object.isFrozen(value)&&entries.every(([key,child],i)=>child===frame.entries[i][1]);
      const owned=unchanged?value:frame.array?entries.map(([,child])=>child):Object.fromEntries(entries);
      Object.freeze(owned);ownedObjectData.add(owned);mapped.set(value,owned);active.delete(value);
      continue;
    }
    if(active.has(value))throw new Error("Circular native object data");
    const array=Array.isArray(value),proto=Object.getPrototypeOf(value),keys=Reflect.ownKeys(value);
    if(array?proto!==Array.prototype:proto!==Object.prototype&&proto!==null)
      throw new Error("Invalid native object data prototype");
    if(array&&(keys.length!==value.length+1||keys.at(-1)!=="length"||
      keys.slice(0,-1).some((key,i)=>key!==String(i))))throw new Error("Expected dense native object data array");
    const entries=[];
    for(const key of keys){
      if(array&&key==="length")continue;
      const d=Object.getOwnPropertyDescriptor(value,key);
      if(typeof key!=="string"||!d.enumerable||!Object.hasOwn(d,"value"))
        throw new Error("Invalid native object data property");
      if(!scalar(d.value)&&typeof d.value!=="object")throw new Error("Invalid native object data value");
      entries.push([key,d.value]);
    }
    active.add(value);stack.push({value,array,entries});
    // Scalars have already been admitted. Scheduling a frame for every field
    // would make the common flat expression record allocate many empty jobs.
    for(let i=entries.length-1;i>=0;i--){
      const child=entries[i][1];
      if(child&&typeof child==="object")stack.push({value:child});
    }
  }
  return resolve(root);
}

// Admission is independent of a reader's temporary projection. A storage
// owner may replace its borrowed page slot with this immutable value, then
// discard it with that same bounded page. No mutable-identity cache is used.
export function admitNativeObject(hash,borrowed){
  if(!isHash(hash))throw new Error("Invalid native object reference");
  if(!borrowed)throw new Error("Missing native object "+hash);
  const prior=admittedObjectHashes.get(borrowed);
  if(prior!==undefined){
    if(prior!==hash)throw new Error("Native object fingerprint mismatch "+hash);
    return borrowed;
  }
  const value=ownObjectData(borrowed),actual=hashObject(value);
  if(actual!==hash)throw new Error("Native object fingerprint mismatch "+hash);
  if(value.kind==="expression"&&(Object.hasOwn(value,"args")||
    value.children!==undefined&&(!Array.isArray(value.children)||!value.children.every(isHash))))
    throw new Error("Invalid native stored expression children");
  admittedObjectHashes.set(value,actual);
  return value;
}

// Both program decoding and durable task references use the same
// content-hash, kind, and expression-depth validation.
export function createNativeObjectReader(loadObject,{memoize=true}={}){
    const memo=memoize?new Map():undefined;
    const get=(hash,kind)=>{
      if(!isHash(hash))throw new Error("Invalid native object reference");
      let value=memo?.get(hash);
      if(!value){
        value=admitNativeObject(hash,loadObject(hash));
        memo?.set(hash,value);
      }
      if(value.kind!==kind)throw new Error("Native object kind mismatch");
      return value;
    };
    // Share the checked traversal between decoded expressions and ordinal
    // wire projections. An authenticated hash already identifies a vertex.
    function expressionProjection(make){
      const expressions=new Map(),visiting=new Set();
      function project(hash,depth=0){
        if(depth>128)throw new Error("Native stored expression nesting exceeds 128");
        const old=expressions.get(hash);
        if(old){
          if(depth+old.height>128)throw new Error("Native stored expression nesting exceeds 128");
          return old;
        }
        if(visiting.has(hash))throw new Error("Native stored expression cycle");
        visiting.add(hash);
        try{
          const {kind,children,...fields}=get(hash,"expression");
          if(children?.length>1)loadObject.prefetch?.(children.filter(h=>!expressions.has(h)));
          const args=children?.map(h=>project(h,depth+1));
          const height=args?.reduce((n,a)=>Math.max(n,a.height+1),0)??0;
          const entry=Object.freeze({height,value:make(fields,args?.map(a=>a.value))});
          expressions.set(hash,entry);return entry;
        }finally{visiting.delete(hash);}
      }
      return project;
    }
    const expression=expressionProjection((fields,args)=>Object.freeze({...fields,...(args===undefined?{}:{args:Object.freeze(args)})}));
    function expressionGraph(roots){
      const nodes=[];
      const project=expressionProjection((fields,args)=>{
        const id=nodes.length;
        nodes.push(Object.freeze({...fields,...(args===undefined?{}:{args:Object.freeze(args)})}));
        return id;
      });
      return nativeExpressionGraphEnvelope(nodes,roots.map(hash=>project(hash).value));
    }
    return {get,expression,expressionGraph,prefetch:keys=>loadObject.prefetch?.(keys.filter(key=>!memo?.has(key)))};
}
// The canonical 32-way function index supports both complete replay and
// ordinal-range projection. Selected ranges validate their original root
// and every index node on the path, without loading sibling bodies.
export function createNativeFunctionDirectory(row,reader){
    if(!row)throw new Error("Native store revision not found");
    const root=reader.get(row.root,"program"),flat=root.functions;
    if(root.schema===nativeGraphSchema&&
      (flat!==undefined||root.semanticHash!==undefined||row.semanticHash!==row.root))
      throw new Error("Invalid native graph program root");
    const count=flat===undefined?root.functionCount:flat?.length;
    if(!Number.isSafeInteger(count)||count<0||
      flat!==undefined&&(!Array.isArray(flat)||!flat.every(isHash)))
      throw new Error("Native function index count mismatch");
    if(count===0&&flat===undefined){
      // No range traversal is needed for zero functions, but the committed
      // empty index object must still be present and authenticated.
      const node=reader.get(root.functionsRoot,"function-index");
      if(node.level!==0||!Array.isArray(node.children)||node.children.length!==0)
        throw new Error("Invalid empty native function index");
    }
    let level=0,capacity=32;
    while(capacity<count){level++;capacity*=32;}
    function* walk(start,end,hash,depth,base,length){
      if(start>=base+length||end<=base)return;
      const node=reader.get(hash,"function-index"),stride=32**depth;
      if(node.level!==depth||!Array.isArray(node.children)||
        node.children.length!==Math.ceil(length/stride)||node.children.some(h=>!isHash(h)))
        throw new Error("Invalid native function index");
      if(depth>0&&node.children.length>1)
        reader.prefetch?.(node.children.slice(Math.max(0,Math.floor((start-base)/stride)),Math.min(node.children.length,Math.ceil((end-base)/stride))));
      for(let i=0;i<node.children.length;i++){
        const begin=base+i*stride,size=Math.min(stride,base+length-begin);
        if(start>=begin+size||end<=begin)continue;
        if(depth===0)yield [begin,node.children[i]];
        else yield* walk(start,end,node.children[i],depth-1,begin,size);
      }
    }
    function* range(start,end){
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||end>count)
        throw new Error("Invalid native function index range");
      if(start===end)return;
      if(flat!==undefined){for(let i=start;i<end;i++)yield [i,flat[i]];return;}
      yield* walk(start,end,root.functionsRoot,level,0,count);
    }
    return {root,count,range};
}
export function decodeProgramObjects(row,loadObject,{prior,onFunctions}={}){
    // The decoded expression projection already interns every expression
    // vertex and the function directory is traversed once. Retaining a
    // second raw-object dictionary here only duplicates the working set.
    const reader=createNativeObjectReader(loadObject,{memoize:false}),{get,expression}=reader;
    const {root,count,range}=createNativeFunctionDirectory(row,reader);
    const {kind,functions,functionsRoot,functionCount,...fields}=root,graph=fields.schema===nativeGraphSchema;
    const refs=[...range(0,count)].map(([,hash])=>hash);
    const reusable=programFunctions.get(prior);
    const program=validateNativeProgram({...fields,...(graph?{semanticHash:row.root}:{}),functions:refs.map((hash,i)=>{
      if(i%128===0)reader.prefetch(refs.slice(i,i+128).filter(h=>!reusable?.has(h)));
      const old=reusable?.get(hash);
      if(old)return old;
      const {kind,body,requires,ensures,...f}=get(hash,"function");
      if(graph&&f.semanticHash!==undefined)throw new Error("Invalid native graph function record");
      reader.prefetch([body,...requires,...ensures]);
      return {...f,...(graph?{semanticHash:hash}:{}),body:expression(body).value,requires:requires.map(h=>expression(h).value),ensures:ensures.map(h=>expression(h).value)};
    })},{prior});
    if(program.semanticHash!==row.semanticHash)throw new Error("Native revision fingerprint mismatch");
    programFunctions.set(program,new Map(program.functions.map((f,i)=>[refs[i],f])));
    if(onFunctions)onFunctions(new Map(program.functions.map((f,i)=>[f.semanticHash,refs[i]])));
    return {revision:row.revision,parent:row.parent,root:row.root,program};
  }
