// The tensor tools expose the same canonical semantic graph and execution plans.
import {readFileSync} from "node:fs";
import {z} from "./zero-dep-schema.mjs";
import {serveZeroDepCompatStdio as serveStdio} from "./zero-dep-mcp.mjs";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {compileNativeTensor,describeNativeTensor,runNativeTensor,compareNativeTensor,serializeNativeTensorResult,createNativeTensorMemo,planNativeTensorDevices,planNativeTensorLocalPlacement,runNativeTensorLocalPlacement,calibrateNativeTensorLocalPlacement} from "./native-tensor.mjs";
import {tensorBackendNames} from "./native-tensor-backend.mjs";
import {runNativeTensorBatchRequest} from "./native-tensor-portfolio.mjs";
import {configuredNativeExecutionKnowledge} from "./native-execution-knowledge.mjs";
import {packNativeTensorWeights,exportNativeTensorWeights,packedTensorFormats} from "./native-tensor-packed.mjs";
import {calibrateNativeTensorWeights} from "./native-tensor-calibration.mjs";
import {registerNativeTensorKVTools} from "./native-tensor-kv-mcp.mjs";
import {registerNativeTensorDecoderTools} from "./native-tensor-decoder-mcp.mjs";
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const dense=z.array(z.union([z.number(),z.enum(["NaN","Infinity","+Infinity","-Infinity","-0"])]));
const packed=z.strictObject({schema:z.literal("gs-code/native-packed-weights-v1"),shape:z.tuple([z.number().int().positive(),z.number().int().positive()]),format:z.enum(packedTensorFormats),groupSize:z.number().int().positive().optional(),data:z.string(),scales:z.string(),identity:z.string()});
const bindings=z.record(z.string(),z.union([dense,packed]));
const budget=z.strictObject({maxAbsoluteError:z.number().nonnegative().optional(),rmse:z.number().nonnegative().optional(),relativeL2Error:z.number().nonnegative().optional(),changed:z.number().int().nonnegative().optional(),signedZeroChanges:z.number().int().nonnegative().optional()});
const link=z.strictObject({from:z.string(),to:z.string(),latencyNs:z.number().nonnegative(),nsPerByte:z.number().nonnegative(),
  extents:z.array(z.strictObject({bytes:z.number().int().positive(),ns:z.number().nonnegative()})).optional()});
const kernelCosts=z.record(z.string(),z.array(z.strictObject({engine:z.string(),computeNs:z.number().nonnegative(),scratchBytes:z.number().int().nonnegative().optional()})));
const localProfile=z.strictObject({schema:z.literal("gs-code/local-tensor-placement-profile-v1"),semanticHash:z.string(),environment:z.string(),
  linearCapacityBytes:z.number().int().nonnegative(),outputs:z.array(z.string()),kernelCosts,links:z.array(link),
  samples:z.number().int().min(3).max(31),measuredKernels:z.number().int().nonnegative(),checkedValues:z.number().int().nonnegative(),
  rejected:z.array(z.strictObject({node:z.number().int().nonnegative(),engine:z.string(),reason:z.string()})),
  workspaceBytes:z.number().int().nonnegative(),scope:z.string(),identity:z.string()});
const localPlacement=z.strictObject({profile:localProfile,hostCapacityBytes:z.number().int().nonnegative().optional(),
  linearCapacityBytes:z.number().int().nonnegative().optional(),workspaceCapacityBytes:z.number().int().nonnegative().optional(),
  maxStates:z.number().int().min(1).max(4096).optional()});
