import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync,statSync,utimesSync,openSync,closeSync,writeSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
import {openNativeGGUF,createNativeGGUFMatrixCache} from "../src/native-tensor-gguf.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {createNativeWorkCoordinator} from "../src/native-work.mjs";
import {openNativeGGUFMoE} from "../src/native-tensor-moe-gguf.mjs";
import {openNativeGGUFQwen4} from "../src/native-tensor-qwen4.mjs";
import {compileNativeTensorRecurrent,createNativeTensorRecurrentSession} from "../src/native-tensor-recurrent.mjs";
import {createNativeTensorGGMLWeights,decodeNativeTensorWeights,exportNativeTensorWeights,importNativeTensorWeights,encodeTensorFP16,encodeTensorBF16,readNativeTensorGGMLColumn,packedNativeTensorMatmul} from "../src/native-tensor-packed.mjs";
import {compileNativeTensor,runNativeTensor} from "../src/native-tensor.mjs";
import {tensorBackendCapabilities,tensorCpuArtifact} from "../src/native-tensor-backend.mjs";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {compileNativeLanguageModel,createNativeLanguageModelSession,describeNativeLanguageModelSessions} from "../src/native-language-model.mjs";
const f=Math.fround;
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;};
const u64=n=>{const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(n));return b;};
const fp32=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);return b;};
const str=s=>{const b=Buffer.from(s);return Buffer.concat([u64(b.length),b]);};
const align=n=>Math.ceil(n/32)*32;
function fixture(meta,tensors){
  const fields=Object.entries(meta).map(([name,[type,v]])=>Buffer.concat([str(name),u32(type),type===8?str(v):type===6?fp32(v):type===9?Buffer.concat(v.every(x=>typeof x==="boolean")?[u32(7),u64(v.length),Buffer.from(v.map(Number))]:v.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=0xffffffff)?[u32(4),u64(v.length),...v.map(u32)]:[u32(8),u64(v.length),...v.map(str)]):u32(v)]));
  const infos=[],payloads=[];let offset=0;
  for(const {name,shape,type,data} of tensors){
    infos.push(Buffer.concat([str(name),u32(shape.length),...shape.map(u64),u32(type),u64(offset)]));
    payloads.push(data,Buffer.alloc(align(data.length)-data.length));offset+=align(data.length);
  }
  const head=Buffer.concat([Buffer.from("GGUF"),u32(3),u64(tensors.length),u64(fields.length),...fields,...infos]);
  return Buffer.concat([head,Buffer.alloc(align(head.length)-head.length),...payloads]);
}
const dir=t=>{const p=mkdtempSync(join(tmpdir(),"gs-gguf-"));t.after(()=>rmSync(p,{recursive:true,force:true}));return p;};
function f32Buffer(values){return Buffer.concat(values.map(fp32));}
function halfBuffer(values,encode){const b=Buffer.alloc(values.length*2);values.forEach((x,i)=>b.writeUInt16LE(encode(x),i*2));return b;}
function q8(){
  const b=Buffer.alloc(34);b.writeUInt16LE(encodeTensorFP16(.5));const expected=[];
  for(let j=0;j<32;j++){const q=j-16;b.writeInt8(q,j+2);expected.push(f(.5*q));}
  return {b,expected};
}
function iq4(){
  const b=Buffer.alloc(18);b.writeUInt16LE(encodeTensorFP16(.25));const table=[-127,-104,-83,-65,-49,-35,-22,-10,1,13,25,38,53,69,89,113],expected=new Array(32);
  for(let j=0;j<16;j++){b[2+j]=j|(15-j)<<4;expected[j]=f(table[j]*.25);expected[j+16]=f(table[15-j]*.25);}
  return {b,expected};
}
function q4(){
  const b=Buffer.alloc(144),sc=[17,32,63,1,49,35,21,7],mn=[4,5,6,7,22,39,56,9],expected=[];
  b.writeUInt16LE(encodeTensorFP16(.5));b.writeUInt16LE(encodeTensorFP16(.25),2);
  for(let j=0;j<4;j++){b[4+j]=sc[j]|(sc[j+4]>>>4)<<6;b[8+j]=mn[j]|(mn[j+4]>>>4)<<6;b[12+j]=(sc[j+4]&15)|(mn[j+4]&15)<<4;}
  for(let g=0;g<8;g++)for(let j=0;j<32;j++){
    const q=(g+j)%16;b[16+Math.floor(g/2)*32+j]|=q<<((g%2)*4);
    expected.push(f(.5*sc[g]*q-.25*mn[g]));
  }
  return {b,expected};
}
test("GGML codecs use exact original bytes and direct ordered multiplication on every backend",()=>{
  const fixtures=[
    {format:"ggml-f32",b:f32Buffer([1,-2,.125]),expected:[1,-2,.125]},
    {format:"ggml-f16",b:halfBuffer([1,-2,.125],encodeTensorFP16),expected:[1,-2,.125]},
    {format:"ggml-bf16",b:halfBuffer([1,-2,.125],encodeTensorBF16),expected:[1,-2,.125]},
    {format:"ggml-q8_0",...q8()},{format:"ggml-q4_k",...q4()},{format:"ggml-iq4_nl",...iq4()}
  ];
  for(const {format,b,expected} of fixtures){
    const k=expected.length,raw=Buffer.concat([b,b]),w=createNativeTensorGGMLWeights(raw,{shape:[k,2],format});
    raw.fill(0);
    assert.deepEqual([...readNativeTensorGGMLColumn(w,0)],expected);
    assert.deepEqual([...readNativeTensorGGMLColumn(w,1)],expected);
    assert.deepEqual([...decodeNativeTensorWeights(w)],expected.flatMap(x=>[x,x]));
    const wire=exportNativeTensorWeights(w),restored=importNativeTensorWeights(wire);
    assert.equal(w.identity,restored.identity);
    assert.throws(()=>importNativeTensorWeights({...wire,identity:"bad"}),/identity/);
    const a=Array.from({length:2*k},(_,i)=>f((i%7-3)*.125)),dense=expected.flatMap(x=>[x,x]);
    const model=compileNativeTensor("input a:f32(2,"+k+");input w:f32("+k+",2);output y=matmul(a,w);");
    const reference=runNativeTensor(model,{a,w:dense},{backend:"js"});
    for(const backend of tensorBackendCapabilities().supported){
      const result=runNativeTensor(model,{a,w:restored},{backend});
      assert.deepEqual(result.outputs,reference.outputs,format+" "+backend);
      assert.equal(result.metrics.packedWeights.materializedInputs,0);
    }
  }
});
test("column SIMD and independent worker partitions preserve ordered GGML arithmetic",{skip:!tensorBackendCapabilities().supported.includes("cpu-avx2")},()=>{
  const previous=process.env.GS_CODE_TENSOR_THREADS;
  let seed=0x7642d103;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
  const backends=tensorBackendCapabilities().supported.filter(x=>x==="cpu-avx2"||x==="cpu-avx512");
  try{
    for(const [format,elements,bytes] of [["ggml-q8_0",32,34],["ggml-q4_k",256,144],["ggml-iq4_nl",32,18]]){
      for(const [m,k,n,edge] of [[1,512,9,true],[3,512,19,false],[5,512,17,true],[17,256,11,false],[1,2048,1031,false]]){
        const blockCount=k/elements*n,raw=Buffer.alloc(blockCount*bytes);
        const halves=[0x2c00,0xb000,0x3800,0x0001,0x8000,0x0000,0x3c00];
        for(let b=0;b<blockCount;b++){
          const pos=b*bytes;
          for(let j=0;j<bytes;j++)raw[pos+j]=random()>>>24;
          raw.writeUInt16LE(halves[random()%halves.length],pos);
          if(format==="ggml-q4_k")raw.writeUInt16LE(halves[random()%halves.length],pos+2);
        }
        const w=createNativeTensorGGMLWeights(raw,{shape:[k,n],format});
        const a=Float32Array.from({length:m*k},()=>f((random()/4294967296-.5)*4));
        if(edge)a.set([-0,0,Infinity,-Infinity,NaN,2**-149,2**-126,-(2**-149),3.4028234663852886e38]);
        const model=compileNativeTensor("input a:f32("+m+","+k+");input w:f32("+k+","+n+");output y=matmul(a,w);");
        const expected=runNativeTensor(model,{a,w},{backend:"js",directPackedWeights:false});
        for(const backend of backends)for(const threads of [1,4]){
          process.env.GS_CODE_TENSOR_THREADS=String(threads);
          const result=runNativeTensor(model,{a,w},{backend});
          assert.deepEqual(result.outputs,expected.outputs,format+" "+[m,k,n,backend,threads]);
          assert.equal(result.metrics.packedWeights.materializedInputs,0);
          assert.equal(result.metrics.hardware.packedColumnTileCalls??0,m<=16||tensorBackendCapabilities().compactColumns?1:0);
          if(threads===1)assert.equal(result.metrics.hardware.packedParallelCalls??0,0);
          if(result.metrics.hardware.packedParallelCalls)assert.ok(result.metrics.hardware.maxPackedThreads<=threads);
        }
      }
    }
  }finally{
    if(previous===undefined)delete process.env.GS_CODE_TENSOR_THREADS;
    else process.env.GS_CODE_TENSOR_THREADS=previous;
  }
});

