// Join specification evidence to code-derived graph observations without
// treating a dependency path as a proof of runtime causation.
import {assertSnapshot,hashObject} from "./snapshot.mjs";
import {compare} from "./change.mjs";
import {traverse,affectedNodes} from "./traversal.mjs";
import {verifyContract} from "./contracts.mjs";

export function resolveBindings(graph,contract,bindings) {
  assertSnapshot(graph);
  if(bindings?.schema!=="gs-code/contract-bindings-v1"||!Array.isArray(bindings.operations))
    throw new Error("Expected gs-code/contract-bindings-v1");
  const operations=new Set(contract.operations.map(o=>o.id));
  const byOperation=new Map();
  for(const binding of bindings.operations) {
    if(!operations.has(binding?.id)||byOperation.has(binding.id)||
       !Array.isArray(binding.targets)||!binding.targets.length)
      throw new Error("Invalid or duplicate binding: "+binding?.id);
    const seen=new Set();
    const targets=binding.targets.map(target=>{
      if(!target||typeof target.file!=="string"||typeof target.name!=="string"||
         Object.keys(target).some(k=>!["file","name","category","ordinal"].includes(k))||
         (target.category!==undefined&&typeof target.category!=="string")||
         (target.ordinal!==undefined&&(!Number.isSafeInteger(target.ordinal)||target.ordinal<0)))
        throw new Error("Invalid source binding target");
      const key=hashObject(target);
      if(seen.has(key))throw new Error("Duplicate binding target");
      seen.add(key);
      const matches=graph.nodes.filter(n=>n.file===target.file&&n.name===target.name&&
        (target.category===undefined||n.category===target.category)&&
        (target.ordinal===undefined||n.ordinal===target.ordinal));
      return {target,status:matches.length===1?"resolved":matches.length?"ambiguous":"missing",
        nodes:matches};
    });
    byOperation.set(binding.id,targets);
  }
  return [...operations].sort().map(id=>({id,targets:byOperation.get(id)??[],
    status:byOperation.has(id)&&byOperation.get(id).every(t=>t.status==="resolved")?"resolved":"unresolved"}));
}

function changedSeeds(graph,delta,side) {
  const before=side==="before";
  const changed=[
    ...delta.modifiedNodes.map(n=>n[side]),
    ...(before?delta.removedNodes:delta.addedNodes)
  ];
  const ids=new Set(graph.nodes.map(n=>n.id));
  const detailed=changed.filter(n=>n.category!=="file");
  const detailedFiles=new Set(detailed.map(n=>n.file));
  const seeds=new Set([...detailed,...changed.filter(n=>n.category==="file"&&!detailedFiles.has(n.file))].map(n=>n.id));
  for(const edge of before?delta.removedEdges:delta.addedEdges) {
    // The dependent is directly affected by a changed edge. Its target is
    // already considered by the conservative project-wide impact analysis.
    if(ids.has(edge.from)) seeds.add(edge.from);
  }
  return [...seeds].filter(id=>ids.has(id));
}
function evidence(graph,delta,bindings,side) {
  const seeds=changedSeeds(graph,delta,side);
  const byId=new Map(graph.nodes.map(n=>[n.id,n]));
  const reached=traverse(graph,seeds,"dependents");
  const calls=traverse({...graph,edges:graph.edges.filter(e=>e.kind==="calls")},seeds,"dependents");
  const affected=affectedNodes(graph,seeds);
  function pathTo(id) {
    const reachable=calls.has(id)?calls:reached;
    if(!reachable.has(id))return null;
    const steps=[];
    let cursor=reachable.get(id);
    while(cursor) {
      steps.push({node:byId.get(cursor.id),...(cursor.edge?{edge:cursor.edge}:{})});
      cursor=cursor.via===undefined?undefined:reachable.get(cursor.via);
    }
    return steps.reverse();
  }
  return new Map(bindings.map(binding=>[binding.id,{
    status:binding.status,
    targets:binding.targets.map(target=>({...target,paths:target.nodes.map(n=>({
      nodeId:n.id,affected:affected.has(n.id),path:pathTo(n.id)
    }))}))
  }]));
}

export function assessContractChange(before,after,contract,baseline,candidate,beforeBindings,afterBindings=beforeBindings) {
  const verification=verifyContract(before,after,contract,baseline,candidate);
  const impact=compare(before,after);
  const a=resolveBindings(before,contract,beforeBindings),b=resolveBindings(after,contract,afterBindings);
  const oldEvidence=evidence(before,impact,a,"before"),newEvidence=evidence(after,impact,b,"after");
  const cases=new Map();
  for(const c of verification.cases) {
    if(!cases.has(c.operation))cases.set(c.operation,[]);
    cases.get(c.operation).push(c);
  }
  const operations=[...cases].map(([id,checks])=>({
    id,caseCount:checks.length,
    failedCases:checks.filter(c=>c.baselineStatus==="failed"||c.candidateStatus==="failed").map(c=>c.id),
    missingCases:checks.filter(c=>c.baselineStatus==="missing"||c.candidateStatus==="missing").map(c=>c.id),
    before:oldEvidence.get(id),after:newEvidence.get(id)
  }));
  const unresolved=operations.filter(o=>o.before.status!=="resolved"||o.after.status!=="resolved").map(o=>o.id);
  return {schema:"gs-code/contract-assessment-v1",
    status:verification.status==="failed"?"failed":verification.status==="incomplete"||unresolved.length?"incomplete":"passed",
    verification,impact,operations,unresolved,
    bindingHashes:{before:hashObject(beforeBindings),after:hashObject(afterBindings)},
    scope:"Declared finite cases; dependency paths are source evidence, not a proof of runtime causation or full coverage."};
}
