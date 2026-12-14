// Canonical file-owned semantic runs. Global ordering is a logical view,
// not a constraint on physical block placement.
import {hashObject,snapshotRecordBlocks} from "./snapshot.mjs";
import {mergeOrderedRecordRuns} from "./ordered-records.mjs";
export const fragmentIdentity="gs-code/snapshot-fragments-v1";
export const fragmentDirectorySchema="gs-code/snapshot-fragment-directory-v1";
export const fragmentCollections=Object.freeze(["nodes","edges","effects","boundaries","flow.ports","flow.edges","flow.boundaries"]);
const hashRE=/^[a-f0-9]{64}$/;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const fail=m=>{throw Error("GS fragment snapshot: "+m);};
const own=e=>({owner:e.owner,kind:e.kind,detail:e.detail,file:e.file,start:e.start,end:e.end,
  line:e.line,column:e.column,endLine:e.endLine,endColumn:e.endColumn});
export const lexicalPort=p=>["parameter","return","storage"].includes(p.kind);
export function fragmentRecordKey(name,r){
  return name==="nodes"||name==="flow.ports"?r.id:
    name==="edges"||name==="flow.edges"?JSON.stringify([r.from,r.kind,r.to]):JSON.stringify(own(r));
}
const mergeEvidence=(a,b)=>{
  const evidence=a.evidence.slice();
  for(const at of b.evidence)if(!evidence.some(p=>p.file===at.file&&p.start===at.start&&p.end===at.end))evidence.push(at);
  return {...a,evidence};
};
export function mergeFragmentRuns(name,runs){
  return mergeOrderedRecordRuns(runs,r=>fragmentRecordKey(name,r),
    name==="flow.edges"?mergeEvidence:name==="flow.boundaries"?(a)=>a:undefined);
}
export function fragmentBindingHash(nodes,ports){
  return hashObject({nodes:[...nodes].sort(cmp),ports:[...ports].sort(cmp)});
}
export function fragmentRecords(fragment){
  return {nodes:fragment.nodes,edges:fragment.edges,effects:fragment.effects,boundaries:fragment.boundaries,
    "flow.ports":fragment.flow.ports,"flow.edges":fragment.flow.edges,"flow.boundaries":fragment.flow.boundaries};
}
// The reference boundary is derived from the actual local records. Only
// lexical declarations and ports may be addressed by another fragment.
export function fragmentBindings(records){
  const nodes=records.nodes.map(n=>n.id),localNodes=new Set(nodes),
    ports=records["flow.ports"].filter(lexicalPort).map(p=>p.id),
    localPorts=new Set(records["flow.ports"].map(p=>p.id));
  const outside=(edges,local)=>[...new Set(edges.flatMap(e=>[e.from,e.to]).filter(id=>!local.has(id)))].sort(cmp);
  return {nodes,ports,bindingHash:fragmentBindingHash(nodes,ports),
    externalNodes:outside(records.edges,localNodes),externalPorts:outside(records["flow.edges"],localPorts)};
}
export function fragmentDescriptor(file,records){
  const collections={};
  for(const name of fragmentCollections){
    if(!Array.isArray(records[name]))fail("missing records "+name);
    collections[name]=Array.from(snapshotRecordBlocks(records[name]),block=>({hash:hashObject(block),count:block.length}));
  }
  const {bindingHash,externalNodes,externalPorts}=fragmentBindings(records);
  return {file,bindingHash,externalNodes,externalPorts,collections};
}
export function fragmentHeader(graph){
  const {snapshotHash,nodes,edges,effects,boundaries,flow,...rest}=graph;
  if(flow?.schema!=="gs-code/flow-v1")fail("expected flow observations");
  const {ports:discardPorts,edges:discardEdges,boundaries:discardBoundaries,...flowHeader}=flow;
  return {...rest,flow:flowHeader,snapshotIdentity:fragmentIdentity};
}
export function fragmentRoot(header,fragments){
  if(header?.schema!=="gs-code/graph-v1"||header.snapshotIdentity!==fragmentIdentity||
    header.producer?.id!=="typescript"||!Array.isArray(header.inputs)||!Array.isArray(header.diagnostics)||
    header.flow?.schema!=="gs-code/flow-v1"||!Array.isArray(header.fragmentOrder))fail("invalid fragment header");
  for(const name of fragmentCollections)if(name.split(".").reduce((v,k)=>v?.[k],header)!==undefined)
    fail("inline fragment records "+name);
  const sourceInputs=header.inputs.filter(i=>i.kind==="source"),sources=new Map(sourceInputs.map(i=>[i.file,i.hash]));
  if(sources.size!==sourceInputs.length||sources.size!==fragments.length||
    header.fragmentOrder.length!==fragments.length||new Set(header.fragmentOrder).size!==fragments.length)
    fail("fragment source membership mismatch");
  const manifest=fragments.map((fragment,i)=>{
    if(fragment.file!==header.fragmentOrder[i]||!sources.has(fragment.file)||!hashRE.test(fragment.bindingHash))
      fail("fragment source identity mismatch");
    const collections={};
    for(const name of fragmentCollections){
      const refs=fragment.collections?.[name];
      if(!Array.isArray(refs))fail("missing fragment collection "+name);
      collections[name]=refs.map(ref=>{
        if(!hashRE.test(ref.hash)||!Number.isSafeInteger(ref.count)||ref.count<1||ref.count>512)fail("invalid block reference");
        return {hash:ref.hash,count:ref.count};
      });
    }
    for(const name of ["externalNodes","externalPorts"]){
      const ids=fragment[name];
      if(!Array.isArray(ids)||ids.some((id,j)=>typeof id!=="string"||j>0&&id<=ids[j-1]))
        fail("invalid fragment reference boundary");
    }
    return {file:fragment.file,bindingHash:fragment.bindingHash,externalNodes:fragment.externalNodes,
      externalPorts:fragment.externalPorts,collections};
  });
  return hashObject({schema:fragmentIdentity,headerHash:hashObject(header),fragments:manifest});
}
export function partitionFragmentGraph(graph){
  const header=fragmentHeader(graph);
  if(!Array.isArray(header.fragmentOrder))fail("missing compiler source order");
  const map=new Map(header.fragmentOrder.map(file=>[file,Object.fromEntries(fragmentCollections.map(name=>[name,[]]))]));
  const add=(file,name,record)=>{
    const records=map.get(file);if(!records)fail("record has no file owner "+file);
    records[name].push(record);
  };
  const order=new Map(header.fragmentOrder.map((f,i)=>[f,i]));
  for(const name of fragmentCollections){
    const records=name.split(".").reduce((v,k)=>v?.[k],graph);
    if(!Array.isArray(records))fail("missing graph collection "+name);
    let previous;
    for(const record of records){
      const key=fragmentRecordKey(name,record);
      if(previous!==undefined&&key<=previous)fail("noncanonical graph record order "+name);
      previous=key;
      if(name==="edges"||name==="flow.edges"){
        const parts=new Map();let prior=-1;
        for(const at of record.evidence){
          const index=order.get(at.file);
          if(index===undefined||index<prior)fail("noncanonical evidence order");
          prior=index;
          if(!parts.has(at.file))parts.set(at.file,[]);
          parts.get(at.file).push(at);
        }
        if(!parts.size||name==="edges"&&parts.size!==1)fail("nonlocal declaration evidence");
        for(const [file,evidence] of parts)add(file,name,parts.size===1?record:{...record,evidence});
      }else add(record.file,name,record);
    }
  }
  return {header,fragments:[...map].map(([file,records])=>({file,records}))};
}
export function snapshotFragmentRoot(graph){
  const {header,fragments}=partitionFragmentGraph(graph);
  return fragmentRoot(header,fragments.map(f=>fragmentDescriptor(f.file,f.records)));
}
