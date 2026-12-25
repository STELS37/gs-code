import {digest} from "./snapshot.mjs";
import {createTraversalIndex} from "./contracts.mjs";
import {sourceFocus as _r6SrcFocus} from "./change.mjs";
import {residentSnapshotAccess} from "./snapshot-store.mjs";
import {planMigration,previewPinnedMigration,createMigrationWorkspace} from "./migration.mjs";
// Stateful, transport-independent agent API. Baseline and candidate are
// immutable analyzed versions; advancing the baseline is an explicit action.
import path from "node:path";
import {performance} from "node:perf_hooks";
import {compare,compareAccess} from "./change.mjs";
import {assertSnapshot,hashObject} from "./snapshot.mjs";
import {sourceFocus} from "./change.mjs";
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
import {verifyBehavior} from "./contracts.mjs";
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

// Consolidated R6: agent-index.mjs
// Immutable source and semantic index for a single analyzed version.
// The resident agent session owns this index; it does not re-read mutable
// source files when serving evidence from a pinned snapshot.

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const clip=(s,n=320)=>typeof s==="string"&&s.length>n?s.slice(0,n)+"…":s;
export function page(items,offset=0,limit=20) {
  if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)
    throw new Error("Invalid page; limit must be 1..100");
  return {total:items.length,offset,items:items.slice(offset,offset+limit),
    nextOffset:offset+limit<items.length?offset+limit:null};
}
export function compactNode(n) {
  return {id:n.id,name:clip(n.name),category:n.category,file:n.file,line:n.line,column:n.column,
    start:n.start,end:n.end,...(n.owner===undefined?{}:{owner:n.owner}),
    ...(n.component===undefined?{}:{component:n.component}),...(n.type===undefined?{}:{type:clip(n.type)})};
}
const position=e=>({file:e.file,line:e.line,column:e.column,start:e.start,end:e.end});
function compactEdge(e) {
  return {kind:e.kind,certainty:e.certainty,evidence:e.evidence.slice(0,2).map(position),
    evidenceCount:e.evidence.length};
}
const observed=e=>({owner:e.owner,kind:e.kind,detail:clip(e.detail),...position(e)});
const portInfo=p=>({id:p.id,owner:p.owner,kind:p.kind,name:clip(p.name),...position(p)});
const nodeSort=(a,b)=>cmp(a.file,b.file)||a.start-b.start||cmp(a.id,b.id);
function budget(depth,limit) {
  if(!Number.isSafeInteger(depth)||depth<0||depth>8||!Number.isSafeInteger(limit)||limit<1||limit>100)
    throw new Error("Invalid context budget; depth must be 0..8 and limit 1..100");
}
// One context budget and response shape for search and change evidence.
export function bundleContexts(items,options,describe) {
  if(!options||typeof options!=="object"||Array.isArray(options)||
     Object.keys(options).some(k=>!["count","depth","limit","sourceChars"].includes(k)))
    throw new Error("Invalid context options");
  const {count=1,depth=2,limit=12,sourceChars=1500}=options;
  if(!Number.isSafeInteger(count)||count<1||count>5)
    throw new Error("Invalid context count; expected 1..5");
  budget(depth,limit);
  if(!Number.isSafeInteger(sourceChars)||sourceChars<0||sourceChars>16000)
    throw new Error("Invalid source character budget");
  const contexts=items.slice(0,count).map(n=>describe({id:n.id,depth,limit,sourceChars}));
  return {contexts,contextRemaining:items.length-contexts.length};
}
export function createAgentIndex({graph,sources=new Map(),access}){
  if(!access){
    assertSnapshot(graph);
    const hashes=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
    const texts=new Map();
    for(const [file,text] of sources){
      if(typeof text!=="string"||hashes.get(file)!==digest(text))
        throw new Error("Invalid captured source: "+file);
      texts.set(file,text);
    }
    access=residentSnapshotAccess(graph,texts);
  }
  const {snapshotHash,relations,hasFlow,summary}=access;
  const select=(collection,field,key)=>access.select(collection,field,key);
  const graphIndex=createTraversalIndex(null,{select:(field,key)=>select("edges",field,key)});
  const flowIndex=hasFlow?createTraversalIndex(null,{select:(field,key)=>select("flow.edges",field,key)}):null;
  const node=id=>{
    const found=select("nodes","id",id)[0];
    if(!found)throw new Error("Node absent from pinned snapshot: "+id);
    return found;
  };
  const owned=(collection,id)=>select(collection,"owner",id);
  const children=id=>owned("nodes",id).slice().sort(nodeSort);
  let ordered,materialized,sourceTexts;
  const fullGraph=()=>materialized??=access.materialize();
  const fullSources=()=>sourceTexts??=access.sources();
  function readSource({file,start=0,end,maxChars=4000}) {
    if(!access.hasSource(file))throw new Error("Source text unavailable in pinned snapshot: "+file);
    const text=access.source(file);
    if(!Number.isSafeInteger(start)||start<0||start>text.length||
      (end!==undefined&&(!Number.isSafeInteger(end)||end<start||end>text.length))||
      !Number.isSafeInteger(maxChars)||maxChars<1||maxChars>16000)throw new Error("Invalid source range");
    const requestedEnd=end??text.length;
    let stop=Math.min(requestedEnd,start+maxChars);
    // Do not split a UTF-16 surrogate pair at a page boundary.
    if(stop<requestedEnd&&stop>start&&/[\uD800-\uDBFF]/.test(text[stop-1])&&
      /[\uDC00-\uDFFF]/.test(text[stop])) {
      if(stop-start===1)stop++;
      else stop--;
    }
    return {snapshot:snapshotHash,file,hash:access.sourceHash(file),start,end:stop,
      requestedEnd,length:text.length,text:text.slice(start,stop),nextStart:stop<requestedEnd?stop:null};
  }
  function find({query="",file,line,column,category,match="exact",offset=0,limit=20,context:contextOptions}) {
    if(typeof query!=="string"||!["exact","prefix","contains"].includes(match))
      throw new Error("Invalid symbol query");
    let candidates=file!==undefined?select("nodes","file",file).slice().sort(nodeSort):
      query&&match==="exact"?select("nodes","name",query).slice().sort(nodeSort):
      (ordered??=access.all("nodes").slice().sort(nodeSort));
    if(line!==undefined||column!==undefined) {
      if(typeof file!=="string"||!file)throw new Error("Source position requires a file");
      candidates=_r6SrcFocus(candidates,line,column);
    }
    if(query)candidates=candidates.filter(n=>match==="exact"?n.name===query:
      match==="prefix"?n.name.startsWith(query):n.name.includes(query));
    if(category!==undefined)candidates=candidates.filter(n=>n.category===category);
    const result=page(candidates,offset,limit);
    const items=result.items.map(compactNode);
    const response={snapshot:snapshotHash,query,file,line,column,match,...result,items};
    if(contextOptions!==undefined)Object.assign(response,bundleContexts(items,contextOptions,context));
    return response;
  }
  function context({id,depth=2,limit=20,sourceChars=2400}) {
    budget(depth,limit);
    if(!Number.isSafeInteger(sourceChars)||sourceChars<0||sourceChars>16000)
      throw new Error("Invalid source character budget");
    const focus=node(id);
    // Expand lexical children to include local declarations and their effects.
    // Traverse semantic edges separately so reaching a parent file does not
    // silently widen the entire query to every unrelated sibling declaration.
    const scope=graphIndex.walk([id],"dependencies",{kinds:["contains"],maxNodes:limit+1});
    const seeds=[...scope.reached.keys()];
    const describe=direction=>{
      const result=graphIndex.walk(seeds,direction,{maxDepth:depth,maxNodes:seeds.length+limit,kinds:relations});
      return {truncated:result.truncated,items:[...result.reached.values()].filter(r=>r.distance>0)
        .map(r=>({node:compactNode(node(r.id)),distance:r.distance,via:r.via,edge:compactEdge(r.edge)}))};
    };
    const relatedFacts=[...new Map(seeds.flatMap(id=>owned("interfaces.facts",id)).map(f=>[f.id,f])).values()];
    const links=[...new Map(relatedFacts.flatMap(f=>select("interfaces.links","endpoint",f.id)).map(l=>[l.consumer,l])).values()];
    const checks=[...new Map(relatedFacts.flatMap(f=>select("interfaces.checks","endpoint",f.id)).map(c=>[c.consumer+":"+c.provider,c])).values()];
    const selectedPorts=seeds.flatMap(id=>owned("flow.ports",id)),lexicalChildren=children(id);
    return {snapshot:snapshotHash,focus:compactNode(focus),scopeTruncated:scope.truncated,
      children:page(lexicalChildren,0,limit).items.map(compactNode),
      childCount:lexicalChildren.length,dependencies:describe("dependencies"),dependents:describe("dependents"),
      effects:page(seeds.flatMap(id=>owned("effects",id)).map(observed),0,limit),
      boundaries:page(seeds.flatMap(id=>[...owned("boundaries",id),...owned("flow.boundaries",id)]).map(observed),0,limit),
      valuePorts:page(selectedPorts.map(portInfo),0,limit),
      interfaces:{facts:page(relatedFacts.map(f=>({id:f.id,role:f.role,protocol:f.protocol,
        method:f.method,address:clip(f.address),...position(f)})),0,limit),
        links:page(links.map(l=>({consumer:l.consumer,status:l.status,target:l.target,
          providerCount:l.providers.length,providers:l.providers.slice(0,limit)})),0,limit),
        checks:page(checks.map(c=>({consumer:c.consumer,provider:c.provider,status:c.status,
          issueCount:c.issues.length,issues:c.issues.slice(0,limit)})),0,limit)},
      ...(sourceChars&&access.hasSource(focus.file)?{source:readSource({
        file:focus.file,start:focus.start,end:focus.end,maxChars:sourceChars})}:{}),
      scope:"Pinned static observations; bounded results and unresolved behavior are not proof of independence."};
  }
  function trace({port,direction="forward",depth=4,limit=30}) {
    budget(depth,limit);
    if(!flowIndex||!select("flow.ports","id",port).length)throw new Error("Value-flow port absent from pinned snapshot");
    if(!["forward","backward"].includes(direction))throw new Error("Invalid flow direction");
    const result=flowIndex.walk([port],direction==="forward"?"dependencies":"dependents",
      {maxDepth:depth,maxNodes:limit});
    return {snapshot:snapshotHash,status:"candidate",direction,truncated:result.truncated,
      items:[...result.reached.values()].map(r=>{
        const p=select("flow.ports","id",r.id)[0];
        return {port:portInfo(p),owner:compactNode(node(p.owner)),distance:r.distance,
          ...(r.edge?{via:r.via,edge:compactEdge(r.edge)}:{})};
      }),projectBoundaryCount:summary.flowBoundaries};
  }
  // The migration frontend shares this exact captured source version.
  // Cache the complete inventory at most once per snapshot; file-scoped
  // inventories are built on demand rather than retaining duplicate graphs.
  let migrationInventory;
  let migrationWorkspace;
  const pinnedMigration=()=>migrationWorkspace??=createMigrationWorkspace({graph:fullGraph(),sources:fullSources()});
  function migrationPlan({file,offset=0,limit=20}={}){
    const workspace=pinnedMigration();
    const report=file===undefined?(migrationInventory??=planMigration({graph:fullGraph(),sources:fullSources()},{migrationWorkspace:workspace})):
      planMigration({graph:fullGraph(),sources:fullSources()},{file,migrationWorkspace:workspace});
    const {entries,unavailable,receiptHash,...summary}=report;
    return {...summary,planHash:receiptHash,...page(entries,offset,limit),
      unavailable:page(unavailable,offset,limit)};
  }
  function migrationPreview({id,cases}){
    const n=node(id);
    return previewPinnedMigration({node:n,source:access.source(n.file),
      sourceHash:access.sourceHash(n.file),snapshot:snapshotHash,migrationWorkspace:pinnedMigration()},{cases});
  }
  return Object.freeze({get graph(){return fullGraph();},access,snapshotHash,summary,
    find,context,trace,readSource,migrationPlan,migrationPreview,sourceCount:summary.capturedSources});
}

