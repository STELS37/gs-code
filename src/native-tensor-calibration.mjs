// Explicit empirical precision selection. A graph's mathematical identity
// never changes because a particular calibrated binding is stored compactly.
import {compileNativeTensor,runNativeTensor} from "./native-tensor.mjs";
import {packedTensorFormats,packNativeTensorWeights,validateNativeTensorErrorBudget} from "./native-tensor-packed.mjs";
const fail=m=>{throw new Error("GS tensor calibration: "+m);};
function number(x){
  if(typeof x==="number")return x;
  if(x==="-0")return -0;
  if(x==="Infinity")return Infinity;
  if(x==="-Infinity")return -Infinity;
  if(x==="NaN")return NaN;
  fail("unexpected output value");
}
export function measureNativeTensorOutputError(reference,candidate){
  if(reference.length!==candidate.length)fail("output length mismatch");
  let finiteElements=0,changed=0,signedZeroChanges=0,nonfiniteMismatches=0,matchedNonfinite=0,maxAbsoluteError=0,sum=0,norm=0;
  for(let i=0;i<reference.length;i++){
    const a=number(reference[i]),b=number(candidate[i]),same=Object.is(a,b);
    if(!same)changed++;
    if(!Number.isFinite(a)||!Number.isFinite(b)){if(same)matchedNonfinite++;else nonfiniteMismatches++;continue;}
    finiteElements++;
    if(a===0&&b===0&&!same)signedZeroChanges++;
    const delta=b-a;maxAbsoluteError=Math.max(maxAbsoluteError,Math.abs(delta));sum+=delta*delta;norm+=a*a;
  }
  return {elements:reference.length,finiteElements,changed,signedZeroChanges,nonfiniteMismatches,matchedNonfinite,
    maxAbsoluteError:finiteElements?maxAbsoluteError:null,rmse:finiteElements?Math.sqrt(sum/finiteElements):null,
    relativeL2Error:finiteElements?(norm?Math.sqrt(sum/norm):sum===0?0:null):null};
}
function violations(metrics,budget){
  const errors=[];
  if(metrics.nonfiniteMismatches)errors.push({metric:"nonfiniteMismatches",actual:metrics.nonfiniteMismatches,limit:0});
  for(const [metric,limit] of Object.entries(budget)){
    const actual=metrics[metric];
    if(actual===null||actual>limit)errors.push({metric,actual,limit});
  }
  return errors;
}
function demandIncludes(model,binding,outputs){
  const {graph}=model,roots=model.outputs.filter(o=>outputs===undefined||outputs.includes(o.name)).map(o=>o.node);
  const seen=new Set(),pending=[...roots];
  while(pending.length){
    const id=pending.pop();if(seen.has(id))continue;seen.add(id);
    const node=graph.nodes[id];
    if(node.op==="tensor-input"&&node.name===binding)return true;
    for(const arg of node.args??[])pending.push(arg);
  }
  return false;
}
export function calibrateNativeTensorWeights(source,{binding,weights,cases,candidates=packedTensorFormats.map(format=>({format})),weightBudget={},outputBudget,outputs,backend="auto"}={}){
  const model=compileNativeTensor(source),input=model.inputs.find(i=>i.name===binding);
  if(!input||input.shape.length!==2)fail("expected a named rank-two model input");
  validateNativeTensorErrorBudget(weightBudget);
  validateNativeTensorErrorBudget(outputBudget);
  if(!Object.keys(outputBudget).length)fail("an explicit nonempty output error budget is required");
  if(!Array.isArray(cases)||!cases.length||cases.some(c=>!c||typeof c!=="object"||Array.isArray(c)||Object.hasOwn(c,binding)))fail("expected calibration input cases without the target weight binding");
  if(!Array.isArray(candidates)||!candidates.length)fail("expected candidate storage formats");
  if(outputs!==undefined&&(!Array.isArray(outputs)||!outputs.length||new Set(outputs).size!==outputs.length||outputs.some(o=>!model.outputs.some(x=>x.name===o))))fail("invalid output demand");
  if(!demandIncludes(model,binding,outputs))fail("the calibrated binding does not affect demanded outputs");
  const baseline=cases.map(c=>runNativeTensor(model,{...c,[binding]:weights},{outputs,backend:"js",reuseBuffers:false,fuseAttention:false}));
  let selected={format:"fp32",storageBytes:input.shape[0]*input.shape[1]*4},packed;
  const reports=[],seen=new Set();
  for(const candidate of candidates){
    if(!candidate||typeof candidate!=="object"||Array.isArray(candidate)||Object.keys(candidate).some(k=>!["format","groupSize"].includes(k)))fail("invalid candidate configuration");
    const {format,groupSize}=candidate,configuration={format,...(format==="int4"||format==="int8"?{groupSize:groupSize??64}:groupSize===undefined?{}:{groupSize})};
    const key=JSON.stringify(configuration);if(seen.has(key))fail("duplicate candidate configuration");seen.add(key);
    let w;
    try{w=packNativeTensorWeights(weights,{shape:input.shape,...configuration});}
    catch(e){if(e.code!=="GS_PACKED_OVERFLOW")throw e;reports.push({...configuration,status:"unrepresentable",reason:e.message});continue;}
    const weightViolations=violations(w.calibration,weightBudget);
    if(weightViolations.length){reports.push({...configuration,identity:w.identity,storageBytes:w.storageBytes,weightError:w.calibration,status:"weight-budget-failed",violations:weightViolations});continue;}
    const observed=cases.map((c,i)=>{
      const bindings={...c,[binding]:w};
      const decoded=runNativeTensor(model,bindings,{outputs,backend:"js",reuseBuffers:false,fuseAttention:false,directPackedWeights:false});
      const result=runNativeTensor(model,bindings,{outputs,backend});
      return {case:i,outputs:Object.fromEntries(Object.entries(baseline[i].outputs).map(([name,reference])=>{
        const error=measureNativeTensorOutputError(reference.data,decoded.outputs[name].data),violated=violations(error,outputBudget);
        const parity=measureNativeTensorOutputError(decoded.outputs[name].data,result.outputs[name].data);
        const executionEqual=parity.changed===0;
        return [name,{error,violations:violated,executionEqual,accepted:executionEqual&&violated.length===0}];
      })),execution:result.metrics};
    });
    const accepted=observed.every(c=>Object.values(c.outputs).every(o=>o.accepted));
    const worstRelativeL2=observed.reduce((worst,c)=>Math.max(worst,...Object.values(c.outputs).map(o=>o.error.relativeL2Error??Infinity)),0);
    const executionEqual=observed.every(c=>Object.values(c.outputs).every(o=>o.executionEqual));
    reports.push({...configuration,identity:w.identity,storageBytes:w.storageBytes,weightError:w.calibration,status:accepted?"accepted":executionEqual?"output-budget-failed":"execution-mismatch",observed});
    if(accepted&&(w.storageBytes<selected.storageBytes||packed&&w.storageBytes===selected.storageBytes&&
       (worstRelativeL2<selected.worstRelativeL2||worstRelativeL2===selected.worstRelativeL2&&key<selected.key))){
      packed=w;selected={...configuration,storageBytes:w.storageBytes,identity:w.identity,worstRelativeL2,key};
    }
  }
  const {key,worstRelativeL2,...choice}=selected;
  return {schema:"gs-code/native-tensor-calibration-v1",semanticHash:model.semanticHash,binding,caseCount:cases.length,
    weightBudget,outputBudget,selected:{...choice,...(packed?{worstRelativeL2Error:Number.isFinite(worstRelativeL2)?worstRelativeL2:null}:{})},reports,
    ...(packed?{packed}:{}),scope:"Empirical calibration on supplied cases and demanded outputs; not a universal error bound or real-model quality guarantee."};
}
