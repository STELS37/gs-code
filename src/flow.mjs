import path from "node:path";
import {assertSnapshot} from "./snapshot.mjs";
import {traverse} from "./traversal.mjs";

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
