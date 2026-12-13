// Compare independently specified, finite behavior scenarios against execution
// observations bound to exact source snapshots. This does not execute target code
// or infer expected behavior from an existing implementation.
import {isDeepStrictEqual} from "node:util";
import {assertSnapshot,canonical} from "./snapshot.mjs";

function index(items,description) {
  if(!Array.isArray(items)) throw new Error(description+" must be an array");
  const map=new Map();
  for(const item of items) {
    if(!item||typeof item.id!=="string"||!item.id.trim()||map.has(item.id))
      throw new Error(description+" contains a missing or duplicate scenario ID");
    map.set(item.id,item);
  }
  return map;
}
function isOutcome(o) {
  return o && typeof o==="object" && (o.kind==="return"&&Object.hasOwn(o,"value")||
    o.kind==="throw"&&typeof o.name==="string"&&typeof o.message==="string");
}
function same(a,b) {return isDeepStrictEqual(canonical(a),canonical(b));}
export function verifyBehavior(before,after,oracle,baseline,candidate) {
  assertSnapshot(before);assertSnapshot(after);
  if(oracle?.schema!=="gs-code/oracle-v1") throw new Error("Expected gs-code/oracle-v1");
  const scenarios=index(oracle.scenarios,"Oracle scenarios");
  if(!scenarios.size) throw new Error("Oracle contains no scenarios");
  for(const s of scenarios.values())
    if(!isOutcome(s.before)||Object.hasOwn(s,"after")&&!isOutcome(s.after))
      throw new Error("Invalid expected outcome: "+s.id);
  const receipts=[[baseline,before,"Baseline"],[candidate,after,"Candidate"]];
  const maps=receipts.map(([receipt,graph,label])=>{
    if(receipt?.schema!=="gs-code/observations-v1"||receipt.snapshotHash!==graph.snapshotHash)
      throw new Error(label+" observations do not match the source snapshot");
    const m=index(receipt.scenarios,label+" observations");
    for(const item of m.values()) {
      if(!scenarios.has(item.id)) throw new Error(label+" contains an undeclared scenario: "+item.id);
      if(!isOutcome(item.outcome)) throw new Error(label+" contains an invalid outcome: "+item.id);
    }
    return m;
  });
  const [old,newer]=maps;
  const cases=[...scenarios.values()].sort((a,b)=>a.id.localeCompare(b.id,"en")).map(s=>{
    const a=old.get(s.id)?.outcome,b=newer.get(s.id)?.outcome;
    const expectedAfter=Object.hasOwn(s,"after")?s.after:s.before;
    const baselineStatus=a===undefined?"missing":same(a,s.before)?"passed":"failed";
    const candidateStatus=b===undefined?"missing":same(b,expectedAfter)?"passed":"failed";
    return {id:s.id,mode:Object.hasOwn(s,"after")?"specified-change":"preserve",
      baselineStatus,candidateStatus,expectedBefore:s.before,expectedAfter,
      ...(a===undefined?{}:{observedBefore:a}),...(b===undefined?{}:{observedAfter:b})};
  });
  const failures=cases.filter(c=>c.baselineStatus==="failed"||c.candidateStatus==="failed");
  const missing=cases.filter(c=>c.baselineStatus==="missing"||c.candidateStatus==="missing");
  const compilerErrors=[...before.diagnostics,...after.diagnostics].filter(d=>d.category==="Error");
  return {schema:"gs-code/behavior-v1",before:before.snapshotHash,after:after.snapshotHash,
    status:failures.length||compilerErrors.length?"failed":missing.length?"incomplete":"passed",
    cases,failures:failures.map(c=>c.id),missing:missing.map(c=>c.id),compilerErrors,
    scope:"only the declared scenarios; observations are supplied by the external runner, not proofs"};
}
