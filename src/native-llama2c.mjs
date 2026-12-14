// Import the published llama2.c legacy v0 binary checkpoint and tokenizer.
// The checkpoint is raw little-endian data, never a pickle or executable.
// All architecture/shape validation occurs before tensor allocation.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {compileNativeLanguageModel,generateNativeLanguageTokens} from "./native-language-model.mjs";
import {createNativeTensorParameter} from "./native-tensor.mjs";
import {packNativeTensorWeights,packedTensorFormats} from "./native-tensor-packed.mjs";
const fail=m=>{throw Error("GS llama2.c: "+m);},positive=x=>Number.isSafeInteger(x)&&x>0;
function sourceBuffer(source){return typeof source==="string"||source instanceof URL?readFileSync(source):Buffer.isBuffer(source)?source:fail("expected local binary path or Buffer");}
const digest=b=>createHash("sha256").update(b).digest("hex");
export function importLlama2cCheckpoint(source,{pageTokens=64,weightFormat="fp32",groupSize}={}){
  const bytes=sourceBuffer(source);
  if(bytes.length<28)fail("truncated legacy header");
  const [h,i,L,Q,K,signedV,T]=Array.from({length:7},(_,j)=>bytes.readInt32LE(j*4)),V=Math.abs(signedV),d=h/Q,kv=K*d,tied=signedV>0;
  if(![h,i,L,Q,K,V,T,d,kv,pageTokens].every(positive)||Q%K||d%2||V>2**24)fail("invalid legacy v0 dimensions");
  if(!["fp32",...packedTensorFormats].includes(weightFormat))fail("unsupported weight conversion");
  if(groupSize!==undefined&&(!["int8","int4"].includes(weightFormat)||!positive(groupSize)))fail("group size requires integer conversion");
  const B=BigInt,H=B(h),I=B(i),N=B(L),F=B(kv),W=B(V),context=B(T),head=B(d);
  const count=W*H+N*(2n*H+2n*H*H+2n*H*F+3n*H*I)+H+context*head+(tied?0n:W*H);
  if(28n+4n*count!==B(bytes.length))fail("checkpoint byte length does not match header");
  let pos=28;
  function read(n){
    const data=new Float32Array(n);
    for(let j=0;j<n;j++,pos+=4){const x=bytes.readFloatLE(pos);if(!Number.isFinite(x))fail("non-finite checkpoint parameter");data[j]=x;}
    return data;
  }
  function matrix(rows,cols,name){
    // Source linear layer is [out,in]; canonical GS matmul takes [in,out].
    const data=new Float32Array(rows*cols);
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++,pos+=4){
      const x=bytes.readFloatLE(pos);if(!Number.isFinite(x))fail("non-finite checkpoint parameter "+name);data[c*rows+r]=x;
    }
    return weightFormat==="fp32"?createNativeTensorParameter([cols,rows],data):packNativeTensorWeights(data,{shape:[cols,rows],format:weightFormat,...(groupSize===undefined?{}:{groupSize})});
  }
  const embedding=createNativeTensorParameter([V,h],read(V*h)),layers=Array.from({length:L},()=>({}));
  for(const p of layers)p.attentionNorm=read(h);
  for(const p of layers)p.wq=matrix(h,h,"wq");
  for(const p of layers)p.wk=matrix(kv,h,"wk");
  for(const p of layers)p.wv=matrix(kv,h,"wv");
  for(const p of layers)p.wo=matrix(h,h,"wo");
  for(const p of layers)p.ffnNorm=read(h);
  for(const p of layers)p.gate=matrix(i,h,"gate");
  for(const p of layers)p.down=matrix(h,i,"down");
  for(const p of layers)p.up=matrix(i,h,"up");
  const finalNorm=read(h);
  // Legacy exporters include two unused RoPE lookup tables. The shared
  // decoder computes rotary tables from the architecture's base at runtime.
  pos+=4*T*d;
  const classifier=tied?undefined:createNativeTensorParameter([V,h],read(V*h));
  if(pos!==bytes.length)fail("unexpected checkpoint trailing data");
  const config={hiddenSize:h,intermediateSize:i,queryHeads:Q,kvHeads:K,headWidth:d,
    vocabSize:V,maxSequenceLength:T,epsilon:1e-5,ropeTheta:10000,ropeLayout:"interleaved",pageTokens,bosToken:1,eosToken:2};
  const model=compileNativeLanguageModel({config,layers,embedding,finalNorm,classifier});
  return {model,source:{format:"llama2.c-v0-f32-le",sha256:digest(bytes),bytes:bytes.length,weightFormat,sourceTiedEmbeddings:tied},
    calibration:weightFormat==="fp32"?undefined:layers.map(p=>Object.fromEntries(Object.entries(p).filter(([,w])=>w.calibration).map(([name,w])=>[name,w.calibration])))};
}
export function loadLlama2cTokenizer(source,vocabSize){
  const bytes=sourceBuffer(source);
  if(!positive(vocabSize)||vocabSize<259||vocabSize>2**24||bytes.length<4+8*vocabSize)fail("invalid tokenizer dimensions");
  const max=bytes.readUInt32LE(0),pieces=[],scores=[],index=new Map();let pos=4;
  if(!positive(max)||max>bytes.length)fail("invalid tokenizer maximum piece size");
  for(let id=0;id<vocabSize;id++){
    if(pos+8>bytes.length)fail("truncated tokenizer entry");
    const score=bytes.readFloatLE(pos),length=bytes.readUInt32LE(pos+4);pos+=8;
    if(!Number.isFinite(score)||length>max||pos+length>bytes.length)fail("invalid tokenizer entry");
    const piece=Buffer.from(bytes.subarray(pos,pos+length));pos+=length;
    if(!piece.length||piece.includes(0))fail("invalid tokenizer piece");
    const key=piece.toString("latin1");
    if(index.has(key))fail("duplicate tokenizer piece");
    pieces.push(piece);scores.push(score);index.set(key,id);
  }
  if(pos!==bytes.length||!index.has(" "))fail("unexpected tokenizer bytes or missing dummy prefix");
  for(let b=0;b<256;b++){
    const hex=b.toString(16).toUpperCase().padStart(2,"0");
    if(pieces[b+3].toString()!=="<0x"+hex+">")fail("unsupported byte fallback vocabulary");
  }
  const ids=tokens=>{
    if(!Array.isArray(tokens)&&!(tokens instanceof Uint32Array)&&!(tokens instanceof Int32Array))fail("expected token IDs");
    for(const id of tokens)if(!Number.isSafeInteger(id)||id<0||id>=vocabSize)fail("token ID out of range");
    return tokens;
  };
  function encode(text,{bos=true,eos=false}={}){
    if(typeof text!=="string"||text.includes("\0")||typeof bos!=="boolean"||typeof eos!=="boolean")fail("invalid tokenizer input");
    const tokens=bos?[1]:[];
    if(text.length)tokens.push(index.get(" "));
    for(const char of text){
      const raw=Buffer.from(char,"utf8"),id=index.get(raw.toString("latin1"));
      if(id!==undefined)tokens.push(id);else for(const b of raw)tokens.push(b+3);
    }
    // A global score-ranked pair merge with deterministic leftmost ties,
    // matching the published tokenizer binary's BPE contract.
    for(;;){
      let best=-1,at=-1,score=-1e10;
      for(let i=0;i<tokens.length-1;i++){
        const key=pieces[tokens[i]].toString("latin1")+pieces[tokens[i+1]].toString("latin1"),candidate=index.get(key);
        if(candidate!==undefined&&scores[candidate]>score){best=candidate;at=i;score=scores[candidate];}
      }
      if(at<0)break;
      tokens.splice(at,2,best);
    }
    if(eos)tokens.push(2);return tokens;
  }
  function decode(tokens,{previousToken,skipSpecial=true}={}){
    const parts=[];let previous=previousToken;
    for(const id of ids(tokens)){
      if(skipSpecial&&(id===1||id===2)){previous=id;continue;}
      let piece=pieces[id];
      if(previous===1&&piece[0]===32)piece=piece.subarray(1);
      if(id>=3&&id<259)piece=Buffer.from([id-3]);
      parts.push(piece);previous=id;
    }
    // Join bytes before UTF-8 decoding; multi-byte characters can span tokens.
    return Buffer.concat(parts).toString("utf8");
  }
  return Object.freeze({schema:"gs-code/llama2c-tokenizer-v1",identity:digest(bytes),vocabSize,maxTokenBytes:max,bosToken:1,eosToken:2,encode,decode});
}
export function generateLlama2cText(model,tokenizer,prompt,options={}){
  if(tokenizer.vocabSize!==model.config.vocabSize)fail("tokenizer/model vocabulary mismatch");
  const result=generateNativeLanguageTokens(model,tokenizer.encode(prompt),options);
  return {...result,tokenizerIdentity:tokenizer.identity,prompt,
    text:tokenizer.decode([...result.promptTokens,...result.generatedTokens]),completion:tokenizer.decode(result.generatedTokens,{previousToken:result.promptTokens.at(-1)})};
}
