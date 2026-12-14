// Private measured execution evidence. Use the same native immutable journal
// as Evolution, with a separate local timing domain so opening an inference
// runtime does not load unrelated research programs or portable evidence.
import path from "node:path";
import {hostname} from "node:os";
import {readFileSync,readdirSync} from "node:fs";
import {defaultEvolutionDirectory} from "./native-local-paths.mjs";
import {hashObject,digest} from "./snapshot.mjs";
import {openNativeJournal,NativeJournalConflict} from "./native-journal.mjs";
import {tensorExecutionCaseId,tensorExecutionFamilyId,replayTensorExecutionEvidence} from "./native-tensor-dispatch.mjs";
const schema="gs-code/native-execution-knowledge-v1";
const identity=hashObject(schema);
const fail=m=>{throw Error("GS execution knowledge: "+m);};
const validTime=n=>Number.isSafeInteger(n)&&n>=0;
const validId=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const copy=x=>structuredClone(x);
let environment;
// Conservative cost invalidation: the runtime ABI and its relevant source
// families, the host and local numerical kernel build belong in the key.
// This identity is not a mathematical proof or a weight content hash.
export function nativeExecutionEnvironment(){
  if(environment)return environment;
  const files=readdirSync(new URL("./",import.meta.url)).filter(f=>
    /^native-(tensor(?:-|\.)|language(?:-|\.)|matrix-prefetch\.|layer-pipeline\.|pipeline-feedback\.|physical-cost\.|device-placement\.|execution-knowledge\.|work\.|resources\.|storage-lifetime\.)/.test(f)&&/\.(mjs|c)$/.test(f)).sort();
  return environment=hashObject(["gs-code/execution-environment-v1",hostname(),process.platform,process.arch,
    process.versions.node,process.versions.v8,process.env.UV_THREADPOOL_SIZE??null,
    files.map(f=>[f,digest(readFileSync(new URL(f,import.meta.url)))])]);
}
// Keep only the ranking premises. A selected route is a derived view,
// not a second mutable authority or a duplicate persistent payload.
function normalizeEvidence(input){
  replayTensorExecutionEvidence(input);
  const {key,choices,objective,samples,validationSamples,minGainBps,family,subject}=input.context,
    context={key,choices:[...choices],objective,samples,validationSamples,minGainBps,...(family===undefined?{}:{family,subject})};
  const receipt=r=>({wallNs:r.wallNs,cpuNs:r.cpuNs,...(r.work===undefined?{}:{work:r.work})}),
    rows=a=>a.map(row=>row.map(receipt));
  return {context,measurements:input.measurements===null?null:rows(input.measurements),validation:input.validation===null?null:
    {route:input.validation.route,samples:rows(input.validation.samples)},
    ...(input.guidance?{guidance:{route:input.guidance.route,sources:[...input.guidance.sources],samples:rows(input.guidance.samples)}}:{})};
}
function validate(record){
  if(!record||typeof record!=="object"||!validId(record.id)||!record.body||
    record.body.schema!==schema||!validTime(record.body.recordedAtMs)||record.id!==hashObject(record.body))fail("invalid timing record");
  const b=record.body,evidence=normalizeEvidence(b),decision=replayTensorExecutionEvidence(evidence);
  if(b.key!==tensorExecutionCaseId(evidence.context)||b.previous!==null&&!validId(b.previous)||
    hashObject(b)!==hashObject({schema,key:b.key,...evidence,recordedAtMs:b.recordedAtMs,previous:b.previous}))
    fail("noncanonical timing record");
  return {id:record.id,body:b,decision};
}
export function openNativeExecutionKnowledge(directory,{maxAgeMs=24*60*60*1000,now=Date.now}={}){
  if(!validTime(maxAgeMs)||typeof now!=="function")fail("invalid observation lifetime");
  const journal=openNativeJournal(directory,{kind:"execution-knowledge",identity,initial:{schema},autoCompact:true});
  journal.takeGenesisPayload();
  let head=journal.genesis;
  const latest=new Map(),families=new Map();
  // A small recent frontier per family, derived from the same journal.
  // Only independently explored cases can nominate a related route.
  // Guided results never recursively amplify their donor's evidence.
  const maxFamilyCases=64;
  const expired=r=>{const age=now()-r.recordedAtMs;return age<0||age>=maxAgeMs;};
  function index(key,r){
    if(!r.family)return;
    let entries=families.get(r.family);
    if(entries)entries.delete(key);
    if(r.independent){
      if(!entries){entries=new Set();families.set(r.family,entries);}
      entries.add(key);
      if(entries.size>maxFamilyCases)entries.delete(entries.values().next().value);
    }
    if(entries&&!entries.size)families.delete(r.family);
  }
  function ingest(entry){
    const r=validate(entry.payload),b=r.body,previous=latest.get(b.key);
    if((previous?.id??null)!==b.previous)fail("timing history successor mismatch");
    const value={id:r.id,revision:entry.revision,recordedAtMs:b.recordedAtMs,decision:r.decision,
      family:tensorExecutionFamilyId(b.context),subject:b.context.subject,independent:b.measurements!==null};
    latest.set(b.key,value);index(b.key,value);
    head=journal.cursor(entry);
  }
  function refresh(){
    let changed=false;
    for(let e=journal.next(head);e;e=journal.next(head)){ingest(e);changed=true;}
    if(changed)journal.sync();
  }
  function lookupCurrent(context){
    const r=latest.get(tensorExecutionCaseId(context));
    if(!r)return undefined;
    // Preserve the predecessor identity even if measurements have aged
    // out. A new calibration can replace that observation by CAS.
    return {id:r.id,revision:r.revision,recordedAtMs:r.recordedAtMs,decision:copy(r.decision),expired:expired(r)};
  }
  function lookup(context){refresh();return lookupCurrent(context);}
  function lookupMany(contexts){
    if(!Array.isArray(contexts))fail("expected execution contexts");
    refresh();return contexts.map(lookupCurrent);
  }
  function related(context){
    refresh();
    const family=tensorExecutionFamilyId(context),key=tensorExecutionCaseId(context),entries=families.get(family);
    if(!entries)return undefined;
    const bySubject=new Map();
    for(const k of [...entries].reverse()){
      if(k===key)continue;
      const r=latest.get(k);
      if(!r?.independent||expired(r)||bySubject.has(r.subject))continue;
      bySubject.set(r.subject,r);
    }
    const donors=[...bySubject.values()];
    if(!donors.length)return undefined;
    const route=donors[0].decision.selected;
    // Contradictory measurements are a reason to explore locally,
    // not a reason to cherry-pick a favorable donor.
    if(route===context.choices[0]||!context.choices.includes(route)||donors.some(r=>r.decision.selected!==route))return undefined;
    return {route,sources:donors.slice(0,8).map(r=>r.id),relatedSubjects:donors.length};
  }
  function record(evidence,expectedId){
    const data=normalizeEvidence(evidence),key=tensorExecutionCaseId(data.context),decision=replayTensorExecutionEvidence(data);
    const recordedAtMs=now();if(!validTime(recordedAtMs))fail("invalid observation time");
    for(let attempt=0;attempt<8;attempt++){
      refresh();const prior=latest.get(key);
      if((prior?.id??null)!==(expectedId??null))return {status:"conflict",...(prior?{id:prior.id,revision:prior.revision}:{})};
      const body={schema,key,...data,recordedAtMs,previous:prior?.id??null};
      const r={id:hashObject(body),body};
      let entry;
      try{entry=journal.append(head,r);}
      catch(error){if(error instanceof NativeJournalConflict)continue;throw error;}
      ingest(entry);return {status:"stored",id:r.id,revision:entry.revision,decision:copy(decision)};
    }
    return {status:"conflict"};
  }
  refresh();
  return Object.freeze({lookup,lookupMany,related,record,describe(){refresh();return {schema,revision:head.revision,cases:latest.size,families:families.size,...journal.storage(head.revision)};}});
}
// The default store is opened on the first measured request, never on a
// normal model open. It holds cost receipts only, not inputs or logits.
const configured=new Map();
export function configuredNativeExecutionKnowledge(directory=defaultEvolutionDirectory()){
  const root=path.resolve(directory,"execution-timing");
  let value=configured.get(root);
  if(!value){
    let store;
    const open=()=>store??=openNativeExecutionKnowledge(root);
    value=Object.freeze({lookup:context=>open().lookup(context),lookupMany:contexts=>open().lookupMany(contexts),related:context=>open().related(context),record:(body,prior)=>open().record(body,prior),describe:()=>open().describe()});
    configured.set(root,value);
  }
  return value;
}
