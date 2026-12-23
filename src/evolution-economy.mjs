// Local economic observations are not portable mathematical evidence.
// One cost receipt per exact evidence/runtime context, no write on a cache hit.
import {hostname,cpus} from "node:os";
import {canonical,hashObject} from "./snapshot.mjs";
import {selectOptimizationPortfolio} from "./native-arithmetic-economy.mjs";
import {z} from "./zero-dep-schema.mjs";
const id=z.string().regex(/^[a-f0-9]{64}$/),natural=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const verificationTimingSchema="gs-code/verification-timing-v1";
let environment;
export function verificationEnvironment(){
  return environment??=hashObject(["gs-code/verification-environment-v1",hostname(),cpus()[0]?.model??"",
    process.platform,process.arch,process.versions.node,process.versions.v8]);
}
export const verificationCostKey=(evidence,environment=verificationEnvironment())=>
  hashObject([verificationTimingSchema,evidence,environment]);
export const verificationTimingBody=z.strictObject({schema:z.literal(verificationTimingSchema),
  key:id,environment:id,evaluator:id,experiment:id,evidence:id,wallNs:natural,cpuNs:natural,evidenceBytes:natural})
  .refine(b=>b.key===verificationCostKey(b.evidence,b.environment),"Inconsistent verification cost context");
export const isVerificationTiming=r=>r.kind==="timing"&&r.body.schema===verificationTimingSchema;
export const evidenceBytes=record=>Buffer.byteLength(JSON.stringify(canonical(record)));
export function verificationMeasurement(record,wallNs,cpuNs){
  const environment=verificationEnvironment();
  return verificationTimingBody.parse({schema:verificationTimingSchema,key:verificationCostKey(record.id,environment),
    environment,evaluator:record.body.evaluator,experiment:record.body.experiment,evidence:record.id,
    wallNs,cpuNs,evidenceBytes:evidenceBytes(record)});
}
export function verificationTimer(){
  const start=process.hrtime.bigint(),cpu=process.cpuUsage();
  return ()=>{const usage=process.cpuUsage(cpu);return {wallNs:Number(process.hrtime.bigint()-start),
    cpuNs:(usage.user+usage.system)*1000};};
}
export const economicRequest=z.strictObject({budgetMs:natural,valuePerCaseMs:natural,exploreUnmeasured:z.boolean().optional()});
export function verificationPortfolio(items,request,observations,evaluator){
  const {budgetMs,valuePerCaseMs,exploreUnmeasured=true}=economicRequest.parse(request),
    budget=BigInt(budgetMs)*1000000n,value=BigInt(valuePerCaseMs)*1000000n,environment=verificationEnvironment(),
    candidates=[],unknown=[],rows=[];
  for(const work of items){
    if(!work.automatic)continue;
    const samples=observations(work.experiment).filter(r=>r.environment===environment);
    if(!samples.length){unknown.push(work.id);continue;}
    // Exact experiment on this host; an older evaluator is explicitly a
    // forecast, not a current measured runtime or a guarantee.
    const cost=BigInt(samples.reduce((max,r)=>Math.max(max,r.wallNs),1)),cases=Math.max(1,work.localCases);
    const benefit=value*BigInt(cases);
    candidates.push({key:work.id,cost,benefit});
    rows.push({work:work.id,experiment:work.experiment,caseCount:cases,estimatedCostNs:String(cost),
      assignedBenefitNs:String(benefit),samples:samples.length,
      basis:samples.some(r=>r.evaluator===evaluator)?"same-evaluator":"historical-evaluator"});
  }
  const selected=selectOptimizationPortfolio(candidates,budget);
  return {schema:"gs-code/verification-economy-v1",budgetMs,valuePerCaseMs,method:selected.method,
    selected:selected.selected,estimatedCostNs:String(selected.cost),estimatedNetNs:String(selected.net),
    measuredCandidates:rows,unmeasured:unknown,
    ...(exploreUnmeasured&&budget>0n&&!selected.selected.length&&unknown.length?{exploration:unknown[0]}:{}),
    scope:"Soft wall-time forecast for exact experiments from local measurements. Case value is supplied by the caller, not inferred truth or correctness. Unmeasured candidates remain eligible for explicit work or exploration; a running verification may exceed its estimate."};
}
