// Compose existing component snapshots without introducing another language model.
// A component's logical file namespace is stable across checkout locations.
import {readFileSync,realpathSync} from "node:fs";
import path from "node:path";
import {createSnapshot,hashObject} from "./snapshot.mjs";
import {interfaceFacts,resolveHttpInterfaces} from "./interfaces.mjs";
import {responseChecks} from "./http-shapes.mjs";

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=(xs,key)=>xs.sort((a,b)=>cmp(key(a),key(b)));
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const componentId=x=>typeof x==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(x);
const relativeFile=x=>typeof x==="string"&&x.length&&!x.includes("\\")&&!path.posix.isAbsolute(x)&&
  path.posix.normalize(x)===x&&!x.split("/").includes("..")&&x!==".";
function within(root,filename,observe) {
  const full=observe("gs.realpath",[path.resolve(root,filename)],realpathSync);
  const rel=path.relative(root,full);
  if(rel===".."||rel.startsWith(".."+path.sep)||path.isAbsolute(rel))
    throw new Error("Component manifest resolves outside workspace: "+filename);
  return full;
}
function checkedRoutes(routes,ids) {
  if(routes===undefined)return {};
  if(!obj(routes)||Object.keys(routes).some(k=>!["default","origins"].includes(k)))
    throw new Error("Invalid HTTP deployment binding");
  const out={};
  if(routes.default!==undefined) {
    if(!ids.has(routes.default))throw new Error("Unknown HTTP destination: "+routes.default);
    out.default=routes.default;
  }
  if(routes.origins!==undefined) {
    if(!obj(routes.origins))throw new Error("HTTP origins must be an object");
    const entries=[];
    for(const [key,target] of Object.entries(routes.origins)) {
      let origin;
      try{origin=new URL(key);}catch{throw new Error("Invalid HTTP origin: "+key);}
      if(!["http:","https:"].includes(origin.protocol)||origin.origin!==key||!ids.has(target))
        throw new Error("Invalid HTTP origin binding: "+key);
      entries.push([key,target]);
    }
    out.origins=Object.fromEntries(entries.sort(([a],[b])=>cmp(a,b)));
  }
  return out;
}
function namespace(component,graph) {
  const id=x=>component+":"+x;
  const file=x=>relativeFile(x)?component+"/"+x:component+"/@external/"+hashObject(x);
  const at=x=>({...x,file:file(x.file)});
  const port=x=>id(x);
  const mapNode=n=>({...at(n),id:id(n.id),component,localFile:n.file,
    ...(n.owner===undefined?{}:{owner:id(n.owner)})});
  const mapEdge=e=>({...e,from:id(e.from),to:id(e.to),evidence:e.evidence.map(at)});
  const mapOwned=e=>({...at(e),owner:id(e.owner)});
  const flow=graph.flow?{
    ports:graph.flow.ports.map(p=>({...mapOwned(p),id:port(p.id)})),
    edges:graph.flow.edges.map(mapEdge),
    boundaries:graph.flow.boundaries.map(mapOwned)
  }:null;
  return {
    inputs:graph.inputs.map(i=>({...i,file:file(i.file)})),
    nodes:graph.nodes.map(mapNode),edges:graph.edges.map(mapEdge),
    effects:graph.effects.map(mapOwned),boundaries:graph.boundaries.map(mapOwned),
    diagnostics:graph.diagnostics.map(d=>d.file?{...d,file:file(d.file),component}:{...d,component}),
    flow,coverage:(graph.interfaces?.coverage??[]).map(c=>({...c,component})),
    facts:(graph.interfaces?.facts??[]).map(f=>({
      ...mapOwned(f),component,...(f.responsePort?{responsePort:port(f.responsePort)}:{}),
      ...(f.responseShapes?{responseShapes:{...f.responseShapes,
        objects:f.responseShapes.objects.map(o=>({...o,evidence:at(o.evidence)}))}}:{})
    }))
  };
}
function mergeEdges(edges) {
  const merged=new Map();
  for(const e of edges) {
    const key=JSON.stringify([e.from,e.kind,e.to,e.certainty]);
    const old=merged.get(key);
    if(!old){merged.set(key,{...e,evidence:[...e.evidence]});continue;}
    const seen=new Set(old.evidence.map(x=>JSON.stringify(x)));
    for(const at of e.evidence)if(!seen.has(JSON.stringify(at))) {
      old.evidence.push(at);seen.add(JSON.stringify(at));
    }
  }
  return sorted([...merged.values()],e=>JSON.stringify([e.from,e.kind,e.to,e.certainty]));
}
const sourceOf=f=>Object.fromEntries(["file","start","end","line","column","endLine","endColumn"]
  .filter(k=>f[k]!==undefined).map(k=>[k,f[k]]));
