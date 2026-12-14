// Language-neutral, source-provenanced candidate value/control dependence graph.
// Direction is producer -> consumer (opposite of declaration dependency edges).
import {createHash} from "node:crypto";
import {traverse} from "./traversal.mjs";
export const flowPortId=(owner,kind,identity)=>"flow:"+createHash("sha256").update(JSON.stringify([owner,kind,identity])).digest("hex");
const kinds=new Set(["parameter","return","storage","expression","call-result","throw"]);
const edgeKinds=new Set(["value","argument","result","write","read","control","opaque"]);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const key=e=>JSON.stringify([e.from,e.kind,e.to]);
const atValid=a=>a&&typeof a.file==="string"&&Number.isSafeInteger(a.start)&&a.start>=0&&
  Number.isSafeInteger(a.end)&&a.end>=a.start&&Number.isSafeInteger(a.line)&&a.line>0&&
  Number.isSafeInteger(a.column)&&a.column>0;
export function createFlowBuilder() {
  const ports=new Map(),edges=new Map(),boundaries=new Map();
  return {
    port(owner,kind,name,identity,at) {
      const id=flowPortId(owner,kind,identity);
      if(!ports.has(id))ports.set(id,{id,owner,kind,name,...at});
      return id;
    },
    edge(from,to,kind,at) {
      if(!from||!to||from===to)return;
      const e={from,to,kind,certainty:"candidate",evidence:[]};
      const k=key(e);
      if(!edges.has(k))edges.set(k,e);
      const list=edges.get(k).evidence;
      if(!list.some(x=>x.file===at.file&&x.start===at.start&&x.end===at.end))list.push(at);
    },
    boundary(owner,kind,detail,at) {
      const b={owner,kind,detail,...at};
      boundaries.set(JSON.stringify(b),b);
    },
    finish() {
      return {schema:"gs-code/flow-v1",ports:[...ports.values()].sort((a,b)=>cmp(a.id,b.id)),
        edges:[...edges.keys()].sort(cmp).map(k=>edges.get(k)),
        boundaries:[...boundaries.keys()].sort(cmp).map(k=>boundaries.get(k))};
    }
  };
}
export function assertFlow(flow,nodeIds,externalPorts) {
  if(flow===undefined)return;
  if(flow?.schema!=="gs-code/flow-v1"||!["ports","edges","boundaries"].every(k=>Array.isArray(flow[k])))
    throw new Error("Expected gs-code/flow-v1");
  const ports=new Set();
  for(const p of flow.ports) {
    if(typeof p.id!=="string"||ports.has(p.id)||!nodeIds.has(p.owner)||!kinds.has(p.kind)||
       typeof p.name!=="string"||!atValid(p)||
       (p.contentHash!==undefined&&(typeof p.contentHash!=="string"||!/^[a-f0-9]{64}$/.test(p.contentHash))))throw new Error("Invalid or duplicate value-flow port");
    ports.add(p.id);
  }
  const seen=new Set();
  for(const e of flow.edges) {
    if(!(ports.has(e.from)||externalPorts?.has(e.from))||!(ports.has(e.to)||externalPorts?.has(e.to))||e.from===e.to||!edgeKinds.has(e.kind)||
      e.certainty!=="candidate"||!Array.isArray(e.evidence)||!e.evidence.length||
      !e.evidence.every(atValid)||seen.has(key(e)))throw new Error("Invalid value-flow edge");
    seen.add(key(e));
  }
  if(flow.boundaries.some(b=>!nodeIds.has(b.owner)||typeof b.kind!=="string"||
      typeof b.detail!=="string"||!atValid(b)))throw new Error("Invalid value-flow boundary");
}
export function flowImpact(flow,changedFiles) {
  if(!flow)return {status:"unavailable"};
  const files=new Set(changedFiles);
  const seeds=flow.ports.filter(p=>files.has(p.file)).map(p=>p.id);
  const reached=traverse(flow,seeds,"dependencies");
  const affected=flow.ports.filter(p=>reached.has(p.id));
  return {status:"observed",
    affectedFiles:[...new Set(affected.map(p=>p.file))].sort(cmp),
    affectedOwners:[...new Set(affected.map(p=>p.owner))].sort(cmp),
    boundaryCount:flow.boundaries.length,
    scope:"Candidate downstream dependencies in the modeled value-flow graph."};
}
export function flowChanges(before,after) {
  if(!before||!after)return {status:"unavailable"};
  return flowChangesFromRecords(before,after,(graph,ports,edges)=>{
    const ids=new Set(graph.ports.map(p=>p.id));
    const seeds=[...ports.map(p=>p.id),...edges.flatMap(e=>[e.from,e.to])].filter(id=>ids.has(id));
    const reached=traverse(graph,seeds,"dependencies");
    return graph.ports.filter(p=>reached.has(p.id));
  },{before:before.boundaries.length,after:after.boundaries.length});
}
// The same change semantics apply to a complete graph and to an exact
// difference of its immutable physical records. Reachability is supplied
// by the consumer of the corresponding full snapshot, not the delta.
export function flowChangesFromRecords(before,after,downstream,boundaryCounts) {
  const a=new Map(before.edges.map(e=>[key(e),e])),b=new Map(after.edges.map(e=>[key(e),e]));
  const oldPorts=new Map(before.ports.map(p=>[p.id,p])),newPorts=new Map(after.ports.map(p=>[p.id,p]));
  const addedPorts=after.ports.filter(p=>!oldPorts.has(p.id));
  const removedPorts=before.ports.filter(p=>!newPorts.has(p.id));
  const modifiedPorts=after.ports.flatMap(p=>{
    const old=oldPorts.get(p.id);
    return old&&(old.name!==p.name||old.contentHash!==p.contentHash)?[{before:old,after:p}]:[];
  });
  const addedEdges=after.edges.filter(e=>!a.has(key(e)));
  const removedEdges=before.edges.filter(e=>!b.has(key(e)));
  const affected=[...downstream(before,[...removedPorts,...modifiedPorts.map(p=>p.before)],removedEdges),
    ...downstream(after,[...addedPorts,...modifiedPorts.map(p=>p.after)],addedEdges)];
  return {status:"observed",addedPorts,removedPorts,modifiedPorts,addedEdges,removedEdges,
    affectedFiles:[...new Set(affected.map(p=>p.file))].sort(cmp),
    affectedOwners:[...new Set(affected.map(p=>p.owner))].sort(cmp),
    boundaryCounts,
    scope:"Conservative candidate propagation in the modeled old and new value-flow graphs; not a complete behavioral delta."};
}
