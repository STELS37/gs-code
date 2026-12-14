// Immutable source and semantic index for a single analyzed version.
// The resident agent session owns this index; it does not re-read mutable
// source files when serving evidence from a pinned snapshot.
import {assertSnapshot,digest} from "./snapshot.mjs";
import {createTraversalIndex} from "./traversal.mjs";
import {sourceFocus} from "./source-location.mjs";
import {planMigration,previewPinnedMigration,createMigrationWorkspace} from "./migration.mjs";

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const byKey=(xs,key)=>new Map(xs.map(x=>[key(x),x]));
function group(xs,key) {
  const map=new Map();
  for(const x of xs) {
    const k=key(x);
    if(!map.has(k))map.set(k,[]);
    map.get(k).push(x);
  }
  return map;
}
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
export function createAgentIndex({graph,sources=new Map()}) {
  assertSnapshot(graph);
  const nodes=byKey(graph.nodes,n=>n.id),ordered=[...graph.nodes].sort(nodeSort);
  const names=group(ordered,n=>n.name),files=group(ordered,n=>n.file),children=group(ordered,n=>n.owner);
  const sourceHashes=byKey(graph.inputs.filter(i=>i.kind==="source"),i=>i.file);
  const sourceTexts=new Map();
  for(const [file,text] of sources) {
    if(typeof text!=="string"||sourceHashes.get(file)?.hash!==digest(text))
      throw new Error("Invalid captured source: "+file);
    sourceTexts.set(file,text);
  }
  const graphIndex=createTraversalIndex(graph),flowIndex=graph.flow?createTraversalIndex(graph.flow):null;
  const relations=[...new Set(graph.edges.map(e=>e.kind).filter(k=>k!=="contains"))];
  const ports=byKey(graph.flow?.ports??[],p=>p.id),ownerPorts=group([...ports.values()],p=>p.owner);
  const effects=group(graph.effects,e=>e.owner),boundaries=group(graph.boundaries,e=>e.owner);
  const flowBoundaries=group(graph.flow?.boundaries??[],e=>e.owner);
  const facts=byKey(graph.interfaces?.facts??[],f=>f.id),ownerFacts=group([...facts.values()],f=>f.owner);
  const factLinks=new Map(),factChecks=new Map();
  for(const l of graph.interfaces?.links??[])for(const id of [l.consumer,...l.providers]) {
    if(!factLinks.has(id))factLinks.set(id,[]);
    factLinks.get(id).push(l);
  }
  for(const c of graph.interfaces?.checks??[])for(const id of [c.consumer,c.provider]) {
    if(!factChecks.has(id))factChecks.set(id,[]);
    factChecks.get(id).push(c);
  }
  const node=id=>{
    const found=nodes.get(id);
    if(!found)throw new Error("Node absent from pinned snapshot: "+id);
    return found;
  };
  function readSource({file,start=0,end,maxChars=4000}) {
    if(!sourceTexts.has(file))throw new Error("Source text unavailable in pinned snapshot: "+file);
    const text=sourceTexts.get(file);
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
    return {snapshot:graph.snapshotHash,file,hash:sourceHashes.get(file).hash,start,end:stop,
      requestedEnd,length:text.length,text:text.slice(start,stop),nextStart:stop<requestedEnd?stop:null};
  }
  function find({query="",file,line,column,category,match="exact",offset=0,limit=20,context:contextOptions}) {
    if(typeof query!=="string"||!["exact","prefix","contains"].includes(match))
      throw new Error("Invalid symbol query");
    let candidates=file!==undefined?(files.get(file)??[]):
      query&&match==="exact"?(names.get(query)??[]):ordered;
    if(line!==undefined||column!==undefined) {
      if(typeof file!=="string"||!file)throw new Error("Source position requires a file");
      candidates=sourceFocus(candidates,line,column);
    }
    if(query)candidates=candidates.filter(n=>match==="exact"?n.name===query:
      match==="prefix"?n.name.startsWith(query):n.name.includes(query));
    if(category!==undefined)candidates=candidates.filter(n=>n.category===category);
    const result=page(candidates,offset,limit);
    const items=result.items.map(compactNode);
    const response={snapshot:graph.snapshotHash,query,file,line,column,match,...result,items};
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
    const relatedFacts=[...new Map(seeds.flatMap(id=>ownerFacts.get(id)??[]).map(f=>[f.id,f])).values()];
    const links=[...new Map(relatedFacts.flatMap(f=>factLinks.get(f.id)??[]).map(l=>[l.consumer,l])).values()];
    const checks=[...new Map(relatedFacts.flatMap(f=>factChecks.get(f.id)??[]).map(c=>[c.consumer+":"+c.provider,c])).values()];
    const selectedPorts=seeds.flatMap(id=>ownerPorts.get(id)??[]);
    return {snapshot:graph.snapshotHash,focus:compactNode(focus),scopeTruncated:scope.truncated,
      children:page(children.get(id)??[],0,limit).items.map(compactNode),
      childCount:(children.get(id)??[]).length,dependencies:describe("dependencies"),dependents:describe("dependents"),
      effects:page(seeds.flatMap(id=>effects.get(id)??[]).map(observed),0,limit),
      boundaries:page(seeds.flatMap(id=>[...(boundaries.get(id)??[]),...(flowBoundaries.get(id)??[])]).map(observed),0,limit),
      valuePorts:page(selectedPorts.map(portInfo),0,limit),
      interfaces:{facts:page(relatedFacts.map(f=>({id:f.id,role:f.role,protocol:f.protocol,
        method:f.method,address:clip(f.address),...position(f)})),0,limit),
        links:page(links.map(l=>({consumer:l.consumer,status:l.status,target:l.target,
          providerCount:l.providers.length,providers:l.providers.slice(0,limit)})),0,limit),
        checks:page(checks.map(c=>({consumer:c.consumer,provider:c.provider,status:c.status,
          issueCount:c.issues.length,issues:c.issues.slice(0,limit)})),0,limit)},
      ...(sourceChars&&sourceTexts.has(focus.file)?{source:readSource({
        file:focus.file,start:focus.start,end:focus.end,maxChars:sourceChars})}:{}),
      scope:"Pinned static observations; bounded results and unresolved behavior are not proof of independence."};
  }
  function trace({port,direction="forward",depth=4,limit=30}) {
    budget(depth,limit);
    if(!flowIndex||!ports.has(port))throw new Error("Value-flow port absent from pinned snapshot");
    if(!["forward","backward"].includes(direction))throw new Error("Invalid flow direction");
    const result=flowIndex.walk([port],direction==="forward"?"dependencies":"dependents",
      {maxDepth:depth,maxNodes:limit});
    return {snapshot:graph.snapshotHash,status:"candidate",direction,truncated:result.truncated,
      items:[...result.reached.values()].map(r=>{
        const p=ports.get(r.id);
        return {port:portInfo(p),owner:compactNode(node(p.owner)),distance:r.distance,
          ...(r.edge?{via:r.via,edge:compactEdge(r.edge)}:{})};
      }),projectBoundaryCount:graph.flow.boundaries.length};
  }
  // The migration frontend shares this exact captured source version.
  // Cache the complete inventory at most once per snapshot; file-scoped
  // inventories are built on demand rather than retaining duplicate graphs.
  let migrationInventory;
  let migrationWorkspace;
  const pinnedMigration=()=>migrationWorkspace??=createMigrationWorkspace({graph,sources:sourceTexts});
  function migrationPlan({file,offset=0,limit=20}={}){
    const workspace=pinnedMigration();
    const report=file===undefined?(migrationInventory??=planMigration({graph,sources:sourceTexts},{migrationWorkspace:workspace})):
      planMigration({graph,sources:sourceTexts},{file,migrationWorkspace:workspace});
    const {entries,unavailable,receiptHash,...summary}=report;
    return {...summary,planHash:receiptHash,...page(entries,offset,limit),
      unavailable:page(unavailable,offset,limit)};
  }
  function migrationPreview({id,cases}){
    const n=node(id);
    return previewPinnedMigration({node:n,source:sourceTexts.get(n.file),
      sourceHash:sourceHashes.get(n.file)?.hash,snapshot:graph.snapshotHash,migrationWorkspace:pinnedMigration()},{cases});
  }
  return Object.freeze({graph,find,context,trace,readSource,migrationPlan,migrationPreview,sourceCount:sourceTexts.size});
}
