// Unified model inspection: one semantic identity per existing GS compiler.
// This is a projection of the actual parser/compiled model, not a second
// implementation of any GS grammar.
import {lexNative} from "./native-lexer.mjs";
import {isDeepStrictEqual} from "node:util";
import {parseNativeStateSource,parseNativeRelationsSource,parseNativePhysicalSource,createNativeModelExpressionAnalysis} from "./native-language.mjs";
import {compileNativeState,nativeStateSourceCompilationStats} from "./native-state.mjs";
import {compileNativeApplicationModel,nativeApplicationSourceCompilationStats} from "./native-projection.mjs";
import {compileNativeRelations} from "./native-relations.mjs";
import {compileNativePhysical} from "./native-physical.mjs";
import {compileNativeTensor,createNativeTensorSourceAnalysis} from "./native-tensor.mjs";
import {hashObject} from "./snapshot.mjs";
import {createNativeModelSourceTrace} from "./native-model-source-trace.mjs";

export function nativeModelSourceKind(source){
  return modelKindFromToken(lexNative(source)[0]?.s);
}
function modelKindFromToken(first){
  if(first==="state")return "state";
  if(["relation","derive","group","join","assert","reference","action"].includes(first))return "relations";
  if(["cell","arena","local","physical"].includes(first))return "physical";
  if(["input","let","output"].includes(first))return "tensor";
  return undefined;
}
// A document retains exactly one admitted model inspection. Its tensor
// frontend reuses unchanged computations; the other families share
// the ordinary typed expression parser's incremental receipts.
const modelSourceAnalyses=new WeakMap();
export function createNativeModelSourceAnalysis(){
  const state={generation:undefined,tensor:undefined,expressions:undefined,inspections:0,exactReuses:0,modelReuses:0,modelCompilations:0};
  const analysis=Object.freeze({
    inspect:source=>inspectNativeModelSource(source,{analysis}),
    stats:()=>({inspections:state.inspections,exactReuses:state.exactReuses,
      modelReuses:state.modelReuses,modelCompilations:state.modelCompilations,
      ...(state.generation?{modelKind:state.generation.result.modelKind}:{}),
      ...(state.tensor?{tensor:state.tensor.stats()}:{}),
      ...(state.expressions?{expressions:state.expressions.stats()}:{}),
      ...(state.generation?.stateCompilation?{stateCompilation:{...state.generation.stateCompilation}}:{}),
      ...(state.generation?.applicationCompilation?{applicationCompilation:{...state.generation.applicationCompilation}}:{})})
  });
  modelSourceAnalyses.set(analysis,state);return analysis;
}
export function inspectNativeModelSource(source,{analysis}={}){
  const state=modelSourceAnalyses.get(analysis);
  if(state?.generation&&state.generation.source===source){
    state.exactReuses++;return structuredClone(state.generation.result);
  }
  // Classification is not validation: the chosen ordinary compiler
  // checks the complete lexical tape. Avoid a second full scan here.
  const kind=state?(modelKindFromToken(lexNative(source,{firstTokenOnly:true})[0]?.s)??nativeModelSourceKind(source)):
    nativeModelSourceKind(source);
  if(!kind)return undefined;
  const trace=createNativeModelSourceTrace(kind);
  let tensor,expressions,parsedModel,compiledModel,stateCompilation,applicationCompilation,reusedModel=false;
  function finish(parsed){
  parsedModel=parsed;
  let model,modelKind=kind,semanticHash,components;
  const prior=state?.generation,priorCompiled=prior?.kind===kind?prior.compiled:undefined;
  // The complete typed model is the receipt. No hash-only equality or
  // per-family guess about which changes affect global compilation.
  if(parsed&&prior?.kind===kind&&isDeepStrictEqual(prior.parsed,parsed)){
    ({modelKind,semanticHash,components}=prior.result);model=priorCompiled;reusedModel=true;
  }else if(kind==="state"){
    if(parsed.views.length||parsed.presentation){
      modelKind="application";
      model=compileNativeApplicationModel(parsed,{prior:priorCompiled,retainSource:!!state});
      components={state:model.state.modelHash,projection:hashObject(model.graph),presentation:model.presentation.presentationHash};
      semanticHash=hashObject(["gs-code/application-source-identity-v1",components]);
    }else{
      const {views,...stateInput}=parsed;
      model=compileNativeState(state?Object.freeze(stateInput):stateInput,
        {prior:priorCompiled?.state??priorCompiled,retainSource:!!state});semanticHash=model.modelHash;
    }
  }else if(kind==="relations"){
    model=compileNativeRelations(parsed);semanticHash=model.modelHash;
  }else if(kind==="physical"){
    model=compileNativePhysical(parsed);semanticHash=model.semanticHash;
  }else{
    if(state)tensor=state.tensor??createNativeTensorSourceAnalysis();
    model=compileNativeTensor(source,{modelTrace:trace,analysis:tensor});semanticHash=model.semanticHash;
  }
  if(state&&kind==="state"){
    compiledModel=model;
    const current=modelKind==="application"?model.state:model,
      previous=priorCompiled?.state??priorCompiled;
    stateCompilation=current===previous?
      {operationsCompiled:0,operationsReused:current.operations.length,runtimeReused:current.operations.length}:
      nativeStateSourceCompilationStats(current);
    if(modelKind==="application")applicationCompilation=reusedModel?
      {stateReused:true,graphReused:true,presentationReused:true}:nativeApplicationSourceCompilationStats(model);
  }
  if(typeof semanticHash!=="string")throw Error("GS source model missing canonical identity "+kind);
  const bindings=trace.records(source),positions=new Map();
  for(const binding of bindings)for(const span of [...(binding.start===undefined?[]:[binding]),...binding.references]){
    const previous=positions.get(span.start);
    if(previous&&previous.id!==binding.id)throw Error("GS source model ambiguous observed identity at "+span.start+": "+previous.id+" / "+binding.id);
    positions.set(span.start,binding);
  }
  return {modelKind,semanticHash,components,bindings};
  }
  let result;
  if(kind==="tensor")result=finish();
  else if(state){
    expressions=state.expressions??createNativeModelExpressionAnalysis();
    result=expressions.analyze(source,kind,trace,finish);
  }else result=finish(kind==="state"?parseNativeStateSource(source,{withViews:true,modelTrace:trace}):
    kind==="relations"?parseNativeRelationsSource(source,{modelTrace:trace}):parseNativePhysicalSource(source,{modelTrace:trace}));
  if(state){
    state.generation={source,kind,result,parsed:parsedModel,compiled:compiledModel,stateCompilation,applicationCompilation};
    state.tensor=tensor;state.expressions=expressions;state.inspections++;
    if(reusedModel||tensor?.stats().graphReused)state.modelReuses++;else state.modelCompilations++;
    return structuredClone(result);
  }
  return result;
}
