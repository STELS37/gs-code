// Hosted parallel execution of the exact ordered affine fold algebra.
// Each worker receives only its own contiguous input chunk. The generated
// step is the same portable compiler output used for ordinary execution.
import {Worker} from "node:worker_threads";
import {availableParallelism} from "node:os";
import {compileNative,validateNativeProgram,nativeArguments,evaluateNative,runNativeProgram} from "./native-language.mjs";
import {compileNativeModule} from "./native-codegen.mjs";
import {synthesizeAffineFold,affineFoldFactor,summarizeAffineFold,composeAffineTransfers,applyAffineTransfer,executeAffineFold} from "./native-fold-synthesis.mjs";

const fail=message=>{throw new Error("GS affine fold: "+message);};
const asProgram=input=>typeof input==="string"?compileNative(input):validateNativeProgram(input);
export function describeNativeAffineFold(input,name){
  const program=asProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn)fail("unknown function "+name);
  const step=fn.body.op==="fold"?program.functions.find(f=>f.name===fn.body.callee):undefined,plan=synthesizeAffineFold(step);
  if(!plan)return {status:"not-applicable",semanticHash:program.semanticHash,function:name};
  return {status:"verified",semanticHash:program.semanticHash,function:name,step:step.name,
    evidence:plan.evidence,multiplier:plan.multiplier,offset:plan.offset,
    reduction:"ordered contiguous block summaries; no accumulator dependency between blocks"};
}
const moduleCache=new WeakMap();
function compiledStep(program,step){
  if(!moduleCache.has(step)){
    // The proved ring step has no callable dependencies. Compile only
    // that canonical declaration, not the user's whole program per worker.
    const unit=validateNativeProgram({schema:program.schema,functions:[step]});
    const source=compileNativeModule(unit,{collections:false}).source;
    moduleCache.set(step,{source,module:import("data:text/javascript,"+encodeURIComponent(source))});
  }
  return moduleCache.get(step);
}
function workerEntry(source,step){
  // The portable generated module is already compiler-validated.
  // Add the same summary algebra; avoid loading the compiler per worker.
  const code=source+"\nimport {parentPort,workerData} from 'node:worker_threads';\n"+
    composeAffineTransfers.toString()+"\n"+summarizeAffineFold.toString()+"\n"+
    "const {values,captures,config,flags,indexBase}=workerData,metrics={};\n"+
    "const summary=summarizeAffineFold(nativeFunctions["+JSON.stringify(step)+"],values,captures,config,flags,indexBase,metrics);\n"+
    "parentPort.postMessage({summary,metrics});";
  return new URL("data:text/javascript,"+encodeURIComponent(code));
}
function launch(entry,data){
  const worker=new Worker(entry,{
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
export async function runNativeAffineFold(input,name,args,{workers="auto"}={}){
  if(workers!=="auto"&&(!Number.isSafeInteger(workers)||workers<1))fail("invalid worker count");
  const program=asProgram(input),functions=new Map(program.functions.map(f=>[f.name,f])),fn=functions.get(name);
  if(!fn)fail("unknown function "+name);
  const step=fn.body.op==="fold"?functions.get(fn.body.callee):undefined,plan=synthesizeAffineFold(step);
  if(!plan)return {result:runNativeProgram(program,name,args),execution:{strategy:"reference",workers:1},status:"not-applicable"};
  const env=nativeArguments(fn,args),memo=new Map();
  // Match the canonical eager call boundary. No worker begins before all
  // outer contracts and fold operands (including ignored ones) succeed.
  if(!fn.requires.every(e=>evaluateNative(e,env,functions,memo)))throw new Error("GS precondition failed for "+name);
  const [values,seed,...captures]=fn.body.args.map(e=>evaluateNative(e,env,functions,memo));
  const n=values.length;
  if(!n)return {status:"verified",result:seed,evidence:plan.evidence,execution:{strategy:"local",workers:1,inputLength:0}};
  const compiled=compiledStep(program,step),stepFn=(await compiled.module).nativeFunctions[step.name],
    flags=Number(plan.fixedMultiplier)+2*Number(plan.zeroOffset),config=affineFoldFactor(stepFn,captures,flags);
  // Worker startup and cloning arbitrary BigInts are not free. Until a
  // workload-specific calibration exists, auto uses the optimized local
  // algorithm. An explicit worker count opts into the parallel plan.
  const limit=Math.min(workers==="auto"?1:workers,availableParallelism(),Math.max(n,1));
  if(limit<=1||config.factor===0n||(plan.zeroOffset&&plan.fixedMultiplier)){
    return {status:"verified",result:executeAffineFold(stepFn,values,seed,captures,flags),evidence:plan.evidence,
      execution:{strategy:"local",workers:1,inputLength:n}};
  }
  const jobs=[],chunks=[],entry=workerEntry(compiled.source,step.name);
  try{
    for(let w=0;w<limit;w++){
      const start=Math.floor(n*w/limit),end=Math.floor(n*(w+1)/limit);
      chunks.push({start,end});
      jobs.push(launch(entry,{values:values.slice(start,end),captures,config,flags,indexBase:start}));
    }
    const received=await Promise.all(jobs.map(j=>j.promise));
    let summaries=received.map(r=>r.summary),mergeDepth=0;
    while(summaries.length>1){
      const next=[];
      for(let i=0;i<summaries.length;i+=2)next.push(i+1<summaries.length?composeAffineTransfers(summaries[i],summaries[i+1]):summaries[i]);
      summaries=next;mergeDepth++;
    }
    return {status:"verified",result:applyAffineTransfer(summaries[0],seed),evidence:plan.evidence,
      execution:{strategy:"ordered-affine-workers",workers:limit,inputLength:n,chunks,mergeDepth,
        copiedInputElements:n,blockSummaries:received.reduce((v,r)=>v+r.metrics.blocks,0),
        maxWorkerLiveSummaries:Math.max(...received.map(r=>r.metrics.maxLiveSummaries??0)),
        scope:"Actual worker threads; exact arithmetic, contiguous source order, no associative assumption about the original fold step."}};
  }finally{await Promise.allSettled(jobs.map(j=>j.worker.terminate()));}
}
