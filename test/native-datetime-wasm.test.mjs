import test from "node:test";
import assert from "node:assert/strict";
import {compileNative} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {datetimeSource,datetimeTargets,compileDatetimeWasm} from "../scripts/legacy-archive/build-native-datetime.mjs";
import {httpDates,httpNow,httpInvalid,httpRetryCases,httpYearBoundaryCases} from "./fixtures/native-http-date.mjs";

const program=compileNative(datetimeSource());
const {nativeFunctions:f}=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)));
const artifacts=new Map(datetimeTargets.map(target=>[target.name,{target,artifact:compileDatetimeWasm(target,program)}]));
function session(name){
  const {target,artifact}=artifacts.get(name),memory=new WebAssembly.Memory({initial:2});
  const module=new WebAssembly.Module(artifact.bytes),instance=new WebAssembly.Instance(module,{env:{memory}});
  return {target,artifact,memory,run:instance.exports[target.entry+"$word"]};
}
function check(s,text,scalars=[],capacity=s.target.workspace,base=64){
  const wide=s.target.kind==="safe64",width=wide?8:4,input=Array.from(Buffer.from(text),BigInt);
  const words=wide?new BigInt64Array(s.memory.buffer):new Int32Array(s.memory.buffer);
  words.fill(wide?777n:777);words.fill(wide?0n:0,base/width,base/width+capacity);
  if(s.target.inputRegions)words.set(input.map(v=>wide?v:Number(v)),8192/width);
  const before=Buffer.from(s.memory.buffer).slice();
  const parameters=[capacity,base,...(s.target.inputRegions?[input.length,8192]:[]),
    ...scalars.map((value,i)=>s.artifact.wordSignatures[s.target.entry].parameters[i]==="i64"?BigInt(value):Number(value))];
  const returned=s.run(...parameters),initial=Array(capacity).fill(0n);
  const expected=f[s.target.entry](initial,...(s.target.inputRegions?[input]:[]),...scalars.map(BigInt));
  if(s.target.owned){assert.deepEqual(Array.from(words.slice(base/width,base/width+capacity),BigInt),expected);}
  else assert.equal(BigInt(returned),expected);
  assert.deepEqual(Buffer.from(s.memory.buffer,0,base),before.subarray(0,base));
  assert.deepEqual(Buffer.from(s.memory.buffer,base+capacity*width),before.subarray(base+capacity*width));
}

test("all datetime kernels compile to reproducible Wasm importing only memory",()=>{
  for(const {target,artifact} of artifacts.values()){
    assert.equal(WebAssembly.validate(artifact.bytes),true);
    assert.deepEqual(compileDatetimeWasm(target,program).bytes,artifact.bytes);
    assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(artifact.bytes)),[{module:"env",name:"memory",kind:"memory"}]);
  }
});

test("Wasm timestamp and deadline state matches the same GS semantics including invalid input",()=>{
  for(const name of ["parse","deadline"]){
    const s=session(name),scalars=name==="deadline"?[0n]:[];
    for(const text of ["1970-01-01T00:00:00Z","1969-12-31T23:59:59.9999Z",
      "2000-02-29T12:00:00.123456789001Z","1900-02-29T12:00:00Z","2016-12-31T23:59:60Z",
      "1970-01-01T00:00:00-00:00","1970-01-01T00:00:00+23:59","invalid",""])
      check(s,text,scalars);
    for(let capacity=0;capacity<s.target.workspace;capacity++)check(s,"1970-01-01T00:00:00Z",scalars,capacity);
  }
});

