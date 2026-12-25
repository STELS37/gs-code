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
  assert.equal(emitBootstrapTarget(program,target),readFileSync(new URL("../scripts/legacy-archive/generated/native-index-search.mjs",import.meta.url),"utf8"));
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

test("wide source-owned search compacts original ordinals without overwriting future keys",()=>{
  const program=compileNative(source),count=4099,stride=9,
    rows=Array.from({length:count},(_,i)=>[key(i),i]).sort((a,b)=>a[0]<b[0]?-1:1),
    words=rows.flatMap(([key,ordinal])=>{
      const bytes=Buffer.from(key,"hex");
      return [...Array.from({length:8},(_,i)=>BigInt(bytes.readUInt32LE(i*4))),BigInt(ordinal)];
    }),requests=[0n,0n,0n],expected=[];
  const demands=[
    [0,0,count],[count-1,0,count],[2049,0,count],[3500,3498,3502],[2500,2500,2501],
    [100,0,0],[101,100,101],[2001,2000,2004],[2001,0,count]
  ];
  for(const [n,lo,hi] of demands){
    const bytes=Buffer.from(rows[n][0],"hex");
    requests.push(...Array.from({length:8},(_,i)=>BigInt(bytes.readUInt32LE(i*4))),BigInt(lo),BigInt(hi));
    expected.push(n>=lo&&n<hi?BigInt(rows[n][1]+1):0n);
  }
  const before=requests.slice(),out=runNativeProgram(program,"index_lookup_ordinal_compact",
    {requests,rows:words,stride,count:demands.length});
  assert.deepEqual(out.slice(0,3),[1n,12n,BigInt(demands.length*4)]);
  assert.deepEqual(out.slice(3,3+demands.length),expected);
  assert.deepEqual(requests,before);
  assert.deepEqual(runNativeProgram(program,"index_lookup_ordinal_compact",{requests:[0,0,0],rows:words,stride,count:0}),[1n,12n,0n]);
});

test("the reusable ELF and receipt reproduce the exact source-owned bootstrap image",()=>{
  const program=compileNative(source),targets=bootstrapTargets.filter(t=>t.source==="selfhost/index-search.gs"&&t.target.startsWith("linux-"));
  assert.equal(targets.length,2);
  for(const target of targets){
    const file=new URL("../src/"+target.output,import.meta.url),expected=emitBootstrapTarget(program,target);
    if(target.binary)assert.deepEqual(readFileSync(file),expected);
    else assert.equal(readFileSync(file,"utf8"),expected);
  }
});
