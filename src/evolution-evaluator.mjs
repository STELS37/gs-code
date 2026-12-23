// Exact native evaluator semantics. Research storage, scheduling and UI are
// deliberately outside this executable dependency graph.
import {canonical} from "./snapshot.mjs";
import {validateNativeProgram} from "./native-language.mjs";
import {exportNativeProgramGraph,isNativeProgramGraph} from "./native-program-codec.mjs";
import {createNativeVerifier,verifyNativeCertificate,verifyNativeRelationCertificate} from "./native-proof.mjs";
import {compileNativeModule} from "./native-codegen.mjs";
import {z} from "./zero-dep-schema.mjs";

const id=z.string().regex(/^[a-f0-9]{64}$/),text=z.string().trim().min(1),json=z.json();
export const evolutionMetric=z.strictObject({name:text,unit:text,baseline:z.number().finite(),candidate:z.number().finite()});
const metric=evolutionMetric;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const fail=msg=>{throw new Error("GS evolution: "+msg);};
const own=(o,k)=>Object.hasOwn(o,k);
const verdict=z.enum(["positive","negative","inconclusive"]);
export const evolutionEvidenceBody=z.strictObject({experiment:id,evaluator:id,report:z.strictObject({
  verdict,behavior:z.strictObject({status:text,identical:z.number().int().nonnegative(),
    functions:z.array(json),unexpectedChanges:z.number().int().nonnegative(),unresolved:z.number().int().nonnegative()}),
  goals:z.strictObject({status:text,goals:z.array(json)}).optional(),
  contracts:z.strictObject({status:text,functions:z.array(json)}),
  certificates:z.array(json),metrics:z.array(metric),scope:text})});
export function assertProgram(record){
  const p=validateNativeProgram(record.body.program);
  const wire=isNativeProgramGraph(record.body.program)?exportNativeProgramGraph(p):p;
  if(!equal(wire,record.body.program))fail("program is not canonical");
  return p;
}
function row(value){
  const result={};
  for(const k of ["name","function","goal","goalHash","status","counterexample"])
    if(own(value,k))result[k]=value[k];
  return result;
}
export async function evaluateEvolutionExperiment(record,get){
  const {baseline,candidate,goals}=record.body;
  const before=assertProgram(get(baseline)),after=assertProgram(get(candidate));
  const intended=goals?[...new Set(goals.map(g=>g.function))]:[];
  const verifier=await createNativeVerifier({solver:"native",proofSpace:false});
  try{
    const behavior=await verifier.compareBehavior(before,after,{intendedChanges:intended});
    const task=goals?await verifier.verifyGoals(before,after,goals):undefined;
    const contracts=await verifier.checkProgram(after);
    const certificates=[];
    for(const f of behavior.functions){
      if(f.status!=="preserved"||!f.certificateAvailable)continue;
      const selector={kind:"behavior",function:f.name};
      const result=await verifier.relationCertificate(before,after,selector);
      if(result.status!=="available")continue;
      const checked=verifyNativeRelationCertificate(before,after,selector,result.certificate);
      if(checked.status!=="verified")fail("independent certificate check failed for "+f.name);
      certificates.push({kind:"behavior",function:f.name,certificate:result.certificate});
    }
    for(let i=0;i<(task?.goals.length??0);i++){
      if(task.goals[i].status!=="proven"||!task.goals[i].certificateAvailable)continue;
      const selector={kind:"goal",goal:goals[i]};
      const result=await verifier.relationCertificate(before,after,selector);
      if(result.status!=="available")continue;
      if(verifyNativeRelationCertificate(before,after,selector,result.certificate).status!=="verified")
        fail("independent goal certificate check failed");
      certificates.push({kind:"goal",index:i,certificate:result.certificate});
    }
    for(const f of contracts.functions){
      if(f.status!=="proven"||!f.certificateAvailable)continue;
      const result=await verifier.certificate(after,f.name);
      if(result.status!=="available")continue;
      if(verifyNativeCertificate(after,f.name,result.certificate).status!=="verified")
        fail("independent contract certificate check failed for "+f.name);
      certificates.push({kind:"contract",function:f.name,certificate:result.certificate});
    }
    const unexpected=behavior.functions.filter(f=>!intended.includes(f.name)&&["changed","interface-changed"].includes(f.status));
    // A goal does not authorize arbitrary unproved collateral behavior.
    const unresolved=behavior.functions.filter(f=>["unknown","unreachable"].includes(f.status));
    const contractFailed=contracts.functions.some(f=>f.status==="failed");
    const contractUnknown=contracts.functions.some(f=>["unknown","unreachable"].includes(f.status));
    const verdict=unexpected.length||task?.status==="failed"||contractFailed?"negative":
      unresolved.length||task&&task.status!=="proven"||contractUnknown?"inconclusive":"positive";
    const report={verdict,behavior:{status:behavior.status,identical:behavior.identical,
      functions:behavior.functions.map(row),unexpectedChanges:unexpected.length,unresolved:unresolved.length},
      ...(task?{goals:{status:task.status,goals:task.goals.map(row)}}:{}),contracts:{status:contracts.status,functions:contracts.functions.map(row)},certificates,
      metrics:[{name:"emitted-js-size",unit:"bytes",
        baseline:Buffer.byteLength(compileNativeModule(before).source),
        candidate:Buffer.byteLength(compileNativeModule(after).source)}],
      scope:"Native return values and definedness on baseline-defined inputs, explicit typed result goals when supplied and candidate declared contracts. Positive refers to semantic checks, not measured performance or whole-application correctness."};
    return report;
  }finally{await verifier.close();}
}
