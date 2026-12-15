// Pure sequence state transitions with a compiler-owned private buffer.
// The recognizer is shared by the evaluator, emitter and length verifier.
// No caller-provided certificate is trusted. A step can append a fixed
// suffix or replace one existing cell, optionally under a pure guard.
// Every admitted operand read precedes mutation.
import {isNativeInvocation,nativeSequenceElementType} from "./native-values.mjs";
const cache=new WeakMap();
export function nativeSequenceBuilderPlan(fn,{totalCall}={}){
  if(!fn)return;
  // Contextual total-call evidence belongs to the caller's program,
  // not to a function-only cached recognizer.
  const immutable=Object.isFrozen(fn)&&!totalCall;
  if(immutable&&cache.has(fn))return cache.get(fn);
  let plan;
  const {body,parameters,requires,resultType}=fn;
  if(resultType==="ints"&&parameters[0]?.type==="ints"&&!requires.length){
    const isPrefix=e=>e?.op==="var"&&e.name===parameters[0].name;
    let update=body,guard,when;
    if(body.op==="if"){
      const [condition,yes,no]=body.args;
      if(isPrefix(no)){update=yes;guard=condition;when=true;}
      else if(isPrefix(yes)){update=no;guard=condition;when=false;}
    }
    const [prefix,second,third]=update.args??[];
    if(isPrefix(prefix)){
      const append=update.op==="ints_concat"&&second.op==="ints"&&second.args.length>0;
      const set=update.op==="ints_set"&&third!==undefined;
      const terms=append?second.args:set?[second,third]:undefined;
      if(terms?.every(e=>e.type==="int")){
        const roots=guard?[guard,...terms]:terms;
        const seen=new Set(),reads=new Set(),pending=roots.slice();
        let pure=true,indexedReads=true,independent=true;
        while(pending.length){
          const e=pending.pop();
          if(seen.has(e))continue;
          seen.add(e);
          if(e.op==="var")reads.add(e.name);
          if(isPrefix(e))independent=false;
          if(isNativeInvocation(e)&&!(e.op==="call"&&totalCall?.(e.callee))){pure=false;break;}
          for(let i=0;i<(e.args?.length??0);i++){
            const a=e.args[i];
            if(a.op==="var"&&a.name===parameters[0].name&&
              !(i===0&&(e.op==="ints_get"||e.op==="ints_len")))indexedReads=false;
            pending.push(a);
          }
        }
        if(pure){
          // Inlining must not expand compact DAGs or materialize/scan the
          // mutable prefix. These are cost decisions, not language limits.
          const occurrences=roots.slice();
          let work=0,inline=indexedReads;
          while(occurrences.length){
            if(++work>4*seen.size+16){inline=false;break;}
            for(const a of occurrences.pop().args??[])occurrences.push(a);
          }
          plan=Object.freeze({kind:append?"append":"set",parameters:Object.freeze(parameters.map(p=>p.name)),
            suffix:Object.freeze(terms.slice()),width:append?terms.length:0,inline,independent,reads:Object.freeze([...reads]),...(guard?{guard,when}:{})});
        }
      }
    }
  }
  if(immutable)cache.set(fn,plan);
  return plan;
}
// A variable-width suffix is still a private builder when neither its
// value nor its guard reads the accumulator. The caller establishes
// totality of the entire transition, including nested collection calls.
export function nativeConcatBuilderPlan(fn){
  if(!fn||fn.requires.length||fn.parameters[0]?.type!==fn.resultType||
    !(nativeSequenceElementType(fn.resultType)||fn.resultType==="text"))return;
  const name=fn.parameters[0].name,prefix=e=>e?.op==="var"&&e.name===name;
  let update=fn.body,guard,when;
  if(update.op==="if"){
    const [condition,yes,no]=update.args;
    if(prefix(no)){update=yes;guard=condition;when=true;}
    else if(prefix(yes)){update=no;guard=condition;when=false;}
  }
  if(!["ints_concat","seq_concat","text_concat"].includes(update.op)||!prefix(update.args[0]))return;
  const suffix=update.args[1],pending=guard?[suffix,guard]:[suffix],seen=new Set();
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(prefix(e))return;
    for(const a of e.args??[])pending.push(a);
  }
  return {suffix,guard,when};
}
export function nativeAppendPlan(fn){
  const plan=nativeSequenceBuilderPlan(fn);
  return plan?.kind==="append"&&!plan.guard?plan:undefined;
}
export function executeNativeAppend(plan,op,source,seed,captures,evaluate){
  const counted=op==="iterate";
  if(counted?source<=0n:source.length===0)return seed;
  const state=seed.slice(),env=new Map([[plan.parameters[0],state]]);
  const captureStart=counted?2:3;
  for(let j=0;j<captures.length;j++)env.set(plan.parameters[captureStart+j],captures[j]);
  function step(index,value){
    if(!counted)env.set(plan.parameters[1],value);
    env.set(plan.parameters[counted?1:2],index);
    if(plan.guard&&evaluate(plan.guard,env)!==plan.when)return;
    const values=plan.suffix.map(e=>evaluate(e,env));
    if(plan.kind==="set"){
      const [at,item]=values;
      if(at>=0n&&at<BigInt(state.length))state[Number(at)]=item;
    }else for(const v of values)state.push(v);
  }
  if(counted){
    for(let i=0n;i<source;i++)step(i);
  }else{
    const text=typeof source==="string";
    for(let i=0;i<source.length;i++)step(BigInt(i),text?BigInt(source.charCodeAt(i)):source[i]);
  }
  return Object.freeze(state);
}

// Shape-only induction for length proofs. Index/value expressions may
// contain calls; the proof caller establishes their totality separately.
// This deliberately does not enable an execution or mutation optimization.
export function nativeFixedSequenceLength(fn,resolve,memo=new Map()){
  if(!fn||fn.resultType!=="ints"||fn.parameters[0]?.type!=="ints"||fn.requires.length)return;
  if(memo.has(fn))return memo.get(fn);
  // Mark the unresolved entry before traversing dependencies. Canonical
  // GS has an acyclic call graph, but this also keeps shape inference total.
  memo.set(fn,undefined);
  const name=fn.parameters[0].name,seen=new Set(),pending=[fn.body];
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;seen.add(e);
    if(e.op==="var"&&e.name===name)continue;
    if(e.op==="ints_set"){pending.push(e.args[0]);continue;}
    if(e.op==="map_ints"){pending.push(e.args[0]);continue;}
    if(e.op==="if"){pending.push(e.args[1],e.args[2]);continue;}
    if(typeof resolve==="function"&&["call","iterate","fold"].includes(e.op)&&
      nativeFixedSequenceLength(resolve(e.callee),resolve,memo)){
      pending.push(e.args[e.op==="call"?0:1]);continue;
    }
    return;
  }
  const result=Object.freeze({kind:"set"});memo.set(fn,result);return result;
}
