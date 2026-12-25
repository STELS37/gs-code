// Local, whole-region performance feedback. A timing receipt selects a
// compiler-generated plan identity; it never supplies executable text or
// a semantic equality. Benchmarking is explicit, ordinary lookup is lazy.
import {z} from "./zero-dep-schema.mjs";
import {readFileSync} from "node:fs";
import {hostname,cpus} from "node:os";
import {cachedDataVersionTag} from "node:v8";
import {performance} from "node:perf_hooks";
import {hashObject,digest} from "./snapshot.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,
  nativeExpressionReferenceStats,evaluateNativeGraph} from "./native-expression-graph.mjs";
import {isNativeArithmeticRegion,nativeFunctionArithmeticPlan,renderNativeArithmetic} from "./native-arithmetic-opt.mjs";
import {nativeArithmeticCostModel,normalizeArithmeticProfile} from "./native-arithmetic-cost.mjs";
import {nativeIntegerBox} from "./native-arithmetic-cost.mjs";
import {validateNativeProgram} from "./native-language.mjs";
import {nativeRewriteIdentity} from "./native-arithmetic-opt.mjs";

const id=z.string().regex(/^[a-f0-9]{64}$/),ps=z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const policy=z.enum(["raw","ordinary","learned","calibrated","calibrated-ordinary"]);
const measurement=z.strictObject({plan:id,policies:z.array(policy).min(1).max(5),medianPs:ps,
  lowerPs:ps,upperPs:ps,medianRatioBps:ps,upperRatioBps:ps,payload:z.string().regex(/^\d+$/),
  peak:z.string().regex(/^\d+$/),shape:id.optional(),predictedPs:z.string().regex(/^\d+$/).optional()});
