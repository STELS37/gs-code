// Stateful, transport-independent agent API. Baseline and candidate are
// immutable analyzed versions; advancing the baseline is an explicit action.
import path from "node:path";
import {performance} from "node:perf_hooks";
import {createAgentIndex,compactNode,page,bundleContexts} from "./agent-index.mjs";
import {compare,compareAccess} from "./change.mjs";
import {hashObject} from "./snapshot.mjs";
import {prioritizeTests} from "./verification-priority.mjs";
import {catalogFromCoverage} from "./coverage-catalog.mjs";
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