export function analyzeWorkspace(engine,filename,manifest,capturedSources,{immutable=false,arena,identity="legacy",observe=(name,args,read)=>read(...args)}={}) {
  if(manifest?.schema!=="gs-code/workspace-v1"||!Array.isArray(manifest.components)||!manifest.components.length)
    throw new Error("Expected nonempty gs-code/workspace-v1");
  const root=observe("gs.realpath",[path.dirname(filename)],realpathSync);
  const ids=new Set(),paths=new Set();
  for(const c of manifest.components) {
    if(!obj(c)||!componentId(c.id)||!relativeFile(c.manifest)||ids.has(c.id))
      throw new Error("Invalid or duplicate workspace component");
    ids.add(c.id);
  }
  const routes=new Map(),components=[],parts=[];
  for(const c of [...manifest.components].sort((a,b)=>cmp(a.id,b.id))) {
    const full=within(root,c.manifest,observe);
    if(paths.has(full))throw new Error("Component manifest appears twice");
    paths.add(full);
    const config=JSON.parse(observe("gs.manifest",[full,"utf8"],readFileSync));
    if(config.schema!=="gs-code/project-v1")
      throw new Error("Workspace children must be project-v1 manifests");
    if(typeof config.target!=="string"||!config.target||path.isAbsolute(config.target))
      throw new Error("Invalid component analysis target");
    within(root,path.resolve(path.dirname(full),config.target),observe);
    const captured=capturedSources?engine.captureManifest(full):null;
    const graph=captured?captured.graph:engine.analyzeManifest(full);
    if(captured)for(const [file,source] of captured.sources) {
      if(!relativeFile(file))throw new Error("Invalid captured component source: "+file);
      capturedSources.set(c.id+"/"+file,source);
    }
    routes.set(c.id,checkedRoutes(c.http,ids));
    components.push({id:c.id,manifest:c.manifest,producer:graph.producer,
      configHash:graph.configHash,snapshotHash:graph.snapshotHash,
      flowAvailable:!!graph.flow,interfacesAvailable:!!graph.interfaces});
    parts.push(namespace(c.id,graph));
  }
  const collect=k=>parts.flatMap(p=>p[k]);
  const nodes=sorted(collect("nodes"),n=>n.id);
  const interfaces=interfaceFacts(collect("facts"),collect("coverage"));
  interfaces.links=resolveHttpInterfaces(interfaces.facts,routes,interfaces.coverage);
  interfaces.checks=responseChecks(interfaces.facts,interfaces.links);
  const facts=new Map(interfaces.facts.map(f=>[f.id,f]));
  const boundaries=collect("boundaries"),edges=collect("edges");
  const ports=parts.flatMap(p=>p.flow?.ports??[]),flowEdges=parts.flatMap(p=>p.flow?.edges??[]);
  const flowBoundaries=parts.flatMap(p=>p.flow?.boundaries??[]);
  for(const link of interfaces.links) {
    const consumer=facts.get(link.consumer);
    // Candidate edges are retained for all ambiguous matches, and the
    // ambiguity is also visible as an unresolved runtime boundary.
    if(link.status!=="matched")boundaries.push({owner:consumer.owner,kind:"interface-"+link.status,
      detail:link.reason,...sourceOf(consumer)});
    for(const id of link.providers) {
      const provider=facts.get(id),evidence=[sourceOf(consumer),sourceOf(provider)];
      if(consumer.owner!==provider.owner)edges.push({from:consumer.owner,to:provider.owner,
        kind:"http-request",certainty:"candidate",evidence});
      if(consumer.responsePort&&provider.responsePort&&consumer.responsePort!==provider.responsePort)
        flowEdges.push({from:provider.responsePort,to:consumer.responsePort,
          kind:"opaque",certainty:"candidate",evidence});
      flowBoundaries.push({owner:consumer.owner,kind:"http-serialization",
        detail:"Handler result may influence HTTP response; serialization and request field binding are not modeled",
        ...sourceOf(consumer)});
    }
  }
  const configHash=hashObject({components:components.map(({id,manifest,producer,configHash})=>
    ({id,manifest,producer,configHash})),routes:[...routes]});
  const body={schema:"gs-code/graph-v1",compiler:"workspace-v1",configHash,
    producer:{id:"workspace",version:"1",tool:"GS Code component composition",toolVersion:"1"},
    capabilities:[
      {id:"composition",status:"experimental",description:"Namespaced component graphs and source evidence"},
      {id:"http-linking",status:"partial",description:"Candidate HTTP request and response links under explicit deployment bindings"},
      {id:"http-response-shapes",status:"partial",description:"Compare source-derived expected and observed top-level JSON fields"}
    ],
    components,inputs:sorted(collect("inputs"),i=>i.file),nodes,edges:mergeEdges(edges),
    effects:sorted(collect("effects"),e=>JSON.stringify(e)),
    boundaries:sorted(boundaries,b=>JSON.stringify(b)),
    diagnostics:sorted(collect("diagnostics"),d=>JSON.stringify(d)),interfaces,
    ...(ports.length||parts.some(p=>p.flow)?{flow:{schema:"gs-code/flow-v1",
      ports:sorted(ports,p=>p.id),edges:mergeEdges(flowEdges),
      boundaries:sorted(flowBoundaries,b=>JSON.stringify(b))}}:{})
  };
  return createSnapshot(body,{immutable,arena,identity});
}
