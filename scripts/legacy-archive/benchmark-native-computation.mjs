// Reproducible A/B for shared computation identities. Use new compiler-owned
// graphs for each cold sample, alternate order, verify certificates off-clock.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeModule,compileNativeBundle} from "../src/native-codegen.mjs";
import {createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
const families=Number(process.argv[2]??24),rounds=Number(process.argv[3]??9),iterations=Number(process.argv[4]??2000);
if(![families,rounds,iterations].every(n=>Number.isSafeInteger(n)&&n>0))
  throw new Error("Expected positive family, round and iteration counts");
const implementations=Array.from({length:families},(_,i)=>{
  const k=BigInt(i+2);
  return [
    "fn expanded"+i+"(x:int,y:int)->int="+k*k+"*x*x+"+2n*k+"*x*y+y*y;",
    "fn factored"+i+"(a:int,b:int)->int=("+k+"*a+b)*("+k+"*a+b);",
    "fn reordered"+i+"(u:int,v:int)->int=(v+u*"+k+")*("+k+"*u+v);",
    "fn grouped"+i+"(p:int,q:int)->int=q*q+p*("+2n*k+"*q+"+k*k+"*p);"
  ].join("\n");
});
const independent=Array.from({length:families*4},(_,i)=>
  "fn distinct"+i+"(x:int,y:int)->int=(x+y)*(x+y)*("+i+"*y+x);").join("\n");
const programs=Array.from({length:4},(_,i)=>compileNative(implementations.map(group=>group.split("\n")[i]).join("\n")));
const source=implementations.join("\n")+`
fn step1(a:int,v:int,i:int)->int = a + (v+i)*(v+i);
fn step2(t:int,x:int,j:int)->int = t + x*x + 2*x*j + j*j;
fn series1(xs:ints)->int = fold(step1,xs,0);
fn series2(xs:ints)->int = fold(step2,xs,0);
fn both(xs:ints)->int = series1(xs)+series2(xs);
fn absolute(x:int)->int = x<0 ? -x : x;
fn magnitude(y:int)->int = 0>y ? -y : y;
fn cheap(x:int)->int = absolute(x)+magnitude(x);
`;
const before="fn price(x:int,y:int)->int = (x+y)*(x+y);\n"+
  Array.from({length:families*4},(_,i)=>"fn quote"+i+"(a:int,b:int)->int=price(a,b)+"+i+";").join("\n");
const after=before.replace("(x+y)*(x+y)","x*x+2*x*y+y*y");
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function timed(fn){
  const cpu=process.cpuUsage(),t=performance.now(),value=fn(),ms=performance.now()-t;
  const {user,system}=process.cpuUsage(cpu);
  return {value,ms,cpuMs:(user+system)/1000};
}
const arrays=Array.from({length:32},(_,i)=>Object.freeze(Array.from({length:128},(_,j)=>BigInt((i+7*j)%97-50))));
const small=arrays[0];
function execute(fn,data,n){
  let sum=0n;
  for(let i=0;i<n;i++)sum+=fn(data[i%data.length]);
  return sum;
}
const cases=[false,true].map(enabled=>({enabled,runs:[]}));
for(const sample of cases){
  const bundle=compileNativeBundle(programs,{sharing:sample.enabled});
  const {nativePrograms}=await import("data:text/javascript,"+encodeURIComponent(bundle.source));
  const names=["expanded","factored","reordered","grouped"];
  for(let i=0;i<families;i++){
    const functions=nativePrograms.map((unit,k)=>unit.nativeFunctions[names[k]+i]);
    assert.equal(new Set(functions).size,sample.enabled?1:4);
    for(const fn of functions)assert.equal(fn(10n,-1n),(BigInt(i+2)*10n-1n)**2n);
  }
  sample.linked={inputPrograms:programs.length,exports:4*families,
    crossProgramShares:bundle.optimization.crossProgramShares,jsBytes:Buffer.byteLength(bundle.source)};
}
for(let round=-1;round<rounds;round++){
  for(const sample of round%2===0?cases:[...cases].reverse()){
    const {enabled}=sample;
    const unique=compileNative(independent);
    const separate=timed(()=>compileNativeModule(unique,{sharing:enabled}));
    assert.equal(separate.value.optimization.sharedFunctions,0);
    const p=compileNative(source);
    const compiled=timed(()=>compileNativeModule(p,{sharing:enabled}));
    const {source:js,optimization}=compiled.value;
    const f=(await import("data:text/javascript,"+encodeURIComponent(js))).nativeFunctions;
    for(let i=0;i<families;i++)for(const prefix of ["expanded","factored","reordered","grouped"])
      for(const [x,y] of [[-23n,11n],[1n<<128n,-500n]])
        assert.equal(f[prefix+i](x,y),(BigInt(i+2)*x+y)**2n);
    for(const a of arrays)assert.equal(f.both(a),a.reduce((s,v,i)=>s+2n*(v+BigInt(i))**2n,0n));
    for(const x of small)assert.equal(f.cheap(x),2n*(x<0n?-x:x));
    execute(f.both,arrays,64);execute(f.cheap,small,4096);
    const loop=timed(()=>execute(f.both,arrays,iterations));
    const cheap=timed(()=>execute(f.cheap,small,iterations*100));
    const a=compileNative(before),b=compileNative(after);
    const verifier=await createNativeVerifier({solver:"native",computationIdentity:enabled});
    try{
      const cpu=process.cpuUsage(),start=performance.now();
      const report=await verifier.compareBehavior(a,b);
      const compareMs=performance.now()-start,{user,system}=process.cpuUsage(cpu);
      assert.equal(report.status,"preserved");
      assert.equal(report.preserved,1+families*4);
      assert.equal(report.nativeChecked,enabled?0:1+families*4);
      for(const fn of report.functions){
        const selector={kind:"behavior",function:fn.name};
        const bundle=await verifier.relationCertificate(a,b,selector);
        assert.equal(verifyNativeRelationCertificate(a,b,selector,bundle.certificate).status,"verified");
      }
      sample.shape={exports:p.functions.length,implementations:p.functions.length-optimization.sharedFunctions,
        localReuses:optimization.sharedCalls,jsBytes:Buffer.byteLength(js),solverComparisons:report.nativeChecked,
        computationIdentities:report.computationEquivalent,certificatesChecked:report.preserved};
      if(round>=0)sample.runs.push({distinctCompileMs:separate.ms,compileMs:compiled.ms,compileCpuMs:compiled.cpuMs,compareMs,
        compareCpuMs:(user+system)/1000,foldMs:loop.ms,cheapMs:cheap.ms});
    }finally{await verifier.close();}
  }
}
const summary=s=>({...s.shape,linked:s.linked,...Object.fromEntries(Object.keys(s.runs[0]).map(k=>[k,+median(s.runs.map(r=>r[k])).toFixed(3)]))});
console.log(JSON.stringify({node:process.version,families,rounds,iterations,without:summary(cases[0]),with:summary(cases[1]),
  scope:"Synthetic workload, alternating medians. Compilation starts at fresh typed IR. The distinct workload has no duplicate bodies. The separate linked workload reports size only. Behavior comparison includes preparation. Certificate checks, parsing and module loading are untimed. Fold uses 128 integers per call. Cheap scalar runs 100 times as many calls."},null,2));
