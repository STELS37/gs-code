// Verify the old contract against the new implementation, using the existing
// compiler and proof engine. A valid new contract is not evidence that the
// previous guarantees were preserved. This is diagnostic, not an edit policy.
import {validateNativeProgram} from "./native-language.mjs";
import {hashObject} from "./snapshot.mjs";
import {mapNativeExpressionGraph,nativeExpressionObjectHash} from "./native-expression-graph.mjs";

const same=(a,b)=>a===b||hashObject(a)===hashObject(b);
const signature=f=>[f.resultType,f.parameters.map(p=>p.type)];
function rename(e,names){
  return mapNativeExpressionGraph([e],(node,args)=>node.op==="var"?{...node,name:names.get(node.name)??node.name}:
    args===undefined?node:{...node,args})[0];
}
const truth={op:"literal",value:true};

export async function compareNativeContracts(verifier,baseline,candidate){
  const before=validateNativeProgram(baseline),after=validateNativeProgram(candidate);
  const byName=new Map(after.functions.map(f=>[f.name,f]));
  const occupied=new Set(byName.keys()),probes=[],entries=[];
  for(const old of before.functions){
    const next=byName.get(old.name);
    if(old===next)continue;
    if(!next||!same(signature(old),signature(next))){
      entries.push({name:old.name,status:"interface-changed",reason:next?"Signature changed":"Function removed"});
      continue;
    }
    // The edit API preserves names; normalize parameter renames for other clients.
    const aligned=new Map(next.parameters.map((p,i)=>[p.name,old.parameters[i].name]));
    const newPre=next.requires.map(e=>rename(e,aligned)),newPost=next.ensures.map(e=>rename(e,aligned));
    const sameClauses=(a,b)=>a.length===b.length&&a.every((e,i)=>nativeExpressionObjectHash(e)===nativeExpressionObjectHash(b[i]));
    const preChanged=!sameClauses(old.requires,newPre),postChanged=!sameClauses(old.ensures,newPost);
    if(!preChanged&&!postChanged)continue;
    let name="gs_compat_"+hashObject(old.name).slice(0,16);
    while(occupied.has(name))name+="_";
    occupied.add(name);
    const names=new Map(),parameters=old.parameters.map((p,i)=>{
      let alias="gs_arg_"+i;
      while(alias===next.name)alias+="_";
      names.set(p.name,alias);
      return {name:alias,type:p.type};
    });
    const probe={name,parameters,resultType:old.resultType,
      requires:old.requires.map(e=>rename(e,names)),
      // Even with no old postcondition, prove that old admissible inputs
      // still reach a defined call under the new implementation.
      ensures:old.ensures.length?old.ensures.map(e=>rename(e,names)):[truth],
      body:{op:"call",callee:next.name,args:parameters.map(p=>({op:"var",name:p.name}))}};
    probes.push(probe);
    let promiseProbe,resultAlias;
    if(postChanged&&old.ensures.length){
      // Independently of the implementation, check whether the new promise
      // admits a result that would violate the old one on the common domain.
      // A free result parameter, rather than the candidate body, is essential.
      let promiseName=name+"_promise";
      while(occupied.has(promiseName))promiseName+="_";
      occupied.add(promiseName);
      resultAlias="gs_contract_result";
      while(parameters.some(p=>p.name===resultAlias))resultAlias+="_";
      const postNames=new Map(names);postNames.set("result",resultAlias);
      promiseProbe={name:promiseName,parameters:[...parameters,{name:resultAlias,type:old.resultType}],resultType:"bool",
        requires:[...old.requires.map(e=>rename(e,names)),...newPre.map(e=>rename(e,names)),...newPost.map(e=>rename(e,postNames))],
        ensures:old.ensures.map(e=>rename(e,postNames)),body:truth};
      probes.push(promiseProbe);
    }
    entries.push({name:old.name,preChanged,postChanged,probe,promiseProbe,resultAlias,original:old.parameters});
  }
  if(!entries.length)return undefined;
  let report;
  if(probes.length)report=await verifier.checkProgram(validateNativeProgram({
    schema:after.schema,functions:[...after.functions,...probes]
  }));
  const byProbe=new Map(report?.functions.map(f=>[f.name,f])??[]);
  const functions=entries.map(({probe,promiseProbe,resultAlias,original,...entry})=>{
    if(!probe)return entry;
    const evidence=byProbe.get(probe.name);
    const counterexample=evidence.counterexample;
    const mapped=counterexample?{...counterexample,arguments:Object.fromEntries(
      original.map((p,i)=>[p.name,counterexample.arguments[probe.parameters[i].name]]))}:undefined;
    let promiseImplication;
    if(promiseProbe){
      const promise=byProbe.get(promiseProbe.name),w=promise.counterexample;
      promiseImplication={status:promise.status,proofHash:promise.proofHash,
        ...(w?{counterexample:{arguments:Object.fromEntries(original.map((p,i)=>[p.name,w.arguments[probe.parameters[i].name]])),
          permittedResult:w.arguments[resultAlias],failedPreviousPostconditions:w.failedPostconditions}}:{}),
        ...(promise.reason?{reason:promise.reason}:{})};
    }
    return {...entry,status:evidence.status==="proven"?"preserved":evidence.status==="failed"?"regression":evidence.status,
      proofHash:evidence.proofHash,...(mapped?{counterexample:mapped}:{}),...(promiseImplication?{promiseImplication}:{}),
      ...(evidence.reason?{reason:evidence.reason}:{})};
  });
  const promises=functions.flatMap(f=>f.promiseImplication?[f.promiseImplication.status]:[]);
  return {schema:"gs-code/native-contract-compat-v1",baseline:before.semanticHash,candidate:after.semanticHash,
    ...(promises.length?{promiseStatus:promises.includes("failed")?"changed":promises.every(s=>s==="proven")?"preserved":"not-established"}:{}),
    status:functions.some(f=>f.status==="regression")?"regression":
      functions.every(f=>f.status==="preserved")?"preserved":"not-established",
    functions,scope:"Changed declared contracts: candidate execution on all formerly admissible inputs, including old postconditions and reachable call preconditions. When an existing postcondition changes, promiseImplication separately checks new postconditions imply old postconditions on the common domain; its witness is an allowed result, not necessarily an actual execution. This does not establish equivalence of undeclared behavior."};
}
