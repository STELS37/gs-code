import { readFileSync } from 'node:fs';
import { z } from './zero-dep-schema.mjs';
import { serveZeroDepCompatStdio as serveStdio, createGuidedMcpServer, registerEvolutionTools, openConfiguredEvolution } from './mcp-stdio.mjs';
import { compileNativeTensor, describeNativeTensor, runNativeTensor, compareNativeTensor, serializeNativeTensorResult, createNativeTensorMemo, planNativeTensorDevices, planNativeTensorLocalPlacement, runNativeTensorLocalPlacement, calibrateNativeTensorLocalPlacement } from './native-tensor.mjs';
import { tensorBackendNames, isTensorLinearBackend } from './native-tensor-backend.mjs';
import { runNativeTensorBatchRequest } from './native-tensor-portfolio.mjs';
import { configuredNativeExecutionKnowledge } from './native-execution-knowledge.mjs';
import { packNativeTensorWeights, exportNativeTensorWeights, packedTensorFormats, validateNativeTensorErrorBudget } from './native-tensor-packed.mjs';
import { createNativeTensorKVCache, describeNativeTensorKVCaches, serializeNativeTensorKVResult, nativeTensorKVCapabilities } from './native-tensor-kv.mjs';
import { compileNativeTensorDecoder, createNativeTensorDecoderSession, describeNativeTensorDecoderSessions, serializeNativeTensorDecoderStep, nativeTensorDecoderParameterShapes } from './native-tensor-decoder.mjs';

// The tensor tools expose the same canonical semantic graph and execution plans.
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

// --- merged from src/native-tensor-kv-mcp.mjs (R8) ---
// Resident cache controls share the existing tensor MCP session and backend.
// positive, revision reused from host module
const r8_kvDense=z.array(element);
const cache=z.string(),handle={cache,expectedRevision:revision};
const attention={maskMode:z.enum(["dense","prefix"]).optional(),queries:dense,queryHeads:positive.optional(),causal:z.boolean().optional(),offset:z.number().int().optional(),scale:element.optional(),backend:z.enum(tensorBackendNames.filter(b=>!isTensorLinearBackend(b))).optional()};
export function registerNativeTensorKVTools(register,{scope=""}={}){
  const caches=new Map();let serial=0;
  const find=id=>{const value=caches.get(id);if(!value)throw new Error("GS KV: unknown cache "+id);return value;};
  const save=value=>{const id="kv:"+(++serial);caches.set(id,value);return {cache:id,...value.describe()};};
  register("gs_tensor_kv","Manage resident KV pages, shared prefixes and atomic append-attention decode steps.",{
    request:z.discriminatedUnion("op",[
      z.strictObject({op:z.literal("create"),kvHeads:positive,keyWidth:positive,valueWidth:positive.optional(),pageTokens:positive.optional(),scope:z.string().optional()}),
      z.strictObject({op:z.literal("describe"),cache:cache.optional()}),
      z.strictObject({op:z.literal("append"),...handle,keys:dense,values:dense}),
      z.strictObject({op:z.literal("fork"),...handle}),
      z.strictObject({op:z.literal("truncate"),...handle,length:z.number().int().nonnegative()}),
      z.strictObject({op:z.literal("step"),...handle,keys:dense,values:dense,...attention}),
      z.strictObject({op:z.literal("release"),cache})
    ])
  },({request})=>{
    const {op,cache:id,...args}=request;
    if(op==="create")return save(createNativeTensorKVCache({...args,scope:args.scope??scope}));
    if(op==="describe"){
      if(id!==undefined)return {cache:id,...find(id).describe()};
      return {capabilities:nativeTensorKVCapabilities(),...describeNativeTensorKVCaches([...caches.values()]),handles:[...caches.keys()]};
    }
    const value=find(id);
    if(op==="append"){const {keys,values,...options}=args;return {cache:id,...value.append(keys,values,options)};}
    if(op==="fork")return save(value.fork(args));
    if(op==="truncate"){const {length,...options}=args;return {cache:id,...value.truncate(length,options)};}
    if(op==="step"){
      const {keys,values,queries,...options}=args,result=value.step(keys,values,queries,options);
      return {cache:id,state:result.cache,attention:serializeNativeTensorKVResult(result.attention)};
    }
    caches.delete(id);return {cache:id,released:true};
  },{stateful:true});
  register("gs_tensor_kv_attention","Evaluate causal or unmasked grouped-query attention directly against resident pages.",{...handle,...attention},({cache:id,queries,...options})=>
    serializeNativeTensorKVResult(find(id).attend(queries,options)));
}

