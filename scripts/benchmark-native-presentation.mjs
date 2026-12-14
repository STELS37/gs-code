// Compare a full binding scan with indexed sparse presentation updates.
// Both paths consume the same canonical bindings and same committed deltas.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativePresentation} from "../src/native-presentation.mjs";
import {createNativeAppReplica} from "../src/native-app-client.mjs";
import {hashObject} from "../src/snapshot.mjs";
const count=Number(process.argv[2]??10000),rounds=Number(process.argv[3]??1000);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive binding and round counts");
const fields=Array.from({length:count},(_,i)=>({name:"v"+i,type:"int"})),views=[];
const model={fields,operations:[]},presentation=compileNativePresentation(model,{views},undefined);
const contract={fields,views,presentation,modelHash:hashObject(model),contractHash:hashObject([model,presentation])};
const state=Object.fromEntries(fields.map(f=>[f.name,"0"]));
const hashes=Array.from({length:rounds+1},(_,i)=>hashObject(["benchmark revision",i]));
const initial={contractHash:contract.contractHash,modelHash:contract.modelHash,revision:0,stateHash:hashes[0],state,views:{}};
const replica=createNativeAppReplica(contract,initial);
const baseline=new Map(Object.entries(state));
function fullScan(patch){
  const updates=[];
  for(const {binding,targets} of presentation.bindings){
    const key=binding.slice(6);
    if(!Object.hasOwn(patch,key)||baseline.get(key)===patch[key])continue;
    for(const target of targets)updates.push({...target,value:patch[key]});
  }
  for(const [key,value] of Object.entries(patch))baseline.set(key,value);
  return updates;
}
const timed=fn=>{const start=performance.now(),result=fn();return {result,ms:performance.now()-start};};
const samples=[];
for(let i=1;i<=rounds;i++){
  const key=fields[(i*7919)%count].name,value=String(i),patch={[key]:value};
  const delta={status:"applied",contractHash:contract.contractHash,modelHash:contract.modelHash,
    baseRevision:i-1,baseStateHash:hashes[i-1],revision:i,stateHash:hashes[i],delta:{state:patch,views:{}}};
  let full,indexed;
  if(i%2){indexed=timed(()=>replica.applyDelta(delta));full=timed(()=>fullScan(patch));}
  else{full=timed(()=>fullScan(patch));indexed=timed(()=>replica.applyDelta(delta));}
  assert.deepEqual(indexed.result,full.result);
  assert.equal(indexed.result.length,1);
  samples.push({full:full.ms,indexed:indexed.ms});
}
for(const field of fields)assert.equal(replica.value("state."+field.name),baseline.get(field.name));
const median=values=>{const sorted=[...values].sort((a,b)=>a-b),i=Math.floor(sorted.length/2);return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2;};
const full=median(samples.map(s=>s.full)),indexed=median(samples.map(s=>s.indexed));
console.log(JSON.stringify({bindings:count,rounds,visitedBindingKeys:{scan:count,indexed:1},
  medianMs:{scan:full,indexed},medianRatio:full/indexed,
  parity:"Every emitted slot update and final value matched.",
  scope:"Synthetic resident client; sparse single-field deltas; full binding scan versus indexed validation and dispatch. Excludes initial compilation, transport, DOM rendering, database and proof."},null,2));
