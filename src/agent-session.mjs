// Stateful, transport-independent agent API. Baseline and candidate are
// immutable analyzed versions; advancing the baseline is an explicit action.
import path from "node:path";
import {performance} from "node:perf_hooks";
import {createAgentIndex,compactNode,page,bundleContexts} from "./agent-index.mjs";
import {compare,compareAccess} from "./change.mjs";
import {assertSnapshot,hashObject} from "./snapshot.mjs";
import {sourceFocus} from "./source-location.mjs";
// Consolidated zero-libc ELF64 (snapshot-fragment-zero-libc/gs_snapshot_fragment.elf) replaces coverage-catalog.mjs and verification-priority.mjs.
const _r4Cmp=(a,b)=>a<b?-1:a>b?1:0;
const _r4Obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const _r4Valid=(v,keys)=>_r4Obj(v)&&Object.keys(v).every(k=>keys.includes(k));
const _r4Nonempty=v=>typeof v==="string"&&v.length>0;
const _r4Priorities=["direct","unresolved","file-impact","remaining"];
export function catalogFromCoverage(graph,receipt) {
  assertSnapshot(graph);
  if(!_r4Valid(receipt,["schema","snapshotHash","tests"])||
     receipt.schema!=="gs-code/test-coverage-v1"||receipt.snapshotHash!==graph.snapshotHash||
     !Array.isArray(receipt.tests))throw new Error("Coverage does not match the analyzed snapshot");
  const sources=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
  const byFile=new Map(),ends=new Map(),memo=new Map();
  for(const node of graph.nodes) {
    if(!byFile.has(node.file))byFile.set(node.file,[]);
    byFile.get(node.file).push(node);
    if(node.category==="file")ends.set(node.file,node.endLine);
  }
  const ids=new Set(),tests=[];
  for(const test of receipt.tests) {
    if(!_r4Valid(test,["id","files"])||!_r4Nonempty(test.id)||ids.has(test.id)||!Array.isArray(test.files))
      throw new Error("Invalid or duplicate coverage test");
    ids.add(test.id);
    const files=new Set(),targets=new Map();
    for(const f of test.files) {
      if(!_r4Valid(f,["file","hash","lines"])||!_r4Nonempty(f.file)||files.has(f.file)||
         !sources.has(f.file)||sources.get(f.file)!==f.hash||!Array.isArray(f.lines))
        throw new Error("Coverage source does not match analyzed input: "+f?.file);
      files.add(f.file);
      const nodes=byFile.get(f.file)??[],last=ends.get(f.file);
      for(const line of new Set(f.lines)) {
        if(!Number.isSafeInteger(line)||line<1||last===undefined||line>last)
          throw new Error("Coverage line outside analyzed source: "+f.file);
        const key=JSON.stringify([f.file,line]);
        if(!memo.has(key)) {
          const focus=sourceFocus(nodes,line);
          memo.set(key,focus.length?focus.map(n=>n.category==="file"?{file:f.file}:{
            file:f.file,name:n.name,category:n.category,...(n.ordinal===undefined?{}:{ordinal:n.ordinal})
          }):[{file:f.file}]);
        }
        for(const target of memo.get(key))targets.set(hashObject(target),target);
      }
    }
    tests.push({id:test.id,targets:[...targets.entries()].sort(([a],[b])=>_r4Cmp(a,b)).map(([,t])=>t)});
  }
  return {schema:"gs-code/test-catalog-v1",tests:tests.sort((a,b)=>_r4Cmp(a.id,b.id))};
}
function _r4ReadCatalog(catalog) {
  if(!_r4Valid(catalog,["schema","tests"])||catalog.schema!=="gs-code/test-catalog-v1"||
     !Array.isArray(catalog.tests))throw new Error("Expected gs-code/test-catalog-v1");
  const tests=new Map();
  for(const test of catalog.tests) {
    if(!_r4Valid(test,["id","targets"])||!_r4Nonempty(test.id)||tests.has(test.id)||
       !Array.isArray(test.targets))throw new Error("Invalid or duplicate test identifier");
    const seen=new Set();
    for(const t of test.targets) {
      if(!_r4Valid(t,["file","name","category","ordinal"])||!_r4Nonempty(t.file)||
         (t.name!==undefined&&!_r4Nonempty(t.name))||
         (t.category!==undefined&&(!_r4Nonempty(t.category)||t.name===undefined))||
         (t.ordinal!==undefined&&(!Number.isSafeInteger(t.ordinal)||t.ordinal<0||t.name===undefined)))
        throw new Error("Invalid test target for "+test.id);
      const key=hashObject(t);
      if(seen.has(key))throw new Error("Duplicate test target for "+test.id);
      seen.add(key);
    }
    tests.set(test.id,{...test,targetHash:hashObject([...seen].sort(_r4Cmp))});
  }
  return tests;
}
function _r4IndexGraph(graph,witnesses) {
  const files=new Set(graph.inputs.filter(i=>i.kind==="source").map(i=>i.file));
  const nodes=new Map();
  for(const n of graph.nodes) {
    const key=JSON.stringify([n.file,n.name]);
    if(!nodes.has(key))nodes.set(key,[]);
    nodes.get(key).push(n);
  }
  return {files,nodes,witnesses:new Set(witnesses.map(w=>w.id))};
}
function _r4Classify(test,index,affectedFiles) {
  let direct=false,unresolved=false,fileImpact=false;
  if(!test||!test.targets.length)return {direct,unresolved:true,fileImpact};
  for(const target of test.targets) {
    if(!index.files.has(target.file)){unresolved=true;continue;}
    if(affectedFiles.has(target.file))fileImpact=true;
    if(target.name===undefined)continue;
    const nodes=(index.nodes.get(JSON.stringify([target.file,target.name]))??[])
      .filter(n=>(target.category===undefined||n.category===target.category)&&
                 (target.ordinal===undefined||n.ordinal===target.ordinal));
    if(nodes.length!==1)unresolved=true;
    if(nodes.some(n=>index.witnesses.has(n.id)))direct=true;
  }
  return {direct,unresolved,fileImpact};
}
export function prioritizeTests(before,after,delta,catalog,baselineCatalog=catalog) {
  if(delta.before!==before.snapshotHash||delta.after!==after.snapshotHash)
    throw new Error("Test plan does not match retained snapshot pair");
  const old=_r4ReadCatalog(baselineCatalog),current=_r4ReadCatalog(catalog);
  const beforeIndex=_r4IndexGraph(before,delta.declarationImpact.before);
  const afterIndex=_r4IndexGraph(after,delta.declarationImpact.after);
  const affectedFiles=new Set([...delta.changedFiles,...delta.graphAffectedFiles,
    ...(delta.valueFlow.affectedFiles??[])]);
  const items=[];
  const counts=Object.fromEntries(_r4Priorities.map(p=>[p,0]));
  for(const [id,test] of current) {
    const previous=old.get(id);
    const a=_r4Classify(previous,beforeIndex,affectedFiles),b=_r4Classify(test,afterIndex,affectedFiles);
    const reasons=[];
    if(!previous)reasons.push("new-test");
    else if(previous.targetHash!==test.targetHash)reasons.push("test-targets-changed");
    if(a.direct)reasons.push("baseline-declaration-impact");
    if(b.direct)reasons.push("candidate-declaration-impact");
    if(a.unresolved)reasons.push("baseline-target-unresolved");
    if(b.unresolved)reasons.push("candidate-target-unresolved");
    if(a.fileImpact||b.fileImpact)reasons.push("affected-source-file");
    const priority=!previous||previous.targetHash!==test.targetHash||a.direct||b.direct?"direct":
      a.unresolved||b.unresolved?"unresolved":a.fileImpact||b.fileImpact?"file-impact":"remaining";
    counts[priority]++;
    items.push({id,priority,reasons});
  }
  items.sort((a,b)=>_r4Priorities.indexOf(a.priority)-_r4Priorities.indexOf(b.priority)||_r4Cmp(a.id,b.id));
  const removed=[...old.keys()].filter(id=>!current.has(id)).sort(_r4Cmp);
  return {schema:"gs-code/test-priority-v1",baseline:delta.before,current:delta.after,
    catalogHash:hashObject(catalog),baselineCatalogHash:hashObject(baselineCatalog),
    verificationScope:delta.verificationScope,scopeReasons:delta.reasons,
    counts,items,removed,scope:"Prioritization only; run the remaining tests for complete catalog execution. No test execution or coverage proof is implied."};
}
import {verifyBehavior} from "./behavior.mjs";
import {compileContract,contractRequest,verifyContract} from "./contracts.mjs";

