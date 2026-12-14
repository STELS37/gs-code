// Test the amortized decision on distinct exact computations and
// independently generated execution samples. The faulty profile is a
// controlled recovery experiment, not a measured hardware calibration.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";
import {calibrateArithmetic} from "./calibrate-native-arithmetic.mjs";

const repeats=Number(process.argv[2]??60),samples=Number(process.argv[3]??256);
if(!Number.isSafeInteger(repeats)||repeats<5||!Number.isSafeInteger(samples)||samples<32||samples>1024)
  throw new Error("Expected repetition and sample counts");
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
const timed=fn=>{const start=performance.now(),value=fn();return {value,ms:performance.now()-start};};
const root=mkdtempSync(path.join(tmpdir(),"gs-economy-benchmark-"));
try{
  const store=openEvolutionStore(path.join(root,"research"));
  const saved=await store.contribute({proposal:{area:"compiler",problem:"Difference of squares",hypothesis:"Exact factorization"},
    baseline:"fn f(x:int,y:int)->int=x*x-y*y;",candidate:"fn f(x:int,y:int)->int=(x-y)*(x+y);"});
  assert.equal(saved.status,"positive");
  const rewrites=store.optimizationRules(),calibration=timed(()=>calibrateArithmetic());
  const fault={...calibration.value,defaultBits:8192,costs:{...calibration.value.costs,
    square:calibration.value.widths.map(()=>1000),multiply:calibration.value.widths.map(()=>calibration.value.widths.map(()=>1000000000))}};
  const program=k=>compileNative("fn f(x:int,y:int)->int=x*x-y*y+"+k+";",{schema:nativeGraphSchema});
  let state=0x7a1b4c29e614b2fn;
  function word(){state=BigInt.asUintN(64,state^(state<<13n));state^=state>>7n;state=BigInt.asUintN(64,state^(state<<17n));return state;}
  function value(bits){let x=0n;for(let i=0;i<bits;i+=64)x=x<<64n|word();x=BigInt.asUintN(bits,x)|1n<<BigInt(bits-1);return word()&1n?-x:x;}
  const results=[];
  for(const [name,profile] of [["calibrated",{...calibration.value,defaultBits:8192}],["fault-injection",fault]]){
    const opts={arithmeticProfile:profile,rewrites,functionName:"f",samples,repeats:15};
    const target=program(67),before=store.find({limit:0}).revision;
    const cold=await store.tuneArithmetic({...opts,program:target,expectedCalls:1000000,planOnly:true});
    const seeds=[];
    for(const k of [65,66]){
      const r=await store.tuneArithmetic({...opts,program:program(k)});
      assert.equal(r.status,"measured");
      seeds.push({computation:r.record.body.computation,outcome:r.record.body.outcome,
        elapsedMs:r.record.body.elapsedMs,receiptBytes:Buffer.byteLength(JSON.stringify(r.record)),
        upperRatios:r.record.body.measurements.map(m=>m.upperRatioBps)});
    }
    const reopened=openEvolutionStore(path.join(root,"research"));
    const t0=performance.now();
    const warm=await reopened.tuneArithmetic({...opts,program:target,expectedCalls:1000000,planOnly:true});
    const forecastMs=performance.now()-t0;
    const prev=reopened.find({limit:0}).revision;
    const start=performance.now(),low=await reopened.tuneArithmetic({...opts,program:target,expectedCalls:10});
    const deferredMs=performance.now()-start;
    assert.equal(low.status,"deferred");assert.equal(reopened.find({limit:0}).revision,prev);
    const old=compileNativeModule(target,{rewrites,arithmeticProfile:profile,arithmeticFeedback:reopened.arithmeticFeedback()});
    assert.equal(old.optimization.arithmeticFeedback,undefined);
    const actualStart=performance.now(),actual=await reopened.tuneArithmetic({...opts,program:target,expectedCalls:1000000});
    const decisionMs=performance.now()-actualStart;
    const newCode=compileNativeModule(target,{rewrites,arithmeticProfile:profile,arithmeticFeedback:reopened.arithmeticFeedback()});
    const inputs=Array.from({length:samples},()=>[value(8192),value(8192)]),unique=new Map();
    for(const m of [old,newCode]){
      if(unique.has(m.source))continue;
      const fn=(await import("data:text/javascript,"+encodeURIComponent(m.source))).nativeFunctions.f;
      for(const [x,y] of inputs)assert.equal(fn(x,y),x*x-y*y+67n);
      unique.set(m.source,{fn,times:[]});
    }
    const rows=[...unique.values()];
    function execute(fn){let sum=0n;for(const [x,y] of inputs)sum^=fn(x,y);return sum;}
    const expected=execute(rows[0].fn);
    for(let i=0;i<8;i++)for(const {fn} of rows)assert.equal(execute(fn),expected);
    for(let i=0;i<repeats;i++)for(let j=0;j<rows.length;j++){
      const row=rows[(i+j)%rows.length],r=timed(()=>execute(row.fn));
      assert.equal(r.value,expected);row.times.push(r.ms);
    }
    const oldMs=median(unique.get(old.source).times),newMs=median(unique.get(newCode.source).times),
      gainPs=(oldMs-newMs)*1e9/samples;
    const individual={case:name,cold:cold.forecast,warm:warm.forecast,seeds,forecastMs,deferredMs,
      decision:actual.status,decisionMs,outcome:actual.record?.body.outcome,oldMs,newMs,speedup:oldMs/newMs,
      measuredBreakEvenCalls:gainPs>0?Math.ceil(decisionMs*1e9/gainPs):null,
      journalGrowth:reopened.find({limit:0}).revision-before,targetMeasured:actual.record!==undefined};
    // Compare a shared lifecycle allowance across already measured,
    // low-use, warm and hot bodies. The hot alias shares its executable.
    const bodies=[["known",65,10],["cheap",68,10],["warm",69,1000000],["hot",70,10000000],["hot_alias",70,10000000]];
    const workload=bodies.map(([name,_,calls])=>({function:name,expectedCalls:calls}));
    const p=compileNative(bodies.map(([n,k])=>"fn "+n+"(x:int,y:int)->int=x*x-y*y+"+k+";").join(" "),{schema:nativeGraphSchema});
    const portOpts={program:p,arithmeticProfile:profile,rewrites,workload,samples,repeats:15};
    const priorRevision=reopened.find({limit:0}).revision;
    const zero=await reopened.tuneArithmeticPortfolio({...portOpts,budgetMs:0,planOnly:true});
    const eligible=zero.groups.filter(g=>g.forecast?.status==="admitted");
    const costs=eligible.map(g=>BigInt(g.forecast.estimatedTuningPs));
    const maxCost=costs.reduce((a,b)=>a>b?a:b,0n),budgetMs=Math.max(500,Number((maxCost+999999999n)/1000000000n)+25);
    const preview=await reopened.tuneArithmeticPortfolio({...portOpts,budgetMs,planOnly:true});
    assert.equal(reopened.find({limit:0}).revision,priorRevision);
    assert.equal(preview.groups.length,4);
    assert.equal(preview.groups.find(g=>g.functions.includes("known")).status,"reused");
    assert.equal(preview.groups.find(g=>g.functions.includes("hot")).expectedCalls,20000000);
    const portfolioBefore=compileNativeModule(p,{rewrites,arithmeticProfile:profile,arithmeticFeedback:reopened.arithmeticFeedback()});
    const portfolio=await reopened.tuneArithmeticPortfolio({...portOpts,budgetMs});
    const portfolioAfter=compileNativeModule(p,{rewrites,arithmeticProfile:profile,arithmeticFeedback:reopened.arithmeticFeedback()});
    const oldFunctions=(await import("data:text/javascript,"+encodeURIComponent(portfolioBefore.source))).nativeFunctions,
      newFunctions=(await import("data:text/javascript,"+encodeURIComponent(portfolioAfter.source))).nativeFunctions;
    for(const [n,k] of bodies)for(const [x,y] of inputs){
      const expected=x*x-y*y+BigInt(k);
      assert.equal(oldFunctions[n](x,y),expected);assert.equal(newFunctions[n](x,y),expected);
    }
    const hotTimes=[[],[]],hot=[oldFunctions.hot,newFunctions.hot],hotExpected=execute(hot[0]);
    for(let i=0;i<8;i++)for(const fn of hot)assert.equal(execute(fn),hotExpected);
    // Distinct implementations only: identical source is one observation.
    const changed=portfolioBefore.source!==portfolioAfter.source;
    for(let i=0;i<repeats;i++)for(let j=0;j<(changed?2:1);j++){
      const k=(i+j)%(changed?2:1),r=timed(()=>execute(hot[k]));
      assert.equal(r.value,hotExpected);hotTimes[k].push(r.ms);
    }
    const hotOld=median(hotTimes[0]),hotNew=changed?median(hotTimes[1]):hotOld;
    individual.portfolio={budgetMs,estimatedAllEligiblePs:costs.reduce((a,b)=>a+b,0n).toString(),
      preview:preview.initial,previewFunctions:preview.groups.filter(g=>g.status==="planned").map(g=>g.functions),
      elapsedMs:portfolio.elapsedMs,budgetOverrunMs:portfolio.budgetOverrunMs,methods:portfolio.methods,
      groups:portfolio.groups.map(({functions,expectedCalls,status,reason,measurementMs,outcome})=>({functions,expectedCalls,status,reason,measurementMs,outcome})),
      hotOldMs:hotOld,hotNewMs:hotNew,hotSpeedup:hotOld/hotNew,
      newRecords:reopened.find({limit:0}).revision-priorRevision};
    results.push(individual);
  }
  console.log(JSON.stringify({schema:"gs-code/arithmetic-economy-benchmark-v1",runtime:calibration.value.runtime,
    calibrationMs:calibration.ms,repeats,samples,results,
    scope:"Two distinct measured seed computations; third held-out computation with different constant. Admission forecasts use no target benchmark until accepted. Execution timings use independent signed inputs and a shared checksum. Fault injection deliberately misprices squares; no universal speed or payback guarantee."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}
