import path from "node:path";
import { isNativeType, encodeNativeValue, nativeEqual, nativeRecordType, nativeValueType, isNativeInvocation, nativeSequenceElementType } from "./native-values.mjs";
import { persistentNativeSequence, isNativePersistentSequence, knownNativeSequence, nativeSequenceSplices } from "./native-persistent-sequence.mjs";
import { parseNativeStateSource, parseNativeExpression, validateNativeProgram, validateNativeExpression, nativeIntegerResultBound, nativeArguments, evaluateNative } from "./native-language.mjs";
import { nativeConstructiveResults } from "./native-constructive.mjs";
import { mapNativeExpressionGraph, nativeExpressionObjectHash, createNativeBoundGraphEvaluator, shareNativeExpressionRoots, encodeNativeExpressionGraph, nativeExpressionGraphStats } from "./native-expression-graph.mjs";
import { decideNativeExecution, createNativeVerifier, normalizeNativeTotalObservation, defaultProofValue } from "./native-proof.mjs";
import { hashObject, createCanonicalFragmentCache, canonical } from "./snapshot.mjs";
import { isDeepStrictEqual } from "node:util";
import { readFileSync, existsSync, realpathSync, statSync } from "node:fs";
import { createGuidedMcpServer, registerEvolutionTools, openConfiguredEvolution, serveZeroDepCompatStdio as serveStdio } from "./mcp-stdio.mjs";
import { z } from "./zero-dep-schema.mjs";
import { openApplicationPublication } from "./native-application.mjs";
import { readNativeApplicationSource } from "./native-unified.mjs";
import { createRequire } from "node:module";
import { openNativeStateTree } from "./native-state-tree.mjs";
import { planNativeSequenceDelta, validateNativeSequenceDelta, applyNativeSequenceDelta, planNativeValueDelta, applyNativeValueDelta, nativeRecursiveDeltaType } from "./native-sequence-demand.mjs";
import { openNativeJournal, NativeJournalConflict, readNativeStatePageRange, openNativeStatePageSnapshot } from "./native-journal.mjs";
import { openNativeProgramJournal } from "./native-program-journal.mjs";
import { encodeProgramObjects, decodeProgramObjects } from "./native-program-codec.mjs";

