import test from "node:test";
import assert from "node:assert/strict";
import {fitNativePhysicalCost,nativeTensorCostFootprint} from "../src/native-device-placement.mjs";
import {createTensorDispatchProfile,createTensorDispatchPolicy,tensorDispatchKey,planTensorForecastTrials,assessTensorForecastTrials,rankTensorDispatchCohorts} from "../src/native-tensor-dispatch.mjs";
import {planNativeDevicePlacement,verifyNativeDevicePlacement} from "../src/native-device-placement.mjs";
const close=(a,b)=>assert.ok(Math.abs(a-b)<Math.max(1e-6,b*1e-8),String(a)+" != "+String(b));
const points=[2,8,16].flatMap(m=>[512,1024,2048].map(n=>[m,1024,n]));
const key=([m,k,n],format="ggml-q8_0")=>tensorDispatchKey("packed",m,k,n,format,0,k*n*34/32);
const footprint=shape=>nativeTensorCostFootprint(JSON.parse(key(shape)));
const law=(r,a=800,b=.25,c=.5)=>a+b*r.work+c*r.bytes;
test("nonnegative physical law predicts held-out work and byte extents, not unsupported extrapolation",()=>{
  const rows=points.map(s=>{const r=footprint(s);return {...r,ns:law(r)};}),
    model=fitNativePhysicalCost(rows),target=footprint([5,1024,1536]),d=model.describe(),estimate=model.estimate(target);
  close(d.coefficients.launchNs,800);close(d.coefficients.nsPerWork,.25);close(d.coefficients.nsPerByte,.5);
  close(estimate.ns,law(target));
  assert.ok(estimate.lowerNs<=law(target)&&estimate.upperNs>=law(target));
  assert.equal(model.estimate(footprint([17,1024,1536])),undefined);
  assert.equal(model.estimate(footprint([5,2048,1536])),undefined);
  assert.equal(fitNativePhysicalCost(rows.slice(0,5)),undefined);
  assert.throws(()=>fitNativePhysicalCost([...rows,rows[0]]),/duplicate observation shape/);
  assert.throws(()=>fitNativePhysicalCost(rows.map((r,i)=>i===0?{...r,ns:0}:r)),/invalid observation/);
  const disturbed=rows.map((r,i)=>({...r,ns:i===4?r.ns*100:r.ns}));
  assert.equal(fitNativePhysicalCost(disturbed),undefined);
});
test("the same law handles a transfer with no arithmetic and collinear observations",()=>{
  const points=[64,128,256,512,1024,2048].map(bytes=>({shape:[bytes],bytes,work:0,ns:120+bytes*.5}));
  const model=fitNativePhysicalCost(points);
  close(model.describe().coefficients.launchNs,120);
  assert.equal(model.describe().coefficients.nsPerWork,0);
  close(model.describe().coefficients.nsPerByte,.5);
  close(model.estimate({shape:[768],work:0,bytes:768}).ns,504);
  assert.equal(model.estimate({shape:[4096],work:0,bytes:4096}),undefined);
  const collinear=fitNativePhysicalCost(points.map(r=>({...r,work:r.bytes*3})));
  close(collinear.estimate({shape:[768],work:2304,bytes:768}).ns,504);
});
test("dispatch forecasts are host-bound, representation-specific leads and do not enter exact selection",()=>{
  const caps={supported:["js","cpu-scalar","cpu-avx2"],buildId:"cost-fixture"},
    cases=points.map(s=>{const r=footprint(s);return {key:key(s),choices:[
      {backend:"cpu-scalar",threads:1,wallNs:law(r),cpuNs:law(r),samples:3},
      {backend:"cpu-avx2",threads:1,wallNs:law(r,500,.1,.25),cpuNs:law(r,1000,.5,1),samples:3}
    ]};}),p=createTensorDispatchProfile(caps,cases),fallback={backend:"cpu-scalar",threads:1},
    policy=createTensorDispatchPolicy(p,caps),query=key([5,1024,1536]),report=policy.forecast(query,fallback,1);
  assert.equal(report.status,"estimated");assert.equal(report.nomination.backend,"cpu-avx2");
  assert.equal(report.estimates.length,2);assert.equal(report.nomination.uncertainty,"separated");
  close(report.estimates[0].ns,law(footprint([5,1024,1536]),500,.1,.25));
  assert.equal(policy.choose(query,fallback,1),undefined);
  assert.equal(policy.forecast(cases[0].key,fallback,1).status,"measured");
  assert.equal(policy.forecast(key([5,1024,1536],"ggml-q4_k"),fallback,1).status,"insufficient-support");
  assert.equal(policy.forecast(key([1,1024,1536]),fallback,1).status,"insufficient-support");
  assert.equal(policy.forecast(key([5,1024,4096]),fallback,1).status,"insufficient-support");
  assert.equal(policy.forecast(key([5,1024,1537]),fallback,1).status,"insufficient-support");
  assert.equal(createTensorDispatchPolicy(p,caps,{objective:"cpu-time"}).forecast(query,fallback,1).nomination,null);
  assert.equal(createTensorDispatchPolicy(p,{...caps,buildId:"other"}).forecast(query,fallback,1).status,"different-host");
  assert.equal(policy.forecast(tensorDispatchKey("scores",16,32,4),fallback,1).status,"unsupported-operation");
});
test("device placement uses the same fitted transfer law and independently checks the cost receipt",()=>{
  const extents=[64,128,256,512,1024,2048].map(bytes=>({bytes,ns:120+bytes*.5})),
    numericPolicy="exact-f32",problem={numericPolicy,
      domains:[{id:"host",capacityBytes:4096},{id:"device",capacityBytes:4096}],
      engines:[{id:"engine",available:true,numericPolicy,readDomains:["device"],outputDomain:"device"}],
      links:[{from:"host",to:"device",latencyNs:0,nsPerByte:10,extents}],
      inputs:[{id:"x",domain:"host",bytes:768}],operations:[{id:"y",bytes:4,args:["x"],choices:[{engine:"engine",computeNs:100}]}],
      outputs:[{id:"y",domain:"device"}]};
  const plan=planNativeDevicePlacement(problem);
  assert.equal(plan.status,"planned");
  close(plan.transferNs,504*1.05);close(plan.estimatedNs,100+504*1.05);
  assert.equal(verifyNativeDevicePlacement(problem,plan).status,"verified");
  const exactProblem={...problem,inputs:[{id:"x",domain:"host",bytes:512}]};
  close(planNativeDevicePlacement(exactProblem).transferNs,376);
  const outside={...problem,inputs:[{id:"x",domain:"host",bytes:3072}]};
  close(planNativeDevicePlacement(outside).transferNs,30720);
});

