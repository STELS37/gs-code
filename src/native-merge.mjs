// Three-way merge of typed native expressions, independent of textual layout.
// Existing function signatures and clause positions are stable; concurrent
// append-only declaration additions merge by name and exact identity.
// Concurrent replacement of the same semantic region is reported, not guessed.
import {hashObject} from "./snapshot.mjs";
import {validateNativeProgram,nativeNodeIdentity} from "./native-language.mjs";

const same=(a,b)=>a===b||hashObject(a)===hashObject(b);
const shape=e=>{const {args,...fields}=e;return {...fields,arity:args?.length??null};};
const signature=f=>({name:f.name,parameters:f.parameters,resultType:f.resultType,
  requires:f.requires.length,ensures:f.ensures.length});

export function mergeNativePrograms(base,current,candidate){
  base=validateNativeProgram(base);
  current=validateNativeProgram(current);
  candidate=validateNativeProgram(candidate);
  const conflicts=[];
  const equalExpression=(a,b)=>a===b||nativeNodeIdentity(base,a)===nativeNodeIdentity(base,b);
  function conflict(target,b,c,p){
    const identity=target.section==="program"?hashObject:e=>nativeNodeIdentity(base,e);
    conflicts.push({target,base:identity(b),current:identity(c),candidate:identity(p)});
    return c;
  }
  const count=base.functions.length;
  if(!same(base.functions.map(signature),current.functions.slice(0,count).map(signature))||
     !same(base.functions.map(signature),candidate.functions.slice(0,count).map(signature))){
    conflict({section:"program"},base.functions.map(signature),current.functions.map(signature),candidate.functions.map(signature));
    return {status:"conflict",conflicts};
  }
  function mergeExpression(b,c,p,target){
    if(equalExpression(c,p)||equalExpression(b,p))return c;
    if(equalExpression(b,c))return p;
    // A parent replacement may change the meaning of descendants; never
    // splice a concurrent child edit into a differently shaped expression.
    if(!Array.isArray(b.args)||!same(shape(b),shape(c))||!same(shape(b),shape(p)))
      return conflict(target,b,c,p);
    return {...c,args:b.args.map((arg,i)=>mergeExpression(arg,c.args[i],p.args[i],
      {...target,path:[...target.path,i]}))};
  }
  const functions=base.functions.map((b,i)=>{
    const c=current.functions[i],p=candidate.functions[i];
    if(c.semanticHash===p.semanticHash||b.semanticHash===p.semanticHash)return c;
    if(b.semanticHash===c.semanticHash)return p;
    const {semanticHash,...fields}=c;
    const target={function:b.name,path:[]};
    return {...fields,
      body:mergeExpression(b.body,c.body,p.body,{...target,section:"body"}),
      requires:b.requires.map((e,j)=>mergeExpression(e,c.requires[j],p.requires[j],{...target,section:"requires",clause:j})),
      ensures:b.ensures.map((e,j)=>mergeExpression(e,c.ensures[j],p.ensures[j],{...target,section:"ensures",clause:j}))};
  });
  const additions=new Map(current.functions.slice(count).map(fn=>[fn.name,fn]));
  for(const proposed of candidate.functions.slice(count)){
    const existing=additions.get(proposed.name);
    if(!existing){additions.set(proposed.name,proposed);continue;}
    if(existing.semanticHash!==proposed.semanticHash)conflicts.push({
      target:{function:proposed.name,section:"declaration",path:[]},base:null,
      current:existing.semanticHash,candidate:proposed.semanticHash});
  }
  if(conflicts.length)return {status:"conflict",conflicts};
  functions.push(...additions.values());
  return {status:"merged",program:validateNativeProgram({schema:base.schema,functions},{prior:current})};
}
