// Canonical program object graph shared by all persistence adapters.
// A revision root is independent of the physical storage format.
import {hashObject} from "./snapshot.mjs";
import {validateNativeProgram,nativeProgramIdentityIndex} from "./native-language.mjs";
import {shareNativeExpressionRoots,nativeExpressionObject,nativeExpressionObjectHash} from "./native-expression-graph.mjs";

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
  if(!refs.length)throw new Error("Expected nonempty native function index");
  const levels=[];
  let children=refs,level=0,rehashed=0,reused=0;
  do{
    const chunks=[];
    for(let i=0;i<children.length;i+=32){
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

// Both program decoding and durable task references use the same
// content-hash, kind, and expression-depth validation.
export function createNativeObjectReader(loadObject){
    const memo=new Map();
    const get=(hash,kind)=>{
      if(!isHash(hash))throw new Error("Invalid native object reference");
      let value=memo.get(hash);
      if(!value){
        value=loadObject(hash);
        if(!value)throw new Error("Missing native object "+hash);
        if(hashObject(value)!==hash)throw new Error("Native object fingerprint mismatch "+hash);
        memo.set(hash,value);
      }
      if(value.kind!==kind)throw new Error("Native object kind mismatch");
      return value;
    };
    const expressions=new Map(),visiting=new Set();
    const expression=(hash,depth=0)=>{
      if(depth>128)throw new Error("Native stored expression nesting exceeds 128");
      if(expressions.has(hash)){
        const entry=expressions.get(hash);
        if(depth+entry.height>128)throw new Error("Native stored expression nesting exceeds 128");
        return entry;
      }
      if(visiting.has(hash))throw new Error("Native stored expression cycle");
      visiting.add(hash);
      const {kind,children,...fields}=get(hash,"expression");
      if(children!==undefined&&!Array.isArray(children))throw new Error("Invalid native stored expression children");
      const args=children?.map(h=>expression(h,depth+1));
      const height=args?.reduce((n,a)=>Math.max(n,a.height+1),0)??0;
      const value={...fields,...(args===undefined?{}:{args:args.map(a=>a.value)})};
      const entry={height,value};expressions.set(hash,entry);visiting.delete(hash);return entry;
    };
    return {get,expression};
}
export function decodeProgramObjects(row,loadObject,{prior,onFunctions}={}){
    if(!row)throw new Error("Native store revision not found");
    const {get,expression}=createNativeObjectReader(loadObject);
    const {kind,functions,functionsRoot,functionCount,...fields}=get(row.root,"program");
    const graph=fields.schema===nativeGraphSchema;
    if(graph&&(functions!==undefined||fields.semanticHash!==undefined||row.semanticHash!==row.root))
      throw new Error("Invalid native graph program root");
    // Also understand the previous flat root representation.
    const readIndex=(hash,expectedLevel,depth=0)=>{
      if(depth>16)throw new Error("Native function index nesting exceeds 16");
      const node=get(hash,"function-index");
      if(!Number.isSafeInteger(node.level)||node.level<0||
        (expectedLevel!==undefined&&node.level!==expectedLevel)||
        !Array.isArray(node.children)||node.children.length<1||node.children.length>32)
        throw new Error("Invalid native function index");
      return node.level===0?node.children:node.children.flatMap(h=>readIndex(h,node.level-1,depth+1));
    };
    const refs=functions??readIndex(functionsRoot);
    if(!Array.isArray(refs)||(functions===undefined&&refs.length!==functionCount))
      throw new Error("Native function index count mismatch");
    const reusable=programFunctions.get(prior);
    const program=validateNativeProgram({...fields,...(graph?{semanticHash:row.root}:{}),functions:refs.map(hash=>{
      const old=reusable?.get(hash);
      if(old)return old;
      const {kind,body,requires,ensures,...f}=get(hash,"function");
      if(graph&&f.semanticHash!==undefined)throw new Error("Invalid native graph function record");
      return {...f,...(graph?{semanticHash:hash}:{}),body:expression(body).value,requires:requires.map(h=>expression(h).value),ensures:ensures.map(h=>expression(h).value)};
    })},{prior});
    if(program.semanticHash!==row.semanticHash)throw new Error("Native revision fingerprint mismatch");
    programFunctions.set(program,new Map(program.functions.map((f,i)=>[refs[i],f])));
    if(onFunctions)onFunctions(new Map(program.functions.map((f,i)=>[f.semanticHash,refs[i]])));
    return {revision:row.revision,parent:row.parent,root:row.root,program};
  }
