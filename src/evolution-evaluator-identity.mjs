// Scoped invalidation of the exact executable evidence evaluator.
// Provenance-only computed resource reads in the proof cache and arithmetic
// timing code do not run with the evaluator's native/no-disk/no-feedback
// configuration. Other opaque resource loads conservatively include the
// tree until their input dependencies are established.
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
import {nativeModuleClosure} from "./native-module-identity.mjs";
import {hashObject} from "./snapshot.mjs";
let scope;
export const evaluatorIndexPath=new URL("./generated/evolution-evaluator-index.json",import.meta.url);
export function buildEvaluatorScope({previous}={}){
  const root=fileURLToPath(new URL("./",import.meta.url)),lock=fileURLToPath(new URL("../package-lock.json",import.meta.url));
  const graph=nativeModuleClosure({root,entries:["evolution-evaluator.mjs"],lock,previous,derivedIndexes:["generated/evolution-evaluator-index.json"],
    provenanceReaders:[
      {module:"native-proof-cache.mjs",function:"fingerprint"},
      {module:"native-arithmetic-feedback.mjs",function:"localEnvironment"}
    ]});
  return {...graph,identity:hashObject(["gs-code/evolution-evaluator-v2",graph.identity])};
}
export function evaluatorScope(){
  if(scope)return scope;
  let previous;
  try{previous=JSON.parse(readFileSync(evaluatorIndexPath,"utf8"));}
  catch(error){if(error.code!=="ENOENT"&&!(error instanceof SyntaxError))throw error;}
  const {index,...graph}=buildEvaluatorScope({previous});
  scope=Object.freeze(Object.fromEntries(Object.entries(graph).map(([key,value])=>[key,Array.isArray(value)?Object.freeze(value):value])));
  return scope;
}
export const evaluatorIdentity=()=>evaluatorScope().identity;
