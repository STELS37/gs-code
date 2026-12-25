// A local application publication boundary. The immutable version journal
// selects one prepared model and one durable state generation. Proof work
// precedes the synchronous cutover, so accepted requests are never replayed
// into a speculative version or discarded by it.
import {existsSync,readdirSync,rmSync,realpathSync} from "node:fs";
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {openNativeJournal,ensureDirectory} from "./native-journal.mjs";
import {acquireNativeStateIntent} from "./native-state-intent.mjs";
import {prepareNativeApplication} from "./native-application.mjs";
import {prepareNativeStateStoreEvolution} from "./native-state-store.mjs";
import {NativeStateConflictError} from "./native-state.mjs";
import {applicationVersionJournal,applicationSourceValue as sourceValue,initialGeneration,nextGeneration,versionRecord,checkedVersion,lockApplicationGeneration,checkApplicationGenerationBinding,bindApplicationGeneration} from "./native-application-publication.mjs";

const object=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const fail=message=>{throw new Error("GS application host: "+message);};
const stale=message=>{throw new NativeStateConflictError(message);};
const samePin=(a,b)=>a.modelHash===b.modelHash&&a.revision===b.revision&&a.stateHash===b.stateHash&&a.genesisHash===b.genesisHash;

export async function createNativeApplicationHost(options){
  if(typeof options.storePath!=="string"||options.storePath===":memory:")fail("expected durable host directory");
  if(options.stateBackend!==undefined&&options.stateBackend!=="tree")fail("versioned host uses native tree state");
  if(options.startupCheckpoint!==undefined)fail("versioned host recovers from its own publication journal");
  ensureDirectory(path.resolve(options.storePath));
  const root=realpathSync(options.storePath),versions=path.join(root,"versions"),generations=path.join(root,"generations");
  let adoptedGeneration;
  const generationPath=id=>id===adoptedGeneration?root:path.join(generations,"g-"+id);
  const hasGenesis=directory=>existsSync(path.join(directory,"commits","0000000000000000.json"));
  // Only one local coordinator owns the activation and admission boundary.
  // The existing process-identity intent recovers from a dead owner without
  // treating elapsed wall-clock time as proof that an owner is gone.
  const owner=acquireNativeStateIntent(path.join(root,"host-intents"),"collector");
  if(owner.status!=="acquired")stale("Native application host already has a live coordinator");
  const openOptions={resources:options.resources,maxObservationBytes:options.maxObservationBytes,stateBackend:"tree",treeLayout:options.treeLayout};
  const proofOptions={solver:options.solver,proofCacheDir:options.proofCacheDir,proofSpace:options.proofSpace};
  const knownGenerations=new Map(),bindings=new Set();
  function rememberVersion(record){
    if(record.adopted)adoptedGeneration=record.generation;
    const prior=knownGenerations.get(record.generation),genesisHash=record.activation.genesisHash;
    if(prior!==undefined&&prior!==genesisHash)fail("generation genesis changed");
    knownGenerations.set(record.generation,genesisHash);
  }
  function ensureGenerationBinding(generation,genesisHash){
    const lock=lockApplicationGeneration(generationPath(generation));
    try{bindApplicationGeneration(lock,root,generation,genesisHash);}
    finally{lock.release();}
  }
  let journal,head,current,active,closed=false,fault,upgrading=false;
  function assertOpen(){
    if(closed)fail("host closed");
    if(fault)throw new Error("Application publication outcome uncertain; reopen the host",{cause:fault});
  }
  function status(){
    assertOpen();
    const {source,...descriptor}=current;
    return {...structuredClone(descriptor),version:head.revision};
  }
  function removeUnpublished(){
    if(!existsSync(generations))return;
    for(const name of readdirSync(generations)){
      const match=/^g-([a-f0-9]{64})$/.exec(name);
      if(match&&!knownGenerations.has(match[1]))rmSync(path.join(generations,name),{recursive:true,force:true});
    }
  }
  try{
    if(hasGenesis(versions)){
      journal=openNativeJournal(versions,applicationVersionJournal);
      current=checkedVersion(journal.takeGenesisPayload(),undefined);head=journal.genesis;
      rememberVersion(current);
      for(let entry=journal.next(head);entry;entry=journal.next(head)){
        current=checkedVersion(entry.payload,current);
        rememberVersion(current);head=journal.cursor(entry);
      }
      // Recover publication bindings before exposing any mutable handle.
      // This also upgrades previously published version journals in place.
      for(const [generation,genesisHash] of knownGenerations)
        ensureGenerationBinding(generation,genesisHash);
      const storePath=generationPath(current.generation);
      if(!hasGenesis(storePath))fail("published state generation missing");
      const prepared=await prepareNativeApplication({model:current.source,...proofOptions});
      active=prepared.open({...openOptions,storePath});
      const actual=active.publicationIdentity(),a=current.activation;
      if(actual.modelHash!==a.modelHash||actual.contractHash!==a.contractHash||actual.genesisHash!==a.genesisHash||
        actual.stateIdentity!==a.stateIdentity||actual.revision<a.revision||
        actual.revision===a.revision&&actual.stateHash!==a.stateHash)fail("published application identity mismatch");
      removeUnpublished();
    }else{
      const adopted=hasGenesis(root);
      if(adopted&&options.initialState!==undefined)fail("existing state is adopted at its committed revision");
      // Do not interpret a damaged publication journal as an empty host.
      const commits=path.join(versions,"commits");
      if(existsSync(commits)&&readdirSync(commits).some(name=>/^\d{16}\.json$/.test(name)))fail("publication history gap");
      removeUnpublished();
      const source=sourceValue(options.model),sourceHash=hashObject(source),
        prepared=await prepareNativeApplication({model:source,...proofOptions});
      let generation=initialGeneration(sourceHash);
      const storePath=adopted?root:generationPath(generation);
      active=prepared.open({...openOptions,storePath,initialState:options.initialState});
      const lock=lockApplicationGeneration(storePath);
      try{
        const activation=active.publicationIdentity();
        if(adopted)generation=initialGeneration(sourceHash,activation.genesisHash);
        current=checkedVersion(versionRecord(source,generation,null,activation,null,adopted),undefined);
        checkApplicationGenerationBinding(lock,root,generation,activation.genesisHash);
        // A crash before the binding leaves the same generation active.
        // Recovery installs the missing binding before any further cutover.
        journal=openNativeJournal(versions,{...applicationVersionJournal,initial:current});
        journal.takeGenesisPayload();head=journal.genesis;rememberVersion(current);
        bindApplicationGeneration(lock,root,generation,activation.genesisHash);
      }finally{lock.release();}
    }
  }catch(error){try{active?.close();}finally{owner.release();}throw error;}
  function bindAuthority(grant){
    assertOpen();
    const captured=structuredClone(grant),binding={grant:captured,client:active.bindAuthority(captured)};
    bindings.add(binding);
    // An already authenticated HTTP client observes the same atomic
    // publication boundary as an unscoped application invocation.
    const client=()=>{assertOpen();return binding.client;};
    return Object.freeze({
      get contract(){return client().contract;},get access(){return client().access;},get proof(){return client().proof;},
      snapshot:()=>client().snapshot(),demand:value=>client().demand(value),
      invoke:(mode,value)=>client().invoke(mode,value)
    });
  }
  async function upgrade(model,{mapping={}}={}){
    assertOpen();
    if(!object(mapping))fail("expected typed evolution mapping");
    mapping=structuredClone(mapping);
    if(upgrading)stale("Native application publication is already being prepared");
    const source=sourceValue(model),sourceHash=hashObject(source),base=current;
    if(sourceHash===base.sourceHash&&!Object.keys(mapping).length)return {status:"unchanged",...status()};
    upgrading=true;
    let candidate,unpublished,sourceLock,targetLock,publicationAttempted=false;
    try{
      const prepared=await prepareNativeApplication({model:source,...proofOptions});
      const changed=prepared.state.modelHash!==base.activation.modelHash||Object.keys(mapping).length>0;
      const evolution=changed?await prepareNativeStateStoreEvolution(base.source,source,{mapping,...proofOptions}):undefined;
      // No await occurs from the exact current pin to publication. All
      // requests admitted during proof preparation are included in this pin.
      assertOpen();
      if(current.id!==base.id)stale("Native application version changed during preparation");
      const pin=active.publicationIdentity();
      let generation=base.generation,staged;
      if(evolution){
        generation=nextGeneration(sourceHash,base.id,evolution.plan.planHash,pin);
        if(knownGenerations.has(generation))fail("evolution generation already published");
        unpublished=generationPath(generation);
        if(existsSync(unpublished))rmSync(unpublished,{recursive:true,force:true});
        staged=evolution.stage(generationPath(base.generation),unpublished,{
          sourceBackend:"tree",backend:"tree",expectedRevision:pin.revision,expectedStateHash:pin.stateHash,metadataOnly:true});
      }
      // Staging is optimistic across processes. The final source lock
      // excludes independent state writers until the selector CAS and
      // forces a fresh exact-pin check. A competing write is retained in
      // the old generation and causes this stale preparation to abort.
      sourceLock=lockApplicationGeneration(generationPath(base.generation));
      if(!samePin(active.publicationIdentity(),pin))stale("Native application source state changed during staging");
      if(generation!==base.generation)targetLock=lockApplicationGeneration(generationPath(generation));
      candidate=prepared.open({...openOptions,storePath:generationPath(generation)});
      const activation=candidate.publicationIdentity();
      if(staged&&(activation.revision!==staged.target.revision||activation.stateHash!==staged.target.stateHash)||
        !staged&&!samePin(activation,pin))stale("Prepared application state changed");
      const replacements=[...bindings].map(binding=>[binding,candidate.bindAuthority(binding.grant)]);
      if(!samePin(active.publicationIdentity(),pin))stale("Native application source state changed before publication");
      const record=checkedVersion(versionRecord(source,generation,base.id,activation,staged?.origin??null),base);
      if(targetLock)bindApplicationGeneration(targetLock,root,generation,activation.genesisHash);
      publicationAttempted=true;
      let entry;
      try{entry=journal.append(head,record);}
      catch(error){fault=error;throw error;}
      // The durable selector has advanced. All in-process admission,
      // presentation and authority now resolve against this version.
      const previous=active;
      head=journal.cursor(entry);current=record;rememberVersion(record);
      active=candidate;candidate=undefined;
      for(const [binding,client] of replacements)binding.client=client;
      let cleanupWarning;
      try{previous.close();}catch(error){cleanupWarning=String(error.message??error);}
      return {status:"activated",...status(),...(staged?{proof:staged.proof,...(staged.reuse?{reuse:staged.reuse}:{}),
        ...(staged.execution?{evolutionExecution:staged.execution}:{})}:{retainedState:true}),
        ...(cleanupWarning?{cleanupWarning}:{})};
    }finally{
      try{candidate?.close();}
      finally{
        try{targetLock?.release();sourceLock?.release();}
        finally{
          try{if(unpublished&&!publicationAttempted)rmSync(unpublished,{recursive:true,force:true});}
          finally{upgrading=false;}
        }
      }
    }
  }
  return Object.freeze({
    get contract(){assertOpen();return active.contract;},get proof(){assertOpen();return active.proof;},
    version:status,upgrade,bindAuthority,
    publicationIdentity(){assertOpen();return active.publicationIdentity();},
    snapshot(){assertOpen();return active.snapshot();},
    demand(value){assertOpen();return active.demand(value);},
    invoke(mode,value){assertOpen();return active.invoke(mode,value);},
    storageMetrics(){assertOpen();return active.storageMetrics();},
    close(){if(!closed){closed=true;try{active?.close();}finally{owner.release();}}}
  });
}
