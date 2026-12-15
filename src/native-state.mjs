import {isNativeType,encodeNativeValue,nativeEqual,nativeRecordType,nativeValueType} from "./native-values.mjs";
import {persistentNativeSequence,isNativePersistentSequence} from "./native-persistent-sequence.mjs";
// Native state is a deterministic transition relation over typed values.
// One canonical relation supplies both the mathematical proof and the runtime.
import {parseNativeStateSource,validateNativeProgram,validateNativeExpression,nativeIntegerResultBound,nativeArguments,evaluateNative} from "./native-language.mjs";
import {nativeConstructiveResults} from "./native-constructive.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {createNativeVerifier} from "./native-proof.mjs";
import {hashObject} from "./snapshot.mjs";
import {planEffectWaves} from "./native-effect-schedule.mjs";

const schema="gs-code/native-state-v1";
const irSchema="gs-code/native-v0";
const own=(x,k)=>Object.hasOwn(x,k);
const fail=message=>{throw new Error("GS state "+message);};
const isName=x=>typeof x==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(x);
const types=Object.freeze({has:isNativeType});
const truth={op:"literal",value:true};
const variable=name=>({op:"var",name});
const equal=(a,b)=>({op:"eq",args:[a,b]});
const plans=new WeakMap(),verifiedPlans=new WeakMap(),admissibleStates=new WeakMap();
const freeze=x=>{
  if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}
  return x;
};
function shape(x,required,optional=[]){
  if(!x||typeof x!=="object"||Array.isArray(x)||required.some(k=>!own(x,k))||
    Object.keys(x).some(k=>!required.includes(k)&&!optional.includes(k)))fail("invalid object");
}
function list(x,label){if(!Array.isArray(x))fail("expected "+label+" array");return x;}
function declarations(input,label){
  const seen=new Set();
  return list(input,label).map(d=>{
    shape(d,["name","type"]);
    if(!isName(d.name)||!types.has(d.type)||seen.has(d.name))fail("invalid or duplicate "+label+" "+d.name);
    seen.add(d.name);return {name:d.name,type:d.type};
  });
}
function translate(e,bindings,depth=0){
  if(depth>128)fail("expression nesting exceeds 128");
  if(e?.op==="var"){
    shape(e,["op","name"],["type"]);
    if(!bindings.has(e.name))fail("unavailable binding "+e.name);
    return {...e,name:bindings.get(e.name)};
  }
  if(e?.op==="literal"){shape(e,["op","value"],["type"]);return {...e};}
  shape(e,["op","args"],["type"]);
  if(e.op==="call")fail("state expressions use total native operators; calls are not implemented in this fragment");
  return {...e,args:list(e.args,"expression arguments").map(a=>translate(a,bindings,depth+1))};
}
const encoded=values=>Object.fromEntries([...values].map(([k,v])=>[k,freeze(encodeNativeValue(v))]));
const collect=(e,out)=>{
  if(e.op==="var")out.add(e.name);
  for(const a of e.args??[])collect(a,out);
};
const params=(items,prefix)=>items.map((d,i)=>({name:prefix+i,type:d.type}));
const bindings=(items,prefix,scope)=>items.map((d,i)=>[scope+"."+d.name,prefix+i]);
function functionIR(name,parameters,requires,ensures){
  return {name,parameters,resultType:"bool",requires,ensures,body:truth};
}
// State authoring shares the function-result constructor. Declared write
// fields form the product of unknowns; explicit assignments and untouched
// fields are known expressions in the old-state environment. The result is
// ordinary simultaneous RHS expressions, not a second execution model.
function constructStateUpdates(fields,before,argParams,after,updates,unknowns,ensures,post){
  const inputTypes=new Map([...before,...argParams].map(p=>[p.name,p.type])),
    outputTypes=new Map([...inputTypes,...after.map(p=>[p.name,p.type])]),
    position=new Map(fields.map((f,i)=>[f.name,i])),unknownNames=new Set(unknowns.map(f=>f.name));
  const label=value=>({op:"literal",type:"text",value}),
    typedVar=(name,type)=>({op:"var",name,type}),
    productType=nativeRecordType(unknowns),
    result=typedVar("$transition",productType),
    field=(record,name,type)=>({op:"field",type,args:[record,label(name)]}),
    baseline={op:"record",type:productType,args:unknowns.flatMap(f=>
      [label(f.name),typedVar(before[position.get(f.name)].name,f.type)])};
  const next=new Map(fields.map((f,i)=>[after[i].name,
    unknownNames.has(f.name)?field(result,f.name,f.type):
      validateNativeExpression(updates.get(f.name)??variable(before[i].name),inputTypes,f.type)]));
  const typed=terms=>mapNativeExpressionGraph(terms.map(e=>validateNativeExpression(e,outputTypes,"bool")),(n,args)=>{
    if(n.op==="var"&&next.has(n.name))return next.get(n.name);
    return args===undefined?n:{...n,args};
  });
  const rows=[{guard:{op:"literal",type:"bool",value:true},predicates:typed(ensures)},
    {guard:{op:"literal",type:"bool",value:true},predicates:typed(post),contract:true}];
  const candidate=nativeConstructiveResults({baseline,rows,resultName:result.name,isolate:nativeIntegerResultBound,force:true}).next().value;
  if(!candidate)fail("cannot construct updates from operation guarantees");
  const components=new Map();
  if(candidate.op==="record")
    for(let i=0;i<candidate.args.length;i+=2)components.set(candidate.args[i].value,candidate.args[i+1]);
  for(const f of unknowns){
    const value=candidate.op==="record"?components.get(f.name):field(candidate,f.name,f.type);
    if(!value)fail("constructed transition lacks "+f.name);
    updates.set(f.name,validateNativeExpression(value,inputTypes,f.type));
  }
}
export function compileNativeState(input){
  const verified=verifiedPlans.get(input);
  if(verified)return verified.model;
  if(plans.has(input))return input;
  if(typeof input==="string")input=input.trimStart().startsWith("{")?JSON.parse(input):parseNativeStateSource(input);
  shape(input,["schema","fields","invariants","operations"]);
  if(input.schema!==schema)fail("unknown model schema");
  const fields=declarations(input.fields,"field");
  if(!fields.length)fail("expected state fields");
  const before=params(fields,"s"),after=params(fields,"n");
  const preBindings=new Map(bindings(fields,"s","before"));
  const afterBindings=new Map(bindings(fields,"n","before"));
  const invariants=list(input.invariants,"invariants");
  const pre=invariants.map(e=>translate(e,preBindings));
  const post=invariants.map(e=>translate(e,afterBindings));
  const operationNames=new Set(),raw=[];
  const proofFunctions=[functionIR("state_space",before,pre,[truth])];
  for(const operation of list(input.operations,"operations")){
    shape(operation,["name","parameters","requires","updates","ensures"]);
    if(!isName(operation.name)||operationNames.has(operation.name))fail("invalid or duplicate operation "+operation.name);
    operationNames.add(operation.name);
    const args=declarations(operation.parameters,"parameter"),argParams=params(args,"a");
    const inputs=new Map([...preBindings,...bindings(args,"a","arg")]);
    const outputs=new Map([...inputs,...bindings(fields,"n","after")]);
    const guards=list(operation.requires,"requires").map(e=>translate(e,inputs));
    const ensures=list(operation.ensures,"ensures").map(e=>translate(e,outputs));
    const updates=new Map(),unknowns=[];
    for(const u of list(operation.updates,"updates")){
      shape(u,["field"],["expression"]);
      const field=fields.find(f=>f.name===u.field);
      if(!field||updates.has(u.field))fail("invalid or duplicate update "+u.field);
      updates.set(u.field,own(u,"expression")?translate(u.expression,inputs):undefined);
      if(!own(u,"expression"))unknowns.push(field);
    }
    if(unknowns.length)constructStateUpdates(fields,before,argParams,after,updates,unknowns,ensures,post);
    // Equations bind every next-state field, including unchanged fields.
    // This avoids copying expanded update expressions into every obligation.
    const relation=fields.map((f,i)=>equal(variable("n"+i),updates.get(f.name)??variable("s"+i)));
    const proofName="transition_"+raw.length;
    proofFunctions.push(functionIR(proofName,[...before,...argParams,...after],[...pre,...guards,...relation],[...post,...ensures]));
    raw.push({name:operation.name,parameters:args,proofName,guardCount:guards.length,writes:[...updates.keys()]});
  }
  if(!raw.length)fail("expected at least one operation");
  const program=validateNativeProgram({schema:irSchema,functions:proofFunctions});
  const typedInvariants=program.functions[0].requires;
  const operations=raw.map((op,index)=>{
    const fn=program.functions[index+1],start=typedInvariants.length,end=start+op.guardCount;
    const guards=fn.requires.slice(start,end);
    const next=fn.requires.slice(end).map((eq,i)=>({field:fields[i].name,expression:eq.args[1]}));
    const ensured=fn.ensures.slice(typedInvariants.length);
    const readVars=new Set();
    for(const e of [...typedInvariants,...guards,...next.filter(u=>op.writes.includes(u.field)).map(u=>u.expression),...fn.ensures])collect(e,readVars);
    // After-state references depend on the corresponding right-hand sides.
    for(let i=0;i<fields.length;i++)if(readVars.has("n"+i))collect(next[i].expression,readVars);
    const reads=fields.filter((_,i)=>readVars.has("s"+i)).map(f=>f.name);
    return {name:op.name,parameters:op.parameters,requires:guards,updates:next.filter(u=>op.writes.includes(u.field)),
      ensures:ensured,effects:{reads,writes:fields.filter(f=>op.writes.includes(f.name)).map(f=>f.name)},proofName:op.proofName};
  });
  const body={schema,fields,invariants:typedInvariants,operations};
  const model=freeze({...body,modelHash:hashObject(body)});
  // Execution metadata is derived, not an additional source of truth.
  // Preserve the public model identity and its conservative effect summaries.
  const fieldNames=fields.map(f=>f.name),fieldIndex=new Map(fieldNames.map((name,i)=>[name,i]));
  const invariantRefs=typedInvariants.map(e=>{const refs=new Set();collect(e,refs);return refs;});
  const runtime=new Map(operations.map(op=>{
    const updates=op.updates.map(u=>({slot:"s"+fieldIndex.get(u.field),expression:u.expression}));
    const writeSlots=new Set(updates.map(u=>u.slot));
    const relevant=invariantRefs.flatMap((refs,i)=>[...refs].some(v=>writeSlots.has(v))?[{expression:typedInvariants[i],index:i+1}]:[]);
    const readSlots=new Set();
    for(const e of [...op.requires,...updates.map(u=>u.expression),...relevant.map(r=>r.expression)])collect(e,readSlots);
    const postRefs=new Set();for(const e of op.ensures)collect(e,postRefs);
    for(const name of postRefs){
      if(name.startsWith("n")){
        const slot="s"+name.slice(1);
        // A new value assigned by this operation is a function of the RHS,
        // whose inputs were collected above; an untouched value is a read.
        if(!writeSlots.has(slot))readSlots.add(slot);
      }else readSlots.add(name);
    }
    const reads=fieldNames.filter((_,i)=>readSlots.has("s"+i));
    return [op.name,{op,updates,relevant,reads,writes:op.effects.writes}];
  }));
  plans.set(model,{program,runtime});return model;
}
function initialValues(model,state){
  const raw=nativeArguments({parameters:model.fields},state,{persistentSequences:true});
  return new Map(model.fields.map((f,i)=>["s"+i,raw.get(f.name)]));
}
function view(model,env,prefix="s"){
  return encoded(model.fields.map((f,i)=>[f.name,env.get(prefix+i)]));
}
function violations(expressions,env,kind){
  return expressions.flatMap((e,i)=>evaluateNative(e,env)?[]:[{kind,index:i+1}]);
}
// current has already passed all invariants. An operation can change only its
// write slots, so an invariant disjoint from those slots remains true.
function transitionValues(model,current,operation,args,stats,verified,render=view){
  const plan=plans.get(model).runtime.get(operation);
  if(!plan)fail("unknown operation "+operation);
  const {op,updates,relevant}=plan;
  const values=nativeArguments(op,args,{persistentSequences:true}),argumentsMap=new Map(op.parameters.map((p,i)=>["a"+i,values.get(p.name)]));
  const input={get:name=>argumentsMap.has(name)?argumentsMap.get(name):current.get(name)};
  const blocked=violations(op.requires,input,"precondition");
  if(blocked.length)return {status:"rejected",reason:"precondition",before:render(model,current),violations:blocked};
  // Every RHS sees the old state. Only after validating the complete patch
  // may the caller install it into its transaction-local mutable state.
  const patch=new Map(updates.map(u=>{
    const value=evaluateNative(u.expression,input);
    return [u.slot,Array.isArray(value)?persistentNativeSequence(value):value];
  }));
  const next={get:name=>patch.has(name)?patch.get(name):current.get(name)};
  const output={get:name=>name.startsWith("n")?next.get("s"+name.slice(1)):input.get(name)};
  // Only an internally minted proof plan may discharge runtime obligations.
  // Preconditions still run; initial admissibility must be checked or carried by private evidence.
  const discharged=verified?.proven.has(operation)??false;
  if(stats){
    stats.invariantsReused+=model.invariants.length-relevant.length;
    stats.assignmentEvaluations+=updates.length;
    if(discharged){
      stats.invariantsProven+=relevant.length;
      stats.postconditionsProven+=op.ensures.length;
    }else{
      stats.invariantsEvaluated+=relevant.length;
      stats.postconditionsEvaluated+=op.ensures.length;
    }
  }
  const issues=discharged?[]:[
    ...relevant.flatMap(r=>evaluateNative(r.expression,next)?[]:[{kind:"invariant",index:r.index}]),
    ...violations(op.ensures,output,"postcondition")
  ];
  if(issues.length)return {status:"rejected",reason:"guarantee",before:render(model,current),proposed:render(model,next),violations:issues};
  return {status:"ok",patch,effects:op.effects};
}
function install(current,patch){for(const [slot,value] of patch)current.set(slot,value);}
function retainAdmissible(model,state,values){
  Object.freeze(state);
  admissibleStates.set(state,{model,values:new Map(values)});
  return state;
}
// Only actual validation or successful transition can mint this provenance.
// A caller-created frozen object or a serialized claim carries no evidence.
export function establishNativeState(input,state){
  const model=compileNativeState(input),initial=initialTransition(model,state,true);
  if(initial.status!=="ok")fail("initial state violates invariants");
  const canonical=retainAdmissible(model,view(model,initial.current),initial.current);
  return {modelHash:model.modelHash,stateHash:hashObject([model.modelHash,canonical]),state:canonical};
}
function initialTransition(model,state,retainState=false){
  const evidence=retainState?admissibleStates.get(state):undefined;
  if(evidence?.model===model)
    return {status:"ok",current:new Map(evidence.values),before:state,initialChecks:0,initialReused:model.invariants.length};
  const current=initialValues(model,state),before=view(model,current);
  const issues=violations(model.invariants,current,"initial-invariant");
  return issues.length?{status:"rejected",reason:"initial-invariant",before,violations:issues}:
    {status:"ok",current,before,initialChecks:model.invariants.length,initialReused:0};
}
function finish(model,before,next,effects,retainState=false){
  const after=view(model,next);
  const changed=model.fields.filter(f=>!nativeEqual(before[f.name],after[f.name])).map(f=>({field:f.name,before:before[f.name],after:after[f.name]}));
  if(retainState)retainAdmissible(model,after,next);
  return {status:"ok",before,after,changed,effects};
}
function transition(model,state,operation,args,verified,retainState=false){
  const initial=initialTransition(model,state,retainState);
  if(initial.status!=="ok")return initial;
  const result=transitionValues(model,initial.current,operation,args,undefined,verified);
  if(result.status!=="ok")return result;
  install(initial.current,result.patch);
  return finish(model,initial.before,initial.current,result.effects,retainState);
}
export function stepNativeState(input,state,operation,args){
  return transition(compileNativeState(input),state,operation,args,verifiedPlans.get(input));
}
export function batchNativeState(input,state,steps,{retainState=false}={}){
  const model=compileNativeState(input);
  if(!Array.isArray(steps)||!steps.length)fail("expected a nonempty transaction");
  // Validate the request envelope before evaluating any operation.
  for(const step of steps){
    shape(step,["operation","arguments"]);
    if(typeof step.operation!=="string"||!step.operation)fail("invalid transaction operation");
  }
  const initial=initialTransition(model,state,retainState);
  if(initial.status!=="ok")return initial;
  return executeStateSteps(model,input,initial,steps,(before,current,effects)=>finish(model,before,current,effects,retainState),view);
}
function executeStateSteps(model,input,initial,steps,finishState,render){
  const current=initial.current;
  const reads=new Set(),writes=new Set();
  const verified=verifiedPlans.get(input);
  const stats={invariantsEvaluated:initial.initialChecks,invariantsReused:initial.initialReused,invariantsProven:0,postconditionsEvaluated:0,postconditionsProven:0,assignmentEvaluations:0};
  for(let i=0;i<steps.length;i++){
    const step=steps[i],result=transitionValues(model,current,step.operation,step.arguments,stats,verified,render);
    if(result.status!=="ok")return {status:"rejected",reason:result.reason,before:initial.before,
      failedStep:i+1,operation:step.operation,failedTransition:result,violations:result.violations};
    install(current,result.patch);
    for(const field of result.effects.reads)reads.add(field);
    for(const field of result.effects.writes)writes.add(field);
  }
  const names=model.fields.map(f=>f.name);
  return {...finishState(initial.before,current,{reads:names.filter(n=>reads.has(n)),writes:names.filter(n=>writes.has(n))}),
    stepsApplied:steps.length,execution:stats};
}
// The durable tree adapter uses the very same transition evaluator and
// proof evidence. Its private typed-state capability postpones wire encoding
// until an explicit public value is requested. The loader is an internal
// immutable value source; external JSON arguments still undergo admission.
const typedStates=new WeakMap();
const typedView=(model,env)=>Object.freeze(Object.fromEntries(model.fields.map((f,i)=>[f.name,env.get("s"+i)])));
function retainTyped(model,current){
  const state=typedView(model,current);typedStates.set(state,{model,values:new Map(current)});return state;
}
export function establishNativeTypedState(input,state,{readSequence,readValue}={}){
  const model=compileNativeState(input);
  if(!state||typeof state!=="object"||Object.keys(state).length!==model.fields.length||
    model.fields.some(f=>!own(state,f.name)))fail("invalid typed state fields");
  const values=new Map(model.fields.map((field,i)=>{
    const value=readValue?readValue(field,state[field.name]):field.type==="ints"&&readSequence?readSequence(field.name,state[field.name]):
      nativeArguments({parameters:[field]},{[field.name]:state[field.name]},{persistentSequences:true}).get(field.name);
    // An internal durable loader returns admitted, immutable values. Its
    // collection brand establishes the element type without reading pages.
    if(readValue&&(nativeValueType(value)!==field.type||value&&typeof value==="object"&&!Object.isFrozen(value)))
      fail("invalid immutable typed state source "+field.name);
    if(field.type==="ints"&&readSequence&&!isNativePersistentSequence(value)&&!(Array.isArray(value)&&Object.isFrozen(value)&&value.every(v=>typeof v==="bigint")))fail("expected immutable sequence source");
    return ["s"+i,value];
  }));
  if(violations(model.invariants,values,"initial-invariant").length)fail("initial state violates invariants");
  return retainTyped(model,values);
}
export function prepareNativeTypedStateRequest(input,state,request){
  const model=compileNativeState(input),evidence=typedStates.get(state);
  if(evidence?.model!==model)fail("expected admitted typed state");
  const batch=own(request,"steps");
  if(batch&&(own(request,"operation")||own(request,"arguments")))fail("supply an operation or transaction, not both");
  const steps=batch?request.steps:[{operation:request.operation,arguments:request.arguments}];
  if(!Array.isArray(steps)||!steps.length)fail("expected a nonempty transaction");
  for(const step of steps){
    shape(step,["operation","arguments"]);
    if(typeof step.operation!=="string"||!step.operation)fail("invalid transaction operation");
  }
  const initial={current:new Map(evidence.values),before:state,initialChecks:0,initialReused:model.invariants.length};
  return executeStateSteps(model,input,initial,steps,(before,current,effects)=>{
    const after=retainTyped(model,current);
    const changed=model.fields.filter(f=>!nativeEqual(before[f.name],after[f.name])).map(f=>({field:f.name,before:before[f.name],after:after[f.name]}));
    return {status:"ok",before,after,changed,effects};
  },typedView);
}