// --- merged from src/native-tensor-decoder-mcp.mjs (R8) ---
// Stateful model-level decoder tools in the existing tensor MCP session.
// Model handles own parameters; context handles own only their KV history.
const positive=z.number().int().positive(),revision=z.number().int().nonnegative().optional();
const config=z.strictObject({hiddenSize:positive,queryHeads:positive,kvHeads:positive.optional(),headWidth:positive.optional(),intermediateSize:positive,
  epsilon:z.number().positive().optional(),ropeTheta:z.number().positive().optional(),ropeLayout:z.enum(["split-half","interleaved"]).optional(),pageTokens:positive.optional(),qkNorm:z.boolean().optional()});
export function registerNativeTensorDecoderTools(register,{bindings,dense,selectMemo=()=>undefined}){
  const models=new Map(),contexts=new Map();let serial=0;
  const modelFor=id=>{const model=models.get(id);if(!model)throw Error("GS decoder: unknown model "+id);return model;};
  const contextFor=id=>{const context=contexts.get(id);if(!context)throw Error("GS decoder: unknown context "+id);return context;};
  const save=session=>{const context="decoder-context:"+(++serial);contexts.set(context,session);return {context,state:session.describe()};};
  const handle={context:z.string(),expectedRevision:revision};
  register("gs_tensor_decoder","Load resident Transformer weights, open independent contexts, and execute incremental hidden-state decode.",{request:z.discriminatedUnion("op",[
    z.strictObject({op:z.literal("shapes"),config}),
    z.strictObject({op:z.literal("load"),config,layers:z.array(bindings)}),
    z.strictObject({op:z.literal("open"),model:z.string()}),
    z.strictObject({op:z.literal("describe"),context:z.string().optional()}),
    z.strictObject({op:z.literal("step"),...handle,hidden:dense,backend:z.enum(tensorBackendNames).optional(),attentionBackend:z.enum(tensorBackendNames.filter(b=>!isTensorLinearBackend(b))).optional(),execution:z.enum(["prepared","prepared-host","prepared-resident","dynamic"]).optional(),reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()}),
    z.strictObject({op:z.literal("fork"),...handle}),
    z.strictObject({op:z.literal("truncate"),...handle,length:z.number().int().nonnegative()}),
    z.strictObject({op:z.literal("releaseContext"),context:z.string()}),
    z.strictObject({op:z.literal("releaseModel"),model:z.string()})
  ])},({request})=>{
    const {op,context,model,...args}=request;
    if(op==="shapes")return {shapes:nativeTensorDecoderParameterShapes(args.config)};
    if(op==="load"){
      const value=compileNativeTensorDecoder(args),id="decoder-model:"+(++serial);
      models.set(id,value);return {model:id,description:value};
    }
    if(op==="open")return save(createNativeTensorDecoderSession(modelFor(model)));
    if(op==="describe"){
      if(context!==undefined)return {context,state:contextFor(context).describe()};
      return {models:[...models].map(([id,m])=>({model:id,identity:m.identity,parameterBytes:m.parameterBytes})),
        contexts:[...contexts.keys()],sharing:describeNativeTensorDecoderSessions([...contexts.values()])};
    }
    if(op==="releaseModel"){modelFor(model);models.delete(model);return {model,released:true};}
    const session=contextFor(context);
    if(op==="step"){const {hidden,reuseComputations,...options}=args;return {context,...serializeNativeTensorDecoderStep(session.step(hidden,{...options,memo:selectMemo(reuseComputations)}))};}
    if(op==="fork")return save(session.fork(args));
    if(op==="truncate"){const {length,...options}=args;return {context,state:session.truncate(length,options)};}
    contexts.delete(context);return {context,released:true};
  },{stateful:true});
}

// --- Merged from src/native-tensor-mcp.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Explicit empirical precision selection. A graph's mathematical identity
// never changes because a particular calibrated binding is stored compactly.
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
