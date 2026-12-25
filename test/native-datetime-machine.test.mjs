import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {compileNative} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {datetimeSource,datetimeTargets,datetimeCompileOptions,buildDatetimeArtifacts} from "../scripts/legacy-archive/build-native-datetime.mjs";
import {httpDates,httpNow,httpInvalid,httpRetryCases,httpYearBoundaryCases} from "./fixtures/native-http-date.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const program=compileNative(datetimeSource());
const {nativeFunctions:f}=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)));
const target=name=>datetimeTargets.find(t=>t.name===name);
let directory,bundle,resident;
before(()=>{
  if(!linux)return;
  directory=mkdtempSync(join(tmpdir(),"gs-datetime-machine-"));
  bundle=buildDatetimeArtifacts(join(directory,"one"));
  resident=buildDatetimeArtifacts(join(directory,"resident"),{residentCapacity:65536});
});
after(()=>{if(directory)rmSync(directory,{recursive:true,force:true});});
function request(name,{text="",scalars=[],workspace=target(name).workspace}={}){
  const t=target(name),data=Buffer.from(text,"utf8"),regions=t.inputRegions?[data]:[];
  const header=Buffer.alloc(8*(1+regions.length+scalars.length));header.writeBigUInt64LE(BigInt(workspace));
  regions.forEach((r,i)=>header.writeBigUInt64LE(BigInt(r.length),8*(1+i)));
  scalars.forEach((v,i)=>header.writeBigInt64LE(BigInt(v),8*(1+regions.length+i)));
  const payload=regions.map(r=>{const b=Buffer.alloc(r.length*4);r.forEach((v,i)=>b.writeInt32LE(v,i*4));return b;});
  return Buffer.concat([header,...(!t.owned?[Buffer.alloc(workspace*4)]:[]),...payload]);
}
function run(name,bytes,mode="one"){
  const r=spawnSync(join(directory,mode,"gs-datetime-"+name+".elf"),[],{
    input:bytes,env:{PATH:"",TZ:"Pacific/Honolulu"},timeout:60000,maxBuffer:64*1024*1024});
  assert.equal(r.error,undefined,r.error?.message);assert.equal(r.signal,null);
  return r;
}
function frames(bytes){
  const result=[];let at=0;
  while(at<bytes.length){
    assert.ok(at+16<=bytes.length);const status=Number(bytes.readBigUInt64LE(at)),n=Number(bytes.readBigUInt64LE(at+8));at+=16;
    assert.ok(at+n<=bytes.length);result.push({status,bytes:bytes.subarray(at,at+n)});at+=n;
  }
  return result;
}
const cells=bytes=>Array.from({length:bytes.length/4},(_,i)=>BigInt(bytes.readInt32LE(i*4)));

test("GS datetime ELF targets reproduce independently and contain no host runtime",{skip:!linux},()=>{
  assert.equal(bundle.artifacts.length,datetimeTargets.length);assert.equal(resident.artifacts.length,datetimeTargets.length);
  for(const a of bundle.artifacts){
    const image=readFileSync(join(directory,"one",a.file)),t=target(a.name),options=datetimeCompileOptions(t);
    assert.equal(a.runtime.interpreter,false);assert.equal(a.runtime.libc,false);assert.equal(a.runtime.dynamicLinker,false);
    assert.equal(a.verification,"reproduced");assert.equal(createHash("sha256").update(image).digest("hex"),a.sha256);
    assert.deepEqual(compileNativeLinuxExecutable(program,t.entry,options).image,image);
    assert.equal(verifyNativeLinuxExecutable(program,t.entry,image,options).status,"reproduced");
    for(const at of [0,image.length-1]){
      const changed=Buffer.from(image);changed[at]^=1;
      assert.throws(()=>verifyNativeLinuxExecutable(program,t.entry,changed,options));
    }
  }
});

test("native parser and deadline slice preserve GS results across invalid, fractional and offset cases",{skip:!linux},()=>{
  const texts=["1970-01-01T00:00:00Z","1969-12-31T23:59:59.999Z","0000-01-01T00:00:00+23:59",
    "9999-12-31T23:59:59-23:59","2026-12-16T10:00:00+08:00","1900-02-29T00:00:00Z",
    "2000-02-29T23:59:59.123456789012Z","1970-01-01T00:00:00.000000000001Z",
    "2016-12-31T23:59:60Z","2017-01-01T08:59:60+09:00","2000-01-01T12:00:60Z",
    "1970-01-01T00:00:00-00:00","1970-01-01T00:00:00Zabcde","","x","1970-01-01T00:00:00.Z",
    "1970-01-01T00:00:00."+"0".repeat(4095)+"1Z"];
  const now=0n;
  for(const name of ["parse","deadline"]){
    const input=Buffer.concat(texts.map(text=>request(name,{text,scalars:name==="deadline"?[now]:[]})));
    const r=run(name,input,"resident");assert.equal(r.status,0);const results=frames(r.stdout);assert.equal(results.length,texts.length);
    texts.forEach((text,i)=>{
      assert.equal(results[i].status,0,text);const s=Array(target(name).workspace).fill(0n),input=Array.from(Buffer.from(text),BigInt);
      const expected=name==="parse"?f.dt_parse(s,input):f.deadline_evaluate(s,input,now);
      assert.deepEqual(cells(results[i].bytes),expected,text);
    });
  }
  for(let n=0;n<16;n++){
    const r=run("parse",request("parse",{text:texts[0],workspace:n}));assert.equal(r.status,0);
    assert.equal(f.dt_status(cells(r.stdout)),4n);
  }
});