// Native state is a deterministic transition relation over typed values.
// One canonical relation supplies both the mathematical proof and the runtime.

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
function translate(e,bindings,depth=0,functions){
  if(depth>128)fail("expression nesting exceeds 128");
  if(e?.op==="var"){
    shape(e,["op","name"],["type"]);
    if(!bindings.has(e.name))fail("unavailable binding "+e.name);
    return {...e,name:bindings.get(e.name)};
  }
  if(e?.op==="literal"){shape(e,["op","value"],["type"]);return {...e};}
  if(isNativeInvocation(e)){
    shape(e,["op","callee","args"],["type"]);
    if(!functions)fail("state expressions use total native operators; calls are not implemented in this fragment");
    if(!functions.has(e.callee))fail("unavailable total state function "+e.callee);
  }else shape(e,["op","args"],["type"]);
  return {...e,args:list(e.args,"expression arguments").map(a=>translate(a,bindings,depth+1,functions))};
}
const encoded=values=>Object.fromEntries([...values].map(([k,v])=>[k,freeze(encodeNativeValue(v))]));
const collect=(e,out)=>{
  if(e.op==="var")out.add(e.name);
  for(const a of e.args??[])collect(a,out);
};
// Local definitions are topologically ordered. Propagate only the
// demanded coordinates into exact state read/write admission.
function collectLocalDependencies(locals,out){
  for(let i=locals.length-1;i>=0;i--){
    const local=locals[i];
    if(out.has(local.name))collect(local.expression,out);
  }
}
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
// A state predicate is a fact about a particular admitted state, not
// merely about the spelling of an operation. Normalize after-state names
// into the next input namespace; old values can cross the boundary only
// if the corresponding field was not assigned.
function statePredicate(root,{after=false,writes=new Set(),allowArguments=false}={}){
  const slots=new Set();
  let valid=true;
  const expression=mapNativeExpressionGraph([root],(node,args)=>{
    if(node.op==="var"){
      let name=node.name;
      if(after&&name.startsWith("n"))name="s"+name.slice(1);
      else if(name.startsWith("s")){
        if(after&&writes.has(name))valid=false;
      }else if(!(allowArguments&&name.startsWith("a")))valid=false;
      if(name.startsWith("s"))slots.add(name);
      return name===node.name?node:{...node,name};
    }
    if(isNativeInvocation(node))valid=false;
    if(args===undefined)return node;
    // Ordered comparisons have one orientation. This identifies e.g.
    // after.balance >= 0 and 0 <= before.balance without a solver.
    if(node.op==="gt"||node.op==="gte")return {...node,op:node.op==="gt"?"lt":"lte",args:[args[1],args[0]]};
    return args.every((a,i)=>a===node.args[i])?node:{...node,args};
  })[0];
  return valid?{expression,slots,key:nativeExpressionObjectHash(expression)}:undefined;
}
function stateConjuncts(root){
  const terms=[],pending=[root];
  while(pending.length){
    if(terms.length+pending.length>64)return [root];
    const node=pending.pop();
    if(node.op==="and")pending.push(node.args[1],node.args[0]);
    else terms.push(node);
  }
  return terms;
}
function closedStateFact(expression){
  if(expression.op==="literal")return expression.type==="bool"&&expression.value===true;
  // Reuse the exact scalar execution planner rather than evaluating
  // arbitrary closed expressions during compilation.
  const decision=decideNativeExecution({parameters:[],guards:[expression],examine:env=>evaluateNative(expression,env)?true:undefined});
  return decision?.kind==="exhaustive"&&decision.admittedCells===1;
}
// Compile the finite set of guard observations once. Each successful
// transition transports this evidence through its simultaneous assignment
// relation. Facts are attached to the current state, never to mutable
// caller data, serialized receipts, or the identity of an operation alone.
function compileStateGuardEvidence(invariants,runtime){
  const facts=new Map(),bySlot=new Map(),guardPlans=new Map();
  const factFor=expression=>{
    const item=statePredicate(expression);
    if(!item)return;
    let fact=facts.get(item.key);
    if(!fact&&facts.size<1024){
      fact={...item,mask:1n<<BigInt(facts.size)};
      facts.set(item.key,fact);
      for(const slot of fact.slots){
        if(!bySlot.has(slot))bySlot.set(slot,[]);
        bySlot.get(slot).push(fact);
      }
    }
    return fact;
  };
  for(const [name,{op}] of runtime){
    guardPlans.set(name,op.requires.map(expression=>{
      const parts=stateConjuncts(expression).map(expression=>({expression,mask:factFor(expression)?.mask??0n}));
      if(!parts.some(p=>p.mask))return {expression,parts:undefined,mask:0n,complete:false};
      return {expression,parts,mask:parts.reduce((m,p)=>m|p.mask,0n),complete:parts.every(p=>p.mask!==0n)};
    }));
  }
  if(!facts.size)return;
  const invariantKeys=new Set();
  let initial=0n;
  for(const expression of invariants.flatMap(stateConjuncts)){
    const item=statePredicate(expression);
    if(item){invariantKeys.add(item.key);initial|=facts.get(item.key)?.mask??0n;}
  }
  for(const fact of facts.values())
    if(!fact.slots.size&&closedStateFact(fact.expression))initial|=fact.mask;
  let remainingWork=16384;
  for(const [name,plan] of runtime){
    const updates=new Map(plan.updates.map(u=>[u.slot,u.expression])),writes=new Set(updates.keys()),
      affected=new Set([...writes].flatMap(slot=>bySlot.get(slot)??[])),
      guards=guardPlans.get(name);
    let killed=0n,produced=initial;
    for(const fact of affected)killed|=fact.mask;
    for(const expression of plan.op.ensures.flatMap(stateConjuncts)){
      const item=statePredicate(expression,{after:true,writes});
      if(item)produced|=facts.get(item.key)?.mask??0n;
    }
    const admitted=new Set(plan.op.requires.flatMap(stateConjuncts).map(e=>statePredicate(e,{allowArguments:true})?.key).filter(Boolean));
    const transfers=[];
    // The weakest precondition of a state fact under simultaneous total
    // assignments is obtained by one graph substitution. A known invariant,
    // an admitted guard or an already carried fact can establish it.
    // Bound planning effort, not language expressiveness.
    for(const fact of affected){
      if(--remainingWork<0)break;
      if((produced&fact.mask)!==0n)continue;
      const preimage=mapNativeExpressionGraph([fact.expression],(node,args)=>
        node.op==="var"&&updates.has(node.name)?updates.get(node.name):
          args===undefined?node:{...node,args})[0];
      let item=statePredicate(preimage,{allowArguments:true});
      if(!item)continue;
      const established=entry=>invariantKeys.has(entry.key)||admitted.has(entry.key);
      if(!established(item)&&!facts.has(item.key)){
        const reduced=normalizeNativeTotalObservation(preimage);
        if(reduced!==preimage)item=statePredicate(reduced,{allowArguments:true})??item;
      }
      if(established(item)||!item.slots.size&&closedStateFact(item.expression)){produced|=fact.mask;continue;}
      const source=facts.get(item.key);
      if(source)transfers.push({from:source.mask,to:fact.mask});
    }
    plan.guardEvidence={guards,killed,produced,transfers};
  }
  return {initial,facts:facts.size};
}
function transportStateFacts(plan,known){
  if(!plan||plan.killed===0n&&plan.produced===0n)return known;
  let next=(known&~plan.killed)|plan.produced;
  for(const {from,to} of plan.transfers)if((known&from)!==0n)next|=to;
  return next;
}
function admitStateGuards(op,plan,input,known,stats,evaluate=e=>evaluateNative(e,input)){
  if(!plan){
    if(stats)stats.preconditionsEvaluated+=op.requires.length;
    return {blocked:violations(op.requires,input,"precondition",evaluate),known};
  }
  const blocked=[];
  for(let i=0;i<plan.guards.length;i++){
    const guard=plan.guards[i];
    if(guard.complete&&(known&guard.mask)===guard.mask){
      if(stats)stats.preconditionsReused++;
      continue;
    }
    if(stats)stats.preconditionsEvaluated++;
    let ok=true;
    if(!guard.parts||(known&guard.mask)===0n){
      ok=evaluate(guard.expression);
      if(ok)known|=guard.mask;
    }else for(const {expression,mask} of guard.parts){
      if(mask&&(known&mask)!==0n){if(stats)stats.preconditionAtomsReused++;continue;}
      if(!evaluate(expression)){ok=false;break;}
      known|=mask;
    }
    if(!ok)blocked.push({kind:"precondition",index:i+1});
  }
  return {blocked,known};
}
// A schedule can report the same induction before execution. Its
// conclusion is conditional on the initial invariant and on successful
// admission of all preceding steps; it is not a claim they succeeded.
function stateGuardChain(runtime,initial,steps){
  let known=initial,provenGuards=0,checkedGuards=0,provenAtoms=0;
  for(const step of steps){
    const {op,guardEvidence:plan}=runtime.get(step.operation);
    if(!plan){checkedGuards+=op.requires.length;continue;}
    for(const guard of plan.guards){
      if(guard.complete&&(known&guard.mask)===guard.mask)provenGuards++;
      else{
        checkedGuards++;
        if((known&guard.mask)===0n)known|=guard.mask;
        else for(const part of guard.parts??[]){
          if(part.mask&&(known&part.mask)!==0n)provenAtoms++;
          known|=part.mask;
        }
      }
    }
    known=transportStateFacts(plan,known);
  }
  return {method:"conditional-state-fact-flow",provenGuards,checkedGuards,provenAtoms};
}
// Source compilation receipts belong exclusively to validated state
// models. Immutable authoring data, not a claimed digest, establishes
// whether a previous operation can be admitted without translation.
const stateSourceReceipts=new WeakMap();
export function nativeStateSourceCompilationStats(model){
  const stats=stateSourceReceipts.get(model)?.stats;
  return stats?{...stats}:undefined;
}
export function compileNativeState(input,{prior,retainSource=false}={}){
  const old=stateSourceReceipts.get(prior);
  const verified=verifiedPlans.get(input);
  if(verified)return verified.model;
  if(plans.has(input))return input;
  if(typeof input==="string")input=input.trimStart().startsWith("{")?JSON.parse(input):parseNativeStateSource(input);
  shape(input,["schema","fields","invariants","operations"],["initial","functions"]);
  if(input.schema!==schema)fail("unknown model schema");
  const fragments=retainSource||old?old?.fragments??createCanonicalFragmentCache():undefined,
    retain=!!fragments?.immutable(input),previous=retain?old:undefined;
  if(previous&&isDeepStrictEqual(input,previous.input))return prior;
  const sameContext=!!previous&&isDeepStrictEqual(input.fields,previous.input.fields)&&
    isDeepStrictEqual(input.invariants,previous.input.invariants)&&
    isDeepStrictEqual(input.functions??[],previous.input.functions??[]);
  let operationsReused=0,runtimeReused=0;
  // State locals may use the existing pure GS function graph. Admission
  // itself remains a total relation: every helper must have an empty
  // precondition and is validated together with all its dependencies.
  const helperInput=list(own(input,"functions")?input.functions:[],"total state functions");
  const helpers=helperInput.length?validateNativeProgram({schema:irSchema,functions:helperInput}).functions:[];
  if(helpers.some(fn=>fn.requires.length||fn.ensures.length))fail("state helper functions must be total expressions without separate contracts");
  const functions=new Map(helpers.map(fn=>[fn.name,fn]));
  const fields=declarations(input.fields,"field");
  if(!fields.length)fail("expected state fields");
  const fieldByName=new Map(fields.map(f=>[f.name,f]));
  // Genesis values are closed typed expressions, separate from transition identity.
  const defaults=new Map(),defaultExpressions=new Map();
  for(const item of list(Object.hasOwn(input,"initial")?input.initial:[],"initial values")){
    shape(item,["field","expression"]);
    const field=fieldByName.get(item.field);
    if(!field||defaults.has(item.field))fail("invalid or duplicate initial field "+item.field);
    const expression=validateNativeExpression(item.expression,new Map(),field.type);
    defaults.set(field.name,freeze(encodeNativeValue(evaluateNative(expression,new Map()))));
    defaultExpressions.set(field.name,expression);
  }
  const before=params(fields,"s"),after=params(fields,"n");
  const preBindings=new Map(bindings(fields,"s","before"));
  const afterBindings=new Map(bindings(fields,"n","before"));
  const invariants=list(input.invariants,"invariants");
  const pre=invariants.map(e=>translate(e,preBindings));
  const post=invariants.map(e=>translate(e,afterBindings));
  const beforeTypes=new Map(before.map(p=>[p.name,p.type])),
    checkedPredicate=(e,env)=>{
      const typed=validateNativeExpression(e,env);
      if(typed.type!=="bool")fail("native contract must be bool");
      return typed;
    },
    typedInvariants=pre.map(e=>checkedPredicate(e,beforeTypes)),invariantReads=new Set(),
    operationNames=new Set(),operations=[];
  for(const invariant of typedInvariants)collect(invariant,invariantReads);
  if(functions.has("state_space"))fail("invalid or duplicate native function");
  for(const operation of list(input.operations,"operations")){
    shape(operation,["name","parameters","requires","updates","ensures"],["locals"]);
    if(!isName(operation.name)||operationNames.has(operation.name))fail("invalid or duplicate operation "+operation.name);
    operationNames.add(operation.name);
    const position=operations.length,priorOperation=previous?.model.operations[position];
    if(sameContext&&priorOperation&&isDeepStrictEqual(operation,previous.input.operations[position])){
      operations.push(priorOperation);operationsReused++;continue;
    }
    const args=declarations(operation.parameters,"parameter"),argParams=params(args,"a");
    const inputs=new Map([...preBindings,...bindings(args,"a","arg")]);
    const inputTypes=new Map([...before,...argParams].map(p=>[p.name,p.type])),locals=[],localParams=[];
    for(const local of list(own(operation,"locals")?operation.locals:[],"local definitions")){
      shape(local,["name","type","expression"]);
      const binding="local."+local.name;
      if(!isName(local.name)||!types.has(local.type)||inputs.has(binding))fail("invalid or duplicate local "+local.name);
      const name="l"+locals.length,expression=validateNativeExpression(translate(local.expression,inputs,0,functions),inputTypes,local.type,
        functions.size?{functions}:undefined);
      locals.push({name,type:local.type,expression});localParams.push({name,type:local.type});
      inputs.set(binding,name);inputTypes.set(name,local.type);
    }
    const outputs=new Map([...inputs,...bindings(fields,"n","after")]);
    const guards=list(operation.requires,"requires").map(e=>translate(e,inputs));
    const ensures=list(operation.ensures,"ensures").map(e=>translate(e,outputs));
    const updates=new Map(),unknowns=[],inferred=new Map();
    let deriveWrites=false;
    for(const u of list(operation.updates,"updates")){
      shape(u,["field"],["expression"]);
      if(u.field==="*"){
        if(deriveWrites||own(u,"expression"))fail("invalid or duplicate inferred update");
        deriveWrites=true;continue;
      }
      const field=fieldByName.get(u.field);
      if(!field||updates.has(u.field))fail("invalid or duplicate update "+u.field);
      updates.set(u.field,own(u,"expression")?translate(u.expression,inputs):undefined);
      if(!own(u,"expression"))unknowns.push(field);
    }
    if(deriveWrites){
      // An explicit request to derive writes uses only next-state
      // coordinates of the operation guarantees. Invariants do not grant
      // write intent. Explicit assignments take precedence; all remaining
      // fields retain their ordinary frame equation.
      const references=new Set();
      for(const e of ensures)collect(e,references);
      for(let i=0;i<fields.length;i++){
        const f=fields[i];
        if(!references.has(after[i].name)||updates.has(f.name))continue;
        updates.set(f.name,undefined);unknowns.push(f);inferred.set(f.name,before[i].name);
      }
    }
    if(unknowns.length)constructStateUpdates(fields,before,[...argParams,...localParams],after,updates,unknowns,ensures,post);
    // A constructed old-state identity needs no write. Keep explicit
    // assignments (including explicit identity writes) exactly as authored.
    for(const [name,slot] of inferred){
      const value=updates.get(name);
      if(value?.op==="var"&&value.name===slot)updates.delete(name);
    }
    // Validate the actual authored expressions once. A proof frame is
    // derived from these typed expressions only when verification asks
    // for it; a state compilation never constructs N unrelated frames
    // for every operation. Keep the original public model encoding.
    const proofName="transition_"+operations.length;
    if(functions.has(proofName))fail("invalid or duplicate native function");
    const checkedGuards=guards.map(e=>checkedPredicate(e,inputTypes)),
      outputTypes=new Map([...inputTypes,...after.map(p=>[p.name,p.type])]),
      ensured=ensures.map(e=>checkedPredicate(e,outputTypes)),
      next=fields.filter(f=>updates.has(f.name)).map(f=>{
        const expression=validateNativeExpression(updates.get(f.name),inputTypes);
        if(expression.type!==f.type)fail("incompatible operands");
        return {field:f.name,expression};
      }),
      readVars=new Set(invariantReads);
    for(const e of [...checkedGuards,...next.map(u=>u.expression),...ensured])collect(e,readVars);
    // The historical public effect summary also observes all callable
    // local definitions in the proof antecedent. Preserve that identity;
    // execution and the independent proof planner use exact dependencies.
    if(typedInvariants.length||ensured.length)
      for(const local of locals)if(stateExpressionInvokes(local.expression))readVars.add(local.name);
    for(const name of [...readVars])if(/^n[0-9]+$/.test(name)){
      const i=Number(name.slice(1));
      if(!updates.has(fields[i].name))readVars.add("s"+i);
    }
    collectLocalDependencies(locals,readVars);
    const reads=fields.filter((_,i)=>readVars.has("s"+i)).map(f=>f.name);
    operations.push({name:operation.name,parameters:args,requires:checkedGuards,updates:next,
      ensures:ensured,...(locals.length?{locals}:{}),
      effects:{reads,writes:next.map(u=>u.field)},proofName});
  }
  if(!operations.length)fail("expected at least one operation");
  const body={schema,fields,invariants:typedInvariants,operations,...(helpers.length?{functions:helpers}:{})};
  if(retain){
    // Canonical records can keep their own exact serializer fragments.
    // The published SHA-256 still covers the complete historical stream.
    freeze(body);
    for(const op of operations)fragments.remember(op);
  }
  const model=freeze({...body,modelHash:hashObject(body,{fragmentCache:retain?fragments:undefined})});
  // Execution metadata is derived, not an additional source of truth.
  // Preserve the public model identity and its conservative effect summaries.
  const fieldNames=fields.map(f=>f.name),fieldIndex=new Map(fieldNames.map((name,i)=>[name,i]));
  const invariantsBySlot=new Map();
  typedInvariants.forEach((e,i)=>{
    const refs=new Set();collect(e,refs);
    for(const ref of refs){
      if(!invariantsBySlot.has(ref))invariantsBySlot.set(ref,[]);
      invariantsBySlot.get(ref).push(i);
    }
  });
  const runtime=new Map(operations.map(op=>{
    const oldPlan=sameContext?plans.get(previous.model).runtime.get(op.name):undefined;
    if(oldPlan?.op===op){
      // Guard-evidence coordinates are global to this model and are
      // regenerated below. Do not mutate the previous plan object.
      runtimeReused++;return [op.name,{...oldPlan}];
    }
    const updates=op.updates.map(u=>({slot:"s"+fieldIndex.get(u.field),expression:u.expression}));
    const writeSlots=new Set(updates.map(u=>u.slot)),affected=new Set();
    for(const slot of writeSlots)for(const i of invariantsBySlot.get(slot)??[])affected.add(i);
    const relevant=[...affected].sort((a,b)=>a-b).map(i=>({expression:typedInvariants[i],index:i+1}));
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
    collectLocalDependencies(op.locals??[],readSlots);
    const reads=fieldNames.filter((_,i)=>readSlots.has("s"+i));
    return [op.name,{op,updates,relevant,reads,writes:op.effects.writes,
      ...(op.locals?{definitions:new Map(op.locals.map(l=>[l.name,l.expression]))}:{})}];
  }));
  const guardEvidence=compileStateGuardEvidence(typedInvariants,runtime);
  plans.set(model,{runtime,guardEvidence,defaults,defaultExpressions,functions});
  if(retain)stateSourceReceipts.set(model,{input,model,fragments,
    stats:{operationsCompiled:operations.length-operationsReused,operationsReused,runtimeReused}});
  return model;
}
// Explicit genesis values override the source defaults. Auto-initialization
// requires every coordinate to be specified, and never updates a live store.
export function nativeStateInitial(input,supplied){
  const model=compileNativeState(input),defaults=plans.get(model).defaults;
  if(supplied===undefined){
    if(defaults.size!==model.fields.length)return undefined;
    return Object.fromEntries(defaults);
  }
  if(!supplied||typeof supplied!=="object"||Array.isArray(supplied))fail("invalid initial state");
  return Object.fromEntries([...defaults,...Object.entries(supplied)]);
}
// Portable authoring coordinates for an already compiled relation. Inferred
// assignments are exported as the actual constructed typed expressions,
// never inferred a second time in a larger surrounding state space.
export function exportNativeStateModel(input){
  const model=compileNativeState(input),plan=plans.get(model);
  const before=new Map(model.fields.map((f,i)=>["s"+i,"before."+f.name])),
    after=new Map(model.fields.map((f,i)=>["n"+i,"after."+f.name]));
  function rename(expressions,names){
    return mapNativeExpressionGraph(expressions,(node,args)=>{
      if(node.op==="var"){
        const name=names.get(node.name);
        if(name===undefined)fail("unavailable exported binding "+node.name);
        return {...node,name};
      }
      return args===undefined?node:{...node,args};
    });
  }
  const operations=model.operations.map(op=>{
    const args=new Map(op.parameters.map((p,i)=>["a"+i,"arg."+p.name])),
      input=new Map([...before,...args]);
    const locals=(op.locals??[]).map(l=>{
      const expression=rename([l.expression],input)[0];
      input.set(l.name,"local."+l.name);
      return {name:l.name,type:l.type,expression};
    });
    const output=new Map([...input,...after]),updates=rename(op.updates.map(u=>u.expression),input);
    return {name:op.name,parameters:op.parameters,requires:rename(op.requires,input),
      ...(locals.length?{locals}:{}),updates:op.updates.map((u,i)=>({field:u.field,expression:updates[i]})),
      ensures:rename(op.ensures,output)};
  });
  return {schema,fields:model.fields,invariants:rename(model.invariants,before),operations,
    ...(model.functions?{functions:model.functions}:{}),
    ...(plan.defaultExpressions.size?{initial:[...plan.defaultExpressions].map(([field,expression])=>({field,expression}))}:{})};
}
// A schema change is one exact simultaneous transformation between two
// typed state spaces. The same expression and proof compiler used by
// ordinary operations establishes the destination relation.
const stateEvolutionPlans=new WeakMap();
export function compileNativeStateEvolution(source,target,mapping={}){
  const from=compileNativeState(source),to=compileNativeState(target);
  if(!mapping||typeof mapping!=="object"||Array.isArray(mapping))fail("invalid state evolution mapping");
  const fields=new Map(to.fields.map(f=>[f.name,f]));
  for(const name of Object.keys(mapping))if(!fields.has(name))fail("unknown evolution destination field "+name);
  const old=new Map(from.fields.map((f,i)=>[f.name,{...f,slot:"s"+i}]));
  const before=params(from.fields,"s"),
    names=new Map(from.fields.map(f=>["before."+f.name,f.type])),
    coordinates=new Map(bindings(from.fields,"s","before")),
    types=new Map(before.map(p=>[p.name,p.type]));
  const defaults=plans.get(to).defaultExpressions;
  const updates=to.fields.map(field=>{
    const prior=old.get(field.name);
    let expression;
    if(own(mapping,field.name)){
      const value=mapping[field.name];
      expression=translate(typeof value==="string"?parseNativeExpression(value,names):value,coordinates);
    }else if(prior){
      if(prior.type!==field.type)fail("state evolution requires a value for changed type "+field.name);
      expression=variable(prior.slot);
    }else if(defaults.has(field.name))expression=defaults.get(field.name);
    else fail("state evolution requires a value for new field "+field.name);
    return {field:field.name,expression:validateNativeExpression(expression,types,field.type)};
  });
  const body={schema:"gs-code/native-state-evolution-v1",sourceModel:from.modelHash,targetModel:to.modelHash,updates};
  const plan=freeze({...body,planHash:hashObject(body),
    removed:from.fields.filter(f=>!fields.has(f.name)).map(f=>f.name),
    preserved:updates.filter(u=>old.has(u.field)&&u.expression.op==="var"&&u.expression.name===old.get(u.field).slot).map(u=>u.field)});
  stateEvolutionPlans.set(plan,{from,to});
  return plan;
}
// The complete relation is a disposable fallback for a domain that
// cannot yet be established independently. It is not resident in a
// migration plan and is never needed by concrete snapshot evolution.
function fullEvolutionProof(compiled,plan){
  const {from,to}=compiled,before=params(from.fields,"s"),after=params(to.fields,"n"),
    relation=plan.updates.map((u,i)=>equal(variable(after[i].name),u.expression)),
    nextCoordinates=new Map(to.fields.map((_,i)=>["s"+i,"n"+i])),
    invariants=mapNativeExpressionGraph(to.invariants,(node,args)=>{
      if(node.op==="var"&&nextCoordinates.has(node.name))return {...node,name:nextCoordinates.get(node.name)};
      return args===undefined?node:{...node,args};
    });
  return validateNativeProgram({schema:irSchema,functions:[
    functionIR("source_space",before,from.invariants,[truth]),
    functionIR("state_evolution",[...before,...after],[...from.invariants,...relation],invariants.length?invariants:[truth])
  ]});
}
async function checkFullEvolution(compiled,plan,verifier,scoped,metrics,reason){
  const proof=await verifier.checkProgram(fullEvolutionProof(compiled,plan)),result=proof.functions[1];
  let counterexample;
  if(result.counterexample){
    const args=result.counterexample.arguments;
    const before=Object.fromEntries(compiled.from.fields.map((f,i)=>[f.name,args["s"+i]]));
    const after=Object.fromEntries(compiled.to.fields.map((f,i)=>[f.name,args["n"+i]]));
    const actual=projectStateEvolution(plan,compiled,before);
    const failed=violations(compiled.to.invariants,initialValues(compiled.to,actual),"invariant");
    if(hashObject(actual)!==hashObject(after)||!failed.length||
      hashObject(failed.map(v=>v.index))!==hashObject(result.counterexample.failedPostconditions))
      fail("state evolution witness disagrees with runtime semantics");
    counterexample={before,after,violations:failed};
  }
  return {schema:"gs-code/native-state-evolution-proof-v1",planHash:plan.planHash,status:proof.status,
    sourceSpace:proof.functions[0].status,transition:result.status,proofHash:result.proofHash,
    checked:proof.checked+scoped.checked,reused:proof.reused+scoped.reused,
    nativeChecked:proof.nativeChecked+scoped.nativeChecked,externalChecked:proof.externalChecked+scoped.externalChecked,
    proofScopes:{...metrics,denseMaterialized:true,fallback:reason},
    ...(counterexample?{counterexample}:{}),...(result.reason?{reason:result.reason}:{})};
}
export async function verifyNativeStateEvolution(plan,options){
  const compiled=stateEvolutionPlans.get(plan);
  if(!compiled)fail("expected compiled state evolution");
  const {from,to}=compiled,verifier=await createNativeVerifier(options);
  try{
    const scopes=compiled.proofScopes??=compileNativeEvolutionProofScopes(from,to,plan.updates),
      {program,domains,targets,obligations,summary}=scopes,
      proof=await verifier.checkProgram(program),
      sourceDomains=proof.functions.slice(0,domains.length),
      domainReports=domains.map((d,i)=>({fields:d.slots.map(s=>from.fields[s].name),
        invariantCount:d.terms.length,status:sourceDomains[i].status,proofHash:sourceDomains[i].proofHash})),
      results=proof.functions.slice(domains.length),
      metrics={...summary,domains:domainReports,scopedChecked:proof.checked,scopedReused:proof.reused};
    if(sourceDomains.some(r=>r.status!=="proven"))
      return await checkFullEvolution(compiled,plan,verifier,proof,metrics,"global-domain-not-established");
    const byIndex=new Map(obligations.map((o,i)=>[o.index,results[i]])),
      reports=targets.map(t=>{
        const result=byIndex.get(t.index),common={index:t.index+1,
          sourceFields:t.slots.map(s=>from.fields[s].name),targetFields:t.fields.map(s=>to.fields[s].name)};
        return result?{...common,status:result.status,proofHash:result.proofHash,
          ...(result.reason?{reason:result.reason}:{})}:
          {...common,status:"proven",method:"source-invariant-substitution",sourceInvariant:t.inherited+1};
      });
    // A violation of one target invariant refutes the conjunction.
    // Fill all omitted source domains, replay the actual simultaneous
    // mapping, and report every invariant violated by that same state.
    let counterexample;
    const complete=stateScopeWitnessCompletion(from,verifier,program,domains);
    for(let i=0;i<results.length;i++){
      const witness=results[i].counterexample;
      if(!witness)continue;
      const scope=obligations[i],a=await complete(scope,witness.arguments);
      if(!a)return await checkFullEvolution(compiled,plan,verifier,proof,metrics,"independent-witness-not-available");
      const before=Object.fromEntries(from.fields.map((f,j)=>[f.name,a["s"+j]])),
        after=projectStateEvolution(plan,compiled,before),
        failed=violations(to.invariants,initialValues(to,after),"invariant");
      if(!failed.some(v=>v.index===scope.index+1)||
        scope.fields.some(s=>!nativeEqual(after[to.fields[s].name],a["n"+s])))
        fail("state evolution witness disagrees with runtime semantics");
      counterexample={before,after,violations:failed};break;
    }
    const failed=reports.find(r=>r.status==="failed"),undecided=reports.find(r=>r.status!=="proven"),
      status=failed?"failed":undecided?"unknown":"proven";
    // The composite identity is bound to the exact mapping and its
    // constituent obligations. It is diagnostic evidence, not a new
    // certificate format or a capability to skip concrete admission.
    const proofHash=hashObject({schema:"gs-code/native-evolution-proof-product-v1",planHash:plan.planHash,
      domains:domainReports.map(r=>r.proofHash),targets:reports.map(r=>r.proofHash??["source-invariant",r.sourceInvariant])});
    return {schema:"gs-code/native-state-evolution-proof-v1",planHash:plan.planHash,status,
      sourceSpace:"proven",transition:status,proofHash,checked:proof.checked,reused:proof.reused,
      nativeChecked:proof.nativeChecked,externalChecked:proof.externalChecked,
      proofScopes:{...metrics,targets:reports,denseMaterialized:false},
      ...(counterexample?{counterexample}:{}),...(undecided?.reason?{reason:undecided.reason}:{})};
  }finally{await verifier.close();}
}
function projectStateEvolution(plan,compiled,state){
  const old=establishNativeState(compiled.from,state),env=initialValues(compiled.from,old.state);
  return Object.fromEntries(plan.updates.map(u=>[u.field,encodeNativeValue(evaluateNative(u.expression,env))]));
}
export function evaluateNativeStateEvolution(plan,state){
  const compiled=stateEvolutionPlans.get(plan);
  if(!compiled)fail("expected compiled state evolution");
  return establishNativeState(compiled.to,projectStateEvolution(plan,compiled,state));
}
// A tree snapshot already owns an admitted typed state. Keep its lazy
// immutable values rather than encoding, decoding and hashing a flat
// snapshot just to evaluate the same simultaneous transformation.
export function evaluateNativeTypedStateEvolution(plan,state){
  const compiled=stateEvolutionPlans.get(plan),source=typedStates.get(state);
  if(!compiled||source?.model.modelHash!==compiled.from.modelHash)fail("expected admitted typed evolution source");
  const {from,to}=compiled,current=new Map(),scope=compiled.proofScopes??=compileNativeEvolutionProofScopes(from,to,plan.updates);
  let directCoordinates=0,assignmentsEvaluated=0,invariantsInherited=0,invariantsEvaluated=0;
  plan.updates.forEach((u,i)=>{
    const expression=u.expression;
    let value;
    if(expression.op==="var"){value=source.values.get(expression.name);directCoordinates++;}
    else {value=evaluateNative(expression,source.values);assignmentsEvaluated++;}
    if(Array.isArray(value))value=persistentNativeSequence(value);
    if(nativeValueType(value)!==to.fields[i].type||value&&typeof value==="object"&&!Object.isFrozen(value))
      fail("invalid typed evolution value "+u.field);
    current.set("s"+i,value);
  });
  // Only exact pullback of a source fact can be inherited here. This
  // evidence belongs to the actual admitted source, not the universal
  // proof report. Every other predicate observes the actual new state.
  for(const target of scope.targets){
    if(target.inherited!==undefined){invariantsInherited++;continue;}
    invariantsEvaluated++;
    if(!evaluateNative(to.invariants[target.index],current))fail("initial state violates invariants");
  }
  return Object.freeze({state:retainTyped(to,current),metrics:Object.freeze({
    directCoordinates,assignmentsEvaluated,invariantsInherited,invariantsEvaluated})});
}
export function isNativeAdmittedTypedState(input,state){
  return typedStates.get(state)?.model.modelHash===compileNativeState(input).modelHash;
}
// Lineage is evidence about a particular staged snapshot, not a proof
// capability. It is bound to the destination's immutable genesis record.
const evolutionHash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const evolutionRevision=value=>Number.isSafeInteger(value)&&value>=0;
const treeIdentity=value=>value==="gs-code/native-state-tree-v1"||value==="gs-code/native-state-tree-v2";
export function nativeStateEvolutionOrigin(plan,source,target){
  if(!stateEvolutionPlans.has(plan))fail("expected compiled state evolution");
  const physical=target.stateIdentity!==undefined,
    pin=snapshot=>({modelHash:snapshot.modelHash,revision:snapshot.revision,stateHash:snapshot.stateHash,
      ...(physical?{stateIdentity:snapshot.stateIdentity}:{})});
  if(source.modelHash!==plan.sourceModel||target.modelHash!==plan.targetModel)
    fail("state evolution model identity mismatch");
  const body={schema:physical?"gs-code/native-state-evolution-origin-v2":"gs-code/native-state-evolution-origin-v1",
    planHash:plan.planHash,source:pin(source),target:pin(target)};
  return validateNativeStateEvolutionOrigin({...body,id:hashObject(body)},target.modelHash,target.revision,
    physical?undefined:target.stateHash,physical?{stateIdentity:target.stateIdentity,stateHash:target.stateHash}:undefined);
}
export function validateNativeStateEvolutionOrigin(origin,modelHash,revision,logicalStateHash,tree){
  shape(origin,["schema","planHash","source","target","id"]);
  const physical=origin.schema==="gs-code/native-state-evolution-origin-v2";
  for(const pin of [origin.source,origin.target]){
    shape(pin,["modelHash","revision","stateHash",...(physical?["stateIdentity"]:[])]);
    if(!evolutionHash(pin.modelHash)||!evolutionHash(pin.stateHash)||!evolutionRevision(pin.revision)||
      physical&&!treeIdentity(pin.stateIdentity))fail("invalid evolution snapshot identity");
  }
  const {id,...body}=origin;
  if((!physical&&body.schema!=="gs-code/native-state-evolution-origin-v1")||!evolutionHash(body.planHash)||
    id!==hashObject(body)||body.target.modelHash!==modelHash||body.target.revision!==revision||
    body.target.revision!==body.source.revision+1||
    (physical?(!tree||body.target.stateIdentity!==tree.stateIdentity||body.target.stateHash!==tree.stateHash):
      logicalStateHash!==undefined&&body.target.stateHash!==logicalStateHash))fail("invalid state evolution origin");
  return freeze(structuredClone(origin));
}
function initialValues(model,state){
  const raw=nativeArguments({parameters:model.fields},state,{persistentSequences:true});
  return new Map(model.fields.map((f,i)=>["s"+i,raw.get(f.name)]));
}
function view(model,env,prefix="s"){
  return encoded(model.fields.map((f,i)=>[f.name,env.get(prefix+i)]));
}
function violations(expressions,env,kind,evaluate=e=>evaluateNative(e,env)){
  return expressions.flatMap((e,i)=>evaluate(e)?[]:[{kind,index:i+1}]);
}
// current has already passed all invariants. An operation can change only its
// write slots, so an invariant disjoint from those slots remains true.
function transitionValues(model,current,operation,args,stats,verified,render=view,known=0n){
  const plan=plans.get(model).runtime.get(operation);
  if(!plan)fail("unknown operation "+operation);
  const {op,updates,relevant}=plan;
  const values=nativeArguments(op,args,{persistentSequences:true}),argumentsMap=new Map(op.parameters.map((p,i)=>["a"+i,values.get(p.name)]));
  const input={get:name=>argumentsMap.has(name)?argumentsMap.get(name):current.get(name)};
  // One demand cache covers local bindings, admission, final writes and
  // postconditions. The after-state coordinates are first observed only
  // once the complete simultaneous patch has been established.
  let patch;
  const next={get:name=>patch.has(name)?patch.get(name):current.get(name)};
  const output={get:name=>name.startsWith("n")?next.get("s"+name.slice(1)):input.get(name)};
  const localMetrics=plan.definitions&&stats?{}:undefined;
  const evaluate=plan.definitions?createNativeBoundGraphEvaluator(output,plan.definitions,localMetrics,plans.get(model).functions):undefined;
  const {blocked,known:admitted}=admitStateGuards(op,plan.guardEvidence,input,known,stats,evaluate);
  if(blocked.length)return {status:"rejected",reason:"precondition",before:render(model,current),violations:blocked};
  // Every RHS sees the old state. Only after validating the complete patch
  // may the caller install it into its transaction-local mutable state.
  patch=new Map(updates.map(u=>{
    const value=evaluate?evaluate(u.expression):evaluateNative(u.expression,input);
    return [u.slot,Array.isArray(value)?persistentNativeSequence(value):value];
  }));
  // Only an internally minted proof plan may discharge runtime obligations.
  // Admission checks run unless established by exact facts of the current state.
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
    ...violations(op.ensures,output,"postcondition",evaluate)
  ];
  if(localMetrics)stats.localEvaluations=(stats.localEvaluations??0)+(localMetrics.bindingEvaluations??0);
  if(issues.length)return {status:"rejected",reason:"guarantee",before:render(model,current),proposed:render(model,next),violations:issues};
  return {status:"ok",patch,effects:op.effects,facts:transportStateFacts(plan.guardEvidence,admitted)};
}
function install(current,patch){for(const [slot,value] of patch)current.set(slot,value);}
function retainAdmissible(model,state,values,facts=plans.get(model).guardEvidence?.initial??0n){
  Object.freeze(state);
  admissibleStates.set(state,{model,values:new Map(values),facts});
  return state;
}
// Only actual validation or successful transition can mint this provenance.
// A caller-created frozen object or a serialized claim carries no evidence.
export function establishNativeState(input,state){
  const model=compileNativeState(input),initial=initialTransition(model,state,true);
  if(initial.status!=="ok")fail("initial state violates invariants");
  const canonical=retainAdmissible(model,view(model,initial.current),initial.current,initial.facts);
  return {modelHash:model.modelHash,stateHash:hashObject([model.modelHash,canonical]),state:canonical};
}
function initialTransition(model,state,retainState=false){
  const evidence=retainState?admissibleStates.get(state):undefined;
  if(evidence?.model===model)
    return {status:"ok",current:new Map(evidence.values),before:state,initialChecks:0,initialReused:model.invariants.length,facts:evidence.facts};
  const current=initialValues(model,state),before=view(model,current);
  const issues=violations(model.invariants,current,"initial-invariant");
  return issues.length?{status:"rejected",reason:"initial-invariant",before,violations:issues}:
    {status:"ok",current,before,initialChecks:model.invariants.length,initialReused:0,facts:plans.get(model).guardEvidence?.initial??0n};
}
function finish(model,before,next,effects,retainState=false,facts){
  const after=view(model,next);
  const changed=model.fields.filter(f=>!nativeEqual(before[f.name],after[f.name])).map(f=>({field:f.name,before:before[f.name],after:after[f.name]}));
  if(retainState)retainAdmissible(model,after,next,facts);
  return {status:"ok",before,after,changed,effects};
}
function transition(model,state,operation,args,verified,retainState=false){
  const initial=initialTransition(model,state,retainState);
  if(initial.status!=="ok")return initial;
  const result=transitionValues(model,initial.current,operation,args,undefined,verified,view,initial.facts);
  if(result.status!=="ok")return result;
  install(initial.current,result.patch);
  return finish(model,initial.before,initial.current,result.effects,retainState,result.facts);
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
  return executeStateSteps(model,input,initial,steps,(before,current,effects,facts)=>finish(model,before,current,effects,retainState,facts),view);
}
function executeStateSteps(model,input,initial,steps,finishState,render){
  const current=initial.current;
  const reads=new Set(),writes=new Set();
  const verified=verifiedPlans.get(input);
  const stats={invariantsEvaluated:initial.initialChecks,invariantsReused:initial.initialReused,invariantsProven:0,postconditionsEvaluated:0,postconditionsProven:0,assignmentEvaluations:0,
    preconditionsEvaluated:0,preconditionsReused:0,preconditionAtomsReused:0};
  let facts=initial.facts??0n;
  for(let i=0;i<steps.length;i++){
    const step=steps[i],result=transitionValues(model,current,step.operation,step.arguments,stats,verified,render,facts);
    if(result.status!=="ok")return {status:"rejected",reason:result.reason,before:initial.before,
      failedStep:i+1,operation:step.operation,failedTransition:result,violations:result.violations};
    install(current,result.patch);facts=result.facts;
    for(const field of result.effects.reads)reads.add(field);
    for(const field of result.effects.writes)writes.add(field);
  }
  const names=model.fields.map(f=>f.name);
  return {...finishState(initial.before,current,{reads:names.filter(n=>reads.has(n)),writes:names.filter(n=>writes.has(n))},facts),
    stepsApplied:steps.length,execution:stats};
}
// The durable tree adapter uses the very same transition evaluator and
// proof evidence. Its private typed-state capability postpones wire encoding
// until an explicit public value is requested. The loader is an internal
// immutable value source; external JSON arguments still undergo admission.
const typedStates=new WeakMap();
const typedView=(model,env)=>Object.freeze(Object.fromEntries(model.fields.map((f,i)=>[f.name,env.get("s"+i)])));
function retainTyped(model,current,facts=plans.get(model).guardEvidence?.initial??0n){
  const state=typedView(model,current);typedStates.set(state,{model,values:new Map(current),facts});return state;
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
  const initial={current:new Map(evidence.values),before:state,initialChecks:0,initialReused:model.invariants.length,facts:evidence.facts};
  return executeStateSteps(model,input,initial,steps,(before,current,effects,facts)=>{
    const after=retainTyped(model,current,facts);
    const changed=model.fields.filter(f=>!nativeEqual(before[f.name],after[f.name])).map(f=>({field:f.name,before:before[f.name],after:after[f.name]}));
    return {status:"ok",before,after,changed,effects};
  },typedView);
}

