// Online selection consumes ordinary model steps, not duplicated probes.
// This benchmark independently repeats the exact requests solely to verify
// bitwise parity and compare wall/CPU cost on trained model checkpoints.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {importLlama2cCheckpoint} from "../src/native-llama2c.mjs";
import {createNativeLanguageModelSession,describeNativeLanguageExecutionFeedback,executeNativeLanguageMeasuredRequest,greedyNativeLanguageToken} from "../src/native-language-model.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const [path,promptText,trainText="22",validationText="5",stepsText="3"]=process.argv.slice(2);
const trainingRequests=Number(trainText),validationRequests=Number(validationText),steps=Number(stepsText);
if(!path||![trainingRequests,validationRequests,steps].every(n=>Number.isSafeInteger(n)&&n>0))throw Error("Usage: checkpoint [prompt token JSON] [training requests] [validation requests] [steps]");
const {model}=path.endsWith(".gguf")?importNativeGGUFLanguageModel(path):importLlama2cCheckpoint(path),
  prompt=JSON.parse(promptText??(model.config.vocabSize>10000?"[785,6722,315,9625,374]":"[1,15,41,63,29]"));
if(!Array.isArray(prompt)||!prompt.length||prompt.some(id=>!Number.isSafeInteger(id)||id<0||id>=model.config.vocabSize)||
    prompt.length+steps-1>model.config.maxSequenceLength||trainingRequests+validationRequests>model.config.vocabSize)throw Error("Invalid experiment extent");
const bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
function runFixed(ids,backend){
  const session=createNativeLanguageModelSession(model),outputs=[],generated=[],routes=[],phases=[],decisions=[];
  let input=ids;
  const cpu=process.cpuUsage(),start=performance.now();
  for(let i=0;i<steps;i++){
    const r=session.step(input,{backend,execution:"prepared"});
    outputs.push(r.data);
    const id=greedyNativeLanguageToken(r.data);generated.push(id);input=[id];
    const feedback=r.metrics.executionFeedback;
    routes.push(feedback?.route??backend);phases.push(feedback?.phase??"fixed");
    if(feedback?.decision)decisions.push(feedback.decision);
  }
  const wallMs=performance.now()-start,c=process.cpuUsage(cpu);
  assert.equal(session.describe().length,ids.length+steps-1);
  return {wallMs,cpuMs:(c.user+c.system)/1000,outputs,generated,routes,phases,decisions,metrics:{logitRows:steps}};
}
function run(ids,backend){
  if(backend!=="auto-measured")return runFixed(ids,backend);
  const cpu=process.cpuUsage(),started=performance.now(),
    {result,feedback}=executeNativeLanguageMeasuredRequest(model,ids,{maxNewTokens:steps,stopTokens:[]},(route,tokens)=>runFixed(tokens,route));
  const c=process.cpuUsage(cpu);
  return {...result,wallMs:performance.now()-started,cpuMs:(c.user+c.system)/1000,
    phases:Array(steps).fill(feedback.phase),decisions:feedback.decision?[feedback.decision]:[]};
}
const digest=createHash("sha256");
let comparedLogits=0,comparedTokens=0;
function pairs(first,count){
  const receipts={auto:[],"auto-measured":[]},routeCounts={},phaseCounts={};
  for(let j=0;j<count;j++){
    const i=first+j,ids=prompt.slice();ids[ids.length-1]=(ids.at(-1)+i)%model.config.vocabSize;
    const order=i%2?["auto-measured","auto"]:["auto","auto-measured"],runs={};
    for(const backend of order)runs[backend]=run(ids,backend);
    const a=runs.auto,b=runs["auto-measured"];
    for(let k=0;k<steps;k++){
      assert.ok(bits(a.outputs[k]).equals(bits(b.outputs[k])),"FP32 mismatch at request "+i+" step "+k);
      comparedLogits+=a.outputs[k].length;digest.update(bits(a.outputs[k]));
    }
    assert.deepEqual(a.generated,b.generated);comparedTokens+=steps;
    for(const [backend,r] of Object.entries(runs)){
      receipts[backend].push({wallMs:r.wallMs,cpuMs:r.cpuMs,routes:r.routes,phases:r.phases});
      if(backend==="auto-measured")for(let k=0;k<steps;k++){
        const route=r.routes[k],phase=r.phases[k];
        routeCounts[route]=(routeCounts[route]??0)+1;phaseCounts[phase]=(phaseCounts[phase]??0)+1;
      }
    }
  }
  return {requests:count,routeCounts,phaseCounts,medianWallMs:Object.fromEntries(Object.entries(receipts).map(([b,s])=>[b,median(s.map(r=>r.wallMs))])),
    medianCpuMs:Object.fromEntries(Object.entries(receipts).map(([b,s])=>[b,median(s.map(r=>r.cpuMs))])),
    pairedWins:receipts["auto-measured"].filter((r,i)=>r.wallMs<receipts.auto[i].wallMs).length,receipts};
}
const training=pairs(0,trainingRequests),trained=describeNativeLanguageExecutionFeedback(model),
  validation=pairs(trainingRequests,validationRequests),final=describeNativeLanguageExecutionFeedback(model);
assert.equal(final.requests,trainingRequests+validationRequests);
console.log(JSON.stringify({schema:"gs-code/native-language-feedback-benchmark-v1",modelIdentity:model.identity,layerCount:model.layerCount,
  parameterBytes:model.parameterBytes,backends:tensorBackendCapabilities().supported,prompt,steps,comparedLogits,comparedTokens,outputDigest:digest.digest("hex"),
  training,trained,validation,final,
  scope:"Actual pretrained model, fresh contexts, distinct final prompt IDs, alternating baseline and online execution; all FP32 logits compared bitwise. No speculative duplicate evaluation inside the online executor. Timing is local and includes route selection."},null,2));