test("compact column lanes preserve every GGML codec, odd dimensions and long prefill batches",{skip:!tensorBackendCapabilities().compactColumns},()=>{
  const caps=tensorBackendCapabilities(),addon=createRequire(import.meta.url)(fileURLToPath(tensorCpuArtifact));
  const formats=[["ggml-f32",4,1,4],["ggml-f16",5,1,2],["ggml-bf16",9,1,2],
    ["ggml-q8_0",6,32,34],["ggml-q4_k",7,256,144],["ggml-iq4_nl",8,32,18]];
  let seed=0xc4e85d19;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
  for(const [format,code,elements,bytes] of formats){
    for(const [m,width,n,edge] of [[1,1,9,false],[3,9,17,false],[17,17,19,false],[65,3,9,false],[2,11,7,true],[1,7,11,true]]){
      const k=elements===1?width:Math.max(1,Math.ceil(width/elements))*elements,raw=Buffer.alloc(k/elements*n*bytes);
      if(elements===1){
        const finite=[-0,0,2**-149,-(2**-149),2**-24,-(2**-24),.125,-.25,1,-1];
        for(let i=0;i<k*n;i++){
          const value=edge&&i%k===0&&Math.floor(i/k)%4===0?Infinity:edge&&i%k===0&&Math.floor(i/k)%4===1?NaN:
            i%5===0?finite[random()%finite.length]:f((random()/2**32-.5)*2);
          if(code===4)raw.writeFloatLE(value,i*4);
          else raw.writeUInt16LE(code===5?encodeTensorFP16(value):encodeTensorBF16(value),i*2);
        }
      }else{
        const finite=[0x0000,0x8000,0x0001,0x8001,0x2c00,0xb000,0x3800,0x3c00];
        for(let p=0;p<raw.length;p+=bytes){
          for(let j=0;j<bytes;j++)raw[p+j]=random()>>>24;
          raw.writeUInt16LE(edge&&p===0?0x7c00:finite[random()%finite.length],p);
          if(code===7)raw.writeUInt16LE(finite[random()%finite.length],p+2);
        }
      }
      const w=createNativeTensorGGMLWeights(raw,{shape:[k,n],format}),
        a=Float32Array.from({length:m*k},(_,i)=>i%7===0?-0:i%13===0?2**-149:f((random()/2**32-.5)*2)),
        expected=new Float32Array(m*n),out=new Float32Array(m*n),scales=new Float32Array(0);
      packedNativeTensorMatmul(w,a,expected,m,k,n);
      for(const mode of caps.supported.includes("cpu-avx512")?[1,2]:[1])for(const threads of [1,3])for(const variant of [0,1,2]){
        out.fill(NaN);
        const used=addon.packedMatmul(a,raw,scales,out,m,k,n,code,0,mode,threads,variant);
        assert.deepEqual(out,expected,format+" "+[m,k,n,mode,threads,variant]);
        if(variant!==1&&n>=8)assert.equal(used.tileVariant,2);
        if(!edge)assert.ok(Buffer.from(out.buffer).equals(Buffer.from(expected.buffer)),format+" finite bits");
      }
    }
  }
});
test("GGUF split index, bounded expert slices and rows, metadata omission and malformed layouts",t=>{
  const p=dir(t),a=join(p,"model-00001-of-00002.gguf"),b=join(p,"model-00002-of-00002.gguf"),common={"split.count":[4,2],"split.tensors.count":[4,1]};
  writeFileSync(a,fixture({...common,"split.no":[4,0],"general.architecture":[8,"test"],"tokenizer.ggml.tokens":[9,Array(300).fill("token")]},[]));
  const {b:block,expected}=q4();
  const payload=Buffer.concat([block,block,block,block]);
  writeFileSync(b,fixture({...common,"split.no":[4,1]},[{name:"experts",shape:[256,2,2],type:12,data:payload}]));
  const model=openNativeGGUF(a);
  try{
    assert.equal(model.describe().tensorCount,1);assert.equal(model.describe().shards[0].tensors,0);
    assert.deepEqual(model.metadata["tokenizer.ggml.tokens"],{arrayType:8,count:300,omitted:true});
    assert.deepEqual([...model.row("experts",1,{slice:[1]})],expected);
    const w=model.matrix("experts",{slice:[1]});assert.equal(w.storageBytes,288);
    assert.throws(()=>model.matrix("experts",{slice:[2]}),/slice/);
    assert.throws(()=>model.row("experts",2,{slice:[0]}),/row/);
  }finally{model.close();}
  assert.throws(()=>model.matrix("experts",{slice:[0]}),/closed/);
  assert.throws(()=>openNativeGGUF([a]),/incomplete/);
  const all=openNativeGGUF(a,{includeTokenizer:true});assert.equal(all.metadata["tokenizer.ggml.tokens"].length,300);all.close();
  writeFileSync(b,fixture({...common,"split.no":[4,1]},[{name:"experts",shape:[256,2,2],type:12,data:payload.subarray(0,12)}]));
  assert.throws(()=>openNativeGGUF(a),/truncated tensor/);
});
test("GGUF Qwen3 adapter shares the token runtime, Q/K norm and tied compact vocabulary",t=>{
  const p=dir(t),path=join(p,"model.gguf"),h=4,v=6,head=2,L=2,config={hiddenSize:h,queryHeads:2,kvHeads:1,headWidth:head,intermediateSize:4,
    qkNorm:true,epsilon:1e-5,ropeTheta:10000,vocabSize:v,maxSequenceLength:16,bosToken:0,eosToken:5,pageTokens:2};
  const meta={"general.architecture":[8,"qwen3"],"qwen3.embedding_length":[4,h],"qwen3.block_count":[4,L],"qwen3.context_length":[4,16],
    "qwen3.attention.head_count":[4,2],"qwen3.attention.head_count_kv":[4,1],"qwen3.attention.key_length":[4,head],"qwen3.attention.value_length":[4,head],
    "qwen3.feed_forward_length":[4,4],"qwen3.attention.layer_norm_rms_epsilon":[6,1e-5],"qwen3.rope.freq_base":[6,10000],
    "tokenizer.ggml.bos_token_id":[4,0],"tokenizer.ggml.eos_token_id":[4,5]};
  let seed=715;const values=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return f((seed/2**32-.5)*.5);});
  const tensors=[],put=(name,shape,data)=>tensors.push({name,shape,type:0,data:f32Buffer(data)});
  const embedding=values(v*h),finalNorm=Array(h).fill(1);put("token_embd.weight",[h,v],embedding);put("output_norm.weight",[h],finalNorm);
  const maps={attentionNorm:["attn_norm",[h]],qNorm:["attn_q_norm",[head]],kNorm:["attn_k_norm",[head]],wq:["attn_q",[h,4]],wk:["attn_k",[h,2]],wv:["attn_v",[h,2]],wo:["attn_output",[4,h]],ffnNorm:["ffn_norm",[h]],gate:["ffn_gate",[h,4]],up:["ffn_up",[h,4]],down:["ffn_down",[4,h]]};
  const layers=Array.from({length:L},(_,l)=>Object.fromEntries(Object.entries(maps).map(([name,[suffix,shape]])=>{
    const data=shape.length===1?Array(shape[0]).fill(1):values(shape[0]*shape[1]);put("blk."+l+"."+suffix+".weight",shape,data);
    const dense=shape.length===1?data:Array.from({length:data.length},(_,i)=>data[(i%shape[1])*shape[0]+Math.floor(i/shape[1])]);
    return [name,dense];
  })));
  writeFileSync(path,fixture(meta,tensors));
  const {model,source}=importNativeGGUFLanguageModel(path,{pageTokens:2}),reference=compileNativeLanguageModel({config,layers,embedding,finalNorm});
  assert.equal(model.tiedEmbeddings,true);assert.equal(source.tensorCount,tensors.length);
  const a=createNativeLanguageModelSession(model),b=createNativeLanguageModelSession(reference),tokens=[1,2,3];
  const got=a.step(tokens,{backend:"js",logits:"all"}),expected=b.step(tokens,{backend:"js",logits:"all"});
  assert.deepEqual([...got.data],[...expected.data]);
  assert.equal(got.metrics.embedding.packedWeights.materializedInputs,0);
  assert.equal(got.metrics.head.packedWeights.materializedInputs,0);
  assert.equal(got.metrics.decoder.parameterCopyBytes,0);
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),call=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:"utf8"}));
  assert.equal(call("native-gguf-info",path,"--tensors").tensorCount,tensors.length);
  const req=join(p,"request.json");writeFileSync(req,JSON.stringify({promptTokens:tokens,maxNewTokens:1,backend:"js",stopTokens:[]}));
  const generation=call("native-gguf-generate",path,req),last=[...got.data].slice(-v);
  assert.deepEqual(generation.generatedTokens,[last.indexOf(Math.max(...last))]);
  writeFileSync(req,JSON.stringify({tensor:"token_embd.weight",input:[1,0,0,0],backend:"js"}));
  assert.deepEqual(call("native-gguf-project",path,req).outputs.y.data,embedding.filter((_,i)=>i%h===0));
  const branch=a.fork();assert.equal(describeNativeLanguageModelSessions([a,branch]).sharedParameterSavingsBytes,model.parameterBytes);
  assert.deepEqual([...a.step([4],{backend:"js"}).data],[...b.step([4],{backend:"js"}).data]);assert.equal(branch.describe().length,3);
});

