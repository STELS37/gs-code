import { nativeValueType, encodeNativeValue, decodeNativeValue, isNativeInvocation } from "./native-values.mjs";
import { renderNativeSource, admissionPath, carriedModuleOwners, partitionNativeModules, compileNativeModules, validateNativeModuleLayout, validateNativeModuleAdmission, renderNativeDeclaration, selectNativeModuleProgram } from "./native-source.mjs";
import { projectNativeSource, canonicalizeNativeSourceView, nativeProgramSourceNames, nativeProgramSourceScopes, mergeNativeSourceScopeNames, nativeSourceViewProfile, remapNativeSourceError } from "./native-source-view.mjs";
import { emitNativeModule, describeNativeOptimization, compileNativeModule } from "./native-codegen.mjs";
import { runNativeBatch, createNativeRevisionDemand } from "./native-computation.mjs";
import { normalizeArithmeticProfile, createNativeWorkCoordinator, createNativeResearchCapture, declarationOperation, decodeNativeDeclaration, linkNativeComponent, exportNativeComponent, planNativeArithmetic } from "./evolution.mjs";
import { compileNative, compileNativeDelta, validateNativeProgram, nativeValidationStats, runNativeProgram, nativeExactGoalResults, nativeArguments, nativeNodeIdentity, evaluateNative, compileNativeCohortTrace, nativeDependencies, nativeIntegerResultBound, nativeFunctionTotal } from "./native-language.mjs";
import { createNativeVerifier, compileNativeTask, describeNativeGoals, createNativeRepairScreen, createNativeRepairConjunction, nativeTaskGoalViews, restoreNativeTask } from "./native-proof.mjs";
import { nativeResourceClient, nativeResources, quoteNativeWorkspace, reserveNativeWorkspace } from "./native-resources.mjs";
import { encodeNativeExpressionGraph, nativeExpressionGraphHash, evaluateNativeGraph, nativeExpressionTransport, isNativeExpressionGraph, unpackNativeExpressionGraph, mapNativeExpressionGraph, nativeExpressionObjectHash, decodeNativeExpressionGraph, nativeExpressionGraphStats, shareNativeExpressionRoots } from "./native-expression-graph.mjs";
import { hashObject } from "./snapshot.mjs";
import { exportNativeProgramGraph, nativeGraphSchema, isNativeObjectHash } from "./native-program-codec.mjs";
import { nativeTaskId, prepareNativeHandoff, nativeOwnershipPublicationReceipt, isNativeOwnershipPublicationReceipt, compileNativeModuleGoalTask, createNativeModuleProof, moduleProofActiveGoals, moduleProofAcceptance, verifyNativeModuleProofReceipt, createNativeContextQuery } from "./native-program-journal.mjs";
import { Worker } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { synthesizeAffineFold, affineFoldFactor, summarizeAffineFold, composeAffineTransfers, applyAffineTransfer, executeAffineFold } from "./native-collection-opt.mjs";
import { synthesizeVectorFold, summarizeVectorFold, applyVectorFold, executeVectorFold, exactMatrixRuntime, multiplyExactMatrices } from "./native-sequence-demand.mjs";
import { readFileSync } from "node:fs";
import { nativeConstructiveResults, nativeDefaultExpression } from "./native-constructive.mjs";
import { isNativeArithmeticRegion } from "./native-polynomial.mjs";

// Semantic transactions edit canonical typed nodes, not source text.
// Each preview is bound to a revision; only explicit acceptance changes the head.

