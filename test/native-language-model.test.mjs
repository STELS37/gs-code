import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {runNativeTensor} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
import {importLlama2cCheckpoint,loadLlama2cTokenizer,generateLlama2cText} from "../src/native-llama2c.mjs";
import {createNativeLanguageModelSession,describeNativeLanguageModelSessions,greedyNativeLanguageToken} from "../src/native-language-model.mjs";
const f=Math.fround,V=265,h=4,T=16;
function tokenizerFixture(){
  const pieces=["<unk>","\n<s>\n","\n</s>\n",...Array.from({length:256},(_,i)=>"<0x"+i.toString(16).toUpperCase().padStart(2,"0")+">")," ","a","b"," a","ab"," ab"];
  const max=Buffer.alloc(4);max.writeUInt32LE(Math.max(...pieces.map(p=>Buffer.byteLength(p))));
  return Buffer.concat([max,...pieces.flatMap((piece,i)=>{
    const p=Buffer.from(piece),header=Buffer.alloc(8);
    header.writeFloatLE(i<259?-100:i-259,0);header.writeUInt32LE(p.length,4);return [header,p];
  })]);
}
function checkpointFixture(tied=true){
  const i=6,L=1,Q=2,K=1,d=h/Q,k=K*d;
  const embedding=Array.from({length:V*h},(_,i)=>f(Math.sin(i+1)*.5+.1));
  const classifier=tied?embedding:embedding.map((x,i)=>f(x*(i%3+1)));
  const norm=[1,.75,1.25,1.5],zeros=n=>Array(n).fill(0);
  // Independently construct the documented source layout, with a residual-only
  // decoder so token embedding and final projection can be verified directly.
  const fields=[...embedding,...Array(h).fill(1),...zeros(h*h),...zeros(k*h),...zeros(k*h),...zeros(h*h),
    ...Array(h).fill(1),...zeros(i*h),...zeros(h*i),...zeros(i*h),...norm,...zeros(T*d),...(tied?[]:classifier)];
  const bytes=Buffer.alloc(28+fields.length*4);
  [h,i,L,Q,K,tied?V:-V,T].forEach((n,j)=>bytes.writeInt32LE(n,j*4));
  fields.forEach((x,j)=>bytes.writeFloatLE(x,28+j*4));
  return {bytes,embedding,classifier,norm};
}
function oracle(fixture,tokens){
  const result=[];
  for(const t of tokens){
    const row=fixture.embedding.slice(t*h,(t+1)*h);
    let sum=0;for(const x of row)sum=f(sum+f(x*x));
    const d=f(Math.sqrt(f(f(sum/h)+f(1e-5))));
    const z=row.map((x,i)=>f(f(x/d)*fixture.norm[i]));
    for(let token=0;token<V;token++){
      let score=0;for(let j=0;j<h;j++)score=f(score+f(z[j]*fixture.classifier[token*h+j]));result.push(score);
    }
  }
  return result;
}
test("canonical embedding gather, row-layout classifier and both rotary layouts",()=>{
  const src="input table:f32(3,2);input ids:f32(2);input x:f32(1,2);output y=gather_rows(table,ids);output logits=matmul_rows(x,table);";
  for(const backend of tensorBackendCapabilities().supported){
    const result=runNativeTensor(src,{table:[1,2,3,4,5,6],ids:[2,0],x:[2,3]},{backend});
    assert.deepEqual(result.outputs.y.data,[5,6,1,2]);assert.deepEqual(result.outputs.logits.data,[8,18,28]);
    assert.equal(result.metrics.matmulScalarProducts,6);
  }
  assert.throws(()=>runNativeTensor(src,{table:[1,2,3,4,5,6],ids:[3,0],x:[2,3]}),/index out of range/);
  const source="input x:f32(1,4);input c:f32(1,2);input s:f32(1,2);output a=rotary(x,c,s);output b=rotary_interleaved(x,c,s);";
  const y=runNativeTensor(source,{x:[1,2,3,4],c:[0,0],s:[1,1]}).outputs;
  assert.deepEqual(y.a.data,[-3,-4,1,2]);assert.deepEqual(y.b.data,[-2,1,-4,3]);
});
test("legacy checkpoint reader verifies complete binary shape and imports tied and untied weights",()=>{
  for(const tied of [true,false]){
    const fixture=checkpointFixture(tied),{model,source}=importLlama2cCheckpoint(fixture.bytes);
    assert.equal(model.tiedEmbeddings,tied);assert.equal(source.sourceTiedEmbeddings,tied);
    assert.equal(model.config.ropeLayout,"interleaved");
    const tokens=[1,264,260],expected=oracle(fixture,tokens);
    for(const backend of tensorBackendCapabilities().supported){
      const batch=createNativeLanguageModelSession(model).step(tokens,{logits:"all",backend});
      assert.deepEqual([...batch.data],expected,backend);
      const s=createNativeLanguageModelSession(model);
      for(let i=0;i<tokens.length;i++)assert.deepEqual([...s.step([tokens[i]],{backend}).data],expected.slice(i*V,(i+1)*V));
      assert.equal(s.describe().evaluatedTokenRows,3);
    }
    assert.throws(()=>importLlama2cCheckpoint(fixture.bytes.subarray(0,-4)),/byte length/);
    assert.throws(()=>importLlama2cCheckpoint(Buffer.concat([fixture.bytes,Buffer.alloc(4)])),/byte length/);
    const corrupt=Buffer.from(fixture.bytes);corrupt.writeFloatLE(Infinity,28);
    assert.throws(()=>importLlama2cCheckpoint(corrupt),/non-finite checkpoint parameter/);
  }
});
test("resident hybrid language execution keeps exact logits and shares dense parameter storage",
  {skip:!tensorBackendCapabilities().supported.includes("wasm-hybrid")},()=>{
  const fixture=checkpointFixture(),{model}=importLlama2cCheckpoint(fixture.bytes),tokens=[1,264,260];
  const reference=createNativeLanguageModelSession(model).step(tokens,{backend:"auto",logits:"all"});
  const session=createNativeLanguageModelSession(model),options={backend:"wasm-hybrid",execution:"prepared-resident",logits:"all"};
  const plan=session.plan({...options,tokens:tokens.length});
  assert.equal(plan.selected.backend,"wasm-hybrid");
  const actual=session.step(tokens,options);
  assert.deepEqual(actual.data,reference.data);
  assert.equal(actual.metrics.decoder.parameterCopyBytes,0);
  assert.equal(actual.metrics.head.residentParameters.parameterCopyBytes,0);
  assert.equal(actual.metrics.head.hardware.placement.intermediateTransferBytes,0);
  const next=session.step([1],options);
  assert.deepEqual([...next.data],oracle(fixture,[1]));
  assert.equal(next.metrics.decoder.parameterCopyBytes,0);
  assert.equal(next.metrics.parameterUploadBytes??0,0);
});
test("tokenizer merges by score and round-trips Unicode byte fallback",()=>{
  const bytes=tokenizerFixture(),tok=loadLlama2cTokenizer(bytes,V);
  assert.deepEqual(tok.encode("ab"),[1,264]);
  assert.deepEqual(tok.encode("ab",{bos:false,eos:true}),[264,2]);
  assert.equal(tok.decode([1,264]),"ab");
  for(const text of ["Привет, мир!","你好","é🙂","ab"])assert.equal(tok.decode(tok.encode(text)),text);
  assert.throws(()=>loadLlama2cTokenizer(bytes.subarray(0,-1),V),/tokenizer/);
  assert.throws(()=>tok.decode([V]),/token ID/);
});
test("token context revision, branch sharing, sequence bounds and generation demand",()=>{
  const fixture=checkpointFixture(),{model}=importLlama2cCheckpoint(fixture.bytes),a=createNativeLanguageModelSession(model);
  const first=a.step([1,264],{logits:"last"});assert.equal(first.shape[0],1);assert.deepEqual([...first.data],oracle(fixture,[264]));
  const b=a.fork({expectedRevision:1}),sharing=describeNativeLanguageModelSessions([a,b]);
  assert.equal(sharing.parameterBytes,model.parameterBytes);assert.equal(sharing.sharedParameterSavingsBytes,model.parameterBytes);
  const before=a.describe();
  assert.throws(()=>a.step([V]),/token ID/);assert.throws(()=>a.step([1],{expectedRevision:0}),/stale revision/);
  assert.throws(()=>a.step(Array(T).fill(1)),/sequence capacity/);assert.deepEqual(a.describe(),before);
  const next=a.step([260]);assert.deepEqual([...next.data],oracle(fixture,[260]));
  assert.equal(b.describe().length,2);b.truncate(1);
  assert.deepEqual([...b.step([261]).data],oracle(fixture,[261]));assert.equal(a.describe().length,3);
  const tok=loadLlama2cTokenizer(tokenizerFixture(),V),r=generateLlama2cText(model,tok,"ab",{maxNewTokens:3,stopTokens:[]});
  let current=264;const expected=[];
  for(let i=0;i<3;i++){current=greedyNativeLanguageToken(oracle(fixture,[current]));expected.push(current);}
  assert.deepEqual(r.generatedTokens,expected);assert.equal(r.metrics.logitRows,3);
});
test("explicit packed model imports retain source metadata and compact parameter ownership",()=>{
  const {bytes}=checkpointFixture(),dense=importLlama2cCheckpoint(bytes),packed=importLlama2cCheckpoint(bytes,{weightFormat:"int4",groupSize:8});
  assert.equal(dense.source.sha256,packed.source.sha256);assert.notEqual(dense.model.identity,packed.model.identity);
  assert.ok(packed.model.parameterBytes<dense.model.parameterBytes);
  const a=createNativeLanguageModelSession(dense.model).step([1,264]),b=createNativeLanguageModelSession(packed.model).step([1,264]);
  assert.deepEqual([...a.data],[...b.data]);assert.equal(b.metrics.decoder.packedMatmulCalls,7);
});
test("CLI and independent MCP client generate and manage a resident imported model",async t=>{
  const root=fileURLToPath(new URL("../",import.meta.url)),dir=mkdtempSync(join(tmpdir(),"gs-language-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const modelPath=join(dir,"model.bin"),tokenizerPath=join(dir,"tokenizer.bin");
  writeFileSync(modelPath,checkpointFixture().bytes);writeFileSync(tokenizerPath,tokenizerFixture());
  const result=JSON.parse(execFileSync(process.execPath,[join(root,"src/cli.mjs"),"native-llama2c",modelPath,tokenizerPath,"ab","--tokens","3"],{encoding:"utf8"}));
  const client=new Client({name:"language-model-test",version:"1.0.0"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,"src/mcp-stdio.mjs"),"--native-llama2c",modelPath,"--tokenizer",tokenizerPath],env:{GS_CODE_EVOLUTION_STORE:join(dir,"research")}}));
  try{
    const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;};
    const request=arg=>call("gs_language_model",{request:arg});
    const guide=await call("gs_code_guide",{});assert.equal(guide.mode,"language");
    assert.ok(guide.workflows.find(w=>w.id==="language").available);
    assert.equal((await request({op:"describe"})).model.identity,result.model.identity);
    const gen=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3});
    assert.deepEqual(gen.generatedTokens,result.generatedTokens);
    const measured=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3,backend:"auto-measured",reusePrefix:false});
    assert.deepEqual(measured.generatedTokens,gen.generatedTokens);
    assert.equal(measured.metrics.executionFeedback.scope,"generation");
    assert.equal(measured.metrics.executionFeedback.requests,1);
    assert.equal((await request({op:"describe"})).executionFeedback.requests,1);
    const measuredCli=JSON.parse(execFileSync(process.execPath,[join(root,"src/cli.mjs"),"native-llama2c",modelPath,tokenizerPath,"ab","--tokens","3","--backend","auto-measured"],{encoding:"utf8"}));
    assert.deepEqual(measuredCli.generatedTokens,gen.generatedTokens);
    assert.equal(measuredCli.metrics.executionFeedback.scope,"generation");
    const measuredReuse=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3,backend:"auto-measured",reuseComputations:"auto"});
    assert.deepEqual(measuredReuse.generatedTokens,gen.generatedTokens);
    assert.equal(measuredReuse.metrics.executionFeedback.scope,"generation");
    const measuredWarm=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3,backend:"auto-measured",reuseComputations:"auto"});
    assert.deepEqual(measuredWarm.generatedTokens,gen.generatedTokens);
    assert.equal(measuredWarm.metrics.prefixReuse.exactHit,true);
    assert.equal(measuredWarm.metrics.executionFeedback.scope,"generation");
    const reused=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3});
    assert.deepEqual(reused.generatedTokens,gen.generatedTokens);
    assert.equal(reused.metrics.prefixReuse.exactHit,true);assert.equal(reused.metrics.computedPrefillTokens,0);
    const disabled=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3,reusePrefix:false});
    assert.deepEqual(disabled.generatedTokens,gen.generatedTokens);assert.equal(disabled.metrics.prefixReuse,undefined);
    assert.ok((await request({op:"prefix-cache"})).payloadBytes>0);
    if(tensorBackendCapabilities().supported.includes("wasm-simd")){
      const resident=JSON.parse(execFileSync(process.execPath,[join(root,"src/cli.mjs"),"native-llama2c",modelPath,tokenizerPath,"ab","--tokens","3","--execution","prepared-resident"],{encoding:"utf8"}));
      const remote=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3,execution:"prepared-resident"});
      assert.deepEqual(resident.generatedTokens,result.generatedTokens);assert.deepEqual(remote.generatedTokens,gen.generatedTokens);
      assert.equal(resident.metrics.decodeParameterCopyBytes,0);assert.equal(remote.metrics.decodeParameterCopyBytes,0);
      assert.ok(remote.metrics.residency.initialUploadBytes>0);
      const storage=(await request({op:"describe"})).parameterStorage;
      assert.equal(storage.hostDenseBytes,0);assert.equal(storage.replicaParameterBytes,0);
      assert.equal(storage.physicalPayloadBytes,result.model.parameterBytes+4);
    }
    assert.equal((await request({op:"prefix-cache",clear:true})).payloadBytes,0);
    const tokens=(await request({op:"tokenize",text:"ab"})).tokens,ctx=await request({op:"open"});
    const planned=await request({op:"plan",context:ctx.context,tokens:tokens.length,backend:"js"});
    assert.equal(planned.contextLength,0);assert.ok(planned.selected.peakBytes>0);
    const insufficient=await request({op:"plan",context:ctx.context,tokens:tokens.length,backend:"js",memoryBudgetBytes:0});
    assert.equal(insufficient.selected,null);
    const rejected=await client.callTool({name:"gs_language_model",arguments:{request:{op:"step",context:ctx.context,tokens,backend:"js",memoryBudgetBytes:0}}});
    assert.equal(rejected.isError,true);
    assert.equal((await request({op:"describe",context:ctx.context})).state.length,0);
    const step=await request({op:"step",context:ctx.context,tokens,backend:"js",expectedRevision:0,includeLogits:true,memoryBudgetBytes:planned.selected.peakBytes});
    assert.equal(step.metrics.memoryPlan.peakBytes,planned.selected.peakBytes);
    const peerPlan=await request({op:"plan",tokens:1,backend:"js"});
    assert.equal(peerPlan.selected.bytes.existingKVBytes,step.metrics.decoder.cache.reservedBytes);
    assert.equal(step.logits.length,V);assert.equal(step.revision,1);
    const fork=await request({op:"fork",context:ctx.context,expectedRevision:1});
    assert.equal((await request({op:"describe"})).sharing.sharedParameterSavingsBytes,result.model.parameterBytes);
    const shared=await request({op:"plan",context:fork.context,tokens:1,backend:"js"});
    assert.equal(shared.selected.bytes.existingKVBytes,step.metrics.decoder.cache.reservedBytes);
    const budgeted=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3,backend:"js",memoryBudgetBytes:1000000});
    assert.deepEqual(budgeted.generatedTokens,result.generatedTokens);
    assert.ok(budgeted.metrics.maxPlannedBytes<=1000000);
    const seedPrefix=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3,backend:"auto-measured"});
    assert.deepEqual(seedPrefix.generatedTokens,gen.generatedTokens);
    const existing=(await request({op:"plan",tokens:1,backend:"js"})).selected.bytes.existingKVBytes;
    const measuredBounded=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3,backend:"auto-measured",memoryBudgetBytes:1000000});
    assert.deepEqual(measuredBounded.generatedTokens,gen.generatedTokens);
    assert.equal(measuredBounded.metrics.prefixReuse.exactHit,true);
    assert.equal(measuredBounded.metrics.generationAdmission.retainedPayloadBytes,existing);
    assert.ok(measuredBounded.metrics.maxPlannedBytes<=1000000);
    const noReuse=await call("gs_language_generate",{prompt:"ab",maxNewTokens:3,backend:"auto-measured",reusePrefix:false,memoryBudgetBytes:1000000});
    assert.deepEqual(noReuse.generatedTokens,gen.generatedTokens);
    assert.equal(noReuse.metrics.prefixReuse,undefined);
    assert.ok(noReuse.metrics.generationAdmission.retainedPayloadBytes>=existing);
    await request({op:"step",context:fork.context,tokens:[260]});
    assert.equal((await request({op:"describe",context:ctx.context})).state.length,tokens.length);
    assert.equal((await request({op:"release",context:fork.context})).released,true);
    const adaptive=await request({op:"open"});
    const plannedMemo=await request({op:"plan",context:adaptive.context,tokens:tokens.length,backend:"js",reuseComputations:"auto"});
    assert.ok(plannedMemo.selected.bytes.memoReservationBytes>0);
    const adaptiveStep=await request({op:"step",context:adaptive.context,tokens,backend:"js",includeLogits:true,reuseComputations:"auto"});
    assert.deepEqual(adaptiveStep.logits,step.logits);
    assert.equal(adaptiveStep.metrics.memo.cache.policy,"adaptive");
    assert.equal((await request({op:"computation-cache",policy:"adaptive",clear:true})).estimatedBytes,0);
    await request({op:"release",context:adaptive.context});
  }finally{await client.close();}
});