const placement=z.strictObject({
  outputs:z.array(z.string()).optional(),
  domains:z.array(z.strictObject({id:z.string(),capacityBytes:z.number().int().nonnegative(),pinnedBytes:z.number().int().nonnegative().optional()})),
  engines:z.array(z.strictObject({id:z.string(),available:z.boolean(),numericPolicy:z.string(),outputDomain:z.string(),readDomains:z.array(z.string())})),
  links:z.array(link).optional(),
  inputDomains:z.record(z.string(),z.string()),outputDomain:z.string(),
  kernelCosts,
  maxStates:z.number().int().min(1).max(4096).optional()
});
export function createNativeTensorMcpServer(input,{research,executionKnowledge=configuredNativeExecutionKnowledge()}={}){
  const model=compileNativeTensor(input),memo=createNativeTensorMemo(),adaptiveMemo=createNativeTensorMemo({policy:"adaptive"});
  const selectMemo=value=>value==="auto"?adaptiveMemo:value?memo:undefined;
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-tensor",version,mode:"tensor",
    instructions:"Inspect native f32 tensor shapes, shared semantic DAG and execution plans. Run the reference or optimized CPU schedule; compare concrete outputs and live logical buffer costs. No GPU or hardware energy measurement is implied."});
  register("gs_tensor_describe","Inspect canonical tensor identity, shapes and selected schedule; optionally plan explicit physical memory domains.",
    {baseline:z.boolean().optional(),includeGraph:z.boolean().optional(),placement:placement.optional(),localPlacement:localPlacement.optional()},({baseline,includeGraph,placement,localPlacement})=>{
      if(placement&&localPlacement)throw Error("Select one physical placement problem");
      return {...describeNativeTensor(model,{optimize:!baseline,includeGraph,outputs:placement?.outputs??localPlacement?.profile.outputs}),
        ...(placement?{devicePlacement:planNativeTensorDevices(model,placement)}:{}),
        ...(localPlacement?{devicePlacement:planNativeTensorLocalPlacement(model,localPlacement)}:{})};
    });
  register("gs_tensor_placement_profile","Measure exact local dense tensor kernels and transfer costs on representative bindings.",
    {bindings:z.record(z.string(),dense),outputs:z.array(z.string()).optional(),samples:z.number().int().min(3).max(31).optional(),
      linearCapacityBytes:z.number().int().nonnegative().optional()},({bindings,...options})=>calibrateNativeTensorLocalPlacement(model,bindings,options));
  register("gs_tensor_run","Evaluate the typed tensor graph with an optional hardware backend.",{bindings,baseline:z.boolean().optional(),outputs:z.array(z.string()).optional(),backend:z.enum(tensorBackendNames).optional(),reuseRows:z.boolean().optional(),reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional(),localPlacement:localPlacement.optional()},({bindings,baseline,outputs,backend,reuseRows,reuseComputations,localPlacement})=>{
    if(localPlacement){
      if(baseline||backend!==undefined||reuseRows!==undefined||reuseComputations)throw Error("Local placement selects its own exact dense execution route");
      return serializeNativeTensorResult(runNativeTensorLocalPlacement(model,bindings,{...localPlacement,outputs}));
    }
    if(baseline&&backend!==undefined&&backend!=="js")throw new Error("Baseline requires JS reference backend");
    return serializeNativeTensorResult(runNativeTensor(model,bindings,{reuseBuffers:!baseline,outputs,backend:baseline?"js":backend,reuseRows:baseline?false:reuseRows,memo:baseline?undefined:selectMemo(reuseComputations)}));
  });
  const batchOptions=z.strictObject({outputs:z.array(z.string()).optional(),localPlacement:localPlacement.optional(),
    workspaceCapacityBytes:z.number().int().nonnegative().optional(),memoBytes:z.number().int().nonnegative().optional(),
    samples:z.number().int().min(3).max(31).optional(),validationSamples:z.number().int().min(3).max(31).optional(),
    minGainBps:z.number().int().min(0).max(9999).optional()});
  const batchBindings=z.array(z.record(z.string(),dense)).min(1);
  register("gs_tensor_batch","Describe, explicitly measure, or execute a whole dense request batch. Reuse local verified timing evidence across sessions.",
    {request:z.strictObject({op:z.enum(["describe","tune","run"]),cases:batchBindings.optional(),
      validationCases:batchBindings.optional(),options:batchOptions.optional(),fresh:z.boolean().optional()})},
    ({request})=>runNativeTensorBatchRequest(model,request,{knowledge:executionKnowledge}));
  register("gs_tensor_compare","Compare reference JS and optimized hardware execution including logical working memory.",{bindings,outputs:z.array(z.string()).optional(),backend:z.enum(tensorBackendNames).optional(),reuseRows:z.boolean().optional(),reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()},({bindings,outputs,backend,reuseRows,reuseComputations})=>compareNativeTensor(model,bindings,{outputs,backend,reuseRows,memo:selectMemo(reuseComputations)}));
  register("gs_tensor_pack","Explicitly convert a rank-two input into compact weights with measured error.",{binding:z.string(),weights:dense,format:z.enum(packedTensorFormats),groupSize:z.number().int().positive().optional(),budget:budget.optional()},({binding,weights,...options})=>{
    const input=model.inputs.find(i=>i.name===binding);
    if(!input)throw new Error("Unknown weight input "+binding);
    const w=packNativeTensorWeights(weights,{shape:input.shape,...options});
    return {binding,weights:w,packed:exportNativeTensorWeights(w)};
  });
  register("gs_tensor_calibrate","Select the smallest weight representation satisfying explicit output error budgets across supplied cases.",{binding:z.string(),weights:dense,cases:z.array(bindings),candidates:z.array(z.strictObject({format:z.enum(packedTensorFormats),groupSize:z.number().int().positive().optional()})).optional(),weightBudget:budget.optional(),outputBudget:budget,outputs:z.array(z.string()).optional(),backend:z.enum(tensorBackendNames).optional()},args=>{
    const {packed,...report}=calibrateNativeTensorWeights(model,args);
    return {...report,...(packed?{packed:exportNativeTensorWeights(packed)}:{})};
  });
  registerNativeTensorKVTools(register,{scope:model.semanticHash});
  registerNativeTensorDecoderTools(register,{bindings,dense,selectMemo});
  if(research)registerEvolutionTools(register,research);
  return finish({research});
}
export async function serveNativeTensor({modelPath,evolutionStore,catalog}){
  const model=compileNativeTensor(readFileSync(modelPath,"utf8")),research=await openConfiguredEvolution({evolutionStore,catalog});
  return serveStdio(()=>createNativeTensorMcpServer(model,{research,executionKnowledge:configuredNativeExecutionKnowledge(evolutionStore)}));
}
