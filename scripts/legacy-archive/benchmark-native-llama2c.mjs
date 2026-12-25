// Reproduce inference against the independent upstream llama2.c implementation.
// Arguments are local files; no network access, installation or download.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve,dirname,basename} from "node:path";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {importLlama2cCheckpoint,loadLlama2cTokenizer,generateLlama2cText} from "../src/native-llama2c.mjs";
import {createNativeLanguageModelSession,greedyNativeLanguageToken} from "../src/native-language-model.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const [checkpoint,tokenizerPath,referenceSource,stepsArg="48",roundsArg="5",backend="auto"]=process.argv.slice(2);
const steps=Number(stepsArg),rounds=Number(roundsArg);
if(!checkpoint||!tokenizerPath||!referenceSource||![steps,rounds].every(x=>Number.isSafeInteger(x)&&x>0))throw Error("Usage: checkpoint tokenizer upstream-run.c [new tokens] [rounds] [backend]");
const {model,source}=importLlama2cCheckpoint(checkpoint),tokenizer=loadLlama2cTokenizer(tokenizerPath,model.config.vocabSize);
const dir=mkdtempSync(join(tmpdir(),"gs-llama2c-"));
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
try{
  const harness=join(dir,"reference.c"),exe=join(dir,"reference");
  writeFileSync(harness,`#define TESTING
#include "${basename(referenceSource)}"
int main(int argc,char **argv) {
  if(argc!=5&&argc!=6)return 1;
  int emit=argc==5;double prefill_ms=0,decode_ms=0;
  Transformer t; Tokenizer tok;
  build_transformer(&t,argv[1]);build_tokenizer(&tok,argv[2],t.config.vocab_size);
  int n=0,capacity=(int)strlen(argv[3])+3;
  int *ids=calloc(capacity,sizeof(int)); if(!ids)return 2;
  encode(&tok,argv[3],1,0,ids,&n);
  printf("{\\"prompt\\":[");
  for(int i=0;i<n;i++)printf("%s%d",i?",":"",ids[i]);
  printf("],\\"rows\\":[");
  int token=ids[0],steps=atoi(argv[4]),generated=0,pos=0;
  for(;pos<t.config.seq_len;pos++){
    struct timespec a,b;clock_gettime(CLOCK_MONOTONIC,&a);
    float *logits=forward(&t,token,pos);int next=sample_argmax(logits,t.config.vocab_size);
    clock_gettime(CLOCK_MONOTONIC,&b);
    double ms=(b.tv_sec-a.tv_sec)*1000.0+(b.tv_nsec-a.tv_nsec)*1e-6;
    if(pos<n)prefill_ms+=ms;else decode_ms+=ms;
    if(emit){
      printf("%s{\\"token\\":%d,\\"argmax\\":%d,\\"logits\\":[",pos?",":"",token,next);
      for(int j=0;j<t.config.vocab_size;j++)printf("%s%.9g",j?",":"",logits[j]);
      printf("]}");
    }
    if(pos+1<n)token=ids[pos+1];else{
      if(next==1||next==2||++generated>=steps)break;
      token=next;
    }
  }
  printf("],\\"prefillMs\\":%.9g,\\"decodeMs\\":%.9g,\\"decodeSteps\\":%d}\\n",prefill_ms,decode_ms,pos+1-n);free(ids);free_tokenizer(&tok);free_transformer(&t);return 0;
}
`);
  execFileSync(process.env.CC??"cc",["-O3","-ffp-contract=off","-I",dirname(resolve(referenceSource)),harness,"-o",exe,"-lm"],{stdio:"inherit"});
  const prompts=["Once upon a time","The little dog","A happy girl"],reports=[];
  for(const prompt of prompts){
    const reference=JSON.parse(execFileSync(exe,[resolve(checkpoint),resolve(tokenizerPath),prompt,String(steps)],{encoding:"utf8",maxBuffer:64*1024*1024}));
    assert.deepEqual(tokenizer.encode(prompt),reference.prompt);
    const backends=[...tensorBackendCapabilities().supported,"auto"];
    let firstValues,maxAbsoluteError=0,sumError=0,sumReference=0,matchedArgmax=0,elements=0,allBackendsEqual=true;
    for(const backend of backends){
      const s=createNativeLanguageModelSession(model),values=[];
      for(const row of reference.rows){
        const actual=s.step([row.token],{backend}).data;values.push(...actual);
        if(backend==="js"){
          if(greedyNativeLanguageToken(actual)===row.argmax)matchedArgmax++;
          for(let i=0;i<actual.length;i++){
            const delta=actual[i]-row.logits[i];maxAbsoluteError=Math.max(maxAbsoluteError,Math.abs(delta));
            sumError+=delta*delta;sumReference+=row.logits[i]**2;elements++;
          }
        }
      }
      if(firstValues)assert.deepEqual(values,firstValues,backend+" "+prompt);else firstValues=values;
    }
    const residentParity=backends.includes("wasm-simd");
    if(residentParity){
      const s=createNativeLanguageModelSession(model),values=[];
      for(const row of reference.rows){
        const actual=s.step([row.token],{backend:"wasm-simd",execution:"prepared-resident"});
        assert.equal(actual.metrics.parameterCopyBytes,0);
        values.push(...actual.data);
      }
      assert.deepEqual(values,firstValues,"resident WASM "+prompt);
    }
    assert.equal(matchedArgmax,reference.rows.length,"reference argmax parity "+prompt);
    const generation=generateLlama2cText(model,tokenizer,prompt,{maxNewTokens:steps});
    const expected=reference.rows.slice(reference.prompt.length-1).map(r=>r.argmax).filter(t=>t!==1&&t!==2);
    assert.deepEqual(generation.generatedTokens,expected,prompt);
    // Check prefill and sequential decode equivalence for every input logit.
    const batch=createNativeLanguageModelSession(model).step(reference.prompt,{backend:"js",logits:"all"});
    assert.deepEqual([...batch.data],firstValues.slice(0,batch.data.length));
    // Warm schedules, then rotate order to reduce timing bias.
    const strategies=backend==="wasm-simd"?["prepared","prepared-resident","prepared-host","dynamic"]:["prepared","dynamic"];
    const timings=Object.fromEntries(strategies.map(s=>[s,[]])),referenceTimes=[];
    for(const execution of strategies){
      const r=generateLlama2cText(model,tokenizer,prompt,{maxNewTokens:steps,backend,execution});
      assert.deepEqual(r.generatedTokens,expected);
    }
    for(let i=0;i<rounds;i++){
      const c=JSON.parse(execFileSync(exe,[resolve(checkpoint),resolve(tokenizerPath),prompt,String(steps),"timing"],{encoding:"utf8"}));
      const order=strategies.map((_,j)=>strategies[(i+j)%strategies.length]);
      for(const execution of order){
        const r=generateLlama2cText(model,tokenizer,prompt,{maxNewTokens:steps,backend,execution});
        assert.deepEqual(r.generatedTokens,expected);assert.equal(c.decodeSteps,r.metrics.decodeSteps);
        timings[execution].push(r.metrics);
      }
      referenceTimes.push(c);
    }
    const times=timings.prepared,dynamic=timings.dynamic;
    const session=createNativeLanguageModelSession(model),prefill=session.step(reference.prompt,{backend});
    const step=session.step([greedyNativeLanguageToken(prefill.data)],{backend});
    const storage=step.metrics.decoder.preparedStorage;
    const residentTimes=timings["prepared-resident"];
    const programs=[step.metrics.head,...step.metrics.decoder.perLayer.flatMap(l=>[l.projection,l.feedForward])].map(m=>m.prepared?.wasmProgram).filter(Boolean);
    const unique=new Map(programs.map(p=>[p.moduleHash,p]));
    const compiled=programs.length?{invocations:programs.length,uniqueModules:unique.size,moduleBytes:[...unique.values()].reduce((s,p)=>s+p.moduleBytes,0),
      ...Object.fromEntries(["nativeOperations","hostOperations","inputLoads","hostExpCalls","simdElementwiseElements"].map(k=>[k,programs.reduce((s,p)=>s+p[k],0)]))}:undefined;
    let resident;
    if(residentTimes){
      const s=createNativeLanguageModelSession(model),p=s.step(reference.prompt,{backend,execution:"prepared-resident"}),
        r=s.step([greedyNativeLanguageToken(p.data)],{backend,execution:"prepared-resident"});
      assert.deepEqual(r.data,step.data);
      const programs=[r.metrics.head,...r.metrics.decoder.perLayer.flatMap(l=>[l.projection,l.feedForward])].map(m=>m.prepared?.wasmProgram).filter(Boolean);
      const unique=new Map(programs.map(p=>[p.moduleHash,p]));
      resident={allLogitsEqual:residentParity,prefillMedianMs:median(residentTimes.map(t=>t.prefillMs)),
        decodeMedianMs:median(residentTimes.map(t=>t.decodeMs)),decodeParameterCopyBytes:residentTimes[0].decodeParameterCopyBytes,
        parameterCopyBytesPerStep:r.metrics.parameterCopyBytes,baselineParameterCopyBytesPerStep:step.metrics.parameterCopyBytes,
        warmUploadBytes:residentTimes[0].parameterUploadBytes,pool:r.metrics.residency,
        programs:{invocations:programs.length,uniqueModules:unique.size,moduleBytes:[...unique.values()].reduce((n,p)=>n+p.moduleBytes,0),
          ...Object.fromEntries(["residentInputs","nativeOperations","hostOperations","inputLoads","hostExpCalls"].map(k=>[k,programs.reduce((n,p)=>n+p[k],0)]))}};
    }
    reports.push({prompt,text:generation.text,promptTokens:reference.prompt.length,generatedTokens:expected.length,
      comparedLogits:elements,maxAbsoluteError,relativeL2Error:Math.sqrt(sumError/sumReference),
      argmaxMatches:matchedArgmax,argmaxTotal:reference.rows.length,allBackendsEqual,backends,residentParity,
      referencePrefillMedianMs:median(referenceTimes.map(t=>t.prefillMs)),referenceDecodeMedianMs:median(referenceTimes.map(t=>t.decodeMs)),
      prefillMedianMs:median(times.map(t=>t.prefillMs)),decodeMedianMs:median(times.map(t=>t.decodeMs)),
      dynamicPrefillMedianMs:median(dynamic.map(t=>t.prefillMs)),dynamicDecodeMedianMs:median(dynamic.map(t=>t.decodeMs)),
      ...(timings["prepared-host"]?{preparedHostPrefillMedianMs:median(timings["prepared-host"].map(t=>t.prefillMs)),preparedHostDecodeMedianMs:median(timings["prepared-host"].map(t=>t.decodeMs))}:{}),
      ...(compiled?{compiled}:{}),
      baselineDecodeParameterCopyBytes:times[0].decodeParameterCopyBytes,...(resident?{resident}:{}),
      preparedDecodeStorage:{...storage,embeddingArenaBytes:step.metrics.embedding.prepared.reservedArenaBytes,headArenaBytes:step.metrics.head.prepared.reservedArenaBytes},
      decodeSteps:times[0].decodeSteps});
  }
  console.log(JSON.stringify({scope:"Independent C reference on the same pretrained checkpoint. Exact token equality, GS backend equality and empirical C-vs-GS logit differences; timing excludes model loading and tokenization; C measures forward and argmax, GS measures execution loop including graph orchestration.",
    source,model,tokenizer:tokenizer.identity,referenceSHA256:createHash("sha256").update(readFileSync(referenceSource)).digest("hex"),
    rounds,steps,backend,reports},null,2));
}finally{rmSync(dir,{recursive:true,force:true});}
