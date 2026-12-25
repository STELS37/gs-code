import path from "node:path";
import { assertSnapshot, flowChanges, flowChangesFromRecords } from './snapshot.mjs';
import { traverse, affectedNodes, createImpactIndex } from './contracts.mjs';
import { interfaceContext, interfaceChanges } from './interfaces.mjs';

// Versioned semantic snapshot comparison. Graph observations are not proofs.

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=xs=>[...new Set(xs)].sort(cmp);
const key=e=>JSON.stringify([e.from,e.kind,e.to,e.certainty]);
const index=(xs,k)=>new Map(xs.map(x=>[k(x),x]));
const semanticNode=n=>JSON.stringify([n.category,n.kind,n.name,n.owner,n.contentHash,n.type]);
const fileNodes=g=>g.nodes.filter(n=>n.category==="file");
const errors=g=>g.diagnostics.filter(d=>d.category==="Error");
function closureFiles(g,files,explicitIds,impactIndex) {
  const seeds=g.nodes.filter(n=>files.has(n.file)||explicitIds.has(n.id)).map(n=>n.id);
  const visited=impactIndex.walk(seeds);
  return sorted(g.nodes.filter(n=>visited.has(n.id)).map(n=>n.file));
}
// The broad closure is a monotone fixed point over the two pinned
// versions. A newly affected file seeds both domains exactly once;
// each domain keeps its visited declaration and write-traversal states.
function closeImpactDomains(domains,files,seeds){
  const affected=new Set(),pending=new Set(files);
  const states=domains.map(domain=>({domain,closure:domain.impact.closure(id=>{
    const file=domain.fileOf(id);
    if(file!==undefined&&!affected.has(file)){affected.add(file);pending.add(file);}
  })}));
  for(const {domain,closure} of states)closure.extend([...seeds].filter(domain.hasNode));
  for(const file of pending)for(const {domain,closure} of states)
    closure.extend(domain.nodesInFiles([file]));
  return affected;
}
// A narrow declaration-level view for agents; never used to shrink the
// existing verification scope. Each witness stays in its own snapshot.
function declarationImpact(before,after,changes,oldIndex,newIndex,projection) {
  const direct=new Map();
  const mark=(id,reason)=>{
    if(!direct.has(id))direct.set(id,new Set());
    direct.get(id).add(reason);
  };
  for(const n of changes.addedNodes)mark(n.id,"added-declaration");
  for(const n of changes.removedNodes)mark(n.id,"removed-declaration");
  for(const n of changes.modifiedNodes)if(n.category!=="file")mark(n.id,"modified-declaration");
  for(const [edges,reason] of [[changes.addedEdges,"added-dependency"],[changes.removedEdges,"removed-dependency"]])
    for(const e of edges)if(e.kind!=="contains")mark(e.from,reason);
  // Compare semantic observations independently of moving source coordinates.
  for(const field of ["effects","boundaries"]) {
    const fact=x=>JSON.stringify([x.owner,x.kind,x.detail]);
    const a=new Set(before[field].map(fact)),b=new Set(after[field].map(fact));
    for(const x of before[field])if(!b.has(fact(x)))mark(x.owner,"removed-"+field);
    for(const x of after[field])if(!a.has(fact(x)))mark(x.owner,"added-"+field);
  }
  const describe=(graph,impactIndex,domain)=>{
    const nodes=domain?{has:domain.hasNode,get:domain.node}:index(graph.nodes,n=>n.id);
    const seeds=sorted([...direct.keys()].filter(id=>nodes.has(id)));
    const reached=impactIndex.walk(seeds,{declarationScope:true,evidence:true});
    return [...reached.values()].filter(r=>nodes.has(r.id)).map(r=>({
      ...r,node:nodes.get(r.id),...(direct.has(r.id)?{changes:sorted(direct.get(r.id))}:{})
    })).sort((a,b)=>a.distance-b.distance||cmp(a.id,b.id));
  };
  const previous=describe(before,oldIndex,projection?.oldDomain),current=describe(after,newIndex,projection?.newDomain);
  return {status:"candidate",before:previous,after:current,
    sourceChangedFiles:changes.sourceChangedFiles,
    scope:"Declaration witnesses prioritize agent context; file-level and unresolved behavior still require ordinary verification."};
}
export function compare(before,after) {
  assertSnapshot(before);assertSnapshot(after);
  return compareObservations(before,after,()=>flowChanges(before.flow,after.flow));
}
// Only the durable fragment access path provides exact physical deltas.
// Legacy/workspace and ordinary in-memory callers retain the full path.
export function compareAccess(before,after){
  if(!after.reviewDomains||!after.canCompare?.(before))
    return compare(before.materialize(),after.materialize());
  const valueFlow=after.reviewFlow?after.reviewFlow(before):(()=>{
    const delta=after.changedFlow(before);
    return flowChangesFromRecords(delta.before,delta.after,(records,ports,edges)=>
      (records===delta.before?before:after).reachableFlow(
        [...ports.map(p=>p.id),...edges.flatMap(e=>[e.from,e.to])]),delta.boundaryCounts);
  })();
  const projection=after.reviewDomains(before);
  return compareObservations(projection.before,projection.after,()=>valueFlow,projection);
}
function compareObservations(before,after,flowDifference,projection) {
  const a=index(before.nodes,n=>n.id),b=index(after.nodes,n=>n.id);
  const addedNodes=after.nodes.filter(n=>!a.has(n.id));
  const removedNodes=before.nodes.filter(n=>!b.has(n.id));
  const modifiedNodes=after.nodes.filter(n=>a.has(n.id)&&semanticNode(a.get(n.id))!==semanticNode(n));
  const oldEdges=index(before.edges,key),newEdges=index(after.edges,key);
  const addedEdges=after.edges.filter(e=>!oldEdges.has(key(e)));
  const removedEdges=before.edges.filter(e=>!newEdges.has(key(e)));
  const inputA=index(before.inputs,x=>x.file),inputB=index(after.inputs,x=>x.file);
  const changedInputs=sorted([...inputA.keys(),...inputB.keys()]).filter(f=>{
    const x=inputA.get(f),y=inputB.get(f);
    return !x||!y||x.hash!==y.hash||x.kind!==y.kind;
  });
  const sourceChangedFiles=changedInputs.filter(f=>inputA.get(f)?.kind==="source"||inputB.get(f)?.kind==="source");
  const changedFiles=new Set(sourceChangedFiles);
  const seeds=new Set([...addedNodes,...removedNodes,...modifiedNodes].map(n=>n.id));
  // Edge removals and additions can change behavior even where a declaration's
  // own source text has not changed (e.g. resolution changes in another file).
  for (const e of [...addedEdges,...removedEdges]) {seeds.add(e.from);seeds.add(e.to);}
  for (const id of seeds) {
    const oldFile=projection?projection.oldDomain.fileOf(id):a.get(id)?.file;
    const newFile=projection?projection.newDomain.fileOf(id):b.get(id)?.file;
    if(oldFile!==undefined)changedFiles.add(oldFile);
    if(newFile!==undefined)changedFiles.add(newFile);
  }
  const oldIndex=projection?.oldDomain.impact??createImpactIndex(before),
    newIndex=projection?.newDomain.impact??createImpactIndex(after);
  let affected;
  if(projection)affected=closeImpactDomains([projection.oldDomain,projection.newDomain],changedFiles,seeds);
  else{
    // Preserve the ordinary whole-graph fixed point as a reference for
    // the incremental dual-domain closure.
    const oldAffected=closureFiles(before,changedFiles,seeds,oldIndex);
    const newAffected=closureFiles(after,changedFiles,seeds,newIndex);
    affected=new Set([...oldAffected,...newAffected]);
    let size;
    do {
      size=affected.size;
      for (const f of closureFiles(before,affected,seeds,oldIndex)) affected.add(f);
      for (const f of closureFiles(after,affected,seeds,newIndex)) affected.add(f);
    } while (size!==affected.size);
  }
  const reasons=[];
  if (before.producer.id!==after.producer.id || before.producer.version!==after.producer.version) reasons.push("analysis provider changed");
  if (before.producer.toolVersion!==after.producer.toolVersion) reasons.push("compiler version changed");
  if (before.configHash!==after.configHash) reasons.push("compiler configuration changed");
  if (changedInputs.some(f=>inputA.get(f)?.kind==="external"||inputB.get(f)?.kind==="external"))
    reasons.push("external compiler input changed");
  if (projection?(projection.boundaryCounts.before||projection.boundaryCounts.after):(before.boundaries.length||after.boundaries.length)) reasons.push("unresolved or external runtime boundaries");
  if (errors(before).length||errors(after).length) reasons.push("compiler errors in a snapshot");
  const currentFiles=projection?projection.newDomain.files:fileNodes(after).map(n=>n.file);
  const current=new Set(currentFiles);
  const valueFlow=flowDifference();
  const flowFiles=new Set(valueFlow.affectedFiles??[]);
  const removedFiles=(projection?projection.oldDomain.files:fileNodes(before).map(n=>n.file)).filter(f=>!current.has(f));
  return {schema:"gs-code/change-v1",before:before.snapshotHash,after:after.snapshotHash,
    changedInputs,changedFiles:sorted(changedFiles),
    addedNodes,removedNodes,modifiedNodes:modifiedNodes.map(n=>({before:a.get(n.id),after:n})),
    addedEdges,removedEdges,removedFiles:sorted(removedFiles),
    valueFlow,interfaces:interfaceChanges(before.interfaces,after.interfaces),
    declarationImpact:declarationImpact(before,after,{addedNodes,removedNodes,modifiedNodes,addedEdges,removedEdges,sourceChangedFiles},oldIndex,newIndex,projection),
    graphAffectedFiles:sorted(affected),
    verificationScope:reasons.length?"full-project":"graph-candidates",
    verificationFiles:sorted(reasons.length?currentFiles:currentFiles.filter(f=>affected.has(f)||flowFiles.has(f))),
    reasons,baselineErrors:errors(before),candidateErrors:errors(after),
    verificationStatus:"not-run",
    completeness:"experimental; runtime, UI and cross-service behavior not proved"};
}