const own=(o,k)=>Object.hasOwn(o,k);
function object(value,required,optional=[]){
  if(!value||typeof value!=="object"||Array.isArray(value)||
     required.some(k=>!own(value,k))||Object.keys(value).some(k=>!required.includes(k)&&!optional.includes(k)))
    throw new Error("Invalid native edit object");
}
const copy=x=>structuredClone(x);
function rootOf(fn,target){
  if(target.section==="body"){
    if(target.clause!==undefined)throw new Error("Body has no clause index");
    return fn.body;
  }
  if(!["requires","ensures"].includes(target.section)||!Number.isSafeInteger(target.clause)||
     target.clause<0||target.clause>=fn[target.section].length)throw new Error("Invalid native clause");
  return fn[target.section][target.clause];
}
function at(node,path){
  if(!Array.isArray(path))throw new Error("Expected expression path");
  for(const i of path){
    if(!Number.isSafeInteger(i)||i<0||!Array.isArray(node.args)||i>=node.args.length)
      throw new Error("Expression path not found");
    node=node.args[i];
  }
  return node;
}
function replace(node,path,value,depth=0){
  if(depth===path.length)return value;
  const args=node.args.slice(),i=path[depth];args[i]=replace(args[i],path,value,depth+1);
  return {...node,args};
}
function find(program,name){
  const f=program.functions.find(fn=>fn.name===name);
  if(!f)throw new Error("Unknown native function "+name);
  return f;
}
function targetNode(program,target){
  object(target,["function","section","path"],["clause"]);
  return at(rootOf(find(program,target.function),target),target.path);
}
export function nativeNode(program,target){
  const node=targetNode(program,target);
  return {...copy(target),node:copy(program.schema===nativeGraphSchema?nativeExpressionTransport(node):node),
    nodeHash:nativeNodeIdentity(program,node)};
}
function editExpression(value){
  if(!isNativeExpressionGraph(value))return value;
  const roots=unpackNativeExpressionGraph(value);
  if(roots.length!==1)throw new Error("Expected one replacement expression root");
  return roots[0];
}
export function applyNativeEdits(program,operations){
  if(!Array.isArray(operations)||!operations.length)throw new Error("Expected semantic edits");
  let functions=program.functions.slice(),draftChanged=false;
  // Linking must not borrow a declaration whose identity is going to
  // change later in the same atomic edit. Earlier stable edits remain
  // eligible for exact component reuse.
  const pending=new Map();
  for(const op of operations)if(op?.kind!=="declare-function"&&typeof op?.target?.function==="string"){
    const name=op.target.function;
    pending.set(name,(pending.get(name)??0)+1);
  }
  for(const op of operations){
    const name=op?.target?.function;
    if(op?.kind!=="declare-function"&&pending.has(name)){
      const count=pending.get(name)-1;
      if(count)pending.set(name,count);else pending.delete(name);
    }
    if(op.kind==="declare-function"){
      object(op,["kind","target","declaration"]);
      object(op.target,["function","section","path"]);
      if(op.target.section!=="declaration"||!Array.isArray(op.target.path)||op.target.path.length||
        typeof op.target.function!=="string"||functions.some(f=>f.name===op.target.function))
        throw new Error("Invalid or occupied native declaration");
      functions.push(decodeNativeDeclaration(op.target.function,op.declaration));
      draftChanged=true;continue;
    }
    if(op.kind==="link-component")object(op,["kind","target","expectedNode","component","entry","arguments"]);
    else if(op.kind==="replace-expression")object(op,["kind","target","expectedNode","expression"]);
    else if(op.kind==="replace-operator")object(op,["kind","target","expectedNode","operator"]);
    else throw new Error("Unknown native edit "+op.kind);
    const current={schema:program.schema,functions};
    const node=targetNode(current,op.target);
    if(nativeNodeIdentity(program,node)!==op.expectedNode)throw new Error("Stale native expression");
    const index=functions.findIndex(f=>f.name===op.target.function);
    const {semanticHash,...fn}=functions[index];
    let expression;
    if(op.kind==="replace-operator"){
      if(!Array.isArray(node.args)||typeof op.operator!=="string")throw new Error("Expected operator expression");
      expression={op:op.operator,args:node.args};
    }else if(op.kind==="link-component"){
      if(op.target.section!=="body"||!Array.isArray(op.arguments)||typeof op.entry!=="string")
        throw new Error("Expected a body component invocation");
      const local=draftChanged?validateNativeProgram(current,{prior:program}):program;
      const linked=linkNativeComponent(local,op.component,op.entry,{caller:fn.name,callers:pending.keys()});
      functions.push(...linked.declarations);
      expression={op:"call",callee:linked.entry,args:op.arguments.map(arg=>editExpression(copy(arg)))};
    }else expression=editExpression(copy(op.expression));
    const root=replace(rootOf(fn,op.target),op.target.path,expression);
    if(op.target.section==="body")fn.body=root;
    else{
      const clauses=fn[op.target.section].slice();clauses[op.target.clause]=root;
      fn[op.target.section]=clauses;
    }
    functions[index]=fn;draftChanged=true;
  }
  return validateNativeProgram({schema:program.schema,functions},{prior:program});
}
// Existing edit operations are the durable handoff format. A changed
// subtree is recorded once, with its exact old node identity.
export function nativeEditDelta(before,after){
  const operations=[];
  const replace=(a,b,target)=>{
    if(a===b)return;
    const expectedNode=nativeNodeIdentity(before,a);
    if(expectedNode===nativeNodeIdentity(before,b))return;
    const {args:aa,...left}=a,{args:bb,...right}=b;
    if(aa&&bb&&aa.length===bb.length&&hashObject(left)===hashObject(right)){
      let repeated=false;
      if(before.schema===nativeGraphSchema){
        const pairs=new Set();
        for(let i=0;i<aa.length;i++){
          const old=nativeNodeIdentity(before,aa[i]),next=nativeNodeIdentity(before,bb[i]);
          if(old===next)continue;
          const key=old+next;
          if(pairs.has(key)){repeated=true;break;}
          pairs.add(key);
        }
      }
      // A shared change can affect an exponential number of source paths.
      // Record one compact parent replacement rather than enumerate them.
      if(!repeated){
        aa.forEach((child,i)=>replace(child,bb[i],{...target,path:[...target.path,i]}));
        return;
      }
    }
    operations.push({kind:"replace-expression",target,expectedNode,
      expression:copy(before.schema===nativeGraphSchema?nativeExpressionTransport(b):b)});
  };
  if(before.functions.length>after.functions.length)throw new Error("Handoff removed an existing function");
  for(let i=0;i<before.functions.length;i++){
    const a=before.functions[i],b=after.functions[i];
    if(a===b||a.semanticHash===b.semanticHash)continue;
    if(a.name!==b.name||a.resultType!==b.resultType||hashObject(a.parameters)!==hashObject(b.parameters)||
      a.requires.length!==b.requires.length||a.ensures.length!==b.ensures.length)
      throw new Error("Handoff signature changed");
    replace(a.body,b.body,{function:a.name,section:"body",path:[]});
    for(const section of ["requires","ensures"])a[section].forEach((e,clause)=>
      replace(e,b[section][clause],{function:a.name,section,clause,path:[]}));
  }
  for(const fn of after.functions.slice(before.functions.length))operations.push(declarationOperation(fn));
  return operations;
}
function summary(f,proof){
  return {name:f.name,parameters:copy(f.parameters),resultType:f.resultType,semanticHash:f.semanticHash,
    proofHash:proof.proofHash,status:proof.status,
    ...(proof.obligationHash?{obligationHash:proof.obligationHash,proofMethod:proof.proofMethod}:{}),
    ...(proof.counterexample?{counterexample:copy(proof.counterexample)}:{})};
}
const defaultPage=32;
function page(items,offset=0,limit=defaultPage){
  if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<0)
    throw new Error("Invalid native page");
  const result=items.slice(offset,offset+limit);
  return {items:result,total:items.length,offset,remaining:Math.max(0,items.length-offset-result.length)};
}
function behaviorPage(report,offset=0,limit=defaultPage){
  const {functions,...metadata}=report;
  const selected=page(functions,offset,limit);
  return {...metadata,functions:copy(selected.items),total:selected.total,offset:selected.offset,remaining:selected.remaining};
}
function goalPage(report,offset=0,limit=defaultPage){
  const {goals,...metadata}=report,selected=page(goals,offset,limit);
  return {...metadata,goals:copy(selected.items),total:selected.total,offset:selected.offset,remaining:selected.remaining};
}
// Compact replies project existing evidence only. Keep diagnostics intact
// for changed contracts, incomplete proofs and edits outside the task.
function briefEvidence(status,goals,behavior,compatibility){
  if(status!=="proven"||goals?.status!=="proven"||compatibility||
     behavior?.unexpectedChanges!==0||behavior.unresolved!==0||behavior.added!==0)return;
  return {status,taskGoals:{status:goals.status},behaviorImpact:{status:behavior.status,
    changed:behavior.changed,unexpectedChanges:behavior.unexpectedChanges,unresolved:behavior.unresolved}};
}
function changes(before,after){
  const old=new Map(before.functions.map(f=>[f.name,f]));
  return after.functions.filter(f=>old.get(f.name)?.proofHash!==f.proofHash||
    old.get(f.name)?.status!==f.status).map(f=>({
    name:f.name,before:old.get(f.name)?.status,after:f.status,
    ...(f.counterexample?{counterexample:copy(f.counterexample)}:{})
  }));
}
export async function createNativeEditSession({source,program,store,timeoutMs,proofCacheDir,proofSpace=!!store&&proofCacheDir===undefined,resources,coordination,research,solver,deferVerification=false,arithmeticProfile:configuredProfile}={}){
  const defaultProfile=normalizeArithmeticProfile(configuredProfile);
  const executionWork=coordination===undefined?undefined:createNativeWorkCoordinator(undefined,coordination);
  const capture=createNativeResearchCapture(research);
  const supplied=Number(source!==undefined)+Number(program!==undefined);
  if(store?supplied>0:supplied!==1)throw new Error("Supply a store or exactly one source or program");
  const hasMemory=typeof store?.agentMemory==="function";
  const repairWork=hasMemory&&store.coordinationDirectory?createNativeWorkCoordinator(store.coordinationDirectory(),coordination):undefined;
  let head,memory,verifier,report,revision;
  let pending=new Map(),tasks=new Map(),queue=Promise.resolve(),closed=false,closing,revisionDemand,revisionDemandBudget,nextSequenceRevision=0;
  // Durable task definitions can be rehydrated from the same immutable
  // origin as previews. Keep small session summaries, not an unbounded
  // second copy of compiled mathematical goals.
  const residentTasks=new Map();
  let taskResource,taskBytes=0,taskEvictions=0,taskReloads=0;
  function reclaimTasks(target){
    while(taskBytes>target&&residentTasks.size){
      const [id,entry]=residentTasks.entries().next().value;
      residentTasks.delete(id);taskBytes-=entry.bytes;
      entry.bytes=0;entry.task=undefined;taskEvictions++;
    }
    return taskBytes;
  }
  function rememberTask(task){
    const id=task.taskId,old=residentTasks.get(id);
    if(old){taskBytes-=old.bytes;residentTasks.delete(id);}
    const summary={taskId:id,goalsHash:task.description.goalsHash,goalCount:task.description.goals.length};
    const entry={summary,task,bytes:0};
    tasks.set(id,entry);
    // Only journal-backed definitions are disposable. In-memory sessions
    // retain their sole authoritative copy.
    if(memory){
      entry.bytes=256+2*Buffer.byteLength(JSON.stringify([task.goals,task.description]));
      taskBytes+=entry.bytes;residentTasks.set(id,entry);
      taskResource??=nativeResourceClient(resources,"edit-tasks",reclaimTasks,{priority:0});
      taskResource.update(taskBytes);
    }
    return task;
  }
  function clearTasks(){
    tasks.clear();residentTasks.clear();taskBytes=0;taskResource?.update(0);
  }
  function taskStats(){
    return {handles:tasks.size,resident:[...tasks.values()].filter(entry=>entry.task).length,
      estimatedBytes:taskBytes,evictions:taskEvictions,reloads:taskReloads};
  }
  // A durable preview has an exact, reconstructible delta in the journal.
  // The materialized graph and proof reports are disposable shared-budget
  // residency, not a second authoritative working copy.
  const residentPreviews=new Map();
  let previewResource,previewBytes=0,previewEvictions=0,previewReloads=0,previewBodyReads=0,previewRetentionRevision=0;
  function previewFootprint(selected){
    const validation=nativeValidationStats(selected.program);
    // Estimate the materialized containers and changed graph, not expanded
    // DAG serialization or the full shared head. Large proof diagnostics
    // are accounted by their actual serialized evidence sizes.
    return 512+16*selected.program.functions.length+384*validation.functionsValidated+
      128*(validation.expressionsValidated??8*validation.functionsValidated)+
      2*Buffer.byteLength(JSON.stringify([selected.report,selected.compatibility,selected.behavior,selected.goalsReport]));
  }
  function reclaimPreviews(target){
    while(previewBytes>target&&residentPreviews.size){
      const [id,entry]=residentPreviews.entries().next().value;
      residentPreviews.delete(id);previewBytes-=entry.bytes;
      entry.bytes=0;entry.selected=undefined;previewEvictions++;
    }
    return previewBytes;
  }
  function accountPreviews(){
    if(!hasMemory)return;
    previewResource??=nativeResourceClient(resources,"edit-previews",reclaimPreviews,{priority:0});
    previewResource.update(previewBytes);
  }
  function releasePreview(entry){
    if(residentPreviews.delete(entry.id))previewBytes-=entry.bytes;
    entry.bytes=0;entry.selected=undefined;
  }
  function clearPending(){
    pending.clear();residentPreviews.clear();previewBytes=0;
    previewResource?.update(0);
  }
  function retainPreview(entry,selected){
    releasePreview(entry);
    entry.selected=selected;entry.status=selected.report.status;entry.goalStatus=selected.goalsReport?.status;
    if(entry.handoffId){
      entry.bytes=previewFootprint(selected);
      previewBytes+=entry.bytes;residentPreviews.set(entry.id,entry);
      accountPreviews();
    }
    return selected;
  }
  function storePreview(selected){
    const {id,handoffId,program,intendedChanges,taskId}=selected;
    const previous=pending.get(id);
    if(previous)releasePreview(previous);
    const entry={id,handoffId,semanticHash:program.semanticHash,intendedChanges,taskId,bytes:0};
    pending.set(id,entry);retainPreview(entry,selected);
  }
  function releaseTaskHandle(id){
    const entry=residentTasks.get(id);
    if(entry){taskBytes-=entry.bytes;residentTasks.delete(id);}
    tasks.delete(id);taskResource?.update(taskBytes);
  }
  function pruneForgottenPreviews(){
    if(!hasMemory||!pending.size&&!tasks.size||!store.memoryRetentionRevision)return;
    const latest=store.memoryRetentionRevision();
    if(latest<=previewRetentionRevision)return;
    const entries=[...pending.values()].filter(entry=>entry.handoffId),
      states=store.handoffStates(entries.map(entry=>entry.handoffId)),
      taskIds=[...new Set([...tasks.keys(),...entries.map(entry=>entry.taskId).filter(Boolean)])],
      taskStates=store.taskStates(taskIds);
    for(const entry of entries)if(states.get(entry.handoffId).state==="forgotten"||taskStates.get(entry.taskId)?.state==="forgotten"){
      releasePreview(entry);pending.delete(entry.id);
    }
    for(const id of tasks.keys())if(taskStates.get(id)?.state==="forgotten")releaseTaskHandle(id);
    previewRetentionRevision=latest;previewResource?.update(previewBytes);
  }
  function previewStats(){
    return {handles:pending.size,resident:[...pending.values()].filter(p=>p.selected).length,
      estimatedBytes:previewBytes,evictions:previewEvictions,reloads:previewReloads,bodyReads:previewBodyReads};
  }
  function clearRevisionDemand(){
    revisionDemand?.close();revisionDemand=undefined;revisionDemandBudget=undefined;
  }
  function retainedRun(request,requests){
    const allowance=request.maxMemoBytes??revisionDemandBudget;
    if(allowance!==undefined&&(!Number.isSafeInteger(allowance)||allowance<0))
      throw new Error("Invalid native execution memo budget");
    if(!revisionDemand){
      if(request.sequence?.baseSequenceRevision!==undefined)
        throw new Error("Sequence continuation requires its existing retained demand");
      revisionDemand=createNativeRevisionDemand({resources,maxMemoBytes:allowance,initialSequenceRevision:nextSequenceRevision});
    }else if(allowance!==revisionDemandBudget)revisionDemand.resize(allowance);
    revisionDemandBudget=allowance;
    const result=revisionDemand.run(head,requests,request.sequence);
    if(result.sequenceRevision!==undefined)nextSequenceRevision=result.sequenceRevision+1;
    return result;
  }
  if(proofCacheDir===undefined&&proofSpace===false)proofCacheDir=store?.proofCacheDirectory?.();
  async function initialize(){
    if(verifier)return;
    const stored=store?.head();
    if(store&&!stored)throw new Error("Native store not initialized");
    const initial=stored?stored.program:source!==undefined?compileNative(source):validateNativeProgram(program);
    const durable=store?.agentMemory?.();
    const nextVerifier=await createNativeVerifier({timeoutMs,proofCacheDir,proofSpace,resources,coordination,solver});
    let checked;
    try{checked=await nextVerifier.checkProgram(initial);}catch(e){await nextVerifier.close();throw e;}
    durable?.setResourcePool?.(resources);
    head=initial;memory=durable;report=checked;revision=stored?.revision??0;verifier=nextVerifier;
    capture?.proofs("initial-check",{baseline:head.semanticHash},{contracts:report});
  }
  // Context-only clients do not construct a complete compiler program or
  // run the verifier. Ordinary edits retain the same initialization path.
  if(deferVerification&&store?.context){
    if(store.stats().headRevision===null)throw new Error("Native store not initialized");
  }else await initialize();
  const ensure=expected=>{if(expected!==revision)throw new Error("Stale native revision; current="+revision);};
  const serialize=(fn,needsProgram=true)=>{
    if(closed)return Promise.reject(new Error("Native edit session closed"));
    const result=queue.then(async()=>{if(needsProgram)await initialize();return fn();});
    queue=result.catch(()=>{});return result;
  };
  const localContext=createNativeContextQuery();
  const status=async(options={})=>{
    const {expectedRevision,id,query,issuesOnly=false,affectedOnly=false,includeResources=false,offset=0,limit=defaultPage}=options;
    if(expectedRevision!==undefined)ensure(expectedRevision);
    if(id!==undefined&&expectedRevision===undefined)throw new Error("Preview status requires expectedRevision");
    if(affectedOnly&&!id)throw new Error("Affected filter requires a preview");
    if(id===undefined)pruneForgottenPreviews();
    const selected=id===undefined?{program:head,report}:await checkPending(id);
    const {program:current,report:currentReport}=selected;
    const affected=affectedOnly?new Set(changes(report,currentReport).map(f=>f.name)):null;
    if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<0)
      throw new Error("Invalid native page");
    const items=[];
    let total=0;
    if(query===undefined&&!issuesOnly&&!affected){
      total=current.functions.length;
      for(let i=offset;i<Math.min(total,offset+limit);i++)items.push(i);
    }else{
      const needle=query?.toLowerCase();
      for(let i=0;i<current.functions.length;i++){
        const f=current.functions[i],proof=currentReport.functions[i];
        if(needle!==undefined&&!f.name.toLowerCase().includes(needle))continue;
        if(issuesOnly&&proof.status==="proven")continue;
        if(affected&&!affected.has(f.name))continue;
        if(total>=offset&&items.length<limit)items.push(i);
        total++;
      }
    }
    const slice={items,total,offset,remaining:Math.max(0,total-offset-items.length)};
    return {schema:"gs-code/native-edit-session-v1",revision,semanticHash:current.semanticHash,
      status:currentReport.status,...(id!==undefined?{id}:{}),
      ...(includeResources?{resources:verifier.resourceStats(),previewResidency:previewStats(),taskResidency:taskStats()}:{}),
      ...(capture?{research:capture.counts()}:{}),
      ...(selected.compatibility?{contractCompatibility:copy(selected.compatibility)}:{}),
      ...(selected.behavior?{behaviorImpact:behaviorPage(selected.behavior,offset,limit)}:{}),
      ...(selected.goalsReport?{taskGoals:goalPage(selected.goalsReport,offset,limit)}:{}),
      ...(selected.taskId?{taskId:selected.taskId}:{}),...(selected.handoffId?{handoffId:selected.handoffId}:{}),
      functionCount:current.functions.length,matchedFunctions:slice.total,offset:slice.offset,remainingFunctions:slice.remaining,
      functions:slice.items.map(i=>summary(current.functions[i],currentReport.functions[i])),
      verification:{checked:currentReport.checked,reused:currentReport.reused,solverInitialized:currentReport.solverInitialized,
        constructionChecked:currentReport.constructionChecked,
        composition:{checked:currentReport.compositionChecked,reused:currentReport.compositionReused,fallback:currentReport.compositionFallback},
        ...(currentReport.persistent?{persistent:currentReport.persistent}:{}),
        ...(currentReport.knowledge?{knowledge:currentReport.knowledge}:{}),
        ...(currentReport.proofSpace?{proofSpace:currentReport.proofSpace}:{})},
      pending:[...pending.values()].map(p=>({id:p.id,status:p.status,...(p.handoffId?{handoffId:p.handoffId}:{}),...(p.goalStatus?{goalStatus:p.goalStatus}:{})})),
      ...(tasks.size?{tasks:[...tasks.values()].map(t=>copy(t.summary))}:{}),...(store?{persistent:true}:{})};
  };
  function pendingEntry(id){
    const entry=pending.get(id);
    if(!entry)throw new Error("Native preview not found");
    return entry;
  }
  function previewBody(id){
    const entry=pendingEntry(id);
    if(entry.handoffId&&(store.handoffStates([entry.handoffId]).get(entry.handoffId).state==="forgotten"||
      entry.taskId&&store.taskStates([entry.taskId]).get(entry.taskId).state==="forgotten")){
      releasePreview(entry);pending.delete(id);previewResource?.update(previewBytes);
      throw Object.assign(new Error("Forgotten native handoff"),{code:"GS_NATIVE_FORGOTTEN_HANDOFF",handoffId:entry.handoffId});
    }
    if(entry.selected){
      if(residentPreviews.delete(id))residentPreviews.set(id,entry);
      return entry.selected;
    }
    if(!entry.handoffId)throw new Error("Missing native preview body");
    const {record,base,program,task,goalBaseline,goalRevision}=loadHandoff(entry.handoffId);
    let candidate=program;
    if(record.revision!==revision){
      const merged=mergeNativePrograms(base,head,program);
      if(merged.status!=="merged")throw new Error("Native preview reconstruction conflict");
      candidate=merged.program;
    }
    // Only the exact candidate previously selected by this handle may be
    // restored. Recomputed proof evidence never substitutes a different edit.
    if(candidate.semanticHash!==entry.semanticHash)throw new Error("Native preview reconstruction identity mismatch");
    previewBodyReads++;
    return {id,program:candidate,intendedChanges:entry.intendedChanges,taskId:entry.taskId,
      goals:task?.goals,...(task?{goalBaseline,goalRevision}:{}),handoffId:entry.handoffId};
  }
  async function checkPending(id){
    const entry=pendingEntry(id),body=previewBody(id);
    if(entry.selected)return body;
    const candidate=body.program;
    const nextReport=await verifier.checkProgram(candidate);
    const compatibility=await compareNativeContracts(verifier,head,candidate);
    const behavior=await verifier.compareBehavior(head,candidate,{intendedChanges:body.intendedChanges});
    const goalsReport=body.goals?await verifier.verifyGoals(body.goalBaseline,candidate,body.goals):undefined;
    previewReloads++;
    return retainPreview(entry,{...body,report:nextReport,compatibility,behavior,goalsReport});
  }
  function taskFromRecord(record,program){
    if(record?.kind!=="task"||record.baseline!==program.semanticHash)throw new Error("Native task baseline mismatch");
    const goals=restoreNativeTask(program,record.goals,record.goalsHash),description=describeNativeGoals(program,goals);
    if(description.goalsHash!==record.goalsHash||
      nativeTaskId(record.revision,record.baseline,description.goalsHash)!==record.id)
      throw new Error("Native task fingerprint mismatch");
    return {taskId:record.id,description,goals,program,revision:record.revision};
  }
  // Task identity belongs to the revision at which its meaning was
  // established, not the revision at which an agent resumes the work.
  // Historical task programs are demand-loaded, never pinned by the
  // session-local task map.
  function currentTask(id){
    if(memory&&store.taskStates([id]).get(id).state==="forgotten"){
      releaseTaskHandle(id);return undefined;
    }
    let task=tasks.get(id)?.task;
    if(task&&residentTasks.has(id)){
      const entry=residentTasks.get(id);residentTasks.delete(id);residentTasks.set(id,entry);
    }
    if(!task&&memory){
      const record=memory.get(id);
      if(record?.kind==="task"&&record.revision<=revision){
        const baseline=record.baseline===head.semanticHash?head:store.checkout(record.revision).program;
        task=taskFromRecord(record,baseline);
        taskReloads++;
        if(record.revision===revision)rememberTask(task);
      }
    }
    return task;
  }
  function saveTask(program,baseRevision,goals){
    const description=describeNativeGoals(program,goals);
    const taskId=nativeTaskId(baseRevision,description.baseline,description.goalsHash);
    if(memory){
      const saved=memory.putTask({revision:baseRevision,baseline:description.baseline,
        goalsHash:description.goalsHash,goals:goals.goals});
      if(saved!==taskId)throw new Error("Native task identity mismatch");
    }
    return {taskId,description,goals,program,revision:baseRevision};
  }
  function normalizeIntent(intent,candidate,baseline=head){
    if(intent===undefined)return undefined;
    if(!Array.isArray(intent)||intent.some(n=>typeof n!=="string"))throw new Error("Expected intended function names");
    // Explicitly requested declarations have no previous behavior. Add
    // their names to the scope without widening any existing-function intent.
    const added=candidate?candidate.functions.slice(baseline.functions.length).map(f=>f.name):[];
    return [...new Set([...intent,...added])].sort();
  }
  function saveHandoff(candidate,goals,intendedChanges,origin={}){
    if(!memory)return undefined;
    const task=goals?saveTask(origin.program??head,origin.revision??revision,goals):undefined;
    return memory.putHandoff({revision,baseline:head.semanticHash,candidate:candidate.semanticHash,
      taskId:task?.taskId,operations:nativeEditDelta(head,candidate),intendedChanges:normalizeIntent(intendedChanges)});
  }
  // Learning is a consequence of successful publication, never part of
  // speculative proof or the program journal's atomic commit decision.
  // Research failure cannot undo an already committed program revision.
  async function learnPublished(origins,candidate,programReport,behavior){
    if(typeof research?.learnAccepted!=="function"||
      programReport.functions.some(f=>!["proven","unchecked"].includes(f.status))||
      behavior?.functions.some(f=>!f.intended&&f.status!=="preserved"))return {};
    const established=origins.filter(origin=>origin.goals&&origin.report?.status==="proven")
      .map(({baseline,goals})=>({baseline,goals}));
    if(!established.length)return {};
    try{
      const learned=await research.learnAccepted({origins:established,candidate,evidenceVerifier:verifier});
      return learned.status==="no-recipe"?{}:{learnedKnowledge:learned};
    }catch{return {learnedKnowledge:{status:"unavailable"}};}
  }
  function acceptanceReceipt(selected,goalsReport,programReport,behavior){
    if(!memory||!selected.goals&&!selected.handoffId)return undefined;
    const result={programStatus:programReport.status,behaviorStatus:behavior.status,
      ...(selected.handoffId?{handoffId:selected.handoffId}:{})};
    if(!selected.goals)return result;
    const origin=selected.goalBaseline??head,baseRevision=selected.goalRevision??revision;
    const task=saveTask(origin,baseRevision,selected.goals);
    return {...result,taskId:task.taskId,baselineRevision:baseRevision,baseline:origin.semanticHash,
      goalsHash:task.description.goalsHash,taskStatus:goalsReport.status};
  }
  function loadHandoff(handoffId,historical=new Map()){
    const atRevision=rev=>{
      if(rev===revision)return head;
      if(!historical.has(rev))historical.set(rev,store.checkout(rev).program);
      return historical.get(rev);
    };
    const record=memory.get(handoffId);
    if(record?.kind!=="handoff"){
      if(store.handoffStates([handoffId]).get(handoffId).state==="forgotten")
        throw Object.assign(new Error("Forgotten native handoff"),{code:"GS_NATIVE_FORGOTTEN_HANDOFF",handoffId});
      throw new Error("Native handoff not found");
    }
    const base=atRevision(record.revision);
    if(base.semanticHash!==record.baseline)throw new Error("Native handoff baseline mismatch");
    const program=record.operations.length?applyNativeEdits(base,record.operations):base;
    if(program.semanticHash!==record.candidate)throw new Error("Native handoff candidate mismatch");
    let task,goalBaseline,goalRevision;
    if(record.taskId){
      const saved=memory.get(record.taskId);
      if(saved?.kind!=="task")throw new Error("Native handoff task not found");
      goalRevision=saved.revision;
      goalBaseline=atRevision(goalRevision);
      task=taskFromRecord(saved,goalBaseline);
    }
    return {record,base,program,task,goalBaseline,goalRevision};
  }
  // The immutable task definition remains bound to its historical domain.
  // Only explicit lifecycle changes make it an ongoing obligation.
  function lifecycleRequest(input){
    if(input===undefined)return {activate:[],retire:[],forget:[]};
    object(input,[],["activate","retire","forget"]);
    const ids=values=>{
      if(!Array.isArray(values)||values.some(id=>typeof id!=="string"||!/^[a-f0-9]{64}$/.test(id)))
        throw new Error("Invalid native goal identity list");
      return [...new Set(values)].sort();
    };
    const activate=ids(input.activate??[]),retire=ids(input.retire??[]),forget=ids(input.forget??[]);
    if(activate.some(id=>retire.includes(id)||forget.includes(id)))throw new Error("Conflicting goal lifecycle change");
    return {activate,retire,forget};
  }
  function selectTaskRetention(baseRevision,forget,retire,handoffs){
    if(!forget.length)return undefined;
    const states=store.taskStates(forget,baseRevision),available=forget.filter(id=>states.get(id).state!=="forgotten");
    const missing=memory.missingTasks(available);
    if(missing.length){
      store.taskStates(forget,baseRevision);
      throw new Error("Native task not found: "+missing[0]);
    }
    const dependencies=memory.taskDependents(available),forgetting=new Set(handoffs?.forget??[]),retiring=new Set(retire);
    store.taskStates(forget,baseRevision);
    const forgotten=[],retained=[];
    for(const id of available){
      const state=states.get(id),live=dependencies.get(id).filter(handoff=>!forgetting.has(handoff));
      if(state.accepted||state.active&&!retiring.has(id)||live.length){
        retained.push({taskId:id,...(state.accepted?{acceptedReceipts:state.accepted}:{}),
          ...(state.active&&!retiring.has(id)?{active:true}:{}),...(live.length?{handoffs:live.sort()}: {})});
      }else forgotten.push(id);
    }
    return {forgotten,alreadyForgotten:forget.filter(id=>states.get(id).state==="forgotten"),retained};
  }
  async function verifyLifecycle(baseRevision,candidate,candidateReport,request,handoffs){
    const {activate,retire,forget}=lifecycleRequest(request);
    if(!memory){
      if(activate.length||retire.length||forget.length)throw new Error("Goal lifecycle requires a native directory store");
      return {ok:true};
    }
    const retention=selectTaskRetention(baseRevision,forget,retire,handoffs);
    const executions=new Map(candidateReport.functions.map(f=>[f.name,f.executionHash]));
    const snapshot=store.activeGoalSelection(baseRevision,executions,{activate,retire});
    if(!snapshot.total&&!activate.length&&!retire.length&&!retention)return {ok:true};
    const removed=snapshot.retired,existing=new Set(snapshot.existing),unbound=new Set(snapshot.unbound),
      added=[],rechecked=[],rebound=[],bindingNames=new Set(),issues=[],failedOrigins=[],historical=new Map();
    const activeCount=snapshot.total-removed.length;
    let reused=activeCount-snapshot.items.length,checked=0,proofObligations=0,semanticReused=0;
    // An active task is established against its exact journal binding.
    // If that binding describes our current head and every observed
    // execution is constructively equivalent, no historical goal or
    // baseline needs to be loaded. Rebind to the actual candidate hash
    // in the ordinary lifecycle receipt, not a new task identity.
    const priorExecutions=baseRevision===revision?
      new Map(report.functions.map(f=>[f.name,f.executionHash])):undefined;
    const equivalences=new Map();
    function unchangedMeaning(name){
      if(!equivalences.has(name))equivalences.set(name,
        priorExecutions.get(name)===executions.get(name)||
        verifier.executionEquivalent(head,candidate,name));
      return equivalences.get(name);
    }
    for(const id of retire)if(memory.get(id)?.kind!=="task")throw new Error("Native task not found: "+id);
    const bind=item=>{for(const name of item.functions)bindingNames.add(name);};
    const descriptor=(record)=>({taskId:record.id,baselineRevision:record.revision,baseline:record.baseline,
      goalsHash:record.goalsHash,functions:[...new Set(record.goals.map(g=>g.function))].sort()});
    async function check(item,record){
      record??=memory.get(item.taskId);
      if(record?.kind!=="task"||hashObject(descriptor(record))!==hashObject({
        taskId:item.taskId,baselineRevision:item.baselineRevision,baseline:item.baseline,
        goalsHash:item.goalsHash,functions:item.functions}))throw new Error("Native active task identity mismatch");
      let baseline=historical.get(record.revision);
      if(!baseline){
        baseline=record.revision===revision?head:store.checkout(record.revision).program;
        historical.set(record.revision,baseline);
      }
      const task=taskFromRecord(record,baseline);
      const result=await verifier.verifyGoals(baseline,candidate,task.goals);
      checked++;proofObligations+=result.checked;
      if(result.status!=="proven"){
        issues.push({taskId:item.taskId,baselineRevision:item.baselineRevision,...goalPage(result)});
        // Retain the actual task, not a paginated report or rebased goal.
        // This is internal search input; public lifecycle evidence stays compact.
        const samples=[];
        collectGoalSamples(result,sample=>samples.push(sample));
        failedOrigins.push({taskId:item.taskId,baseline,goals:task.goals,samples,sources:task.goals.goals.map((_,goalIndex)=>
          [{taskId:item.taskId,baselineRevision:item.baselineRevision,goalIndex,active:true}])});
        return false;
      }
      return true;
    }
    for(const item of snapshot.items){
      const fingerprint=nativeActiveGoalFingerprint(item,executions);
      if(fingerprint===item.fingerprint){
        reused++;
        if(unbound.has(item.taskId)){rebound.push(item.taskId);bind(item);}
        continue;
      }
      if(priorExecutions&&item.functions.every(name=>priorExecutions.has(name))&&
        nativeActiveGoalFingerprint(item,priorExecutions)===item.fingerprint&&
        item.functions.every(unchangedMeaning)){
        reused++;semanticReused++;
        rechecked.push({taskId:item.taskId,fingerprint});bind(item);
        continue;
      }
      if(await check(item)){rechecked.push({taskId:item.taskId,fingerprint});bind(item);}
    }
    for(const id of activate){
      if(existing.has(id))continue;
      const record=memory.get(id);
      if(record?.kind!=="task")throw new Error("Native task not found: "+id);
      const item=descriptor(record);
      if(await check(item,record)){
        added.push({...item,fingerprint:nativeActiveGoalFingerprint(item,executions)});bind(item);
      }
    }
    const sortById=(a,b)=>a.taskId<b.taskId?-1:a.taskId>b.taskId?1:0;
    const evidence={status:issues.length?"not-established":"proven",active:activeCount+added.length,
      checked,reused,proofObligations,semanticReused,activated:added.map(x=>x.taskId),retired:removed,
      selection:{...snapshot.selection,selectedTasks:snapshot.items.length,legacyTasks:unbound.size,reboundTasks:rebound.length},
      ...(issues.length?{issues}:{})};
    return {ok:!issues.length,evidence,failedOrigins,...(retention?{retention}:{}),
      receipt:{schema:retention?.forgotten.length?"gs-code/native-goal-lifecycle-v4":"gs-code/native-goal-lifecycle-v1",
        parentRevision:baseRevision,candidate:candidate.semanticHash,
        activate:added.sort(sortById),
        retire:removed.sort(),rechecked:rechecked.sort(sortById),
        ...(retention?.forgotten.length?{forgetTasks:retention.forgotten}:{}),
        ...(bindingNames.size?{executionBindings:{functions:[...bindingNames].sort().map(name=>[name,executions.get(name)]),reused:rebound.sort()}}:{})}};
  }
  // Proposal lifecycle shares the program's revision CAS with acceptance.
  // A retired proposal remains an immutable historical delta, not queued work.
  function handoffRequest(input){
    if(input===undefined)return {retire:[],restore:[],forget:[]};
    object(input,[],["retire","restore","forget"]);
    const ids=values=>{
      if(!Array.isArray(values)||values.some(id=>typeof id!=="string"||!/^[a-f0-9]{64}$/.test(id)))
        throw new Error("Invalid native handoff identity list");
      return [...new Set(values)].sort();
    };
    const forget=ids(input.forget??[]),forgetting=new Set(forget),
      retire=ids(input.retire??[]).filter(id=>!forgetting.has(id)),restore=ids(input.restore??[]),restoring=new Set(restore);
    if(retire.some(id=>restoring.has(id))||forget.some(id=>restoring.has(id)))throw new Error("Conflicting handoff lifecycle change");
    return {retire,restore,forget};
  }
  function selectHandoffChanges(baseRevision,input,publishing=[]){
    const {retire,restore,forget}=handoffRequest(input),requested=input!==undefined;
    if(!memory){
      if(retire.length||restore.length||forget.length)throw new Error("Handoff lifecycle requires a native directory store");
      return {revision:baseRevision,retire:[],restore:[],forget:[],blocked:[],forgotten:[],states:new Map(),requested};
    }
    const retiring=new Set(retire),restoring=new Set(restore),forgetting=new Set(forget);
    if(publishing.some(id=>retiring.has(id)||forgetting.has(id)))
      throw new Error("A handoff cannot be retired or forgotten and published in the same transaction");
    const changed=[...new Set([...retire,...restore,...forget])];
    const ids=[...new Set([...changed,...publishing])],states=store.handoffStates(ids,baseRevision);
    if(changed.length){
      const missing=memory.missingHandoffs(changed.filter(id=>states.get(id).state!=="forgotten"));
      if(missing.length){
        store.handoffStates(missing,baseRevision);
        throw new Error("Native handoff not found: "+missing[0]);
      }
    }
    return {revision:baseRevision,requested,states,
      retire:retire.filter(id=>states.get(id).state==="pending"),
      restore:restore.filter(id=>states.get(id).state==="retired"),
      forget:forget.filter(id=>["pending","retired"].includes(states.get(id).state)),
      reclaim:forget.length>0,
      blocked:publishing.filter(id=>states.get(id).state==="retired"&&!restoring.has(id)),
      forgotten:publishing.filter(id=>states.get(id).state==="forgotten"),
      alreadyForgotten:changed.filter(id=>states.get(id).state==="forgotten").sort(),
      alreadyIntegrated:changed.filter(id=>states.get(id).state==="integrated").sort()};
  }
  const handoffChanged=selection=>!!(selection?.retire.length||selection?.restore.length||selection?.forget.length);
  const handoffEvidence=selection=>selection?.requested?{handoffs:{
    retired:selection.retire,restored:selection.restore,alreadyIntegrated:selection.alreadyIntegrated,
    ...(selection.reclaim||selection.alreadyForgotten?.length?{forgotten:selection.forget,alreadyForgotten:selection.alreadyForgotten}:{})}}:{};
  const forgottenEvidence=(ids,context={})=>({status:"forgotten-handoff",...context,forgottenHandoffs:ids});
  function reclaimHandoffs(selection,lifecycle){
    if(!selection?.reclaim&&!lifecycle?.retention)return {};
    // Logical removal has already won the program CAS. A failed physical
    // maintenance operation cannot turn that committed outcome into a
    // rejected transaction; compact can finish the same work after reopen.
    try{return {reclamation:memory.reclaim()};}
    catch(error){return {reclamation:{status:"deferred",reason:String(error.message??error)}};}
  }
  function lifecycleReceipt(lifecycle,acceptance,handoffs,candidate){
    let receipt=lifecycle.receipt;
    if(handoffChanged(handoffs))receipt={
      ...(receipt??{parentRevision:handoffs.revision,candidate:candidate.semanticHash,activate:[],retire:[],rechecked:[]}),
      schema:receipt?.forgetTasks?.length?"gs-code/native-goal-lifecycle-v4":
        handoffs.forget.length?"gs-code/native-goal-lifecycle-v3":"gs-code/native-goal-lifecycle-v2",
      handoffs:{retire:handoffs.retire,restore:handoffs.restore,...(handoffs.forget.length?{forget:handoffs.forget}:{})}};
    return receipt?{...receipt,...(acceptance!==undefined?{acceptance}:{})}:acceptance;
  }
  const lifecycleEvidence=lifecycle=>({... (lifecycle.evidence?{activeGoals:lifecycle.evidence}:{}),
    ...(lifecycle.retention?{taskRetention:lifecycle.retention}:{})});
  const lifecycleRequested=(request,handoffs)=>{
    const {activate,retire,forget}=lifecycleRequest(request),proposals=handoffRequest(handoffs);
    return activate.length>0||retire.length>0||forget.length>0||proposals.retire.length>0||proposals.restore.length>0||proposals.forget.length>0;
  };
  async function updateLifecycle(request){
    const {expectedRevision,goalChanges,handoffChanges,previewOnly=false}=request;
    if(typeof previewOnly!=="boolean")throw new Error("Expected boolean lifecycle preview flag");
    const latest=store.head();
    if(expectedRevision!==latest.revision)throw Object.assign(new Error("Stale native store revision; current="+latest.revision),{code:"GS_NATIVE_STALE_REVISION"});
    const handoffs=selectHandoffChanges(latest.revision,handoffChanges);
    const checked=latest.revision===revision?report:await verifier.checkProgram(latest.program);
    const lifecycle=await verifyLifecycle(latest.revision,latest.program,checked,goalChanges,handoffs);
    const evidence={revision:latest.revision,semanticHash:latest.program.semanticHash,...lifecycleEvidence(lifecycle),...handoffEvidence(handoffs)};
    if(!lifecycle.ok)return {status:"unproven-active-goals",...evidence};
    if(previewOnly)return {status:handoffs.requested?"handoff-preview":"goal-preview",...evidence};
    const delta=lifecycle.receipt;
    if(!handoffChanged(handoffs)&&(!delta||!delta.activate.length&&!delta.retire.length&&!delta.rechecked.length&&!delta.forgetTasks?.length))
      return {status:"unchanged",...evidence,...reclaimHandoffs(handoffs,lifecycle)};
    const saved=store.commit(latest.revision,latest.program,lifecycleReceipt(lifecycle,undefined,handoffs,latest.program));
    head=latest.program;report=checked;revision=saved.revision;clearPending();clearTasks();
    return {status:handoffChanged(handoffs)?"handoffs-updated":"goals-updated",...evidence,revision,storage:saved,...reclaimHandoffs(handoffs,lifecycle)};
  }
  function resolveTask(captured){
    const {taskId}=captured;
    if(taskId!==undefined&&captured.goals!==undefined)throw new Error("Supply taskId or inline goals");
    if(taskId!==undefined){
      const task=currentTask(taskId);
      if(!task)throw new Error("Native task not found in this revision");
      return task;
    }
    if(captured.goals!==undefined)return {program:head,revision,goals:compileNativeTask(head,captured.goals)};
  }
  const resolveGoals=captured=>resolveTask(captured)?.goals;
  function observeProofs(stage,baseline,candidate,goals,affected,behavior,goalsReport){
    if(!capture)return;
    capture.proofs(stage,{baseline,goals,candidate:candidate.semanticHash},
      {contracts:affected?{functions:affected}:undefined,behavior,goals:goalsReport});
  }
  function registerPreview(candidate,nextReport,compatibility,behavior,goalsReport,goals,captured,origin={}){
    const {offset=0,limit=defaultPage,intendedChanges,taskId}=captured;
    // The same semantic candidate can be evaluated under different intents.
    const intent=normalizeIntent(intendedChanges,candidate);
    const handoffId=origin.handoffId??saveHandoff(candidate,goals,intent,origin);
    const id=hashObject([revision,candidate.semanticHash,...(intent===undefined?[]:[intent]),
      ...(goalsReport?[{goalsHash:goalsReport.goalsHash,taskId:taskId??null}]:[]),
      ...(handoffId?[handoffId]:[])]);
    const changed=changes(report,nextReport),affected=page(changed,offset,limit);
    observeProofs(origin.researchStage??"preview",(origin.program??head).semanticHash,candidate,goals,changed,behavior,goalsReport);
    storePreview({id,program:candidate,report:nextReport,compatibility,behavior,intendedChanges:intent,goals,goalsReport,taskId,
      ...(goals?{goalBaseline:origin.program??head,goalRevision:origin.revision??revision}:{}),
      ...(handoffId?{handoffId}:{})});
    return {revision,id,...(handoffId?{handoffId}:{}),...(goals&&origin.revision!==undefined&&origin.revision!==revision?{taskBaselineRevision:origin.revision,taskBaseline:origin.program.semanticHash}:{}),
      semanticHash:candidate.semanticHash,status:nextReport.status,
      checked:nextReport.checked,reused:nextReport.reused,
      constructionChecked:nextReport.constructionChecked,
      composition:{checked:nextReport.compositionChecked,reused:nextReport.compositionReused,fallback:nextReport.compositionFallback},
      affected:affected.items,
      affectedTotal:affected.total,affectedOffset:affected.offset,affectedRemaining:affected.remaining,
      editedFunctions:candidate.functions.filter((f,i)=>head.functions[i]?.semanticHash!==f.semanticHash).map(f=>f.name),
      sourceParses:captured.source===undefined?0:1,validation:nativeValidationStats(candidate),solverInitialized:nextReport.solverInitialized,
      ...(compatibility?{contractCompatibility:copy(compatibility)}:{}),
      behaviorImpact:behaviorPage(behavior,offset,limit),
      ...(goalsReport?{taskGoals:goalPage(goalsReport,offset,limit)}:{}),...(taskId?{taskId}:{}),
      ...(nextReport.persistent?{persistent:nextReport.persistent}:{})};
  }
  function repairIntent(captured,goals){
    const intendedChanges=captured.intendedChanges??[...new Set(goals.goals.map(g=>g.function))];
    if(!Array.isArray(intendedChanges)||intendedChanges.some(n=>typeof n!=="string"))
      throw new Error("Expected intended function names");
    const knownNames=new Set(head.functions.map(f=>f.name));
    for(const name of intendedChanges)if(!knownNames.has(name))throw new Error("Unknown intended function "+name);
    return intendedChanges;
  }
  // One concrete input at which two required target values differ is
  // already a proof that no implementation can satisfy their conjunction.
  // Check only overlapping baseline domains; unknown/disjoint evidence
  // is never a contradiction. Reuse the ordinary typed relation verifier.
  async function checkGoalConflict(goals,baseline=head){
    const groups=new Map();
    const views=nativeTaskGoalViews(baseline,goals);
    for(let i=0;i<views.length;i++){
      const g=views[i];
      if(g.domain!=="baseline")continue;
      for(const expression of g.ensures.flatMap(nativeExactGoalResults)){
        const group=groups.get(g.function)??[];
        group.push({index:i,when:g.when,expression,hash:nativeExpressionGraphHash([expression])});
        groups.set(g.function,group);
      }
    }
    let nativeChecked=0,externalChecked=0;
    const truth=e=>e.op==="literal"&&e.value===true;
    for(const [name,group] of groups){
      for(let i=0;i<group.length;i++)for(let j=0;j<i;j++){
        const a=group[j],b=group[i];
        if(a.hash===b.hash)continue;
        const when=truth(a.when)?b.when:truth(b.when)?a.when:{op:"and",type:"bool",args:[a.when,b.when]};
        const graph=encodeNativeExpressionGraph([when,{op:"eq",type:"bool",args:[a.expression,b.expression]}]);
        const check=compileNativeTask(baseline,[{function:name,graph}]);
        const evidence=await verifier.verifyGoals(baseline,baseline,check);
        nativeChecked+=evidence.nativeChecked;externalChecked+=evidence.externalChecked;
        const pair=evidence.goals[0];
        if(pair.status==="failed"&&pair.counterexample?.failedPostconditions?.length){
          const witness=pair.counterexample,fn=find(baseline,name);
          const env=new Map([...nativeArguments(fn,witness.arguments)].map(([k,v])=>["arg."+k,v]));
          env.set("before.result",decodeNativeValue(fn.resultType,witness.before.value));
          const requiredValues=evaluateNativeGraph([a.expression,b.expression],env).map(encodeNativeValue);
          return {nativeChecked,externalChecked,conflict:{function:name,goalIndices:[a.index,b.index],
            requiredValues,counterexample:copy(witness)}};
        }
      }
    }
    return {nativeChecked,externalChecked};
  }
  function collectGoalSamples(evidence,add){
    evidence.goals.forEach((g,i)=>{
      if(g.status==="failed")add({kind:"goal",function:g.function,goal:i,arguments:g.counterexample.arguments});
    });
  }
  async function repairGoals(candidate,goals){
    if(!goals.groups)return verifier.verifyGoals(head,candidate,goals);
    const reports=[];
    for(const group of goals.groups)reports.push(await verifier.verifyGoals(group.baseline,candidate,group.goals));
    const items=reports.flatMap(r=>r.goals);
    return {schema:"gs-code/native-repair-conjunction-evidence-v1",baseline:head.semanticHash,candidate:candidate.semanticHash,
      goalsHash:goals.goalsHash,status:items.some(g=>g.status==="failed")?"failed":items.every(g=>g.status==="proven")?"proven":"not-established",
      goals:items,...Object.fromEntries(["checked","reused","nativeChecked","externalChecked","constructionChecked"]
        .map(k=>[k,reports.reduce((n,r)=>n+(r[k]??0),0)]))};
  }
  async function assessRepair(candidate,goals,intendedChanges,previous,stage){
    const goalsReport=await repairGoals(candidate,goals);
    let nativeChecked=goalsReport.nativeChecked,externalChecked=goalsReport.externalChecked;
    const result={goalsReport};
    const count=evidence=>{nativeChecked+=evidence.nativeChecked;externalChecked+=evidence.externalChecked;};
    if(goalsReport.status==="proven"){
      const nextReport=await verifier.checkProgram(candidate);count(nextReport);
      const affected=nextReport.functions.filter(f=>previous.get(f.name)?.proofHash!==f.proofHash);
      Object.assign(result,{nextReport,affected});
      if(affected.every(f=>["proven","unchecked"].includes(f.status))){
        const behavior=await verifier.compareBehavior(head,candidate,{intendedChanges:normalizeIntent(intendedChanges,candidate)});count(behavior);
        const outside=behavior.functions.filter(f=>!f.intended);
        Object.assign(result,{behavior,outside,accepted:outside.every(f=>f.status==="preserved")});
      }
    }
    if(!goals.groups)observeProofs(stage,head.semanticHash,candidate,goals,result.affected,result.behavior,goalsReport);
    return {...result,nativeChecked,externalChecked};
  }
  function collectRepairSamples(evidence,add){
    collectGoalSamples(evidence.goalsReport,add);
    for(const f of evidence.affected??[])if(f.status==="failed"&&f.counterexample)
      add({kind:"contract",function:f.name,arguments:f.counterexample.arguments});
    for(const f of evidence.outside??[])if(f.status==="changed"&&f.counterexample)
      add({kind:"preserve",function:f.name,arguments:f.counterexample.arguments});
  }
  // Source compaction is part of the existing candidate transaction,
  // before verification. Do not optimize unrelated declarations or grow
  // the caller's chosen edit-site budget to obtain a shorter expression.
  function compactRestoredCandidate(program,operations){
    const names=new Set(operations.filter(op=>op.target.section==="body").map(op=>op.target.function));
    const edits=[],metrics=[];
    for(const fn of program.functions){
      if(!names.has(fn.name))continue;
      const compact=compactNativeRepairExpression(fn.body);
      if(!compact.changed)continue;
      edits.push({kind:"replace-expression",target:{function:fn.name,section:"body",path:[]},
        expectedNode:nativeNodeIdentity(program,fn.body),
        expression:program.schema===nativeGraphSchema?nativeExpressionTransport(compact.root):compact.root});
      metrics.push({function:fn.name,beforeNodes:compact.before.nodes,afterNodes:compact.after.nodes,
        beforeOccurrences:compact.before.expandedNodes,afterOccurrences:compact.after.expandedNodes,
        beforeGraphBytes:compact.before.graphBytes,afterGraphBytes:compact.after.graphBytes});
    }
    if(!edits.length)return;
    const candidate=applyNativeEdits(program,edits),delta=nativeEditDelta(head,candidate);
    if(!delta.length||delta.length>operations.length)return;
    return {candidate,operations:delta,metrics};
  }
  async function synthesizeSites(captured,sites,shared,conjunction,deferPreview=false,initialSamples=[]){
    const {expectedRevision,maxIterations=12}=captured;
    ensure(expectedRevision);
    if(!Number.isSafeInteger(maxIterations)||maxIterations<1||maxIterations>64)
      throw new Error("Expected synthesis iteration budget between 1 and 64");
    const goals=shared?.goals??conjunction??resolveGoals(captured);
    if(!goals)throw new Error("Synthesis requires a mathematical task");
    const seen=new Set();
    if(!Array.isArray(sites)||!sites.length)throw new Error("Expected literal repair sites");
    for(const {target,expectedNode} of sites){
      const site=nativeNode(head,target),key=hashObject(target);
      if(seen.has(key))throw new Error("Duplicate synthesis target");
      seen.add(key);
      if(site.nodeHash!==expectedNode)throw new Error("Stale native expression");
      if(target.section!=="body"||site.node.op!=="literal")throw new Error("Synthesis requires a body literal");
    }
    const single=sites.length===1;
    // In the absence of an explicit change scope, the named goals describe
    // the intended observable changes. Other changed results are evidence.
    const intendedChanges=repairIntent(captured,goals);
    const options={...captured,intendedChanges};
    const previous=shared?.previous??new Map(report.functions.map(f=>[f.name,f]));
    const samples=new Map(shared?.samples),excluded=[],attempts=[];
    let goalReport=shared?.baselineGoals??await repairGoals(head,goals);
    let nativeChecked=shared?0:goalReport.nativeChecked,externalChecked=shared?0:goalReport.externalChecked;
    const result=(status,fields={},signal)=>{
      if(capture&&!goals.groups){
        const context={baseline:head.semanticHash,goals};
        capture.proofs("synthesis",context,{goals:goalReport});
        const code=signal??(status==="not-established"&&(samples.size>0||goalReport.goals.some(g=>g.status==="unknown"))?"synthesis-undecided":
          status==="solution"&&attempts.length>1?"synthesis-iteration-work":undefined);
        if(code)capture.emit("synthesis",code,context,{iterations:attempts.length,samples:samples.size,
          nativeChecked,externalChecked,iterationBudget:maxIterations});
      }
      const examples=page([...samples.values()],options.offset??0,options.limit??defaultPage);
      return {schema:single?"gs-code/native-literal-synthesis-v1":"gs-code/native-joint-synthesis-v1",revision,
        baseline:head.semanticHash,goalsHash:goals.goalsHash,status,...(single?{target:copy(sites[0].target)}:{sites:copy(sites)}),intendedChanges:copy(intendedChanges),
        iterations:attempts.length,sampleCount:samples.size,attempts:copy(attempts),nativeChecked,externalChecked,
        samples:copy(examples.items),sampleOffset:examples.offset,samplesRemaining:examples.remaining,
        ...(captured.taskId?{taskId:captured.taskId}:{}),...fields};
    };
    if(!shared&&!conjunction){
      const consistency=await checkGoalConflict(goals);
      nativeChecked+=consistency.nativeChecked;externalChecked+=consistency.externalChecked;
      if(consistency.conflict)return result("conflicting-goals",{conflict:consistency.conflict});
    }
    const add=sample=>{
      const key=hashObject(sample);samples.set(key,sample);
      // A contract that was already failing may be irrelevant to another
      // edit site. Only share samples which are necessary across all sites.
      if(shared&&(sample.kind!=="contract"||previous.get(sample.function)?.status==="proven"))
        shared.samples.set(key,sample);
    };
    // An already achieved task does not justify an arbitrary change.
    if(goalReport.status==="proven")return result("already-achieved",{programStatus:report.status,taskGoals:goalPage(goalReport,options.offset,options.limit)});
    for(const sample of initialSamples)add(sample);
    collectGoalSamples(goalReport,add);
    if(!samples.size)return result("not-established",{reason:"No concrete task counterexample",taskGoals:goalPage(goalReport,options.offset,options.limit)});
    for(let i=0;i<maxIterations;i++){
      const solved=await verifier.solveLiteralSetSamples(head,goals,sites.map(s=>s.target),[...samples.values()],excluded);
      nativeChecked+=solved.nativeChecked;externalChecked+=solved.externalChecked;
      if(solved.status!=="sat")return result(solved.status==="unsat"?"no-solution":"not-established",
        {reason:solved.reason??"Collected necessary constraints admit no replacement vector"});
      let operations=sites.map(({target,expectedNode},i)=>({kind:"replace-expression",target:copy(target),expectedNode,
        expression:{op:"literal",value:solved.values[i]}}));
      const raw=applyNativeEdits(head,operations);
      const compact=captured.contractRestoration===true?compactRestoredCandidate(raw,operations):undefined;
      let candidate=compact?.candidate??raw;
      const attempt=single?{value:solved.values[0]}:{values:solved.values};attempts.push(attempt);
      const sampleCount=samples.size;
      let evidence=await assessRepair(candidate,goals,intendedChanges,previous,"synthesis");
      nativeChecked+=evidence.nativeChecked;externalChecked+=evidence.externalChecked;
      if(compact){
        attempt.compaction=compact.metrics;
        if(evidence.accepted)operations=compact.operations;
        else if(evidence.goalsReport.status!=="failed"&&
          !evidence.affected?.some(f=>f.status==="failed")&&!evidence.outside?.some(f=>f.status==="changed")){
          // Equivalent source shapes can have different solver costs.
          // Retain the original candidate when the compact proof is undecided.
          attempt.compactionFallback=true;candidate=raw;
          evidence=await assessRepair(raw,goals,intendedChanges,previous,"synthesis");
          nativeChecked+=evidence.nativeChecked;externalChecked+=evidence.externalChecked;
        }
      }
      const {nextReport,behavior,affected,outside}=evidence;
      goalReport=evidence.goalsReport;
      attempt.goals=goalReport.status;
      if(nextReport)attempt.contracts=nextReport.status;
      if(behavior)attempt.behavior=behavior.status;
      collectRepairSamples(evidence,add);
      if(samples.size>sampleCount){excluded.push(solved.values);continue;}
      if(goalReport.status!=="proven")return result("not-established",{reason:"Task goal verification unresolved",taskGoals:goalPage(goalReport,options.offset,options.limit)});
      const unresolved=affected.filter(f=>!["proven","unchecked"].includes(f.status));
      if(unresolved.length)return result("not-established",{reason:"Affected contracts unresolved",issues:unresolved.map(copy)});
      if(!evidence.accepted)return result("not-established",
        {reason:"Unintended behavior is not established as preserved",behaviorImpact:behaviorPage(behavior,options.offset,options.limit)});
      const compatibility=await compareNativeContracts(verifier,head,candidate);
      const preview=goals.groups||shared?.deferPreview||deferPreview?{program:candidate}:registerPreview(candidate,nextReport,compatibility,behavior,goalReport,goals,options,{researchStage:shared?"repair":"synthesis"});
      return result("solution",{...(single?{operation:operations[0]}:{operations}),preview,
        ...(compact&&candidate===compact.candidate?{compaction:compact.metrics}:{})});
    }
    return result("search-exhausted",{reason:"Iteration budget exhausted; absence of a solution has not been established"},"iteration-budget");
  }
  function synthesize(captured,shared){
    return synthesizeSites(captured,[{target:captured.target,expectedNode:captured.expectedNode}],shared);
  }
  async function repair(captured,conjunction,deferPreview=false,initialSamples=[],requestedOrigin){
    const {expectedRevision,maxCandidates=128,maxIterations=12,maxSites=1,maxTopologySteps=maxCandidates*128}=captured;
    ensure(expectedRevision);
    if(!Number.isSafeInteger(maxCandidates)||maxCandidates<1)
      throw new Error("Expected positive repair candidate budget");
    if(!Number.isSafeInteger(maxSites)||maxSites<1||!Number.isSafeInteger(maxTopologySteps)||maxTopologySteps<1)
      throw new Error("Expected positive repair site and topology budgets");
    if(!Number.isSafeInteger(maxIterations)||maxIterations<1||maxIterations>64)
      throw new Error("Expected synthesis iteration budget between 1 and 64");
    const goals=conjunction??resolveGoals(captured);
    if(!goals)throw new Error("Repair requires a mathematical task");
    const intendedChanges=repairIntent(captured,goals),options={...captured,intendedChanges};
    const previous=new Map(report.functions.map(f=>[f.name,f]));
    const baselineGoals=await repairGoals(head,goals);
    // Infer the number of deterministic result projections from the task,
    // without widening the speculative topology search. An explicit
    // maxSites continues to apply to every repair candidate.
    const automaticComponent=captured.maxSites===undefined||captured.constructiveSites!==undefined;
    const constructiveSites=captured.constructiveSites??captured.maxSites??Math.max(1,new Set(
      baselineGoals.goals.filter(g=>g.status!=="proven").map(g=>g.function)).size);
    if(!Number.isSafeInteger(constructiveSites)||constructiveSites<1)
      throw new Error("Expected positive constructive site budget");
    const samples=new Map(),attempts=[];
    let nativeChecked=baselineGoals.nativeChecked,externalChecked=baselineGoals.externalChecked;
    let screened=0,screenRejected=0,verified=0,unresolved=0,discovery,joint,knowledge,pendingReuse;
    const add=sample=>{
      if(sample.kind!=="contract"||previous.get(sample.function)?.status==="proven")
        samples.set(hashObject(sample),sample);
    };
    for(const sample of initialSamples)add(sample);
    collectGoalSamples(baselineGoals,add);
    const shared={goals,previous,baselineGoals,samples,deferPreview};
    const result=(status,extra={},signal)=>{
      if(capture&&!goals.groups){
        const context={baseline:head.semanticHash,goals};
        capture.proofs("repair",context,{goals:baselineGoals});
        const code=signal??(status==="no-solution-in-search-space"?"repair-space-miss":
          status==="not-established"&&(samples.size>0||baselineGoals.goals.some(g=>g.status==="unknown"))?"repair-undecided":
          status==="solution"&&attempts.length>1?"repair-search-work":undefined);
        if(code)capture.emit("repair",code,context,{candidates:attempts.length,screened,verified,unresolved,samples:samples.size,
          nativeChecked,externalChecked,candidateBudget:maxCandidates,siteBudget:maxSites,iterationBudget:maxIterations,
          ...(automaticComponent&&constructiveSites!==maxSites?{constructiveSiteBudget:constructiveSites}:{}),
          topologyBudget:maxTopologySteps,deferredGoalBodies:discovery?.construction.deferred??0,
          deferredSharedOccurrences:discovery?.construction.sharedOccurrencesDeferred??0});
      }
      if(captured.brief===true){
        if(status==="already-achieved"&&extra.programStatus==="proven")
          return {revision,status,programStatus:extra.programStatus,taskGoals:{status:extra.taskGoals.status}};
        const p=extra.preview;
        const proof=p&&briefEvidence(p.status,p.taskGoals,p.behaviorImpact,p.contractCompatibility);
        if(status==="solution"&&proof)return {revision,status,candidatesTried:attempts.length,
          ...(knowledge?{knowledgeReuse:copy(knowledge)}:{}),...(pendingReuse?{pendingReuse:copy(pendingReuse)}:{}),
          ...(p.taskId?{taskId:p.taskId}:{}),preview:{id:p.id,...(p.handoffId?{handoffId:p.handoffId}:{}),editedFunctions:p.editedFunctions,
            affectedTotal:p.affectedTotal,...proof}};
      }
      const offset=options.offset??0,limit=options.limit??defaultPage,details=page(attempts,offset,limit);
      return {schema:"gs-code/native-repair-v1",revision,baseline:head.semanticHash,goalsHash:goals.goalsHash,
        ...(captured.taskId?{taskId:captured.taskId}:{}),intendedChanges:copy(intendedChanges),status,
        totalFunctions:head.functions.length,reachableFunctions:discovery?.reachableFunctions??0,eligibleFunctions:discovery?.eligibleFunctions??0,
        candidateSites:discovery?.sites??0,failedFunctions:discovery?.failedFunctions??[],maxSites,constructiveSites,
        deferredGoalBodies:discovery?.construction.deferred??0,
        deferredSharedOccurrences:discovery?.construction.sharedOccurrencesDeferred??0,
        ...(joint?{joint:{...joint.stats}}:{}),
        candidatesTried:attempts.length,screened,screenRejected,verified,unresolved,
        sampleCount:samples.size,nativeChecked,externalChecked,
        ...(knowledge?{knowledgeReuse:copy(knowledge)}:{}),...(pendingReuse?{pendingReuse:copy(pendingReuse)}:{}),
        attempts:copy(details.items),attemptOffset:details.offset,attemptsRemaining:details.remaining,...extra};
    };
    if(baselineGoals.status==="proven")return result("already-achieved",
      {programStatus:report.status,taskGoals:goalPage(baselineGoals,options.offset,options.limit)});
    if(!conjunction){
      const consistency=await checkGoalConflict(goals);
      nativeChecked+=consistency.nativeChecked;externalChecked+=consistency.externalChecked;
      if(consistency.conflict)return result("conflicting-goals",{conflict:consistency.conflict});
    }
    let screenCandidate,source;
    async function tryConcrete(operations,attempt,prepared,feedback){
      screenCandidate??=createNativeRepairScreen(head,goals);
      source??=new Map(head.functions.map(f=>[f.name,f]));
      const bodies=new Map();
      if(!prepared)for(const operation of operations){
        const {function:name,path}=operation.target;
        const body=bodies.get(name)??source.get(name).body;
        bodies.set(name,replace(body,path,editExpression(operation.expression)));
      }
      const screen=screenCandidate(bodies,samples.values(),prepared);
      screened++;
      if(screen.status==="rejected"){
        screenRejected++;attempt.status="sample-rejected";attempt.sample=screen.sample;
        if(feedback&&screen.sample.kind==="goal")feedback.unmet=[screen.sample.function];
        return;
      }
      const program=prepared??applyNativeEdits(head,operations);
      verified++;
      const evidence=await assessRepair(program,goals,intendedChanges,previous,"repair");
      nativeChecked+=evidence.nativeChecked;externalChecked+=evidence.externalChecked;
      collectRepairSamples(evidence,add);
      attempt.goals=evidence.goalsReport.status;
      if(feedback)feedback.unmet=[...new Set(evidence.goalsReport.goals.filter(g=>g.status!=="proven").map(g=>g.function))];
      if(evidence.nextReport)attempt.contracts=evidence.nextReport.status;
      if(evidence.behavior)attempt.behavior=evidence.behavior.status;
      if(evidence.accepted){
        attempt.status="solution";
        const compatibility=await compareNativeContracts(verifier,head,program);
        return conjunction||deferPreview?{program}:registerPreview(program,evidence.nextReport,compatibility,evidence.behavior,evidence.goalsReport,goals,options,{researchStage:"repair"});
      }
      const counterexample=evidence.goalsReport.status==="failed"||
        evidence.affected?.some(f=>f.status==="failed")||evidence.outside?.some(f=>f.status==="changed");
      attempt.status=counterexample?"rejected":"not-established";
      if(!counterexample)unresolved++;
    }
    // Exact project intent is a stronger lead than a generalized recipe.
    // The durable proposal is only a candidate, never proof evidence:
    // reconstruct its original typed delta and independently check the
    // current task, contracts, preservation scope and active lifecycle.
    if(memory&&(!conjunction||requestedOrigin)&&captured.reusePending!==false){
      const origin=requestedOrigin??{program:head,revision,goals};
      const taskId=origin.taskId??nativeTaskId(origin.revision,origin.program.semanticHash,origin.goals.goalsHash);
      const limit=Math.min(4,maxCandidates>1?maxCandidates-1:1);
      const available=memory.list({state:"pending",taskId,limit});
      if(available.total)pendingReuse={available:available.total,considered:0};
      const historical=new Map();
      function* candidates(){
        yield* available.records;
        if(attempts.length>=limit)return;
        // A peer can publish while another author waits for the same repair
        // claim. Reuse that accepted delta as a CANDIDATE, not as proof, rather
        // than starting the identical synthesis again. Retired and forgotten
        // work never enters this exact-task lookup. Every current obligation
        // still passes through tryConcrete and active-goal verification.
        const accepted=memory.list({state:"integrated",taskId,limit:limit-attempts.length});
        if(accepted.total){
          pendingReuse??={available:available.total,considered:0};
          pendingReuse.acceptedAvailable=accepted.total;
        }
        yield* accepted.records;
      }
      for(const item of candidates()){
        if(item.revision>revision)continue;
        if(attempts.length>=limit)break;
        pendingReuse.considered++;
        let proposal;
        try{proposal=loadHandoff(item.id,historical);}
        catch(error){if(error.code==="GS_NATIVE_FORGOTTEN_HANDOFF")continue;throw error;}
        // Only merge the authored delta, never replace the current graph
        // with a complete historical candidate. The ordinary verifier
        // then checks the original goal and present-day preservation scope.
        const same=proposal.base.semanticHash===head.semanticHash;
        const merged=same?{status:"merged",program:proposal.program}:mergeNativePrograms(proposal.base,head,proposal.program);
        if(merged.status!=="merged")continue;
        const operations=same?proposal.record.operations:nativeEditDelta(head,merged.program);
        if(!operations.length||operations.length>constructiveSites||operations.some(op=>op.target.section!=="body"))continue;
        const attempt={kind:item.state==="integrated"?"accepted-reuse":"pending-reuse",handoffId:item.id,...(!same?{baseRevision:proposal.record.revision}:{}),sites:operations.map(op=>copy(op.target))};
        attempts.push(attempt);
        const preview=await tryConcrete(operations,attempt,merged.program);
        if(preview){
          pendingReuse.selected=item.id;pendingReuse.selectedState=item.state;
          return result("solution",{...(operations.length===1?{operation:operations[0]}:{operations}),preview});
        }
      }
    }
    // The normal screen, contract checks, task proof and collateral
    // behavior verification apply to every reused candidate. Reserve
    // part of the existing search budget for novel synthesis if no lead
    // succeeds. A lookup failure is advisory, not a failed engineering task.
    if(!conjunction&&captured.reuseResearch!==false&&typeof research?.repairCandidates==="function"){
      const requested=captured.maxReuseCandidates??4;
      if(!Number.isSafeInteger(requested)||requested<0)throw new Error("Invalid research candidate budget");
      const limit=Math.min(requested,maxCandidates>1?maxCandidates-1:1);
      let iterator;
      try{iterator=(await research.repairCandidates({program:head,goals:goals.goals,maxSites:constructiveSites,limit,maxTopologySteps,maxIterations,
        requiredFunctions:[...new Set(baselineGoals.goals.filter(g=>g.status!=="proven").map(g=>g.function))],
        completeComponents(operations,siteBudget,unmet){
          discovery??=discoverNativeRepairs(head,goals,baselineGoals,{contractRestoration:captured.contractRestoration===true});
          return discovery.completeKnownComponents(operations,siteBudget,unmet);
        }}))[Symbol.iterator]();}
      catch{knowledge={considered:0,lookupUnavailable:true};}
      let reuseFeedback;
      while(iterator&&attempts.length<limit){
        let item;
        try{const next=iterator.next(reuseFeedback);reuseFeedback=undefined;if(next.done)break;item=next.value;}
        catch{knowledge??={considered:0};knowledge.lookupUnavailable=true;break;}
        const {operations,...origin}=item;
        knowledge??={considered:0};knowledge.considered++;
        const attempt={kind:"research-reuse",match:origin.match,
          ...(origin.experiment?{experiment:origin.experiment}:{sources:origin.sources?.map(s=>s.experiment)}),
          ...(origin.learnedSources?{learnedSources:origin.learnedSources.map(s=>s.record)}:{}),
          sites:operations.map(op=>copy(op.target))};
        attempts.push(attempt);
        let candidate;
        try{candidate=applyNativeEdits(head,operations);}
        catch{attempt.status="incompatible";continue;}
        reuseFeedback={};
        const preview=await tryConcrete(operations,attempt,candidate,reuseFeedback);
        if(preview){
          knowledge.selected=origin;
          return result("solution",{...(operations.length===1?{operation:operations[0]}:{operations}),preview});
        }
      }
    }
    discovery??=discoverNativeRepairs(head,goals,baselineGoals,{contractRestoration:captured.contractRestoration===true});
    // Fresh intent benefits from construction before source-site search.
    // Composition also owns independently authored fragments, so prefer
    // local repair before replacing a whole body. Both paths share the
    // same budget and verifier. Keep the final candidate slot available
    // for construction if the structural alternatives do not solve it.
    function* choices(){
      if(samples.size&&(conjunction||captured.preferStructural===true)){
        const local=discovery.candidates();
        let pending;
        for(let step=local.next();!step.done;step=local.next()){
          const candidate=step.value;
          if(candidate.kind==="goal-expression"||attempts.length+1>=maxCandidates||
            captured.contractRestoration===true&&(candidate.kind!=="literal"||attempts.length>=4)){
            pending=candidate;break;
          }
          yield candidate;
        }
        yield* discovery.constructive(maxSites,automaticComponent?constructiveSites:undefined);
        if(pending)yield pending;
        yield* local;
      }else{
        yield* discovery.constructive(maxSites,automaticComponent?constructiveSites:undefined);
        if(samples.size)yield* discovery.candidates();
      }
      if(automaticComponent)yield* discovery.deferredConstructive(constructiveSites);
    }
    const candidates=choices();
    let feedback;
    for(let step=candidates.next();!step.done;step=candidates.next(feedback)){
      const candidate=step.value;feedback=undefined;
      if(attempts.length>=maxCandidates)return result("search-exhausted",
        {reason:"Candidate budget exhausted; the repair space has not been exhausted"},"candidate-budget");
      const operations=candidate.operations??(candidate.operation?[candidate.operation]:undefined);
      const attempt={kind:candidate.kind,...(candidate.target?{target:copy(candidate.target)}:
        operations?.length===1?{target:copy(operations[0].target)}:{sites:operations.map(op=>copy(op.target))})};
      attempts.push(attempt);
      if(candidate.kind==="literal"){
        const found=await synthesize({...options,target:candidate.target,expectedNode:candidate.expectedNode,
          maxIterations},shared);
        nativeChecked+=found.nativeChecked;externalChecked+=found.externalChecked;
        attempt.status=found.status;attempt.iterations=found.iterations;
        if(found.status==="solution"){
          if(found.compaction)attempt.compaction=found.compaction;
          return result("solution",{operation:found.operation,preview:found.preview,
            ...(found.compaction?{compaction:found.compaction}:{})});
        }
        if(found.status!=="no-solution")unresolved++;
        continue;
      }
      feedback={};
      const preview=await tryConcrete(operations,attempt,undefined,feedback);
      if(preview)return result("solution",{...(operations.length===1?{operation:operations[0]}:{operations}),preview});
    }
    if(!samples.size)return result("not-established",{reason:"No concrete task counterexample",
      taskGoals:goalPage(baselineGoals,options.offset,options.limit)});
    if(maxSites>1){
      joint=discovery.jointSearch(maxSites,maxTopologySteps);
      for(const sites of joint.combinations()){
        if(attempts.length>=maxCandidates)return result("search-exhausted",
          {reason:"Candidate budget exhausted; the repair space has not been exhausted"},"candidate-budget");
        const attempt={kind:"joint-literal",sites:copy(sites.map(s=>s.target))};attempts.push(attempt);
        const found=await synthesizeSites({...options,maxIterations},sites,shared);
        nativeChecked+=found.nativeChecked;externalChecked+=found.externalChecked;
        attempt.status=found.status;attempt.iterations=found.iterations;
        if(found.status==="solution"){
          if(found.compaction)attempt.compaction=found.compaction;
          return result("solution",{operations:found.operations,preview:found.preview,
            ...(found.compaction?{compaction:found.compaction}:{})});
        }
        if(found.status!=="no-solution")unresolved++;
      }
      for(const operations of joint.expressions()){
        if(attempts.length>=maxCandidates)return result("search-exhausted",
          {reason:"Candidate budget exhausted; the repair space has not been exhausted"},"candidate-budget");
        const attempt={kind:"joint-goal-expression",sites:copy(operations.map(o=>o.target))};
        attempts.push(attempt);
        const preview=await tryConcrete(operations,attempt);
        if(preview)return result("solution",{operations,preview});
      }
      if(joint.stats.exhausted)return result("search-exhausted",
        {reason:"Topology budget exhausted; the joint repair space has not been exhausted"},"topology-budget");
    }
    if(discovery.construction.sharedOccurrencesDeferred)return result("search-exhausted",
      {reason:"Further occurrence-specific edits remain outside the visited shared-node representatives"},"occurrence-deferred");
    if(discovery.construction.deferred)return result("search-exhausted",
      {reason:"Some goal-derived source bodies require shared program expressions or further materialization work"},"goal-body-deferred");
    return result(unresolved?"not-established":"no-solution-in-search-space",
      {reason:unresolved?"Some candidate obligations could not be established":
        maxSites===1?"No repair found in the defined single-site search space":"No repair found in the defined single-site and joint repair search space"});
  }
  // Group conjunctions by the original semantic baseline, never by the
  // current head. Each original task keeps its identity and proof domain.
  function groupGoalOrigins(origins){
    const groups=new Map();
    for(const origin of origins){
      let group=groups.get(origin.baseline.semanticHash);
      if(!group){
        group={baseline:origin.baseline,definitions:[],sources:[],positions:new Map(),samples:new Map()};
        groups.set(origin.baseline.semanticHash,group);
      }
      const positions=[];
      for(const [index,definition] of origin.goals.goals.entries()){
        const key=hashObject(definition);
        let i=group.positions.get(key);
        if(i===undefined){
          i=group.definitions.length;group.positions.set(key,i);
          group.definitions.push(definition);group.sources.push([]);
        }
        positions[index]=i;
        group.sources[i].push(...origin.sources[index]);
      }
      for(const sample of origin.samples??[]){
        const mapped={...sample,goal:positions[sample.goal]};
        group.samples.set(hashObject(mapped),mapped);
      }
    }
    return [...groups.values()].map(g=>({...g,samples:[...g.samples.values()],goals:compileNativeTask(g.baseline,g.definitions)}));
  }
  function groupSamples(groups){
    const samples=[];let offset=0;
    for(const group of groups){
      for(const sample of group.samples??[])samples.push({...sample,goal:sample.goal+offset});
      offset+=group.goals.goals.length;
    }
    return samples;
  }
  function compositionGroups(proposals){
    return groupGoalOrigins(proposals.filter(p=>p.task).map(p=>({baseline:p.goalBaseline,goals:p.task.goals,
      sources:p.task.goals.goals.map((_,goalIndex)=>[{handoffId:p.record.id,taskId:p.task.taskId,goalIndex}])})));
  }
  async function groupConflict(groups,program){
    for(const group of groups){
      const consistency=await checkGoalConflict(group.goals,group.baseline);
      if(consistency.conflict){
        const {goalIndices,...conflict}=consistency.conflict;
        return {...conflict,baseline:group.baseline.semanticHash,goals:goalIndices.map(i=>group.sources[i])};
      }
    }
    if(groups.length>1){
      const consistency=await verifier.checkConjunctionConflict(createNativeRepairConjunction(program,groups));
      if(consistency.conflict){
        const {goalIndices,...conflict}=consistency.conflict,sources=groups.flatMap(group=>group.sources);
        return {...conflict,goals:goalIndices.map(i=>sources[i])};
      }
    }
  }
  // Counterexample-guided objective closure. The task set grows only on
  // actual lifecycle failures, and the existing candidate/topology budget
  // is shared across passes. No speculative candidate is published here.
  function activeRepairSearch(groups,options,initial){
    let candidates=options.maxCandidates??128,topology=options.maxTopologySteps??candidates*128;
    if(!Number.isSafeInteger(candidates)||candidates<1||!Number.isSafeInteger(topology)||topology<1)
      throw new Error("Expected positive repair candidate and topology budgets");
    const seen=new Set(),passes=[];
    let tried=0,steps=0;
    function spend(result){
      const n=result?.candidatesTried??0,t=result?.topologySteps??result?.joint?.topologySteps??0;
      tried+=n;steps+=t;candidates=Math.max(0,candidates-n);topology=Math.max(0,topology-t);
    }
    spend(initial);
    return {
      extend(lifecycle){
        const added=(lifecycle.failedOrigins??[]).filter(origin=>!seen.has(origin.taskId));
        if(!added.length)return false;
        for(const origin of added)seen.add(origin.taskId);
        groups=groupGoalOrigins([...groups,...lifecycle.failedOrigins]);
        return true;
      },
      get groups(){return groups;},
      get available(){return candidates>0&&topology>0;},
      options(){return {...options,maxCandidates:candidates,maxTopologySteps:topology,
        maxSites:options.maxSites??Math.max(1,new Set(groups.flatMap(g=>g.goals.goals.map(x=>x.function))).size)};},
      record(result){spend(result);passes.push({status:result.status,candidatesTried:result.candidatesTried??0,
        ...(result.reason?{reason:result.reason}:{})});},
      evidence(extra={}){return {taskIds:[...seen].sort(),rounds:passes.length,candidatesTried:tried,topologySteps:steps,
        retainedCounterexamples:groupSamples(groups).length,
        remainingCandidates:candidates,remainingTopologySteps:topology,passes:copy(passes),...extra};}
    };
  }
  async function searchWithActiveGoals(captured,site,requested){
    ensure(captured.expectedRevision);
    const run=(options,conjunction,deferPreview=false,samples=[],origin)=>site?
      synthesizeSites(options,[site],undefined,conjunction,deferPreview,samples):repair(options,conjunction,deferPreview,samples,origin);
    if(!memory)return run(captured);
    const task=requested??resolveTask(captured);
    if(!task)return run(captured);
    const goals=task.goals,historical=task.revision!==revision;
    let snapshot,deferred=false;
    try{snapshot=store.activeGoals(revision,{countOnly:true});}
    catch(error){
      if(error.code!=="GS_NATIVE_STALE_REVISION")throw error;
      // Historical agents can still author proposals against their own
      // immutable baseline. The latest lifecycle is checked at integration.
      deferred=true;
      if(!historical)return {...await run(captured),activeGoals:{status:"deferred-to-publication"}};
    }
    if(!snapshot?.total&&!historical)return run(captured);
    const originEvidence=historical?{taskId:task.taskId,taskBaselineRevision:task.revision,taskBaseline:task.program.semanticHash}:{};
    const origin={program:task.program,revision:task.revision};
    // Preserve the caller's intent even when additional goals mention
    // other functions. The original head remains the preservation baseline.
    const options={...captured,intendedChanges:repairIntent(captured,goals),brief:false};
    const original={baseline:task.program,goals,sources:goals.goals.map((_,goalIndex)=>
      [{...(captured.taskId?{taskId:captured.taskId}:{}),goalIndex,requested:true}])};
    // Reuse the existing multi-origin repair kernel for a task whose
    // historical execution differs from the current head. Never recompile
    // a relative goal against the latest program.
    const conjunction=task.program.semanticHash===head.semanticHash?undefined:createNativeRepairConjunction(head,[original]);
    if(conjunction){
      const conflict=await checkGoalConflict(goals,task.program);
      if(conflict.conflict)return {schema:site?"gs-code/native-literal-synthesis-v1":"gs-code/native-repair-v1",revision,baseline:head.semanticHash,
        goalsHash:goals.goalsHash,...originEvidence,status:"conflicting-goals",conflict:conflict.conflict,
        ...(site?{target:copy(site.target),iterations:0}:{candidatesTried:0})};
    }
    let found=await run(options,conjunction,true,[],task);
    if(!["solution","already-achieved"].includes(found.status))return {...found,goalsHash:goals.goalsHash,...originEvidence};
    // Fixed-site synthesis counts candidate vectors against its original
    // iteration budget instead of introducing a second search allowance.
    const work=result=>site?{...result,candidatesTried:result.iterations}:result;
    const search=activeRepairSearch(groupGoalOrigins([original]),site?{...options,maxCandidates:options.maxIterations??12}:options,work(found));
    const totals=()=>site?{iterations:search.evidence().candidatesTried}:{candidatesTried:search.evidence().candidatesTried};
    let lifecycle;
    for(;;){
      const candidate=found.status==="already-achieved"?head:found.preview.program;
      const checked=candidate===head?report:await verifier.checkProgram(candidate);
      try{lifecycle=deferred?{ok:true,evidence:{status:"deferred-to-publication"}}:await verifyLifecycle(revision,candidate,checked);}
      catch(error){
        if(error.code!=="GS_NATIVE_STALE_REVISION")throw error;
        // Preserve the useful original-task candidate if another writer
        // advanced the head during search; never claim current lifecycle proof.
        lifecycle={ok:true,evidence:{status:"deferred-to-publication"}};
      }
      if(lifecycle.ok){
        const active=search.evidence(),extra={...originEvidence,...lifecycleEvidence(lifecycle),...(active.taskIds.length?{activeRepair:active}:{})};
        const {preview:unused,operation,operations,...metadata}=found;
        if(candidate===head){
          const originalEvidence=await verifier.verifyGoals(task.program,head,goals);
          if(captured.brief===true&&checked.status==="proven")
            return {revision,status:"already-achieved",programStatus:checked.status,taskGoals:{status:originalEvidence.status},...extra};
          return {...metadata,goalsHash:goals.goalsHash,...totals(),taskGoals:goalPage(originalEvidence,options.offset,options.limit),...extra};
        }
        const goalsReport=await verifier.verifyGoals(task.program,candidate,goals);
        const behavior=await verifier.compareBehavior(head,candidate,{intendedChanges:options.intendedChanges});
        const compatibility=await compareNativeContracts(verifier,head,candidate);
        const preview=registerPreview(candidate,checked,compatibility,behavior,goalsReport,goals,options,{...origin,researchStage:site?"synthesis":"repair"});
        const proof=captured.brief===true&&briefEvidence(preview.status,preview.taskGoals,preview.behaviorImpact,preview.contractCompatibility);
        if(proof)return {revision,status:"solution",candidatesTried:active.candidatesTried,
          ...(found.knowledgeReuse?{knowledgeReuse:copy(found.knowledgeReuse)}:{}),...(found.pendingReuse?{pendingReuse:copy(found.pendingReuse)}:{}),
          ...(preview.taskId?{taskId:preview.taskId}:{}),
          preview:{id:preview.id,...(preview.handoffId?{handoffId:preview.handoffId}:{}),editedFunctions:preview.editedFunctions,
            affectedTotal:preview.affectedTotal,...proof},...extra};
        const delta=operations??(operation?[operation]:nativeEditDelta(head,candidate));
        return {...metadata,goalsHash:goals.goalsHash,...totals(),
          ...(delta.length===1?{operation:delta[0]}:{operations:delta}),preview,...extra};
      }
      const failure=extra=>({schema:site?"gs-code/native-literal-synthesis-v1":"gs-code/native-repair-v1",revision,baseline:head.semanticHash,goalsHash:goals.goalsHash,
        ...(site?{target:copy(site.target)}:{}),...(captured.taskId?{taskId:captured.taskId}:{}),
        intendedChanges:options.intendedChanges,status:"unproven-active-goals",
        ...originEvidence,...totals(),...lifecycleEvidence(lifecycle),activeRepair:search.evidence(extra)});
      if(!search.extend(lifecycle))return failure({reason:"No additional unresolved active task"});
      const conflict=await groupConflict(search.groups,head);
      if(conflict)return failure({status:"conflicting-goals",conflict});
      if(!search.available)return failure({status:"search-exhausted",reason:"Shared repair search budget exhausted"});
      const next=search.options();
      found=await run(site?{...next,maxIterations:next.maxCandidates}:next,createNativeRepairConjunction(head,search.groups),true,groupSamples(search.groups));
      search.record(work(found));
      if(!["solution","already-achieved"].includes(found.status))return failure({status:found.status,reason:found.reason});
    }
  }
  // Coalesce equivalent authoring searches on the existing kernel-owned
  // work claims. A waiter re-enters the same ordinary verified repair path
  // after the owner exits; failed or interrupted searches need no lock
  // recovery, and a claim never establishes a mathematical result.
  async function sharedRepair(captured){

    // Omitted task intent means restore the currently violated declared
    // contracts. Explicit user tasks keep their original semantics.
    if(captured.taskId===undefined&&captured.goals===undefined){
      ensure(captured.expectedRevision);
      const {definitions,targets,unresolved,scope}=nativeContractRepairGoals(head,report);
      // A universally undefined old body has no result to preserve. Only
      // independently proved emptiness of the original domain discharges
      // this obligation; an unknown or sampled domain is not sufficient.
      const partial=targets.filter(target=>target.failure==="call-precondition");
      const omitted=new Set();
      if(partial.length){
        const feasibility=await verifier.verifyGoals(head,head,partial.map(target=>definitions[target.preservationGoal]));
        for(let i=0;i<partial.length;i++)if(feasibility.goals[i].status==="unreachable"){
          const target=partial[i],evidence=feasibility.goals[i];
          omitted.add(target.preservationGoal);
          target.preservation={status:"vacuous",reason:evidence.reason,obligationHash:evidence.obligationHash};
        }
      }
      const goals=[],indices=new Map();
      for(let i=0;i<definitions.length;i++)if(!omitted.has(i)){
        indices.set(i,goals.length);goals.push(definitions[i]);
      }
      for(const target of targets){
        target.repairGoal=indices.get(target.repairGoal);
        if(omitted.has(target.preservationGoal))delete target.preservationGoal;
        else target.preservationGoal=indices.get(target.preservationGoal);
      }
      const contractRepair={baseline:head.semanticHash,targets,unresolved,scope,derivedGoals:goals.length,
        method:"declared-contract-restoration"};
      if(!goals.length)return {schema:"gs-code/native-repair-v1",revision,baseline:head.semanticHash,
        status:unresolved.length?"not-established":"already-achieved",programStatus:report.status,
        candidatesTried:0,contractRepair};
      const result=await sharedRepair({...captured,goals,intendedChanges:captured.intendedChanges??scope,
        preferStructural:true,contractRestoration:true});
      return {...result,contractRepair};
    }
    if(!repairWork||captured.reusePending===false)return searchWithActiveGoals(captured);
    ensure(captured.expectedRevision);
    const task=resolveTask(captured);
    if(!task)return searchWithActiveGoals(captured);
    const intent=normalizeIntent(repairIntent(captured,task.goals));
    const taskId=task.taskId??nativeTaskId(task.revision,task.program.semanticHash,task.goals.goalsHash);
    const key=hashObject(["gs-code/native-repair-work-v2",revision,head.semanticHash,taskId,intent,captured.maxSites??1]);
    return repairWork.exclusive("repair",key,()=>searchWithActiveGoals(captured,undefined,task));
  }
  function compositionScope(proposals,additional){
    return normalizeIntent([...proposals.flatMap(p=>p.record.intendedChanges??
      [...p.record.operations.map(o=>o.target.function),...(p.task?.goals.goals.map(g=>g.function)??[])]),
      ...(normalizeIntent(additional)??[])]);
  }
  async function compositionEvidence(latest,candidate,proposals,scope,options){
    const checked=await verifier.checkProgram(candidate);
    const compatibility=await compareNativeContracts(verifier,latest.program,candidate);
    const behavior=await verifier.compareBehavior(latest.program,candidate,{intendedChanges:scope});
    const reports=new Map(),taskGoals=[];
    for(const p of proposals){
      if(!p.task)continue;
      const taskId=p.task.taskId;
      let goalsReport=reports.get(taskId);
      if(!goalsReport){
        goalsReport=await verifier.verifyGoals(p.goalBaseline,candidate,p.task.goals);
        reports.set(taskId,goalsReport);
      }
      taskGoals.push({handoffId:p.record.id,taskId,baselineRevision:p.goalRevision,
        ...goalPage(goalsReport,options.offset,options.limit)});
    }
    const status=checked.status!=="proven"?"unproven":
      taskGoals.some(g=>g.status!=="proven")?"unproven-intent":
      behavior.functions.some(f=>!f.intended&&f.status!=="preserved")?"unproven-behavior":"proven";
    return {status,checked,behavior,reports,evidence:{semanticHash:candidate.semanticHash,
      proofStatus:checked.status,taskGoals,behaviorImpact:behaviorPage(behavior,options.offset,options.limit),
      ...(compatibility?{contractCompatibility:compatibility}:{}),
      ...(checked.status!=="proven"?{issues:page(checked.functions.filter(f=>f.status!=="proven"),
        options.offset,options.limit).items.map(copy)}:{})}};
  }
  // Reuse the existing repair kernel for a common historical goal domain.
  // Retain every independently mergeable edit. Only conflicting operations
  // in a goal-owned body may be represented by a different implementation.
  async function synthesizeComposition(group,latest,pendingProposals,scope,options){
    const {baseline,goals}=group;
    const isolated=await createNativeEditSession({program:baseline,timeoutMs,proofCacheDir,proofSpace,resources,coordination,solver});
    let result,program;
    try{
      const known=new Set(baseline.functions.map(f=>f.name));
      result=await isolated.repair({expectedRevision:0,goals:goals.goals,intendedChanges:scope.filter(name=>known.has(name)),preferStructural:true,
        maxCandidates:options.maxCandidates,maxSites:options.maxSites??Math.max(1,new Set(goals.goals.map(g=>g.function)).size),
        maxTopologySteps:options.maxTopologySteps,maxIterations:options.maxIterations,limit:0});
      if(result.status==="solution")program=(await isolated.export({expectedRevision:0,id:result.preview.id,format:"ir"})).program;
      else if(result.status==="already-achieved")program=baseline;
    }finally{await isolated.close();}
    const synthesis={status:result.status,candidatesTried:result.candidatesTried,topologySteps:result.joint?.topologySteps??0,reason:result.reason,
      ...(result.conflict?{conflict:result.conflict}:{})};
    if(!program)return {synthesis};
    // Preserve the latest head before reconciling original proposal deltas.
    const combined=mergeNativePrograms(baseline,latest.program,validateNativeProgram(program));
    if(combined.status!=="merged")return {synthesis,conflicts:combined.conflicts};
    return {seed:combined.program,synthesis};
  }
  async function synthesizeMixedComposition(groups,seed,scope,options){
    // Begin with the structurally retained part of the current graph.
    // Historical goal programs are immutable observations, not edits
    // or new program functions. One repair solves their conjunction.
    const isolated=await createNativeEditSession({program:seed,timeoutMs,proofCacheDir,proofSpace,resources,coordination,solver});
    let result;
    try{
      result=await isolated.repairConjunction(groups,{expectedRevision:0,intendedChanges:scope,
        maxCandidates:options.maxCandidates,maxSites:options.maxSites??Math.max(1,new Set(groups.flatMap(g=>g.goals.goals.map(x=>x.function))).size),
        maxTopologySteps:options.maxTopologySteps,maxIterations:options.maxIterations,limit:0});
    }finally{await isolated.close();}
    const synthesis={status:result.status,candidatesTried:result.candidatesTried,topologySteps:result.joint?.topologySteps??0,reason:result.reason,origins:groups.length};
    if(result.status==="solution")return {seed:result.preview.program,synthesis};
    if(result.status==="already-achieved")return {seed,synthesis};
    return {synthesis};
  }
  async function reconcileSynthesis(seed,pendingProposals,{deduplicate=false}={}){
    let candidate=seed;
    const replaced=[];
    const overlaps=(a,b)=>a.function===b.function&&a.section===b.section&&a.clause===b.clause&&
      a.path.slice(0,Math.min(a.path.length,b.path.length)).every((v,i)=>v===b.path[i]);
    for(const p of pendingProposals){
      const targets=new Set(p.task?.goals.goals.map(g=>g.function)??[]);
      const delegated=o=>o.target.section==="body"&&targets.has(o.target.function);
      const omitted=new Map();
      // If structural retention failed to satisfy the joint goals, a
      // second pass may eliminate redundant effects. Require preservation
      // of the original proposal's full function behavior, not just a
      // matching task identifier or a matching sample result.
      if(deduplicate&&p.record.operations.some(delegated)){
        const observed=await verifier.compareBehavior(p.program,candidate);
        const changed=new Map(observed.functions.map(f=>[f.name,f.status]));
        for(const op of p.record.operations){
          if(!delegated(op)||find(p.program,op.target.function).semanticHash===find(candidate,op.target.function).semanticHash)continue;
          const status=changed.get(op.target.function);
          if(status===undefined||status==="preserved")omitted.set(op,"equivalent-execution");
        }
      }
      const retained=()=>p.record.operations.filter(o=>!omitted.has(o));
      const projection=()=>omitted.size===0?p.program:retained().length?applyNativeEdits(p.base,retained()):p.base;
      let combined=mergeNativePrograms(p.base,candidate,projection());
      if(combined.status!=="merged"){
        const conflicts=combined.conflicts;
        const attributed=()=>conflicts.map(c=>({...c,handoffId:p.record.id}));
        if(conflicts.some(c=>c.target.section!=="body"||!targets.has(c.target.function)))
          return {conflicts:attributed()};
        const dropped=retained().filter(o=>conflicts.some(c=>overlaps(o.target,c.target)));
        if(conflicts.some(c=>!dropped.some(o=>overlaps(o.target,c.target)))||dropped.some(o=>!delegated(o)))
          return {conflicts:attributed()};
        for(const op of dropped)omitted.set(op,"joint-repair");
        combined=mergeNativePrograms(p.base,candidate,projection());
        if(combined.status!=="merged")return {conflicts:combined.conflicts.map(c=>({...c,handoffId:p.record.id}))};
      }
      candidate=combined.program;
      if(omitted.size)replaced.push({handoffId:p.record.id,operations:p.record.operations.filter(o=>omitted.has(o))
        .map(o=>({target:o.target,operationHash:hashObject(o),reason:omitted.get(o)}))});
    }
    // Later reconciliations may change the function that made an earlier
    // edit redundant. Re-establish every claimed equivalence on the final graph.
    if(deduplicate){
      const byId=new Map(pendingProposals.map(p=>[p.record.id,p]));
      for(const r of replaced){
        const names=new Set(r.operations.filter(o=>o.reason==="equivalent-execution").map(o=>o.target.function));
        if(!names.size)continue;
        const observed=await verifier.compareBehavior(byId.get(r.handoffId).program,candidate);
        const invalid=observed.functions.filter(f=>names.has(f.name)&&f.status!=="preserved");
        if(invalid.length)return {redundancyUnproven:invalid.map(f=>({handoffId:r.handoffId,...f}))};
      }
    }
    return {candidate,replaced};
  }
  async function composeHandoffs(options){
    const {handoffIds,previewOnly=false,synthesize=true}=options;
    if(!Array.isArray(handoffIds)||!handoffIds.length||
      handoffIds.some(id=>typeof id!=="string"||!/^[a-f0-9]{64}$/.test(id))||
      typeof previewOnly!=="boolean"||typeof synthesize!=="boolean")throw new Error("Invalid native composition request");
    const members=[...new Set(handoffIds)].sort();
    const states=store.handoffStates(members),forgotten=members.filter(id=>states.get(id).state==="forgotten");
    if(forgotten.length)return forgottenEvidence(forgotten,{handoffIds:members,currentRevision:store.stats().headRevision});
    const historical=new Map();let proposals;
    try{proposals=members.map(id=>loadHandoff(id,historical));}
    catch(error){if(error.code==="GS_NATIVE_FORGOTTEN_HANDOFF")return forgottenEvidence([error.handoffId],{handoffIds:members,currentRevision:store.stats().headRevision});throw error;}
    const groups=compositionGroups(proposals),scope=compositionScope(proposals,options.intendedChanges);
    const identity=hashObject(["gs-code/native-composition-v1",members,scope]);
    for(let attempt=1;attempt<=3;attempt++){
      const latest=store.head(),accepted=store.firstHandoffReceipts(members,latest.revision);
      let handoffs;
      try{handoffs=selectHandoffChanges(latest.revision,options.handoffChanges,members);}
      catch(error){if(error.code==="GS_NATIVE_STALE_REVISION")continue;throw error;}
      const pendingProposals=proposals.filter(p=>!accepted.has(p.record.id));
      const context={compositionId:identity,handoffIds:members,currentRevision:latest.revision,
        intendedChanges:scope,alreadyIntegrated:[...accepted.keys()],...handoffEvidence(handoffs)};
      if(handoffs.forgotten.length)return forgottenEvidence(handoffs.forgotten,context);
      if(handoffs.blocked.length)return {status:"retired-handoff",...context,retiredHandoffs:handoffs.blocked};
      if(!pendingProposals.length&&!previewOnly){
        if(lifecycleRequested(options.goalChanges,options.handoffChanges)){
          try{return {...context,...await updateLifecycle({expectedRevision:latest.revision,goalChanges:options.goalChanges,handoffChanges:options.handoffChanges})};}
          catch(error){if(error.code==="GS_NATIVE_STALE_REVISION")continue;throw error;}
        }
        return {status:"already-integrated",...context,revision:Math.max(...[...accepted.values()].map(r=>r.revision))};
      }
      let candidate=latest.program,conflicts=[],assessment,method="structural",synthesis,replaced=[];
      for(const p of pendingProposals){
        const combined=mergeNativePrograms(p.base,candidate,p.program);
        if(combined.status==="merged")candidate=combined.program;
        else conflicts.push(...combined.conflicts.map(c=>({...c,handoffId:p.record.id})));
      }
      if(!conflicts.length)assessment=await compositionEvidence(latest,candidate,proposals,scope,options);
      if(conflicts.length||assessment.status!=="proven"){
        // A concrete inconsistent target value is stronger than an
        // unsuccessful search. Attribute it to the original agent goals.
        const conflict=await groupConflict(groups,latest.program);
        if(conflict)return {status:"conflicting-goals",...context,conflict,...(conflicts.length?{conflicts}:{})};
        if(synthesize&&groups.length){
          const repair=groups.length===1?await synthesizeComposition(groups[0],latest,pendingProposals,scope,options):
            await synthesizeMixedComposition(groups,candidate,scope,options);
          synthesis=repair.synthesis;
          if(repair.seed){
            const reconciled=await reconcileSynthesis(repair.seed,pendingProposals);
            if(reconciled.candidate){
              candidate=reconciled.candidate;method="synthesized";replaced=reconciled.replaced;
              assessment=await compositionEvidence(latest,candidate,proposals,scope,options);
              conflicts=[];
              if(assessment.status==="unproven-intent"||assessment.status==="unproven"){
                const deduplicated=await reconcileSynthesis(repair.seed,pendingProposals,{deduplicate:true});
                if(deduplicated.candidate&&deduplicated.candidate.semanticHash!==candidate.semanticHash){
                  const evidence=await compositionEvidence(latest,deduplicated.candidate,proposals,scope,options);
                  if(evidence.status==="proven"){
                    candidate=deduplicated.candidate;replaced=deduplicated.replaced;assessment=evidence;
                  }
                }
              }
            }else conflicts.push(...reconciled.conflicts);
          }else if(repair.conflicts)conflicts.push(...repair.conflicts);
        }
      }
      const result=()=>({...context,method,...(synthesis?{synthesis}:{}),
        ...(replaced.length?{replaced}:{}),
        ...(assessment?assessment.evidence:{}),...(conflicts.length?{conflicts}:{})});
      if(conflicts.length)return {status:"conflict",...result()};
      if(assessment.status!=="proven")return {status:assessment.status,...result()};
      let lifecycle,activeRepair;
      try{
        lifecycle=await verifyLifecycle(latest.revision,candidate,assessment.checked,options.goalChanges,handoffs);
        // Only proposals with mathematical intent delegate a replacement
        // implementation. Task-free operations are retained verbatim.
        if(!lifecycle.ok&&synthesize&&groups.length){
          const search=activeRepairSearch(groups,options,synthesis);
          while(!lifecycle.ok){
            if(!search.extend(lifecycle)){activeRepair=search.evidence({reason:"No additional unresolved active task"});break;}
            const conflict=await groupConflict(search.groups,latest.program);
            if(conflict){activeRepair=search.evidence({status:"conflicting-goals",conflict});break;}
            if(!search.available){activeRepair=search.evidence({status:"search-exhausted",reason:"Shared repair search budget exhausted"});break;}
            const repaired=await synthesizeMixedComposition(search.groups,candidate,scope,search.options());
            search.record(repaired.synthesis);
            activeRepair=search.evidence({status:repaired.synthesis.status});
            if(!repaired.seed)break;
            let reconciled=await reconcileSynthesis(repaired.seed,pendingProposals),evidence;
            if(reconciled.candidate)evidence=await compositionEvidence(latest,reconciled.candidate,proposals,scope,options);
            if(evidence?.status!=="proven"){
              const alternative=await reconcileSynthesis(repaired.seed,pendingProposals,{deduplicate:true});
              if(alternative.candidate){
                const checked=await compositionEvidence(latest,alternative.candidate,proposals,scope,options);
                if(checked.status==="proven"){reconciled=alternative;evidence=checked;}
              }
            }
            if(evidence?.status!=="proven"){
              activeRepair=search.evidence({status:evidence?.status??"conflict",reason:"Original proposal reconciliation unresolved",
                ...(reconciled.conflicts?{conflicts:reconciled.conflicts}:{})});break;
            }
            const verified=await verifyLifecycle(latest.revision,reconciled.candidate,evidence.checked,options.goalChanges,handoffs);
            candidate=reconciled.candidate;replaced=reconciled.replaced;assessment=evidence;
            lifecycle=verified;method="synthesized";synthesis=repaired.synthesis;
            activeRepair=search.evidence({status:lifecycle.ok?"solution":"not-established"});
          }
        }
      }catch(error){if(error.code==="GS_NATIVE_STALE_REVISION")continue;throw error;}
      const finalResult={...result(),...lifecycleEvidence(lifecycle),...(activeRepair?{activeRepair}:{})};
      if(!lifecycle.ok)return {status:"unproven-active-goals",...finalResult};
      if(previewOnly)return {status:"composition-preview",...finalResult};
      const replacements=new Map(replaced.map(r=>[r.handoffId,r.operations.map(o=>({hash:o.operationHash,reason:o.reason}))]));
      const items=pendingProposals.map(p=>({
        ...acceptanceReceipt({
          handoffId:p.record.id,goals:p.task?.goals,goalBaseline:p.goalBaseline,goalRevision:p.goalRevision
        },p.task?assessment.reports.get(p.task.taskId):undefined,assessment.checked,assessment.behavior),
        ...(replacements.has(p.record.id)?{replacedOperations:replacements.get(p.record.id)}:{})
      }));
      const receipt={schema:"gs-code/native-composition-receipt-v1",members,method,items};
      let saved;
      try{saved=store.commit(latest.revision,candidate,lifecycleReceipt(lifecycle,receipt,handoffs,candidate));}
      catch(error){if(error.code==="GS_NATIVE_STALE_REVISION")continue;throw error;}
      head=candidate;report=assessment.checked;revision=saved.revision;clearPending();clearTasks();
      const learning=await learnPublished(pendingProposals.filter(p=>p.task).map(p=>({baseline:p.goalBaseline,
        goals:p.task.goals,report:assessment.reports.get(p.task.taskId)})),head,report,assessment.behavior);
      return {status:"composed",...finalResult,revision,storage:saved,integrated:pendingProposals.map(p=>p.record.id),...learning,...reclaimHandoffs(handoffs,lifecycle)};
    }
    return {status:"retry",compositionId:identity,handoffIds:members,currentRevision:store.stats().headRevision};
  }
  async function mergeCandidate({base,baseRevision,selected,previewOnly=false,verifyIntent=false,goalChanges,handoffChanges}){
    if(typeof previewOnly!=="boolean")throw new Error("Expected boolean merge preview flag");
    // Verify outside the publication boundary, then compare-and-swap the exact head.
    for(let attempt=1;attempt<=3;attempt++){
      const latest=store.head();
      const handoffId=selected.handoffId;
      let handoffs;
      try{handoffs=selectHandoffChanges(latest.revision,handoffChanges,handoffId?[handoffId]:[]);}
      catch(error){if(error.code==="GS_NATIVE_STALE_REVISION")continue;throw error;}
      if(handoffs.forgotten.length)return forgottenEvidence(handoffs.forgotten,{handoffId,currentRevision:latest.revision});
      if(handoffs.blocked.length)return {status:"retired-handoff",handoffId,currentRevision:latest.revision,retiredHandoffs:handoffs.blocked};
      if(handoffId&&!previewOnly){
        const prior=store.handoffReceipts(handoffId,{limit:1}).items[0];
        if(prior){
          if(lifecycleRequested(goalChanges,handoffChanges)){
            try{return {handoffId,...await updateLifecycle({expectedRevision:latest.revision,goalChanges,handoffChanges})};}
            catch(error){if(error.code==="GS_NATIVE_STALE_REVISION")continue;throw error;}
          }
          return {status:"already-integrated",handoffId,revision:prior.revision,
            semanticHash:prior.semanticHash,currentRevision:store.stats().headRevision};
        }
      }
      const combined=mergeNativePrograms(base,latest.program,selected.program);
      if(combined.status==="conflict")
        return {status:"conflict",baseRevision,currentRevision:latest.revision,...(handoffId?{handoffId}:{}),conflicts:combined.conflicts};
      const currentReport=latest.revision===revision?report:await verifier.checkProgram(latest.program);
      const checked=await verifier.checkProgram(combined.program);
      const compatibility=await compareNativeContracts(verifier,latest.program,combined.program);
      const behavior=await verifier.compareBehavior(latest.program,combined.program,{intendedChanges:selected.intendedChanges});
      // Task semantics remain anchored to the original accepted revision,
      // even when the edit is merged against a newer durable head.
      const goalsReport=selected.goals===undefined?undefined:await verifier.verifyGoals(selected.goalBaseline??base,combined.program,selected.goals);
      const changed=changes(currentReport,checked);
      observeProofs("merge",(selected.goalBaseline??latest.program).semanticHash,combined.program,selected.goals,changed,behavior,goalsReport);
      const evidence={baseRevision,currentRevision:latest.revision,...(handoffId?{handoffId}:{}),proofStatus:checked.status,
        checked:checked.checked,reused:checked.reused,affected:changed,
        ...(compatibility?{contractCompatibility:compatibility}:{}),behaviorImpact:behaviorPage(behavior),
        ...(goalsReport?{taskGoals:goalPage(goalsReport)}:{}),...(selected.taskId?{taskId:selected.taskId}:{})};
      let lifecycle;
      try{lifecycle=await verifyLifecycle(latest.revision,combined.program,checked,goalChanges,handoffs);}
      catch(error){if(error.code==="GS_NATIVE_STALE_REVISION")continue;throw error;}
      Object.assign(evidence,lifecycleEvidence(lifecycle),handoffEvidence(handoffs));
      if(previewOnly)return {status:"merge-preview",...evidence,semanticHash:combined.program.semanticHash,
        ...(checked.status!=="proven"?{issues:checked.functions.filter(f=>f.status!=="proven").map(copy)}:{})};
      if(checked.status!=="proven")
        return {status:"unproven",...evidence,issues:checked.functions.filter(f=>f.status!=="proven").map(copy)};
      // The explicit legacy acceptance path is unchanged. Direct proposal
      // integration checks its original intent and declared unaffected behavior.
      if(verifyIntent&&goalsReport&&goalsReport.status!=="proven")
        return {status:"unproven-intent",...evidence};
      if(verifyIntent&&selected.intendedChanges!==undefined&&behavior.functions.some(f=>
        !f.intended&&f.status!=="preserved"))
        return {status:"unproven-behavior",...evidence};
      if(!lifecycle.ok)return {status:"unproven-active-goals",...evidence};
      let saved;
      const receipt=acceptanceReceipt(selected,goalsReport,checked,behavior);
      try{saved=store.commit(latest.revision,combined.program,lifecycleReceipt(lifecycle,receipt,handoffs,combined.program));}
      catch(error){if(error.code==="GS_NATIVE_STALE_REVISION")continue;throw error;}
      head=combined.program;report=checked;revision=saved.revision;clearPending();clearTasks();
      const learning=await learnPublished([{baseline:selected.goalBaseline??base,goals:selected.goals,report:goalsReport}],head,checked,behavior);
      return {status:"merged",...evidence,revision,semanticHash:head.semanticHash,storage:saved,...(receipt?.taskId?{taskId:receipt.taskId}:{}),...learning,...reclaimHandoffs(handoffs,lifecycle)};
    }
    return {status:"retry",baseRevision,currentRevision:store.stats().headRevision,...(selected.handoffId?{handoffId:selected.handoffId}:{})};
  }
  const session={
    status:(request={})=>{const captured=copy(request);return serialize(()=>status(captured));},
    context:request=>{
      const captured=copy(request??{});
      return serialize(()=>{
        if(store?.context)return store.context(captured);
        const current=store?store.head():{revision,program:head},headRevision=current.revision;
        const {expectedRevision,revision:target=headRevision,...selection}=captured;
        if(expectedRevision!==undefined&&expectedRevision!==headRevision)
          throw new Error("Stale native revision; current="+headRevision);
        const snapshot=target===headRevision?current:store?.checkout(target);
        if(!snapshot)throw new Error("Native store revision not found");
        const graph=exportNativeProgramGraph(snapshot.program),objects=new Map(graph.objects);
        return {...localContext.read({revision:target,root:graph.root,semanticHash:graph.semanticHash},selection,key=>objects.get(key)),
          headRevision};
      },!store?.context);
    },
    ...(capture?{research:request=>{const captured=copy(request??{});return serialize(()=>capture.status(captured));}}:{}),
    ...(typeof research?.trial==="function"?{
      trial:request=>{
        const captured=copy(request);
        return serialize(()=>{
          ensure(captured.expectedRevision);
          const task=resolveTask(captured);
          if(!task)throw new Error("Repair trial requires a mathematical task");
          const {proposal,signal,strategies}=captured,baseline=task.program;
          return research.trial({...(proposal===undefined?{}:{proposal}),...(signal===undefined?{}:{signal}),
            ...(strategies===undefined?{}:{strategies}),
            baseline:baseline.schema===nativeGraphSchema?exportNativeProgramGraph(baseline):baseline,goals:task.goals.goals});
        });
      }
    }:{}),
    ...(typeof research?.contribute==="function"?{
      contribute:request=>{
        const {expectedRevision,id,proposal}=copy(request);
        return serialize(async()=>{
          ensure(expectedRevision);
          const selected=previewBody(id),baseline=selected.goalBaseline??head;
          // Only explicit contributions contain program content. The automatic
          // signal observer continues to retain compact non-source facts.
          return research.contribute({proposal,baseline:baseline.schema===nativeGraphSchema?exportNativeProgramGraph(baseline):baseline,
            candidate:selected.program.schema===nativeGraphSchema?exportNativeProgramGraph(selected.program):selected.program,
            ...(selected.goals?{goals:selected.goals.goals}:{})});
        });
      }
    }:{}),
    inspect:request=>serialize(()=>{
      const {expectedRevision,target}=request;
      ensure(expectedRevision);return {revision,...nativeNode(head,target)};
    }),
    defineTask:request=>{
      const captured=copy(request);
      return serialize(()=>{
        ensure(captured.expectedRevision);
        let task;
        if(captured.taskId!==undefined){
          if(captured.goals!==undefined)throw new Error("Supply taskId or goals");
          task=currentTask(captured.taskId);
          if(!task)throw new Error("Native task not found in this revision");
        }else{
          const goals=compileNativeTask(head,captured.goals);
          task=rememberTask(saveTask(head,revision,goals));
        }
        const offset=captured.offset??0,limit=captured.limit??defaultPage;
        const selected=page(task.description.goals,offset,limit),definition=page(task.goals.goals,offset,limit);
        return {schema:"gs-code/native-task-v1",revision,taskId:task.taskId,baseline:task.description.baseline,
          ...(task.revision!==revision?{baselineRevision:task.revision}:{}),goalsHash:task.description.goalsHash,goals:copy(selected.items),definition:copy(definition.items),
          total:selected.total,offset:selected.offset,remaining:selected.remaining};
      });
    },
    preview:request=>{
      const captured=copy(request);
      return serialize(async()=>{
        const {expectedRevision,operations,source,sourceView}=captured;ensure(expectedRevision);
        if((operations===undefined)===(source===undefined))throw new Error("Supply operations or a GS source delta");
        const task=resolveTask(captured),goals=task?.goals,origin=task?{program:task.program,revision:task.revision}:{};
        if(sourceView!==undefined&&source===undefined)throw new Error("A source view requires a GS source delta");
        // Reuse the exact revision's namespace. A newly authored Unicode
        // spelling cannot accidentally acquire an unrelated existing ID.
        const localized=sourceView===undefined?undefined:canonicalizeNativeSourceView(source,{
          ...sourceView,includeSpans:sourceView.includeSpans===true,baseline:head,occupied:[...new Set([...(sourceView.occupied??[]),
            ...nativeProgramSourceNames(head)])],
          scopeOccupied:mergeNativeSourceScopeNames(sourceView.scopeOccupied,nativeProgramSourceScopes(head,sourceView))
        });
        let candidate;
        try{candidate=source===undefined?applyNativeEdits(head,operations):compileNativeDelta(head,localized?.source??source);}
        catch(error){throw localized?remapNativeSourceError(error,localized,source.length):error;}
        const intendedChanges=normalizeIntent(captured.intendedChanges,candidate);
        captured.intendedChanges=intendedChanges;
        // Publish a sparse, typed proposal before expensive proof work. A
        // terminated agent no longer owns the only copy of a valid edit.
        const handoffId=saveHandoff(candidate,goals,intendedChanges,origin);
        const nextReport=await verifier.checkProgram(candidate);
        const compatibility=await compareNativeContracts(verifier,head,candidate);
        const behavior=await verifier.compareBehavior(head,candidate,{intendedChanges});
        const goalsReport=goals===undefined?undefined:await verifier.verifyGoals(task.program,candidate,goals);
        const preview=registerPreview(candidate,nextReport,compatibility,behavior,goalsReport,goals,captured,{...origin,handoffId});
        const proof=captured.brief===true&&briefEvidence(preview.status,goalsReport,behavior,compatibility);
        const view=localized?{sourceView:nativeSourceViewProfile(localized),...(sourceView.includeSpans?{sourceSpans:localized.spans}:{})}:{};
        if(proof)return {...view,revision:preview.revision,id:preview.id,semanticHash:preview.semanticHash,
          ...(preview.handoffId?{handoffId:preview.handoffId}:{}),...(preview.taskId?{taskId:preview.taskId}:{}),
          ...(preview.taskBaselineRevision!==undefined?{taskBaselineRevision:preview.taskBaselineRevision,taskBaseline:preview.taskBaseline}:{}),
          editedFunctions:preview.editedFunctions,affectedTotal:preview.affectedTotal,sourceParses:preview.sourceParses,...proof};
        return {...preview,...view};
      });
    },
    synthesize:request=>{
      const captured=copy(request);
      return serialize(()=>searchWithActiveGoals(captured,{target:captured.target,expectedNode:captured.expectedNode}));
    },
    repair:request=>{
      const captured=copy(request);
      return serialize(()=>sharedRepair(captured));
    },
    ...(store?.moduleLayout&&store?.revisionAcceptanceReceipt&&store?.commitOwnedPublication?{
      verifyModules:request=>serialize(async()=>{
        const {expectedRevision,expectedRoot,modules,goals,expectedCandidate,expectedGoalsHash,expectedOwnership,expectedReleaseIntent,publish=false}=copy(request);
        ensure(expectedRevision);
        const pinned=store.head();
        if(pinned.revision!==expectedRevision){
          const error=new Error("Stale native store revision; current="+pinned.revision);
          error.code="GS_NATIVE_STALE_REVISION";throw error;
        }
        if(expectedRoot!==pinned.root)throw new Error("Native module proof pinned parent root mismatch");
        if(publish&&(!expectedCandidate||!expectedGoalsHash||!expectedOwnership||!expectedReleaseIntent))
          throw new Error("Publication requires exact candidate, goals, ownership and release intent from verification");
        const layout=store.moduleLayout(expectedRevision),anchor=store.moduleLayoutRevision(expectedRevision);
        if(!layout)throw new Error("Verified modules require existing module ownership");
        const {prepareNativeModuleCohort}=await import("./native-edit-session.mjs");
        const {program,moduleLayout,plan}=prepareNativeModuleCohort(modules,{baseline:pinned.program,moduleLayout:layout,
          anchorProgram:anchor===expectedRevision?pinned.program:store.checkout(anchor).program});
        const task=compileNativeModuleGoalTask(pinned.program,program,goals),ownership=hashObject(moduleLayout);
        if(expectedCandidate!==undefined&&expectedCandidate!==program.semanticHash||
          expectedGoalsHash!==undefined&&expectedGoalsHash!==task.goalsHash||
          expectedOwnership!==undefined&&expectedOwnership!==ownership)
          throw new Error("Verified module candidate, goal or ownership identity mismatch");
        const checked=await verifier.checkProgram(program),previousCount=pinned.program.functions.length;
        const covered=new Set(task.goals.map(g=>g.function));
        const legacyIssues=checked.functions.slice(0,previousCount).filter((f,i)=>
          f.status==="failed"||report.functions[i].status==="proven"&&f.status!=="proven"||
          report.functions[i].callSafety==="proven"&&f.callSafety!=="proven");
        const moduleIssues=checked.functions.slice(previousCount)
          .filter(f=>f.status!=="proven"&&!(f.status==="unchecked"&&f.postconditions===0&&covered.has(f.name)));
        if(legacyIssues.length||moduleIssues.length)
          return {status:"unproven-module-program",issues:[...legacyIssues,...moduleIssues].slice(0,32)};
        const behavior=await verifier.compareBehavior(pinned.program,program,{intendedChanges:normalizeIntent([],program)});
        if(behavior.status!=="preserved"||behavior.unexpectedChanges!==0)
          return {status:"unproven-module-behavior",behaviorImpact:behaviorPage(behavior,0,32)};
        const proof=await createNativeModuleProof(verifier,pinned,program,moduleLayout,task);
        if(proof.status!=="proven")return proof;
        const lifecycle=await verifyLifecycle(expectedRevision,program,checked,undefined,undefined);
        if(!lifecycle.ok)return {status:"unproven-active-goals",...lifecycleEvidence(lifecycle)};
        const activeGoals=moduleProofActiveGoals(lifecycle),
          moduleProof={...proof.moduleProof,activeGoals};
        const handoff=prepareNativeHandoff({revision:expectedRevision,baseline:pinned.program.semanticHash,
          candidate:program.semanticHash,operations:nativeEditDelta(pinned.program,program),
          intendedChanges:normalizeIntent([],program)});
        const proofAcceptance={programStatus:checked.status,behaviorStatus:"preserved",moduleProof,handoffId:handoff.id};
        const acceptance=lifecycleReceipt(lifecycle,proofAcceptance,undefined,program);
        const receipt=nativeOwnershipPublicationReceipt(expectedRevision,program,acceptance,{moduleLayout,expectedRoot});
        const releaseIntent=hashObject(receipt);
        if(expectedReleaseIntent!==undefined&&expectedReleaseIntent!==releaseIntent)
          throw new Error("Verified module release intent identity mismatch");
        const summary={baseRevision:expectedRevision,baseRoot:pinned.root,semanticHash:program.semanticHash,
          goalsHash:task.goalsHash,ownership,modules:moduleLayout.modules.slice(layout.modules.length),dependencyPolicy:plan.policy,
          contracts:{baselineStatus:report.status,programStatus:checked.status,
            baselineUnresolved:report.functions.filter(f=>f.status==="unknown").map(f=>f.name),
            existingUnresolved:checked.functions.slice(0,previousCount).filter(f=>f.status==="unknown").map(f=>f.name),
            introduced:checked.functions.length-previousCount},releaseIntent,activeGoals};
        // A useful preview cannot trust candidate evidence that an
        // independent reader rejects. This phase never stores a handoff.
        if(!publish){
          const replay=verifyNativeModuleProofReceipt(acceptance,pinned,{revision:expectedRevision+1,program},moduleLayout,
            {fenced:true,activeCount:activeGoals.count});
          return {status:"verified",...summary,receipt,replay};
        }
        // This is only a proposal until the managed writer passes the
        // native CAS. The complete checked receipt and layout share the
        // same durable revision, including on archive/migration replay.
        if(memory.putHandoff(handoff)!==handoff.id)throw new Error("Verified module handoff identity mismatch");
        const accepted=store.commitOwnedPublication(expectedRevision,program,acceptance,{moduleLayout,expectedRoot});
        head=program;report=checked;revision=accepted.revision;clearPending();clearTasks();
        const learning=await learnPublished([{baseline:program,goals:task,report:{status:"proven"}}],program,checked,behavior);
        return {status:"accepted",...summary,...accepted,handoffId:handoff.id,receipt,...learning};
      }),
      moduleProofReceipt:request=>serialize(()=>{
        const {revision:target}=copy(request), selected=store.checkout(target);
        const receipt=store.revisionReceipt(target),acceptance=store.revisionAcceptanceReceipt(target),
          proof=moduleProofAcceptance(acceptance)?.moduleProof;
        if(!proof)throw new Error("No verified module receipt at revision "+target);
        const fenced=isNativeOwnershipPublicationReceipt(receipt);
        const replay=verifyNativeModuleProofReceipt(acceptance,store.checkout(proof.baseRevision),selected,store.moduleLayout(target),{fenced});
        return {revision:target,root:selected.root,semanticHash:selected.program.semanticHash,
          fenced,releaseIntent:fenced?hashObject(receipt):null,receipt,replay};
      },false)
    }:{}),
    // In-process only: composition consumes the candidate, then checks
    // every original task and reconciles original proposal operations.
    repairConjunction:(groups,request)=>{
      const captured=copy(request),origins=groups.map(({baseline,goals,samples})=>{
        const program=validateNativeProgram(baseline);
        return {baseline:program,goals:compileNativeTask(program,goals),samples:copy(samples??[])};
      });
      return serialize(()=>repair(captured,createNativeRepairConjunction(head,origins),false,groupSamples(origins)));
    },
    accept:request=>{const {expectedRevision,id,brief,goalChanges,handoffChanges}=copy(request);return serialize(async()=>{
      ensure(expectedRevision);
      const {handoffId}=pendingEntry(id);
      const handoffs=selectHandoffChanges(revision,handoffChanges,handoffId?[handoffId]:[]);
      if(handoffs.forgotten.length)return forgottenEvidence(handoffs.forgotten,{handoffId,currentRevision:revision});
      if(handoffs.blocked.length)return {status:"retired-handoff",handoffId,currentRevision:revision,retiredHandoffs:handoffs.blocked};
      const prior=handoffs.states.get(handoffId);
      if(prior?.state==="integrated"){
        if(lifecycleRequested(goalChanges,handoffChanges))return {handoffId,...await updateLifecycle({expectedRevision:revision,goalChanges,handoffChanges})};
        return {status:"already-integrated",handoffId,revision:prior.acceptedRevision,currentRevision:revision};
      }
      const selected=await checkPending(id);
      const lifecycle=await verifyLifecycle(revision,selected.program,selected.report,goalChanges,handoffs);
      if(!lifecycle.ok)return {status:"unproven-active-goals",revision,id,...lifecycleEvidence(lifecycle)};
      // Publish first: a concurrent writer must not change the local head on failure.
      const receipt=acceptanceReceipt(selected,selected.goalsReport,selected.report,selected.behavior),
        baseline=selected.goalBaseline??head;
      const saved=store?.commit(revision,selected.program,lifecycleReceipt(lifecycle,receipt,handoffs,selected.program));
      head=selected.program;report=selected.report;clearPending();clearTasks();revision=saved?.revision??revision+1;
      const learning=await learnPublished([{baseline,goals:selected.goals,report:selected.goalsReport}],head,report,selected.behavior);
      const taskId=receipt?.taskId??selected.taskId;
      const proof=brief===true&&briefEvidence(report.status,selected.goalsReport,selected.behavior,selected.compatibility),
        reclamation=reclaimHandoffs(handoffs,lifecycle);
      if(proof)return {revision,semanticHash:head.semanticHash,...proof,...lifecycleEvidence(lifecycle),...handoffEvidence(handoffs),...(taskId?{taskId}:{}),...(selected.handoffId?{handoffId:selected.handoffId}:{}),...(saved?{persistent:true}:{}),...learning,...reclamation};
      return {...await status(),...lifecycleEvidence(lifecycle),...handoffEvidence(handoffs),...learning,...reclamation,...(saved?{storage:saved}:{}),...(selected.handoffId?{handoffId:selected.handoffId}:{}),
        ...(selected.compatibility?{contractCompatibility:copy(selected.compatibility)}:{}),
        ...(selected.behavior?{behaviorImpact:behaviorPage(selected.behavior)}:{}),
        ...(selected.goalsReport?{taskGoals:goalPage(selected.goalsReport)}:{}),...(taskId?{taskId}:{})};
    });},
    discard:request=>serialize(()=>{
      const {expectedRevision,id}=request;ensure(expectedRevision);
      const entry=pendingEntry(id);releasePreview(entry);pending.delete(id);previewResource?.update(previewBytes);
      return status();
    }),
    export:request=>{
      const {expectedRevision,id,format="ir",function:functionName,relation,goalIndex,offset=0,limit=defaultPage,reuseResearch=true,arithmeticProfile,tune=false,freshTiming=false,timingSamples,timingRepeats,expectedCalls,timingPlanOnly=false,timingWorkload,timingBudgetMs,regionOptions,isolate,sourceView,selfhost,observation,registeredModule,moduleSources,moduleBaseRevision}=copy(request);
      return serialize(async()=>{
        ensure(expectedRevision);
        const selected=id===undefined?undefined:previewBody(id),program=selected?.program??head;
        if(tune&&format!=="js"&&format!=="optimization")throw new Error("Arithmetic tuning requires a JavaScript or optimization export");
        if(isolate!==undefined&&format!=="linux-executable")throw new Error("Linux isolation applies to executable exports");
        if(selfhost!==undefined&&format!=="linux-executable")throw new Error("Self-host emission applies to executable exports");
        if(observation!==undefined&&format!=="linux-executable")throw new Error("Result observation applies to executable exports");
        if(format==="ir"||format==="graph")return {revision,
          program:format==="graph"||program.schema===nativeGraphSchema?exportNativeProgramGraph(program):copy(program),
          ...(id!==undefined?{id}:{})};
        const base={revision,semanticHash:program.semanticHash,format,...(id!==undefined?{id}:{})};
        if(format==="modules"){
          if(registeredModule!==undefined&&moduleSources!==undefined)
            throw new Error("Select a registered module or supply source modules");
          const stored=registeredModule===undefined&&moduleSources===undefined;
          const layoutRevision=stored?store?.moduleLayoutRevision?.(revision)??0:undefined;
          const baseRevision=stored?layoutRevision:moduleBaseRevision??(store?0:revision);
          if(stored&&moduleBaseRevision!==undefined&&moduleBaseRevision!==layoutRevision)
            throw new Error("Stored module ownership is pinned to revision "+layoutRevision);
          if(!Number.isSafeInteger(baseRevision)||baseRevision<0||baseRevision>revision)
            throw new Error("Invalid module base revision");
          const baseline=baseRevision===revision?head:store?.checkout(baseRevision)?.program;
          if(!baseline)throw new Error("Module base revision is unavailable");
          const {projectNativeSourceModules,projectStoredNativeModules}=await import("./native-source.mjs");
          if(stored){
            const layout=store?.moduleLayout?.(revision);
            if(!layout)throw new Error("No stored module layout; supply the original source layout");
            return {...base,baseRevision,...projectStoredNativeModules(layout,baseline,program)};
          }
          const modules=moduleSources??(await import("./selfhost/modules.mjs")).readRegisteredNativeModules(registeredModule,{registeredOnly:true});
          return {...base,baseRevision,...projectNativeSourceModules(modules,baseline,program)};
        }
        if(format==="linux-executable"){
          if(typeof functionName!=="string")throw new Error("Linux executable export requires a function name");
          const {compileNativeLinuxExecutable}=await import("./native-machine-linux.mjs");
          let rewrites;
          if(reuseResearch!==false&&typeof research?.optimizationRules==="function"){
            try{rewrites=await research.optimizationRules();}catch{/* ordinary verified lowering remains available */}
          }
          const {image,manifest}=compileNativeLinuxExecutable(program,functionName,{rewrites,proofCacheDir,regionOptions,isolate,selfhost,observation});
          return {...base,function:functionName,encoding:"base64",image:image.toString("base64"),manifest};
        }
        if(format==="component"){
          if(typeof functionName!=="string")throw new Error("Component export requires a function name");
          return {...base,...exportNativeComponent(program,functionName)};
        }
        if(format==="relation-certificate"){
          if(!selected)throw new Error("Native preview not found");
          let baseline=head,selector,expectedKey;
          if(relation==="behavior"){
            if(typeof functionName!=="string"||goalIndex!==undefined)throw new Error("Behavior certificate requires a function name");
            selector={kind:"behavior",function:functionName};
          }else if(relation==="goal"){
            if(!Number.isSafeInteger(goalIndex)||goalIndex<0||functionName!==undefined||
              !selected.goals?.goals[goalIndex])throw new Error("Goal certificate requires a valid zero-based goal index");
            selector={kind:"goal",goal:copy(selected.goals.goals[goalIndex])};
            baseline=selected.goalBaseline??head;
            expectedKey=selected.goalsReport?.goals[goalIndex]?.obligationHash;
          }else throw new Error("Unknown relation certificate kind");
          return {...base,baseline:baseline.semanticHash,selector,
            ...await verifier.relationCertificate(baseline,program,selector,expectedKey)};
        }
        if(format==="certificate"){
          if(typeof functionName!=="string")throw new Error("Certificate export requires a function name");
          return {...base,function:functionName,...await verifier.certificate(program,functionName)};
        }
        if(format==="source"){
          const source=renderNativeSource(program);
          if(sourceView===undefined)return {...base,programSchema:program.schema,source};
          const view=projectNativeSource(source,{...sourceView,schema:program.schema,includeSpans:sourceView.includeSpans===true});
          return {...base,programSchema:program.schema,source:view.source,sourceView:nativeSourceViewProfile(view),...(sourceView.includeSpans?{sourceSpans:view.spans}:{})};
        }
        let rewrites,researchUnavailable=false;
        if((format==="js"||format==="optimization")&&reuseResearch!==false&&typeof research?.optimizationRules==="function"){
          try{rewrites=await research.optimizationRules();}catch{researchUnavailable=true;}
        }
        const researchInfo=rewrites?{research:{identity:rewrites.identity,rules:rewrites.count}}:
          researchUnavailable?{research:{unavailable:true}}:{};
        const selectedProfile=arithmeticProfile===null?undefined:arithmeticProfile??defaultProfile;
        let timing,arithmeticFeedback;
        if(tune){
          if(reuseResearch===false||!research?.tuneArithmetic)throw new Error("Arithmetic tuning requires a local research store");
          const input={program,arithmeticProfile:selectedProfile,rewrites,fresh:freshTiming,
            samples:timingSamples,repeats:timingRepeats,planOnly:timingPlanOnly,budgetMs:timingBudgetMs,
            ...(resources!==undefined?{resourcePool:resources}:{}),...(executionWork?{resourceWork:executionWork}:{})};
          if(timingWorkload!==undefined){
            if(expectedCalls!==undefined)throw new Error("Provide execution counts in the timing workload");
            timing=await research.tuneArithmeticPortfolio({...input,workload:timingWorkload});
          }else{
            if(typeof functionName!=="string")throw new Error("Arithmetic tuning requires a function name");
            timing=await research.tuneArithmetic({...input,functionName,expectedCalls});
          }
        }
        if(selectedProfile&&reuseResearch!==false&&research?.arithmeticFeedback){
          try{arithmeticFeedback=await research.arithmeticFeedback();}catch{researchUnavailable=true;}
        }
        const options={rewrites,arithmeticProfile:selectedProfile,arithmeticFeedback};
        const timingInfo=timing?{timing}:{};
        if(format==="js")return {...base,...researchInfo,...timingInfo,source:emitNativeModule(program,options)};
        if(format==="optimization"){
          const {changes,...summary}=describeNativeOptimization(program,{functionName,...options});
          const selected=page(changes,offset,limit);
          return {...base,...researchInfo,...timingInfo,optimization:{...summary,changes:selected.items,total:selected.total,offset:selected.offset,remaining:selected.remaining}};
        }
        throw new Error("Unknown native export format");
      });
    },
    run:request=>serialize(async()=>{
      ensure(request.expectedRevision);
      if(request.reuseResults!==undefined&&typeof request.reuseResults!=="boolean")throw new Error("Expected reuseResults boolean");
      if(request.reuseResults===false)clearRevisionDemand();
      if(request.sequence!==undefined){
        if(request.function!==undefined||request.arguments!==undefined||request.workers!==undefined||request.requests===undefined)
          throw new Error("Sequence demand requires an ordered group of bound requests");
        const {runNativeSequenceDemand}=await import("./native-sequence-demand.mjs");
        const result=request.reuseResults===true?retainedRun(request,request.requests):
          runNativeSequenceDemand(head,request.requests,request.sequence,{resources,maxMemoBytes:request.maxMemoBytes});
        return {revision,sequenceRevision:result.sequenceRevision,epochs:result.epochs.map(({values,...epoch})=>({...epoch,
          results:values.map(value=>({type:nativeValueType(value),value:encodeNativeValue(value)}))})),execution:result.execution};
      }
      if(request.requests!==undefined){
        if(request.requests.some(r=>r.sequenceParameter!==undefined||r.sequenceBindings!==undefined))throw new Error("Sequence binding requires a sequence demand");
        if(request.function!==undefined||request.arguments!==undefined||request.workers!==undefined)
          throw new Error("Choose an ordered native execution group or a single function");
        const {values,execution}=request.reuseResults===true?retainedRun(request,request.requests):
          runNativeBatch(head,request.requests,{resources,maxMemoBytes:request.maxMemoBytes});
        return {revision,results:values.map(value=>({type:nativeValueType(value),value:encodeNativeValue(value)})),execution};
      }
      if(request.maxMemoBytes!==undefined&&request.reuseResults!==true)
        throw new Error("maxMemoBytes belongs to a native execution group or retained demand");
      if(typeof request.function!=="string"||!request.arguments||typeof request.arguments!=="object"||Array.isArray(request.arguments))
        throw new Error("Expected native function and arguments");
      if(request.reuseResults===true){
        if(request.workers!==undefined)throw new Error("Choose retained invocations or affine-fold workers");
        const {values:[result],execution}=retainedRun(request,[{function:request.function,arguments:request.arguments}]);
        return {revision,type:nativeValueType(result),value:encodeNativeValue(result),execution};
      }
      if(request.workers!==undefined){
        const {runNativeAffineFold}=await import("./native-edit-session.mjs");
        const {result,...report}=await runNativeAffineFold(head,request.function,request.arguments,{workers:request.workers,resources,
          ...(executionWork?{work:executionWork}:{})});
        return {revision,type:nativeValueType(result),value:encodeNativeValue(result),...report};
      }
      const result=runNativeProgram(head,request.function,request.arguments);
      return {revision,type:nativeValueType(result),value:encodeNativeValue(result)};
    }),
    ...(hasMemory?{
      memory:request=>{
        const captured=copy(request??{});
        return serialize(()=>{
          const {id,kind,revision:baseRevision,functionName,goalsHash,taskId,state,offset=0,limit=defaultPage}=captured;
          if(id===undefined)return {schema:"gs-code/native-agent-memory-v1",revision,
            ...memory.list({kind,revision:baseRevision,functionName,goalsHash,taskId,state,offset,limit})};
          const record=memory.get(id);
          if(!record){
            const task=store.taskStates([id]).get(id);
            if(task.state==="forgotten")return {schema:"gs-code/native-agent-memory-record-v1",kind:"task",id,...task,total:0,offset,remaining:0};
            const lifecycle=store.handoffStates([id]).get(id);
            if(lifecycle.state==="forgotten")return {schema:"gs-code/native-agent-memory-record-v1",kind:"handoff",id,...lifecycle,total:0,offset,remaining:0};
            throw new Error("Native memory record not found");
          }
          const {goals,operations,...meta}=record;
          const selected=page(goals??operations,offset,limit);
          const {lifecycle,...receipts}=record.kind==="task"?store.taskReceipts(id,{offset,limit}):
            store.handoffReceipts(id,{offset,limit,includeState:true});
          return {schema:"gs-code/native-agent-memory-record-v1",...meta,
            ...(goals?{goals:selected.items}:{operations:selected.items}),
            total:selected.total,offset:selected.offset,remaining:selected.remaining,receipts,
            ...lifecycle};
        });
      },
      checkpoint:request=>{
        const captured=copy(request);
        return serialize(()=>{
          ensure(captured.expectedRevision);
          const {handoffId}=pendingEntry(captured.id);
          const record=memory.get(handoffId);
          if(!record){
            if(store.handoffStates([handoffId]).get(handoffId).state==="forgotten")
              return forgottenEvidence([handoffId],{handoffId,revision});
            throw new Error("Native handoff not found");
          }
          return {schema:"gs-code/native-agent-handoff-v1",revision:record.revision,handoffId,
            baseline:record.baseline,candidate:record.candidate,operationCount:record.operations.length,
            ...(record.taskId?{taskId:record.taskId}:{})};
        });
      },
      resume:request=>{
        const captured=copy(request);
        return serialize(async()=>{
          ensure(captured.expectedRevision);
          const disposition=store.handoffStates([captured.handoffId]).get(captured.handoffId);
          if(disposition.state==="forgotten")return forgottenEvidence([captured.handoffId],{handoffId:captured.handoffId,revision,...disposition});
          if(disposition.state==="retired")return {status:"retired-handoff",handoffId:captured.handoffId,revision,...disposition};
          let loaded;
          try{loaded=loadHandoff(captured.handoffId);}
          catch(error){if(error.code==="GS_NATIVE_FORGOTTEN_HANDOFF")return forgottenEvidence([captured.handoffId],{handoffId:captured.handoffId,revision});throw error;}
          const {record,base,program:original,task,goalBaseline:origin,goalRevision:originRevision}=loaded;
          let candidate=original;
          if(record.revision!==revision){
            const combined=mergeNativePrograms(base,head,original);
            if(combined.status==="conflict")return {status:"conflict",revision,baseRevision:record.revision,conflicts:combined.conflicts};
            candidate=combined.program;
          }
          const checked=await verifier.checkProgram(candidate);
          const compatibility=await compareNativeContracts(verifier,head,candidate);
          const behavior=await verifier.compareBehavior(head,candidate,{intendedChanges:record.intendedChanges});
          const goalsReport=task?await verifier.verifyGoals(origin,candidate,task.goals):undefined;
          return {...registerPreview(candidate,checked,compatibility,behavior,goalsReport,task?.goals,
            {...captured,intendedChanges:record.intendedChanges,taskId:task?.taskId},
            {program:origin,revision:originRevision,handoffId:record.id}),
            handoffId:record.id,baseRevision:record.revision,resumed:true};
        });
      },
      storage:request=>{const {compact=false}=copy(request??{});return serialize(()=>{
        if(typeof compact!=="boolean")throw new Error("Expected boolean storage compaction flag");
        return compact?store.compact():store.storage();
      });},
      activeGoals:request=>{const {offset=0,limit=defaultPage}=copy(request??{});return serialize(()=>{
        const snapshot=store.activeGoals(),selected=page(snapshot.items,offset,limit);
        return {schema:"gs-code/native-active-goals-v1",revision:snapshot.revision,...selected};
      });},
      updateGoals:request=>{const captured=copy(request);return serialize(()=>updateLifecycle(captured));},
      updateHandoffs:request=>{const captured=copy(request);return serialize(()=>updateLifecycle(captured));},
      converge:request=>{const captured=copy(request??{});return serialize(()=>convergeNativeHandoffs({memory,store,compose:composeHandoffs,work:repairWork},captured));},
      submit:request=>submitNativeChange(session,request),
      compose:request=>{const captured=copy(request);return serialize(()=>composeHandoffs(captured));},
      integrate:request=>{
        const {handoffId,previewOnly=false,goalChanges,handoffChanges}=copy(request);
        return serialize(async()=>{
          let loaded;
          try{loaded=loadHandoff(handoffId);}
          catch(error){if(error.code==="GS_NATIVE_FORGOTTEN_HANDOFF")return forgottenEvidence([handoffId],{handoffId,currentRevision:store.stats().headRevision});throw error;}
          const {record,base,program,task,goalBaseline,goalRevision}=loaded;
          return mergeCandidate({base,baseRevision:record.revision,selected:{program,handoffId,
            intendedChanges:record.intendedChanges,taskId:task?.taskId,goals:task?.goals,goalBaseline,goalRevision},
            previewOnly,verifyIntent:true,goalChanges,handoffChanges});
        });
      }
    }:{}),
    ...(store?{
      merge:request=>serialize(async()=>{
        const {expectedRevision,id,previewOnly=false,goalChanges,handoffChanges}=request;ensure(expectedRevision);
        let selected;
        try{selected=previewBody(id);}
        catch(error){if(error.code==="GS_NATIVE_FORGOTTEN_HANDOFF")return forgottenEvidence([error.handoffId],{handoffId:error.handoffId,currentRevision:store.stats().headRevision});throw error;}
        return mergeCandidate({base:head,baseRevision:revision,selected,previewOnly,goalChanges,handoffChanges});
      }),
      refresh:()=>serialize(async()=>{
        const stored=store.head();
        if(stored.revision===revision)return status();
        const checked=await verifier.checkProgram(stored.program);
        if(capture)observeProofs("refresh",stored.program.semanticHash,stored.program,undefined,changes(report,checked));
        head=stored.program;report=checked;revision=stored.revision;clearPending();clearTasks();
        return status();
      }),
      history:request=>serialize(()=>{
        ensure(request.expectedRevision);
        const historical=store.checkout(request.revision);
        return {revision:historical.revision,parent:historical.parent,program:historical.program};
      })
    }:{}),
    close(){
      if(!closing){closed=true;closing=queue.then(async()=>{clearPending();clearTasks();try{previewResource?.close();taskResource?.close();clearRevisionDemand();localContext.clear();await verifier?.close();}finally{store?.close();}});}
      return closing;
    }
  };
  return session;
}