test("native Gregorian calendar covers every day in a complete 400-year cycle",{skip:!linux},t=>{
  const count=146097,start=Date.UTC(2000,0,1),values=Array.from({length:count},(_,i)=>start+i*86400000+(i*7919)%86400000);
  const input=Buffer.concat(values.map(millis=>request("format",{scalars:[millis]})));
  const formatted=run("format",input,"resident");assert.equal(formatted.status,0);
  const results=frames(formatted.stdout);assert.equal(results.length,count);
  const texts=results.map((result,i)=>{
    assert.equal(result.status,0);const text=result.bytes.toString("ascii");assert.equal(text,new Date(values[i]).toISOString());return text;
  });
  const parsed=run("parse",Buffer.concat(texts.map(text=>request("parse",{text}))),"resident");assert.equal(parsed.status,0);
  const recovered=frames(parsed.stdout);assert.equal(recovered.length,count);
  recovered.forEach((result,i)=>{
    assert.equal(result.status,0);const s=cells(result.bytes);assert.equal(s[0],1n);
    assert.equal(s[1]*86400000n+s[2]*1000n+s[3]/1000000n,BigInt(values[i]));
  });
  t.diagnostic("146097 formatted and 146097 parsed dates matched independent Date arithmetic");
});

test("native civil projection is independent of process timezone and handles epoch boundaries",{skip:!linux},()=>{
  for(const millis of [-62167219200000n,-1n,0n,253402300799999n]){
    const r=run("format",request("format",{scalars:[millis]}));assert.equal(r.status,0);
    assert.equal(r.stdout.toString(),new Date(Number(millis)).toISOString());
  }
  const cases=[];
  for(const millis of [-1n,0n,951868799999n])for(const offset of [-1439n,-1n,0n,480n,1439n])cases.push([millis,offset]);
  const r=run("civil",Buffer.concat(cases.map(scalars=>request("civil",{scalars}))),"resident");assert.equal(r.status,0);
  const result=frames(r.stdout);cases.forEach(([millis,offset],i)=>{
    assert.equal(result[i].status,0);assert.deepEqual(cells(result[i].bytes),f.dt_civil(Array(16).fill(0n),millis,offset));
  });
});

test("native retry converges at its cap even for a huge attempt count",{skip:!linux},()=>{
  const cases=[[0n,1000n,60000n],[3n,1000n,60000n],[100n,1000n,60000n],
    [9007199254740991n,1n,9007199254740991n],[9007199254740991n,0n,9007199254740991n],
    [0n,9007199254740991n,1n],[-1n,1000n,60000n]];
  const r=run("retry",Buffer.concat(cases.map(scalars=>request("retry",{scalars}))),"resident");assert.equal(r.status,0);
  const result=frames(r.stdout),expected=[[1n,1000n],[1n,8000n],[1n,60000n],[1n,9007199254740991n],[1n,0n],[1n,1n],[3n,0n]];
  result.forEach((item,i)=>{assert.equal(item.status,0);assert.equal(item.bytes.length,16);assert.deepEqual([item.bytes.readBigInt64LE(),item.bytes.readBigInt64LE(8)],expected[i]);});
  assert.equal(result.length,cases.length);
});

test("native lease and daily scheduling execute the same GS policy",{skip:!linux},()=>{
  for(const scalars of [[99n,100n,1n],[100n,100n,0n],[109n,100n,10n],[110n,100n,10n]]){
    const r=run("lease",request("lease",{scalars}));assert.equal(r.status,0);
    assert.equal(r.stdout.readBigInt64LE(),f.dt_lease_expired(...scalars)?1n:0n);
  }
  for(const scalars of [[0n,0n,0n,0n,0n],[-1n,0n,0n,0n,0n],[1797386400000n,480n,10n,0n,0n]]){
    const r=run("daily",request("daily",{scalars}));assert.equal(r.status,0);
    assert.equal(r.stdout.readBigInt64LE(),f.dt_next_daily(...scalars));
  }
});

test("native stream admission rejects truncation and preserves later resident requests after semantic errors",{skip:!linux},()=>{
  const valid=request("parse",{text:"1970-01-01T00:00:00Z"});
  for(const cut of [1,7,15,valid.length-1]){
    const r=run("parse",valid.subarray(0,cut));assert.equal(r.status,2);assert.equal(r.stdout.length,0);
  }
  const oversized=Buffer.alloc(16);oversized.writeBigUInt64LE(1n<<32n);
  const bad=run("parse",oversized);assert.equal(bad.status,3);assert.equal(bad.stdout.length,0);
  const r=run("format",Buffer.concat([request("format",{scalars:[-62167219200001n]}),request("format",{scalars:[0n]})]),"resident");
  assert.equal(r.status,0);assert.deepEqual(frames(r.stdout).map(x=>[x.status,x.bytes.toString()]),[[3,""],[0,"1970-01-01T00:00:00.000Z"]]);
});

