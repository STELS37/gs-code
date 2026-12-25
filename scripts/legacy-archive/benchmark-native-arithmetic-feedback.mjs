// Reproduce empirical selection and reuse on independent integer samples.
// The fault-injection profile tests recovery from a misranking; it is
// deliberately not reported as a hardware calibration.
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
if(!Number.isSafeInteger(repeats)||repeats<5||!Number.isSafeInteger(samples)||samples<32)throw new Error("Expected repetition and sample counts");
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const timed=fn=>{const start=performance.now(),value=fn();return {value,ms:performance.now()-start};};
const root=mkdtempSync(path.join(tmpdir(),"gs-feedback-benchmark-"));
try{
  const store=openEvolutionStore(path.join(root,"research"));
  const baseline="fn source(x:int,y:int)->int=x*x-y*y;",candidate="fn source(x:int,y:int)->int=(x-y)*(x+y);";
  const saved=await store.contribute({proposal:{area:"compiler",problem:"Exact square difference",hypothesis:"Factor two squares into one product"},baseline,candidate});
  assert.equal(saved.status,"positive");
  const rewrites=store.optimizationRules(),calibration=timed(()=>calibrateArithmetic());
  const graph=s=>compileNative(s,{schema:nativeGraphSchema}),p=graph("fn difference(a:int,b:int)->int=a*a-b*b;");
  const ordinary=compileNativeModule(p),learned=compileNativeModule(p,{rewrites});
  let state=0x3c79ac492ba7b653n;
  function word(){state=BigInt.asUintN(64,state^(state<<13n));state^=state>>7n;state=BigInt.asUintN(64,state^(state<<17n));return state;}
  function value(bits){let x=0n;for(let i=0;i<bits;i+=64)x=x<<64n|word();x=BigInt.asUintN(bits,x)|1n<<BigInt(bits-1);return word()&1n?-x:x;}
  function execute(fn,inputs){let sum=0n;for(const [x,y] of inputs)sum^=fn(x,y);return sum;}
  const results=[];
  const profiles=[32,64,128,256,1024,8192].map(bits=>({name:"calibrated",bits,profile:{...calibration.value,defaultBits:bits}}));
  const fault={...calibration.value,defaultBits:8192};
  // Keep the runtime context and width grid, but deliberately make
  // squares appear much cheaper than every general multiplication.
  fault.costs={...fault.costs,square:fault.widths.map(()=>1000),
    multiply:fault.widths.map(()=>fault.widths.map(()=>1000000000))};
  profiles.push({name:"fault-injection",bits:8192,profile:fault});
  for(const {name,bits,profile} of profiles){
    const options={arithmeticProfile:profile,rewrites},incumbent=compileNativeModule(p,options),
      other=compileNativeModule(p,{arithmeticProfile:profile}),before=store.find({limit:0}).revision;
    const start=performance.now(),measured=await store.tuneArithmetic({program:p,functionName:"difference",...options,samples:256,repeats:15});
    const tuneMs=performance.now()-start;
    assert.ok(["measured","no-alternatives"].includes(measured.status));
    const pinned=store.arithmeticFeedback(),selected=compileNativeModule(p,{...options,arithmeticFeedback:pinned});
    const inputs=Array.from({length:samples},()=>[value(bits),value(bits)]),unique=new Map();
    for(const m of [ordinary,learned,incumbent,other,selected]){
      if(unique.has(m.source))continue;
      const fn=(await import("data:text/javascript,"+encodeURIComponent(m.source))).nativeFunctions.difference;
      for(const [x,y] of inputs)assert.equal(fn(x,y),x*x-y*y);
      unique.set(m.source,{fn,times:[]});
    }
    const rows=[...unique.values()],expected=execute(rows[0].fn,inputs);
    for(let i=0;i<8;i++)for(const {fn} of rows)assert.equal(execute(fn,inputs),expected);
    for(let i=0;i<repeats;i++)for(let j=0;j<rows.length;j++){
      const row=rows[(i+j)%rows.length],r=timed(()=>execute(row.fn,inputs));
      assert.equal(r.value,expected);row.times.push(r.ms);
    }
    const elapsed=m=>median(unique.get(m.source).times),fastest=Math.min(...rows.map(r=>median(r.times)));
    let reuseMs,reused=false,recordBytes=0;
    if(measured.record){
      const reopened=openEvolutionStore(path.join(root,"research")),renamed=graph("fn delta(q:int,r:int)->int=q*q-r*r;");
      const reuseStart=performance.now(),again=await reopened.tuneArithmetic({program:renamed,functionName:"delta",...options});
      reuseMs=performance.now()-reuseStart;
      assert.equal(again.reused,true);assert.equal(again.record.id,measured.record.id);reused=true;
      assert.equal(reopened.find({limit:0}).revision,store.find({limit:0}).revision);
      const restored=compileNativeModule(renamed,{...options,arithmeticFeedback:reopened.arithmeticFeedback()});
      assert.equal(restored.optimization.arithmeticFeedback[0].receipt,measured.record.id);
      recordBytes=Buffer.byteLength(JSON.stringify(measured.record));
    }
    const baselineMs=elapsed(incumbent),feedbackMs=elapsed(selected);
    results.push({case:name,bits,candidates:unique.size,outcome:measured.record?.body.outcome??measured.status,
      policy:measured.record?.body.policy,ordinaryMs:elapsed(ordinary),staticLearnedMs:elapsed(learned),
      calibratedMs:baselineMs,feedbackMs,fastestMs:fastest,feedbackSpeedup:baselineMs/feedbackMs,
      regretBefore:baselineMs/fastest,regretAfter:feedbackMs/fastest,tuneMs,reuseMs,reused,recordBytes,
      journalGrowth:store.find({limit:0}).revision-before,
      measured:measured.record?.body.measurements.map(({policies,medianPs,upperRatioBps})=>({policies,medianPs,upperRatioBps}))});
  }
  // Measure warm ordinary compilation with and without a resident
  // receipt. Neither path runs calibration or benchmark loops.
  const profile=normalizeArithmeticProfile(fault),opts={arithmeticProfile:profile,rewrites},feedback=store.arithmeticFeedback();
  const phases=[[],[]];
  for(let i=0;i<100;i++)for(let j=0;j<2;j++){
    const phase=(i+j)%2,options=phase?{...opts,arithmeticFeedback:feedback}:opts;
    phases[phase].push(timed(()=>compileNativeModule(p,options)).ms);
  }
  console.log(JSON.stringify({schema:"gs-code/arithmetic-feedback-benchmark-v1",runtime:calibration.value.runtime,
    calibrationMs:calibration.ms,repeats,samples,results,records:store.find({kind:"timing",limit:0}).total,
    residentCompilationMedianMs:{calibrated:median(phases[0]),feedback:median(phases[1])},
    scope:"Local empirical feedback measured pure integer function bodies and chose compiler-generated exact alternatives. Held-out benchmark uses independent signed inputs and includes a shared XOR checksum. The fault-injection row deliberately misprices operations; it is not a measured profile or a universal speedup claim."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}
