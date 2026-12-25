// Model resource planning experiment using the same pretrained checkpoint
// for full prefill and budget-selected chunked prefill.
import assert from "node:assert/strict";
import {importLlama2cCheckpoint} from "../src/native-llama2c.mjs";
import {generateNativeLanguageTokens,planNativeLanguageModelStep} from "../src/native-language-model.mjs";
const [checkpoint,tokensArg="128",budgetArg="1600000",newArg="8",backend="auto"]=process.argv.slice(2);
const tokens=Number(tokensArg),memoryBudgetBytes=Number(budgetArg),maxNewTokens=Number(newArg);
if(!checkpoint||![tokens,memoryBudgetBytes,maxNewTokens].every(n=>Number.isSafeInteger(n)&&n>0))throw Error("Usage: checkpoint [prompt tokens] [budget bytes] [new tokens] [backend]");
const {model,source}=importLlama2cCheckpoint(checkpoint);
const prompt=Array.from({length:tokens},(_,i)=>1+(i*17)%(model.config.vocabSize-2));
const plan=planNativeLanguageModelStep(model,{tokens,backend,memoryBudgetBytes});
const reference=generateNativeLanguageTokens(model,prompt,{maxNewTokens,stopTokens:[],backend:"js"});
const bounded=generateNativeLanguageTokens(model,prompt,{maxNewTokens,stopTokens:[],backend,memoryBudgetBytes});
assert.deepEqual(bounded.generatedTokens,reference.generatedTokens.slice(0,bounded.generatedTokens.length));
assert.ok(bounded.metrics.maxPlannedBytes<=memoryBudgetBytes);
console.log(JSON.stringify({schema:"gs-code/native-language-budget-benchmark-v1",source,modelIdentity:model.identity,
  tokens,memoryBudgetBytes,fullPrefill:plan.candidates.map(c=>({backend:c.backend,execution:c.execution,peakBytes:c.peakBytes,fits:c.fits})),
  reference:{tokens:reference.generatedTokens,metrics:reference.metrics},
  bounded:{tokens:bounded.generatedTokens,reason:bounded.reason,metrics:bounded.metrics},
  scope:plan.scope},null,2));