test("GGUF matrix cache owns a bounded content-addressed working set",t=>{
  const p=dir(t),path=join(p,"cache.gguf"),a=f32Buffer([1,2,3,4]),b=f32Buffer([5,6,7,8]);
  writeFileSync(path,fixture({"general.architecture":[8,"test"]},[
    {name:"a",shape:[2,2],type:0,data:a},{name:"alias",shape:[2,2],type:0,data:a},{name:"b",shape:[2,2],type:0,data:b}
  ]));
  const source=openNativeGGUF(path);
  try{
    const cache=createNativeGGUFMatrixCache(source,{capacityBytes:32}),first=cache.get("a");
    assert.equal(cache.get("alias"),first);
    assert.equal(cache.get("a"),first);
    assert.equal(cache.describe().residentBytes,16);
    assert.equal(cache.describe().contentDeduplicatedBytes,16);
    cache.get("b");assert.equal(cache.describe().residentBytes,32);
    assert.equal(cache.describe().readBytes,48);
    const tight=createNativeGGUFMatrixCache(source,{capacityBytes:16,policy:"lru"});
    tight.get("a");tight.get("b");assert.equal(tight.describe().evictions,1);
    assert.equal(tight.describe().residentBytes,16);
    const bypass=createNativeGGUFMatrixCache(source,{capacityBytes:0});
    bypass.get("a");bypass.get("a");assert.equal(bypass.describe().bypasses,2);assert.equal(bypass.describe().readBytes,32);
    cache.clear();assert.equal(cache.describe().residentBytes,0);
    cache.get("a");
    writeFileSync(path,Buffer.alloc(64));
    assert.throws(()=>cache.get("a"),/model file changed/);
  }finally{source.close();}
});
test("GGUF direct owned reads preserve content identity, reject changed revisions, and reuse only range digests",t=>{
  const p=dir(t),path=join(p,"owned.gguf"),a=f32Buffer([1,2,3,4,5,6,7,8]);
  writeFileSync(path,fixture({"general.architecture":[8,"test"]},[{name:"a",shape:[2,4],type:0,data:a}]));
  const source=openNativeGGUF(path);
  try{
    const first=source.matrix("a",{columns:[1,2]}),
      independent=createNativeTensorGGMLWeights(a.subarray(8,24),{shape:[2,2],format:"ggml-f32"});
    assert.equal(first.identity,independent.identity);
    const second=source.matrix("a",{columns:[1,2]});
    assert.notEqual(first,second);assert.deepEqual(exportNativeTensorWeights(second),exportNativeTensorWeights(independent));
    assert.deepEqual(source.row("a",3),new Float32Array([7,8]));
    const m=source.ioMetrics();
    assert.equal(m.readCalls,3);assert.equal(m.readBytes,40);assert.equal(m.hashedBytes,24);
    assert.equal(m.identityHits,1);assert.equal(m.ownershipCopyBytes,0);
    // A same-size rewrite with restored mtime is still a changed revision.
    const st=statSync(path),fd=openSync(path,"r+");
    try{writeSync(fd,Buffer.from([0]),0,1,source.tensors[0].position+11);}finally{closeSync(fd);}
    utimesSync(path,st.atime,st.mtime);
    assert.throws(()=>source.matrix("a",{columns:[1,2]}),/model file changed/);
    assert.deepEqual(exportNativeTensorWeights(first),exportNativeTensorWeights(independent));
  }finally{source.close();}
});
test("reuse admission retains cyclic working sets, learns later demand, and deduplicates at capacity",t=>{
  const p=dir(t),path=join(p,"cycle.gguf"),n=20,
    tensors=Array.from({length:n},(_,i)=>({name:"w"+i,shape:[2,2],type:0,data:f32Buffer([i,1,2,3])}));
  tensors.push({...tensors[0],name:"alias"});
  tensors.push({name:"wide",shape:[2,8],type:0,data:f32Buffer(Array.from({length:16},(_,i)=>i))});
  writeFileSync(path,fixture({"general.architecture":[8,"test"]},tensors));
  const source=openNativeGGUF(path);
  try{
    const lru=createNativeGGUFMatrixCache(source,{capacityBytes:80,policy:"lru"}),reuse=createNativeGGUFMatrixCache(source,{capacityBytes:80});
    for(let pass=0;pass<4;pass++)for(let i=0;i<n;i++){
      assert.equal(lru.get("w"+i).identity,reuse.get("w"+i).identity);
      assert.ok(reuse.describe().residentBytes<=80);
    }
    assert.equal(lru.describe().hits,0);assert.equal(reuse.describe().hits,15);
    assert.equal(reuse.describe().hitBytes,240);assert.equal(reuse.describe().evictions,0);
    assert.equal(reuse.describe().admissionRejections,60);
    const old=reuse.get("w0");assert.equal(reuse.get("alias"),old);
    assert.equal(reuse.describe().residentBytes,80);
    // A miss needing four lower-score residents cannot evict part of them.
    const before=reuse.describe().evictions;reuse.get("wide");assert.equal(reuse.describe().evictions,before);
    // New demand outranks residents and is admitted without changing results.
    for(let i=0;i<6;i++)reuse.get("w19");
    assert.ok(reuse.describe().evictions>before);const hits=reuse.describe().hits;reuse.get("w19");assert.equal(reuse.describe().hits,hits+1);
    const bounded=createNativeGGUFMatrixCache(source,{capacityBytes:1024,metadataCapacity:3,historyCapacity:8});
    for(let pass=0;pass<3;pass++)for(let i=0;i<n;i++)bounded.get("w"+i);
    assert.ok(bounded.describe().entries<=3);assert.ok(bounded.describe().historyEntries<=8);assert.ok(bounded.describe().ages>0);
    bounded.clear();assert.equal(bounded.describe().entries,0);assert.equal(bounded.describe().historyEntries,0);
    const dedup=createNativeGGUFMatrixCache(source,{capacityBytes:16,policy:"lru"}),one=dedup.get("w0");
    assert.equal(dedup.get("alias"),one);assert.equal(dedup.describe().evictions,0);
    assert.equal(dedup.describe().residentBytes,16);
  }finally{source.close();}
});
test("GGUF matrix residency shares memory, retains measured demand and releases on source close",t=>{
  const p=dir(t),path=join(p,"pressure.gguf"),tensors=Array.from({length:3},(_,i)=>({name:"w"+i,shape:[2,2],type:0,data:f32Buffer([i,1,2,3])}));
  tensors.push({...tensors[0],name:"alias"});
  writeFileSync(path,fixture({"general.architecture":[8,"test"]},tensors));
  const source=openNativeGGUF(path),pool=createNativeResourcePool({maxBytes:64});
  try{
    const cache=createNativeGGUFMatrixCache(source,{capacityBytes:64,resources:pool}),
      first=cache.get("w0");
    cache.get("w1");cache.get("w2");cache.get("w0");cache.get("w0");cache.get("w1");
    assert.equal(cache.get("alias"),first);
    assert.equal(cache.describe().historyBytes,64);assert.equal(cache.describe().repeatedDemandBytes,32);
    assert.equal(pool.stats().estimatedBytes,48);
    pool.setBudget(16);
    assert.equal(cache.describe().residentBytes,16);assert.equal(cache.describe().resourceReclaimedBytes,32);
    assert.equal(cache.get("w0"),first);assert.equal(cache.describe().effectiveCapacityBytes,16);
    const wire=exportNativeTensorWeights(first),before=cache.describe().repeatedDemandBytes;
    pool.withBudget(0,()=>{
      assert.equal(cache.describe().residentBytes,0);assert.equal(pool.stats().estimatedBytes,0);
      assert.deepEqual(exportNativeTensorWeights(cache.get("w0")),wire);
      assert.equal(cache.describe().residentBytes,0);
      assert.equal(cache.describe().repeatedDemandBytes,before);
    });
    assert.equal(pool.budget(),16);assert.equal(cache.get("w0").identity,first.identity);
    const other=createNativeGGUFMatrixCache(source,{capacityBytes:64,resources:pool});
    other.get("w1");assert.ok(pool.stats().estimatedBytes<=16);
    assert.equal(pool.stats().estimatedBytes,cache.describe().residentBytes+other.describe().residentBytes);
    assert.equal(pool.stats().reclaimErrors,0);
    source.close();
    assert.equal(pool.stats().estimatedBytes,0);assert.equal(pool.stats().clients,0);
    assert.throws(()=>cache.get("w0"),/closed/);assert.deepEqual(exportNativeTensorWeights(first),wire);
    cache.close();other.close();
  }finally{source.close();}
});
test("Qwen4 sparse GGUF adapter validates all layer bindings, loads selected slices and reuses residents",t=>{
  const p=dir(t),path=join(p,"moe.gguf"),h=4,d=3,E=4,K=2,s=2,L=2;
  const meta={"general.architecture":[8,"qwen4exp"],"qwen4exp.embedding_length":[4,h],"qwen4exp.expert_feed_forward_length":[4,d],
    "qwen4exp.expert_count":[4,E],"qwen4exp.expert_used_count":[4,K],"qwen4exp.expert_shared_feed_forward_length":[4,s],"qwen4exp.block_count":[4,L]};
  let seed=0xd14c;
  const values=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return f((seed/2**32-.5)*2);});
  const tensors=[];
  for(let l=0;l<L;l++)for(const [key,shape] of Object.entries({ffn_gate_inp:[h,E],ffn_gate_exps:[h,d,E],ffn_up_exps:[h,d,E],ffn_down_exps:[d,h,E],
    ffn_gate_shexp:[h,s],ffn_up_shexp:[h,s],ffn_down_shexp:[s,h],ffn_gate_inp_shexp:[h]})){
    tensors.push({name:"blk."+l+"."+key+".weight",shape,type:0,data:f32Buffer(values(shape.reduce((a,b)=>a*b,1)))});
  }
  writeFileSync(path,fixture(meta,tensors));
  const model=openNativeGGUFMoE(path,{capacityBytes:16384}),cold=openNativeGGUFMoE(path,{capacityBytes:0}),tiny=openNativeGGUFMoE(path,{capacityBytes:64});
  try{
    assert.equal(model.describe().layerCount,L);
    assert.equal(model.describe().cache.readBytes,0);
    const x=values(h),a=model.run(0,x,{backend:"js"}),b=model.run(0,x,{backend:"js"});
    assert.equal(a.metrics.distinctExperts,K);assert.equal(a.metrics.placement.misses,3*K+5);
    assert.equal(a.metrics.placement.readBytes,a.metrics.selectedParameterBytes);
    assert.equal(b.metrics.placement.readBytes,0);
    assert.equal(b.metrics.placement.hits,3*K+5);
    assert.deepEqual(a.data,b.data);
    assert.deepEqual(a.data,cold.run(0,x,{backend:"js"}).data);
    assert.deepEqual(a.data,tiny.run(0,x,{backend:"js"}).data);
    assert.ok(tiny.describe().cache.residentBytes<=64);
    assert.equal(a.metrics.peakPendingExpertOutputBytes,h*4);
    assert.equal(a.metrics.materializedInputs,0);
    assert.equal(a.metrics.parameterCopyBytes,0);
    assert.throws(()=>model.run(L,x),/invalid sparse layer/);
    model.run(1,x,{backend:"js"});
    const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),req=join(p,"moe-request.json");
    writeFileSync(req,JSON.stringify({layer:0,input:x,backend:"js",repeat:2}));
    const report=JSON.parse(execFileSync(process.execPath,[cli,"native-gguf-moe",path,req],{encoding:"utf8"}));
    assert.deepEqual(report.data,[...a.data]);assert.equal(report.runs[1].metrics.placement.readBytes,0);
  }finally{model.close();cold.close();tiny.close();}
  assert.throws(()=>model.run(0,values(h)),/source is closed/);
  writeFileSync(path,fixture(meta,tensors.slice(0,-1)));
  assert.throws(()=>openNativeGGUFMoE(path),/missing or incompatible sparse parameter/);
});

