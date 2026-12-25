import path from "node:path";
import { existsSync, readdirSync, rmSync, realpathSync, readFileSync } from 'node:fs';
import { hashObject } from './snapshot.mjs';
import { openNativeJournal, ensureDirectory, publishFile, syncDirectory } from './native-journal.mjs';
import { acquireNativeStateIntent } from './native-state-intent.mjs';
import { prepareNativeApplication } from './native-application.mjs';
import { prepareNativeStateStoreEvolution } from './native-state-store.mjs';
import { NativeStateConflictError, validateNativeStateEvolutionOrigin } from './native-state.mjs';

// A local application publication boundary. The immutable version journal
// selects one prepared model and one durable state generation. Proof work
// precedes the synchronous cutover, so accepted requests are never replayed
// into a speculative version or discarded by it.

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

// --- Merged from src/native-application-host.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// One durable application selector is shared by the host and every
// state writer, including handles opened before a host adopts the store.

const schema="gs-code/native-application-version-v1";
export const applicationVersionJournal=Object.freeze({kind:"application-versions",identity:hashObject([schema,"application-versions"])});
const bindingSchema="gs-code/native-application-state-binding-v1";
const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const natural=value=>Number.isSafeInteger(value)&&value>=0;
const _r11g1_object=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const exact=(value,keys)=>_r11g1_object(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const _r11g1_fail=message=>{throw new Error("GS application publication: "+message);};
const conflict=message=>{throw new NativeStateConflictError(message);};
export function applicationSourceValue(value){
  if(typeof value!=="string"&&!_r11g1_object(value))_r11g1_fail("expected GS application source");
  return structuredClone(value);
}
export const initialGeneration=(sourceHash,adoptedGenesis)=>hashObject(adoptedGenesis===undefined?
  [schema,"initial",sourceHash]:[schema,"adopted",sourceHash,adoptedGenesis]);
export const nextGeneration=(sourceHash,parent,planHash,pin)=>hashObject([schema,"evolved",sourceHash,parent,planHash,
  {modelHash:pin.modelHash,revision:pin.revision,stateHash:pin.stateHash}]);
export function versionRecord(source,generation,parent,activation,origin,adopted=false){
  const body={schema,source,sourceHash:hashObject(source),generation,parent,activation,origin,...(adopted?{adopted:true}:{})};
  return {...body,id:hashObject(body)};
}
export function checkedVersion(value,previous){
  const adopted=value?.adopted===true;
  if(!exact(value,["schema","source","sourceHash","generation","parent","activation","origin","id",...(adopted?["adopted"]:[])]))
    _r11g1_fail("invalid version record");
  const {id,...body}=value,a=body.activation;
  if(body.schema!==schema||id!==hashObject(body)||body.sourceHash!==hashObject(body.source)||
    !hash(body.generation)||body.parent!==(previous?.id??null)||
    !exact(a,["modelHash","contractHash","revision","stateHash","stateIdentity","genesisHash"])||
    ![a.modelHash,a.contractHash,a.stateHash,a.genesisHash].every(hash)||!natural(a.revision)||
    !["gs-code/native-state-tree-v1","gs-code/native-state-tree-v2"].includes(a.stateIdentity))_r11g1_fail("invalid version identity");
  applicationSourceValue(body.source);
  if(!previous){
    if(body.origin!==null||body.generation!==initialGeneration(body.sourceHash,adopted?a.genesisHash:undefined)||
      !adopted&&a.revision!==0)_r11g1_fail("invalid initial version");
  }else if(adopted)_r11g1_fail("adoption is an initial publication");
  else if(body.origin!==null){
    const origin=validateNativeStateEvolutionOrigin(body.origin,a.modelHash,a.revision,undefined,
      {stateIdentity:a.stateIdentity,stateHash:a.stateHash});
    if(origin.source.modelHash!==previous.activation.modelHash||origin.source.revision<previous.activation.revision||
      origin.source.stateIdentity!==undefined&&origin.source.stateIdentity!==previous.activation.stateIdentity||
      body.generation!==nextGeneration(body.sourceHash,previous.id,origin.planHash,origin.source))
      _r11g1_fail("invalid evolved version lineage");
  }else if(body.generation!==previous.generation||a.modelHash!==previous.activation.modelHash||
    a.genesisHash!==previous.activation.genesisHash||a.stateIdentity!==previous.activation.stateIdentity||
    a.revision<previous.activation.revision)_r11g1_fail("invalid retained state generation");
  return value;
}
const bindingFile=directory=>path.join(directory,"application-generation.json");
function readBinding(directory){
  let value;
  try{value=JSON.parse(readFileSync(bindingFile(directory),"utf8"));}
  catch(error){if(error.code==="ENOENT")return undefined;throw error;}
  if(!exact(value,["schema","host","generation","genesisHash","id"]))_r11g1_fail("invalid state generation binding");
  const {id,...body}=value;
  if(body.schema!==bindingSchema||![".","../.."].includes(body.host)||!hash(body.generation)||
    !hash(body.genesisHash)||id!==hashObject(body))_r11g1_fail("invalid state generation binding");
  const root=realpathSync(directory),host=realpathSync(path.resolve(root,body.host));
  if(body.host==="."?host!==root:path.join(host,"generations","g-"+body.generation)!==root)
    _r11g1_fail("state generation binding location mismatch");
  return {value,host};
}
// The existing intent rendezvous excludes state publication, maintenance
// and history retirement. Readers can continue observing pinned roots.
const locks=new WeakMap();
export function lockApplicationGeneration(directory){
  const root=realpathSync(directory),intent=acquireNativeStateIntent(path.join(root,"state-intents"),"collector");
  if(intent.status!=="acquired")conflict("Native application generation has a concurrent state writer or maintenance operation");
  const lock=Object.freeze({release(){if(locks.delete(lock))intent.release();}});
  locks.set(lock,root);return lock;
}
function generationBinding(lock,host,generation,genesisHash){
  const root=locks.get(lock);
  if(!root||!hash(generation)||!hash(genesisHash))_r11g1_fail("invalid generation publication lock");
  host=realpathSync(host);
  const relative=root===host?".":"../..";
  if(relative!=="."&&root!==path.join(host,"generations","g-"+generation))_r11g1_fail("invalid generation location");
  const body={schema:bindingSchema,host:relative,generation,genesisHash},value={...body,id:hashObject(body)};
  const existing=readBinding(root);
  if(existing&&existing.value.id!==value.id)_r11g1_fail("state generation belongs to a different publication");
  return {root,value,existing};
}
export function checkApplicationGenerationBinding(lock,host,generation,genesisHash){
  generationBinding(lock,host,generation,genesisHash);
}
export function bindApplicationGeneration(lock,host,generation,genesisHash){
  const {root,value,existing}=generationBinding(lock,host,generation,genesisHash);
  if(!existing&&!publishFile(root,bindingFile(root),value)&&readBinding(root)?.value.id!==value.id)
    _r11g1_fail("state generation binding conflict");
  syncDirectory(root);
}
function immutable(value){
  if(value&&typeof value==="object"&&!Object.isFrozen(value)){
    for(const child of Object.values(value))immutable(child);
    Object.freeze(value);
  }
  return value;
}
// A follower never opens a second publication coordinator. It advances
// through the same authenticated immutable selector as a state writer.
export function openApplicationPublication(directory){
  const root=realpathSync(directory),journal=openNativeJournal(path.join(root,"versions"),applicationVersionJournal);
  let current=immutable(checkedVersion(journal.takeGenesisPayload(),undefined)),head=journal.genesis;
  const adoptedGeneration=current.adopted?current.generation:undefined;
  return Object.freeze({current(){
    for(let entry=journal.next(head);entry;entry=journal.next(head)){
      current=immutable(checkedVersion(entry.payload,current));head=journal.cursor(entry);
    }
    const storePath=current.generation===adoptedGeneration?root:path.join(root,"generations","g-"+current.generation);
    return {record:current,version:head.revision,storePath};
  }});
}
// A missing binding is deliberately not cached: a long-lived standalone
// writer must discover a subsequent in-place adoption. Once bound, the
// immutable selector cursor reads only new version records.
export function createApplicationGenerationGate(directory){
  let binding,publication;
  return function assertWritable(genesisHash){
    if(!binding)binding=readBinding(directory);
    if(!binding)return;
    if(binding.value.genesisHash!==genesisHash)_r11g1_fail("state generation genesis mismatch");
    publication??=openApplicationPublication(binding.host);
    const {record}=publication.current();
    if(record.generation!==binding.value.generation||record.activation.genesisHash!==genesisHash)
      conflict("Native application generation changed; open the active application version");
  };
}
