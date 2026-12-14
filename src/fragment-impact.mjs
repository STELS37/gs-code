// Compact, file-owned declaration topology. The ordinal of every node
// and edge is its ordinal in the original immutable semantic record run.
// Positions, types, names and evidence remain in those original blocks.
import {fragmentRecordKey} from "./fragment-snapshot.mjs";
import {createImpactIndex} from "./traversal.mjs";

const schema="gs-code/fragment-impact-topology-v1";
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const fail=m=>{throw Error("GS impact topology: "+m);};

export function fragmentTopology(nodes,edges,externalNodes){
  const ids=nodes.map(n=>n.id),endpoints=[...ids,...externalNodes];
  const index=new Map(endpoints.map((id,i)=>[id,i]));
  const kinds=[...new Set(edges.map(e=>e.kind))].sort(cmp),kindIndex=new Map(kinds.map((kind,i)=>[kind,i]));
  const arcs=[];
  for(const e of edges){
    const from=index.get(e.from),to=index.get(e.to);
    if(from===undefined||to===undefined)fail("missing edge endpoint");
    arcs.push(from,kindIndex.get(e.kind),to);
  }
  return {schema,nodes:ids,fileIds:nodes.filter(n=>n.category==="file").map(n=>n.id),externalNodes:[...externalNodes],kinds,arcs};
}
export function validateFragmentTopology(topology,descriptor,table){
  const {nodes,fileIds,externalNodes,kinds,arcs}=topology??{};
  const ordered=xs=>Array.isArray(xs)&&xs.every((x,i)=>typeof x==="string"&&(i===0||xs[i-1]<x));
  const count=name=>table[name].reduce((n,r)=>n+r.count,0);
  if(topology?.schema!==schema||!ordered(nodes)||!ordered(externalNodes)||!ordered(kinds)||
    !ordered(fileIds)||!fileIds.includes("file:"+descriptor.file)||nodes.length!==count("nodes")||
    fileIds.some(id=>!nodes.includes(id))||
    externalNodes.length!==descriptor.externalNodes.length||
    externalNodes.some((id,i)=>id!==descriptor.externalNodes[i])||
    !Array.isArray(arcs)||arcs.length!==count("edges")*3)
    fail("invalid fragment topology");
  const endpoints=[...nodes,...externalNodes];
  if(new Set(endpoints).size!==endpoints.length)fail("duplicate topology endpoint");
  let previous;
  for(let i=0;i<arcs.length;i+=3){
    const [a,k,b]=[arcs[i],arcs[i+1],arcs[i+2]];
    if(!Number.isSafeInteger(a)||a<0||a>=endpoints.length||
      !Number.isSafeInteger(b)||b<0||b>=endpoints.length||
      !Number.isSafeInteger(k)||k<0||k>=kinds.length)fail("invalid topology arc");
    const key=fragmentRecordKey("edges",{from:endpoints[a],kind:kinds[k],to:endpoints[b]});
    if(previous!==undefined&&key<=previous)fail("unordered topology arcs");
    previous=key;
  }
  return topology;
}
// A local index is shared by content identity across the two versions.
// Adjacency rows are expanded only when a reached declaration needs them.
export function indexFragmentTopology(topology,onExpand){
  let forward,reverse;
  const add=(map,id,entry)=>{
    if(!map.has(id))map.set(id,[]);
    map.get(id).push(entry);
  };
  function expand(){
    if(forward)return;
    forward=new Map();reverse=new Map();
    const endpoints=[...topology.nodes,...topology.externalNodes];
    for(let p=0;p<topology.arcs.length;p+=3){
      const from=endpoints[topology.arcs[p]],kind=topology.kinds[topology.arcs[p+1]],to=endpoints[topology.arcs[p+2]];
      const edge={from,kind,to,key:fragmentRecordKey("edges",{from,kind,to}),ordinal:p/3};
      add(forward,from,{to,edge});add(reverse,to,{to:from,edge});
    }
    onExpand?.();
  }
  return {nodes:topology.nodes,fileIds:topology.fileIds,externalNodes:topology.externalNodes,edgeCount:topology.arcs.length/3,
    neighbors(id,outgoing){expand();return (outgoing?forward:reverse).get(id)??[];}};
}
function locate(blocks,ordinal,read){
  // Block offsets are implicit in the canonical run; only the demanded
  // block is loaded. Most fragments have very few declaration blocks.
  for(const block of blocks){
    if(ordinal<block.count)return read(block)[ordinal];
    ordinal-=block.count;
  }
  fail("record ordinal outside topology");
}
// Exact membership inside a local topology is sorted by original
// declaration identity. Resolve witness ordinals without a second map.
function ordinalOf(ids,id){
  let lo=0,hi=ids.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(ids[mid]<id)lo=mid+1;else hi=mid;}
  return ids[lo]===id?lo:-1;
}
export function createFragmentImpactDomain(fragments,getPart,router,read,absent){
  const byFile=new Map(fragments.map((f,i)=>[f.file,i])),parts=new Map();
  const forward=new Map(),reverse=new Map();
  function part(i){
    if(parts.has(i))return parts.get(i);
    const p=getPart(i);
    for(const id of p.index.nodes)router.remember(id,i);
    parts.set(i,p);return p;
  }
  function ownerOf(id){
    if(absent.has(id))return undefined;
    const i=router.ownerOf(id);
    if(i!==undefined&&ordinalOf(part(i).index.nodes,id)<0)fail("boundary owner does not contain declaration");
    return i;
  }
  function neighbors(id,outgoing){
    const cache=outgoing?forward:reverse;
    if(cache.has(id))return cache.get(id);
    if(ownerOf(id)===undefined)return [];
    const row=[];
    // Every endpoint is either a member of the local file or an exact
    // external reference. Load only local and foreign evidence domains.
    for(const i of router.rows(id)){
      const p=part(i);
      for(const entry of p.index.neighbors(id,outgoing)){
        router.observeEdge(entry.edge,i);
        row.push({to:entry.to,edge:{...entry.edge,table:p.table}});
      }
    }
    row.sort((a,b)=>cmp(a.edge.key,b.edge.key));
    cache.set(id,row);
    return row;
  }
  const fileOf=id=>{
    const i=ownerOf(id);
    return i===undefined?undefined:fragments[i].file;
  };
  const isFile=id=>{
    const i=ownerOf(id);
    return i!==undefined&&part(i).index.fileIds.includes(id);
  };
  const node=id=>{
    const i=ownerOf(id);
    if(i===undefined)return undefined;
    const p=part(i),ordinal=ordinalOf(p.index.nodes,id);
    const r=locate(p.table.nodes,ordinal,read);
    if(r?.id!==id||r.file!==p.file)fail("node ordinal mismatch");
    return structuredClone(r);
  };
  const step=edge=>{
    const r=locate(edge.table.edges,edge.ordinal,read);
    if(r?.from!==edge.from||r?.to!==edge.to||r?.kind!==edge.kind)fail("edge ordinal mismatch");
    return structuredClone({from:r.from,to:r.to,kind:r.kind,certainty:r.certainty,
      ...(r.evidence[0]?{evidence:r.evidence[0]}:{})});
  };
  const impact=createImpactIndex(null,{forward:id=>neighbors(id,true),
    reverse:id=>neighbors(id,false),isFile,step});
  return {files:[...byFile.keys()],hasNode:id=>ownerOf(id)!==undefined,fileOf,node,impact,
    *nodesInFiles(files){
      for(const file of files){
        const i=byFile.get(file);
        if(i!==undefined)yield* part(i).index.nodes;
      }
    }};
}
