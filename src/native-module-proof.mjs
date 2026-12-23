// Absolute, independent input-domain goals for appended declarations.  The
// candidate provides the new signature, never a substitute before.result.
import {compileNativeTask,nativeTaskGoalViews,verifyNativeRelationCertificate} from "./native-proof.mjs";
import {isNativeObjectHash,nativeGraphSchema} from "./native-program-codec.mjs";
import {hashObject} from "./snapshot.mjs";

export const nativeModuleProofSchema="gs-code/native-module-proof-v1";
const fail=message=>{throw new Error("Native module proof: "+message);};
export function moduleProofAcceptance(receipt){
  return receipt?.moduleProof!==undefined?receipt:receipt?.acceptance?.moduleProof!==undefined?receipt.acceptance:undefined;
}

export function compileNativeModuleGoalTask(baseline,program,goals){
  if(program.schema!==nativeGraphSchema||baseline.schema!==program.schema)fail("requires the pinned native graph schema");
  if(!Array.isArray(goals)||!goals.length||goals.length>32||
    goals.some(g=>!g||typeof g!=="object"||Array.isArray(g)||g.domain!=="inputs"))
    fail("requires 1–32 independent typed goals with domain inputs");
  const newNames=new Set(program.functions.slice(baseline.functions.length).map(f=>f.name));
  for(const {function:name} of goals)if(!newNames.has(name))fail("goal must select an appended declaration: "+name);
  const task=compileNativeTask(program,goals);
  for(const goal of nativeTaskGoalViews(program,task)){
    const pending=[goal.when,...goal.ensures],seen=new Set();
    while(pending.length){
      const e=pending.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="var"&&e.name==="before.result")fail("new declaration goal cannot reference before.result");
      for(const child of e.args??[])pending.push(child);
    }
  }
  return task;
}

export async function createNativeModuleProof(verifier,base,program,moduleLayout,task){
  const goalsReport=await verifier.verifyGoals(program,program,task);
  if(goalsReport.status!=="proven"||goalsReport.goals.some(g=>g.status!=="proven"))
    return {status:"unproven-module-goal",goals:goalsReport.goals};
  const certificates=[];
  for(const [i,goal] of task.goals.entries()){
    const selector={kind:"goal",goal};
    const result=await verifier.relationCertificate(program,program,selector,goalsReport.goals[i]?.obligationHash);
    if(result.status!=="available"||result.certificate?.claim!=="proven")
      return {status:"unreplayable-module-goal",function:goal.function,reason:result.reason??result.status};
    certificates.push(result.certificate);
  }
  return {status:"proven",moduleProof:{schema:nativeModuleProofSchema,baseRevision:base.revision,baseRoot:base.root,
    baseline:base.program.semanticHash,programSchema:program.schema,candidate:program.semanticHash,
    ownership:hashObject(moduleLayout),goalsHash:task.goalsHash,goals:task.goals,certificates}};
}

// On journal replay verify binding to authenticated records without running
// the mathematical evaluator on every open. Commit/replay verification below
// reconstructs obligations once from the exact typed candidate.
function lifecycleBody(receipt){
  if(receipt?.acceptance?.moduleProof===undefined)return null;
  const {acceptance,...lifecycle}=receipt;
  return lifecycle;
}
export function moduleProofActiveGoals(lifecycle){
  const count=lifecycle.evidence?.active??0;
  return {status:count?"proven":"not-required",count,lifecycleHash:hashObject(lifecycle.receipt??null)};
}
export function validateNativeModuleProofBinding(receipt,{revision,base,candidate,layout,hasAnchor,fenced=false,activeCount}){
  const acceptance=moduleProofAcceptance(receipt);
  if(!acceptance)return;
  const p=acceptance.moduleProof;
  if(!["proven","unchecked","unknown"].includes(acceptance.programStatus)||acceptance.behaviorStatus!=="preserved"||
    !p||p.schema!==nativeModuleProofSchema||!hasAnchor||!base||
    p.baseRevision!==revision-1||p.baseRoot!==base.root||p.baseline!==base.semanticHash||
    p.programSchema!==nativeGraphSchema||p.candidate!==candidate||!isNativeObjectHash(p.ownership)||
    layout!==undefined&&hashObject(layout)!==p.ownership||
    !isNativeObjectHash(p.goalsHash)||!Array.isArray(p.goals)||p.goals.length<1||p.goals.length>32||
    !Array.isArray(p.certificates)||p.certificates.length!==p.goals.length||
    p.certificates.some(cert=>cert?.schema!=="gs-code/native-relation-certificate-v1"||cert.kind!=="goal"||
      cert.claim!=="proven"||!isNativeObjectHash(cert.obligationHash)))
    fail("receipt does not identify this proven program, parent and ownership");
  if(fenced||p.activeGoals!==undefined){
    const state=p.activeGoals,lifecycle=lifecycleBody(receipt);
    if(!state||!Number.isSafeInteger(state.count)||state.count<0||
      state.status!==(state.count?"proven":"not-required")||
      activeCount!==undefined&&state.count!==activeCount||
      Boolean(state.count)!==Boolean(lifecycle)||
      state.lifecycleHash!==hashObject(lifecycle))
      fail("active goals evidence differs from the pinned lifecycle");
  }
  return p;
}

export function verifyNativeModuleProofReceipt(receipt,base,{revision,program},moduleLayout,{fenced=false,activeCount}={}){
  const p=validateNativeModuleProofBinding(receipt,{revision,base:{root:base.root,semanticHash:base.program.semanticHash},
    candidate:program.semanticHash,layout:moduleLayout,hasAnchor:moduleLayout!==undefined,fenced,activeCount});
  if(!p)fail("exact module proof receipt required");
  if(base.revision!==p.baseRevision||program.schema!==p.programSchema)fail("program or baseline schema mismatch");
  if(program.functions.length<=base.program.functions.length||
    base.program.functions.some((fn,i)=>fn.semanticHash!==program.functions[i]?.semanticHash))
    fail("program is not an additive extension of the pinned parent");
  if(moduleProofAcceptance(receipt).programStatus==="unchecked"&&program.functions.some(f=>f.ensures.length))
    fail("cannot mark declared program contracts unchecked");
  const task=compileNativeModuleGoalTask(base.program,program,p.goals);
  if(task.goalsHash!==p.goalsHash||hashObject(task.goals)!==hashObject(p.goals))fail("typed goal identity mismatch");
  const results=task.goals.map((goal,i)=>verifyNativeRelationCertificate(program,program,{kind:"goal",goal},p.certificates[i]));
  if(results.some(r=>r.status!=="verified"||r.claim!=="proven"))
    fail("independent certificate rejected: "+results.find(r=>r.status!=="verified"||r.claim!=="proven").reason);
  return {status:"verified",goalsHash:p.goalsHash,goals:results};
}