// A wave contains only operations with no write/read or write/write hazard.
// Reads by invariants unaffected by a patch have already been discharged by
// the initial invariant check. Edges preserve every conflicting pair's order.
// This is a scheduling analysis, not a claim that workers have been launched.
// Bind grants to the same dependencies that drive the state scheduler.
export function compileNativeStateAuthority(input,grant){
  const model=compileNativeState(input),runtime=plans.get(model).runtime;
  return compileEffectAuthority(model.fields.map(f=>f.name),model.operations.map(op=>{
    const {reads,writes}=runtime.get(op.name);
    return {name:op.name,effects:{reads,writes}};
  }),grant);
}
// Positive receipt projection is shared by application and state transports.
export function projectNativeStateReceipt(authority,result,{canReadView=()=>false}={}){
  if(authority.descriptor.fullRead)return result;
  const select=(value,allowed)=>Object.fromEntries(Object.entries(value).filter(([name])=>allowed(name)));
  const visible={},object=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
  for(const key of ["modelHash","contractHash","status","reason","revision","failedStep","operation"])
    if(own(result,key))visible[key]=result[key];
  for(const key of ["state","before","after","proposed"])
    if(object(result[key]))visible[key]=select(result[key],authority.canRead);
  for(const key of ["views","viewChanges"])
    if(object(result[key]))visible[key]=select(result[key],canReadView);
  if(result.changed)visible.changed=result.changed.filter(c=>authority.canRead(c.field)).map(c=>({field:c.field,before:c.before,after:c.after}));
  if(result.violations)visible.violations=result.violations.map(v=>({kind:v.kind,index:v.index}));
  if(result.failedTransition)visible.failedTransition=projectNativeStateReceipt(authority,result.failedTransition,{canReadView});
  return visible;
}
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
    dependencyDepth:evidence.dependencyDepth,method:"static read/write hazards including affected invariants and declared postconditions",
    guardEvidence:stateGuardChain(runtime,plans.get(model).guardEvidence?.initial??0n,steps)};
}
export function prepareNativeStateRequest(input,state,request,{retainState=false}={}){
  if(own(request,"steps")){
    if(own(request,"operation")||own(request,"arguments"))fail("supply an operation or transaction, not both");
    return batchNativeState(input,state,request.steps,{retainState});
  }
  return transition(compileNativeState(input),state,request.operation,request.arguments,verifiedPlans.get(input),retainState);
}
// Feasibility is a product of disjoint invariant domains. Complete a
// local witness with admitted values from omitted independent domains.
// Ordinary state transitions and evolution use the same completion.
function stateScopeWitnessCompletion(model,verifier,program,domains){
  const plan=plans.get(model),defaults=new Map(),witnesses=new Map();
  const defaultAt=i=>{
    if(!defaults.has(i)){
      const f=model.fields[i];
      defaults.set(i,plan.defaults.has(f.name)?plan.defaults.get(f.name):encodeNativeValue(defaultProofValue(f.type)));
    }
    return defaults.get(i);
  };
  async function domainWitness(i){
    if(witnesses.has(i))return witnesses.get(i);
    const d=domains[i],parameters=d.slots.map(s=>({name:"s"+s,type:model.fields[s].type}));
    function admitted(values){
      const env=nativeArguments({parameters},values);
      return d.terms.every(j=>evaluateNative(model.invariants[j],env));
    }
    let values=Object.fromEntries(d.slots.map(s=>["s"+s,defaultAt(s)]));
    if(!admitted(values)){
      const evidence=await verifier.certificate(program,d.name),witness=evidence.certificate?.domainWitness;
      if(evidence.status!=="available"||!witness)return;
      values=Object.fromEntries(d.slots.map((s,j)=>["s"+s,witness["$"+j]]));
      if(Object.values(values).some(v=>v===undefined)||!admitted(values))return;
    }
    witnesses.set(i,values);return values;
  }
  return async(scope,argumentsMap)=>{
    const a={...argumentsMap},used=new Set(scope.domains);
    for(let j=0;j<domains.length;j++)if(!used.has(j)){
      const values=await domainWitness(j);
      if(!values)return;
      Object.assign(a,values);
    }
    for(let j=0;j<model.fields.length;j++)if(!own(a,"s"+j))a["s"+j]=defaultAt(j);
    return a;
  };
}
async function checkNativeStateScopes(model,verifier){
  const plan=plans.get(model),proofScopes=plan.proofScopes??=compileNativeStateProofScopes(
    model.fields,model.invariants,model.operations,model.functions??[]),
    {program,domains,scopes,summary,projected}=proofScopes,
    scoped=await verifier.checkProgram(program),domainResults=scoped.functions.slice(0,domains.length),
    reports=domains.map((d,i)=>({fields:d.slots.map(s=>model.fields[s].name),invariantCount:d.terms.length,
      status:domainResults[i].status,proofHash:domainResults[i].proofHash}));
  const metrics={...summary,domains:reports,scopedChecked:scoped.checked,scopedReused:scoped.reused};
  async function fallback(reason){
    const full=proofScopes.full(),report=await verifier.checkProgram(full.program);
    for(const key of ["checked","reused","nativeChecked","externalChecked","nativeUndecided"])
      report[key]=(report[key]??0)+(scoped[key]??0);
    return {report,stateSpace:report.functions[0].status,functions:report.functions.slice(1,model.operations.length+1),
      projected:full.projected,metrics:{...metrics,fallback:reason,denseMaterialized:true}};
  }
  if(domainResults.some(r=>r.status!=="proven"))return fallback("global-domain-not-established");
  const expanded=new Map(),complete=stateScopeWitnessCompletion(model,verifier,program,domains),
    functions=scoped.functions.slice(domains.length,domains.length+model.operations.length);
  for(let i=0;i<functions.length;i++){
    const witness=functions[i].counterexample;
    if(!witness)continue;
    const scope=scopes[i],a=await complete(scope,witness.arguments),included=new Set(scope.slots);
    if(!a)return fallback("independent-witness-not-available");
    for(let j=0;j<model.fields.length;j++)if(!included.has(j))a["n"+j]=a["s"+j];
    expanded.set(i,{...witness,arguments:a,failedPostconditions:witness.failedPostconditions.map(j=>scope.postIndices[j-1]).sort((a,b)=>a-b)});
  }
  return {report:scoped,stateSpace:"proven",functions,scopes,expanded,projected,metrics:{...metrics,denseMaterialized:false}};
}
export async function verifyNativeState(input,options){
  const model=compileNativeState(input),verifier=await createNativeVerifier(options);
  let checked;
  try{checked=await checkNativeStateScopes(model,verifier);}finally{await verifier.close();}
  const {report,stateSpace,functions,scopes,expanded,metrics,projected:projections}=checked;
  const operations=model.operations.map((op,i)=>{
    const f=functions[i],witness=expanded?.get(i)??f.counterexample;
    let counterexample;
    if(witness){
      const a=witness.arguments;
      const before=Object.fromEntries(model.fields.map((field,j)=>[field.name,a["s"+j]]));
      const args=Object.fromEntries(op.parameters.map((p,j)=>[p.name,a["a"+j]]));
      const projected=projections.has(op.name);
      const actual=transition(model,before,op.name,args);
      const after=projected?actual.proposed:Object.fromEntries(model.fields.map((field,j)=>[field.name,a["n"+j]]));
      const failed=actual.violations?.map(v=>v.kind==="invariant"?v.index:model.invariants.length+v.index);
      if(actual.reason!=="guarantee"||!projected&&hashObject(actual.proposed)!==hashObject(after)||
        hashObject(failed)!==hashObject(witness.failedPostconditions))
        fail("transition witness disagrees with runtime semantics");
      counterexample={before,arguments:args,after,violations:actual.violations};
    }
    const scope=scopes?.[i];
    return {name:op.name,status:f.status,proofHash:f.proofHash,effects:op.effects,
      ...(scope?{proofScope:{fields:scope.slots.map(s=>model.fields[s].name),
        invariantCount:scope.terms.length,parameters:scope.parameters,fullParameters:scope.fullParameters}}:{}),
      ...(projections.has(op.name)?{relationProjection:"deterministic"}:{}),
      ...Object.fromEntries(["proofMethod","domainCells","examinedCells","admittedCells","derivedCoordinates","unobservedCoordinates","projectedProducts","projectedCoordinates","scaledObservations"].filter(k=>f[k]!==undefined).map(k=>[k,f[k]])),
      ...(counterexample?{counterexample}:{}),...(f.reason?{reason:f.reason}:{})};
  });
  const statuses=[stateSpace,...operations.map(o=>o.status)],status=statuses.some(s=>s==="failed"||s==="unreachable")?"failed":
    statuses.includes("unknown")?"unknown":statuses.includes("unchecked")?"unchecked":"proven";
  return {schema:"gs-code/native-state-proof-v1",modelHash:model.modelHash,status,
    stateSpace,proofScopes:metrics,checked:report.checked,reused:report.reused,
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
  const model=compileNativeState(input),env=initialValues(model,nativeStateInitial(model,initial));
  if(violations(model.invariants,env,"initial-invariant").length)fail("initial state violates invariants");
  const execution=verifiedPlans.has(input)?input:model;
  let state=retainAdmissible(model,view(model,env),env),revision=0;
  const snapshot=()=>({modelHash:model.modelHash,revision,stateHash:hashObject([model.modelHash,state]),state:structuredClone(state)});
  const prepare=request=>{
    if(request.expectedRevision!==revision)throw new NativeStateConflictError("GS state stale revision; current="+revision);
    if(request.expectedStateHash!==undefined&&request.expectedStateHash!==snapshot().stateHash)throw new NativeStateConflictError("GS state stale state fingerprint");
    return prepareNativeStateRequest(execution,state,request,{retainState:true});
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

// --- Merged from src/native-state.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// MCP is a transport adapter over the same verified state transition engine.

const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const obj=z.looseObject({});
const request={
  expectedRevision:z.number().int().min(0),
  expectedStateHash:z.string().regex(/^[a-f0-9]{64}$/).optional(),
  operation:z.string().min(1).optional(),arguments:obj.optional(),
  steps:z.array(z.strictObject({operation:z.string().min(1),arguments:obj})).min(1).optional()
};
function stateContext(model,store,options){
  const execution=nativeStateExecutionInfo(options.execution)&&options.execution.model===model?options.execution:undefined;
  const authority=options.grant===undefined?undefined:compileNativeStateAuthority(execution??model,options.grant);
  const scoped=authority&&!authority.descriptor.fullRead;
  const receipt=result=>authority?projectNativeStateReceipt(authority,result):result;
  function admit(args){
    authority?.admit((args.steps??[args]).map(step=>step.operation));
    if(scoped&&args.expectedStateHash!==undefined)throw new Error("Scoped receipts use a revision rather than a whole-state fingerprint");
  }
  return {model,store,execution,authority,scoped,receipt,admit};
}
export function createNativeStateMcpServer(model,store,options={}){
  const fixed={...stateContext(model,store,options),composition:options.composition};
  const run=fn=>args=>options.withState?
    options.withState(current=>fn({...stateContext(current.model,current.store,{...options,execution:current.execution}),
      applicationVersion:current.applicationVersion,composition:current.composition},args)):fn(fixed,args);
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-state",version,mode:"state",
    instructions:"Describe the typed state and operation effects with gs_state_describe. Verify declared guarantees for all admissible inputs with gs_state_check. Use gs_state_snapshot to obtain an exact revision, preview an operation or ordered transaction without mutation with gs_state_preview, and apply it atomically with gs_state_apply. Supply operation and arguments for a single operation, or steps for a transaction. Rejected transitions leave runtime state unchanged."
  });
  register("gs_state_describe","Describe state fields, declared operation effects and compiled verification coverage.",{},run(ctx=>({
    ...describeNativeState(ctx.execution??ctx.model),...(ctx.authority?{access:ctx.authority.descriptor}:{}),
    ...(ctx.applicationVersion?{applicationVersion:ctx.applicationVersion}:{}),
    ...(ctx.composition?{composition:ctx.composition}:{})})));
  if(!fixed.scoped)register("gs_state_check","Verify invariant preservation and declared transition guarantees.",{},run(ctx=>{
    if(ctx.scoped)throw new Error("Observation is outside the supplied authority");
    return ctx.execution?structuredClone(ctx.execution.proof):verifyNativeState(ctx.model,options);
  }));
  register("gs_state_plan","Derive independent operation waves without executing or mutating state.",{steps:z.array(z.strictObject({operation:z.string().min(1),arguments:obj})).min(1)},run((ctx,args)=>{ctx.admit(args);return planNativeStateBatch(ctx.model,args.steps);}));
  register("gs_state_snapshot","Read the current durable state and revision.",{},run(ctx=>ctx.receipt(ctx.store.snapshot())));
  register("gs_state_preview","Calculate a transition or ordered transaction without changing durable state.",request,run((ctx,args)=>{ctx.admit(args);return ctx.receipt(ctx.store.preview(args));}));
  register("gs_state_apply","Apply a transition or ordered transaction to the expected revision atomically.",request,run((ctx,args)=>{ctx.admit(args);return ctx.receipt(ctx.store.apply(args));}),true);
  if(store.checkpoint&&!fixed.scoped)register("gs_state_checkpoint","Persist a recovery checkpoint at the current durable revision.",{},run(ctx=>{
    if(ctx.scoped)throw new Error("Observation is outside the supplied authority");return ctx.store.checkpoint();
  }),true);
  if(options.research)registerEvolutionTools(register,options.research);
  return finish();
}
const hasPublication=directory=>existsSync(path.join(directory,"versions","commits","0000000000000000.json"));
async function openStateContext(source,storePath,backend,proofCacheDir,activation){
  const {compileNativeApplicationModel}=await import("./native-projection.mjs");
  const compiled=compileNativeApplicationModel(source);
  const execution=await compileVerifiedNativeState(compiled.state,{proofCacheDir,proofSpace:proofCacheDir===undefined});
  const model=execution.model,store=openNativeStateStore(storePath,execution,{backend});
  try{
    if(activation){
      // A selector names an already established state; never initialize a
      // missing or substituted generation from source defaults.
      const pin=store.currentIdentity();
      if(pin.modelHash!==activation.modelHash||store.genesisHash()!==activation.genesisHash||
        pin.stateIdentity!==activation.stateIdentity||pin.revision<activation.revision||
        pin.revision===activation.revision&&pin.stateHash!==activation.stateHash)
        throw new Error("Published application state identity mismatch");
    }else{
      const seed=nativeStateInitial(model);
      if(seed===undefined)store.snapshot();else store.ensureInitialized(seed);
    }
    return {model,store,execution,storePath,composition:compiled.composition};
  }catch(error){store.close();throw error;}
}
// A long-lived state MCP session follows the application selector, including
// adoption of a formerly standalone tree. Tool names and request envelopes
// remain unchanged. The durable writer gate resolves races with publication.
async function followTreeState({modelPath,storePath,proofCacheDir}){
  const root=path.resolve(storePath);
  let publication,active,closed=false,tail=Promise.resolve();
  function assertOpen(){if(closed)throw new Error("Native state session closed");}
  async function refresh(){
    for(;;){
      assertOpen();
      if(!publication&&hasPublication(root))publication=openApplicationPublication(root);
      if(!publication){
        if(!active)active=await openStateContext(readNativeApplicationSource(modelPath),root,"tree",proofCacheDir);
        assertOpen();return active;
      }
      const selected=publication.current(),record=selected.record,a=record.activation;
      if(active?.storePath!==selected.storePath||active.model.modelHash!==a.modelHash||
        active.store.genesisHash()!==a.genesisHash){
        const candidate=await openStateContext(record.source,selected.storePath,"tree",proofCacheDir,a);
        if(closed){candidate.store.close();assertOpen();}
        const latest=publication.current().record;
        if(latest.generation!==record.generation||latest.activation.genesisHash!==a.genesisHash){
          candidate.store.close();continue;
        }
        active?.store.close();active=candidate;
      }
      if(active.applicationSourceHash!==record.sourceHash){
        const {compileNativeApplicationModel}=await import("./native-projection.mjs");
        // A state-equivalent publication may still change component
        // aliases or views. Refresh metadata without reopening the store.
        const linked=compileNativeApplicationModel(record.source);
        if(linked.state.modelHash!==active.model.modelHash)throw new Error("Published state descriptor mismatch");
        active.composition=linked.composition;active.applicationSourceHash=record.sourceHash;
      }
      active.applicationVersion={id:record.id,version:selected.version,generation:record.generation};
      return active;
    }
  }
  const initial=await refresh();
  return {initial,withState(run){
    const result=tail.then(async()=>run(await refresh()));
    tail=result.catch(()=>{});return result;
  },close(){if(!closed){closed=true;active?.store.close();}}};
}
export async function serveNativeState({modelPath,storePath,stateBackend,proofCacheDir,evolutionStore,catalog}){
  const research=await openConfiguredEvolution({evolutionStore,catalog});
  const follows=stateBackend==="tree"||stateBackend===undefined&&hasPublication(storePath);
  const follower=follows?await followTreeState({modelPath,storePath,proofCacheDir}):undefined;
  const {model,store,execution,composition}=follower?.initial??await openStateContext(readNativeApplicationSource(modelPath),storePath,stateBackend,proofCacheDir);
  const close=()=>follower?follower.close():store.close();
  process.stdin.once("end",close);
  process.stdin.once("close",close);
  return serveStdio(()=>createNativeStateMcpServer(model,store,{proofCacheDir,execution,research,composition,withState:follower?.withState}));
}

// --- Merged from src/native-state.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Ordered resource effects are shared by physical invocations and state
// transactions. Only exact resource identities enter this kernel; a caller
// with uncertain aliasing must conservatively supply a common identity.
const _r12g1_fail=reason=>{throw new Error("GS effect schedule: "+reason);};
function normalize(effects){
  if(!Array.isArray(effects))_r12g1_fail("expected effect sequence");
  return Array.from(effects,e=>{
    if(!e||!Array.isArray(e.reads)||!Array.isArray(e.writes))_r12g1_fail("invalid resource effects");
    const keys=xs=>[...new Set(Array.from(xs,x=>{
      if(typeof x!=="string"||!x.length)_r12g1_fail("invalid resource identity");
      return x;
    }))].sort();
    return {reads:keys(e.reads),writes:keys(e.writes)};
  });
}
// Authority and ordering consume the same exact compiler-derived resources.
export class NativeEffectAuthorityError extends Error {
  constructor(){super("Operation or observation is outside the supplied authority");this.code="access-denied";}
}
export function compileEffectAuthority(resources,actions,grant){
  if(!grant||typeof grant!=="object"||Array.isArray(grant)||
    Object.keys(grant).some(k=>!["read","write","operations"].includes(k)))_r12g1_fail("invalid authority grant");
  if(!Array.isArray(resources)||Array.from(resources).some(k=>typeof k!=="string"||!k)||
    !Array.isArray(actions))_r12g1_fail("invalid authority resources");
  const universe=new Set(resources);
  if(universe.size!==resources.length)_r12g1_fail("duplicate authority resource");
  const names=new Set(Array.from(actions,a=>a?.name));
  if(names.size!==actions.length||[...names].some(k=>typeof k!=="string"||!k))_r12g1_fail("invalid authority actions");
  function select(value,domain,label){
    if(value==="*")return new Set(domain);
    if(!Array.isArray(value)||Array.from(value).some(k=>!domain.has(k)))_r12g1_fail("invalid "+label+" authority");
    return new Set(value);
  }
  const choice=(name,fallback)=>Object.hasOwn(grant,name)?grant[name]:fallback;
  const reads=select(choice("read",[]),universe,"read"),writes=select(choice("write",[]),universe,"write");
  const requested=select(choice("operations","*"),names,"operation"),allowed=new Set();
  const effects=normalize(actions.map(a=>a.effects));
  for(let i=0;i<actions.length;i++){
    const {reads:r,writes:w}=effects[i];
    if([...r,...w].some(k=>!universe.has(k)))_r12g1_fail("unknown action resource");
    if(requested.has(actions[i].name)&&r.every(k=>reads.has(k))&&w.every(k=>writes.has(k)))allowed.add(actions[i].name);
  }
  const descriptor=Object.freeze({read:Object.freeze([...universe].filter(k=>reads.has(k))),
    write:Object.freeze([...universe].filter(k=>writes.has(k))),operations:Object.freeze([...allowed]),
    fullRead:reads.size===universe.size});
  return Object.freeze({descriptor,canRead:key=>reads.has(key),
    admit(operations){if(!Array.isArray(operations)||Array.from(operations).some(name=>!allowed.has(name)))throw new NativeEffectAuthorityError();}});
}

export function verifyEffectWaves(input,waves){
  const effects=normalize(input),assigned=Array(effects.length).fill(-1);
  if(!Array.isArray(waves))_r12g1_fail("invalid waves");
  for(let w=0;w<waves.length;w++){
    const wave=waves[w];
    if(!Array.isArray(wave)||!wave.length)_r12g1_fail("empty execution wave");
    for(const id of wave){
      if(!Number.isSafeInteger(id)||id<1||id>effects.length||assigned[id-1]!==-1)_r12g1_fail("invocation coverage");
      assigned[id-1]=w;
    }
  }
  if(assigned.some(w=>w<0))_r12g1_fail("invocation coverage");
  // Check the claimed order independently by inspecting each resource's
  // preceding frontier. A read/read pair has no ordering obligation.
  const frontier=new Map();let checks=0;
  effects.forEach((e,i)=>{
    const w=assigned[i];
    for(const key of e.reads){
      const old=frontier.get(key);if(old){checks++;if(old.write>=w)_r12g1_fail("read follows unordered write to "+key);}
    }
    for(const key of e.writes){
      const old=frontier.get(key);if(old){checks++;if(Math.max(old.write,old.read)>=w)_r12g1_fail("write follows unordered access to "+key);}
    }
    for(const key of e.reads){
      const old=frontier.get(key)??{write:-1,read:-1};old.read=Math.max(old.read,w);frontier.set(key,old);
    }
    for(const key of e.writes){
      const old=frontier.get(key)??{write:-1,read:-1};old.write=Math.max(old.write,w);frontier.set(key,old);
    }
  });
  return {status:"verified",proof:"ordered-resource-hazards-v1",invocations:effects.length,resources:frontier.size,
    frontierChecks:checks,dependencyDepth:waves.length,maxWidth:waves.reduce((n,w)=>Math.max(n,w.length),0),
    scheduleHash:hashObject({effects,waves})};
}
export function planEffectWaves(input){
  const effects=normalize(input),lastWriter=new Map(),lastReader=new Map(),waves=[];
  effects.forEach((e,i)=>{
    let w=0;
    for(const key of e.reads)w=Math.max(w,(lastWriter.get(key)??-1)+1);
    for(const key of e.writes)w=Math.max(w,(lastWriter.get(key)??-1)+1,(lastReader.get(key)??-1)+1);
    for(const key of e.reads)lastReader.set(key,Math.max(lastReader.get(key)??-1,w));
    for(const key of e.writes)lastWriter.set(key,w);
    (waves[w]??=[]).push(i+1);
  });
  return {waves,evidence:verifyEffectWaves(effects,waves)};
}

// Connected components of the conflict graph can execute without a
// barrier between successive calls. Read-only resources do not connect
// invocations; a resource with any writer connects all its users.
export function verifyEffectComponents(input,components){
  const effects=normalize(input),owner=Array(effects.length).fill(-1);
  if(!Array.isArray(components))_r12g1_fail("invalid components");
  for(let g=0;g<components.length;g++){
    const c=components[g];
    if(!Array.isArray(c)||!c.length)_r12g1_fail("empty component");
    let previous=0;
    for(const id of c){
      if(!Number.isSafeInteger(id)||id<=previous||id>effects.length||owner[id-1]!==-1)_r12g1_fail("component coverage or order");
      owner[id-1]=g;previous=id;
    }
  }
  if(owner.some(g=>g<0))_r12g1_fail("component coverage");
  const written=new Set(effects.flatMap(e=>e.writes)),resourceOwner=new Map();
  effects.forEach((e,i)=>{
    for(const key of [...e.reads,...e.writes])if(written.has(key)){
      if(resourceOwner.has(key)&&resourceOwner.get(key)!==owner[i])_r12g1_fail("conflicting components share "+key);
      resourceOwner.set(key,owner[i]);
    }
  });
  return {status:"verified",proof:"disjoint-conflict-components-v1",components:components.length,
    largestComponent:components.reduce((n,c)=>Math.max(n,c.length),0),resources:resourceOwner.size,
    componentHash:hashObject({effects,components})};
}
export function planEffectComponents(input){
  const effects=normalize(input),parent=effects.map((_,i)=>i),size=effects.map(()=>1),representative=new Map();
  const written=new Set(effects.flatMap(e=>e.writes));
  function root(x){while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;}
  function union(a,b){
    a=root(a);b=root(b);if(a===b)return;
    if(size[a]<size[b])[a,b]=[b,a];parent[b]=a;size[a]+=size[b];
  }
  effects.forEach((e,i)=>{
    for(const key of [...e.reads,...e.writes])if(written.has(key)){
      if(representative.has(key))union(i,representative.get(key));
      else representative.set(key,i);
    }
  });
  const groups=new Map();
  effects.forEach((_,i)=>{const r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(i+1);});
  const components=[...groups.values()];
  return {components,componentEvidence:verifyEffectComponents(effects,components)};
}

// --- Merged from src/native-state.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Independent state proof domains are a derived view of the existing
// deterministic relation. Coordinate incidence is exact, not a heuristic
// based on field names, runtime access statistics or authored modules.

const _r12g2_schema="gs-code/native-v0",_r12g2_truth={op:"literal",value:true};
const fn=(name,parameters,requires,ensures)=>({name,parameters,resultType:"bool",requires,ensures,body:_r12g2_truth});
const _r12g2_variable=name=>({op:"var",name}),_r12g2_equal=(a,b)=>({op:"eq",args:[a,b]});
const compare=(a,b)=>a<b?-1:a>b?1:0;
const _r12g2_params=(items,prefix)=>items.map((f,i)=>({name:prefix+i,type:f.type}));
const slotParams=(fields,slots,prefix)=>slots.map(i=>({name:prefix+i,type:fields[i].type}));
function rewrite(roots,bindings){
  return shareNativeExpressionRoots(mapNativeExpressionGraph(roots,(e,args)=>{
    if(e.op==="var")return bindings.get(e.name)??e;
    return args===undefined?e:{...e,args};
  }));
}
function coordinates(roots){
  const slots=new Set();
  mapNativeExpressionGraph(roots,e=>{
    if(e.op==="var"&&/^[sn][0-9]+$/.test(e.name))slots.add(Number(e.name.slice(1)));
  });
  return slots;
}
function conjunction(terms){
  let level=terms.length?terms:[_r12g2_truth];
  while(level.length>1){
    const next=[];
    for(let i=0;i<level.length;i+=2)next.push(i+1<level.length?{op:"and",args:[level[i],level[i+1]]}:level[i]);
    level=next;
  }
  return level[0];
}
export function stateExpressionInvokes(root){
  let invokes=false;
  mapNativeExpressionGraph([root],node=>{if(isNativeInvocation(node))invokes=true;});
  return invokes;
}
// Expose demanded scalar recurrence observations to the existing solver
// when the exact deterministic projection is economical. Only the chosen
// old-state coordinates are substituted; their original slot names remain
// available for witness reconstruction.
function deterministicProof(op,fields,slots,invariants){
  if(!op.locals?.some(l=>stateExpressionInvokes(l.expression))||!invariants.length&&!op.ensures.length)return;
  const values=new Map(),economical=roots=>{
    const s=nativeExpressionGraphStats(encodeNativeExpressionGraph(roots));
    return s.depth<=96&&s.expandedBytes<=131072;
  };
  for(const local of op.locals){
    const value=rewrite([local.expression],values)[0];
    if(!economical([value]))return;
    values.set(local.name,value);
  }
  const guards=rewrite(op.requires,values),updates=new Map(op.updates.map(u=>[u.field,u.expression])),
    postBindings=new Map(values),invariantBindings=new Map();
  for(const i of slots){
    const expression=rewrite([updates.get(fields[i].name)??{op:"var",name:"s"+i,type:fields[i].type}],values)[0];
    postBindings.set("n"+i,expression);invariantBindings.set("s"+i,expression);
  }
  const post=[...rewrite(invariants,invariantBindings),...rewrite(op.ensures,postBindings)],
    admitted=guards.length?conjunction(guards):{...truth,type:"bool"};
  const obligations=guards.length?post.map(e=>({op:"or",type:"bool",args:[{op:"not",type:"bool",args:[admitted]},e]})):post;
  if(!economical(obligations))return;
  return fn(op.proofName,[...slotParams(fields,slots,"s"),...params(op.parameters,"a")],invariants,obligations);
}
function transitionProof(op,fields,slots,invariants,hasGlobalInvariants){
  const direct=deterministicProof(op,fields,slots,invariants);
  if(direct)return {function:direct,deterministic:true};
  const afterBindings=new Map(slots.map(i=>["s"+i,{op:"var",name:"n"+i,type:fields[i].type}])),
    updates=new Map(op.updates.map(u=>[u.field,u.expression])),
    locals=op.locals??[],pure=[],computed=[];
  for(const l of locals)(stateExpressionInvokes(l.expression)?computed:pure).push(_r12g2_equal(_r12g2_variable(l.name),l.expression));
  const relation=slots.map(i=>_r12g2_equal(_r12g2_variable("n"+i),updates.get(fields[i].name)??_r12g2_variable("s"+i))),
    post=[...rewrite(invariants,afterBindings),...op.ensures],
    definition=computed.length?conjunction(computed):undefined;
  // Every omitted invariant has an unchanged frame. That is a genuine
  // preservation obligation even when no local predicate remains.
  if(!post.length&&hasGlobalInvariants)post.push(_r12g2_truth);
  const parameters=[...slotParams(fields,slots,"s"),...params(op.parameters,"a"),
    ...slotParams(fields,slots,"n"),...locals.map(l=>({name:l.name,type:l.type}))];
  return {function:fn(op.proofName,parameters,[...invariants,...pure,...op.requires,...relation],
    definition?post.map(e=>({op:"or",args:[{op:"not",args:[definition]},e]})):post),deterministic:false};
}
// The same invariant product serves ordinary transitions and evolution.
// Slot ordering is independent of declaration order in either model.
export function compileNativeInvariantDomains(fields,invariants,used=new Set()){
  const ordered=[...fields.keys()].sort((a,b)=>compare(fields[a].name,fields[b].name)),
    order=new Map(ordered.map((f,i)=>[f,i])),sort=indices=>[...indices].sort((a,b)=>order.get(a)-order.get(b)),
    incidence=invariants.map(e=>coordinates([e]));
  // Reuse the verified resource-component graph on invariant incidence.
  // These edges describe shared mathematical variables, not runtime writes.
  const groups=planEffectComponents(incidence.map(refs=>({reads:[],writes:[...refs].map(String)}))).components,
    domainOf=new Map(),domains=[];
  for(const group of groups){
    const indices=group.map(i=>i-1),slots=sort(new Set(indices.flatMap(i=>[...incidence[i]]))),
      names=new Map(slots.map((s,i)=>["s"+s,"s"+i]));
    const canonical=mapNativeExpressionGraph(indices.map(i=>invariants[i]),(e,args)=>{
      if(e.op==="var")return {...e,name:names.get(e.name)};
      return args===undefined?e:{...e,args};
    });
    const terms=indices.map((i,j)=>({i,key:nativeExpressionObjectHash(canonical[j])}))
      .sort((a,b)=>compare(a.key,b.key)||a.i-b.i).map(t=>t.i);
    domains.push({slots,terms,key:JSON.stringify(slots.map(i=>fields[i].name))});
  }
  // An empty conjunction is inhabited by the unique empty product.
  if(!domains.length)domains.push({slots:[],terms:[],key:"[]"});
  domains.sort((a,b)=>compare(a.key,b.key));
  const domainFunctions=domains.map((d,i)=>{
    let name="state_domain_"+i;
    while(used.has(name))name+="_";
    used.add(name);d.name=name;
    for(const slot of d.slots)domainOf.set(slot,i);
    return fn(name,slotParams(fields,d.slots,"s"),d.terms.map(j=>invariants[j]),[_r12g2_truth]);
  });
  function close(slots){
    const touched=new Set();
    // Close through the entire connected invariant component. A chain
    // of overlapping invariants cannot be split by a local write set.
    for(const slot of slots){const domain=domainOf.get(slot);if(domain!==undefined)touched.add(domain);}
    for(const domain of touched)for(const slot of domains[domain].slots)slots.add(slot);
    const selected=sort(slots),selectedDomains=[...touched].sort((a,b)=>a-b);
    return {slots:selected,domains:selectedDomains,terms:selectedDomains.flatMap(d=>domains[d].terms)};
  }
  return {domains,domainFunctions,close};
}
export function compileNativeStateProofScopes(fields,invariants,operations,helpers){
  const positions=new Map(fields.map((f,i)=>[f.name,i])),
    {domains,domainFunctions,close}=compileNativeInvariantDomains(fields,invariants,
      new Set(["state_space",...operations.map(o=>o.proofName),...helpers.map(f=>f.name)]));
  const scopes=operations.map(op=>{
    const slots=coordinates([...op.requires,...op.ensures,...op.updates.map(u=>u.expression),...(op.locals??[]).map(l=>l.expression)]);
    for(const update of op.updates)slots.add(positions.get(update.field));
    const {slots:selected,domains:selectedDomains,terms}=close(slots),
      postIndices=[...terms.map(j=>j+1),...op.ensures.map((_,j)=>invariants.length+j+1)],
      proof=transitionProof(op,fields,selected,terms.map(j=>invariants[j]),invariants.length>0);
    if(!postIndices.length&&invariants.length)postIndices.push(0);
    return {name:op.name,slots:selected,domains:selectedDomains,terms,postIndices,...proof,
      fullParameters:(proof.deterministic?fields.length:2*fields.length+(op.locals?.length??0))+op.parameters.length,
      parameters:proof.function.parameters.length};
  });
  const program=validateNativeProgram({_r12g2_schema,functions:[...domainFunctions,...scopes.map(s=>s.function),...helpers]}),
    projected=new Set(scopes.filter(s=>s.deterministic).map(s=>s.name));
  return {program,domains,scopes,projected,summary:{
    strategy:"independent-invariant-domains-v1",domainCount:domains.length,stateFields:fields.length,
    // Reference parameter count for the same relation representations
    // without independent coordinates removed. No dense program exists
    // unless a fallback actually asks for it.
    fullParameters:fields.length+scopes.reduce((n,s)=>n+s.fullParameters,0),
    scopedParameters:program.functions.slice(0,domains.length+operations.length).reduce((n,f)=>n+f.parameters.length,0)},
    full(){
      // The rare fallback is disposable verification work, not resident
      // metadata for every compiled state or retained application version.
      const slots=[...fields.keys()],transitions=operations.map(op=>transitionProof(op,fields,slots,invariants,invariants.length>0));
      return {program:validateNativeProgram({_r12g2_schema,functions:[
        fn("state_space",slotParams(fields,slots,"s"),invariants,[_r12g2_truth]),...transitions.map(t=>t.function),...helpers]}),
        projected:new Set(operations.filter((_,i)=>transitions[i].deterministic).map(o=>o.name))};
    }};
}

// A schema transformation is a simultaneous total substitution. An
// identical pulled-back target invariant is a source fact, not a new
// solver obligation. Otherwise prove only the source coordinates that
// its target fields actually observe, including connected invariants.
export function compileNativeEvolutionProofScopes(from,to,updates){
  const {domains,domainFunctions,close}=compileNativeInvariantDomains(from.fields,from.invariants),
    sourceFacts=new Map(),next=updates.map(u=>u.expression),
    values=new Map(next.map((e,i)=>["s"+i,e])),
    targetSlots=[...to.fields.keys()].sort((a,b)=>compare(to.fields[a].name,to.fields[b].name)),
    targetOrder=new Map(targetSlots.map((s,i)=>[s,i]));
  from.invariants.forEach((e,i)=>{
    const key=nativeExpressionObjectHash(e);
    if(!sourceFacts.has(key))sourceFacts.set(key,i);
  });
  const targets=to.invariants.map((predicate,index)=>{
    const fields=[...coordinates([predicate])].sort((a,b)=>targetOrder.get(a)-targetOrder.get(b)),
      expressions=fields.map(i=>next[i]),scope=close(coordinates(expressions)),
      [pulled]=rewrite([predicate],values),inherited=sourceFacts.get(nativeExpressionObjectHash(pulled));
    if(inherited!==undefined)return {index,fields,...scope,inherited};
    const name="evolution_invariant_"+index,
      afterBindings=new Map(fields.map(i=>["s"+i,{op:"var",name:"n"+i,type:to.fields[i].type}])),
      conclusion=rewrite([predicate],afterBindings)[0],
      parameters=[...slotParams(from.fields,scope.slots,"s"),...slotParams(to.fields,fields,"n")],
      relation=fields.map(i=>_r12g2_equal(_r12g2_variable("n"+i),next[i]));
    return {index,fields,...scope,name,function:fn(name,parameters,
      [...scope.terms.map(i=>from.invariants[i]),...relation],[conclusion])};
  });
  const obligations=targets.filter(t=>t.function),
    program=validateNativeProgram({_r12g2_schema,functions:[...domainFunctions,...obligations.map(t=>t.function)]});
  return {program,domains,targets,obligations,summary:{
    strategy:"independent-evolution-domains-v1",sourceFields:from.fields.length,targetFields:to.fields.length,
    sourceDomains:domains.length,targetInvariants:targets.length,inheritedInvariants:targets.length-obligations.length,
    transitionObligations:obligations.length,
    fullParameters:2*from.fields.length+to.fields.length,
    scopedParameters:program.functions.reduce((n,f)=>n+f.parameters.length,0)}};
}

// --- Merged from src/native-state.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Durable runtime state, separate from the source/program object store.
// Writes and revision publication share one SQLite transaction.

const require=createRequire(import.meta.url);
export function openNativeStateStore(path,input,{backend,treeLayout,publisher}={}){
  if(backend==="tree")return openNativeStateTree(path,input,{layout:treeLayout,publisher});
  if(selectNativeStorageBackend(path,backend)==="native")return openNativeStateJournal(path,input,{publisher});
  if(publisher!==undefined)throw new Error("Immutable publication applies to journal or tree state storage");
  const {DatabaseSync}=require("node:sqlite");
  const model=compileNativeState(input),db=new DatabaseSync(path);
  const execution=nativeStateExecutionInfo(input)?input:model;
  let closed=false,resident,transactionVersion;
  const metrics={loads:0,reused:0};
  try{
    db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS gs_state_head(
        id INTEGER PRIMARY KEY CHECK(id=1), format TEXT NOT NULL,
        model_hash TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>=0), state_hash TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS gs_state_fields(
        name TEXT PRIMARY KEY, value TEXT NOT NULL
      ) WITHOUT ROWID;
    `);
  }catch(error){db.close();throw error;}
  const header=db.prepare("SELECT format,model_hash AS modelHash,revision,state_hash AS stateHash FROM gs_state_head WHERE id=1");
  const values=db.prepare("SELECT name,value FROM gs_state_fields");
  const insertField=db.prepare("INSERT INTO gs_state_fields VALUES (?,?)");
  const updateField=db.prepare("UPDATE gs_state_fields SET value=? WHERE name=?");
  const insertHead=db.prepare("INSERT INTO gs_state_head VALUES (1,?,?,?,?)");
  const updateHead=db.prepare("UPDATE gs_state_head SET revision=?,state_hash=? WHERE id=1 AND revision=?");
  const format="gs-code/native-runtime-store-v1";
  const version=db.prepare("PRAGMA data_version");
  const immutable=snapshot=>Object.freeze(snapshot);
  function publish(snapshot){
    resident={version:transactionVersion,snapshot:immutable(snapshot)};
    return resident.snapshot;
  }
  function tx(write,fn){
    if(closed)throw new Error("Native state store closed");
    db.exec(write?"BEGIN IMMEDIATE":"BEGIN");
    const previous=resident;
    try{
      // Establish the SQLite read snapshot before recording its data_version.
      // An intervening external commit may conservatively cause a reload.
      const before=version.get().data_version;
      const h=header.get();
      const after=version.get().data_version;
      transactionVersion=before===after?after:undefined;
      const result=fn(h);db.exec("COMMIT");
      if(transactionVersion===undefined)resident=undefined;
      return result;
    }
    catch(error){resident=previous;db.exec("ROLLBACK");throw error;}
  }
  function read(h){
    if(!h)throw new Error("Native runtime state not initialized");
    if(h.format!==format||h.modelHash!==model.modelHash)throw new Error("Native runtime state model mismatch");
    if(!Number.isSafeInteger(h.revision)||h.revision<0)throw new Error("Invalid native runtime revision");
    const cached=resident?.snapshot;
    if(transactionVersion!==undefined&&resident?.version===transactionVersion&&cached&&
      cached.modelHash===h.modelHash&&cached.revision===h.revision&&cached.stateHash===h.stateHash){
      metrics.reused++;return cached;
    }
    metrics.loads++;
    const state=Object.fromEntries(values.all().map(r=>[r.name,JSON.parse(r.value)]));
    let checked;
    try{checked=establishNativeState(model,state);}
    catch(error){throw new Error("Native runtime state data invalid: "+error.message,{cause:error});}
    if(checked.stateHash!==h.stateHash||hashObject([model.modelHash,state])!==h.stateHash)
      throw new Error("Native runtime state fingerprint mismatch");
    return publish({modelHash:h.modelHash,revision:h.revision,stateHash:h.stateHash,state:checked.state});
  }
  function prepare(request,head){
    if(request.expectedRevision!==head.revision)throw new NativeStateConflictError("Stale native runtime revision; current="+head.revision);
    if(request.expectedStateHash!==undefined&&request.expectedStateHash!==head.stateHash)
      throw new NativeStateConflictError("Stale native runtime state fingerprint");
    return prepareNativeStateRequest(execution,head.state,request,{retainState:true});
  }
  function initialize(initial,ifAbsent=false){
    return tx(true,h=>{
      if(h){
        if(ifAbsent){const {modelHash,revision,stateHash}=read(h);return {modelHash,revision,stateHash};}
        throw new Error("Native runtime state already initialized");
      }
      const snapshot={...establishNativeState(model,initial),revision:0};
      for(const [name,value] of Object.entries(snapshot.state))insertField.run(name,JSON.stringify(value));
      insertHead.run(format,snapshot.modelHash,0,snapshot.stateHash);
      publish(snapshot);
      return ifAbsent?{modelHash:snapshot.modelHash,revision:0,stateHash:snapshot.stateHash}:structuredClone(snapshot);
    });
  }
  return {
    initialize:initial=>initialize(initial),
    ensureInitialized(initial){
      // An existing state is opened under a read transaction. Only a
      // missing genesis enters the atomic writer path, which rechecks it.
      const existing=tx(false,h=>{
        if(!h)return undefined;
        const {modelHash,revision,stateHash}=read(h);return {modelHash,revision,stateHash};
      });
      return existing??initialize(initial,true);
    },
    residentSnapshot(){return tx(false,read);},
    snapshot(){return tx(false,h=>structuredClone(read(h)));},
    storageMetrics:()=>({...metrics}),
    preview(request){return tx(false,h=>{
      const head=read(h);return structuredClone({revision:head.revision,...prepare(request,head)});
    });},
    apply(request,options={}){
      return tx(true,h=>{
        const head=read(h),result=prepare(request,head);
        if(result.status!=="ok")return structuredClone({revision:head.revision,...result,writtenFields:0});
        const revision=head.revision+1;
        if(!Number.isSafeInteger(revision))throw new Error("Native runtime revision exhausted");
        const stateHash=hashObject([model.modelHash,result.after]);
        for(const item of result.changed){
          if(updateField.run(JSON.stringify(item.after),item.field).changes!==1)throw new Error("Missing native state field "+item.field);
        }
        if(updateHead.run(revision,stateHash,head.revision).changes!==1)throw new Error("Concurrent native runtime revision");
        publish({modelHash:model.modelHash,revision,stateHash,state:result.after});
        const receipt={status:"applied",modelHash:model.modelHash,revision,stateHash,state:result.after,
          changed:result.changed,effects:result.effects,writtenFields:result.changed.length,
          ...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:result.execution}:{})};
        return options.resident?receipt:structuredClone(receipt);
      });
    },
    close(){if(!closed){closed=true;resident=undefined;db.close();}}
  };
}


function migrationPaths(source,destination){
  const sourcePath=realpathSync(source),targetPath=path.resolve(destination);
  let targetReal;
  try{targetReal=realpathSync(targetPath);}catch(error){if(error.code!=="ENOENT")throw error;}
  if(sourcePath===targetPath||sourcePath===targetReal)throw new Error("Migration requires a separate destination");
  return {sourcePath,targetPath};
}
// Prepare an evolved instance at a separate destination. The source
// stays authoritative at its own revisions; this operation never switches
// a running service or asserts that later source updates were copied.
export async function prepareNativeStateStoreEvolution(oldModel,newModel,{mapping={},...proofOptions}={}){
  const {compileNativeApplicationModel}=await import("./native-projection.mjs");
  const fromModel=compileNativeApplicationModel(oldModel).state,toModel=compileNativeApplicationModel(newModel).state;
  const plan=compileNativeStateEvolution(fromModel,toModel,mapping);
  const proof=await verifyNativeStateEvolution(plan,proofOptions);
  return Object.freeze({plan,proof,stage:(source,destination,options)=>
    stagePreparedStateEvolution(source,destination,fromModel,toModel,plan,proof,options)});
}
export async function evolveNativeStateStore(source,destination,oldModel,newModel,{
  mapping={},sourceBackend,backend="tree",expectedRevision,expectedStateHash,preview=false,...proofOptions
}={}){
  const prepared=await prepareNativeStateStoreEvolution(oldModel,newModel,{mapping,...proofOptions});
  return prepared.stage(source,destination,{sourceBackend,backend,expectedRevision,expectedStateHash,preview});
}
function stagePreparedStateEvolution(source,destination,fromModel,toModel,plan,proof,{
  sourceBackend,backend="tree",expectedRevision,expectedStateHash,preview=false,metadataOnly=false
}={}){
  if(!["native","tree"].includes(backend))throw new Error("Unknown evolution destination backend");
  const {sourcePath,targetPath}=migrationPaths(source,destination);
  const from=openNativeStateStore(sourcePath,fromModel,{backend:sourceBackend});let to;
  try{
    if(metadataOnly&&!preview&&backend==="tree"&&from.prepareTypedEvolution){
      const token=from.prepareTypedEvolution(plan,{expectedRevision,expectedStateHash});
      try{
        to=openNativeStateStore(targetPath,toModel,{backend,treeLayout:token.pin.stateIdentity==="gs-code/native-state-tree-v1"?"ordinal":"anchored"});
        const {origin,reuse,execution,...target}=to.initializePreparedEvolution(token);
        return {schema:"gs-code/native-state-evolution-result-v1",origin,plan,proof,concreteAdmission:"validated",
          status:"staged",target,execution,...(reuse?{reuse}:{})};
      }finally{token.close();}
    }
    const pinned=from.snapshot();
    if(expectedRevision!==undefined&&expectedRevision!==pinned.revision)
      throw new NativeStateConflictError("Stale native state evolution revision; current="+pinned.revision);
    if(expectedStateHash!==undefined&&expectedStateHash!==pinned.stateHash)
      throw new NativeStateConflictError("Stale native state evolution fingerprint");
    const target={...evaluateNativeStateEvolution(plan,pinned.state),revision:pinned.revision+1};
    if(!Number.isSafeInteger(target.revision))throw new Error("Native runtime revision exhausted");
    const origin=nativeStateEvolutionOrigin(plan,pinned,target);
    const receipt={schema:"gs-code/native-state-evolution-result-v1",origin,plan,proof,concreteAdmission:"validated"};
    if(preview)return {...receipt,status:"preview",target};
    const treeLayout=pinned.stateIdentity==="gs-code/native-state-tree-v1"?"ordinal":undefined;
    to=openNativeStateStore(targetPath,toModel,{backend,treeLayout});
    let result,reuse;
    try{
      const token=backend==="tree"?from.prepareEvolutionReuse?.(plan,pinned):undefined;
      result=to.initializeEvolution(target,origin,token);
      // Reuse metrics describe this preparation, not its logical snapshot.
      if(result.reuse){({reuse,...result}=result);}
    }
    catch(error){
      // A repeated preparation may read the identical committed genesis.
      // An independently created or subsequently changed target is not
      // treated as the same prepared revision.
      if(!/already initialized/.test(error.message))throw error;
      result=to.snapshot();
      if(to.evolutionOrigin()?.id!==origin.id||result.revision!==target.revision||
        hashObject(result.state)!==hashObject(target.state))throw new Error("Destination state evolution differs from source");
    }
    return {...receipt,status:"staged",target:result,...(reuse?{reuse}:{})};
  }finally{try{to?.close();}finally{from.close();}}
}
// Legacy state stores retain only the latest state, not historical deltas.
// Preserve that exact revision and state fingerprint as the native genesis.
export function migrateNativeStateStore(source,destination,input,{backend="native"}={}){
  if(!["native","tree"].includes(backend))throw new Error("Unknown migration destination backend");
  const {sourcePath,targetPath}=migrationPaths(source,destination);
  const from=openNativeStateStore(sourcePath,input);let to;
  try{
    const snapshot=from.snapshot();
    to=openNativeStateStore(targetPath,input,{backend});
    let result;
    try{result=to.initializeSnapshot(snapshot);}
    catch(error){
      if(!/already initialized/.test(error.message))throw error;
      result=to.snapshot();
      if(result.revision!==snapshot.revision||result.modelHash!==snapshot.modelHash||
        (backend==="tree"?hashObject(result.state)!==hashObject(snapshot.state):result.stateHash!==snapshot.stateHash))
        throw new Error("Destination state differs from source");
    }
    return {status:"migrated",...result,...(backend==="tree"?{sourceStateHash:snapshot.stateHash}:{})};
  }finally{try{to?.close();}finally{from.close();}}
}

// --- Merged from src/native-state.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// State persistence uses the same atomic journal as program objects and
// relations. Recovery applies committed typed deltas, not operations.

const validRevision=n=>Number.isSafeInteger(n)&&n>=0;
const exists=file=>{try{return statSync(file);}catch(error){if(error.code==="ENOENT")return undefined;throw error;}};
const stale=revision=>new NativeStateConflictError("Stale native runtime revision; current="+revision);
// An immutable checkpoint token addresses only that published generation.
// If it has been retired, the read fails rather than switching revisions.
function checkpointFile(directory,token){
  if(!token||!validRevision(token.journalRevision)||typeof token.headHash!=="string")
    throw new Error("Invalid native state checkpoint token");
  return path.join(path.resolve(directory),"checkpoints",String(token.journalRevision).padStart(16,"0")+".json");
}
export function readNativeStateCheckpointRange(directory,token,{field,start,count}){
  return readNativeStatePageRange(checkpointFile(directory,token),token,field,start,count);
}
export function openNativeStateCheckpoint(directory,token,options){
  return openNativeStatePageSnapshot(checkpointFile(directory,token),token,options);
}
export function openNativeStateJournal(directory,input,{publisher}={}){
  const root=path.resolve(directory),model=compileNativeState(input);
  const execution=nativeStateExecutionInfo(input)?input:model;
  const fields=new Map(model.fields.map(f=>[f.name,f]));
  let journal,head,state,stateHash,originRevision=0,evolutionOrigin,closed=false,poisoned=false;
  function assertOpen(){
    if(closed)throw new Error("Native state store closed");
    if(poisoned)throw new Error("Native state store requires reopening");
  }
  function revision(){return originRevision+head.revision;}
  function checkSnapshot(snapshot){
    if(!snapshot||snapshot.modelHash!==model.modelHash||!validRevision(snapshot.revision))
      throw new Error("Native runtime state model mismatch or invalid revision");
    const checked=establishNativeState(model,snapshot.state);
    if(checked.stateHash!==snapshot.stateHash||hashObject([model.modelHash,snapshot.state])!==snapshot.stateHash)
      throw new Error("Native runtime state fingerprint mismatch");
    return {...checked,revision:snapshot.revision};
  }
  function attach(opened){
    journal=opened;
    const initial=checkSnapshot(journal.takeGenesisPayload());
    evolutionOrigin=journal.genesisOrigin?validateNativeStateEvolutionOrigin(journal.genesisOrigin(),
      model.modelHash,initial.revision,initial.stateHash):undefined;
    originRevision=initial.revision;head=journal.genesis;state=Object.freeze(initial.state);stateHash=initial.stateHash;
    const checkpoint=journal.latestCheckpoint();
    if(checkpoint){
      const restored=checkSnapshot(checkpoint.payload);
      if(restored.revision!==originRevision+checkpoint.head.revision)
        throw new Error("Native runtime checkpoint revision mismatch");
      head=checkpoint.head;state=Object.freeze(restored.state);stateHash=restored.stateHash;
    }
  }
  function replay(entry){
    const payload=entry.payload;
    if(!payload||payload.expectedRevision!==revision()||payload.beforeHash!==stateHash||
      !Array.isArray(payload.changed)||!validRevision(originRevision+entry.revision))
      throw new Error("Native runtime state journal base mismatch");
    const patch=new Map();
    for(const item of payload.changed){
      if(!item||!fields.has(item.field)||patch.has(item.field))
        throw new Error("Invalid native runtime delta");
      const field=fields.get(item.field),before=state[item.field];
      let canonical;
      if(Object.hasOwn(item,"valueDelta")){
        if(!nativeRecursiveDeltaType(field.type)||Object.keys(item).length!==2)throw new Error("Invalid native runtime value delta");
        canonical=applyNativeValueDelta(before,item.valueDelta,field.type);
      }else if(Object.hasOwn(item,"sequence")){
        if(!nativeSequenceElementType(field.type)||Object.keys(item).length!==2)throw new Error("Invalid native runtime sequence delta");
        // The base is already canonical. The shared codec checks every
        // insertion, so unchanged integers need no decode/encode roundtrip.
        if(field.type==="ints"){
          const base=knownNativeSequence(before)??persistentNativeSequence(before.map(BigInt));
          validateNativeSequenceDelta(base,item.sequence);
          const next=nativeSequenceSplices(base,item.sequence.edits.map(([at,remove,insert])=>({at,remove,insert:insert.map(BigInt)})));
          canonical=Object.freeze(encodeNativeValue(next));
        }else canonical=Object.freeze(applyNativeSequenceDelta(before,item.sequence,field.type));
      }else{
        if(!nativeEqual(before,item.before))throw new Error("Invalid native runtime delta");
        const typed=nativeArguments({parameters:[field]},{[item.field]:item.after}).get(item.field);
        canonical=Object.freeze(encodeNativeValue(typed));
        if(!nativeEqual(canonical,item.after))throw new Error("Invalid native runtime delta encoding");
      }
      if(nativeEqual(before,canonical))throw new Error("Invalid native runtime delta");
      patch.set(item.field,canonical);
    }
    const next={...state,...Object.fromEntries(patch)},hash=hashObject([model.modelHash,next]);
    if(hash!==payload.stateHash)throw new Error("Native runtime state fingerprint mismatch");
    state=Object.freeze(next);stateHash=hash;head=journal.cursor(entry);
  }
  function refresh(){
    assertOpen();
    try{
      if(!journal){
        if(!exists(path.join(root,"commits","0000000000000000.json")))return;
        attach(openNativeJournal(root,{kind:"runtime-state",identity:model.modelHash,publisher}));
      }
      let replayed=0;
      for(let entry=journal.next(head);entry;entry=journal.next(head)){replay(entry);replayed++;}
      if(replayed){
        // Validate the recovered boundary once, not each original operation.
        // The resident state's private admissibility evidence is then reused.
        const checked=establishNativeState(model,state);
        state=checked.state;
        journal.sync();
      }
    }catch(error){poisoned=true;throw error;}
  }
  function requireHead(){
    refresh();
    if(!head)throw new Error("Native runtime state not initialized");
  }
  function residentSnapshot(){
    return Object.freeze({modelHash:model.modelHash,revision:revision(),stateHash,state});
  }
  function snapshot(){return structuredClone(residentSnapshot());}
  function initializeSnapshot(initial,ifAbsent=false,origin){
    refresh();
    if(journal){
      if(ifAbsent)return {modelHash:model.modelHash,revision:revision(),stateHash};
      throw new Error("Native runtime state already initialized");
    }
    const seed=checkSnapshot(initial);
    const initialOrigin=origin===undefined?undefined:validateNativeStateEvolutionOrigin(origin,model.modelHash,seed.revision,seed.stateHash);
    try{attach(openNativeJournal(root,{kind:"runtime-state",identity:model.modelHash,initial:seed,publisher,adoptExistingInitial:ifAbsent,initialOrigin}));}
    catch(error){poisoned=true;throw error;}
    if(ifAbsent){refresh();return {modelHash:model.modelHash,revision:revision(),stateHash};}
    return snapshot();
  }
  function prepare(request){
    requireHead();
    if(request.expectedRevision!==revision())throw stale(revision());
    if(request.expectedStateHash!==undefined&&request.expectedStateHash!==stateHash)
      throw new NativeStateConflictError("Stale native runtime state fingerprint");
    return prepareNativeStateRequest(execution,state,request,{retainState:true});
  }
  // Keep initialization lazy, as in the existing adapter. A mismatched model
  // is rejected when the caller accesses the state, not when opening a handle.
  return {
    initialize(initial){return initializeSnapshot({...establishNativeState(model,initial),revision:0});},
    ensureInitialized(initial){
      refresh();if(journal)return {modelHash:model.modelHash,revision:revision(),stateHash};
      return initializeSnapshot({...establishNativeState(model,initial),revision:0},true);
    },
    initializeSnapshot:initial=>initializeSnapshot(initial),
    initializeEvolution(snapshot,origin){return initializeSnapshot(snapshot,false,origin);},
    evolutionOrigin(){requireHead();return evolutionOrigin;},
    residentSnapshot(){requireHead();return residentSnapshot();},
    snapshot(){requireHead();return snapshot();},
    preview(request){const result=prepare(request);return {revision:revision(),...result};},
    apply(request,{resident=false}={}){
      const result=prepare(request);
      if(result.status!=="ok")return {revision:revision(),...result,writtenFields:0};
      const nextRevision=revision()+1;
      if(!validRevision(nextRevision))throw new Error("Native runtime revision exhausted");
      const nextHash=hashObject([model.modelHash,result.after]);
      let entry;
      try{
        const changed=result.changed.map(item=>{
          const type=fields.get(item.field).type,recursive=nativeRecursiveDeltaType(type);
          const valueDelta=recursive?planNativeValueDelta(item.before,item.after,{journal:true,type}):null;
          const sequence=!valueDelta&&nativeSequenceElementType(type)?planNativeSequenceDelta(item.before,item.after,{journal:true,type}):null;
          return valueDelta?{field:item.field,valueDelta}:sequence?{field:item.field,sequence}:item;
        });
        entry=journal.append(head,{expectedRevision:revision(),beforeHash:stateHash,
          changed,stateHash:nextHash});
      }catch(error){
        if(error instanceof NativeJournalConflict){refresh();throw stale(revision());}
        poisoned=true;throw error;
      }
      head=journal.cursor(entry);state=Object.freeze(result.after);stateHash=nextHash;
      return {status:"applied",modelHash:model.modelHash,revision:nextRevision,stateHash,state:resident?state:structuredClone(state),
        changed:result.changed,effects:result.effects,writtenFields:result.changed.length,
        ...(result.stepsApplied!==undefined?{stepsApplied:result.stepsApplied,execution:result.execution}:{})};
    },
    checkpoint(){requireHead();return {...journal.checkpoint(head,snapshot()),revision:revision()};},
    close(){closed=true;state=undefined;head=undefined;journal=undefined;}
  };
}

// --- Merged from src/native-store.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Content-addressed native program storage with atomic revision publication.
// SQLite is a transactional object store, not the source language. Objects
// reference immutable children by hash and are shared across revisions.

const encode=value=>JSON.stringify(canonical(value));
const _r14_0_require=createRequire(import.meta.url);

// Existing SQLite files retain their adapter. A new directory store uses
// native immutable revision packs, with the same public program API.
export function openNativeStore(path,options={}){
  const {backend,reuseFunctions=true,autoCompact=true,indexCheckpoints,indexCheckpointMinRecords,indexCheckpointMaxRatio,shareProgramExpressions,objectPages,compactLocations,sharedIndexMinObjects,authenticatedIndexPages,authenticatedSourceMinBytes,programCacheBytes,resources}=options;
  const selected=selectNativeStorageBackend(path,backend);
  if(selected==="native")return openNativeProgramJournal(path,{reuseFunctions,autoCompact,indexCheckpoints,indexCheckpointMinRecords,indexCheckpointMaxRatio,shareProgramExpressions,objectPages,compactLocations,sharedIndexMinObjects,authenticatedIndexPages,authenticatedSourceMinBytes,programCacheBytes,resources});
  const {DatabaseSync}=_r14_0_require("node:sqlite");
  const db=new DatabaseSync(path);
  let closed=false;
  try{
    db.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS gs_native_meta (id INTEGER PRIMARY KEY CHECK(id=1), format TEXT NOT NULL);
      INSERT OR IGNORE INTO gs_native_meta VALUES (1,'gs-code/native-store-v1');
      CREATE TABLE IF NOT EXISTS gs_native_objects (
        hash TEXT PRIMARY KEY, body TEXT NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS gs_native_revisions (
        revision INTEGER PRIMARY KEY CHECK(revision>=0),
        parent INTEGER REFERENCES gs_native_revisions(revision),
        root TEXT NOT NULL REFERENCES gs_native_objects(hash),
        semantic_hash TEXT NOT NULL
      );
    `);
    if(db.prepare("SELECT format FROM gs_native_meta WHERE id=1").get()?.format!=="gs-code/native-store-v1")
      throw new Error("Unsupported native store format");
  }catch(e){db.close();throw e;}
  const insert=db.prepare("INSERT OR IGNORE INTO gs_native_objects(hash,body) VALUES (?,?)");
  const select=db.prepare("SELECT body FROM gs_native_objects WHERE hash=?");
  const headQuery=db.prepare("SELECT revision,parent,root,semantic_hash AS semanticHash FROM gs_native_revisions ORDER BY revision DESC LIMIT 1");
  const revisionQuery=db.prepare("SELECT revision,parent,root,semantic_hash AS semanticHash FROM gs_native_revisions WHERE revision=?");
  const append=db.prepare("INSERT INTO gs_native_revisions(revision,parent,root,semantic_hash) VALUES (?,?,?,?)");
  const dataVersion=db.prepare("PRAGMA data_version");
  let knownFunctions=new Map(),knownVersion=null;
  const assertOpen=()=>{if(closed)throw new Error("Native store closed");};
  function transaction(fn){
    assertOpen();db.exec("BEGIN IMMEDIATE");
    try{const result=fn();db.exec("COMMIT");return result;}
    catch(e){db.exec("ROLLBACK");throw e;}
  }
  function persist(program){
    const version=dataVersion.get().data_version;
    const prior=reuseFunctions&&version===knownVersion?knownFunctions:new Map();
    const result=encodeProgramObjects(program,(hash,value)=>{
      const body=encode(value),changed=insert.run(hash,body).changes;
      if(!changed&&select.get(hash)?.body!==body)throw new Error("Native object collision or corruption "+hash);
      return !!changed;
    },prior);
    return {...result,version};
  }
  function remember(publication){
    knownFunctions=publication.refs;knownVersion=publication.version;
    return publication.result;
  }
  function read(row){
    return decodeProgramObjects(row,hash=>{
      const record=select.get(hash);return record?JSON.parse(record.body):undefined;
    });
  }
  return {
    initialize(input,{moduleLayout}={}){
      if(moduleLayout!==undefined)throw new Error("Module layout storage requires the native directory backend");
      const program=validateNativeProgram(input);
      return remember(transaction(()=>{
        if(headQuery.get())throw new Error("Native store already initialized");
        const {saved,refs,version}=persist(program);
        append.run(0,null,saved.root,program.semanticHash);
        return {refs,version,result:{revision:0,...saved,semanticHash:program.semanticHash}};
      }));
    },
    head(){assertOpen();const row=headQuery.get();return row?read(row):null;},
    checkout(revision){assertOpen();return read(revisionQuery.get(revision));},
    commit(expectedRevision,input){
      const program=validateNativeProgram(input);
      return remember(transaction(()=>{
        const head=headQuery.get();
        if(!head||head.revision!==expectedRevision){
          const error=new Error("Stale native store revision; current="+(head?.revision??"none"));
          error.code="GS_NATIVE_STALE_REVISION";throw error;
        }
        const {saved,refs,version}=persist(program),revision=head.revision+1;
        append.run(revision,head.revision,saved.root,program.semanticHash);
        return {refs,version,result:{revision,...saved,semanticHash:program.semanticHash}};
      }));
    },
    stats(){
      assertOpen();
      return {objects:db.prepare("SELECT count(*) AS n FROM gs_native_objects").get().n,
        revisions:db.prepare("SELECT count(*) AS n FROM gs_native_revisions").get().n,
        headRevision:headQuery.get()?.revision??null};
    },
    close(){if(!closed){closed=true;db.close();}}
  };
}


