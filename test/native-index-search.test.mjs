import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {createNativeIndexSearchWindow} from "../src/native-index-search.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";

const key=n=>createHash("sha256").update("native-index-search:"+n).digest("hex");
const source=readFileSync(new URL("../src/selfhost/index-search.gs",import.meta.url),"utf8");
test("the packed hash search is reproduced from GS source and agrees with mathematical execution",()=>{
  const program=compileNative(source),target=bootstrapTargets.find(row=>row.source==="selfhost/index-search.gs");
  assert.ok(target);
  assert.equal(emitBootstrapTarget(program,target),readFileSync(new URL("../src/generated/native-index-search.mjs",import.meta.url),"utf8"));
  const keys=[key(0),key(1),key(2)].sort(),w=createNativeIndexSearchWindow();
  for(let i=0;i<3;i++)w.bytes.write(keys[i],i*36,32,"hex");
  const query=[keys[2],key(3),keys[0],keys[1]],requests=[];
  for(let i=0;i<query.length;i++){
    const bytes=Buffer.from(query[i],"hex");
    for(let j=0;j<8;j++)requests.push(BigInt(bytes.readUInt32LE(j*4)));
    requests.push(0n,3n,0n);w.set(i,query[i],0,3);
  }
  const rows=Array.from({length:27},(_,i)=>BigInt(w.bytes.readUInt32LE(i*4)));
  const expected=runNativeProgram(program,"index_lookup_batch",{requests,rows,stride:9,count:4});
  w.run(4,36,3);
  for(let i=0;i<query.length;i++){
    assert.equal(w.result(i),expected[i*11+10]===0n?undefined:Number(expected[i*11+10])-1);
    assert.equal(w.result(i),keys.includes(query[i])?keys.indexOf(query[i]):undefined);
  }
});
test("native exact lookup respects every key bit, row stride, candidate range and immutable bytes",()=>{
  const w=createNativeIndexSearchWindow(),keys=Array.from({length:1800},(_,i)=>key(i)).sort();
  for(const stride of [36,44,48,60,164]){
    const n=Math.min(keys.length,Math.floor(65536/stride));
    w.bytes.fill(0x83);
    const prefix="ff".repeat(31);
    const sorted=[...keys.slice(0,n-2),prefix+"fe",prefix+"ff"].sort();
    sorted.forEach((key,i)=>w.bytes.write(key,i*stride,32,"hex"));
    const expected=[];
    for(let i=0;i<256;i++){
      const row=(Math.imul(i+1,2654435761)>>>0)%n;
      const value=i===255?prefix+"fd":i%5===0?key(i+10000):sorted[row];
      const lo=i%3===0?row:0,hi=i%3===0?row+1:n;
      w.set(i,value,lo,hi);
      const at=sorted.indexOf(value);expected.push(at>=lo&&at<hi?at:undefined);
    }
    const before=Buffer.from(w.bytes);
    w.run(256,stride,n);
    assert.deepEqual(Array.from({length:256},(_,i)=>w.result(i)),expected);
    assert.deepEqual(w.bytes,before);
    w.set(0,sorted[0],0,0);w.run(1,stride,n);assert.equal(w.result(0),undefined);
    w.set(0,sorted[0],0,n+1);w.run(1,stride,n);assert.equal(w.result(0),undefined);
  }
});