export const arithmeticTimingBody=z.strictObject({
  key:id,environment:id,profile:id,computation:id,incumbent:id,selected:id,policy,
  samples:z.number().int().min(32).max(1024),repeats:z.number().int().min(5).max(31),
  distribution:z.enum(["contract-box","necessary-box"]),workload:id.optional(),
  measurements:z.array(measurement).min(2).max(5),
  outcome:z.enum(["improved","retained"]),elapsedMs:z.number().finite().nonnegative()
}).superRefine((r,c)=>{
  const ids=new Set(r.measurements.map(m=>m.plan)),selected=r.measurements.find(m=>m.plan===r.selected);
  if(ids.size!==r.measurements.length||!ids.has(r.incumbent)||!selected?.policies.includes(r.policy)||
      (r.selected!==r.incumbent)!==(r.outcome==="improved")||
      r.measurements.some(m=>m.lowerPs>m.medianPs||m.medianPs>m.upperPs||
        (r.workload!==undefined)!==(m.shape!==undefined)||(r.workload!==undefined)!==(m.predictedPs!==undefined)))
    c.addIssue({code:"custom",message:"Inconsistent local arithmetic timing receipt"});
});
let environment;
function localEnvironment(){
  if(!environment){
    const files=["native-arithmetic-feedback.mjs","native-arithmetic-opt.mjs","native-arithmetic-cost.mjs",
      "native-integer-box.mjs","native-polynomial.mjs","native-quadratic.mjs","native-expression-graph.mjs",
      "native-rewrite.mjs","native-codegen.mjs","native-collection-opt.mjs","native-append.mjs","native-language.mjs","native-arithmetic-economy.mjs","../scripts/legacy-archive/generated/native-optimization.mjs"];
    environment=hashObject(["gs-code/arithmetic-timing-environment-v1",hostname(),cpus()[0]?.model??"",
      process.platform,process.arch,process.versions.node,process.versions.v8,cachedDataVersionTag(),
      files.map(file=>[file,digest(readFileSync(new URL(file,import.meta.url)))])]);
  }
  return environment;
}
const shapes=new WeakMap(),contexts=new WeakMap(),applications=new WeakMap();
function computation(fn){
  if(shapes.has(fn))return shapes.get(fn);
  let result;
  if(fn.resultType==="int"&&fn.parameters.every(p=>p.type==="int")&&isNativeArithmeticRegion(fn.body)){
    const names=new Map(fn.parameters.map((p,i)=>[p.name,"$"+i]));
    const roots=mapNativeExpressionGraph([fn.body,...fn.requires],(e,args)=>{
      if(e.op==="var"&&names.has(e.name))return {...e,name:names.get(e.name)};
      return args===undefined?e:{...e,args};
    });
    result=hashObject(["gs-code/positional-arithmetic-region-v1",fn.parameters.length,encodeNativeExpressionGraph(roots)]);
  }
  shapes.set(fn,result);return result;
}
export function arithmeticTimingContext(fn,profile,rewrites){
  if(!profile)return;
  const shape=computation(fn);
  if(!shape)return;
  // Cache only one immutable context per function/profile/rule snapshot.
  let byProfile=contexts.get(fn);
  if(!byProfile){byProfile=new WeakMap();contexts.set(fn,byProfile);}
  let byRules=byProfile.get(profile);
  if(!byRules){byRules=new Map();byProfile.set(profile,byRules);}
  const ruleIdentity=nativeRewriteIdentity(rewrites);
  // Rule provenance may acquire more receipts. Only the actual rule
  // identities affect the available plan space.
  if(byRules.has(ruleIdentity))return byRules.get(ruleIdentity);
  const env=localEnvironment(),rules=ruleIdentity?rewrites.rules.map(r=>r.rule).sort():[];
  const result=Object.freeze({environment:env,profile:profile.identity,computation:shape,
    key:hashObject(["gs-code/arithmetic-timing-v1",env,profile.identity,shape,rules])});
  if(byRules.size>=8)byRules.delete(byRules.keys().next().value);
  byRules.set(ruleIdentity,result);return result;
}
function policyPlan(fn,profile,rewrites,mode){
  if(mode==="raw")return;
  return nativeFunctionArithmeticPlan(fn,
    mode==="ordinary"||mode==="calibrated-ordinary"?undefined:rewrites,
    mode==="calibrated"||mode==="calibrated-ordinary"?profile:undefined);
}
function regionSource(fn,plan){
  const names=new Map(fn.parameters.map((p,i)=>[p.name,"p"+i]));
  const rendered=renderNativeArithmetic(plan??{root:fn.body,shared:[]},names);
  return "("+[...names.values()].join(",")+")=>{"+rendered.declarations.join("")+"return "+rendered.expression+";}";
}
function candidate(fn,profile,rewrites,mode){
  const arithmetic=policyPlan(fn,profile,rewrites,mode),plan=arithmetic?.get(fn.body);
  const source=regionSource(fn,plan);
  return {mode,arithmetic,plan,source,id:hashObject(["gs-code/arithmetic-executable-v1",source])};
}
// The record is advisory and must match a plan regenerated by the
// current compiler. It can never inject a body, source string or plan.
export function applyArithmeticFeedback(fn,arithmetic,profile,rewrites,lookup){
  if(!lookup||!profile)return;
  const context=arithmeticTimingContext(fn,profile,rewrites);
  if(!context)return;
  const receipt=lookup(context.key);
  if(!receipt||receipt.body.environment!==context.environment||receipt.body.profile!==context.profile||
      receipt.body.computation!==context.computation)return;
  const record=receipt.body;
  // A pinned journal snapshot returns immutable receipts. A repeated
  // compilation can reuse the exact validated application, rather than
  // render and hash both executable plans again. Mutable external lookup
  // results still take the full validation path.
  const cacheable=Object.isFrozen(receipt)&&Object.isFrozen(record);
  const cached=cacheable?applications.get(context):undefined;
  if(cached?.receipt===receipt&&cached.arithmetic===arithmetic)return cached.result;
  // Check the exact current incumbent, including sharing schedule.
  // Limit raw render work for very large compact expressions.
  if(nativeExpressionReferenceStats([fn.body]).occurrences>8192)return;
  if(hashObject(["gs-code/arithmetic-executable-v1",regionSource(fn,arithmetic?.get(fn.body))])!==record.incumbent)return;
  let plan=arithmetic;
  if(record.outcome==="improved"){
    const selected=candidate(fn,profile,rewrites,record.policy);
    if(selected.id!==record.selected)return;
    const isBody=r=>r.section==="body"&&r.path.length===0;
    const changes=Object.freeze([...(arithmetic?.changes??[]).filter(r=>!isBody(r)),
      ...(selected.arithmetic?.changes??[]).filter(isBody)]);
    plan=Object.freeze({get:e=>e===fn.body?selected.plan:arithmetic?.get(e),changes});
  }
  const result=Object.freeze({plan,selection:Object.freeze({function:fn.name,receipt:receipt.id,key:context.key,
    outcome:record.outcome,policy:record.policy,distribution:record.distribution,incumbent:record.incumbent,selected:record.selected,
    measurements:Object.freeze(record.measurements.map(({plan,medianPs,medianRatioBps,upperRatioBps})=>
      Object.freeze({plan,medianPs,medianRatioBps,upperRatioBps})))})});
  if(cacheable)applications.set(context,{receipt,arithmetic,result});
  return result;
}
// The same positional source can occasionally cause a different planner
// tie order after renaming. Never reuse a stale executable selection.
export function reusableArithmeticTiming(fn,profile,rewrites,receipt){
  return !!applyArithmeticFeedback(fn,policyPlan(fn,profile,rewrites,"calibrated"),profile,rewrites,
    key=>key===receipt.body.key?receipt:undefined);
}
const quantile=(values,q)=>[...values].sort((a,b)=>a-b)[Math.floor((values.length-1)*q)];
const median=values=>quantile(values,0.5);
const boundedPs=n=>Math.max(1,Math.min(Number.MAX_SAFE_INTEGER,Math.round(n)));
// A paired upper-quartile ratio, not merely a difference of independent
// medians, must clear the profile's improvement threshold. Include the
// same modeled memory penalties used by the compiler.
export function selectMeasuredArithmetic(rows,incumbent,minGainBps){
  const base=rows.find(r=>r.id===incumbent);
  if(!base)throw new Error("Missing incumbent timing");
  const ranked=rows.map(r=>{
    const ratios=r.times.map((n,i)=>(n+r.penalty)/(base.times[i]+base.penalty)*10000);
    return {entry:r,ratio:median(ratios),upper:quantile(ratios,0.75)};
  });
  const eligible=ranked.filter(r=>r.entry.id!==incumbent&&r.upper<=10000-minGainBps&&r.ratio<10000);
  eligible.sort((a,b)=>a.ratio-b.ratio||a.upper-b.upper||a.entry.id.localeCompare(b.entry.id));
  return {selected:eligible[0]?.entry??base,ranked};
}
function workload(fn,model,samples){
  const bounds=nativeIntegerBox(fn);
  if(bounds.empty)return;
  const estimate=model.measure(fn.body),inputs=model.describe(estimate,estimate).inputs;
  if(estimate.resultBits>131072||inputs.some(p=>p.bits>16384)||
      samples*inputs.reduce((n,p)=>n+p.bits,0)>64*1024*1024)return;
  const distribution=bounds.complete?"contract-box":"necessary-box";
  // Use the exact positional argument box and width assumptions, rather
  // than assuming two equally wide but differently distributed workloads
  // are interchangeable. Residual predicates remain a source of uncertainty.
  const identity=hashObject(["gs-code/arithmetic-workload-v1",distribution,
    inputs.map(({name,bits,source})=>[bits,source,...bounds.box.get(name).map(v=>v===undefined?null:v.toString())])]);
  return {bounds,inputs,distribution,identity};
}
function generatedInputs({bounds,inputs},samples){
  let state=0x4382bd9f7a39e7d5n;
  function word(){
    state=BigInt.asUintN(64,state^(state<<13n));state^=state>>7n;
    state=BigInt.asUintN(64,state^(state<<17n));return state;
  }
  function bits(n){let x=0n;for(let i=0;i<n;i+=64)x=x<<64n|word();return BigInt.asUintN(n,x);}
  const values=Array.from({length:samples},()=>inputs.map(({name,bits:n,source})=>{
    const [lo,hi]=bounds.box.get(name),limit=(1n<<BigInt(n))-1n;
    const l=lo??-limit,h=hi??limit;
    if(l>h)return l;
    if(source==="contract-bound")return l+bits(n+2)%(h-l+1n);
    // Full-width magnitudes for the declared unbounded workload,
    // intersected with any one-sided contract bound.
    let v=bits(n)|1n<<BigInt(n-1);
    if(word()&1n)v=-v;
    if(v<l||v>h){
      const lower=l>0n?l:l< -limit?-limit:l,upper=h<0n?h:h>limit?limit:h;
      if(lower>upper)return l>limit?l:h;
      v=lower+bits(n+2)%(upper-lower+1n);
    }
    return v;
  }));
  return values;
}
// Discovery and measurement share the exact same candidate set. Admission
// can inspect this immutable preparation without generating sample inputs
// or executing any candidate.
export function prepareArithmeticTiming(fn,profile,rewrites,{samples=128,repeats=11}={}){
  z.number().int().min(32).max(1024).parse(samples);
  z.number().int().min(5).max(31).parse(repeats);
  const context=arithmeticTimingContext(fn,profile,rewrites);
  if(!context)return {status:"not-applicable",reason:"Requires a configured arithmetic profile and a total integer-ring body"};
  const stats=nativeExpressionReferenceStats([fn.body]);
  if(stats.uniqueNodes>256||stats.occurrences>8192)
    return {status:"not-applicable",reason:"Graph exceeds this tuning run's evaluation budget"};
  const model=nativeArithmeticCostModel(fn,profile),work=workload(fn,model,samples);
  if(!work)return {status:"not-applicable",reason:"Operand or intermediate magnitude exceeds this tuning run's work budget, or the input box is empty"};
  const unique=new Map();
  let incumbent;
  for(const mode of ["calibrated","ordinary","learned","calibrated-ordinary","raw"]){
    const c=candidate(fn,profile,rewrites,mode);
    if(mode==="calibrated")incumbent=c.id;
    if(unique.has(c.id)){unique.get(c.id).policies.push(mode);continue;}
    const estimate=model.measure(c.plan?.root??fn.body,{shared:!!c.plan});
    if(estimate.resultBits>131072)continue;
    const penalty=Number(BigInt(profile.memoryWeight)*estimate.payload+BigInt(profile.peakMemoryWeight)*estimate.peak);
    const shape=model.timingShape(c.plan?.root??fn.body,{shared:!!c.plan});
    unique.set(c.id,{...c,policies:[mode],estimate,penalty,shape});
  }
  if(unique.size<2||!unique.has(incumbent))return {status:"no-alternatives",key:context.key,candidates:unique.size};
  return {status:"prepared",context,work,incumbent,rows:[...unique.values()],samples,repeats};
}
export function benchmarkArithmetic(input,functionName,profileInput,rewrites,{samples=128,repeats=11}={}){
  const start=performance.now(),profile=normalizeArithmeticProfile(profileInput);
  const fn=validateNativeProgram(input).functions.find(f=>f.name===functionName);
  if(!fn)throw new Error("Unknown tuning function "+functionName);
  const data=prepareArithmeticTiming(fn,profile,rewrites,{samples,repeats});
  if(data.status!=="prepared")return data;
  const {context,work,incumbent}=data,inputs=generatedInputs(work,samples);
  const rows=data.rows.map(c=>({...c,
    // The candidate is generated by the validated integer-ring renderer.
    run:Function('"use strict";return '+c.source)(),times:[]}));
  let expected=0n;
  for(const args of inputs){
    const value=evaluateNativeGraph([fn.body],new Map(fn.parameters.map((p,i)=>[p.name,args[i]])))[0];
    expected^=value;
    for(const row of rows)if(row.run(...args)!==value)throw new Error("Generated arithmetic candidate disagrees with the independent evaluator");
  }
  function execute(row,loops){
    let checksum=0n;
    const start=performance.now();
    for(let i=0;i<loops;i++){
      checksum=0n;
      for(const args of inputs)checksum^=row.run(...args);
    }
    const elapsed=performance.now()-start;
    if(checksum!==expected)throw new Error("Arithmetic tuning checksum mismatch");
    return boundedPs(elapsed*1e9/(loops*inputs.length));
  }
  for(const row of rows)for(let i=0;i<5;i++)execute(row,1);
  const probe=Math.max(...rows.map(row=>execute(row,1)));
  const loops=Math.max(1,Math.min(64,Math.floor(1000000000/(probe*inputs.length))));
  for(let i=0;i<repeats;i++)for(let j=0;j<rows.length;j++){
    const row=rows[(i+j)%rows.length];row.times.push(execute(row,loops));
  }
  const {selected,ranked}=selectMeasuredArithmetic(rows,incumbent,profile.minGainBps);
  const body=arithmeticTimingBody.parse({...context,incumbent,selected:selected.id,policy:selected.mode,
    outcome:selected.id===incumbent?"retained":"improved",samples,repeats,distribution:work.distribution,workload:work.identity,elapsedMs:performance.now()-start,
    measurements:ranked.map(({entry,ratio,upper})=>({plan:entry.id,policies:entry.policies,
      medianPs:median(entry.times),lowerPs:quantile(entry.times,0.25),upperPs:quantile(entry.times,0.75),
      medianRatioBps:boundedPs(ratio),upperRatioBps:boundedPs(upper),
      payload:entry.estimate.payload.toString(),peak:entry.estimate.peak.toString(),
      shape:entry.shape,predictedPs:entry.estimate.work.toString()}))});
  return {status:"measured",body};
}