export function context(graph,file,line,column) {
  assertSnapshot(graph);
  file=path.posix.normalize(file.replaceAll("\\","/"));
  const local=graph.nodes.filter(n=>n.file===file);
  if (!local.length) throw new Error("File absent from snapshot: "+file);
  const focus=sourceFocus(local,line,column);
  if(!focus.length) throw new Error("Source position absent from snapshot");
  const containment={edges:graph.edges.filter(e=>e.kind==="contains")};
  const seeds=[...traverse(containment,focus.map(n=>n.id),"dependencies").keys()];
  const nodeMap=index(graph.nodes,n=>n.id);
  const deps=traverse(graph,seeds,"dependencies"),users=traverse(graph,seeds,"dependents");
  const describe=m=>[...m.values()].filter(r=>r.distance>0).map(r=>({...r,node:nodeMap.get(r.id)}));
  const related=new Set([...deps.keys(),...users.keys()]);
  const affectedNodesResult=affectedNodes(graph,seeds);
  const valueFlow=flowContext(graph,seeds);
  const flowReached=graph.flow?traverse(graph.flow,valueFlow.ports.map(p=>p.id),"dependencies"):new Map();
  const flowFiles=(graph.flow?.ports??[]).filter(p=>flowReached.has(p.id)).map(p=>p.file);
  return {schema:"gs-code/context-v1",snapshot:graph.snapshotHash,file,line,column,focus,
    dependencies:describe(deps),dependents:describe(users),
    effects:graph.effects.filter(e=>related.has(e.owner)),
    boundaries:graph.boundaries.filter(e=>related.has(e.owner)),
    diagnostics:graph.diagnostics.filter(d=>!d.file||d.file===file),
    potentialImpactFiles:sorted([...graph.nodes.filter(n=>affectedNodesResult.has(n.id)).map(n=>n.file),...flowFiles]),
    projectBoundaryCount:graph.boundaries.length,
    valueFlow,interfaces:interfaceContext(graph,[...related]),
    completeness:"compiler-derived observations; absence of an edge is not proof of independence"};
}