// A wave contains only operations with no write/read or write/write hazard.
// Reads by invariants unaffected by a patch have already been discharged by
// the initial invariant check. Edges preserve every conflicting pair's order.
// This is a scheduling analysis, not a claim that workers have been launched.
export function planNativeStateBatch(input,steps){
  const model=compileNativeState(input);
  if(!Array.isArray(steps)||!steps.length)fail("expected a nonempty transaction");
  const runtime=plans.get(model).runtime;
  const effects=steps.map(step=>{
    shape(step,["operation","arguments"]);
    const plan=runtime.get(step.operation);
    if(!plan)fail("unknown operation "+step.operation);
    nativeArguments(plan.op,step.arguments);
    return {reads:[...plan.reads],writes:[...plan.writes]};
  });
  const {waves,evidence}=planEffectWaves(effects);
  return {schema:"gs-code/native-state-schedule-v1",modelHash:model.modelHash,steps:steps.length,waves,maxWidth:evidence.maxWidth,
    dependencyDepth:evidence.dependencyDepth,method:"static read/write hazards including affected invariants and declared postconditions"};
}
export function prepareNativeStateRequest(input,state,request,{retainState=false}={}){
  if(own(request,"steps")){
    if(own(request,"operation")||own(request,"arguments"))fail("supply an operation or transaction, not both");
    return batchNativeState(input,state,request.steps,{retainState});
  }
  return transition(compileNativeState(input),state,request.operation,request.arguments,verifiedPlans.get(input),retainState);
}
export async function verifyNativeState(input,options){
  const model=compileNativeState(input),verifier=await createNativeVerifier(options);
  let report;
  try{report=await verifier.checkProgram(plans.get(model).program);}finally{await verifier.close();}
  const operations=model.operations.map((op,i)=>{
    const f=report.functions[i+1];
    let counterexample;
    if(f.counterexample){
      const a=f.counterexample.arguments;
      const before=Object.fromEntries(model.fields.map((field,j)=>[field.name,a["s"+j]]));
      const args=Object.fromEntries(op.parameters.map((p,j)=>[p.name,a["a"+j]]));
      const after=Object.fromEntries(model.fields.map((field,j)=>[field.name,a["n"+j]]));
      const actual=transition(model,before,op.name,args);
      const failed=actual.violations?.map(v=>v.kind==="invariant"?v.index:model.invariants.length+v.index);
      if(actual.reason!=="guarantee"||hashObject(actual.proposed)!==hashObject(after)||
        hashObject(failed)!==hashObject(f.counterexample.failedPostconditions))
        fail("transition witness disagrees with runtime semantics");
      counterexample={before,arguments:args,after,violations:actual.violations};
    }
    return {name:op.name,status:f.status,proofHash:f.proofHash,effects:op.effects,
      ...(counterexample?{counterexample}:{}),...(f.reason?{reason:f.reason}:{})};
  });
  return {schema:"gs-code/native-state-proof-v1",modelHash:model.modelHash,status:report.status,
    stateSpace:report.functions[0].status,checked:report.checked,reused:report.reused,
    solverInitialized:report.solverInitialized,solver:report.solver,nativeChecked:report.nativeChecked,externalChecked:report.externalChecked,nativeUndecided:report.nativeUndecided,...(report.externalUnavailable?{externalUnavailable:report.externalUnavailable}:{}),...(report.persistent?{persistent:report.persistent}:{}),...(report.knowledge?{knowledge:report.knowledge}:{}),...(report.proofSpace?{proofSpace:report.proofSpace}:{}),coordination:report.coordination,operations,
    scope:"Invariant preservation and declared postconditions for deterministic atomic transitions over admissible typed states and inputs; unsupported symbolic theories remain unknown and keep runtime obligations."};
}
// Compilation, proof and execution share the same immutable semantic model.
// Reports are diagnostic data, not authorization to omit checks. Only this
// internal capability can carry proven guarantees into the runtime.
export async function compileVerifiedNativeState(input,options){
  const model=compileNativeState(input),proof=await verifyNativeState(model,options);
  const proven=new Set(proof.stateSpace==="proven"?
    proof.operations.filter(o=>o.status==="proven").map(o=>o.name):[]);
  const execution=freeze({schema:"gs-code/native-state-execution-v1",model,proof,
    optimization:{provenOperations:[...proven],checkedOperations:model.operations.filter(o=>!proven.has(o.name)).map(o=>o.name)}});
  verifiedPlans.set(execution,{model,proven});
  return execution;
}
export class NativeStateConflictError extends Error {}
export function describeNativeState(input){
  const model=compileNativeState(input),optimization=nativeStateExecutionInfo(input);
  return {modelHash:model.modelHash,fields:model.fields,invariantCount:model.invariants.length,
    ...(optimization?{optimization}:{}),
    operations:model.operations.map(o=>({name:o.name,parameters:o.parameters,effects:o.effects,
      preconditionCount:o.requires.length,postconditionCount:o.ensures.length}))};
}
export function nativeStateExecutionInfo(input){
  return verifiedPlans.has(input)?input.optimization:undefined;
}
export function createNativeStateSession(input,initial){
  const model=compileNativeState(input),env=initialValues(model,initial);
  if(violations(model.invariants,env,"initial-invariant").length)fail("initial state violates invariants");
  const execution=verifiedPlans.has(input)?input:model;
  let state=view(model,env),revision=0;
  const snapshot=()=>({modelHash:model.modelHash,revision,stateHash:hashObject([model.modelHash,state]),state:structuredClone(state)});
  const prepare=request=>{
    if(request.expectedRevision!==revision)throw new NativeStateConflictError("GS state stale revision; current="+revision);
    if(request.expectedStateHash!==undefined&&request.expectedStateHash!==snapshot().stateHash)throw new NativeStateConflictError("GS state stale state fingerprint");
    return prepareNativeStateRequest(execution,state,request);
  };
  return {
    snapshot,
    preview(request){return {revision,...structuredClone(prepare(request))};},
    apply(request){
      const result=prepare(request);
      if(result.status!=="ok")return {revision,...structuredClone(result)};
      state=result.after;revision++;
      return {...snapshot(),status:"applied",changed:structuredClone(result.changed),effects:structuredClone(result.effects),...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:structuredClone(result.execution)}:{})};
    }
  };
}
