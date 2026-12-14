// Measure identity admission, not compiler extraction. Reuse exact immutable
// records and compare each update to independent cold Merkle and legacy hashes.
import {performance} from "node:perf_hooks";
import assert from "node:assert/strict";
import {createSnapshot,createSnapshotArena,assertSnapshot} from "../src/snapshot.mjs";
import {snapshotMerkleDirectory} from "../src/snapshot-merkle.mjs";

const count=Number(process.argv[2]??250000),rounds=Number(process.argv[3]??3);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(rounds)||rounds<1)
  throw Error("Usage: benchmark-snapshot-merkle.mjs [records] [rounds]");
const body={schema:"gs-code/graph-v1",producer:{id:"benchmark",version:"1"},capabilities:[],
  inputs:[],nodes:Array.from({length:count},(_,i)=>({id:"node:"+String(i).padStart(12,"0"),name:"f"+i,
    category:"function",file:"synthetic.ts",start:i,end:i+1,range:{start:i,end:i+1}})),
  edges:[],effects:[],boundaries:[],diagnostics:[]};
const measure=fn=>{const t=performance.now(),value=fn();return {value,ms:performance.now()-t};};
const arena=createSnapshotArena(),legacyArena=createSnapshotArena();
let a=measure(()=>createSnapshot(body,{identity:"merkle",immutable:true,arena})),
  legacy=measure(()=>createSnapshot(body,{immutable:true,arena:legacyArena}));
const initial={merkleMs:a.ms,legacyMs:legacy.ms,storage:arena.stats(a.value)};
const rows=[];
for(let i=0;i<rounds;i++){
  const nodes=a.value.nodes.slice(),index=Math.floor(count*(i+1)/(rounds+1));
  nodes[index]={...nodes[index],name:"changed"+i};
  const {snapshotHash:discard,...fields}=a.value,updated={...fields,nodes};
  const {snapshotIdentity:scheme,...legacyBody}=updated;
  a=measure(()=>createSnapshot(updated,{immutable:true,arena}));
  legacy=measure(()=>createSnapshot(legacyBody,{immutable:true,arena:legacyArena}));
  const cold=measure(()=>snapshotMerkleDirectory(updated));
  assert.equal(cold.value.root,a.value.snapshotHash);
  assertSnapshot(a.value);assertSnapshot(legacy.value);
  rows.push({merkleMs:a.ms,legacyMs:legacy.ms,coldRootMs:cold.ms,
    storage:arena.stats(a.value),legacyStorage:legacyArena.stats(legacy.value),parity:true});
}
console.log(JSON.stringify({schema:"gs-code/merkle-benchmark-v1",count,rounds,initial,rows},null,2));
