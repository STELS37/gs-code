// Hosted parallel execution of the exact ordered affine fold algebra.
// Each worker receives only its own contiguous input chunk. The generated
// step is the same portable compiler output used for ordinary execution.
import {Worker} from "node:worker_threads";
import {availableParallelism} from "node:os";
import {createNativeWorkCoordinator} from "./native-work.mjs";
import {nativeResources,quoteNativeWorkspace,reserveNativeWorkspace} from "./native-resources.mjs";
import {compileNative,validateNativeProgram,nativeArguments,evaluateNative,runNativeProgram} from "./native-language.mjs";
import {compileNativeModule} from "./native-codegen.mjs";
import {synthesizeAffineFold,affineFoldFactor,summarizeAffineFold,composeAffineTransfers,applyAffineTransfer,executeAffineFold} from "./native-fold-synthesis.mjs";
import {synthesizeVectorFold,summarizeVectorFold,applyVectorFold,executeVectorFold} from "./native-vector-fold.mjs";
import {exactMatrixRuntime,multiplyExactMatrices} from "./native-recurrence-state.mjs";

const fail=message=>{throw new Error("GS affine fold: "+message);};
const foldWork=createNativeWorkCoordinator();
// Account cloned numerical/text payload, array references and copied
// worker configuration, not the V8 isolate's complete physical heap.
function copiedValueBytes(value){
  if(typeof value==="bigint")return 24+Math.ceil((value<0n?-value:value).toString(16).length/2);
  if(typeof value==="string")return 24+value.length*2;
  if(Array.isArray(value))return 24+value.reduce((n,v)=>n+8+copiedValueBytes(v),0);
  return 8;
}
function foldWorkspace(values,captures,source,vectorPlan,config){
  const inputBytes=copiedValueBytes(values);
  const perWorker=4096+source.length*4+copiedValueBytes(captures)+
    (vectorPlan?JSON.stringify(vectorPlan,(_,v)=>typeof v==="bigint"?v.toString():v).length*2:
      copiedValueBytes(config?.factor)+copiedValueBytes(config?.offset));
  return workers=>Math.min(Number.MAX_SAFE_INTEGER,inputBytes*2+perWorker*workers);
}
const asProgram=input=>typeof input==="string"?compileNative(input):validateNativeProgram(input);
export function describeNativeAffineFold(input,name){
  const program=asProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn)fail("unknown function "+name);
  const step=fn.body.op==="fold"?program.functions.find(f=>f.name===fn.body.callee):undefined,plan=synthesizeAffineFold(step)??synthesizeVectorFold(step);
  if(!plan)return {status:"not-applicable",semanticHash:program.semanticHash,function:name};
  return {status:"verified",semanticHash:program.semanticHash,function:name,step:step.name,
    evidence:plan.evidence,...(plan.rows?{width:plan.width,rows:plan.rows}:{multiplier:plan.multiplier,offset:plan.offset}),
    reduction:"ordered contiguous block summaries; no accumulator dependency between blocks"};
}
const moduleCache=new WeakMap();
function compiledStep(program,step){
  if(!moduleCache.has(step)){
    // The proved ring step has no callable dependencies. Compile only
    // that canonical declaration, not the user's whole program per worker.
    const unit=validateNativeProgram({schema:program.schema,functions:[step]});
    const source=compileNativeModule(unit,{collections:false}).source;
    const module=Promise.resolve(new Function(source.replace(/\bexport const nativeFunctions=/,"const nativeFunctions=")+"\nreturn {nativeFunctions};")());
    moduleCache.set(step,{source,module});
  }
  return moduleCache.get(step);
}
function workerEntry(source,step,vector){
  // The portable generated module is already compiler-validated.
  // Add the same summary algebra; avoid loading the compiler per worker.
  const runtime=vector?[...Object.values(exactMatrixRuntime),summarizeVectorFold]:[composeAffineTransfers,summarizeAffineFold];
  const code=source+"\nimport {parentPort,workerData} from 'node:worker_threads';\n"+
    runtime.map(fn=>fn.toString()).join("\n")+"\n"+
    "const {values,captures,config,flags,indexBase,plan}=workerData,metrics={};\n"+
    "const summary="+(vector?"summarizeVectorFold":"summarizeAffineFold")+"(nativeFunctions["+JSON.stringify(step)+"],values,captures,"+
    (vector?"plan,indexBase,0,metrics":"config,flags,indexBase,metrics")+");\n"+
    "parentPort.postMessage({summary,metrics});";
  return code;
}
function launch(entry,data){
  const worker=new Worker(entry,{eval:true,
    workerData:data,execArgv:process.execArgv.filter(s=>!s.startsWith("--input-type"))
  });
  const promise=new Promise((resolve,reject)=>{
    let completed=false;
    worker.once("message",message=>{completed=true;resolve(message);});
    worker.once("error",reject);
    worker.once("exit",code=>{if(!completed)reject(new Error("GS fold worker exited before producing a summary: "+code));});
  });
  return {worker,promise};
}
export async function runNativeAffineFold(input,name,args,{workers="auto",resources=nativeResources,work=foldWork}={}){
  if(workers!=="auto"&&(!Number.isSafeInteger(workers)||workers<1))fail("invalid worker count");
  const program=asProgram(input),functions=new Map(program.functions.map(f=>[f.name,f])),fn=functions.get(name);
  if(!fn)fail("unknown function "+name);
  const step=fn.body.op==="fold"?functions.get(fn.body.callee):undefined,plan=synthesizeAffineFold(step)??synthesizeVectorFold(step);
  if(!plan)return {result:runNativeProgram(program,name,args),execution:{strategy:"reference",workers:1},status:"not-applicable"};
  const env=nativeArguments(fn,args),memo=new Map();
  // Match the canonical eager call boundary. No worker begins before all
  // outer contracts and fold operands (including ignored ones) succeed.
  if(!fn.requires.every(e=>evaluateNative(e,env,functions,memo)))throw new Error("GS precondition failed for "+name);
  let [values,seed,...captures]=fn.body.args.map(e=>evaluateNative(e,env,functions,memo));
  const n=values.length;
  if(!n)return {status:"verified",result:seed,evidence:plan.evidence,execution:{strategy:"local",workers:1,inputLength:0}};
  const compiled=compiledStep(program,step),stepFn=(await compiled.module).nativeFunctions[step.name],
    vector=Boolean(plan.rows),flags=Number(plan.fixedMultiplier)+2*Number(plan.zeroOffset),config=vector?undefined:affineFoldFactor(stepFn,captures,flags);
  // Worker startup and cloning arbitrary BigInts are not free. Until a
  // workload-specific calibration exists, auto uses the optimized local
  // algorithm. An explicit worker count opts into the parallel plan.
  let limit=Math.min(workers==="auto"?1:workers,availableParallelism(),Math.max(n,1));
  const local=(extra={})=>{
    const metrics={},result=vector?executeVectorFold(stepFn,values,seed,captures,plan,metrics):executeAffineFold(stepFn,values,seed,captures,flags);
    return {status:"verified",result,evidence:plan.evidence,execution:{strategy:"local",workers:1,inputLength:n,...metrics,...extra}};
  };
  if(limit<=1||(vector?(plan.constantTransfer||plan.zeroMultiplier):(config.factor===0n||plan.zeroOffset&&plan.fixedMultiplier))){
    return (await work.computeGroup(1,(_,permit)=>local({permit}),{kind:"affine-fold"})).value;
  }
  // Check memory before acquiring a large worker set. No speculative
  // cache eviction just to discover whether the worker plan fits.
  const workspace=foldWorkspace(values,captures,compiled.source,vector?plan:undefined,config);
  const requested=limit;
  // No calibrated wall-time saving is available for this worker plan.
  // Prefer the local exact algorithm over displacing measured useful
  // resident data. Unmeasured disposable state may still be reclaimed.
  const parallelFits=count=>{
    const quote=quoteNativeWorkspace(resources,workspace(count));
    return quote.feasible&&quote.evictedUtilityNs===0;
  };
  while(limit>1&&!parallelFits(limit))limit=Math.floor(limit/2);
  if(limit<=1)return (await work.computeGroup(1,(_,permit)=>local({permit,parallelDeferred:"workspace-economy"}),
    {kind:"affine-fold"})).value;
  return (await work.computeGroup(limit,async(granted,permit)=>{
  limit=granted;
  if(limit<=1)return local({permit,parallelDeferred:"compute-capacity"});
  const lease=reserveNativeWorkspace(resources,"parallel-fold-workspace",workspace(limit),{maxEvictedUtilityNs:0});
  if(lease.status!=="reserved")return local({permit,parallelDeferred:lease.reason});
  try{
  let prefix=0;
  if(vector){
    const text=typeof values==="string";
    while(prefix<n&&seed.length!==plan.width){
      seed=stepFn(seed,text?BigInt(values.charCodeAt(prefix)):values[prefix],BigInt(prefix),...captures);
      prefix++;
    }
    limit=Math.min(limit,n-prefix);
    if(limit<=1){
      for(let i=prefix;i<n;i++)seed=stepFn(seed,text?BigInt(values.charCodeAt(i)):values[i],BigInt(i),...captures);
      return {status:"verified",result:seed,evidence:plan.evidence,execution:{strategy:"local",workers:1,inputLength:n,initialSteps:prefix,permit}};
    }
  }
  const jobs=[],chunks=[],entry=workerEntry(compiled.source,step.name,vector);
  try{
    for(let w=0;w<limit;w++){
      const start=prefix+Math.floor((n-prefix)*w/limit),end=prefix+Math.floor((n-prefix)*(w+1)/limit);
      chunks.push({start,end});
      jobs.push(launch(entry,{values:values.slice(start,end),captures,config,flags,indexBase:start,...(vector?{plan}:{})}));
    }
    const received=await Promise.all(jobs.map(j=>j.promise));
    let summaries=received.map(r=>r.summary),mergeDepth=0;
    while(summaries.length>1){
      const next=[];
      for(let i=0;i<summaries.length;i+=2)next.push(i+1<summaries.length?(vector?multiplyExactMatrices(summaries[i+1],summaries[i]):composeAffineTransfers(summaries[i],summaries[i+1])):summaries[i]);
      summaries=next;mergeDepth++;
    }
    return {status:"verified",result:vector?applyVectorFold(summaries[0],seed):applyAffineTransfer(summaries[0],seed),evidence:plan.evidence,
      execution:{strategy:"ordered-affine-workers",workers:limit,inputLength:n,chunks,mergeDepth,
        requestedWorkers:requested,permit,workspace:lease.quote,
        ...(vector?{stateWidth:plan.width,initialSteps:prefix}:{}),
        copiedInputElements:n-prefix,blockSummaries:received.reduce((v,r)=>v+(r.metrics.blocks??0),0),
        maxWorkerLiveSummaries:Math.max(...received.map(r=>r.metrics.maxLiveSummaries??0)),
        scope:"Actual worker threads; exact arithmetic, contiguous source order, no associative assumption about the original fold step."}};
  }finally{await Promise.allSettled(jobs.map(j=>j.worker.terminate()));}
  }finally{lease.release();}
  },{kind:"affine-fold"})).value;
}