test("Qwen4 recurrent and sparse FFN components share one bounded GGUF source",t=>{
  const p=dir(t),path=join(p,"hybrid.gguf"),h=4,G=1,H=2,d=2,K=3,L=3,E=3,active=2,ff=3,shared=2;
  const config={hiddenSize:h,keyHeads:G,valueHeads:H,headWidth:d,convKernel:K,epsilon:1e-6},rec=compileNativeTensorRecurrent(config);
  const meta={"general.architecture":[8,"qwen4exp"],"qwen4exp.embedding_length":[4,h],"qwen4exp.block_count":[4,L],
    "qwen4exp.context_length":[4,32],"qwen4exp.attention.recurrent_layers":[9,[true,false,true]],
    "qwen4exp.attention.layer_norm_rms_epsilon":[6,1e-6],"qwen4exp.ssm.group_count":[4,G],"qwen4exp.ssm.time_step_rank":[4,H],
    "qwen4exp.ssm.state_size":[4,d],"qwen4exp.ssm.conv_kernel":[4,K],"qwen4exp.ssm.inner_size":[4,H*d],
    "qwen4exp.expert_count":[4,E],"qwen4exp.expert_used_count":[4,active],
    "qwen4exp.expert_feed_forward_length":[4,ff],"qwen4exp.expert_shared_feed_forward_length":[4,shared]};
  let seed=0x7f23;
  const values=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return f((seed/2**32-.5)*.4);});
  const names={qkvz:"attn_qkv_gate.weight",betaAlpha:"ssm_beta_alpha.weight",conv:"ssm_conv1d.weight",dt:"ssm_dt.bias",
    a:"ssm_a",norm:"ssm_norm.weight",out:"ssm_out.weight"};
  const tensors=[],dense={};
  for(let l=0;l<L;l++){
    for(const [name,shape] of Object.entries({ffn_gate_inp:[h,E],ffn_gate_exps:[h,ff,E],ffn_up_exps:[h,ff,E],ffn_down_exps:[ff,h,E],
      ffn_gate_shexp:[h,shared],ffn_up_shexp:[h,shared],ffn_down_shexp:[shared,h],ffn_gate_inp_shexp:[h]})){
      tensors.push({name:"blk."+l+"."+name+".weight",shape,type:0,data:f32Buffer(values(shape.reduce((a,b)=>a*b,1)))});
    }
    if(l!==1){
      dense[l]={};
      for(const [name,shape] of Object.entries(rec.parameterShapes)){
        const data=values(shape.reduce((a,b)=>a*b,1));
        tensors.push({name:"blk."+l+"."+names[name],shape,type:0,data:f32Buffer(data)});
        dense[l][name]=shape.length===1?data:Array.from({length:data.length},(_,i)=>data[(i%shape[1])*shape[0]+Math.floor(i/shape[1])]);
      }
    }
  }
  writeFileSync(path,fixture(meta,tensors));
  const model=openNativeGGUFQwen4(path,{capacityBytes:65536});
  try{
    assert.deepEqual(model.describe().recurrent.layers,[0,2]);
    assert.equal(model.describe().cache.readBytes,0);
    assert.throws(()=>model.recurrentSession(1),/not a recurrent layer/);
    const s=model.recurrentSession(0),ref=createNativeTensorRecurrentSession(rec),x=values(h),y=values(h);
    const a=s.step(x,{backend:"js"}),b=ref.step(x,dense[0],{backend:"js"});
    assert.deepEqual(a.data,b.data);assert.equal(a.metrics.placement.misses,7);
    const checkpoint=s.fork(),next=s.step(y,{backend:"js"});
    assert.equal(next.metrics.placement.readBytes,0);
    assert.deepEqual(next.data,ref.step(y,dense[0],{backend:"js"}).data);
    const copy=checkpoint.fork();assert.deepEqual(copy.step(y).data,next.data);
    assert.throws(()=>s.restore(model.recurrentSession(2)),/incompatible layer/);
    s.restore(checkpoint);assert.equal(s.describe().length,1);
    assert.equal(model.describeRecurrentSessions([s,checkpoint]).stateBytes,rec.stateBytes);
    const before=model.describe().cache.readBytes;
    model.runMoE(0,x,{backend:"js"});
    assert.ok(model.describe().cache.readBytes>before);
    assert.equal(model.describe().cache.readBytes,model.describe().moe.cache.readBytes);
    const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),request=join(p,"recurrent-request.json");
    writeFileSync(request,JSON.stringify({layer:0,steps:[x,y],backend:"js"}));
    const result=JSON.parse(execFileSync(process.execPath,[cli,"native-gguf-recurrent",path,request],{encoding:"utf8"}));
    assert.equal(result.session.length,2);assert.deepEqual(result.runs[1].data,[...next.data]);
    model.close();assert.throws(()=>s.step(y),/model is closed/);
  }finally{model.close();}
  writeFileSync(path,fixture(meta,tensors.filter(t=>t.name!=="blk.2.ssm_a")));
  assert.throws(()=>openNativeGGUFQwen4(path),/missing or incompatible recurrent tensor/);
});