test("native HTTP-date format and parse match independent UTC dates over a Gregorian cycle",{skip:!linux},t=>{
  const count=146097,start=Date.UTC(2000,0,1);
  const values=Array.from({length:count},(_,i)=>start+i*86400000+(i*7919)%86400000);
  const begin=performance.now();
  const formatted=run("http-format",Buffer.concat(values.map(millis=>request("http-format",{scalars:[millis]}))),"resident");
  assert.equal(formatted.status,0);const outputs=frames(formatted.stdout);assert.equal(outputs.length,count);
  const texts=outputs.map((item,i)=>{
    assert.equal(item.status,0);const text=item.bytes.toString("ascii");
    assert.equal(text,new Date(values[i]).toUTCString());return text;
  });
  const middle=performance.now();
  const parsed=run("http-parse",Buffer.concat(texts.map((text,i)=>request("http-parse",{text,scalars:[values[i]]}))),"resident");
  assert.equal(parsed.status,0);const states=frames(parsed.stdout);assert.equal(states.length,count);
  states.forEach((item,i)=>{
    assert.equal(item.status,0);const s=cells(item.bytes);assert.equal(s[0],1n);
    assert.equal(s[1]*86400000n+s[2]*1000n,BigInt(Math.floor(values[i]/1000)*1000));
  });
  t.diagnostic(JSON.stringify({formatCases:count,parseCases:count,formatWallMs:Math.round(middle-begin),parseWallMs:Math.round(performance.now()-middle)}));
});

test("native obsolete HTTP dates, invalid input, leap labels and rolling year boundaries",{skip:!linux},t=>{
  const cases=[];
  for(let y=2000;y<2400;y++)for(let m=0;m<12;m++){
    const ms=Date.UTC(y,m,1+(y+m)%28,8,49,37);
    for(const text of httpDates(ms).slice(1))cases.push([text,ms,ms]);
  }
  cases.push(...httpYearBoundaryCases);
  const r=run("http-parse",Buffer.concat(cases.map(([text,now])=>request("http-parse",{text,scalars:[now]}))),"resident");
  assert.equal(r.status,0);const result=frames(r.stdout);assert.equal(result.length,cases.length);
  result.forEach((item,i)=>{
    const [text,,expected]=cases[i],s=cells(item.bytes);
    assert.equal(item.status,0);assert.equal(s[0],1n,text);
    assert.equal(s[1]*86400000n+s[2]*1000n,BigInt(expected),text);
  });
  const invalid=[...httpInvalid,"Sat, 31 Dec 2016 23:59:60 GMT"];
  const failures=run("http-parse",Buffer.concat(invalid.map(text=>request("http-parse",{text,scalars:[httpNow]}))),"resident");
  assert.equal(failures.status,0);const rejected=frames(failures.stdout);assert.equal(rejected.length,invalid.length);
  rejected.forEach((item,i)=>{
    const text=invalid[i],s=cells(item.bytes);assert.equal(item.status,0);
    if(i===invalid.length-1){assert.equal(s[0],5n);assert.equal(s[9],1n);}
    else{assert.ok(s[0]===2n||s[0]===3n,text);assert.deepEqual(s.slice(1),Array(15).fill(0n),text);}
  });
  for(let n=0;n<16;n++){
    const failure=run("http-parse",request("http-parse",{text:httpDates(httpNow)[0],scalars:[httpNow],workspace:n}));
    assert.equal(failure.status,0);assert.equal(f.dt_status(cells(failure.stdout)),4n);
  }
  const recovery=run("http-format",Buffer.concat([
    request("http-format",{scalars:[Date.UTC(1899,11,31)]}),
    request("http-format",{scalars:[httpNow]}),
    request("http-format",{scalars:[253402300800000n]})
  ]),"resident");
  assert.equal(recovery.status,0);assert.deepEqual(frames(recovery.stdout).map(x=>[x.status,x.bytes.toString()]),[[3,""],[0,httpDates(httpNow)[0]],[3,""]]);
  t.diagnostic(JSON.stringify({obsoleteValidCases:cases.length,invalidAndLeap:invalid.length}));
});

test("native Retry-After computes bounded delays and rejects malformed saturated inputs",{skip:!linux},()=>{
  const r=run("http-retry-after",Buffer.concat(httpRetryCases.map(([text,now,cap])=>
    request("http-retry-after",{text,scalars:[now,cap]}))),"resident");
  assert.equal(r.status,0);const result=frames(r.stdout);assert.equal(result.length,httpRetryCases.length);
  result.forEach((item,i)=>{
    const [text,,,status,delay]=httpRetryCases[i],s=cells(item.bytes);assert.equal(item.status,0);
    assert.equal(s[0],BigInt(status),text);assert.equal(s[16],BigInt(delay),text);
    if(status===2||status===3)assert.deepEqual(s.slice(1,16),Array(15).fill(0n),text);
  });
});