test("Wasm format, exact timespec, civil, retry, lease and daily kernels agree with GS",()=>{
  const format=session("format"),timespec=session("timespec"),civil=session("civil"),retry=session("retry"),lease=session("lease"),daily=session("daily");
  for(const millis of [-62167219200000n,-1n,0n,253402300799999n])check(format,"",[millis]);
  for(const seconds of [-62167219200n,-1n,0n,253402300799n])for(const nanos of [0n,1n,123456789n,999999999n])check(timespec,"",[seconds,nanos]);
  for(const millis of [-1n,0n,1797386400000n])for(const offset of [-1439n,0n,480n,1439n])check(civil,"",[millis,offset]);
  for(const args of [[0n,1000n,60000n],[3n,1000n,60000n],[100n,1n,9007199254740991n],[-1n,1n,10n]])check(retry,"",args);
  for(const args of [[99n,100n,1n],[110n,100n,10n],[110n,100n,-1n]])check(lease,"",args);
  for(const args of [[-1n,0n,0n,0n,0n],[0n,0n,0n,0n,0n],[1797386400000n,480n,10n,0n,0n]])check(daily,"",args);
});

test("Wasm calendar rejects aliased or out-of-memory regions before mutation",()=>{
  const s=session("parse"),words=new Int32Array(s.memory.buffer);words.fill(777);
  const before=Buffer.from(s.memory.buffer).slice();
  for(const args of [[16,0,20,4],[16,0,20,s.memory.buffer.byteLength-4],[16,0xfffffff0,0,0]])
    assert.throws(()=>s.run(...args),WebAssembly.RuntimeError);
  assert.deepEqual(Buffer.from(s.memory.buffer),before);
});

test("exact timespec source formatting validates capacity and retains all nine digits",()=>{
  for(const [seconds,nanos,expected] of [[0n,1n,"1970-01-01T00:00:00.000000001Z"],
    [-1n,999999999n,"1969-12-31T23:59:59.999999999Z"],[1797386400n,123456789n,"2026-12-16T02:00:00.123456789Z"]]){
    const state=f.dt_format_timespec(Array(40).fill(0n),seconds,nanos);
    assert.equal(state[0],1n);assert.equal(state[2],30n);
    assert.equal(String.fromCharCode(...state.slice(8,38).map(Number)),expected);
  }
  for(let size=0;size<38;size++)assert.equal(f.dt_status(f.dt_format_timespec(Array(size).fill(0n),0n,0n)),4n);
  for(const [seconds,nanos] of [[0n,-1n],[0n,1000000000n],[-62167219201n,0n],[253402300800n,0n]])
    assert.equal(f.dt_format_timespec(Array(40).fill(0n),seconds,nanos)[0],3n);
});

test("Wasm HTTP-date and Retry-After kernels share the same GS source and preserve adjacent memory",()=>{
  const parse=session("http-parse"),format=session("http-format"),retry=session("http-retry-after");
  for(const ms of [Date.UTC(1900,0,1),Date.UTC(1994,10,6,8,49,37),httpNow,Date.UTC(2000,1,29),Date.UTC(9999,11,31,23,59,59)]){
    for(const text of httpDates(ms))check(parse,text,[ms]);
    check(format,"",[ms]);
  }
  for(const [text,now] of httpYearBoundaryCases)check(parse,text,[now]);
  for(const text of [...httpInvalid,"Sat, 31 Dec 2016 23:59:60 GMT"])check(parse,text,[httpNow]);
  for(const [text,now,cap] of httpRetryCases)check(retry,text,[now,cap]);
  for(let n=0;n<17;n++)check(retry,"1",[httpNow,60000],n);
  for(let n=0;n<37;n++)check(format,"",[httpNow],n);
  for(const s of [parse,retry]){
    const words=new Int32Array(s.memory.buffer);words.fill(777);
    const before=Buffer.from(s.memory.buffer).slice();
    const scalars=s.target.name==="http-parse"?[BigInt(httpNow)]:[BigInt(httpNow),60000];
    assert.throws(()=>s.run(s.target.workspace,0,29,4,...scalars),WebAssembly.RuntimeError);
    assert.deepEqual(Buffer.from(s.memory.buffer),before);
  }
});
