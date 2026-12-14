// Canonical program object graph shared by all persistence adapters.
// A revision root is independent of the physical storage format.
import {hashObject} from "./snapshot.mjs";
import {validateNativeProgram} from "./native-language.mjs";

export const isNativeObjectHash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const isHash=isNativeObjectHash;
const programFunctions=new WeakMap();
export function encodeProgramObjects(input,storeObject,prior=new Map()){
    const program=validateNativeProgram(input);
    function put(value,state){
      const hash=hashObject(value);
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
    const expression=e=>{
      const {args,...fields}=e;
      return put({kind:"expression",...fields,...(args?{children:args.map(expression)}:{})},state);
    };
    const functions=program.functions.map(f=>{
      let ref=prior.get(f.semanticHash);
      if(ref){
        reusedFunctions++;
        if(!state.seen.has(ref)){state.seen.add(ref);state.reused++;}
      }else{
        const {body,requires,ensures,...fields}=f;
        ref=put({kind:"function",...fields,body:expression(body),
          requires:requires.map(expression),ensures:ensures.map(expression)},state);
      }
      refs.set(f.semanticHash,ref);
      return ref;
    });
    // Fixed fanout keeps revision roots small. A local expression change
    // writes its ancestors, a function, and only the touched index path.
    const fanout=32;
    let level=0,layer=functions;
    do{
      const chunks=[];
      for(let i=0;i<layer.length;i+=fanout)
        chunks.push(put({kind:"function-index",level,children:layer.slice(i,i+fanout)},state));
      layer=chunks;level++;
    }while(layer.length>1);
    const root=put({kind:"program",schema:program.schema,semanticHash:program.semanticHash,
      functionCount:functions.length,functionsRoot:layer[0]},state);
    programFunctions.set(program,new Map(program.functions.map((f,i)=>[functions[i],f])));
    return {saved:{root,inserted:state.inserted,reused:state.reused,reusedFunctions,
      serializedFunctions:program.functions.length-reusedFunctions,objectsVisited:state.seen.size},refs};
}

export function decodeProgramObjects(row,loadObject,{prior,onFunctions}={}){
    if(!row)throw new Error("Native store revision not found");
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
    const expression=(hash,depth=0)=>{
      if(depth>128)throw new Error("Native stored expression nesting exceeds 128");
      const {kind,children,...fields}=get(hash,"expression");
      return {...fields,...(children===undefined?{}:{args:children.map(h=>expression(h,depth+1))})};
    };
    const {kind,functions,functionsRoot,functionCount,...fields}=get(row.root,"program");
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
    const program=validateNativeProgram({...fields,functions:refs.map(hash=>{
      const old=reusable?.get(hash);
      if(old)return old;
      const {kind,body,requires,ensures,...f}=get(hash,"function");
      return {...f,body:expression(body),requires:requires.map(h=>expression(h)),ensures:ensures.map(h=>expression(h))};
    })});
    if(program.semanticHash!==row.semanticHash)throw new Error("Native revision fingerprint mismatch");
    programFunctions.set(program,new Map(program.functions.map((f,i)=>[refs[i],f])));
    if(onFunctions)onFunctions(new Map(program.functions.map((f,i)=>[f.semanticHash,refs[i]])));
    return {revision:row.revision,parent:row.parent,root:row.root,program};
  }