// --- merged from src/native-merge.mjs (R8) ---
// Three-way merge of typed native expressions, independent of textual layout.
// Existing function signatures and clause positions are stable; concurrent
// append-only declaration additions merge by name and exact identity.
// Concurrent replacement of the same semantic region is reported, not guessed.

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

// --- merged from src/native-active-goal-index.mjs (R9) ---
// Derived index of durable lifecycle evidence. Bindings describe the
// execution identity against which each task was last established, not
// merely the identity of the current journal head.

export function nativeActiveGoalFingerprint(item,executions){
  const hashes=item.functions.map(name=>executions.get(name));
  if(!hashes.every(isNativeObjectHash))throw new Error("Missing active goal function execution identity");
  return hashObject(["gs-code/native-active-goal-execution-v1",item.taskId,hashes]);
}
export function createNativeActiveGoalIndex(){
  const byFunction=new Map(),byTask=new Map();
  function remove(item){
    if(!byTask.has(item.taskId))throw new Error("Missing active goal index entry");
    const hashes=byTask.get(item.taskId);
    for(let i=0;i<item.functions.length;i++){
      const name=item.functions[i],groups=byFunction.get(name),hash=hashes?.[i]??null,ids=groups?.get(hash);
      if(!ids?.delete(item.taskId))throw new Error("Missing active goal dependency");
      if(!ids.size)groups.delete(hash);
      if(!groups.size)byFunction.delete(name);
    }
    byTask.delete(item.taskId);
  }
  function add(item,executions){
    if(byTask.has(item.taskId))throw new Error("Duplicate active goal index entry");
    const hashes=executions?item.functions.map(name=>executions.get(name)):null;
    if(hashes&&!hashes.every(isNativeObjectHash))throw new Error("Missing active goal execution binding");
    byTask.set(item.taskId,hashes);
    for(let i=0;i<item.functions.length;i++){
      const name=item.functions[i],hash=hashes?.[i]??null;
      if(!byFunction.has(name))byFunction.set(name,new Map());
      const groups=byFunction.get(name);
      if(!groups.has(hash))groups.set(hash,new Set());
      groups.get(hash).add(item.taskId);
    }
  }
  function select(executions,excluded=new Set()){
    const ids=new Set();let groupsVisited=0,matchingGroups=0,edgesVisited=0;
    // Every matching group is skipped as a unit, regardless of the number
    // of tasks observing it. Unknown legacy bindings remain candidates.
    for(const [name,groups] of byFunction){
      const current=executions.get(name);
      for(const [expected,members] of groups){
        groupsVisited++;
        if(expected!==null&&expected===current){matchingGroups++;continue;}
        for(const id of members){edgesVisited++;if(!excluded.has(id))ids.add(id);}
      }
    }
    return {ids:[...ids].sort(),functionsVisited:byFunction.size,groupsVisited,matchingGroups,edgesVisited};
  }
  function forNames(names){
    const ids=new Set();
    for(const name of names)for(const members of byFunction.get(name)?.values()??[])
      for(const id of members)ids.add(id);
    return [...ids].sort();
  }
  return Object.freeze({add,remove,select,forNames,bound:id=>Array.isArray(byTask.get(id)),
    clear(){byFunction.clear();byTask.clear();}});
}

