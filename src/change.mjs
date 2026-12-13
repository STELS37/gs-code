// Versioned semantic snapshot comparison. Graph observations are not proofs.
import path from "node:path";
import {assertSnapshot} from "./snapshot.mjs";
import {traverse,affectedNodes} from "./traversal.mjs";
import {flowChanges} from "./flow-model.mjs";
import {flowContext} from "./flow.mjs";

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=xs=>[...new Set(xs)].sort(cmp);
const key=e=>JSON.stringify([e.from,e.kind,e.to,e.certainty]);
const index=(xs,k)=>new Map(xs.map(x=>[k(x),x]));
const semanticNode=n=>JSON.stringify([n.category,n.kind,n.name,n.owner,n.contentHash,n.type]);
const fileNodes=g=>g.nodes.filter(n=>n.category==="file");
const errors=g=>g.diagnostics.filter(d=>d.category==="Error");
function closureFiles(g,files,explicitIds) {
  const seeds=g.nodes.filter(n=>files.has(n.file)||explicitIds.has(n.id)).map(n=>n.id);
  const visited=affectedNodes(g,seeds);
  return sorted(g.nodes.filter(n=>visited.has(n.id)).map(n=>n.file));
}
export function compare(before,after) {
  assertSnapshot(before);assertSnapshot(after);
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
  const changedFiles=new Set(changedInputs.filter(f=>inputA.get(f)?.kind==="source"||inputB.get(f)?.kind==="source"));
  const seeds=new Set([...addedNodes,...removedNodes,...modifiedNodes].map(n=>n.id));
  // Edge removals and additions can change behavior even where a declaration's
  // own source text has not changed (e.g. resolution changes in another file).
  for (const e of [...addedEdges,...removedEdges]) {seeds.add(e.from);seeds.add(e.to);}
  for (const id of seeds) {
    if (a.has(id)) changedFiles.add(a.get(id).file);
    if (b.has(id)) changedFiles.add(b.get(id).file);
  }
  const oldAffected=closureFiles(before,changedFiles,seeds);
  const newAffected=closureFiles(after,changedFiles,seeds);
  // Union by file and close again in both versions: a dependent in one version
  // can itself acquire new dependents in the other version.
  const affected=new Set([...oldAffected,...newAffected]);
  let size;
  do {
    size=affected.size;
    for (const f of closureFiles(before,affected,seeds)) affected.add(f);
    for (const f of closureFiles(after,affected,seeds)) affected.add(f);
  } while (size!==affected.size);
  const reasons=[];
  if (before.producer.id!==after.producer.id || before.producer.version!==after.producer.version) reasons.push("analysis provider changed");
  if (before.producer.toolVersion!==after.producer.toolVersion) reasons.push("compiler version changed");
  if (before.configHash!==after.configHash) reasons.push("compiler configuration changed");
  if (changedInputs.some(f=>inputA.get(f)?.kind==="external"||inputB.get(f)?.kind==="external"))
    reasons.push("external compiler input changed");
  if (before.boundaries.length||after.boundaries.length) reasons.push("unresolved or external runtime boundaries");
  if (errors(before).length||errors(after).length) reasons.push("compiler errors in a snapshot");
  const currentFiles=fileNodes(after).map(n=>n.file);
  const current=new Set(currentFiles);
  const valueFlow=flowChanges(before.flow,after.flow);
  const flowFiles=new Set(valueFlow.affectedFiles??[]);
  const removedFiles=fileNodes(before).map(n=>n.file).filter(f=>!current.has(f));
  return {schema:"gs-code/change-v1",before:before.snapshotHash,after:after.snapshotHash,
    changedInputs,changedFiles:sorted(changedFiles),
    addedNodes,removedNodes,modifiedNodes:modifiedNodes.map(n=>({before:a.get(n.id),after:n})),
    addedEdges,removedEdges,removedFiles:sorted(removedFiles),
    valueFlow,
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
  if (line!==undefined && (!Number.isInteger(line)||line<1)) throw new Error("Line must be a positive integer");
  if (column!==undefined && (line===undefined||!Number.isInteger(column)||column<1))
    throw new Error("Column must be a positive integer and requires a line");
  function includes(n) {
    if(line===undefined) return n.category==="file";
    if(line<n.line||line>n.endLine) return false;
    if(column===undefined) return true;
    if(line===n.line&&column<n.column) return false;
    if(line===n.endLine&&column>=n.endColumn) return false;
    return true;
  }
  const matching=local.filter(includes);
  // Select innermost matching declarations; a line-only query may hit several.
  const owners=new Set(matching.map(n=>n.owner).filter(Boolean));
  const focus=matching.filter(n=>!owners.has(n.id));
  if(!focus.length) throw new Error("Source position absent from snapshot");
  const seeds=focus.map(n=>n.id);
  const nodeMap=index(graph.nodes,n=>n.id);
  const deps=traverse(graph,seeds,"dependencies"),users=traverse(graph,seeds,"dependents");
  const describe=m=>[...m.values()].filter(r=>r.distance>0).map(r=>({...r,node:nodeMap.get(r.id)}));
  const related=new Set([...deps.keys(),...users.keys()]);
  const affectedNodesResult=affectedNodes(graph,seeds);
  return {schema:"gs-code/context-v1",snapshot:graph.snapshotHash,file,line,column,focus,
    dependencies:describe(deps),dependents:describe(users),
    effects:graph.effects.filter(e=>related.has(e.owner)),
    boundaries:graph.boundaries.filter(e=>related.has(e.owner)),
    diagnostics:graph.diagnostics.filter(d=>!d.file||d.file===file),
    potentialImpactFiles:sorted(graph.nodes.filter(n=>affectedNodesResult.has(n.id)).map(n=>n.file)),
    projectBoundaryCount:graph.boundaries.length,
    valueFlow:flowContext(graph,seeds),
    completeness:"compiler-derived observations; absence of an edge is not proof of independence"};
}
