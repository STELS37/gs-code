// Reproduce actual CPU arena release and reconstruction under a shared
// disposable budget. Optionally exercise the same policy on a checkpoint.
// node --expose-gc scripts/benchmark-native-tensor-resources.mjs [checkpoint]
import assert from "node:assert/strict";
import {createNativeResourcePool,nativeResources} from "../src/native-resources.mjs";
import {compileNativeTensor,prepareNativeTensorExecution,describeNativeTensorPreparedExecutions} from "../src/native-tensor.mjs";
import {importLlama2cCheckpoint} from "../src/native-llama2c.mjs";
import {createNativeLanguageModelSession,describeNativeLanguageModelParameterStorage} from "../src/native-language-model.mjs";
if(!global.gc)throw Error("Run with node --expose-gc");
const collect=()=>{for(let i=0;i<5;i++)global.gc();return process.memoryUsage();};
const rows=1048576,pool=createNativeResourcePool({maxBytes:64*1024*1024});
const baseline=collect();
const executors=[1,2,3,4].map(n=>prepareNativeTensorExecution(compileNativeTensor(
  `input x:f32(${rows*n});output y=relu(x);`),{},{backend:"js",resources:pool}));
const loaded=collect(),storageBefore=describeNativeTensorPreparedExecutions(executors),accountBefore=pool.stats();
const pressure=pool.setBudget(0),released=collect(),storageAfter=describeNativeTensorPreparedExecutions(executors);
assert.equal(pressure.estimatedBytes,0);assert.equal(storageAfter.residentArenaBytes,0);
const input=new Float32Array(rows);input[0]=-1;input[1]=3;
const started=performance.now(),result=executors[0].run({x:input}),rebuildMs=performance.now()-started;
assert.equal(result.outputs.y.data[0],0);assert.equal(result.outputs.y.data[1],3);
assert.equal(pool.stats().estimatedBytes,0);
assert.equal(executors[0].describe().workspace.builds,2);
const report={schema:"gs-code/native-tensor-resource-benchmark-v1",
  cpu:{arenaCount:executors.length,initialBytes:storageBefore.residentArenaBytes,retainedBytes:storageAfter.residentArenaBytes,
    reclaimedBytes:pressure.reclaimedBytes-accountBefore.reclaimedBytes,
    arrayBuffers:{baseline:baseline.arrayBuffers,before:loaded.arrayBuffers,after:released.arrayBuffers,released:loaded.arrayBuffers-released.arrayBuffers},
    rebuildMs,verified:true}};
if(process.argv[2]){
  const {model}=importLlama2cCheckpoint(process.argv[2]),reference=createNativeLanguageModelSession(model),
    limited=createNativeLanguageModelSession(model),prefix=Array.from({length:128},(_,i)=>1+i%(model.config.vocabSize-2));
  if(model.config.maxSequenceLength<129)throw Error("Checkpoint context too short for experiment");
  const originalWeights=describeNativeLanguageModelParameterStorage(model),initial=reference.step(prefix,{backend:"js"});
  const warm=nativeResources.stats(),plan=limited.plan({tokens:prefix.length,backend:"js"}).selected;
  const retained=limited.step(prefix,{backend:"js",memoryBudgetBytes:plan.peakBytes});
  assert.deepEqual(retained.data,initial.data);
  const planned=limited.plan({tokens:1,backend:"js"}).selected,
    expected=reference.step([42],{backend:"js"}),actual=limited.step([42],{backend:"js",memoryBudgetBytes:planned.peakBytes});
  assert.deepEqual(actual.data,expected.data);
  assert.deepEqual(describeNativeLanguageModelParameterStorage(model),originalWeights);
  report.model={modelIdentity:model.identity,promptTokens:prefix.length,verifiedLogits:initial.data.length+actual.data.length,
    parameterBytes:originalWeights.physicalPayloadBytes,kvReservedBytes:limited.describe().cache.reservedBytes,
    beforeDecodeRetainedBytes:actual.metrics.resourcePressure.beforeBytes,afterDecodeRetainedBytes:actual.metrics.resourcePressure.afterBytes,
    decodeReclaimedBytes:actual.metrics.resourcePressure.reclaimedBytes,decodeCacheBudgetBytes:actual.metrics.resourcePressure.cacheBudgetBytes,
    prefillCacheBytes:warm.kinds["tensor-prepared-arena"]?.estimatedBytes??0,
    selectedDecodePeakBytes:actual.metrics.memoryPlan.peakBytes,configuredCacheBudgetBytes:nativeResources.stats().maxBytes};
}
console.log(JSON.stringify(report,null,2));
