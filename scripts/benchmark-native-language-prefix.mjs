// Real trained-model prefix-cache A/B: original immutable GGUF weights,
// same ordered FP32 kernels, all output words compared at every position.
import {createHash} from "node:crypto";
import {importNativeGGUFLanguageModel} from "../src/native-tensor-llm.mjs";
import {createNativeLanguageModelSession,createNativeLanguagePrefixCache,greedyNativeLanguageToken} from "../src/native-language-model.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const path=process.argv[2],rounds=Number(process.argv[3]??3);
if(!path||!Number.isSafeInteger(rounds)||rounds<1)throw Error("Usage: checkpoint.gguf [rounds] [backend]");
const caps=tensorBackendCapabilities(),backend=process.argv[4]??(caps.supported.includes("cpu-avx2")?"cpu-avx2":"js");
const {model,source}=importNativeGGUFLanguageModel(path,{pageTokens:8}),options={backend};
const prompt=[785,6722,315,9625,374,12095,13,576,6722,315,9625,374],
  branch=[...prompt.slice(0,10),12095,13],short=prompt.slice(0,7);
const words=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength);
let compared=0,generated=0;
function equal(a,b){if(!words(a).equals(words(b)))throw Error("Logit bit mismatch");compared+=a.length;}
const median=x=>x.slice().sort((a,b)=>a-b)[Math.floor(x.length/2)];
const cases=[{label:"exact",tokens:prompt},{label:"divergent",tokens:branch},{label:"shorter",tokens:short}];
const reports=Object.fromEntries(cases.map(x=>[x.label,{cold:[],warm:[]}]));
for(let round=0;round<rounds;round++){
  for(const {label,tokens} of cases){
    const cache=createNativeLanguagePrefixCache(model,{capacityBytes:128*1024*1024});
    cache.prefill(prompt,options);
    let cold,warm,coldSession;
    for(const mode of round%2?["warm","cold"]:["cold","warm"]){
      const start=performance.now();
      if(mode==="cold"){
        coldSession=createNativeLanguageModelSession(model);cold=coldSession.step(tokens,options);
      }else warm=cache.prefill(tokens,options);
      reports[label][mode].push(performance.now()-start);
    }
    equal(cold.data,warm.result.data);
    const r=reports[label];
    r.reusedTokens=warm.cache.reusedTokens;r.computedTokens=warm.cache.computedTokens;r.promptTokens=tokens.length;
    r.eliminatedLayerRows=warm.cache.eliminatedLayerRows;r.retainedBytes=warm.cache.retained.payloadBytes;
    r.outputHash=createHash("sha256").update(words(cold.data)).digest("hex");
    // Check the continuation logits, not only the cached endpoint.
    let a=cold.data,b=warm.result.data;const ids=[];
    for(let i=0;i<2;i++){
      const t=greedyNativeLanguageToken(a),other=greedyNativeLanguageToken(b);
      if(t!==other)throw Error("Generated token mismatch");ids.push(t);generated++;
      a=coldSession.step([t],options).data;b=warm.session.step([t],options).data;equal(a,b);
    }
    r.generatedTokens=ids;
  }
}
console.log(JSON.stringify({backend,rounds,modelIdentity:model.identity,layerCount:model.layerCount,source,
  comparedLogits:compared,generatedTokenComparisons:generated,mismatches:0,
  cases:Object.entries(reports).map(([label,r])=>({label,...r,coldMedianMs:median(r.cold),warmMedianMs:median(r.warm)}))},null,2));