// --- Merged from src/native-edit-session.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Verify the old contract against the new implementation, using the existing
// compiler and proof engine. A valid new contract is not evidence that the
// previous guarantees were preserved. This is diagnostic, not an edit policy.

const _r11g1_same=(a,b)=>a===b||hashObject(a)===hashObject(b);
const _r11g1_signature=f=>[f.resultType,f.parameters.map(p=>p.type)];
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
    if(!next||!_r11g1_same(_r11g1_signature(old),_r11g1_signature(next))){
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

// --- Merged from src/native-edit-session.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Hosted parallel execution of the exact ordered affine fold algebra.
// Each worker receives only its own contiguous input chunk. The generated
// step is the same portable compiler output used for ordinary execution.

const fail=message=>{throw new Error("GS affine fold: "+message);};
const foldWork=createNativeWorkCoordinator();
// Account cloned numerical/text payload, array references and copied
// worker configuration, not the V8 isolate's complete physical heap.
function copiedValueBytes(value){
  if(typeof value==="bigint")return 24+Math.ceil((value<0n?-value:value).toString(16).length/2);
  if(typeof value==="string")return 24+value.length*2;
  if(Array.isArray(value))return 24+value.reduce((n,v)=>n+8+copiedValueBytes(v),0);
  return 8;
}
function foldWorkspace(values,captures,source,vectorPlan,config){
  const inputBytes=copiedValueBytes(values);
  const perWorker=4096+source.length*4+copiedValueBytes(captures)+
    (vectorPlan?JSON.stringify(vectorPlan,(_,v)=>typeof v==="bigint"?v.toString():v).length*2:
      copiedValueBytes(config?.factor)+copiedValueBytes(config?.offset));
  return workers=>Math.min(Number.MAX_SAFE_INTEGER,inputBytes*2+perWorker*workers);
}
const asProgram=input=>typeof input==="string"?compileNative(input):validateNativeProgram(input);
export function describeNativeAffineFold(input,name){
  const program=asProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn)fail("unknown function "+name);
  const step=fn.body.op==="fold"?program.functions.find(f=>f.name===fn.body.callee):undefined,plan=synthesizeAffineFold(step)??synthesizeVectorFold(step);
  if(!plan)return {status:"not-applicable",semanticHash:program.semanticHash,function:name};
  return {status:"verified",semanticHash:program.semanticHash,function:name,step:step.name,
    evidence:plan.evidence,...(plan.rows?{width:plan.width,rows:plan.rows}:{multiplier:plan.multiplier,offset:plan.offset}),
    reduction:"ordered contiguous block summaries; no accumulator dependency between blocks"};
}
const moduleCache=new WeakMap();
function compiledStep(program,step){
  if(!moduleCache.has(step)){
    // The proved ring step has no callable dependencies. Compile only
    // that canonical declaration, not the user's whole program per worker.
    const unit=validateNativeProgram({schema:program.schema,functions:[step]});
    const source=compileNativeModule(unit,{collections:false}).source;
    moduleCache.set(step,{source,module:import("data:text/javascript,"+encodeURIComponent(source))});
  }
  return moduleCache.get(step);
}
function workerEntry(source,step,vector){
  // The portable generated module is already compiler-validated.
  // Add the same summary algebra; avoid loading the compiler per worker.
  const runtime=vector?[...Object.values(exactMatrixRuntime),summarizeVectorFold]:[composeAffineTransfers,summarizeAffineFold];
  const code=source+"\nimport {parentPort,workerData} from 'node:worker_threads';\n"+
    runtime.map(fn=>fn.toString()).join("\n")+"\n"+
    "const {values,captures,config,flags,indexBase,plan}=workerData,metrics={};\n"+
    "const summary="+(vector?"summarizeVectorFold":"summarizeAffineFold")+"(nativeFunctions["+JSON.stringify(step)+"],values,captures,"+
    (vector?"plan,indexBase,0,metrics":"config,flags,indexBase,metrics")+");\n"+
    "parentPort.postMessage({summary,metrics});";
  return new URL("data:text/javascript,"+encodeURIComponent(code));
}
function launch(entry,data){
  const worker=new Worker(entry,{
    workerData:data,execArgv:process.execArgv.filter(s=>!s.startsWith("--input-type"))
  });
  const promise=new Promise((resolve,reject)=>{
    let completed=false;
    worker.once("message",message=>{completed=true;resolve(message);});
    worker.once("error",reject);
    worker.once("exit",code=>{if(!completed)reject(new Error("GS fold worker exited before producing a summary: "+code));});
  });
  return {worker,promise};
}
export async function runNativeAffineFold(input,name,args,{workers="auto",resources=nativeResources,work=foldWork}={}){
  if(workers!=="auto"&&(!Number.isSafeInteger(workers)||workers<1))fail("invalid worker count");
  const program=asProgram(input),functions=new Map(program.functions.map(f=>[f.name,f])),fn=functions.get(name);
  if(!fn)fail("unknown function "+name);
  const step=fn.body.op==="fold"?functions.get(fn.body.callee):undefined,plan=synthesizeAffineFold(step)??synthesizeVectorFold(step);
  if(!plan)return {result:runNativeProgram(program,name,args),execution:{strategy:"reference",workers:1},status:"not-applicable"};
  const env=nativeArguments(fn,args),memo=new Map();
  // Match the canonical eager call boundary. No worker begins before all
  // outer contracts and fold operands (including ignored ones) succeed.
  if(!fn.requires.every(e=>evaluateNative(e,env,functions,memo)))throw new Error("GS precondition failed for "+name);
  let [values,seed,...captures]=fn.body.args.map(e=>evaluateNative(e,env,functions,memo));
  const n=values.length;
  if(!n)return {status:"verified",result:seed,evidence:plan.evidence,execution:{strategy:"local",workers:1,inputLength:0}};
  const compiled=compiledStep(program,step),stepFn=(await compiled.module).nativeFunctions[step.name],
    vector=Boolean(plan.rows),flags=Number(plan.fixedMultiplier)+2*Number(plan.zeroOffset),config=vector?undefined:affineFoldFactor(stepFn,captures,flags);
  // Worker startup and cloning arbitrary BigInts are not free. Until a
  // workload-specific calibration exists, auto uses the optimized local
  // algorithm. An explicit worker count opts into the parallel plan.
  let limit=Math.min(workers==="auto"?1:workers,availableParallelism(),Math.max(n,1));
  const local=(extra={})=>{
    const metrics={},result=vector?executeVectorFold(stepFn,values,seed,captures,plan,metrics):executeAffineFold(stepFn,values,seed,captures,flags);
    return {status:"verified",result,evidence:plan.evidence,execution:{strategy:"local",workers:1,inputLength:n,...metrics,...extra}};
  };
  if(limit<=1||(vector?(plan.constantTransfer||plan.zeroMultiplier):(config.factor===0n||plan.zeroOffset&&plan.fixedMultiplier))){
    return (await work.computeGroup(1,(_,permit)=>local({permit}),{kind:"affine-fold"})).value;
  }
  // Check memory before acquiring a large worker set. No speculative
  // cache eviction just to discover whether the worker plan fits.
  const workspace=foldWorkspace(values,captures,compiled.source,vector?plan:undefined,config);
  const requested=limit;
  // No calibrated wall-time saving is available for this worker plan.
  // Prefer the local exact algorithm over displacing measured useful
  // resident data. Unmeasured disposable state may still be reclaimed.
  const parallelFits=count=>{
    const quote=quoteNativeWorkspace(resources,workspace(count));
    return quote.feasible&&quote.evictedUtilityNs===0;
  };
  while(limit>1&&!parallelFits(limit))limit=Math.floor(limit/2);
  if(limit<=1)return (await work.computeGroup(1,(_,permit)=>local({permit,parallelDeferred:"workspace-economy"}),
    {kind:"affine-fold"})).value;
  return (await work.computeGroup(limit,async(granted,permit)=>{
  limit=granted;
  if(limit<=1)return local({permit,parallelDeferred:"compute-capacity"});
  const lease=reserveNativeWorkspace(resources,"parallel-fold-workspace",workspace(limit),{maxEvictedUtilityNs:0});
  if(lease.status!=="reserved")return local({permit,parallelDeferred:lease.reason});
  try{
  let prefix=0;
  if(vector){
    const text=typeof values==="string";
    while(prefix<n&&seed.length!==plan.width){
      seed=stepFn(seed,text?BigInt(values.charCodeAt(prefix)):values[prefix],BigInt(prefix),...captures);
      prefix++;
    }
    limit=Math.min(limit,n-prefix);
    if(limit<=1){
      for(let i=prefix;i<n;i++)seed=stepFn(seed,text?BigInt(values.charCodeAt(i)):values[i],BigInt(i),...captures);
      return {status:"verified",result:seed,evidence:plan.evidence,execution:{strategy:"local",workers:1,inputLength:n,initialSteps:prefix,permit}};
    }
  }
  const jobs=[],chunks=[],entry=workerEntry(compiled.source,step.name,vector);
  try{
    for(let w=0;w<limit;w++){
      const start=prefix+Math.floor((n-prefix)*w/limit),end=prefix+Math.floor((n-prefix)*(w+1)/limit);
      chunks.push({start,end});
      jobs.push(launch(entry,{values:values.slice(start,end),captures,config,flags,indexBase:start,...(vector?{plan}:{})}));
    }
    const received=await Promise.all(jobs.map(j=>j.promise));
    let summaries=received.map(r=>r.summary),mergeDepth=0;
    while(summaries.length>1){
      const next=[];
      for(let i=0;i<summaries.length;i+=2)next.push(i+1<summaries.length?(vector?multiplyExactMatrices(summaries[i+1],summaries[i]):composeAffineTransfers(summaries[i],summaries[i+1])):summaries[i]);
      summaries=next;mergeDepth++;
    }
    return {status:"verified",result:vector?applyVectorFold(summaries[0],seed):applyAffineTransfer(summaries[0],seed),evidence:plan.evidence,
      execution:{strategy:"ordered-affine-workers",workers:limit,inputLength:n,chunks,mergeDepth,
        requestedWorkers:requested,permit,workspace:lease.quote,
        ...(vector?{stateWidth:plan.width,initialSteps:prefix}:{}),
        copiedInputElements:n-prefix,blockSummaries:received.reduce((v,r)=>v+(r.metrics.blocks??0),0),
        maxWorkerLiveSummaries:Math.max(...received.map(r=>r.metrics.maxLiveSummaries??0)),
        scope:"Actual worker threads; exact arithmetic, contiguous source order, no associative assumption about the original fold step."}};
  }finally{await Promise.allSettled(jobs.map(j=>j.worker.terminate()));}
  }finally{lease.release();}
  },{kind:"affine-fold"})).value;
}

