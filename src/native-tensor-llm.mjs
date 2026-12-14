// Architecture adapter for the read-only GGUF index and the shared
// token-level language model runtime. All parameters keep their native
// source block layout; no second decoder or model execution path.
import {openNativeGGUF} from "./native-tensor-gguf.mjs";
import {nativeTensorDecoderParameterShapes} from "./native-tensor-decoder.mjs";
import {compileNativeLanguageModel} from "./native-language-model.mjs";
const fail=m=>{throw new Error("GS GGUF model: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const suffixes=Object.freeze({attentionNorm:"attn_norm",qNorm:"attn_q_norm",kNorm:"attn_k_norm",wq:"attn_q",wk:"attn_k",wv:"attn_v",wo:"attn_output",ffnNorm:"ffn_norm",gate:"ffn_gate",up:"ffn_up",down:"ffn_down"});
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export function importNativeGGUFLanguageModel(path,{pageTokens=64,executionKnowledge=true,evolutionStore}={}){
  const source=openNativeGGUF(path);
  try{
    const meta=source.metadata,get=k=>meta["qwen3."+k],descriptors=new Map(source.tensors.map(t=>[t.name,t]));
    if(meta["general.architecture"]!=="qwen3")fail("unsupported language architecture "+meta["general.architecture"]+"; inspect GGUF separately");
    const h=get("embedding_length"),d=get("attention.key_length"),v=get("attention.value_length"),L=get("block_count"),
      maxSequenceLength=get("context_length"),heads=get("attention.head_count"),kvHeads=get("attention.head_count_kv");
    if(![h,d,L,maxSequenceLength,heads,kvHeads].every(positive)||v!==d||get("rope.dimension_count")!==undefined&&get("rope.dimension_count")!==d||
      get("attention.sliding_window")||get("rope.scaling.type")&&get("rope.scaling.type")!=="none")fail("unsupported Qwen3 attention or rotary configuration");
    const vocabSize=descriptors.get("token_embd.weight")?.dimensions[1],
      eosToken=meta["tokenizer.ggml.eos_token_id"],bosToken=meta["tokenizer.ggml.bos_token_id"]??eosToken;
    if(!positive(vocabSize)||!Number.isSafeInteger(h*vocabSize*4)||
      ![bosToken,eosToken].every(t=>Number.isSafeInteger(t)&&t>=0&&t<vocabSize))fail("invalid vocabulary or special tokens");
    const config={hiddenSize:h,headWidth:d,queryHeads:heads,kvHeads,intermediateSize:get("feed_forward_length"),
      epsilon:get("attention.layer_norm_rms_epsilon"),ropeTheta:get("rope.freq_base"),pageTokens,qkNorm:true,vocabSize,maxSequenceLength,bosToken,eosToken};
    const shapes=nativeTensorDecoderParameterShapes(config),used=new Set();
    function parameter(name,shape){
      const t=descriptors.get(name);
      if(!t||!same(t.dimensions,shape))fail("missing or incompatible parameter "+name);
      used.add(name);
      return shape.length===1?source.row(name,0):source.matrix(name);
    }
    const expected=new Set(["token_embd.weight","output_norm.weight",...(descriptors.has("output.weight")?["output.weight"]:[])]);
    for(let l=0;l<L;l++)for(const name of Object.keys(shapes))expected.add("blk."+l+"."+suffixes[name]+".weight");
    // Check all architecture bindings before allocating weight data.
    for(const name of descriptors.keys())if(!expected.has(name))fail("unsupported model tensor "+name);
    for(const name of expected)if(!descriptors.has(name))fail("missing model tensor "+name);
    const embedding=parameter("token_embd.weight",[h,vocabSize]),
      classifier=descriptors.has("output.weight")?parameter("output.weight",[h,vocabSize]):undefined,
      finalNorm=parameter("output_norm.weight",[h]);
    const layers=Array.from({length:L},(_,l)=>Object.fromEntries(Object.entries(shapes).map(([name,shape])=>[name,parameter("blk."+l+"."+suffixes[name]+".weight",shape)])));
    const model=compileNativeLanguageModel({config,layers,embedding,finalNorm,classifier,executionKnowledge,evolutionStore});
    return {model,source:{format:"gguf",architecture:"qwen3",name:meta["general.name"]??"Qwen3",bytes:source.describe().fileBytes,
      tensorCount:used.size,formats:source.describe().formats,tiedEmbeddings:model.tiedEmbeddings,
      declaredBosToken:meta["tokenizer.ggml.bos_token_id"]??null,tokenizerModel:meta["tokenizer.ggml.model"]??null}};
  }finally{source.close();}
}
