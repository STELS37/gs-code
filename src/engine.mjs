import path from "node:path";
import { readFileSync, realpathSync } from "node:fs";
import { createSnapshot, createSnapshotArena, digest, hashObject } from "./snapshot.mjs";
import { fragmentHeader } from "./fragment-snapshot.mjs";
import { interfaceFacts, resolveHttpInterfaces, responseChecks } from "./interfaces.mjs";
import {snapshotCollectionPaths, snapshotRecordBlocks} from "./snapshot.mjs";

// Consolidated zero-libc ELF64 (snapshot-fragment-zero-libc/gs_snapshot_fragment.elf) replaces capture-receipt.mjs and workspace.mjs.
const _r4ReceiptSchema="gs-code/capture-receipt-v1";
export const manifestReaders=Object.freeze({"gs.manifest":readFileSync,"gs.realpath":realpathSync});
const _r4KernelFiles=["engine.mjs","snapshot.mjs","snapshot-merkle.mjs","fragment-snapshot.mjs",
  "flow-model.mjs","interfaces.mjs","http-shapes.mjs","traversal.mjs","ordered-records.mjs"];
export function captureImplementation(providers){
  const files=new Set(_r4KernelFiles.map(file=>new URL(file,import.meta.url).href));
  const descriptors=[];
  for(const provider of providers){
    if(!provider.persistentReaders||!Array.isArray(provider.persistentFiles))continue;
    descriptors.push(provider.descriptor);
    for(const file of provider.persistentFiles)files.add(file);
  }
  return hashObject({schema:_r4ReceiptSchema,node:process.version,platform:process.platform,arch:process.arch,
    providers:descriptors,files:[...files].sort().map(file=>[file,digest(readFileSync(new URL(file)))])});
}
export function captureKey(filename,identity){return hashObject({schema:_r4ReceiptSchema,filename,identity});}
export function makeCaptureReceipt({key,implementation,snapshot,manifest,components,project}){
  const root=portableObservations(manifest,manifestReaders);
  if(!root||!components.length||components.some(c=>!c.observations))return null;
  return {schema:_r4ReceiptSchema,key,implementation,snapshot,manifest:root,components,project};
}
export function bindCaptureReceipt(record,{key,implementation,providers}){
  const r=record?.receipt;
  if(r?.schema!==_r4ReceiptSchema||r.key!==key||r.implementation!==implementation||r.snapshot!==record.snapshot||
    !Array.isArray(r.components)||!r.components.length)return null;
  const manifest=restoreObservations(r.manifest,manifestReaders);
  if(!manifest)return null;
  const components=new Map();
  for(const entry of r.components){
    const provider=providers.get(entry.provider);
    if(!provider?.persistentReaders||!Array.isArray(provider.persistentFiles)||
      typeof entry.key!=="string"||components.has(entry.key))return null;
    const observations=restoreObservations(entry.observations,provider.persistentReaders);
    if(!observations)return null;
    components.set(entry.key,{...entry,observations});
  }
  return {snapshot:r.snapshot,manifest,components,project:r.project,
    matches:epoch=>observationsMatch(manifest,undefined,epoch)&&
      [...components.values()].every(c=>observationsMatch(c.observations,undefined,epoch))};
}
const _r4WsCmp=(a,b)=>a<b?-1:a>b?1:0;
const _r4WsSorted=(xs,key)=>xs.sort((a,b)=>_r4WsCmp(key(a),key(b)));
const _r4WsObj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const _r4ComponentId=x=>typeof x==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(x);
const _r4RelativeFile=x=>typeof x==="string"&&x.length&&!x.includes("\\")&&!path.posix.isAbsolute(x)&&
  path.posix.normalize(x)===x&&!x.split("/").includes("..")&&x!==".";