test("column-range cache and atomic hybrid language session with PLE and QSA",async t=>{
  const pdir=dir(t),path=join(pdir,"wide.gguf"),h=4,G=1,H=2,d=2,K=3,L=3,E=3,active=2,ff=3,shared=2,S=2,R=3,V=8,W=h*S;
  const config={hiddenSize:h,keyHeads:G,valueHeads:H,headWidth:d,convKernel:K,epsilon:1e-6},rec=compileNativeTensorRecurrent(config);
  const meta={"general.architecture":[8,"qwen4exp"],"qwen4exp.embedding_length":[4,h],"qwen4exp.block_count":[4,L],
    "qwen4exp.context_length":[4,32],"qwen4exp.attention.recurrent_layers":[9,[true,true,false]],
    "qwen4exp.attention.compress_ratios":[9,[0,0,2]],"qwen4exp.attention.head_count":[4,2],"qwen4exp.attention.head_count_kv":[4,1],
    "qwen4exp.attention.key_length":[4,2],"qwen4exp.attention.value_length":[4,2],
    "qwen4exp.attention.indexer.head_count":[4,1],"qwen4exp.attention.indexer.key_length":[4,2],"qwen4exp.attention.indexer.top_k":[4,2],
    "qwen4exp.rope.dimension_count":[4,2],"qwen4exp.rope.dimension_sections":[9,[1,0,0,0]],"qwen4exp.rope.freq_base":[6,10000],
    "qwen4exp.attention.layer_norm_rms_epsilon":[6,1e-6],"qwen4exp.ssm.group_count":[4,G],"qwen4exp.ssm.time_step_rank":[4,H],
    "qwen4exp.ssm.state_size":[4,d],"qwen4exp.ssm.conv_kernel":[4,K],"qwen4exp.ssm.inner_size":[4,H*d],
    "qwen4exp.expert_count":[4,E],"qwen4exp.expert_used_count":[4,active],
    "qwen4exp.expert_feed_forward_length":[4,ff],"qwen4exp.expert_shared_feed_forward_length":[4,shared],
    "qwen4exp.hyper_connection.count":[4,S],"qwen4exp.hyper_connection.low_rank":[4,R],
    "qwen4exp.ple.layers":[9,[1]],"qwen4exp.ple.ngram_size":[4,3],"qwen4exp.ple.heads_per_ngram":[4,1],
    "qwen4exp.ple.conv_kernel":[4,3],"qwen4exp.ple.eos_token_id":[4,6],"qwen4exp.embedding_length_per_layer_input":[4,2],
    "qwen4exp.ple.layer_multipliers":[9,[11,13,17]],"qwen4exp.ple.head_offsets":[9,[0,7]],"qwen4exp.ple.head_vocab_sizes":[9,[7,7]]};
  let seed=0x4a74;
  const values=n=>Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return f((seed/2**32-.5)*.4);});
  const tensors=[],put=(name,shape,data=values(shape.reduce((a,b)=>a*b,1)))=>tensors.push({name,shape,type:0,data:f32Buffer(data)});
  const embedding=values(h*V),table=values(2*14);
  put("token_embd.weight",[h,V],embedding);put("per_layer_token_embd.weight",[2,14],table);
  const names={qkvz:"attn_qkv_gate.weight",betaAlpha:"ssm_beta_alpha.weight",conv:"ssm_conv1d.weight",dt:"ssm_dt.bias",
    a:"ssm_a",norm:"ssm_norm.weight",out:"ssm_out.weight"};
  for(let l=0;l<L;l++){
    if(l<2)for(const [key,shape] of Object.entries(rec.parameterShapes))put("blk."+l+"."+names[key],shape);
    else for(const [name,shape] of Object.entries({"attn_q":[h,8],"attn_k":[h,2],"attn_v":[h,2],"attn_q_norm":[2],"attn_k_norm":[2],
      "indexer.q_proj":[h,2],"indexer.k_proj":[h,2],"indexer.q_norm":[2],"indexer.k_norm":[2],"attn_output":[4,h]}))put("blk."+l+"."+name+".weight",shape);
    for(const [key,shape] of Object.entries({ffn_gate_inp:[h,E],ffn_gate_exps:[h,ff,E],ffn_up_exps:[h,ff,E],ffn_down_exps:[ff,h,E],
      ffn_gate_shexp:[h,shared],ffn_up_shexp:[h,shared],ffn_down_shexp:[shared,h],ffn_gate_inp_shexp:[h]}))put("blk."+l+"."+key+".weight",shape);
    for(const kind of ["attn","ffn"]){
      const prefix="blk."+l+".hc_"+kind;put(prefix+"_norm.weight",[W]);put(prefix+"_down_inject.weight",[W,R+S]);put(prefix+"_up.weight",[R,W]);
    }
  }
  put("output_hc_norm.weight",[W]);put("output_hc_down.weight",[W,R]);put("output_hc_up.weight",[R,W]);
  for(const [key,shape] of Object.entries({key:[4,W],value:[4,h],norm_key:[W],norm_query:[W],norm_conv:[W],conv1d:[3,W]}))put("blk.1.ple_"+key+".weight",shape);
  writeFileSync(path,fixture(meta,tensors));
  const source=openNativeGGUF(path);
  try{
    const cache=createNativeGGUFMatrixCache(source,{capacityBytes:1024}),a=cache.get("per_layer_token_embd.weight",{columns:[2,2]});
    assert.deepEqual(a.shape,[2,2]);assert.deepEqual([...readNativeTensorGGMLColumn(a,0)],table.slice(4,6));
    assert.equal(a.storageBytes,16);assert.equal(cache.describe().readBytes,16);
    assert.equal(cache.get("per_layer_token_embd.weight",{columns:[2,2]}),a);
    assert.throws(()=>cache.get("per_layer_token_embd.weight",{columns:[13,2]}),/column range/);
    assert.equal(cache.describe().readBytes,16);
  }finally{source.close();}
  const pool=createNativeResourcePool({maxBytes:65536}),model=openNativeGGUFQwen4(path,{capacityBytes:65536,resources:pool});
  try{
    assert.equal(model.describe().wide.mixerCount,7);assert.equal(model.describe().wide.ple.tableBytes,112);
    assert.deepEqual(model.describe().qsa.layers,[2]);
    const ids=[1,2,6,1,2],emb=model.embedTokens(ids);
    assert.deepEqual([...emb.data.subarray(0,W)],[...embedding.slice(h,2*h),...embedding.slice(h,2*h)]);
    const ple=model.pleSession(1),p=ple.step(emb.data,ids,{backend:"js"});
    assert.equal(p.metrics.embeddingLookups,10);
    assert.equal(p.metrics.embeddingReadBytes,p.metrics.distinctEmbeddingRows*8);
    assert.equal(model.pleSession(1).step(emb.data,ids,{backend:"js"}).metrics.embeddingReadBytes,0);
    const a=model.recurrentPrefixSession(),b=model.recurrentPrefixSession(),r=a.step(ids,{backend:"js"}),split=[];
    for(const id of ids)split.push(...b.step([id],{backend:"js"}).data);
    assert.deepEqual([...r.data],split);
    assert.deepEqual(a.exportState().layers[1].ple.history,b.exportState().layers[1].ple.history);
    const checkpoint=a.fork(),before=checkpoint.exportState(),next=a.step([3],{backend:"js"});
    assert.deepEqual(checkpoint.exportState(),before);
    a.restore(checkpoint);assert.deepEqual(a.step([3],{backend:"js"}).data,next.data);
    const saved=a.exportState();assert.throws(()=>a.step([8]),/token IDs/);assert.deepEqual(a.exportState(),saved);
    assert.equal(model.describe().cache.readBytes,model.describe().moe.cache.readBytes);
    assert.throws(()=>model.recurrentPrefixSession({layerCount:3}),/prefix includes/);
    const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),req=join(pdir,"prefix.json");
    writeFileSync(req,JSON.stringify({steps:[ids],backend:"js"}));
    const report=JSON.parse(execFileSync(process.execPath,[cli,"native-gguf-qwen4-prefix",path,req],{encoding:"utf8"}));
    assert.equal(report.session.length,ids.length);assert.deepEqual(report.runs[0].data,[...r.data]);
    const all=model.languageSession(),one=model.languageSession(),whole=all.step(ids,{backend:"js",logits:"all",tileColumns:3}),single=[];
    assert.deepEqual(whole.shape,[ids.length,V]);assert.equal(whole.layerCount,L);
    assert.ok(whole.metrics.perLayer[2].metrics.attention.skippedTokens>0);
    for(const id of ids)single.push(...one.step([id],{backend:"js"}).data);
    assert.deepEqual([...whole.data],single);
    const branch=all.fork(),branchSave=branch.exportState(),nextAll=all.step([3],{backend:"js"});
    assert.deepEqual(branch.exportState(),branchSave);
    all.restore(branch);assert.deepEqual(all.step([3],{backend:"js"}).data,nextAll.data);
    all.restore(branch);pool.setBudget(0);
    assert.equal(model.describe().cache.residentBytes,0);
    assert.deepEqual(all.step([3],{backend:"js"}).data,nextAll.data);
    assert.equal(model.describe().cache.residentBytes,0);
    pool.setBudget(65536);
    // A hybrid checkpoint is a complete evaluated boundary. A longer
    // recurrent state cannot be truncated merely because tokens agree.
    {
      const opts={backend:"js",tileColumns:3,maxNewTokens:1,stopTokens:[],reusePrefix:true},
        reference=model.generate(ids,{...opts,reusePrefix:false});
      const shared=model.describeLanguageSessions([branch,branch.fork()]);
      assert.equal(shared.physicalStateBytes,model.describeLanguageSessions([branch]).physicalStateBytes);
      assert.ok(shared.recurrent.sharedStateSavingsBytes>0);
      assert.ok(shared.qsa.kv.sharedSavingsBytes>0);
      assert.ok(shared.ple.sharedStateSavingsBytes>0);
      const first=model.generate(ids,opts),retained=model.describePrefixCache();
      assert.deepEqual(first.generatedTokens,reference.generatedTokens);
      assert.equal(first.metrics.computedPrefillTokens,ids.length);
      assert.equal(retained.entries,1);
      const second=await model.generateAsync(ids,opts);
      assert.deepEqual(second.generatedTokens,first.generatedTokens);
      assert.equal(second.metrics.prefixReuse.exactHit,true);
      assert.equal(second.metrics.logitRows,0);
      assert.equal(second.metrics.prefillReadBytes,0);
      assert.equal(model.describePrefixCache().payloadBytes,retained.payloadBytes);
      const shorter=ids.slice(0,2);
      const short=model.generate(shorter,opts);
      assert.equal(short.metrics.prefixReuse.reusedTokens,0);
      const divergent=[...shorter,3,4],cold=model.generate(divergent,{...opts,reusePrefix:false});
      const continued=model.generate(divergent,opts);
      assert.deepEqual(continued.generatedTokens,cold.generatedTokens);
      assert.equal(continued.metrics.prefixReuse.reusedTokens,shorter.length);
      assert.equal(continued.metrics.computedPrefillTokens,2);
      const state=branch.exportState();
      pool.setBudget(0);
      assert.equal(model.describePrefixCache().payloadBytes,0);
      assert.deepEqual(branch.exportState(),state);
      const uncached=model.generate(ids,opts);
      assert.equal(uncached.metrics.prefixReuse.reusedTokens,0);
      assert.deepEqual(uncached.generatedTokens,reference.generatedTokens);
      pool.setBudget(65536);
      model.clearPrefixCache();
    }
    // The same layer-major schedule accepts unrelated contexts with
    // different lengths, without joining their causal histories.
    for(const backend of tensorBackendCapabilities().supported){
      const seq=[model.languageSession(),model.languageSession()],batched=[model.languageSession(),model.languageSession()],
        opts={backend,logits:"all",tileColumns:3};
      for(const wave of [[[1,2,6,1],[2]],[[3],[1,4,5]],[[4,2],[6]]]){
        const expected=seq.map((s,i)=>s.step(wave[i],opts)),result=model.stepBatch(batched.map((session,i)=>({
          session,tokens:wave[i],expectedRevision:session.describe().revision})),opts);
        assert.equal(result.metrics.requests,2);
        assert.equal(result.metrics.tokens,wave[0].length+wave[1].length);
        assert.equal(result.metrics.head.classifier.tiles,Math.ceil(V/3));
        for(let i=0;i<2;i++){
          assert.deepEqual(result.results[i].data,expected[i].data);
          assert.deepEqual(result.results[i].shape,expected[i].shape);
          assert.deepEqual(batched[i].exportState(),seq[i].exportState());
          assert.deepEqual(result.results[i].metrics.perLayer.map(l=>l.routing),expected[i].metrics.perLayer.map(l=>l.routing));
        }
        for(const [i,layer] of result.metrics.layers.entries()){
          assert.equal(layer.requests,2);
          assert.ok(layer.moe.distinctExperts<=expected.reduce((n,r)=>n+r.metrics.perLayer[i].metrics.moe.distinctExperts,0));
          assert.equal(layer.moe.selectedExpertEvaluations,result.metrics.tokens*active);
        }
      }
      const snapshots=batched.map(s=>s.exportState()),requests=batched.map(session=>({session,tokens:[1]}));
      assert.throws(()=>model.stepBatch(requests,{...opts,tileColumns:0}),/classifier input/);
      assert.throws(()=>model.stepBatch([requests[0],requests[0]],opts),/duplicate/);
      assert.throws(()=>model.stepBatch([requests[0],{...requests[1],expectedRevision:0}],opts),/stale revision/);
      assert.throws(()=>model.stepBatch([requests[0],{...requests[1],tokens:[V]}],opts),/token IDs/);
      assert.deepEqual(batched.map(s=>s.exportState()),snapshots);
      const result=model.stepBatch(requests,{backend,tileColumns:3});
      for(let i=0;i<2;i++)assert.deepEqual(result.results[i].data,seq[i].step([1],{backend,tileColumns:3}).data);
    }
    // Independently computed histories and different chunk boundaries
    // converge on the same physical node only after full-state equality.
    {
      const opts={backend:"js",logits:"all",tileColumns:3},tokens=[1,2,4,3,6],
        a=model.languageSession(),b=model.languageSession(),c=model.languageSession(),empty=model.describeLanguageSessions([a,b,c]);
      assert.equal(empty.uniqueStateNodes,1);
      assert.equal(empty.physicalLayerHandles,L);
      const first=a.step(tokens,opts);
      b.step(tokens.slice(0,2),opts);
      const last=b.step(tokens.slice(2),{...opts,backend:"auto"});
      assert.deepEqual(last.data,first.data.subarray(2*V));
      c.step(tokens,opts);
      const graph=model.describeStateGraph(),union=model.describeLanguageSessions([a,b,c]);
      assert.ok(graph.unifiedMaterializations>=2);
      assert.equal(union.uniqueStateNodes,1);
      assert.equal(union.physicalLayerHandles,L);
      assert.equal(union.logicalLayerHandles,3*L);
      assert.equal(union.physicalStateBytes,model.describeLanguageSessions([a]).physicalStateBytes);
      const handles=Array.from({length:64},()=>a.fork()),restored=model.languageSession();
      restored.restore(b);
      const copies=model.describeLanguageSessions([a,b,c,...handles,restored]);
      assert.equal(copies.uniqueStateNodes,1);
      assert.equal(copies.physicalLayerHandles,L);
      assert.equal(copies.physicalStateBytes,union.physicalStateBytes);
      const different=model.languageSession();different.step([1,2,4,3,5],opts);
      const refs=[a.fork(),different.fork()],old=handles[0].exportState(),requests=[a,b,c,different].map(session=>({session,tokens:[2,3]})),
        combined=model.stepBatch(requests,opts);
      assert.equal(combined.metrics.prefixSharing.rootGroups,2);
      assert.equal(combined.metrics.prefixSharing.evaluatedRows,4);
      assert.deepEqual(combined.results[0].data,refs[0].step([2,3],opts).data);
      assert.deepEqual(combined.results[0].data,combined.results[1].data);
      assert.deepEqual(combined.results[0].data,combined.results[2].data);
      assert.deepEqual(combined.results[3].data,refs[1].step([2,3],opts).data);
      assert.deepEqual(handles[0].exportState(),old);
      assert.equal(a.describe().revision,2);assert.equal(b.describe().revision,3);
      assert.equal(c.describe().revision,2);assert.equal(restored.describe().revision,1);
      assert.equal(model.describeLanguageSessions([a,b,c,different]).uniqueStateNodes,2);
    }
    // Reuse a completed transition in a later wave without retaining
    // another full model state or treating equal history as proof.
    {
      const opts={backend:"js",logits:"all",tileColumns:3,reuseTransitions:true},tokens=[4,2,1,5],
        first=model.languageSession(),second=model.languageSession(),different=model.languageSession();
      const seed=model.stepBatch([{session:first,tokens}],opts),data=seed.results[0].data.slice(),
        routes=structuredClone(seed.results[0].metrics.perLayer.map(l=>l.routing));
      assert.equal(seed.metrics.transitionReuse.hits,0);
      assert.equal(seed.metrics.transitionReuse.evaluatedRows,tokens.length);
      seed.results[0].data.fill(0);
      seed.results[0].metrics.perLayer[0].routing.weights.fill(0);
      const hit=model.stepBatch([{session:second,tokens}],opts);
      assert.equal(hit.metrics.transitionReuse.hits,1);
      assert.equal(hit.metrics.transitionReuse.evaluatedRows,0);
      assert.equal(hit.metrics.prefixSharing.evaluatedOutputRows,0);
      assert.equal(hit.metrics.placement.readBytes,0);
      assert.equal(hit.metrics.layers.length,0);assert.equal(hit.metrics.head,null);
      assert.equal(hit.results[0].metrics.logitRows,0);
      assert.deepEqual(hit.results[0].data,data);
      assert.deepEqual(hit.results[0].metrics.perLayer.map(l=>l.routing),routes);
      assert.ok(hit.results[0].metrics.perLayer.every(l=>l.metrics.reused));
      assert.equal(model.describeLanguageSessions([first,second]).uniqueStateNodes,1);
      const last=model.languageSession(),lastHit=model.stepBatch([{session:last,tokens}],{...opts,logits:"last"});
      assert.equal(lastHit.metrics.transitionReuse.hits,1);
      assert.deepEqual(lastHit.results[0].data,data.subarray(data.length-V));
      // Scope change requires actual execution; equal state may still
      // be interned afterwards by the canonical state graph.
      const alternate=model.stepBatch([{session:different,tokens}],{...opts,tileColumns:4});
      assert.equal(alternate.metrics.transitionReuse.hits,0);
      assert.deepEqual(alternate.results[0].data,data);
      const repeat=model.languageSession(),miss=model.languageSession(),missTokens=[3,5],
        refs=model.languageSession().step(missTokens,opts),
        old=[repeat.exportState(),miss.exportState()];
      assert.throws(()=>model.stepBatch([{session:repeat,tokens},{session:miss,tokens:missTokens,expectedRevision:1}],opts),/stale revision/);
      assert.deepEqual([repeat.exportState(),miss.exportState()],old);
      const mixed=model.stepBatch([{session:repeat,tokens},{session:miss,tokens:missTokens}],opts);
      assert.equal(mixed.metrics.transitionReuse.hits,1);
      assert.equal(mixed.metrics.transitionReuse.reusedTokens,tokens.length);
      assert.equal(mixed.metrics.prefixSharing.evaluatedRows,missTokens.length);
      assert.equal(mixed.metrics.prefixSharing.evaluatedOutputRows,missTokens.length);
      assert.deepEqual(mixed.results[0].data,data);assert.deepEqual(mixed.results[1].data,refs.data);
      assert.equal(repeat.describe().revision,1);assert.equal(miss.describe().revision,1);
      // The next transition is shared by previously independent cursors.
      const next=[2],firstNext=model.stepBatch([{session:first,tokens:next}],opts),
        secondNext=model.stepBatch([{session:second,tokens:next}],opts);
      assert.equal(secondNext.metrics.transitionReuse.hits,1);
      assert.deepEqual(secondNext.results[0].data,firstNext.results[0].data);
      assert.equal(second.describe().revision,2);
      const saved=first.exportState();
      pool.setBudget(0);
      assert.equal(model.describeStateGraph().transitions.estimatedBytes,0);
      assert.deepEqual(first.exportState(),saved);
      const recompute=model.languageSession(),again=model.stepBatch([{session:recompute,tokens}],opts);
      assert.equal(again.metrics.transitionReuse.hits,0);assert.deepEqual(again.results[0].data,data);
      pool.setBudget(65536);
    }
    // One causal forest is evaluated layer by layer. A request ending
    // inside another path still gets its own demanded classifier row.
    for(const backend of tensorBackendCapabilities().supported){
      const wave=[[1,2,6,1],[1,2,4,1],[1,2],[1,2,6,1],[3,1,2]],
        batched=wave.map(()=>model.languageSession()),seq=wave.map(()=>model.languageSession()),
        opts={backend,logits:"all",tileColumns:3};
      const expected=seq.map((s,i)=>s.step(wave[i],opts));
      const shared=model.stepBatch(batched.map((session,i)=>({session,tokens:wave[i]})),opts);
      const proof=shared.metrics.prefixSharing;
      assert.equal(proof.logicalRows,17);assert.equal(proof.evaluatedRows,9);
      assert.equal(proof.eliminatedRows,8);assert.equal(proof.eliminatedLayerRows,8*L);
      assert.equal(proof.uniqueEndpoints,4);assert.equal(proof.evaluatedOutputRows,9);
      assert.equal(shared.metrics.head.classifier.tiles,Math.ceil(V/3));
      for(const layer of shared.metrics.layers){
        assert.equal(layer.tokens,9);
        assert.equal(layer.moe.selectedExpertEvaluations,9*active);
      }
      for(let i=0;i<wave.length;i++){
        assert.deepEqual(shared.results[i].data,expected[i].data);
        assert.deepEqual(shared.results[i].shape,expected[i].shape);
        assert.equal(batched[i].describe().length,wave[i].length);
        assert.equal(batched[i].describe().revision,1);
        assert.deepEqual(shared.results[i].metrics.perLayer.map(l=>l.routing),expected[i].metrics.perLayer.map(l=>l.routing));
      }
      // Logical output buffers do not alias across identical requests.
      const saved=shared.results[3].data.slice();
      shared.results[0].data.fill(0);
      assert.deepEqual(shared.results[3].data,saved);
      assert.equal(model.describeLanguageSessions([batched[0],batched[3]]).physicalStateBytes,
        model.describeLanguageSessions([batched[0]]).physicalStateBytes);
      // Same root for members 0 and 3; member 1 has an equal-length but
      // different causal history. Its equal suffix must not be merged.
      const next=[[2,3],[2,4],[2,3]],members=[0,3,1],followOpts={backend,tileColumns:3},
        old=batched.map(s=>s.exportState()),follow=members.map((i,j)=>({session:batched[i],tokens:next[j],expectedRevision:1}));
      assert.throws(()=>model.stepBatch(follow,{...followOpts,tileColumns:0}),/classifier input/);
      assert.deepEqual(batched.map(s=>s.exportState()),old);
      const out=model.stepBatch(follow,followOpts);
      assert.equal(out.metrics.prefixSharing.evaluatedRows,5);
      assert.equal(out.metrics.prefixSharing.rootGroups,2);
      assert.equal(out.metrics.prefixSharing.evaluatedOutputRows,3);
      for(const [j,i] of members.entries()){
        assert.deepEqual(out.results[j].data,seq[i].step(next[j],followOpts).data);
        assert.equal(batched[i].describe().revision,2);
      }
      // A fork and restore preserve the opaque exact state identity.
      const fork=batched[0].fork(),restored=model.languageSession();restored.restore(batched[0]);
      const sameWave=model.stepBatch([fork,restored].map(session=>({session,tokens:[5,1]})),followOpts);
      assert.equal(sameWave.metrics.prefixSharing.evaluatedRows,2);
      assert.equal(sameWave.metrics.prefixSharing.evaluatedOutputRows,1);
      assert.deepEqual(sameWave.results[0].data,sameWave.results[1].data);
      assert.deepEqual(sameWave.results[0].data,seq[0].step([5,1],followOpts).data);
      // Distinct histories stay separate, even when their suffixes match.
      const separate=model.stepBatch([batched[0],batched[3]].map(session=>({session,tokens:[1]})),followOpts);
      assert.equal(separate.metrics.prefixSharing,undefined);
    }
    // The dispatcher owns one model and independent sessions. Different
    // MCP peers share physical execution but do not share context handles.
    const dispatch=model.createDispatcher({maxWaitMs:50,maxBatchRequests:2});
    try{
      const a=dispatch.open(),b=dispatch.open(),opts={backend:"js",logits:"all",tileColumns:3},
        ref=[model.languageSession().step([1,2],opts),model.languageSession().step([3],opts)],
        result=await Promise.all([dispatch.step(a,[1,2],opts),dispatch.step(b,[3],opts)]);
      for(let i=0;i<2;i++)assert.deepEqual(result[i].data,ref[i].data);
      assert.equal(result[0].metrics.dispatch.wave,result[1].metrics.dispatch.wave);
      assert.equal(dispatch.describe().sharedWaves,1);
      const snapshots=[a.exportState(),b.exportState()],cancel=new AbortController(),
        waiting=dispatch.step(a,[1],{signal:cancel.signal}),rejected=assert.rejects(waiting,{name:"AbortError"});
      cancel.abort();await rejected;assert.deepEqual([a.exportState(),b.exportState()],snapshots);
      const options={backend:"js",maxNewTokens:3,stopTokens:[],tileColumns:3},
        prompts=[[1,2],[3,4,5]],reference=prompts.map(ids=>model.generate(ids,options)),
        generated=await Promise.all(prompts.map(ids=>dispatch.generate(ids,options)));
      for(let i=0;i<2;i++)assert.deepEqual(generated[i].generatedTokens,reference[i].generatedTokens);
      assert.ok(generated.every(g=>g.metrics.dispatch.sharedWaves>0));
    }finally{dispatch.close();}
    const {openSharedGGUFLanguage}=await import("../src/native-language-model-mcp.mjs"),
      {Client}=await import("../src/zero-dep-mcp-client.mjs"),{StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs"),
      endpoint=await openSharedGGUFLanguage(model,{socket:join(pdir,"language.sock"),dispatchOptions:{maxBatchRequests:2,maxWaitMs:1000}});
    const clients=[];
    try{
      const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
      for(let i=0;i<2;i++){
        const c=new Client({name:"gs-model-peer-"+i,version:"1"});
        await c.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--connect",endpoint.address]}));clients.push(c);
      }
      const call=async(c,name,args)=>{const r=await c.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;},
        request=(c,r)=>call(c,"gs_language_model",{request:r});
      const guide=await call(clients[0],"gs_code_guide",{});
      assert.equal(guide.mode,"language-gguf");assert.ok(guide.workflows.find(w=>w.id==="language-gguf").available);
      const a=await request(clients[0],{op:"open"}),b=await request(clients[1],{op:"open"});
      const opts={op:"step",backend:"js",includeLogits:true,tileColumns:3},p=[1,2],q=[3];
      const [r,s]=await Promise.all([request(clients[0],{...opts,context:a.context,tokens:p}),
        request(clients[1],{...opts,context:b.context,tokens:q})]);
      assert.deepEqual(r.logits,[...model.languageSession().step(p,{backend:"js",tileColumns:3}).data]);
      assert.deepEqual(s.logits,[...model.languageSession().step(q,{backend:"js",tileColumns:3}).data]);
      assert.equal(r.metrics.dispatch.wave,s.metrics.dispatch.wave);assert.equal(r.metrics.dispatch.requests,2);
      assert.equal((await request(clients[0],{op:"describe",context:a.context})).state.length,2);
      assert.equal((await request(clients[1],{op:"describe",context:b.context})).state.length,1);
      const fork=await request(clients[0],{op:"fork",context:a.context,expectedRevision:1});
      const absent=await clients[1].callTool({name:"gs_language_model",arguments:{request:{op:"describe",context:fork.context}}});
      assert.equal(absent.isError,true);
      const options={backend:"js",maxNewTokens:2,stopTokens:[],tileColumns:3},prompts=[[1,4],[6,2,3]],
        generated=await Promise.all(clients.map((c,i)=>call(c,"gs_language_generate",{promptTokens:prompts[i],...options})));
      for(let i=0;i<2;i++)assert.deepEqual(generated[i].generatedTokens,model.generate(prompts[i],options).generatedTokens);
      assert.ok(generated.every(g=>g.metrics.dispatch.sharedWaves===2));assert.equal(endpoint.describe().sharedWaves,3);
      await request(clients[0],{op:"release",context:a.context});await request(clients[1],{op:"release",context:b.context});
      const sharedOptions={...options,maxNewTokens:1,reusePrefix:true},sharedPrompt=[2,3,4];
      const cached=await call(clients[0],"gs_language_generate",{promptTokens:sharedPrompt,...sharedOptions}),
        waveCount=endpoint.describe().waves,hit=await call(clients[1],"gs_language_generate",{promptTokens:sharedPrompt,...sharedOptions});
      assert.deepEqual(hit.generatedTokens,cached.generatedTokens);
      assert.equal(hit.metrics.prefixReuse.exactHit,true);
      assert.equal(hit.metrics.dispatch.waves,0);
      assert.equal(endpoint.describe().waves,waveCount);
      assert.ok((await request(clients[1],{op:"prefix-cache"})).payloadBytes>0);
      const extended=[...sharedPrompt,cached.generatedTokens[0]],continuation=await call(clients[1],"gs_language_generate",{promptTokens:extended,...sharedOptions});
      assert.equal(continuation.metrics.prefixReuse.reusedTokens,sharedPrompt.length);
      assert.deepEqual(continuation.generatedTokens,model.generate(extended,{...sharedOptions,reusePrefix:false}).generatedTokens);
      assert.equal((await request(clients[0],{op:"prefix-cache",clear:true})).payloadBytes,0);
      // A cold concurrent request shares execution even when persistent
      // prefix retention is disabled on both peers.
      const before=endpoint.describe(),prompts2=[[1,2,3,4],[1,2,3,5]],
        concurrent=await Promise.all(clients.map((c,i)=>call(c,"gs_language_generate",
          {promptTokens:prompts2[i],...options,maxNewTokens:1,reusePrefix:false})));
      for(let i=0;i<2;i++)assert.deepEqual(concurrent[i].generatedTokens,model.generate(prompts2[i],{...options,maxNewTokens:1}).generatedTokens);
      const after=endpoint.describe();
      assert.equal(after.totalRows-before.totalRows,8);
      assert.equal(after.evaluatedRows-before.evaluatedRows,5);
      assert.equal(after.eliminatedRows-before.eliminatedRows,3);
      assert.equal(after.eliminatedLayerRows-before.eliminatedLayerRows,3*L);
      assert.equal(after.prefixSharedWaves-before.prefixSharedWaves,1);
      // Separate MCP clients use an exact previously completed transition
      // while the producer's cursor is still live, across distinct waves.
      const producer=await request(clients[0],{op:"open"}),consumer=await request(clients[1],{op:"open"}),
        tokens=[6,3,2,1,4],route={op:"step",tokens,backend:"js",tileColumns:5,logits:"all",includeLogits:true},
        produced=await request(clients[0],{...route,context:producer.context}),
        beforeReplay=endpoint.describe(),
        replayed=await request(clients[1],{...route,context:consumer.context});
      assert.deepEqual(replayed.logits,produced.logits);
      assert.equal(replayed.metrics.transitionReuse.reusedTokens,tokens.length);
      assert.equal(replayed.metrics.dispatch.evaluatedRows,0);
      assert.equal(endpoint.describe().sourceReadBytes,beforeReplay.sourceReadBytes);
      assert.equal(endpoint.describe().transitionOnlyWaves,beforeReplay.transitionOnlyWaves+1);
      assert.equal(replayed.revision,1);
      // Generation also counts actual projected rows, not logical calls.
      const generation=await call(clients[1],"gs_language_generate",{promptTokens:tokens,
        backend:"js",tileColumns:5,maxNewTokens:1,stopTokens:[],reuseTransitions:true,reusePrefix:false});
      assert.deepEqual(generation.generatedTokens,[produced.nextToken]);
      assert.equal(generation.metrics.computedPrefillTokens,0);
      assert.equal(generation.metrics.logitRows,0);
      assert.equal(generation.metrics.transitionReuse.prefillTokens,tokens.length);
      await request(clients[0],{op:"release",context:producer.context});
      await request(clients[1],{op:"release",context:consumer.context});
    }finally{await Promise.allSettled(clients.map(c=>c.close()));await endpoint.close();}
    assert.equal(endpoint.connections(),0);assert.equal(endpoint.describe().closed,true);
    const standalone=new Client({name:"gs-model-stdio",version:"1"});
    try{
      await standalone.connect(new StdioClientTransport({command:process.execPath,args:[
        fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-gguf",path,
        "--resource-budget-bytes","65536","--max-wait-ms","0","--evolution-store",join(pdir,"research")]}));
      const args={promptTokens:[1,2],maxNewTokens:2,stopTokens:[],backend:"js",tileColumns:3},
        response=await standalone.callTool({name:"gs_language_generate",arguments:args});
      assert.notEqual(response.isError,true,JSON.stringify(response));
      assert.deepEqual(response.structuredContent.generatedTokens,model.generate(args.promptTokens,args).generatedTokens);
    }finally{await standalone.close();}
    // Fresh streaming contexts: the lookahead must work even when the
    // retention cache is zero and all ordinary requests are misses.
    const streamPool=createNativeResourcePool({maxBytes:65536}),stream=openNativeGGUFQwen4(path,{capacityBytes:0,resources:streamPool,executionKnowledge:false,coordination:false});
    try{
      const sync=stream.languageSession(),asyncSession=stream.languageSession(),opts={backend:"js",logits:"all",tileColumns:3};
      const baseline=sync.step(ids,opts),asyncResult=await asyncSession.stepAsync(ids,{...opts,prefetchBytes:16384});
      assert.deepEqual(asyncResult.data,baseline.data);assert.deepEqual(asyncResult.data,whole.data);
      assert.deepEqual(asyncSession.exportState(),sync.exportState());
      const pf=asyncResult.metrics.prefetch;
      assert.ok(pf.consumedReads>0);assert.equal(pf.completedBytes,pf.consumedBytes);assert.equal(pf.pendingDemandReads,0);
      assert.equal(asyncResult.metrics.placement.readBytes,baseline.metrics.placement.readBytes);
      assert.equal(stream.describe().cache.prefetch.stagedBytes,0);assert.equal(streamPool.stats().pinnedBytes,0);
      const disabled=await stream.languageSession().stepAsync(ids,{...opts,prefetchBytes:0});
      assert.deepEqual(disabled.data,baseline.data);assert.equal(disabled.metrics.prefetch.scheduledReads,0);
      const race=stream.languageSession(),work=race.stepAsync([1],opts),committed=race.step([2],opts);
      const checkpoint=race.exportState();
      await assert.rejects(work,/stale revision/);assert.deepEqual(race.exportState(),checkpoint);assert.equal(committed.length,1);
      assert.equal(stream.describe().cache.prefetch.stagedBytes,0);assert.equal(streamPool.stats().pinnedBytes,0);
      const genOptions={backend:"js",tileColumns:3,maxNewTokens:2,stopTokens:[]};
      const generated=stream.generate(ids,genOptions),asyncGenerated=await stream.generateAsync(ids,{...genOptions,prefetchBytes:16384});
      assert.deepEqual(asyncGenerated.generatedTokens,generated.generatedTokens);
      assert.equal(asyncGenerated.reason,generated.reason);assert.equal(asyncGenerated.metrics.prefetch.requests,2);
      assert.ok(asyncGenerated.metrics.prefetch.consumedReads>0);
      const deeper=await stream.languageSession().stepAsync(ids,{...opts,prefetchBytes:16384,prefetchDepth:2});
      assert.deepEqual(deeper.data,baseline.data);assert.equal(deeper.metrics.prefetch.peakLookahead,2);
      assert.equal(deeper.metrics.prefetch.discardedBytes,0);assert.equal(deeper.metrics.prefetch.stagedBytes,0);
      const pipeline={maxBytes:16384,maxDepth:2,maxRequests:64,maxThreads:1};
      for(let i=0;i<12;i++){
        const session=stream.languageSession(),learned=await session.stepAsync(ids,{...opts,pipeline});
        assert.deepEqual(learned.data,baseline.data);assert.deepEqual(session.exportState(),sync.exportState());
        assert.equal(learned.metrics.pipeline.configuration.threads,1);
      }
      assert.equal(stream.describe().pipelineFeedback.requests,12);
      assert.equal(stream.describe().pipelineFeedback.cases.length,1);
      const measured=await stream.generateAsync(ids,{...genOptions,pipeline});
      assert.deepEqual(measured.generatedTokens,generated.generatedTokens);
      assert.ok(measured.pipelineFeedback.requests>=14);
      const q=stream.languageSession(),failedBefore=stream.describe().pipelineFeedback.requests;
      await assert.rejects(q.stepAsync([V],{...opts,pipeline}),/token IDs/);
      assert.equal(stream.describe().pipelineFeedback.requests,failedBefore);assert.equal(q.describe().revision,0);
      assert.equal(streamPool.stats().pinnedBytes,0);
    }finally{await stream.close();}
    const savedFull=all.exportState();
    assert.throws(()=>all.step([4],{backend:"js",tileColumns:0}),/classifier input/);
    assert.deepEqual(all.exportState(),savedFull);
    writeFileSync(req,JSON.stringify({promptTokens:ids,maxNewTokens:1,backend:"js",stopTokens:[],tileColumns:3,resourceBudgetBytes:0}));
    const generated=JSON.parse(execFileSync(process.execPath,[cli,"native-gguf-generate",path,req],{encoding:"utf8"})),last=single.slice(-V);
    assert.deepEqual(generated.generatedTokens,[last.indexOf(Math.max(...last))]);
    writeFileSync(req,JSON.stringify({promptTokens:ids,maxNewTokens:1,backend:"js",stopTokens:[],tileColumns:3,capacityBytes:0,resourceBudgetBytes:65536,prefetchBytes:16384}));
    const asyncGenerated=JSON.parse(execFileSync(process.execPath,[cli,"native-gguf-generate",path,req],{encoding:"utf8"}));
    assert.deepEqual(asyncGenerated.generatedTokens,generated.generatedTokens);
    assert.ok(asyncGenerated.metrics.prefetch.consumedReads+(asyncGenerated.metrics.prefetch.deferredReads??0)>0);
    writeFileSync(req,JSON.stringify({steps:[ids],backend:"js",capacityBytes:0,resourceBudgetBytes:65536,prefetchBytes:16384}));
    const asyncPrefix=JSON.parse(execFileSync(process.execPath,[cli,"native-gguf-qwen4-prefix",path,req],{encoding:"utf8"}));
    assert.deepEqual(asyncPrefix.runs[0].data,[...r.data]);
    assert.ok(asyncPrefix.runs[0].metrics.prefetch.consumedReads+(asyncPrefix.runs[0].metrics.prefetch.deferredReads??0)>0);
    writeFileSync(req,JSON.stringify({steps:[ids],backend:"js",capacityBytes:0,resourceBudgetBytes:65536,pipeline:{maxBytes:16384,maxThreads:1}}));
    const learnedPrefix=JSON.parse(execFileSync(process.execPath,[cli,"native-gguf-qwen4-prefix",path,req],{encoding:"utf8"}));
    assert.deepEqual(learnedPrefix.runs[0].data,[...r.data]);
    assert.equal(learnedPrefix.runs[0].metrics.pipeline.phase,"warmup");
  }finally{model.close();}
  const bad=tensors.map(t=>t.name==="blk.1.ffn_gate_inp.weight"?{...t,data:f32Buffer(Array(h*E).fill(Infinity))}:t);
  writeFileSync(path,fixture(meta,bad));
  const broken=openNativeGGUFQwen4(path);
  try{
    const session=broken.recurrentPrefixSession(),before=session.exportState();
    assert.throws(()=>session.step([1],{backend:"js"}),/nonfinite|invalid/);
    assert.deepEqual(session.exportState(),before);
    const independent=[broken.languageSession(),broken.languageSession()],snapshots=independent.map(s=>s.exportState());
    assert.throws(()=>broken.stepBatch(independent.map(s=>({session:s,tokens:[1]})),{backend:"js"}),/nonfinite|invalid/);
    assert.deepEqual(independent.map(s=>s.exportState()),snapshots);
    broken.clear();await assert.rejects(session.stepAsync([1],{backend:"js"}),/nonfinite|invalid/);
    assert.deepEqual(session.exportState(),before);assert.equal(broken.describe().cache.prefetch.stagedBytes,0);
  }finally{broken.close();}
});