const clone=x=>structuredClone(x);
const summarizeGraph=index=>index.summary;
const compactChangedEdge=e=>({from:e.from,to:e.to,kind:e.kind,certainty:e.certainty,
  evidence:e.evidence.slice(0,2),evidenceCount:e.evidence.length});
const compactImpact=({node,...witness})=>({...witness,node:compactNode(node)});
// Section schema is shared by the in-process API and MCP. Compact only the
// requested page instead of mapping every declaration and edge per request.
const sections=Object.freeze({
  "changed-files":[d=>d.changedFiles],
  "source-changed-files":[d=>d.declarationImpact.sourceChangedFiles],
  "verification-files":[d=>d.verificationFiles],
  "graph-affected-files":[d=>d.graphAffectedFiles],
  "flow-affected-files":[d=>d.valueFlow.affectedFiles??[]],
  "declaration-impact-before":[d=>d.declarationImpact.before,compactImpact],
  "declaration-impact-after":[d=>d.declarationImpact.after,compactImpact],
  "added-nodes":[d=>d.addedNodes,compactNode],
  "removed-nodes":[d=>d.removedNodes,compactNode],
  "modified-nodes":[d=>d.modifiedNodes,n=>({before:compactNode(n.before),after:compactNode(n.after)})],
  "added-edges":[d=>d.addedEdges,compactChangedEdge],
  "removed-edges":[d=>d.removedEdges,compactChangedEdge],
  "introduced-findings":[d=>d.interfaces?.findings?.introduced??[]],
  "resolved-findings":[d=>d.interfaces?.findings?.resolved??[]],
  "persisting-findings":[d=>d.interfaces?.findings?.persisting??[]],
  "candidate-errors":[d=>d.candidateErrors],
  "baseline-errors":[d=>d.baselineErrors]
});
export const changeSections=Object.freeze(Object.keys(sections));
export function createAgentSession({engine,manifest,snapshotStore,resumeSnapshot,identity,captureSession}) {
  if(typeof engine?.captureManifest!=="function"||typeof manifest!=="string"||!manifest)
    throw new Error("Expected analysis engine and project manifest");
  const filename=path.resolve(manifest);
  if(resumeSnapshot!==undefined&&!snapshotStore)throw new Error("Resume requires a snapshot store");
  // A resumed root fixes the identity scheme for subsequent refreshes.
  // Merkle sessions retain the incremental compiler cache so their sealed
  // semantic blocks can be published without rereading unchanged payloads.
  const resumed=resumeSnapshot===undefined?undefined:snapshotStore.open(resumeSnapshot);
  if(identity!==undefined&&resumed&&identity!==resumed.identity)
    throw new Error("Resume snapshot identity mode mismatch");
  identity??=resumed?.identity??"legacy";
  if(!["legacy","merkle","fragment"].includes(identity))throw new Error("Unknown snapshot identity mode");
  const retain=!snapshotStore||identity!=="legacy";
  const analyzer=captureSession??(retain?engine.createCaptureSession?.({immutableSnapshots:true,identity,
    ...(snapshotStore&&identity!=="legacy"?{snapshotStore}:{})})??engine:engine);
  let baseline,current,review,testPlanCache,scans=0,lastAnalysisMs=0,lastAnalysis;
  function capture() {
    const started=performance.now();
    if(snapshotStore&&analyzer.captureAccess){
      const captured=analyzer.captureAccess(filename);
      lastAnalysis=captured.analysis;
      if(!captured.analysis.persistentCapture?.hit)scans++;
      lastAnalysisMs=Math.round((performance.now()-started)*100)/100;
      return createAgentIndex({access:captured.access});
    }
    const captured=analyzer.captureManifest(filename,{identity,immutableSnapshots:identity==="merkle"});
    let index;
    if(snapshotStore){
      const storage=snapshotStore.save(captured);
      lastAnalysis={...(captured.analysis??{}),persistentSnapshot:storage};
      index=createAgentIndex({access:snapshotStore.open(storage.snapshot)});
    }else{
      lastAnalysis=captured.analysis??null;
      index=createAgentIndex(captured);
    }
    scans++;
    lastAnalysisMs=Math.round((performance.now()-started)*100)/100;
    return index;
  }
  function ensure() {
    if(!current)baseline=current=resumed===undefined?capture():createAgentIndex({access:resumed});
  }
  function pinned(snapshot) {
    ensure();
    if(snapshot===current.snapshotHash)return current;
    if(snapshot===baseline.snapshotHash)return baseline;
    throw new Error("Snapshot is not retained; obtain the current status before querying");
  }
  function expectCurrent(expected) {
    ensure();
    if(expected!==current.snapshotHash)throw new Error("Current snapshot changed; refresh status");
  }
  function getReview() {
    ensure();
    // A resource-managed shared store owns the ordered-pair report.
    // Do not retain a second session-local reference after eviction.
    if(snapshotStore?.review)return snapshotStore.review(baseline.access,current.access);
    if(!review)review=current.access.reviewDomains&&current.access.canCompare?.(baseline.access)?
      compareAccess(baseline.access,current.access):compare(baseline.graph,current.graph);
    return review;
  }
  function reviewSummary() {
    const d=getReview();
    const counts={
      changedFiles:d.changedFiles.length,verificationFiles:d.verificationFiles.length,
      graphAffectedFiles:d.graphAffectedFiles.length,flowAffectedFiles:d.valueFlow.affectedFiles?.length??0,
      declarationImpactBefore:d.declarationImpact.before.length,declarationImpactAfter:d.declarationImpact.after.length,
      addedNodes:d.addedNodes.length,removedNodes:d.removedNodes.length,modifiedNodes:d.modifiedNodes.length,
      addedEdges:d.addedEdges.length,removedEdges:d.removedEdges.length,
      introducedFindings:d.interfaces?.findings?.introduced.length??0,
      resolvedFindings:d.interfaces?.findings?.resolved.length??0,
      persistingFindings:d.interfaces?.findings?.persisting.length??0,
      candidateErrors:d.candidateErrors.length,baselineErrors:d.baselineErrors.length
    };
    return {baseline:d.before,current:d.after,changed:d.before!==d.after,counts,
      declarationImpact:{status:d.declarationImpact.status,scope:d.declarationImpact.scope,
        sourceChangedFileCount:d.declarationImpact.sourceChangedFiles.length},
      verificationScope:d.verificationScope,reasons:d.reasons,
      interfaceStatus:d.interfaces?.findings?.status??"unavailable",
      verificationStatus:d.verificationStatus,scope:d.completeness};
  }
  function status() {
    ensure();
    return {schema:"gs-code/agent-session-v1",current:summarizeGraph(current),
      baseline:summarizeGraph(baseline),analysisRuns:scans,lastAnalysisMs,lastAnalysis,
      ...(snapshotStore?{storage:{mode:"persistent",...(resumeSnapshot!==undefined?{resumedFrom:resumeSnapshot}:{})}}:{}),
      freshness:"Pinned source version. Refresh after edits before reviewing or verifying."};
  }
  const api={
    status,
    find({snapshot,...args}={}){ensure();return pinned(snapshot??current.snapshotHash).find(args);},
    context({snapshot,...args}){return pinned(snapshot).context(args);},
    source({snapshot,...args}){return pinned(snapshot).readSource(args);},
    trace({snapshot,...args}){return pinned(snapshot).trace(args);},
    migrationPlan({snapshot,...args}){return pinned(snapshot).migrationPlan(args);},
    migrationPreview({snapshot,...args}){return pinned(snapshot).migrationPreview(args);},
    refresh({expectedCurrent,review:includeReview=true}) {
      expectCurrent(expectedCurrent);
      // Failed analysis leaves both existing indices intact. An analysis
      // containing compiler diagnostics is retained as evidence, not accepted.
      const next=capture();
      const hash=next.snapshotHash;
      if(hash!==current.snapshotHash) {
        current=hash===baseline.snapshotHash?baseline:next;
        review=undefined;testPlanCache=undefined;
      }
      return {...status(),review:includeReview?reviewSummary():{
        baseline:baseline.snapshotHash,current:current.snapshotHash,changed:baseline.snapshotHash!==current.snapshotHash,status:"deferred"}};
    },
    review({expectedCurrent,expectedBaseline}) {
      expectCurrent(expectedCurrent);
      if(expectedBaseline!==baseline.snapshotHash)throw new Error("Baseline changed; refresh status");
      return reviewSummary();
    },
    changes({expectedCurrent,expectedBaseline,section,offset=0,limit=20,context:contextOptions}) {
      expectCurrent(expectedCurrent);
      if(expectedBaseline!==baseline.snapshotHash)throw new Error("Baseline changed; refresh status");
      const d=getReview();
      if(!Object.hasOwn(sections,section))throw new Error("Unknown change section");
      const [select,compact]=sections[section],result=page(select(d),offset,limit);
      if(compact)result.items=result.items.map(compact);
      if(contextOptions!==undefined) {
        const selected=section==="declaration-impact-before"?baseline:
          section==="declaration-impact-after"?current:null;
        if(!selected)throw new Error("Context bundling expects a declaration-impact section");
        Object.assign(result,bundleContexts(result.items,contextOptions,selected.context));
      }
      return {baseline:d.before,current:d.after,section,...result};
    },
    testPlan({expectedCurrent,expectedBaseline,catalog,coverage,baselineCatalog,baselineCoverage,offset=0,removedOffset=0,limit=20}) {
      expectCurrent(expectedCurrent);
      if(expectedBaseline!==baseline.snapshotHash)throw new Error("Baseline changed; refresh status");
      if((catalog===undefined)===(coverage===undefined))throw new Error("Supply exactly one catalog or coverage receipt");
      if(baselineCatalog!==undefined&&baselineCoverage!==undefined)throw new Error("Supply at most one baseline catalog or coverage receipt");
      const key=hashObject({expectedCurrent,expectedBaseline,catalog,coverage,baselineCatalog,baselineCoverage});
      if(testPlanCache?.key!==key) {
        const effective=catalog!==undefined?catalog:catalogFromCoverage(pinned(coverage?.snapshotHash).graph,coverage);
        const previous=baselineCatalog!==undefined?baselineCatalog:
          baselineCoverage===undefined?effective:catalogFromCoverage(baseline.graph,baselineCoverage);
        const value=prioritizeTests(baseline.graph,current.graph,getReview(),effective,previous);
        if(coverage!==undefined)value.coverageEvidence={snapshot:coverage.snapshotHash,receiptHash:hashObject(coverage)};
        if(baselineCoverage!==undefined)value.baselineCoverageEvidence={snapshot:baselineCoverage.snapshotHash,receiptHash:hashObject(baselineCoverage)};
        testPlanCache={key,value};
      }
      const {items,removed,...result}=testPlanCache.value;
      return {...result,...page(items,offset,limit),removedTests:page(removed,removedOffset,limit)};
    },
    checkpoint({expectedCurrent,expectedBaseline}) {
      expectCurrent(expectedCurrent);
      if(expectedBaseline!==baseline.snapshotHash)throw new Error("Baseline changed; refresh status");
      baseline=current;review=undefined;testPlanCache=undefined;
      return status();
    },
    plan({contract,offset=0,limit=20,maxCases=100000}) {
      const p=compileContract(contract,{maxCases});
      const request=contractRequest(p);
      return {schema:request.schema,contractHash:p.contractHash,planHash:p.planHash,...page(request.cases,offset,limit)};
    },
    verify({expectedCurrent,expectedBaseline,oracle,contract,baselineReceipt,candidateReceipt,offset=0,limit=20}) {
      expectCurrent(expectedCurrent);
      if(expectedBaseline!==baseline.snapshotHash)throw new Error("Baseline changed; refresh status");
      if((oracle===undefined)===(contract===undefined))throw new Error("Supply exactly one oracle or contract");
      const report=contract===undefined?
        verifyBehavior(baseline.graph,current.graph,oracle,baselineReceipt,candidateReceipt):
        verifyContract(baseline.graph,current.graph,contract,baselineReceipt,candidateReceipt);
      const failing=report.cases.filter(c=>c.baselineStatus!=="passed"||c.candidateStatus!=="passed");
      return {schema:report.schema,baseline:report.before,current:report.after,status:report.status,
        caseCount:report.cases.length,failureCount:report.failures.length,missingCount:report.missing.length,
        problems:page(failing,offset,limit),compilerErrors:page(report.compilerErrors,0,limit),
        ...(report.planHash?{planHash:report.planHash}:{}),scope:report.scope};
    }
  };
  // Do not let in-process consumers mutate a retained snapshot through a
  // returned diagnostics array, source fact or comparison result.
  return Object.freeze(Object.fromEntries(Object.entries(api).map(([name,fn])=>
    [name,(...args)=>{
      const result=fn(...args);
      return result instanceof Promise?result.then(clone):clone(result);
    }])));
}