function _r4Within(root,filename,observe) {
  const full=observe("gs.realpath",[path.resolve(root,filename)],realpathSync);
  const rel=path.relative(root,full);
  if(rel===".."||rel.startsWith(".."+path.sep)||path.isAbsolute(rel))
    throw new Error("Component manifest resolves outside workspace: "+filename);
  return full;
}
function _r4CheckedRoutes(routes,ids) {
  if(routes===undefined)return {};
  if(!_r4WsObj(routes)||Object.keys(routes).some(k=>!["default","origins"].includes(k)))
    throw new Error("Invalid HTTP deployment binding");
  const out={};
  if(routes.default!==undefined) {
    if(!ids.has(routes.default))throw new Error("Unknown HTTP destination: "+routes.default);
    out.default=routes.default;
  }
  if(routes.origins!==undefined) {
    if(!_r4WsObj(routes.origins))throw new Error("HTTP origins must be an object");
    const entries=[];
    for(const [key,target] of Object.entries(routes.origins)) {
      let origin;
      try{origin=new URL(key);}catch{throw new Error("Invalid HTTP origin: "+key);}
      if(!["http:","https:"].includes(origin.protocol)||origin.origin!==key||!ids.has(target))
        throw new Error("Invalid HTTP origin binding: "+key);
      entries.push([key,target]);
    }
    out.origins=Object.fromEntries(entries.sort(([a],[b])=>_r4WsCmp(a,b)));
  }
  return out;
}
function _r4Namespace(component,graph) {
  const id=x=>component+":"+x;
  const file=x=>_r4RelativeFile(x)?component+"/"+x:component+"/@external/"+hashObject(x);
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
function _r4MergeEdges(edges) {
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
  return _r4WsSorted([...merged.values()],e=>JSON.stringify([e.from,e.kind,e.to,e.certainty]));
}
const _r4SourceOf=f=>Object.fromEntries(["file","start","end","line","column","endLine","endColumn"]
  .filter(k=>f[k]!==undefined).map(k=>[k,f[k]]));
function analyzeWorkspace(engine,filename,manifest,capturedSources,{immutable=false,arena,identity="legacy",observe=(name,args,read)=>read(...args)}={}) {
  if(manifest?.schema!=="gs-code/workspace-v1"||!Array.isArray(manifest.components)||!manifest.components.length)
    throw new Error("Expected nonempty gs-code/workspace-v1");
  const root=observe("gs.realpath",[path.dirname(filename)],realpathSync);
  const ids=new Set(),paths=new Set();
  for(const c of manifest.components) {
    if(!_r4WsObj(c)||!_r4ComponentId(c.id)||!_r4RelativeFile(c.manifest)||ids.has(c.id))
      throw new Error("Invalid or duplicate workspace component");
    ids.add(c.id);
  }
  const routes=new Map(),components=[],parts=[];
  for(const c of [...manifest.components].sort((a,b)=>_r4WsCmp(a.id,b.id))) {
    const full=_r4Within(root,c.manifest,observe);
    if(paths.has(full))throw new Error("Component manifest appears twice");
    paths.add(full);
    const config=JSON.parse(observe("gs.manifest",[full,"utf8"],readFileSync));
    if(config.schema!=="gs-code/project-v1")
      throw new Error("Workspace children must be project-v1 manifests");
    if(typeof config.target!=="string"||!config.target||path.isAbsolute(config.target))
      throw new Error("Invalid component analysis target");
    _r4Within(root,path.resolve(path.dirname(full),config.target),observe);
    const captured=capturedSources?engine.captureManifest(full):null;
    const graph=captured?captured.graph:engine.analyzeManifest(full);
    if(captured)for(const [file,source] of captured.sources) {
      if(!_r4RelativeFile(file))throw new Error("Invalid captured component source: "+file);
      capturedSources.set(c.id+"/"+file,source);
    }
    routes.set(c.id,_r4CheckedRoutes(c.http,ids));
    components.push({id:c.id,manifest:c.manifest,producer:graph.producer,
      configHash:graph.configHash,snapshotHash:graph.snapshotHash,
      flowAvailable:!!graph.flow,interfacesAvailable:!!graph.interfaces});
    parts.push(_r4Namespace(c.id,graph));
  }
  const collect=k=>parts.flatMap(p=>p[k]);
  const nodes=_r4WsSorted(collect("nodes"),n=>n.id);
  const interfaces=interfaceFacts(collect("facts"),collect("coverage"));
  interfaces.links=resolveHttpInterfaces(interfaces.facts,routes,interfaces.coverage);
  interfaces.checks=responseChecks(interfaces.facts,interfaces.links);
  const facts=new Map(interfaces.facts.map(f=>[f.id,f]));
  const boundaries=collect("boundaries"),edges=collect("edges");
  const ports=parts.flatMap(p=>p.flow?.ports??[]),flowEdges=parts.flatMap(p=>p.flow?.edges??[]);
  const flowBoundaries=parts.flatMap(p=>p.flow?.boundaries??[]);
  for(const link of interfaces.links) {
    const consumer=facts.get(link.consumer);
    if(link.status!=="matched")boundaries.push({owner:consumer.owner,kind:"interface-"+link.status,
      detail:link.reason,..._r4SourceOf(consumer)});
    for(const id of link.providers) {
      const provider=facts.get(id),evidence=[_r4SourceOf(consumer),_r4SourceOf(provider)];
      if(consumer.owner!==provider.owner)edges.push({from:consumer.owner,to:provider.owner,
        kind:"http-request",certainty:"candidate",evidence});
      if(consumer.responsePort&&provider.responsePort&&consumer.responsePort!==provider.responsePort)
        flowEdges.push({from:provider.responsePort,to:consumer.responsePort,
          kind:"opaque",certainty:"candidate",evidence});
      flowBoundaries.push({owner:consumer.owner,kind:"http-serialization",
        detail:"Handler result may influence HTTP response; serialization and request field binding are not modeled",
        ..._r4SourceOf(consumer)});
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
    components,inputs:_r4WsSorted(collect("inputs"),i=>i.file),nodes,edges:_r4MergeEdges(edges),
    effects:_r4WsSorted(collect("effects"),e=>JSON.stringify(e)),
    boundaries:_r4WsSorted(boundaries,b=>JSON.stringify(b)),
    diagnostics:_r4WsSorted(collect("diagnostics"),d=>JSON.stringify(d)),interfaces,
    ...(ports.length||parts.some(p=>p.flow)?{flow:{schema:"gs-code/flow-v1",
      ports:_r4WsSorted(ports,p=>p.id),edges:_r4MergeEdges(flowEdges),
      boundaries:_r4WsSorted(flowBoundaries,b=>JSON.stringify(b))}}:{})
  };
  return createSnapshot(body,{immutable,arena,identity});
}

export function createEngine(providers) {
  const registry=new Map();
  for(const provider of providers) {
    const {id,version,title,capabilities}=provider.descriptor??{};
    if(typeof id!=="string"||!id||typeof version!=="string"||!version||
       typeof title!=="string"||!Array.isArray(capabilities)||
       typeof provider.analyze!=="function"||registry.has(id))
      throw new Error("Invalid or duplicate analysis provider: "+id);
    registry.set(id,provider);
  }
  function providerBody(provider,data,observations){
    return {...observations,schema:"gs-code/graph-v1",
      producer:{id:provider.descriptor.id,version:provider.descriptor.version,
        tool:provider.descriptor.tool,toolVersion:data.compiler},
      capabilities:structuredClone(provider.descriptor.capabilities)};
  }
  function capture(providerId,target,options={},captureSources=false,recorder,incremental,immutable=false,arena,identity="legacy",lexicalCache) {
    const provider=registry.get(providerId);
    if(!provider)throw new Error("Unknown analysis provider: "+providerId);
    if(identity==="fragment"&&!provider.fragmentCapture)throw Error("Provider does not yet support fragment snapshots");
    const data=provider.analyze(path.resolve(target),options,{captureSources,lexicalCache,
      ...(identity==="fragment"?{fragmentMode:"materialized"}:{}),
      ...(recorder?{observe:recorder.observe}:{}),...(incremental?{incremental}:{})});
    const {snapshotHash:discard,sourceTexts,...observations}=data;
    const body=providerBody(provider,data,observations);
    const graph=createSnapshot(body,{immutable,arena,identity});
    const sources=new Map();
    if(captureSources) {
      const inputs=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
      for(const [file,source] of Object.entries(sourceTexts??{})) {
        if(typeof source!=="string"||inputs.get(file)!==digest(source))
          throw new Error("Captured source does not match analyzed input: "+file);
        sources.set(file,source);
      }
    }
    return {graph,sources};
  }
  function loadManifest(filename,captureSources,providerCapture,immutable=false,arena,identity="legacy",observe=(name,args,read)=>read(...args)) {
    providerCapture??=((id,target,options,sources)=>capture(id,target,options,sources,undefined,undefined,immutable,arena,identity));
    const manifest=JSON.parse(observe("gs.manifest",[filename,"utf8"],readFileSync));
    if(manifest.schema==="gs-code/workspace-v1") {
      if(identity==="fragment")throw Error("Fragment composition of workspaces is not implemented yet");
      const sources=captureSources?new Map():undefined;
      const scoped={
        captureManifest:file=>loadManifest(file,true,providerCapture,immutable,arena,identity,observe),
        analyzeManifest:file=>loadManifest(file,false,providerCapture,immutable,arena,identity,observe).graph
      };
      const graph=analyzeWorkspace(scoped,filename,manifest,sources,{immutable,arena,identity,observe});
      return {graph,sources:sources??new Map()};
    }
    if(manifest.schema!=="gs-code/project-v1"||typeof manifest.provider!=="string"||
       typeof manifest.target!=="string")throw new Error("Expected gs-code/project-v1 manifest");
    return providerCapture(manifest.provider,path.resolve(path.dirname(filename),manifest.target),manifest.options??{},captureSources);
  }
  function createCaptureSession({immutableSnapshots=false,identity="legacy",snapshotStore,lexicalCache}={}) {
    if(!["legacy","merkle","fragment"].includes(identity))throw new Error("Unknown snapshot identity mode");
    // Keep only the previous successful capture's components. Providers which
    // do not advertise complete observations always use the ordinary path.
    let previous=new Map(),lastRoot;
    const arena=identity!=="fragment"&&(immutableSnapshots||identity==="merkle")?createSnapshotArena():undefined;
    const implementation=snapshotStore?captureImplementation(registry.values()):undefined;
    let lastReceipt,fragmentResident;
    function captureManifest(filename,durablePrior) {
        const next=new Map(),analysis={analyzed:0,reused:0,providers:[],providerDetails:[]};
        const manifestRecorder=snapshotStore?recordObservations():undefined;
        function incremental(id,target,options,captureSources) {
          const key=hashObject({id,target,options,captureSources});
          const provider=registry.get(id);
          let old=previous.get(key);
          if(!old&&durablePrior?.project?.key===key&&durablePrior.components.has(key)&&provider?.restorePersistentState){
            const restored=durablePrior.components.get(key);
            const state=provider.restorePersistentState(durablePrior.project.state,()=>snapshotStore.open(durablePrior.snapshot));
            if(state)old={observations:restored.observations,state};
          }
          let entry,mode;
          if(provider?.observedInputs===true&&old?.captured&&observationsMatch(old.observations)) {
            entry=old;mode="reused";analysis.reused++;
          } else {
            const recorder=provider?.observedInputs===true?recordObservations():undefined;
            let state,details;
            const incremental=recorder&&provider.incrementalState===true?{
              previous:old?.state,
              matchesExcept:except=>observationsMatch(old?.observations,except),
              save(nextState,stats){state=nextState;details=stats;}
            }:undefined;
            const captured=capture(id,target,options,captureSources,recorder,incremental,true,arena,identity,lexicalCache);
            const observations=recorder?.finish();
            entry={captured,observations,state:observations?state:undefined,provider:id};
            if(details)analysis.providerDetails.push({provider:id,...details});
            mode="analyzed";analysis.analyzed++;
          }
          next.set(key,entry);
          analysis.providers.push({provider:id,mode});
          return entry.captured;
        }
        try {
          const result=loadManifest(path.resolve(filename),true,incremental,!!arena,arena,identity,manifestRecorder?.observe);
          // The resident agent owns an immutable snapshot and can share
          // it directly with the cache. Ordinary public callers retain
          // the mutable defensive-copy contract.
          const captured=immutableSnapshots?{graph:result.graph,sources:new Map(result.sources)}:structuredClone(result);
          previous=next;
          if(arena){
            const stats=arena.stats(result.graph),reusedSnapshot=lastRoot?.deref()===result.graph;
            analysis.snapshotStorage={...stats,reusedSnapshot,...(reusedSnapshot?{
              reusedBlocks:stats.blocks,reusedRecords:stats.records,newBlocks:0,newRecords:0,
              hashedBlocks:0,hashedRecords:0,identityReusedBlocks:stats.blocks,identityReusedRecords:stats.records}: {})};
            lastRoot=new WeakRef(result.graph);
          }
          if(manifestRecorder){
            const components=[...next].map(([key,entry])=>({
              key,provider:entry.provider,
              observations:portableObservations(entry.observations,registry.get(entry.provider)?.persistentReaders??{})
            }));
            let project;
            // A standalone provider root owns its native file identities.
            // Composed workspace records have a different namespace.
            if(result.graph.producer.id!=="workspace"&&next.size===1){
              const [key,entry]=next.entries().next().value;
              const state=registry.get(entry.provider)?.exportPersistentState?.(entry.state);
              if(state)project={key,state};
            }
            lastReceipt=makeCaptureReceipt({key:captureKey(path.resolve(filename),identity),implementation,snapshot:result.graph.snapshotHash,
              manifest:manifestRecorder.finish(),components,project});
          }
          return {...captured,analysis};
        } catch(error) {
          // Compiler-owned objects may have been mutated during a failed run.
          // Retain immutable graph evidence, but discard private compiler state.
          for(const [key,entry] of previous)previous.set(key,{...entry,state:undefined});
          throw error;
        }
    }
    // The directory capture never assembles the global semantic arrays.
    // It publishes only fresh runs and store-owned references.
    function captureFragments(filename,prior,key,record,unreadable,epoch,retryReason){
      const manifestRecorder=recordObservations(epoch),recorder=recordObservations(epoch);
      const manifest=JSON.parse(manifestRecorder.observe("gs.manifest",[filename,"utf8"],readFileSync));
      const id=manifest.provider,provider=registry.get(id);
      if(manifest.schema!=="gs-code/project-v1"||typeof manifest.target!=="string"||!provider?.fragmentCapture)
        throw Error("Fragment capture currently expects a standalone TypeScript project");
      const target=path.resolve(path.dirname(filename),manifest.target),options=manifest.options??{};
      const componentKey=hashObject({id,target,options,captureSources:true});
      const old=prior?.project?.key===componentKey?prior.components.get(componentKey):undefined;
      // A live compiler owner can retain ASTs and lexical layouts while
      // the durable store remains the authority for immutable record runs.
      const resident=old&&fragmentResident?.key===componentKey&&fragmentResident.snapshot===prior.snapshot&&
        fragmentResident.receiptHash===record.receiptHash?fragmentResident.state:undefined;
      let priorAccess=resident?fragmentResident.access:undefined;
      const openPrior=()=>priorAccess??=snapshotStore.open(prior.snapshot);
      const previous=resident??(old?provider.restorePersistentState(prior.project.state,openPrior):undefined);
      // Compiler objects may be mutated even by an unsuccessful analysis.
      // Publish a new resident state only after the durable root succeeds.
      fragmentResident=undefined;
      let state,details;
      let data;
      try{
        data=provider.analyze(target,options,{captureSources:true,fragmentMode:"directory",observe:recorder.observe,lexicalCache,
          incremental:{previous,matchesExcept:except=>observationsMatch(old?.observations,except,epoch),
            ...(epoch?{inherit:except=>recorder.inherit(old?.observations,except),
              dropInherited:()=>recorder.dropInherited()}:{}),
            save(value,stats){state=value;details=stats;}}});
      }catch(error){
        // A compiler exception can leave resident ASTs partially rebound.
        // Re-enter through a completely fresh provider, not old state.
        if(!resident?.program||!epoch)throw error;
        epoch.close();
        return captureFragments(filename,null,key,record,unreadable,undefined,"compiler-reuse-fallback");
      }
      if(epoch&&!epoch.verify()){
        epoch.close();
        return captureFragments(filename,null,key,record,unreadable,undefined,"observation-changed-during-capture");
      }
      const observationStats=epoch?.stats();
      epoch?.close();
      const {fragments,sourceTexts,...observations}=data;
      const header=fragmentHeader(providerBody(provider,data,observations)),sources=new Map(Object.entries(sourceTexts));
      const storage=snapshotStore.saveFragments({header,fragments,sources,previous:priorAccess});
      const entries=portableObservations(recorder.finish(),provider.persistentReaders);
      const portable=provider.exportPersistentState(state);
      const receipt=makeCaptureReceipt({key,implementation,snapshot:storage.snapshot,manifest:manifestRecorder.finish(),
        components:[{key:componentKey,provider:id,observations:entries}],project:portable?{key:componentKey,state:portable}:undefined});
      const saved=receipt?snapshotStore.rememberCapture(key,storage.snapshot,receipt):null;
      const access=snapshotStore.open(storage.snapshot);
      if(saved&&portable&&provider.retainFragmentState?.(state,access))
        fragmentResident={key:componentKey,snapshot:storage.snapshot,receiptHash:saved.hash,state,access};
      return {access,analysis:{analyzed:1,reused:0,
        providers:[{provider:id,mode:"analyzed"}],providerDetails:details?[{provider:id,...details}]:[],
        persistentSnapshot:storage,persistentCapture:{hit:false,reason:prior?"observed-input-changed":
          unreadable?"receipt-unreadable":record?"implementation-or-receipt-changed":"not-cached",
          ...(saved?{receipt:saved}:{}),replayable:!!saved,
          ...(observationStats?{observations:observationStats}:{}),...(retryReason?{retry:retryReason}:{})}}};
    }
    function captureAccess(filename){
      if(!snapshotStore)throw Error("Persistent capture requires a snapshot store");
      filename=path.resolve(filename);
      const key=captureKey(filename,identity);
      let record,unreadable=false;
      try{record=snapshotStore.readCapture(key);}
      catch{unreadable=true;}
      const prior=bindCaptureReceipt(record,{key,implementation,providers:registry});
      // The first use of every input in this capture is always a live
      // read. Only the standalone fragment provider opts into the epoch.
      const epoch=identity==="fragment"?createObservationEpoch():undefined;
      try{
        if(prior?.matches(epoch)){
          if(fragmentResident&&(fragmentResident.snapshot!==prior.snapshot||
            fragmentResident.receiptHash!==record.receiptHash))fragmentResident=undefined;
          const access=snapshotStore.open(prior.snapshot);
          if(access.identity!==identity)throw Error("Persistent capture identity mismatch");
          const providers=[...prior.components.values()].map(c=>({provider:c.provider,mode:"reused"}));
          return {access,analysis:{analyzed:0,reused:providers.length,providers,providerDetails:[],
            persistentCapture:{hit:true,snapshot:prior.snapshot,validatedObservations:prior.manifest.length+
              [...prior.components.values()].reduce((n,c)=>n+c.observations.length,0),
              ...(epoch?{observations:epoch.stats()}:{})}}};
        }
        if(identity==="fragment")return captureFragments(filename,prior,key,record,unreadable,epoch);
        const captured=captureManifest(filename,prior),storage=snapshotStore.save(captured);
        const receipt=lastReceipt?snapshotStore.rememberCapture(key,storage.snapshot,lastReceipt):null;
        return {access:snapshotStore.open(storage.snapshot),analysis:{...captured.analysis,persistentSnapshot:storage,
          persistentCapture:{hit:false,reason:prior?"observed-input-changed":unreadable?"receipt-unreadable":record?"implementation-or-receipt-changed":"not-cached",
            ...(receipt?{receipt}:{}),replayable:!!receipt}}};
      }finally{epoch?.close();}
    }
    // Only reconstructible state is charged to the shared owner. Pinned
    // snapshot views and the durable store have independent lifetimes.
    function residency(){
      const usage={compilerInputs:0,syntaxNodes:0,sourceUtf16Bytes:0,lexicalDeclarations:0,
        semanticRecords:0,estimatedBytes:0};
      const add=state=>{
        for(const key of Object.keys(usage))usage[key]+=state?.residency?.[key]??0;
      };
      if(fragmentResident)add(fragmentResident.state);
      for(const {state,captured,observations} of previous.values()){
        add(state);
        const graph=captured.graph,records=graph.nodes.length+graph.edges.length+graph.effects.length+
          graph.boundaries.length+(graph.flow?.ports.length??0)+(graph.flow?.edges.length??0)+
          (graph.flow?.boundaries.length??0)+(graph.interfaces?.facts.length??0);
        usage.semanticRecords+=records;
        usage.estimatedBytes+=records*320+(observations?.length??0)*256;
        if(!state?.residency)for(const source of captured.sources.values())usage.estimatedBytes+=source.length*2;
      }
      return usage;
    }
    return Object.freeze({captureManifest:filename=>captureManifest(filename),residency,...(snapshotStore?{captureAccess}:{})});
  }
  const api=Object.freeze({
    listProviders:()=>[...registry.values()].map(p=>structuredClone(p.descriptor)).sort((a,b)=>a.id<b.id?-1:1),
    analyze(providerId,target,options={}, {identity="legacy"}={}){
      return capture(providerId,target,options,false,undefined,undefined,false,undefined,identity).graph;
    },
    analyzeManifest(filename,{identity="legacy"}={}){return loadManifest(filename,false,undefined,false,undefined,identity).graph;},
    captureManifest(filename,{identity="legacy",immutableSnapshots=false}={}){
      return loadManifest(filename,true,undefined,immutableSnapshots,undefined,identity);
    },
    createCaptureSession
  });
  return api;
}

// Consolidated R5: observations.mjs
// A provider may opt into reuse by observing every mutable analysis input.
// Record values actually consumed by the analyzer, including negative lookups.

const fingerprint=value=>value===undefined?"undefined":Buffer.isBuffer(value)?"bytes:"+digest(value):
  typeof value==="string"?"text:"+digest(value):"value:"+hashObject(value);

// A capture-scoped read epoch shares exact observed values across receipt
// validation, compiler input admission and repeated host queries. It never
// substitutes metadata or a previous capture's cached value for a read.
// Mutable values are detached before handing them to consumers.
export function createObservationEpoch(){
  const readers=new Map();
  let closed=false,logicalReads=0,physicalReads=0,reusedReads=0,verificationReads=0;
  const detach=value=>Buffer.isBuffer(value)?Buffer.from(value):
    value!==null&&typeof value==="object"?structuredClone(value):value;
  function sample(read,args){
    if(closed)throw Error("Observation epoch closed");
    logicalReads++;
    const key=JSON.stringify(encodeArg(args));
    let entries=readers.get(read);
    if(!entries){entries=new Map();readers.set(read,entries);}
    let entry=entries.get(key);
    if(entry){entry.uses++;reusedReads++;}
    else{
      physicalReads++;
      const value=read(...args);
      entry={read,args:decodeArg(JSON.parse(key)),value:detach(value),hash:fingerprint(value),uses:1};
      entries.set(key,entry);
    }
    return {value:detach(entry.value),hash:entry.hash};
  }
  // A repeated observation must still agree at the publication boundary.
  // A mismatch requests a fresh ordinary capture, never a stale receipt.
  function verify(){
    if(closed)throw Error("Observation epoch closed");
    try{
      for(const entries of readers.values())for(const entry of entries.values())if(entry.uses>1){
        verificationReads++;
        if(fingerprint(entry.read(...entry.args))!==entry.hash)return false;
      }
      return true;
    }catch{return false;}
  }
  return Object.freeze({sample,verify,
    stats:()=>({logicalReads,physicalReads,reusedReads,verificationReads}),
    close(){closed=true;readers.clear();}});
}

export function recordObservations(epoch) {
  const entries=new Map(),inherited=new Set();
  let stable=true;
  return {
    observe(name,args,read) {
      let key,original;
      try{
        const encoded=encodeArg(args);
        key=JSON.stringify([name,encoded]);original=decodeArg(encoded);
      }catch{stable=false;}
      const sampled=epoch&&key!==undefined?epoch.sample(read,args):undefined;
      const value=sampled?sampled.value:read(...args),hash=sampled?sampled.hash:fingerprint(value);
      if(key===undefined)return value;
      const prior=entries.get(key);
      if(prior&&prior.hash!==hash)stable=false;
      inherited.delete(key);
      entries.set(key,{name,args:original,read,hash});
      return value;
    },
    // Inherited resolution decisions have to be re-observed, including
    // negative lookups. Do not admit even one prior row on a failed check.
    inherit(prior,except=()=>false){
      if(!prior)return false;
      const admitted=[];
      try{
        for(const entry of prior){
          if(except(entry))continue;
          const hash=epoch?epoch.sample(entry.read,entry.args).hash:fingerprint(entry.read(...entry.args));
          if(hash!==entry.hash)return false;
          const encoded=encodeArg(entry.args),key=JSON.stringify([entry.name,encoded]);
          const existing=entries.get(key);
          if(existing&&existing.hash!==hash)return false;
          admitted.push([key,{...entry,args:decodeArg(encoded)}]);
        }
      }catch{return false;}
      for(const [key,entry] of admitted)if(!entries.has(key)){
        entries.set(key,entry);inherited.add(key);
      }
      return true;
    },
    dropInherited(){
      for(const key of inherited)entries.delete(key);
      inherited.clear();
    },
    finish() {return stable&&entries.size?[...entries.values()]:null;}
  };
}
export function observationsMatch(entries,except=()=>false,epoch) {
  if(!entries)return false;
  try{return entries.every(entry=>except(entry)||
    (epoch?epoch.sample(entry.read,entry.args).hash:fingerprint(entry.read(...entry.args)))===entry.hash);}
  catch{return false;}
}

// A durable observation is data, not a serialized closure. Undefined
// arguments are distinct from null (notably in compiler host queries).
function encodeArg(value){
  if(value===undefined)return ["undefined"];
  if(Object.is(value,-0))return ["negative-zero"];
  if(value===null||typeof value==="string"||typeof value==="boolean"||
    typeof value==="number"&&Number.isFinite(value))return ["value",value];
  if(Array.isArray(value)){
    if(Object.keys(value).length!==value.length||
      Array.from({length:value.length},(_,i)=>i).some(i=>!Object.hasOwn(value,i)))
      throw Error("Expected dense observation arguments");
    return ["array",value.map(encodeArg)];
  }
  if(value&&typeof value==="object"&&Object.getPrototypeOf(value)===Object.prototype)
    return ["object",Object.keys(value).map(k=>[k,encodeArg(value[k])])];
  throw Error("Unsupported durable observation argument");
}
function decodeArg(encoded){
  if(!Array.isArray(encoded))throw Error("Invalid observation argument");
  const [kind,value]=encoded;
  if(kind==="undefined"&&encoded.length===1)return undefined;
  if(kind==="negative-zero"&&encoded.length===1)return -0;
  if(kind==="value"&&encoded.length===2&&(value===null||typeof value==="string"||typeof value==="boolean"||
    typeof value==="number"&&Number.isFinite(value)))return value;
  if(kind==="array"&&encoded.length===2&&Array.isArray(value))return value.map(decodeArg);
  if(kind==="object"&&encoded.length===2&&Array.isArray(value)){
    const entries=value.map(pair=>{
      if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=="string")throw Error("Invalid observation field");
      return [pair[0],decodeArg(pair[1])];
    });
    if(new Set(entries.map(e=>e[0])).size!==entries.length)throw Error("Duplicate observation field");
    return Object.fromEntries(entries);
  }
  throw Error("Invalid observation argument");
}
export function portableObservations(entries,readers){
  if(!entries?.length)return null;
  try{
    return entries.map(({name,args,hash,read})=>{
      if(!Object.hasOwn(readers,name)||typeof readers[name]!=="function"||readers[name]!==read)
        throw Error("No portable reader for "+name);
      return {name,args:encodeArg(args),hash};
    });
  }catch{return null;}
}
export function restoreObservations(entries,readers){
  if(!Array.isArray(entries)||!entries.length)return null;
  try{
    return entries.map(({name,args,hash})=>{
      if(!Object.hasOwn(readers,name)||typeof readers[name]!=="function"||
        typeof hash!=="string"||! /^(?:undefined|(?:bytes|text|value):[a-f0-9]{64})$/.test(hash))
        throw Error("Invalid durable observation");
      const decoded=decodeArg(args);
      if(!Array.isArray(decoded))throw Error("Expected observation arguments");
      return {name,args:decoded,hash,read:readers[name]};
    });
  }catch{return null;}
}


// --- merged from src/ordered-records.mjs (R7) ---
// Stable merge of already sorted, immutable record runs. Retain only one
// cursor per run instead of constructing a second graph-wide lookup table.
export function mergeOrderedRecordRuns(runs,key,combine){
  const heap=[],result=[];
  const before=(a,b)=>a.key<b.key||a.key===b.key&&a.order<b.order;
  function siftDown(i){
    const value=heap[i];
    while(2*i+1<heap.length){
      let child=2*i+1;
      if(child+1<heap.length&&before(heap[child+1],heap[child]))child++;
      if(!before(heap[child],value))break;
      heap[i]=heap[child];i=child;
    }
    heap[i]=value;
  }
  for(let order=0;order<runs.length;order++){
    const run=runs[order];if(!run.length)continue;
    heap.push({run,index:0,order,key:key(run[0])});
  }
  for(let i=(heap.length>>>1)-1;i>=0;i--)siftDown(i);
  let lastKey;
  while(heap.length){
    const top=heap[0],current=top.run[top.index],currentKey=top.key;
    if(result.length&&lastKey===currentKey){
      if(!combine)throw new Error("Duplicate ordered record "+currentKey);
      result[result.length-1]=combine(result.at(-1),current);
    }else{
      result.push(current);lastKey=currentKey;
    }
    if(++top.index===top.run.length){
      const tail=heap.pop();
      if(!heap.length)break;
      heap[0]=tail;
    }else{
      top.key=key(top.run[top.index]);
      if(top.key<currentKey)throw new Error("Unordered record run");
    }
    siftDown(0);
  }
  return result;
}

// --- merged from src/snapshot-merkle.mjs (R10) ---
// Semantic identity of the existing ordered canonical record blocks.
// Neither legacy snapshot hashes nor physical compression/routing metadata
// participate in this identity. The versioned domain separates it from a
// SHA-256 of the entire legacy JSON stream.

export const snapshotMerkleSchema="gs-code/snapshot-merkle-v1";
const sequenceSchema="gs-code/snapshot-sequence-v1";
const required=["inputs","nodes","edges","effects","boundaries","diagnostics"];
const hashPattern=/^[a-f0-9]{64}$/;
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const at=(v,location)=>location.split(".").reduce((x,k)=>x?.[k],v);
const fail=message=>{throw new Error("GS snapshot Merkle: "+message);};

export function snapshotSemanticHeader(graph){
  const {snapshotHash,...fields}=graph;
  const header={...fields,...(object(fields.flow)?{flow:{...fields.flow}}:{}),
    ...(object(fields.interfaces)?{interfaces:{...fields.interfaces}}:{})};
  for(const name of snapshotCollectionPaths){
    const [parent,child]=name.split(".");
    if(child!==undefined){if(object(header[parent]))delete header[parent][child];}
    else delete header[parent];
  }
  return header;
}
function checkedRef(ref){
  if(!object(ref)||typeof ref.hash!=="string"||!hashPattern.test(ref.hash)||
    !Number.isSafeInteger(ref.count)||ref.count<1||ref.count>512)fail("invalid block reference");
  return {hash:ref.hash,count:ref.count};
}

// Only directory metadata is read here. The ordered block sequence commits
// to its length, boundaries and each independently verifiable byte object.
export function snapshotMerkleIdentity({header,collections}){
  if(!object(header)||header.schema!=="gs-code/graph-v1"||Object.hasOwn(header,"snapshotHash")||
    !object(collections))fail("invalid semantic directory");
  const {snapshotIdentity,...semanticHeader}=header;
  if(snapshotIdentity!==undefined&&snapshotIdentity!==snapshotMerkleSchema)fail("unknown identity scheme");
  for(const name of Object.keys(collections))if(!snapshotCollectionPaths.includes(name))fail("unknown collection "+name);
  for(const name of required)if(!Object.hasOwn(collections,name))fail("missing collection "+name);
  if(header.flow!==undefined){
    if(!object(header.flow)||header.flow.schema!=="gs-code/flow-v1")fail("invalid flow header");
    for(const name of ["flow.ports","flow.edges","flow.boundaries"])
      if(!Object.hasOwn(collections,name))fail("missing collection "+name);
  }
  if(header.interfaces!==undefined&&(!object(header.interfaces)||header.interfaces.schema!=="gs-code/interfaces-v1"||
    !Object.hasOwn(collections,"interfaces.facts")))fail("invalid interface header");
  const sequences=[];
  for(const name of snapshotCollectionPaths){
    if(at(header,name)!==undefined)fail("inline collection "+name);
    if(!Object.hasOwn(collections,name))continue;
    if(name.includes(".")&&!object(header[name.split(".")[0]]))fail("missing collection parent "+name);
    const refs=collections[name];
    if(!Array.isArray(refs))fail("invalid collection "+name);
    const blocks=refs.map(checkedRef);
    const count=blocks.reduce((n,b)=>n+b.count,0);
    if(!Number.isSafeInteger(count))fail("collection count overflow");
    const root=hashObject({schema:sequenceSchema,collection:name,count,blocks});
    sequences.push({collection:name,count,root});
  }
  const manifest={schema:snapshotMerkleSchema,headerHash:hashObject(semanticHeader),sequences};
  return {schema:snapshotMerkleSchema,root:hashObject(manifest),manifest};
}

export function snapshotMerkleDirectory(graph){
  const header=snapshotSemanticHeader(graph),collections={};
  for(const name of snapshotCollectionPaths){
    const records=at(graph,name);
    if(records===undefined)continue;
    if(!Array.isArray(records))fail("invalid collection "+name);
    collections[name]=Array.from(snapshotRecordBlocks(records),block=>({hash:hashObject(block),count:block.length}));
  }
  return {header,collections,...snapshotMerkleIdentity({header,collections})};
}

export function verifySnapshotMerkleBlock(reference,records){
  const {hash,count}=checkedRef(reference);
  if(!Array.isArray(records)||records.length!==count||hashObject(records)!==hash)fail("block fingerprint mismatch");
  return true;
}