test("asynchronous GGUF reads preserve exact file identity and defer descriptor close",async t=>{
  const path=join(dir(t),"async.gguf"),raw=f32Buffer(Array.from({length:16},(_,i)=>i-.5));
  writeFileSync(path,fixture({"general.architecture":[8,"test"]},[{name:"w",shape:[4,4],type:0,data:raw}]));
  const source=openNativeGGUF(path);
  try{
    const pending=source.matrixAsync("w",{columns:[1,2]}),reference=source.matrix("w",{columns:[1,2]}),w=await pending;
    assert.equal(w.identity,reference.identity);assert.deepEqual(exportNativeTensorWeights(w),exportNativeTensorWeights(reference));
    assert.equal(source.ioMetrics().asyncReadBytes,32);assert.equal(source.ioMetrics().ownershipCopyBytes,0);
    const late=source.matrixAsync("w"),closing=source.close();
    await assert.rejects(late,/closed/);await closing;
    assert.throws(()=>source.matrix("w"),/closed/);
  }finally{await source.close();}
});
test("bounded read-ahead consumes private handles once and releases unused or failed reads",async t=>{
  const path=join(dir(t),"prefetch.gguf"),raw=f32Buffer(Array.from({length:16},(_,i)=>i-.5));
  writeFileSync(path,fixture({"general.architecture":[8,"test"]},
    ["a","b","c"].map(name=>({name,shape:[4,4],type:0,data:raw}))));
  const source=openNativeGGUF(path),pool=createNativeResourcePool({maxBytes:128}),cache=createNativeGGUFMatrixCache(source,{capacityBytes:0,resources:pool,prefetchWork:createNativeWorkCoordinator(undefined,false)});
  try{
    const p=cache.prefetch(["a","b","a"],{maxBytes:64});
    assert.equal(p.requestedBytes,64);assert.equal(p.requestedReads,1);assert.equal(pool.stats().pinnedBytes,64);
    await p.wait();
    const before=source.ioMetrics().readBytes,w=cache.get("a");
    assert.equal(source.ioMetrics().readBytes,before);assert.deepEqual([...readNativeTensorGGMLColumn(w,0)],[-.5,.5,1.5,2.5]);
    await p.close();assert.equal(pool.stats().pinnedBytes,0);assert.equal(cache.describe().prefetch.consumedBytes,64);
    const first=cache.prefetch(["b"],{maxBytes:128});
    const blocked=cache.prefetch(["c"],{maxBytes:128,maxRequests:1});
    assert.equal(blocked.requestedReads,0);await blocked.close();
    const second=cache.prefetch(["c"],{maxBytes:128,maxRequests:2});
    assert.equal(pool.stats().pinnedBytes,128);
    pool.setBudget(32);
    const third=cache.prefetch(["a"],{maxBytes:128});assert.equal(third.requestedBytes,0);
    await Promise.all([first.wait(),second.wait(),third.wait()]);
    await Promise.all([first.close(),second.close(),third.close()]);assert.equal(pool.stats().pinnedBytes,0);
    assert.equal(cache.describe().prefetch.discardedBytes,128);assert.equal(cache.describe().prefetch.peakStagedBytes,128);
    pool.setBudget(128);
    const corrupt=cache.prefetch(["a"],{maxBytes:128});
    const stat=statSync(path);utimesSync(path,stat.atime,new Date(stat.mtimeMs+2000));
    await assert.rejects(corrupt.wait(),/model file changed/);await corrupt.close();
    assert.equal(cache.describe().prefetch.stagedBytes,0);assert.equal(pool.stats().pinnedBytes,0);
    assert.equal(cache.describe().prefetch.failedReads,1);
  }finally{await source.close();}
});

test("source close waits for abandoned prefetch payloads and releases shared pins",async t=>{
  const path=join(dir(t),"closing.gguf"),raw=f32Buffer(Array.from({length:16},(_,i)=>i));
  writeFileSync(path,fixture({"general.architecture":[8,"test"]},[{name:"a",shape:[4,4],type:0,data:raw}]));
  const source=openNativeGGUF(path),pool=createNativeResourcePool({maxBytes:128}),cache=createNativeGGUFMatrixCache(source,{capacityBytes:0,resources:pool,prefetchWork:createNativeWorkCoordinator(undefined,false)});
  const batch=cache.prefetch(["a"],{maxBytes:64});
  assert.equal(pool.stats().pinnedBytes,64);
  const cacheClosing=cache.close(),sourceClosing=source.close();
  await Promise.all([cacheClosing,sourceClosing]);
  await assert.rejects(batch.wait(),/closed/);
  assert.equal(pool.stats().pinnedBytes,0);assert.equal(pool.stats().estimatedBytes,0);
  assert.equal(cache.describe().prefetch.stagedBytes,0);
});