// --- Merged from src/native-edit-session.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Versioned opt-in planner. Programs and storage still use the existing
// native schemas. A cohort is a single expected-revision publication, not
// a module-recursion prohibition: all peer signatures are visible together.

const lex=(a,b)=>a<b?-1:a>b?1:0;
function _r12g2_fail(code,message,details){const e=new Error('GS module cohort: '+message);e.code=code;e.details=details;throw e;}
const oldLayoutSchema='gs-code/native-module-layout-v1';
export const nativeModuleCohortSchema='gs-code/native-module-cohort-v1';
function sorted(input,existing){
  if(!Array.isArray(input)||!input.length)_r12g2_fail('GS_COHORT_INPUT','expected nonempty module declarations');
  const names=new Set(existing);
  for(const m of input){
    if(!m||!admissionPath(m.path)||typeof m.source!=='string'||!Array.isArray(m.dependsOn)||
      Object.keys(m).some(k=>!['path','source','dependsOn'].includes(k)))
      _r12g2_fail('GS_COHORT_INPUT','expected {path,source,dependsOn}');
    if(names.has(m.path))_r12g2_fail('GS_COHORT_DUPLICATE','module path already owned: '+m.path);
    names.add(m.path);
  }
  for(const m of input){
    const deps=new Set();
    for(const path of m.dependsOn){
      if(typeof path!=='string'||!names.has(path))_r12g2_fail('GS_COHORT_UNKNOWN_MODULE','unknown dependency '+path+' in '+m.path,{module:m.path,dependency:path});
      if(path===m.path||deps.has(path))_r12g2_fail('GS_COHORT_INPUT','self or duplicate dependency '+path+' in '+m.path);
      deps.add(path);
    }
  }
  return input.map(m=>({...m,dependsOn:[...m.dependsOn].sort(lex)})).sort((a,b)=>lex(a.path,b.path));
}
// A clean first cohort and a hot subsequent cohort go through the same
// normalization. The immutable prior function vector is always a prefix.
export function prepareNativeModuleCohort(input,{baseline,moduleLayout:prior,anchorProgram,schema=nativeGraphSchema}={}){
  if(!!prior!==!!baseline)_r12g2_fail('GS_COHORT_INPUT','baseline and pinned module layout must be supplied together');
  if(baseline)baseline=validateNativeProgram(baseline);
  const carried=prior?carriedModuleOwners(prior,baseline):[],paths=new Map(carried.map(m=>[m.path,m.declarations]));
  const rows=sorted(input,paths.keys()),parse=compileNativeCohortTrace(rows.map(m=>m.source).join('\n'),{baseline,schema});
  const policy=cohortPolicyAt(prior,anchorProgram??baseline,baseline);
  const priorLength=baseline?.functions.length??0, newFns=parse.program.functions.slice(priorLength),byName=new Map(parse.program.functions.map(f=>[f.name,f]));
  const owners=new Map(carried.flatMap(m=>m.declarations.map(n=>[n,m.path]))),explicit=new Set(),uses=new Map();
  const indexed=partitionNativeModules(rows,parse.declarations);
  for(const m of indexed){
    const names=m.index.declarations.map(d=>d.name);
    if(!names.length)_r12g2_fail('GS_COHORT_EMPTY','module contains no source declarations: '+m.path);
    paths.set(m.path,names);
    for(const n of names){owners.set(n,m.path);explicit.add(n);}
    uses.set(m.path,new Set());
  }
  // Only parser-emitted live helpers are eligible for sharing. A function
  // merely named gs_step_* is not sufficient. Expand a lexical helper when
  // accounting for source-level imports; otherwise implementation sharing
  // would make an identical anonymous expression require a spurious import.
  const generated=new Set(newFns.filter(f=>!explicit.has(f.name)).map(f=>f.name)),helpers=new Map();
  const orderedPaths=[...paths.keys()],ord=new Map(orderedPaths.map((p,i)=>[p,i]));
  // Resolve all newly lowered owners before checking imports. A source can
  // explicitly refer to the true generated name from a different module;
  // that direct reference must not accidentally become its owner or depend
  // on whether its declaration precedes the lexical expander.
  for(const m of indexed)for(const d of m.index.declarations){
    const trace=parse.steps.get(d.name);if(!trace)continue;
    const todo=[d.name],seen=new Set();
    while(todo.length){
      const name=todo.pop();if(seen.has(name))continue;seen.add(name);
      for(const dep of nativeDependencies(byName.get(name)))if(trace.has(dep)){
        if(!owners.has(dep)&&!generated.has(dep))_r12g2_fail('GS_COHORT_PROVENANCE','unknown lowered function '+dep);
        if(!helpers.has(dep))helpers.set(dep,{name:dep,owner:owners.get(dep),introduced:generated.has(dep),usedBy:new Set()});
        helpers.get(dep).usedBy.add(m.path);todo.push(dep);
      }
    }
  }
  for(const h of helpers.values()){
    const owner=executeCohortPolicy(policy,'gsc_owner',{pinned:ord.get(h.owner)??-1,users:[...h.usedBy].map(p=>ord.get(p))});
    if(owner<0||!orderedPaths[owner])_r12g2_fail('GS_COHORT_PROVENANCE','native policy found no owner for '+h.name);
    h.owner=orderedPaths[owner];owners.set(h.name,h.owner);
  }
  const edges=new Map(rows.map(m=>[m.path,[]]));
  for(const m of indexed)for(const d of m.index.declarations){
    const trace=parse.steps.get(d.name)??new Set(),seen=new Set(),todo=[d.name];
    while(todo.length){
      const name=todo.pop();if(seen.has(name))continue;seen.add(name);
      for(const dep of nativeDependencies(byName.get(name))){
        if(trace.has(dep)){
          todo.push(dep);continue;
        }
        const owner=owners.get(dep);
        if(owner===undefined&&generated.has(dep))
          _r12g2_fail('GS_COHORT_PROVENANCE','no parser provenance for '+dep+' reached by '+d.name);
        if(owner!==m.path&&owner!==undefined){
          uses.get(m.path).add(owner);
          edges.get(m.path).push({module:m.path,dependency:owner,caller:d.name,callee:dep});
        }
      }
    }
  }
  for(const m of rows){
    const list=edges.get(m.path);if(!list.length)continue;
    const flags=orderedPaths.map(()=>0);
    for(const p of m.dependsOn)flags[ord.get(p)]=1;
    const bad=executeCohortPolicy(policy,'gsc_first_missing',{used:list.map(e=>ord.get(e.dependency)),allow:flags});
    if(bad>=0){const e=list[bad];_r12g2_fail('GS_COHORT_IMPORT_MISSING',e.module+' must declare dependency '+e.dependency+' ('+e.caller+' calls '+e.callee+')',e);}
  }
  for(const fn of newFns)if(generated.has(fn.name)){
    const owner=owners.get(fn.name);if(owner===undefined)_r12g2_fail('GS_COHORT_PROVENANCE','unowned generated function '+fn.name);
    paths.get(owner).push(fn.name);
  }
  const previousFunctions=baseline?.functions??[], ordered=previousFunctions.slice();
  for(const {path} of rows)for(const n of paths.get(path))ordered.push(byName.get(n));
  const program=validateNativeProgram({schema:parse.program.schema,functions:ordered},baseline?{prior:baseline}:{});
  const moduleLayout={schema:prior?.schema??oldLayoutSchema,semanticHash:program.semanticHash,
    modules:[...paths].map(([path,declarations])=>({path,declarations}))};
  if(prior){
    const before=new Map(carried.flatMap(m=>m.declarations.map(n=>[n,ord.get(m.path)])));
    const after=new Map(moduleLayout.modules.flatMap(m=>m.declarations.map(n=>[n,ord.get(m.path)])));
    const changed=executeCohortPolicy(policy,'gsc_prefix_change',{before:previousFunctions.map(f=>before.get(f.name)),
      after:program.functions.map(f=>after.get(f.name))});
    if(changed>=0)_r12g2_fail('GS_COHORT_OWNER_CHANGE','historical declaration owner changed at '+changed,{index:changed});
  }
  if(prior)validateNativeModuleAdmission(prior,baseline,program,moduleLayout);else validateNativeModuleLayout(moduleLayout,program);
  const plan={schema:nativeModuleCohortSchema,policy:{semanticHash:policy.program.semanticHash,source:policy.source},pathOrder:rows.map(m=>m.path),imports:rows.map(m=>({
    path:m.path,declared:m.dependsOn,observed:[...uses.get(m.path)].sort(lex)})),helpers:[...helpers.values()].map(h=>
    ({...h,usedBy:[...h.usedBy].sort(lex)})),priorHash:baseline?.semanticHash??null,semanticHash:program.semanticHash};
  return {program,moduleLayout,plan};
}
export function publishNativeModuleCohort(store,expectedRevision,input,{expectedRoot}={}){
  const current=store.head();
  if(!current||expectedRevision!==current.revision)_r12g2_fail('GS_NATIVE_STALE_REVISION','expected '+expectedRevision+' but head is '+(current?.revision??'empty'));
  if(expectedRoot!==undefined&&current.root!==expectedRoot)_r12g2_fail('GS_COHORT_BASE_MISMATCH','expected root differs from pinned checkout',{expectedRoot,actual:current.root,revision:expectedRevision});
  const anchor=store.moduleLayoutRevision(expectedRevision);
  const candidate=prepareNativeModuleCohort(input,{baseline:current.program,moduleLayout:store.moduleLayout(expectedRevision),
    anchorProgram:anchor===expectedRevision?current.program:anchor===undefined?undefined:store.checkout(anchor).program});
  const accepted=store.commit(expectedRevision,candidate.program,undefined,{moduleLayout:candidate.moduleLayout});
  return {accepted,plan:{...candidate.plan,priorRevision:expectedRevision,priorRoot:current.root,priorLayoutRevision:anchor}};
}
// An audit compares complete named declarations, not sample evaluations.
// With order-only differences never pretend that an old graph has a new ID.
export function compareNativeCohortGraphs(a,b){
  a=validateNativeProgram(a);b=validateNativeProgram(b);
  if(a.schema===b.schema&&a.semanticHash===b.semanticHash)return {relation:'same-identity',semanticHash:a.semanticHash};
  const left=new Map(a.functions.map(f=>[f.name,f.semanticHash])),right=new Map(b.functions.map(f=>[f.name,f.semanticHash]));
  const different=[...new Set([...left.keys(),...right.keys()])].filter(n=>left.get(n)!==right.get(n)).sort(lex);
  return {relation:!different.length&&a.schema===b.schema?'same-declarations-different-order':'different-declarations-or-schema',
    leftHash:a.semanticHash,rightHash:b.semanticHash,different};
}
// Reproducible clean rebuild of a PINNED owned graph without its source or
// original authoring recipe. Keep declared function order to keep identity,
// including shared lowered steps, and do not invent owners for legacy edits.
export function reconstructNativeCohortSnapshot(layout,input){
  const program=validateNativeProgram(input),owned=carriedModuleOwners(layout,program),byName=new Map(program.functions.map(f=>[f.name,f]));
  const modules=owned.map(m=>({path:m.path,source:m.declarations.map(n=>renderNativeDeclaration(byName.get(n),{
    bindings:program.schema===nativeGraphSchema,inferReturn:false})).join('\n\n')+'\n'}));
  const fresh=compileNativeModules(modules,{schema:program.schema});
  if(fresh.program.semanticHash!==program.semanticHash)_r12g2_fail('GS_COHORT_RECONSTRUCTION','reconstructed program differs from pinned history');
  return {modules,...fresh};
}