// Consolidated R6: source-location.mjs
// Source coordinates are one-based lines and UTF-16 columns across providers.
// Return innermost declarations; a line alone may intersect several siblings.
export function sourceFocus(nodes,line,column) {
  if(line!==undefined&&(!Number.isSafeInteger(line)||line<1))
    throw new Error("Line must be a positive integer");
  if(column!==undefined&&(line===undefined||!Number.isSafeInteger(column)||column<1))
    throw new Error("Column must be a positive integer and requires a line");
  const matching=nodes.filter(n=>{
    if(line===undefined)return n.category==="file";
    if(line<n.line||line>n.endLine)return false;
    if(column===undefined)return true;
    if(line===n.line&&column<n.column)return false;
    if(line===n.endLine&&column>=n.endColumn)return false;
    return true;
  });
  const owners=new Set(matching.map(n=>n.owner).filter(Boolean));
  return matching.filter(n=>!owners.has(n.id));
}


// --- Merged from src/change.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
export function flowContext(graph,ownerIds) {
  assertSnapshot(graph);
  if(!graph.flow)return {status:"unavailable"};
  // A file or declaration includes its lexically contained declarations.
  const containment={edges:graph.edges.filter(e=>e.kind==="contains")};
  const owners=new Set(traverse(containment,ownerIds,"dependencies").keys());
  const ports=graph.flow.ports.filter(p=>owners.has(p.owner));
  const ids=new Set(ports.map(p=>p.id));
  const edges=graph.flow.edges.filter(e=>ids.has(e.from)||ids.has(e.to));
  const neighbours=new Set(edges.flatMap(e=>[e.from,e.to]));
  return {status:"observed",ports,edges,
    adjacentPorts:graph.flow.ports.filter(p=>!ids.has(p.id)&&neighbours.has(p.id)),
    boundaries:graph.flow.boundaries.filter(b=>owners.has(b.owner))};
}