test("forecast trial frontiers preserve unknowns and reopen on contradicted measurements",()=>{
  const fallback={backend:"cpu-avx512",threads:1},fast={backend:"cpu-avx2",threads:1},
    slow={backend:"cpu-scalar",threads:1},unknown={backend:"cpu-scalar",threads:2},
    routes=[fallback,fast,slow,unknown],estimate=(r,ns,lowerNs,upperNs)=>({...r,ns,lowerNs,upperNs});
  const plan=planTensorForecastTrials({status:"estimated",objective:"latency",estimates:[
    estimate(fallback,100,80,120),estimate(fast,60,50,75),estimate(slow,600,400,900)
  ]},routes,fallback);
  assert.deepEqual(plan.routes.map(r=>r.name),["cpu-avx512:1","cpu-avx2:1","cpu-scalar:2"]);
  assert.deepEqual(plan.deferred.map(r=>r.name),["cpu-scalar:1"]);
  const trial=(name,ns)=>({name,samples:[ns,ns,ns].map(wallNs=>({wallNs,cpuNs:wallNs,mismatches:0,work:42}))}),
    samples=[trial("cpu-avx512:1",105),trial("cpu-avx2:1",65),trial("cpu-scalar:2",200)];
  const result=assessTensorForecastTrials(plan,samples);
  assert.equal(result.status,"qualified");assert.equal(result.selected,"cpu-avx2:1");
  assert.equal(assessTensorForecastTrials(plan,samples.slice(0,2)).reason,"incomplete-local-routes");
  assert.equal(assessTensorForecastTrials(plan,[samples[0],trial("cpu-avx2:1",30),samples[2]]).reason,"optimistic-bound-violated");
  const slowSamples=plan.routes.map(r=>trial(r.name,500));
  assert.equal(assessTensorForecastTrials(plan,slowSamples).reason,"local-cost-overlaps-deferred-routes");
  const incumbent=planTensorForecastTrials({status:"estimated",objective:"latency",estimates:[
    estimate(fallback,50,45,55),estimate(fast,100,90,110),estimate(slow,600,400,900)
  ]},[fallback,fast,slow],fallback);
  assert.deepEqual(incumbent.routes.map(r=>r.name),["cpu-avx512:1","cpu-avx2:1"]);
  const r=assessTensorForecastTrials(incumbent,[trial("cpu-avx512:1",50),trial("cpu-avx2:1",105)]);
  assert.equal(r.status,"qualified");assert.equal(r.selected,incumbent.baseline);
  const all=planTensorForecastTrials({status:"different-host",objective:"latency",estimates:[]},routes,fallback);
  assert.equal(all.deferred.length,0);
});

