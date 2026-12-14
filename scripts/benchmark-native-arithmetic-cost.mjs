// Measure an independently calibrated model on whole held-out functions.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {normalizeArithmeticProfile} from "../src/native-arithmetic-cost.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";
import {calibrateArithmetic} from "./calibrate-native-arithmetic.mjs";
const repeats=Number(process.argv[2]??60),samples=Number(process.argv[3]??256);
if(!Number.isSafeInteger(repeats)||repeats<5||!Number.isSafeInteger(samples)||samples<32)throw new Error("Expected repeat and sample counts");
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const root=mkdtempSync(path.join(tmpdir(),"gs-profile-benchmark-"));
const timed=fn=>{const start=performance.now(),value=fn();return {value,ms:performance.now()-start};};
try{
  const store=openEvolutionStore(path.join(root,"research"));
  const saved=await store.contribute({proposal:{area:"compiler",problem:"Reduce square difference products",hypothesis:"Use abstract ring identity"},
    baseline:"fn source(x:int,y:int)->int=x*x-y*y;",candidate:"fn source(x:int,y:int)->int=(x-y)*(x+y);"});
  assert.equal(saved.status,"positive");
  const rewrites=store.optimizationRules();
  const {value:calibration,ms:calibrationMs}=timed(()=>calibrateArithmetic());
  const graph=s=>compileNative(s,{schema:nativeGraphSchema}),program=graph("fn difference(a:int,b:int)->int=a*a-b*b;");
  const ordinary=compileNativeModule(program),staticLearned=compileNativeModule(program,{rewrites});
  const load=async m=>(await import("data:text/javascript,"+encodeURIComponent(m.source))).nativeFunctions.difference;
  const a=await load(ordinary),b=await load(staticLearned);
  let state=0x924a9812b22cb301n;
  function word(){state=BigInt.asUintN(64,state^(state<<13n));state^=state>>7n;state=BigInt.asUintN(64,state^(state<<17n));return state;}
  function value(bits){let v=0n;for(let i=0;i<bits;i+=64)v=v<<64n|word();return BigInt.asUintN(bits,v)|1n<<BigInt(bits-1);}
  function execute(fn,inputs){let checksum=0n;for(const [x,y] of inputs)checksum^=fn(x,y);return checksum;}
  const results=[];
  for(const bits of [32,64,128,256,1024,8192]){
    const profile={...calibration,defaultBits:bits},adaptive=compileNativeModule(program,{rewrites,arithmeticProfile:profile});
    const c=await load(adaptive),inputs=Array.from({length:samples},(_,i)=>[value(bits),i%2?value(bits):-value(bits)]);
    for(const [x,y] of inputs){assert.equal(a(x,y),x*x-y*y);assert.equal(b(x,y),a(x,y));assert.equal(c(x,y),a(x,y));}
    // Measure each distinct emitted source once. When the adaptive
    // compiler selects an existing implementation, its time is that
    // implementation's paired median, not an independently noisy sample.
    const expected=execute(a,inputs),unique=new Map();
    for(const [m,fn] of [[ordinary,a],[staticLearned,b],[adaptive,c]])if(!unique.has(m.source))unique.set(m.source,{fn,times:[]});
    const candidates=[...unique.values()];
    for(let i=0;i<10;i++)for(const {fn} of candidates)assert.equal(execute(fn,inputs),expected);
    for(let i=0;i<repeats;i++)for(let j=0;j<candidates.length;j++){
      const entry=candidates[(i+j)%candidates.length],r=timed(()=>execute(entry.fn,inputs));
      assert.equal(r.value,expected);entry.times.push(r.ms);
    }
    const elapsed=source=>median(unique.get(source).times),row=adaptive.optimization.changes.find(r=>r.arithmeticEstimate);
    const ordinaryMs=elapsed(ordinary.source),staticLearnedMs=elapsed(staticLearned.source),adaptiveMs=elapsed(adaptive.source);
    results.push({bits,selected:adaptive.source===ordinary.source?"ordinary":adaptive.source===staticLearned.source?"learned":"other",
      ordinaryMs,staticLearnedMs,adaptiveMs,regret:adaptiveMs/Math.min(ordinaryMs,staticLearnedMs,adaptiveMs),
      ...(row?{estimate:row.arithmeticEstimate}:{}),sourceBytes:Buffer.byteLength(adaptive.source)});
  }
  const normalized=normalizeArithmeticProfile(calibration),compile={ordinary:[],staticLearned:[],adaptive:[]};
  for(let i=0;i<30;i++){
    const p=graph("fn f(x"+i+":int,y"+i+":int)->int=x"+i+"*x"+i+"-y"+i+"*y"+i+";");
    const candidates=[["ordinary",{}],["staticLearned",{rewrites}],["adaptive",{rewrites,arithmeticProfile:normalized}]];
    for(let j=0;j<3;j++){const [name,options]=candidates[(i+j)%3];compile[name].push(timed(()=>compileNativeModule(p,options)).ms);}
  }
  console.log(JSON.stringify({schema:"gs-code/arithmetic-profile-benchmark-v1",runtime:calibration.runtime,
    repeats,samples,calibrationMs,compileMedianMs:Object.fromEntries(Object.entries(compile).map(([k,v])=>[k,median(v)])),results,
    scope:"Primitive timing calibration and independently generated held-out input pairs. Workload assumptions affect code selection only, all results exact. Timing includes a shared XOR checksum; temporary payload is a model estimate, not measured peak heap. No performance guarantee for another workload or processor."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}