// --- merged from src/native-cohort-kernel.mjs (R8) ---
// This adapter interns external coordinates and invokes GS. Decisions about
// helper ownership, missing imports and immutable owner prefixes are made by
// the same verified-identity GS program during bootstrap and resident runs.
export const cohortPolicyPath='selfhost/module-cohort-policy.gs';
export const cohortPolicyHash='70550af04fd3c942de691a1bcb2ef3505e3d33640e78090c71f018a0f76dfa0a';
let seed;
const certified=program=>{
  if(program.semanticHash!==cohortPolicyHash)throw new Error('GS module cohort: pinned GS policy identity differs');
  return program;
};
export function bootstrapNativeModuleCohortPolicy(){
  return seed??=certified(compileNative(readFileSync(new URL('./selfhost/module-cohort-policy.gs',import.meta.url),'utf8'),{schema:nativeGraphSchema}));
}
export function cohortPolicyAt(layout,anchor,current){
  if(!layout?.modules.some(m=>m.path===cohortPolicyPath))return {program:bootstrapNativeModuleCohortPolicy(),source:'bootstrap-projection'};
  return {program:certified(selectNativeModuleProgram(layout,anchor,current,[cohortPolicyPath],{schema:nativeGraphSchema})),source:'pinned-native-store'};
}
export function executeCohortPolicy(policy,fn,args){
  return Number(runNativeProgram(policy.program,fn,args));
}

