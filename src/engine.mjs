import {readFileSync} from "node:fs";
import path from "node:path";
import {createSnapshot,createSnapshotArena,digest,hashObject} from "./snapshot.mjs";
import {analyzeWorkspace} from "./workspace.mjs";
import {recordObservations,observationsMatch} from "./observations.mjs";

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
  function capture(providerId,target,options={},captureSources=false,recorder,incremental,immutable=false,arena,identity="legacy") {
    const provider=registry.get(providerId);
    if(!provider)throw new Error("Unknown analysis provider: "+providerId);
    const data=provider.analyze(path.resolve(target),options,{captureSources,...(recorder?{observe:recorder.observe}:{}),...(incremental?{incremental}:{})});
    const {snapshotHash:discard,sourceTexts,...observations}=data;
    const body={...observations,schema:"gs-code/graph-v1",
      producer:{id:provider.descriptor.id,version:provider.descriptor.version,
        tool:provider.descriptor.tool,toolVersion:data.compiler},
      capabilities:structuredClone(provider.descriptor.capabilities)};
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
  function loadManifest(filename,captureSources,providerCapture,immutable=false,arena,identity="legacy") {
    providerCapture??=((id,target,options,sources)=>capture(id,target,options,sources,undefined,undefined,immutable,arena,identity));
    const manifest=JSON.parse(readFileSync(filename,"utf8"));
    if(manifest.schema==="gs-code/workspace-v1") {
      const sources=captureSources?new Map():undefined;
      const scoped={
        captureManifest:file=>loadManifest(file,true,providerCapture,immutable,arena,identity),
        analyzeManifest:file=>loadManifest(file,false,providerCapture,immutable,arena,identity).graph
      };
      const graph=analyzeWorkspace(scoped,filename,manifest,sources,{immutable,arena,identity});
      return {graph,sources:sources??new Map()};
    }
    if(manifest.schema!=="gs-code/project-v1"||typeof manifest.provider!=="string"||
       typeof manifest.target!=="string")throw new Error("Expected gs-code/project-v1 manifest");
    return providerCapture(manifest.provider,path.resolve(path.dirname(filename),manifest.target),manifest.options??{},captureSources);
  }
  function createCaptureSession({immutableSnapshots=false,identity="legacy"}={}) {
    if(!["legacy","merkle"].includes(identity))throw new Error("Unknown snapshot identity mode");
    // Keep only the previous successful capture's components. Providers which
    // do not advertise complete observations always use the ordinary path.
    let previous=new Map(),lastRoot;
    const arena=immutableSnapshots||identity==="merkle"?createSnapshotArena():undefined;
    return Object.freeze({
      captureManifest(filename) {
        const next=new Map(),analysis={analyzed:0,reused:0,providers:[],providerDetails:[]};
        function incremental(id,target,options,captureSources) {
          const key=hashObject({id,target,options,captureSources});
          const provider=registry.get(id),old=previous.get(key);
          let entry,mode;
          if(provider?.observedInputs===true&&old&&observationsMatch(old.observations)) {
            entry=old;mode="reused";analysis.reused++;
          } else {
            const recorder=provider?.observedInputs===true?recordObservations():undefined;
            let state,details;
            const incremental=recorder&&provider.incrementalState===true?{
              previous:old?.state,
              matchesExcept:except=>observationsMatch(old?.observations,except),
              save(nextState,stats){state=nextState;details=stats;}
            }:undefined;
            const captured=capture(id,target,options,captureSources,recorder,incremental,true,arena,identity);
            const observations=recorder?.finish();
            entry={captured,observations,state:observations?state:undefined};
            if(details)analysis.providerDetails.push({provider:id,...details});
            mode="analyzed";analysis.analyzed++;
          }
          next.set(key,entry);
          analysis.providers.push({provider:id,mode});
          return entry.captured;
        }
        try {
          const result=loadManifest(path.resolve(filename),true,incremental,!!arena,arena,identity);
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
          return {...captured,analysis};
        } catch(error) {
          // Compiler-owned objects may have been mutated during a failed run.
          // Retain immutable graph evidence, but discard private compiler state.
          for(const [key,entry] of previous)previous.set(key,{...entry,state:undefined});
          throw error;
        }
      }
    });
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
