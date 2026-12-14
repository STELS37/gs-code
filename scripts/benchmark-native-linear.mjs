import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {readFileSync} from "node:fs";
import {verifyNative} from "../src/native-proof.mjs";
import {verifyNativeState} from "../src/native-state.mjs";

const count=Number(process.argv[2]??160),rounds=Number(process.argv[3]??3);
if(!Number.isSafeInteger(count)||count<4||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive rounds and at least four cases");
let seed=0x6e624eb7;
const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
const coefficients=()=>[random(9)-4,random(9)-4,random(19)-9];
const affine=([a,b,c])=>"(("+a+") * x + ("+b+") * y + ("+c+"))";
const functions=Array.from({length:count},(_,i)=>{
  const a=coefficients(),b=coefficients(),x=affine(a),y=affine(b);
  const bound=10+random(30),guard="x >= -"+bound+" && x <= "+bound+" && y >= -"+bound+" && y <= "+bound;
  const head="fn case"+i+"(x:int,y:int,flag:bool) -> ";
  switch(i%8){
    case 0:return head+"int requires "+guard+" ensures result == "+affine(a.map((v,j)=>v+b[j]))+" = "+x+" + "+y+";";
    case 1:return head+"int requires "+guard+" ensures result == "+x+" = "+x+" + 1;";
    case 2:return head+"int requires "+x+" > "+i+" && "+x+" < "+i+" ensures result >= 0 = "+y+";";
    case 3:return head+"int requires "+guard+" ensures result >= 0 = "+x+" < 0 ? -"+x+" : "+x+";";
    case 4:return head+"bool requires "+guard+" ensures result == (!flag || "+x+" <= "+y+") = flag ? "+x+" <= "+y+" : true;";
    case 5:return head+"int requires "+guard+" && "+x+" <= "+y+" ensures result >= 0 = "+y+" - "+x+";";
    case 6:return head+"int requires "+guard+" ensures result == (flag ? "+x+" : "+y+") = flag ? "+x+" : "+y+";";
    default:return head+"bool requires "+guard+" ensures result = "+x+" >= "+y+";";
  }
}).join("\n");
const wallet=readFileSync(new URL("../examples/native-wallet.gs",import.meta.url),"utf8");
const state=readFileSync(new URL("../examples/native-ledger-state.gs",import.meta.url),"utf8");
const rows=[];
const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
for(let i=0;i<rounds;i++){
  const run=async solver=>{const t=performance.now();const result=await verifyNative(functions,{solver});return {ms:performance.now()-t,result};};
  let native,z3;
  if(i%2){z3=await run("z3");native=await run("native");}else{native=await run("native");z3=await run("z3");}
  let definitive=0;
  for(let j=0;j<count;j++){
    const n=native.result.functions[j],z=z3.result.functions[j];
    assert.equal(n.proofHash,z.proofHash);
    if(n.status!=="unknown"){assert.equal(n.status,z.status,"Differential mismatch "+n.name);definitive++;}
  }
  assert.equal(native.result.externalChecked,0);
  assert.equal(native.result.solverInitialized,false);
  rows.push({nativeMs:native.ms,z3Ms:z3.ms,definitive,unknown:count-definitive});
}
for(const [text,run,property] of [[wallet,verifyNative,"functions"],[state,verifyNativeState,"operations"]]){
  const a=await run(text,{solver:"native"}),b=await run(text,{solver:"z3"});
  assert.equal(a.status,"proven");assert.equal(b.status,"proven");
  assert.equal(a.externalChecked,0);assert.deepEqual(a[property].map(x=>x.status),b[property].map(x=>x.status));
}
console.log(JSON.stringify({cases:count,rounds,definitive:rows[0].definitive,unknown:rows[0].unknown,medianMs:{native:median(rows.map(r=>r.nativeMs)),z3:median(rows.map(r=>r.z3Ms))},medianSpeedup:median(rows.map(r=>r.z3Ms/r.nativeMs)),parity:"All definitive statuses and proof identities match Z3; wallet and state examples proven independently.",scope:"Seeded synthetic linear/Boolean proof obligations; includes compilation and solver initialization; no persistent cache; incomplete integer feasibility may return unknown."},null,2));