// Copy a stable historical prefix into the native backend. Resume only
// after establishing that every existing destination revision is identical.
export function migrateNativeStore(source,destination){
  const sourcePath=realpathSync(source),destinationPath=path.resolve(destination);
  let destinationReal;
  try{destinationReal=realpathSync(destinationPath);}catch(error){if(error.code!=="ENOENT")throw error;}
  if(sourcePath===destinationPath||sourcePath===destinationReal)throw new Error("Migration requires a separate destination");
  const from=openNativeStore(sourcePath);let to;
  try{
    const sourceHead=from.stats().headRevision;
    if(sourceHead===null)throw new Error("Source program store not initialized");
    to=openNativeStore(destinationPath,{backend:"native"});
    const destinationHead=to.stats().headRevision??-1;
    if(destinationHead>sourceHead)throw new Error("Destination history differs from source");
    // Layout is historical metadata, independent of a revision's graph root.
    // Compare or copy only the new anchor, not the inherited full layout,
    // on each revision. Legacy SQLite stores do not contain module ownership.
    const transition=(store,revision)=>store.moduleLayoutRevision
      ? (store.moduleLayoutRevision(revision)===revision?store.moduleLayout(revision):undefined)
      : (revision===0?store.moduleLayout?.():undefined);
    const sameLayout=(a,b)=>a===b||(a!==undefined&&b!==undefined&&hashObject(a)===hashObject(b));
    let reusedRevisions=0,migratedRevisions=0;
    for(let revision=0;revision<=sourceHead;revision++){
      const original=from.checkout(revision),receipt=from.revisionReceipt?.(revision);
      const moduleLayout=transition(from,revision);
      if(revision<=destinationHead){
        if(!sameLayout(transition(to,revision),moduleLayout))
          throw new Error("Destination module layout differs from source at revision "+revision);
        const existing=to.checkout(revision);
        if(existing.root!==original.root||existing.program.semanticHash!==original.program.semanticHash||
          hashObject(to.revisionReceipt(revision)??null)!==hashObject(receipt??null))
          throw new Error("Destination history differs at revision "+revision);
        reusedRevisions++;
      }else{
        if(revision>0&&moduleLayout!==undefined&&!to.moduleLayoutRevision)
          throw new Error("Destination does not support revisioned module ownership");
        const result=revision===0?to.initialize(original.program,{moduleLayout}):
          to.commit(revision-1,original.program,receipt,moduleLayout===undefined?undefined:{moduleLayout});
        if(result.root!==original.root||result.semanticHash!==original.program.semanticHash||result.revision!==revision)
          throw new Error("Native migration fingerprint mismatch at revision "+revision);
        if(!sameLayout(transition(to,revision),moduleLayout))
          throw new Error("Native migration module layout mismatch at revision "+revision);
        migratedRevisions++;
      }
    }
    let memoryRecords=0,reclamation;
    if(from.agentMemory){
      const targetMemory=to.agentMemory(),sourceMemory=from.agentMemory();
      const ensureRetainedPrefix=()=>{
        if((from.memoryRetentionRevision?.()??0)>sourceHead){
          const error=new Error("Source memory retention advanced beyond the migration revision; retry against its new head");
          error.code="GS_NATIVE_STALE_REVISION";throw error;
        }
      };
      ensureRetainedPrefix();
      for(const record of sourceMemory.records({throughRevision:sourceHead})){
        const id=record.kind==="task"?targetMemory.putTask(record):targetMemory.putHandoff(record);
        if(id!==record.id)throw new Error("Native migration memory fingerprint mismatch");
        memoryRecords++;
      }
      const forgottenTaskHandoffs=sourceMemory.forgottenHandoffLinks();
      ensureRetainedPrefix();
      const reclaimed=targetMemory.reclaim({forgottenTaskHandoffs});
      if(reclaimed.status!=="unchanged")reclamation=reclaimed;
    }
    return {status:"migrated",sourceRevision:sourceHead,headRevision:to.stats().headRevision,
      reusedRevisions,migratedRevisions,objects:to.stats().objects,...(from.agentMemory?{memoryRecords}:{}),
      ...(reclamation?{reclamation}:{})};
  }finally{try{to?.close();}finally{from.close();}}
}

// --- merged from src/native-storage-backend.mjs (R8) ---
// Shared storage adapter selection. Existing files retain their format;
// new directory stores use the native journal without loading SQLite.
export function selectNativeStorageBackend(path,backend){
  if(backend!==undefined&&backend!=="native"&&backend!=="sqlite")throw new Error("Unknown native store backend");
  let existing;
  if(path!==":memory:")try{existing=statSync(path);}catch(error){if(error.code!=="ENOENT")throw error;}
  return backend??(existing?.isDirectory()?"native":existing?.isFile()||path===":memory:"||/\.(sqlite3?|db)$/i.test(path)?"sqlite":"native");
}