test("expansion reuses independent cohorts rather than replaying their measured alternatives",()=>{
  const t=(name,ns)=>({name,samples:Array.from({length:3},()=>({wallNs:ns,cpuNs:ns,mismatches:0,work:42}))}),
    first=[t("baseline",100),t("a",70)],second=[t("baseline",200),t("b",100),t("c",250)];
  const r=rankTensorDispatchCohorts([first,second],{baseline:"baseline"});
  assert.equal(r.selected,"b");assert.equal(r.candidates[0].ratio,.5);assert.equal(r.candidates[1].ratio,.7);
  assert.equal(rankTensorDispatchCohorts([[t("baseline",100),t("a",105)]],{baseline:"baseline"}).selected,"baseline");
  assert.throws(()=>rankTensorDispatchCohorts([first,[t("baseline",100),t("a",50)]],{baseline:"baseline"}),/duplicate cohort alternative/);
  assert.throws(()=>rankTensorDispatchCohorts([[t("a",50)]],{baseline:"baseline"}),/missing cohort baseline/);
});

test("passive physical evidence is bounded, rejects unstable samples and prefers only supported gains",async()=>{
  const {recordNativePhysicalCostFeedback:record,forecastNativePhysicalCostFeedback:forecast,
    nativePhysicalCostFeedbackBytes:bytes,chooseNativePhysicalCostFeedback:choose}=await import("../src/native-device-placement.mjs");
  const shape={shape:[8192,2,1,17],work:278528,bytes:425984};
  let p;
  for(const t of [1000,1050,1100])p=record(p,shape,t,2048);
  assert.equal(p.observations,3);
  assert.deepEqual(forecast(p,shape),{ns:1050,lowerNs:850,upperNs:1265,measured:true,retainedBytes:2048});
  const baseline={forecast:forecast(p,shape)},unknown={},fast={forecast:{ns:450,lowerNs:400,upperNs:500}},
    overlapping={forecast:{ns:700,lowerNs:500,upperNs:950}};
  assert.equal(choose(baseline,[unknown,overlapping]),baseline);
  assert.equal(choose(baseline,[unknown,fast]),fast);
  assert.equal(choose(unknown,[fast]),unknown);
  p=record(p,shape,10000,2048);
  assert.equal(forecast(p,shape),undefined);
  for(let i=0;i<30;i++){
    const row={shape:[4096+i,2,1,17],work:4096+i,bytes:2048};
    p=record(p,row,1000+i);
  }
  assert.equal(p.rows.length,12);
  assert.ok(p.rows.every(r=>r.measurements.length<=3));
  assert.ok(bytes(p)<32*1024);
  assert.equal(record(p,shape,0),p);
});

test("passive measurements reuse the canonical physical interpolation law and do not extrapolate",async()=>{
  const {recordNativePhysicalCostFeedback:record,forecastNativePhysicalCostFeedback:forecast}=await import("../src/native-device-placement.mjs");
  let p;
  for(const s of points){
    const r=footprint(s);
    p=record(p,r,law(r));
  }
  const target=footprint([5,1024,1536]),estimate=forecast(p,target);
  assert.ok(estimate);
  assert.equal(estimate.measured,false);
  close(estimate.ns,law(target));
  assert.equal(forecast(p,footprint([17,1024,1536])),undefined);
});