export function traceFlow(graph,portId,direction="forward") {
  assertSnapshot(graph);
  if(!graph.flow)throw new Error("Value-flow provider unavailable");
  if(!["forward","backward"].includes(direction))throw new Error("Expected forward or backward");
  const ports=new Map(graph.flow.ports.map(p=>[p.id,p]));
  if(!ports.has(portId))throw new Error("Unknown value-flow port: "+portId);
  const owners=new Map(graph.nodes.map(n=>[n.id,n]));
  const reachable=traverse(graph.flow,[portId],direction==="forward"?"dependencies":"dependents");
  const steps=[...reachable.values()].map(({id,...r})=>({port:ports.get(id),owner:owners.get(ports.get(id).owner),...r}));
  const ownerIds=new Set(steps.map(s=>s.port.owner));
  return {schema:"gs-code/flow-trace-v1",snapshot:graph.snapshotHash,direction,
    status:"candidate",steps,
    boundaries:graph.flow.boundaries.filter(b=>ownerIds.has(b.owner)),
    projectBoundaryCount:graph.flow.boundaries.length,
    scope:"Flow-insensitive, context-insensitive candidate dependencies; absence of a path is not proof of independence."};
}

export function selectFlow(graph,file,symbol) {
  assertSnapshot(graph);
  file=path.posix.normalize(file.replaceAll("\\","/"));
  const matches=graph.nodes.filter(n=>n.file===file&&n.name===symbol);
  if(!matches.length)throw new Error("Source symbol not found");
  return {schema:"gs-code/flow-context-v1",snapshot:graph.snapshotHash,focus:matches,
    ...flowContext(graph,matches.map(n=>n.id))};
}