// --- Merged from src/native-collaboration.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Automation over the existing semantic journal, not another queue or VCS.
// Discovery and publication authority are explicit. Ordinary previews remain drafts.
const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const searchFields=["synthesize","maxCandidates","maxSites","maxTopologySteps","maxIterations","offset","limit"];
const convergenceFields=["handoffIds","maxProposals","maxAttempts","previewOnly","brief",...searchFields];
const authoringFields=["expectedRevision","source","operations","sourceView","goals","taskId","intendedChanges",
  "maxCandidates","maxSites","maxTopologySteps","maxIterations","reusePending","reuseResearch","maxReuseCandidates","brief","offset","limit"];
function record(value,fields,label){
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).some(key=>!fields.includes(key)))
    throw new Error("Invalid native "+label+" request");
}
function integer(value,label,min=0,max=Number.MAX_SAFE_INTEGER){
  if(!Number.isSafeInteger(value)||value<min||value>max)throw new Error("Invalid native "+label);
}
function searchOptions(options){
  for(const key of ["synthesize","previewOnly","brief"])
    if(options[key]!==undefined&&typeof options[key]!=="boolean")throw new Error("Invalid native "+key);
  for(const key of ["maxCandidates","maxSites","maxTopologySteps","maxIterations"])
    if(options[key]!==undefined)integer(options[key],key,1,key==="maxIterations"?64:Number.MAX_SAFE_INTEGER);
  for(const key of ["offset","limit"])if(options[key]!==undefined)integer(options[key],key);
}

const select=(value,keys)=>Object.fromEntries(keys.filter(key=>value[key]!==undefined).map(key=>[key,value[key]]));
// Only established success is compacted. Counterexamples, changed contracts,
// uncertainty and search failures retain their complete diagnostic payload.
export function briefNativeConvergence(result){
  if(!["composed","composition-preview"].includes(result.status)||result.proofStatus!=="proven"||
    result.contractCompatibility||result.taskGoals?.some(task=>task.status!=="proven")||
    result.activeGoals&&result.activeGoals.status!=="proven"||
    !result.behaviorImpact||result.behaviorImpact.unresolved!==0||result.behaviorImpact.unexpectedChanges!==0)return result;
  return {...result,brief:true,
    ...(result.taskGoals?{taskGoals:result.taskGoals.map(task=>select(task,["handoffId","taskId","baselineRevision","baseline","candidate","goalsHash","status","total"]))}:{}),
    behaviorImpact:select(result.behaviorImpact,["status","changed","preserved","identical","unresolved","unexpectedChanges","added","scope"])};
}

// Called inside the edit session's serialization boundary. The existing work
// coordinator coalesces competing callers; the journal CAS remains the authority
// even if coordination is disabled, unavailable, or its wait budget is exceeded.
export async function convergeNativeHandoffs({memory,store,compose,work},request={}){
  const options=structuredClone(request);
  record(options,convergenceFields,"convergence");searchOptions(options);
  const {handoffIds,maxProposals=256,maxAttempts=3,previewOnly=false,brief=false,...search}=options;
  integer(maxProposals,"proposal budget",1);integer(maxAttempts,"convergence attempts",1,16);
  if(handoffIds!==undefined&&(!Array.isArray(handoffIds)||!handoffIds.length||handoffIds.some(id=>!hash(id))))
    throw new Error("Invalid native convergence handoff identities");
  const selected=handoffIds===undefined?undefined:[...new Set(handoffIds)].sort();
  // The retry set is fixed. A newly authored draft is never silently added to
  // a previously authorized snapshot merely because publication raced.
  const run=async()=>{
    const snapshot=memory.list({kind:"handoff",state:"pending",limit:selected?0:maxProposals});
    const ids=selected??snapshot.records.map(item=>item.id);
    const count=selected?.length??snapshot.total;
    const selection={mode:selected?"selected":"all-pending",headRevision:snapshot.headRevision,
      memoryRevision:snapshot.memoryRevision,selected:count,pending:snapshot.total};
    const base={schema:"gs-code/native-convergence-v1",selection};
    // Do not accept an arbitrary prefix: it could choose one side of a genuine
    // conflict just because the other side lay beyond the paging boundary.
    if(count>maxProposals)return {...base,status:"selection-limit",maxProposals,remaining:snapshot.total,attempts:0};
    if(!ids.length)return {...base,status:"idle",revision:snapshot.headRevision,remaining:snapshot.total,attempts:0};
    let result,attempts=0;
    do{result=await compose({...search,handoffIds:ids,previewOnly});attempts++;}
    while(result.status==="retry"&&attempts<maxAttempts);
    const remaining=memory.list({kind:"handoff",state:"pending",limit:0});
    const response={...base,...result,attempts,remaining:remaining.total,headRevision:remaining.headRevision};
    return brief?briefNativeConvergence(response):response;
  };
  return work?work.exclusive("publication","native-convergence-v1",run):run();
}

// One explicit authoring action prepares a durable proposal and asks the same
// checked composition path to publish it. It never approves unrelated drafts,
// retires another agent's goal, or reanchors a relative goal to a newer head.
export async function submitNativeChange(session,request){
  const captured=structuredClone(request);
  record(captured,[...authoringFields,"publication"],"submission");
  integer(captured.expectedRevision,"submission revision");searchOptions(captured);
  const {publication={},...authoring}=captured;
  record(publication,["maxAttempts",...searchFields],"submission publication");searchOptions(publication);
  if(publication.maxAttempts!==undefined)integer(publication.maxAttempts,"convergence attempts",1,16);
  const source=authoring.source!==undefined,operations=authoring.operations!==undefined;
  if(source&&operations)throw new Error("Choose source or semantic operations for native submission");
  if(!source&&!operations&&authoring.sourceView!==undefined)throw new Error("A source view requires a source submission");
  const prepared=await (source||operations?session.preview(authoring):session.repair(authoring));
  const base={schema:"gs-code/native-submission-v1"};
  // Repair returns its candidate under preview; source edits return it directly.
  const candidate=prepared.preview??prepared;
  if(!candidate.handoffId)return {...prepared,...base,published:false};
  // Keep compact diagnostics without repeating the candidate, task or program.
  const preparation=Object.fromEntries(["status","revision","taskId","candidatesTried","sourceParses","reusedPending"]
    .filter(key=>prepared[key]!==undefined).map(key=>[key,prepared[key]]));
  if(prepared.pendingReuse)preparation.reuse=select(prepared.pendingReuse,["available","acceptedAvailable","considered","selected","selectedState"]);
  try{
    const result=await session.converge({...publication,brief:captured.brief,handoffIds:[candidate.handoffId]});
    const published=result.status==="composed"||result.status==="already-integrated";
    const taskId=candidate.taskId??prepared.taskId??result.taskGoals?.find(item=>item.handoffId===candidate.handoffId)?.taskId;
    return {...result,...base,handoffId:candidate.handoffId,...(taskId?{taskId}:{}),published,preparation};
  }catch(error){
    // A transport/verification failure must not obscure the recovery identity.
    if(error&&typeof error==="object")error.handoffId??=candidate.handoffId;
    throw error;
  }
}

// --- Merged from src/native-repair.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Source-level single-site repair space, derived from typed semantics.
// Discovery is deliberately separate from proof: ranking is a heuristic,
// while acceptance of a proposed repair uses the existing verifier.

const arithmetic=["add","sub","mul"];
const comparison=["eq","ne","lt","lte","gt","gte"];
const logical=["and","or"];
const positional=(node,fn)=>{
  const out=[];
  if(node.op==="var"){
    for(const p of fn.parameters)if(p.type===node.type&&p.name!==node.name)
      out.push({op:"var",type:p.type,name:p.name});
  }
  if(node.args?.length===2){
    const [a,b]=node.args;
    let operators=[];
    if(node.type==="int"&&a.type==="int"&&b.type==="int")operators=arithmetic;
    if(node.type==="bool"&&a.type==="int"&&b.type==="int")operators=comparison;
    if(node.type==="bool"&&a.type==="bool"&&b.type==="bool")operators=[...logical,"eq","ne"];
    if(node.type==="bool"&&a.type==="text"&&b.type==="text")operators=["eq","ne"];
    // A call is not a binary operator, even if its signature matches.
    if(node.op!=="call"&&operators.includes(node.op)){
      for(const op of operators)if(op!==node.op)out.push({op,type:node.type,args:node.args});
      if(["sub","lt","lte","gt","gte"].includes(node.op))
        out.push({op:node.op,type:node.type,args:[b,a]});
    }
  }
  if(node.op==="if")
    out.push({op:"if",type:node.type,args:[node.args[0],node.args[2],node.args[1]]});
  // Simplify a subtree by projecting an existing operand of the same type.
  for(const arg of node.args??[])if(arg.type===node.type)out.push(arg);
  // Secondary positional perturbations: off-by-one/sign literal adjustments and
  // boolean negation (skipping comparisons whose direct negated operator is already tried above).
  if(node.op==="literal"&&node.type==="int"){
    const v=BigInt(node.value);
    for(const delta of [1n,-1n])out.push({op:"literal",type:"int",value:(v+delta).toString()});
    if(v!==0n)out.push({op:"literal",type:"int",value:(-v).toString()});
    if(v!==0n&&v!==1n&&v!==-1n)out.push({op:"literal",type:"int",value:"0"});
  }
  if(node.op==="literal"&&node.type==="bool")
    out.push({op:"literal",type:"bool",value:!node.value});
  if(node.op==="not"&&node.args?.length===1){
    out.push(node.args[0]);
  }else if(node.type==="bool"&&node.op!=="literal"&&!comparison.includes(node.op)){
    out.push({op:"not",type:"bool",args:[node]});
  }
  return out;
};

function substitute(e,fn,origin=fn,result){
  const names=new Map(origin.parameters.map((p,i)=>["arg."+p.name,{op:"var",type:p.type,name:fn.parameters[i].name}]));
  const rename=new Map(origin.parameters.map((p,i)=>[p.name,fn.parameters[i].name]));
  // These are candidate expressions only. Historical call results are
  // checked by the original goal verifier, never assumed from this seed.
  const before=origin===fn?fn.body:mapNativeExpressionGraph([origin.body],(node,args)=>
    node.op==="var"?{...node,name:rename.get(node.name)}:args===undefined?node:{...node,args})[0];
  names.set("before.result",before);
  if(result!==undefined)names.set("after.result",result);
  return mapNativeExpressionGraph([e],(node,args)=>{
    if(node.op==="var")return names.get(node.name);
    return args===undefined?node:args.every(Boolean)?{...node,args}:undefined;
  })[0];
}
// The program-body IR still uses trees. Construct small candidates from
// either task encoding, and report costly body materialization as deferred
// search work. The graph task itself is neither limited nor discarded.
function goalParts(goal,origin){
  let {when,ensures}=goal;
  if(goal.graph){
    const bindings=new Map([...origin.parameters.map(p=>["arg."+p.name,p.type]),
      ["before.result",origin.resultType],["after.result",origin.resultType]]);
    [when,...ensures]=decodeNativeExpressionGraph(goal.graph,bindings);
  }
  return {when,ensures};
}
function goalCondition(fn,goal,when,origin){
  let condition=substitute(when,fn,origin);
  if(condition&&origin!==fn&&goal.domain!=="inputs"){
    const rename=new Map(origin.parameters.map((p,i)=>[p.name,fn.parameters[i].name]));
    for(const requirement of origin.requires){
      const guard=mapNativeExpressionGraph([requirement],(node,args)=>
        node.op==="var"?{...node,name:rename.get(node.name)}:args===undefined?node:{...node,args})[0];
      condition={op:"and",type:"bool",args:[guard,condition]};
    }
  }
  return condition;
}
function* goalClauses(fn,goal,origin=fn){
  const {when,ensures}=goalParts(goal,origin),condition=goalCondition(fn,goal,when,origin);
  if(!condition)return;
  for(const predicate of ensures)for(const rhs of nativeExactGoalResults(predicate)){
    const expression=substitute(rhs,fn,origin);
    if(expression&&expression.type===fn.resultType)yield {condition,expression};
  }
}
// Map historical goals and current contracts to a single result
// coordinate, then use the same witness constructor as declarations.
function* relationalGoalExpressions(fn,entries,construction,graph){
  const result={op:"var",type:fn.resultType,name:"$result"},rows=[];
  for(const {goal,origin:historical} of entries){
    const origin=historical??fn,{when,ensures}=goalParts(goal,origin),
      guard=goalCondition(fn,goal,when,origin);
    if(!guard)continue;
    const predicates=ensures.map(e=>substitute(e,fn,origin,result));
    if(!predicates.every(Boolean))continue;
    rows.push({guard,predicates});
  }
  const contracts=mapNativeExpressionGraph(fn.ensures,(e,args)=>
    e.op==="var"&&e.name==="result"?result:args===undefined?e:{...e,args});
  rows.push({guard:{op:"literal",type:"bool",value:true},predicates:contracts,contract:true});
  for(const body of nativeConstructiveResults({baseline:fn.body,rows,assumptions:fn.requires,resultName:result.name,isolate:nativeIntegerResultBound}))
    if(affordableBody(body,construction,graph))yield body;
}
function guardedBody(fn,{condition,expression},fallback=fn.body){
  return condition.op==="literal"&&condition.value===true?expression:
    {op:"if",type:fn.resultType,args:[condition,expression,fallback]};
}
function affordableBody(body,construction,graph){
  const cost=nativeExpressionGraphStats(encodeNativeExpressionGraph([body]));
  if(cost.depth>128||!graph&&cost.expandedNodes>262144){construction.deferred++;return false;}
  return true;
}
function* goalExpressions(fn,goal,construction,graph=false,origin=fn){
  for(const clause of goalClauses(fn,goal,origin)){
    const body=guardedBody(fn,clause);
    if(affordableBody(body,construction,graph))yield body;
  }
}
// Several input observations may require one piecewise result, whether
// they originate in the current revision or different historical domains.
// The complete candidate is proved against every original goal; overlapping
// guards are never assumed disjoint.
function* conjunctiveGoalExpressions(fn,entries,construction,graph){
  const clauses=[];
  for(const {goal,origin} of entries){
    const first=goalClauses(fn,goal,origin??fn).next().value;
    if(first)clauses.push(first);
  }
  if(clauses.length<2)return;
  let body=fn.body;
  for(let i=clauses.length-1;i>=0;i--)body=guardedBody(fn,clauses[i],body);
  if(affordableBody(body,construction,graph))yield body;
}

