// Admitted call substitution is a semantic projection of the existing
// typed program, not a second evaluator. Total calls use the ordinary
// linker; a partial helper is specialized only after the native proof
// kernel establishes the original caller's complete call-safety domain.
import {validateNativeProgram,nativeFunctionTotal} from "./native-language.mjs";
import {composeNativeTotalCalls} from "./native-link.mjs";
import {isNativeInvocation,isNativeIteration} from "./native-values.mjs";
import {createNativeCertificate,verifyNativeCertificate} from "./native-proof.mjs";
import {hashObject} from "./snapshot.mjs";

const cache=new WeakMap();
function remember(entries,key,result){
  // Results are compiler evidence. A caller retaining a receipt must
  // not be able to replace the graph later consumed by the verifier.
  const value=Object.freeze({...result,
    ...(result.requires?{requires:Object.freeze([...result.requires])}:{}),
    ...(result.dependencies?{dependencies:Object.freeze(result.dependencies.map(d=>Object.freeze({...d})))}:{})});
  entries.set(key,value);return value;
}
function closure(program,name){
  const functions=new Map(program.functions.map(f=>[f.name,f])),reachable=new Set(),seen=new Set(),pending=[name];
  while(pending.length){
    const current=pending.pop();
    if(reachable.has(current))continue;
    const fn=functions.get(current);
    if(!fn)throw Error("Unknown GS call dependency "+current);
    reachable.add(current);
    const expressions=[fn.body,...fn.requires];
    while(expressions.length){
      const e=expressions.pop();if(seen.has(e))continue;seen.add(e);
      if(isNativeInvocation(e)){
        // Recurrence substitution has its own definedness theorem. Do
        // not widen a step's contract using a direct-call certificate.
        if(isNativeIteration(e)&&!nativeFunctionTotal(program,e.callee))
          return {status:"unknown",reason:"partial-iteration:"+e.callee};
        pending.push(e.callee);
      }
      expressions.push(...(e.args??[]));
    }
  }
  return {status:"ready",functions:program.functions.filter(f=>reachable.has(f.name))};
}
function project(program,functions,name,admitted){
  return validateNativeProgram({schema:program.schema,functions:functions.map(f=>({
    name:f.name,parameters:f.parameters,resultType:f.resultType,body:f.body,
    requires:admitted&&f.name!==name?[]:f.requires,ensures:[]
  }))});
}
export function composeNativeAdmittedCalls(input,name,{allowIterations=false,maxWork=20000}={}){
  const program=validateNativeProgram(input);
  let entries=cache.get(program);
  if(!entries){entries=new Map();cache.set(program,entries);}
  const key=JSON.stringify([name,allowIterations,maxWork]);
  if(entries.has(key))return entries.get(key);
  const total=composeNativeTotalCalls(program,name,{allowIterations,maxWork});
  if(total.status==="equivalent"||!total.reason?.startsWith("partial-callee:")){
    return remember(entries,key,total);
  }
  const reachable=closure(program,name);
  if(reachable.status!=="ready")return reachable;
  // Postconditions are observations, not execution requirements. The
  // proof goal is call safety, not whether unrelated declared assertions
  // are true. Every reachable original body and requirement is retained.
  const safety=project(program,reachable.functions,name,false);
  const proof=createNativeCertificate(safety,name,{timeoutMs:Infinity,maxWork:100000});
  if(proof.status!=="call-safe"){
    const result={status:"unknown",reason:"call-admission-"+proof.status,
      ...(proof.reason?{detail:proof.reason}:{})};
    return remember(entries,key,result);
  }
  const checked=verifyNativeCertificate(safety,name,proof.certificate,{timeoutMs:Infinity,maxWork:200000});
  if(checked.status!=="verified"||checked.claim!=="call-safe")
    return {status:"unknown",reason:"call-admission-certificate-not-established"};
  // This private residual program is never published as a new GS program.
  // Only the chosen entry's return graph is extracted. Its input contract
  // is unchanged; the proved source domain justifies the substitution.
  const residual=project(program,reachable.functions,name,true),
    composed=composeNativeTotalCalls(residual,name,{allowIterations,maxWork});
  if(composed.status!=="equivalent")return composed;
  const dependencies=reachable.functions.filter(f=>f.name!==name)
    .map(f=>({name:f.name,semanticHash:f.semanticHash})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  const admission=Object.freeze({method:"checked-native-call-safety-v1",
    obligationHash:checked.obligationHash,claim:checked.claim,
    ...(checked.branches===undefined?{}:{branches:checked.branches}),
    ...(checked.steps===undefined?{}:{steps:checked.steps})});
  const result={...composed,dependencies,admission,
    executionHash:hashObject(["gs-code/admitted-call-composition-v1",dependencies,admission.obligationHash,composed.executionHash])};
  return remember(entries,key,result);
}
