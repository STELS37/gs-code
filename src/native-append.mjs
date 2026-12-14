// An exact append recurrence is a pure step of the form
// S' = S ++ [e0(S,i,...), ..., ek(S,i,...)]. All suffix values see the
// old state. The prefix is private to the iteration and never escapes.
// The structural certificate is shared by the interpreter, optimizer and
// constructive length proof; no externally supplied certificate is trusted.
import {isNativeInvocation} from "./native-values.mjs";
const cache=new WeakMap();
export function nativeAppendPlan(fn){
  if(!fn)return;
  const immutable=Object.isFrozen(fn);
  if(immutable&&cache.has(fn))return cache.get(fn);
  let plan;
  const {body,parameters,requires,resultType}=fn;
  if(resultType==="ints"&&parameters[0]?.type==="ints"&&!requires.length&&
    body.op==="ints_concat"&&body.args.length===2){
    const [prefix,suffix]=body.args;
    if(prefix.op==="var"&&prefix.name===parameters[0].name&&suffix.op==="ints"&&suffix.args.length&&
      suffix.args.every(e=>e.type==="int")){
      const seen=new Set(),pending=suffix.args.slice();
      let pure=true,indexedReads=true;
      while(pending.length){
        const e=pending.pop();
        if(seen.has(e))continue;
        seen.add(e);
        if(isNativeInvocation(e)){pure=false;break;}
        for(let i=0;i<(e.args?.length??0);i++){
          const a=e.args[i];
          // Avoid inlining a suffix that materializes or scans the growing
          // prefix. Indexed reads and length queries are constant-time.
          if(a.op==="var"&&a.name===parameters[0].name&&
            !(i===0&&(e.op==="ints_get"||e.op==="ints_len")))indexedReads=false;
          pending.push(a);
        }
      }
      if(pure){
        // Inlining must not expand a compact shared DAG exponentially.
        // This is a cost decision only; the ordinary evaluator/emitter
        // remains available for every valid step.
        const occurrences=suffix.args.slice();
        let work=0,inline=indexedReads;
        while(occurrences.length){
          if(++work>4*seen.size+16){inline=false;break;}
          for(const a of occurrences.pop().args??[])occurrences.push(a);
        }
        plan=Object.freeze({parameters:Object.freeze(parameters.map(p=>p.name)),
          suffix:Object.freeze(suffix.args.slice()),width:suffix.args.length,inline});
      }
    }
  }
  if(immutable)cache.set(fn,plan);
  return plan;
}
export function executeNativeAppend(plan,op,source,seed,captures,evaluate){
  const counted=op==="iterate";
  if(counted?source<=0n:source.length===0)return seed;
  const state=seed.slice(),env=new Map([[plan.parameters[0],state]]);
  const captureStart=counted?2:3;
  for(let j=0;j<captures.length;j++)env.set(plan.parameters[captureStart+j],captures[j]);
  function append(index,value){
    if(!counted)env.set(plan.parameters[1],value);
    env.set(plan.parameters[counted?1:2],index);
    // Compute the whole suffix before changing state, including when a
    // later suffix value reads the previous length or last element.
    const values=plan.suffix.map(e=>evaluate(e,env));
    for(const v of values)state.push(v);
  }
  if(counted){
    for(let i=0n;i<source;i++)append(i);
  }else{
    const text=typeof source==="string";
    for(let i=0;i<source.length;i++)append(BigInt(i),text?BigInt(source.charCodeAt(i)):source[i]);
  }
  return Object.freeze(state);
}
