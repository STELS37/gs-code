import {readFileSync} from "node:fs";
import path from "node:path";
import {createSnapshot,createSnapshotArena,digest,hashObject} from "./snapshot.mjs";
import {analyzeWorkspace} from "./workspace.mjs";
import {createObservationEpoch,recordObservations,observationsMatch,portableObservations} from "./observations.mjs";
import {captureImplementation,captureKey,makeCaptureReceipt,bindCaptureReceipt} from "./capture-receipt.mjs";
import {fragmentHeader} from "./fragment-snapshot.mjs";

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