// Turn declared contract failures into ordinary independently verified
// task goals. No new proof or publication mechanism is needed. A repair
// covers the entire original admission domain (including formerly
// undefined calls); the preservation goal retains the exact old result
// wherever the old execution was defined and satisfied its contract.
export function nativeContractRepairGoals(program,report){
  const functions=new Map(program.functions.map(fn=>[fn.name,fn]));
  const definitions=[],targets=[],unresolved=[];
  const truth={op:"literal",type:"bool",value:true};
  const conjunction=terms=>{
    if(!terms.length)return truth;
    while(terms.length>1){
      const next=[];
      for(let i=0;i<terms.length;i+=2)next.push(i+1<terms.length?
        {op:"and",type:"bool",args:[terms[i],terms[i+1]]}:terms[i]);
      terms=next;
    }
    return terms[0];
  };
  function project(roots,result){
    let supported=true;
    const projected=mapNativeExpressionGraph(roots,(node,args)=>{
      // Task predicates are typed observations, not an independent
      // invocation language. Leave unsupported contracts to explicit tasks.
      if(node.op==="call"||node.callee!==undefined)supported=false;
      if(node.op==="var")return {...node,name:node.name==="result"?result:"arg."+node.name};
      return args===undefined?node:{...node,args};
    });
    return supported?projected:undefined;
  }
  for(const evidence of report.functions){
    if(evidence.status!=="failed"){
      if(evidence.status==="unknown"||evidence.status==="unreachable")
        unresolved.push({function:evidence.name,status:evidence.status});
      continue;
    }
    const fn=functions.get(evidence.name);
    if(!fn||!evidence.counterexample){
      unresolved.push({function:evidence.name,status:evidence.status,reason:"No executable contract witness"});
      continue;
    }
    const requires=project(fn.requires,"after.result"),posts=project(fn.ensures,"after.result");
    if(!requires||!posts){
      unresolved.push({function:fn.name,status:evidence.status,reason:"Contract observations require callable task predicates"});
      continue;
    }
    const before={op:"var",type:fn.resultType,name:"before.result"},
      after={op:"var",type:fn.resultType,name:"after.result"};
    const repairIndex=definitions.length;
    definitions.push({function:fn.name,domain:"inputs",
      graph:encodeNativeExpressionGraph([conjunction(requires),...(posts.length?posts:[truth])])});
    const valid=conjunction(project(fn.ensures,"before.result"));
    // The guard is deliberately unconditional on the baseline domain.
    // An empty set of correct results is then a vacuous preservation
    // implication, not a fictitious unreachable task.
    const preserveIndex=definitions.length;
    definitions.push({function:fn.name,domain:"baseline",graph:encodeNativeExpressionGraph([truth,
      {op:"or",type:"bool",args:[{op:"not",type:"bool",args:[valid]},
        {op:"eq",type:"bool",args:[before,after]}]}])});
    targets.push({function:fn.name,repairGoal:repairIndex,preservationGoal:preserveIndex,
      failedPostconditions:evidence.counterexample.failedPostconditions,
      ...(evidence.counterexample.failure?{failure:evidence.counterexample.failure}:{}),
      establishedProperties:(evidence.properties??[]).filter(p=>p.status==="proven").length});
  }
  // Only effects inherited along actual call dependencies belong to
  // automatic repair intent. All other observable behavior is compared
  // against the original program by the ordinary repair verifier.
  const consumers=new Map();
  for(const fn of program.functions)for(const dependency of nativeDependencies(fn)){
    if(!consumers.has(dependency))consumers.set(dependency,[]);
    consumers.get(dependency).push(fn.name);
  }
  const scope=targets.map(target=>target.function),seen=new Set(scope);
  for(let i=0;i<scope.length;i++)for(const name of consumers.get(scope[i])??[]){
    if(!seen.has(name)){seen.add(name);scope.push(name);}
  }
  return {definitions,targets,unresolved,scope};
}

// Reify the domain of a pure body as a typed, lazy expression. This is
// candidate construction, not proof authority: the ordinary task and
// contract verifier independently establishes every resulting edit.
function restorationAdmission(program,functions,fn){
  const truth={op:"literal",type:"bool",value:true},isTrue=e=>e.op==="literal"&&e.value===true;
  const both=(a,b)=>isTrue(a)?b:isTrue(b)?a:{op:"and",type:"bool",args:[a,b]};
  const choose=(condition,a,b)=>a===b||isTrue(a)&&isTrue(b)?a:
    {op:"if",type:"bool",args:[condition,a,b]};
  const exhausted=Symbol("admission construction effort"),known=new Map();
  let work=0;
  const tick=()=>{if(++work>4096)throw exhausted;};
  function declared(name){
    if(known.has(name))return known.get(name);
    if(nativeFunctionTotal(program,name))return truth;
    const callee=functions.get(name);
    if(!callee)throw exhausted;
    let guard=truth;
    for(const req of callee.requires)guard=both(guard,both(safe(req),req));
    guard=both(guard,safe(callee.body));known.set(name,guard);return guard;
  }
  function safe(root){
    return mapNativeExpressionGraph([root],(node,children)=>{
      tick();
      const parts=children??[],args=node.args??[];
      if(node.op==="if")return both(parts[0],choose(args[0],parts[1],parts[2]));
      if(node.op==="and")return both(parts[0],choose(args[0],parts[1],truth));
      if(node.op==="or")return both(parts[0],choose(args[0],truth,parts[1]));
      let guard=parts.reduce(both,truth);
      if(!isNativeInvocation(node))return guard;
      if(nativeFunctionTotal(program,node.callee))return guard;
      if(node.op!=="call")throw exhausted;
      const callee=functions.get(node.callee);
      if(!callee)throw exhausted;
      const inputs=new Map(callee.parameters.map((p,i)=>[p.name,args[i]]));
      const admitted=mapNativeExpressionGraph([declared(node.callee)],(term,children)=>{
        tick();
        if(term.op==="var")return inputs.get(term.name);
        return children===undefined?term:{...term,args:children};
      })[0];
      return both(guard,admitted);
    })[0];
  }
  try{return safe(fn.body);}catch(error){if(error!==exhausted)throw error;}
}
// Source compaction of synthesized candidates, using the canonical DAG and
// the existing exact integer cost planner. Do not erase a partial operand
// merely because its value is irrelevant. The candidate still goes through
// the ordinary restoration, contract and behavior proofs.
export function compactNativeRepairExpression(root,{maxNodes=256,maxArithmeticRegions=24}={}){
  const [shared]=shareNativeExpressionRoots([root]);
  const before=nativeExpressionGraphStats(encodeNativeExpressionGraph([shared]));
  if(before.nodes>maxNodes||before.depth>96)return {root,before,after:before,changed:false};
  const safeMemo=new WeakMap();
  function total(e){
    if(!safeMemo.has(e))safeMemo.set(e,!isNativeInvocation(e)&&(e.args??[]).every(total));
    return safeMemo.get(e);
  }
  const same=(a,b)=>a===b||nativeExpressionObjectHash(a)===nativeExpressionObjectHash(b);
  const bool=value=>({op:"literal",type:"bool",value});
  const known=e=>e.op==="literal"&&e.type==="bool"?e.value:undefined;
  const opposite={eq:"ne",ne:"eq",lt:"gte",gte:"lt",lte:"gt",gt:"lte"};
  function decision(a,b){
    if(same(a,b))return true;
    if(a.op==="not"&&same(a.args[0],b)||b.op==="not"&&same(b.args[0],a))return false;
    if(opposite[a.op]===b.op&&a.args.every((e,i)=>same(e,b.args[i])))return false;
  }
  const scalarOps=new Set(["neg","add","sub","mul","not","and","or","eq","ne","lt","lte","gt","gte"]);
  function reduce(e){
    const [a,b,c]=e.args??[];
    if(e.op==="if"){
      const value=known(a);
      if(value!==undefined)return value?b:c;
      if(a.op==="not")return {...e,args:[a.args[0],c,b]};
      if(same(b,c)&&total(a))return b;
      if(e.type==="bool"&&known(b)===true&&known(c)===false)return a;
      if(e.type==="bool"&&known(b)===false&&known(c)===true)return {op:"not",type:"bool",args:[a]};
      // The successful evaluation of a pure decision already determines
      // its value within each selected branch, even if it is partial.
      let yes=b,no=c;
      if(b.op==="if"){
        const match=decision(a,b.args[0]);
        if(match!==undefined)yes=b.args[match?1:2];
      }
      if(c.op==="if"){
        const match=decision(a,c.args[0]);
        if(match!==undefined)no=c.args[match?2:1];
      }
      if(yes!==b||no!==c)return {...e,args:[a,yes,no]};
    }else if(e.op==="and"||e.op==="or"){
      const and=e.op==="and",left=known(a),right=known(b);
      if(left!==undefined)return left===and?b:a;
      if(right===and||same(a,b))return a;
      if(right!==undefined&&total(a))return b;
    }else if(e.op==="not"&&a.op==="not")return a.args[0];
    else if(Object.hasOwn(opposite,e.op)&&same(a,b)&&total(a))
      return bool(["eq","lte","gte"].includes(e.op));
    if(scalarOps.has(e.op)&&["int","bool"].includes(e.type)&&
      e.args.every(n=>n.op==="literal"&&["int","bool"].includes(n.type)&&String(n.value).length<=128)){
      const [value]=evaluateNativeGraph([e],new Map());
      return typeof value==="boolean"?bool(value):{op:"literal",type:"int",value:String(value)};
    }
    return e;
  }
  const reduceDecisions=root=>mapNativeExpressionGraph([root],(node,args)=>{
    if(!args)return node;
    let e=args.every((a,i)=>a===node.args[i])?node:{...node,args};
    // Bounded local convergence, not recursive expansion of branch paths.
    for(let i=0;i<4;i++){
      const next=reduce(e);if(next===e)break;e=next;
    }
    return e;
  })[0];
  const decisions=reduceDecisions(shared);
  const regions=new Set();
  if(isNativeArithmeticRegion(decisions))regions.add(decisions);
  mapNativeExpressionGraph([decisions],node=>{
    if(!isNativeArithmeticRegion(node))for(const arg of node.args??[])
      if(isNativeArithmeticRegion(arg))regions.add(arg);
  });
  let planned=0;
  const [arithmeticRoot]=mapNativeExpressionGraph([decisions],(node,args)=>{
    const e=args===undefined||args.every((a,i)=>a===node.args[i])?node:{...node,args};
    if(!regions.has(node)||!e.args||planned>=maxArithmeticRegions)return e;
    planned++;
    const plan=planNativeArithmetic(e);
    if(!plan)return e;
    // Executable plans carry private node IDs and BigInt constants.
    // Reify them as the ordinary typed source graph, retaining sharing.
    return mapNativeExpressionGraph([plan.root],(n,children)=>n.op==="literal"?
      {op:"literal",type:"int",value:String(n.value)}:n.op==="var"?
      {op:"var",type:"int",name:n.name}:{op:n.op,type:"int",args:children})[0];
  });
  // Arithmetic equality can expose a constant decision at its parent.
  const [candidate]=shareNativeExpressionRoots([reduceDecisions(arithmeticRoot)]);
  const after=nativeExpressionGraphStats(encodeNativeExpressionGraph([candidate]));
  const changed=after.nodes<=before.nodes&&after.expandedNodes<=before.expandedNodes&&
    (after.nodes<before.nodes||after.expandedNodes<before.expandedNodes||after.graphBytes<before.graphBytes);
  return changed?{root:candidate,before,after,changed:true,arithmeticRegions:planned}:
    {root,before,after:before,changed:false,arithmeticRegions:planned};
}

function* restorationExpressions(program,functions,fn,construction,graph){
  const truth={op:"literal",type:"bool",value:true};
  const admitted=restorationAdmission(program,functions,fn);
  if(!admitted)return;
  const total=admitted.op==="literal"&&admitted.value===true;
  const fallback=total?undefined:nativeDefaultExpression(fn.resultType);
  if(!total&&!fallback)return;
  const baseline=total?fn.body:{op:"if",type:fn.resultType,args:[admitted,fn.body,fallback]};
  // Construct from the declared result relation, not from the full
  // preservation implication. The latter remains a separate theorem
  // checked by the common acceptance path. Nearest-value projections
  // usually preserve it by construction.
  const rows=[{guard:truth,predicates:fn.ensures}];
  const variants=new Map();
  const add=body=>{
    if(!body)return;
    const compact=compactNativeRepairExpression(body);
    for(const candidate of compact.changed?[compact.root,body]:[body]){
      if(!affordableBody(candidate,construction,graph))continue;
      const identity=nativeExpressionObjectHash(candidate);
      if(identity===nativeExpressionObjectHash(fn.body)||variants.has(identity))continue;
      const cost=nativeExpressionGraphStats(encodeNativeExpressionGraph([candidate]));
      variants.set(identity,{body:candidate,cost});
    }
  };
  add(baseline);
  for(const body of nativeConstructiveResults({baseline,rows,resultName:"result",isolate:nativeIntegerResultBound,force:true}))add(body);
  // A candidate's structural cost guides ordering only; no cost metric
  // substitutes for the preservation and correctness proofs.
  const ordered=[...variants.values()].sort((a,b)=>a.cost.nodes-b.cost.nodes||a.cost.expandedNodes-b.cost.expandedNodes);
  for(const {body} of ordered)yield body;
}

export function discoverNativeRepairs(program,task,goalReport,{contractRestoration=false}={}){
  const identity=e=>nativeNodeIdentity(program,e),graph=program.schema===nativeGraphSchema;
  const transport=e=>graph?nativeExpressionTransport(e):e;
  const functions=new Map(program.functions.map(f=>[f.name,f]));
  const failed=new Set(goalReport.goals.filter(g=>g.status==="failed").map(g=>g.function));
  const goalIndex=new Map();
  for(const [index,goal] of task.goals.entries()){
    const entries=goalIndex.get(goal.function)??[];
    entries.push({goal,origin:task.origins?.[index]});goalIndex.set(goal.function,entries);
  }
  const goalsFor=name=>goalIndex.get(name)??[];
  const reach=new Map(),deps=new Map(),incoming=new Map(),queue=[];
  function dependencies(name){
    if(!deps.has(name))deps.set(name,nativeDependencies(functions.get(name)));
    return deps.get(name);
  }
  function discover(name){
    if(!reach.has(name)){
      reach.set(name,{distance:Infinity,mask:0n});incoming.set(name,0);queue.push(name);
    }
    return reach.get(name);
  }
  // Discover the relevant call DAG once. Propagate exact goal membership
  // and minimum distance along its edges in dependency order, rather than
  // revisiting the same transitive closure separately for each observation.
  // The compiler already establishes that this graph is acyclic.
  let bit=1n;
  for(const root of failed){
    const ranking=discover(root);ranking.mask|=bit;ranking.distance=0;bit<<=1n;
  }
  const required=bit-1n;
  for(let i=0;i<queue.length;i++)for(const child of dependencies(queue[i])){
    discover(child);incoming.set(child,incoming.get(child)+1);
  }
  const ready=queue.filter(name=>incoming.get(name)===0);
  for(let i=0;i<ready.length;i++){
    const name=ready[i],ranking=reach.get(name);
    for(const child of dependencies(name)){
      const target=reach.get(child);
      target.mask|=ranking.mask;target.distance=Math.min(target.distance,ranking.distance+1);
      const count=incoming.get(child)-1;incoming.set(child,count);
      if(count===0)ready.push(child);
    }
  }
  if(ready.length!==queue.length)throw new Error("Invalid cyclic native repair dependencies");
  // One site must be able to affect every failing observation. Exact mask
  // equality avoids counting bits on the common single-site path.
  const ordered=[...reach].filter(([,ranking])=>ranking.mask===required)
    .sort((a,b)=>a[1].distance-b[1].distance||a[0].localeCompare(b[0]));
  const counts=new Map([[0n,0],[required,failed.size]]);
  function coverage(mask){
    if(!counts.has(mask)){
      let n=0;for(const digit of mask.toString(2))if(digit==="1")n++;
      counts.set(mask,n);
    }
    return counts.get(mask);
  }
  let sites=0;
  const local=[],derived=[],construction={deferred:0,sharedOccurrencesDeferred:0};
  const projectionCache=new Map(),restorationCache=new Map();
  const rootOperation=(name,expression)=>{
    const fn=functions.get(name);
    return expression&&identity(expression)!==identity(fn.body)?{
      kind:"replace-expression",target:{function:name,section:"body",path:[]},
      expectedNode:identity(fn.body),expression:transport(expression)}:undefined;
  };
  function restoration(name){
    if(!contractRestoration)return [];
    if(!restorationCache.has(name))restorationCache.set(name,
      [...restorationExpressions(program,functions,functions.get(name),construction,graph)]
        .map(expression=>rootOperation(name,expression)).filter(Boolean));
    return restorationCache.get(name);
  }
  function ordinaryProjection(name){
    const fn=functions.get(name),entries=goalsFor(name);
    return rootOperation(name,relationalGoalExpressions(fn,entries,construction,graph).next().value??
      conjunctiveGoalExpressions(fn,entries,construction,graph).next().value);
  }
  function projection(name){
    if(!projectionCache.has(name))projectionCache.set(name,restoration(name)[0]??ordinaryProjection(name));
    return projectionCache.get(name);
  }
  // Exact result expressions may already be constructive even when the
  // general relational witness constructor has no alternative. Reuse the
  // ordinary goal body generator rather than creating another expression
  // language or synthesizer.
  const componentProjectionCache=new Map();
  function componentProjection(name){
    if(componentProjectionCache.has(name))return componentProjectionCache.get(name);
    let operation=projection(name);
    if(!operation){
      const fn=functions.get(name),expectedNode=identity(fn.body);
      for(const {goal,origin} of goalsFor(name)){
        for(const expression of goalExpressions(fn,goal,construction,graph,origin??fn)){
          if(identity(expression)===expectedNode)continue;
          operation={kind:"replace-expression",target:{function:name,section:"body",path:[]},
            expectedNode,expression:transport(expression)};
          break;
        }
        if(operation)break;
      }
    }
    componentProjectionCache.set(name,operation);return operation;
  }
  // Construct a dependency frontier in one postorder walk. A selected
  // descendant may establish the result of its callers without replacing
  // their bodies. Reachability is only a candidate-selection fact; the
  // original task verifier still checks the behavior of every observation.
  function componentFrontier(required,seed=[],force=new Set()){
    const covered=new Map(),operations=[...seed];
    const known=new Set(seed.filter(op=>op.kind!=="declare-function").map(op=>op.target.function));
    for(const root of [...required].sort()){
      const stack=[{name:root,expanded:false}];
      while(stack.length){
        const {name,expanded}=stack.pop();
        if(covered.has(name))continue;
        const children=dependencies(name);
        if(!expanded){
          stack.push({name,expanded:true});
          for(const child of children)if(!covered.has(child))stack.push({name:child,expanded:false});
          continue;
        }
        let changed=known.has(name)||children.some(child=>covered.get(child));
        if(!known.has(name)&&required.has(name)&&(!changed||force.has(name))){
          const operation=componentProjection(name);
          if(operation){operations.push(operation);changed=true;}
        }
        covered.set(name,changed);
      }
    }
    return [...required].every(name=>covered.get(name))?operations:undefined;
  }
  // Deterministic construction is separate from combinatorial site
  // search. A common one-site explanation should first get the ordinary
  // local repair opportunity, so we do not unnecessarily rewrite callers.
  const requiredGoals=new Set(goalReport.goals.filter(g=>g.status!=="proven").map(g=>g.function));
  let frontierComputed=false,frontier;
  // Complete a partial research patch in the same dependency frontier
  // as ordinary deterministic construction. A reused body is never
  // synthesized again merely because another observation is novel.
  // Coverage is a search lead; only the full original verifier can
  // establish that a changed descendant actually repairs its callers.
  function completeKnownComponents(seed,componentSites,unmet=[]){
    if(!seed.length)return;
    const operations=componentFrontier(requiredGoals,seed,new Set(unmet));
    if(!operations||operations.filter(op=>op.kind!=="declare-function").length>componentSites)return;
    const generated=operations.slice(seed.length);
    return {operations,generatedFunctions:generated.map(op=>op.target.function),
      reusedFunctions:[...new Set(seed.filter(op=>op.kind!=="declare-function").map(op=>op.target.function))]};
  }
  function* componentPlans(componentSites,deferred=false){
    if(requiredGoals.size<2)return;
    if(!frontierComputed){frontier=componentFrontier(requiredGoals);frontierComputed=true;}
    if(!frontier?.length||(frontier.length===1)!==deferred)return;
    const selected=new Map(frontier.map(op=>[op.target.function,op]));
    if(frontier.length<=componentSites&&(frontier.length>1||!projection(frontier[0].target.function))){
      // Failed observations are evidence for adding another projection,
      // not for replacing all forwarding declarations. Refine only the
      // selected component and recheck the complete original task.
      let feedback=yield {kind:frontier.length===1?"constructive-relation":"joint-constructive-relation",operations:[...selected.values()]};
      while(feedback?.unmet?.length&&selected.size<componentSites){
        const prior=selected.size;
        for(const name of feedback.unmet){
          if(selected.size>=componentSites)break;
          if(!requiredGoals.has(name)||selected.has(name))continue;
          const operation=componentProjection(name);
          if(operation)selected.set(name,operation);
        }
        if(selected.size===prior)break;
        feedback=yield {kind:"joint-constructive-relation",operations:[...selected.values()]};
      }
    }
    // Reachability is not behavioral equivalence. A separate exact
    // projection of every target is a fallback, never an accepted proof.
    if(requiredGoals.size>selected.size&&requiredGoals.size<=componentSites){
      const operations=[...requiredGoals].map(componentProjection);
      if(operations.every(Boolean))yield {kind:"joint-constructive-relation",operations};
    }
  }
  function* constructive(maxSites,componentSites){
    // Explicit historical search configurations retain their existing
    // relational construction and literal/topology strategy. Automatic
    // authoring adds the dependency-frontier construction to that path.
    const required=componentSites===undefined?
      (failed.size?failed:new Set(goalReport.goals.filter(g=>g.status==="unknown").map(g=>g.function))):requiredGoals;
    const names=failed.size?ordered.map(([name])=>name).filter(name=>required.has(name)):
      required.size===1?[...required]:[];
    for(const name of names){
      const alternatives=restoration(name);
      for(const operation of alternatives)yield {kind:"contract-restoration",operations:[operation]};
      const operation=alternatives.length?ordinaryProjection(name):projection(name);
      if(operation&&!alternatives.some(a=>hashObject(a.expression)===hashObject(operation.expression)))
        yield {kind:"constructive-relation",operations:[operation]};
    }
    if(componentSites!==undefined)yield* componentPlans(componentSites);
    else if(required.size>1&&required.size<=maxSites){
      const operations=[...required].map(projection);
      if(operations.every(Boolean))yield {kind:"joint-constructive-relation",operations};
    }
  }
  // Preserve exact source paths for normal-sized expressions. When a
  // graph has an enormous number of paths, enumerate one representative
  // of each node and explicitly report the remaining occurrence search.
  function* sitesOf(root){
    const compact=graph&&nativeExpressionGraphStats(encodeNativeExpressionGraph([root])).expandedNodes>262144;
    const queue=[[root,[]]],seen=new Set();
    for(let i=0;i<queue.length;i++){
      const [node,path]=queue[i];
      if(compact&&seen.has(node)){construction.sharedOccurrencesDeferred++;continue;}
      seen.add(node);yield [node,path];
      for(let j=0;j<(node.args?.length??0);j++)queue.push([node.args[j],[...path,j]]);
    }
  }
  let prepared=false;
  function prepare(){
    if(prepared)return;prepared=true;
    for(const [name,ranking] of ordered){
      const fn=functions.get(name);
      for(const [node,path] of sitesOf(fn.body)){
        const target={function:name,section:"body",path};
        const variants=positional(node,fn);
        if(node.op==="literal"||variants.length){
          sites++;
          local.push({target,node,variants,literal:node.op==="literal",...ranking});
        }
      }
      if(failed.has(name))for(const {goal,origin} of goalsFor(name)){
        for(const expression of goalExpressions(fn,goal,construction,graph,origin??fn))
          derived.push({target:{function:name,section:"body",path:[]},node:fn.body,
            expression,...ranking});
      }
      if(failed.has(name))for(const expression of conjunctiveGoalExpressions(fn,goalsFor(name),construction,graph))
        derived.push({target:{function:name,section:"body",path:[]},node:fn.body,expression,...ranking});
    }
  }
  function* candidates(){
    prepare();
    // An isolated constructive relation precedes search. Otherwise prefer
    // symbolic literal replacements, local restructuring and exact goals.
    // Prioritize common dependencies within each tier.
    const seen=new Set();
    function* concrete(site,expression,kind){
      const expectedNode=identity(site.node),replacement=identity(expression);
      if(expectedNode===replacement)return;
      const key=hashObject([site.target,replacement]);
      if(seen.has(key))return;
      seen.add(key);
      yield {kind,target:site.target,expectedNode,operation:{kind:"replace-expression",
        target:site.target,expectedNode,expression:transport(expression)}};
    }
    for(const site of local)if(site.literal)
      yield {kind:"literal",target:site.target,expectedNode:identity(site.node)};
    for(const site of local)for(const expression of site.variants)
      yield* concrete(site,expression,"local-expression");
    for(const site of derived)yield* concrete(site,site.expression,"goal-expression");
  }
  function jointSearch(maxSites,budget){
    // Add transitive callers as possible compensation sites. They may need
    // a coordinated change to preserve behavior outside the goal scope.
    const parents=new Map();
    for(const fn of functions.values())for(const dep of dependencies(fn.name)){
      if(!parents.has(dep))parents.set(dep,[]);
      parents.get(dep).push(fn.name);
    }
    const region=new Map(reach),queue=[...reach.keys()];
    for(let i=0;i<queue.length;i++)for(const parent of parents.get(queue[i])??[]){
      if(region.has(parent))continue;
      region.set(parent,{distance:region.get(queue[i]).distance+1,mask:0n});queue.push(parent);
    }
    const literalSites=[];
    for(const [name,ranking] of [...region].sort((a,b)=>coverage(b[1].mask)-coverage(a[1].mask)||
      a[1].distance-b[1].distance||a[0].localeCompare(b[0]))){
      for(const [node,path] of sitesOf(functions.get(name).body)){
        if(node.op==="literal")literalSites.push({target:{function:name,section:"body",path},
          expectedNode:identity(node),mask:ranking.mask});
      }
    }
    const suffix=Array(literalSites.length+1).fill(0n);
    for(let i=literalSites.length-1;i>=0;i--)suffix[i]=suffix[i+1]|literalSites[i].mask;
    const stats={regionFunctions:region.size,literalSites:literalSites.length,topologySteps:0,coveragePruned:0,exhausted:false};
    function* combinations(){
      const chosen=[];
      // A bounded traversal with exact coverage pruning. The budget counts
      // topology steps, including branches with no candidate to verify.
      function* visit(start,remaining,covered){
        if(stats.exhausted)return;
        if(stats.topologySteps>=budget){stats.exhausted=true;return;}
        stats.topologySteps++;
        if((covered|suffix[start])!==required||literalSites.length-start<remaining){
          stats.coveragePruned++;return;
        }
        if(!remaining){
          if(covered===required)yield chosen.map(({target,expectedNode})=>({target,expectedNode}));
          else stats.coveragePruned++;
          return;
        }
        for(let i=start;i<=literalSites.length-remaining&&!stats.exhausted;i++){
          chosen.push(literalSites[i]);
          yield* visit(i+1,remaining-1,covered|literalSites[i].mask);
          chosen.pop();
        }
      }
      for(let width=2;width<=Math.min(maxSites,literalSites.length)&&!stats.exhausted;width++)
        yield* visit(0,width,0n);
    }
    function* expressions(){
      if(failed.size<2||failed.size>maxSites)return;
      // Construct one complete body for each failed goal function. Unlike
      // literal synthesis this tier can change the expression structure.
      const groups=[];
      for(const name of failed){
        const fn=functions.get(name),variants=new Map();
        const expectedNode=identity(fn.body),target={function:name,section:"body",path:[]};
        const relation=projection(name);
        if(relation)variants.set(hashObject(relation.expression),relation);
        for(const {goal,origin} of goalsFor(name))
          for(const expression of goalExpressions(fn,goal,construction,graph,origin??fn)){
            const key=identity(expression);
            if(key!==expectedNode)variants.set(key,{kind:"replace-expression",target,expectedNode,expression:transport(expression)});
          }
        for(const expression of conjunctiveGoalExpressions(fn,goalsFor(name),construction,graph)){
          const key=identity(expression);
          if(key!==expectedNode)variants.set(key,{kind:"replace-expression",target,expectedNode,expression:transport(expression)});
        }
        if(!variants.size)return;
        groups.push([...variants.values()]);
      }
      const selected=[];
      function* visit(index){
        if(stats.exhausted)return;
        if(stats.topologySteps>=budget){stats.exhausted=true;return;}
        stats.topologySteps++;
        if(index===groups.length){yield selected.slice();return;}
        for(const op of groups[index]){
          if(stats.exhausted)return;
          selected.push(op);yield* visit(index+1);selected.pop();
        }
      }
      yield* visit(0);
    }
    return {stats,combinations,expressions};
  }
  return {reachableFunctions:reach.size,eligibleFunctions:ordered.length,get sites(){return sites;},
    failedFunctions:[...failed],construction,constructive,
    deferredConstructive:componentSites=>componentPlans(componentSites,true),completeKnownComponents,candidates,jointSearch};
}
