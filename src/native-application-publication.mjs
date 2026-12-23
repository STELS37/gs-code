// One durable application selector is shared by the host and every
// state writer, including handles opened before a host adopts the store.
import {readFileSync,realpathSync} from "node:fs";
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {openNativeJournal,publishFile,syncDirectory} from "./native-journal.mjs";
import {acquireNativeStateIntent} from "./native-state-intent.mjs";
import {validateNativeStateEvolutionOrigin,NativeStateConflictError} from "./native-state.mjs";

const schema="gs-code/native-application-version-v1";
export const applicationVersionJournal=Object.freeze({kind:"application-versions",identity:hashObject([schema,"application-versions"])});
const bindingSchema="gs-code/native-application-state-binding-v1";
const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const natural=value=>Number.isSafeInteger(value)&&value>=0;
const object=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const exact=(value,keys)=>object(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const fail=message=>{throw new Error("GS application publication: "+message);};
const conflict=message=>{throw new NativeStateConflictError(message);};
export function applicationSourceValue(value){
  if(typeof value!=="string"&&!object(value))fail("expected GS application source");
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
    fail("invalid version record");
  const {id,...body}=value,a=body.activation;
  if(body.schema!==schema||id!==hashObject(body)||body.sourceHash!==hashObject(body.source)||
    !hash(body.generation)||body.parent!==(previous?.id??null)||
    !exact(a,["modelHash","contractHash","revision","stateHash","stateIdentity","genesisHash"])||
    ![a.modelHash,a.contractHash,a.stateHash,a.genesisHash].every(hash)||!natural(a.revision)||
    !["gs-code/native-state-tree-v1","gs-code/native-state-tree-v2"].includes(a.stateIdentity))fail("invalid version identity");
  applicationSourceValue(body.source);
  if(!previous){
    if(body.origin!==null||body.generation!==initialGeneration(body.sourceHash,adopted?a.genesisHash:undefined)||
      !adopted&&a.revision!==0)fail("invalid initial version");
  }else if(adopted)fail("adoption is an initial publication");
  else if(body.origin!==null){
    const origin=validateNativeStateEvolutionOrigin(body.origin,a.modelHash,a.revision,undefined,
      {stateIdentity:a.stateIdentity,stateHash:a.stateHash});
    if(origin.source.modelHash!==previous.activation.modelHash||origin.source.revision<previous.activation.revision||
      origin.source.stateIdentity!==undefined&&origin.source.stateIdentity!==previous.activation.stateIdentity||
      body.generation!==nextGeneration(body.sourceHash,previous.id,origin.planHash,origin.source))
      fail("invalid evolved version lineage");
  }else if(body.generation!==previous.generation||a.modelHash!==previous.activation.modelHash||
    a.genesisHash!==previous.activation.genesisHash||a.stateIdentity!==previous.activation.stateIdentity||
    a.revision<previous.activation.revision)fail("invalid retained state generation");
  return value;
}
const bindingFile=directory=>path.join(directory,"application-generation.json");
function readBinding(directory){
  let value;
  try{value=JSON.parse(readFileSync(bindingFile(directory),"utf8"));}
  catch(error){if(error.code==="ENOENT")return undefined;throw error;}
  if(!exact(value,["schema","host","generation","genesisHash","id"]))fail("invalid state generation binding");
  const {id,...body}=value;
  if(body.schema!==bindingSchema||![".","../.."].includes(body.host)||!hash(body.generation)||
    !hash(body.genesisHash)||id!==hashObject(body))fail("invalid state generation binding");
  const root=realpathSync(directory),host=realpathSync(path.resolve(root,body.host));
  if(body.host==="."?host!==root:path.join(host,"generations","g-"+body.generation)!==root)
    fail("state generation binding location mismatch");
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
  if(!root||!hash(generation)||!hash(genesisHash))fail("invalid generation publication lock");
  host=realpathSync(host);
  const relative=root===host?".":"../..";
  if(relative!=="."&&root!==path.join(host,"generations","g-"+generation))fail("invalid generation location");
  const body={schema:bindingSchema,host:relative,generation,genesisHash},value={...body,id:hashObject(body)};
  const existing=readBinding(root);
  if(existing&&existing.value.id!==value.id)fail("state generation belongs to a different publication");
  return {root,value,existing};
}
export function checkApplicationGenerationBinding(lock,host,generation,genesisHash){
  generationBinding(lock,host,generation,genesisHash);
}
export function bindApplicationGeneration(lock,host,generation,genesisHash){
  const {root,value,existing}=generationBinding(lock,host,generation,genesisHash);
  if(!existing&&!publishFile(root,bindingFile(root),value)&&readBinding(root)?.value.id!==value.id)
    fail("state generation binding conflict");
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
    if(binding.value.genesisHash!==genesisHash)fail("state generation genesis mismatch");
    publication??=openApplicationPublication(binding.host);
    const {record}=publication.current();
    if(record.generation!==binding.value.generation||record.activation.genesisHash!==genesisHash)
      conflict("Native application generation changed; open the active application version");
  };
}
