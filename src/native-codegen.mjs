import { nativeImplementationPlan, nativeCallSharing } from "./native-computation.mjs";
import { nativeDependencies, validateNativeProgram, nativeFunctionTotal } from "./native-language.mjs";
import { nativeCollectionPlans, renderNativeCollection, affineFoldRuntime } from "./native-collection-opt.mjs";
import { exactMatrixRuntime, executeStateRecurrence, vectorFoldRuntime } from "./native-sequence-demand.mjs";
import { executeEventRecurrence, eventAffineFlip } from "./native-recurrence-scaled.mjs";
import { nativeProgramArithmeticPlans, nativeFunctionArithmeticPlan, renderNativeArithmetic, normalizeArithmeticProfile, applyArithmeticFeedback } from "./evolution.mjs";
import { nativePrimitives, iterationPrimitives, isNativeInvocation, isNativeIteration, isNativeRecordType, isNativeGenericSequenceType, nativeSequenceElementType, nativeRecordFields, nativeSequenceValue, nativeChoiceCases, isNativeChoiceType, NativeTheoryUndecided } from "./native-values.mjs";
import { nativeFlatEqual as nativeEqual, nativeStructuralFlatEqual } from "./native-http.mjs";
import { nativeFunctions as emitter } from "../scripts/legacy-archive/generated/native-emitter.mjs";
import { nativeOperatorSyntax } from "./native-syntax.mjs";
import { mapNativeExpressionGraph, shareNativeExpressionRoots, nativeExpressionObjectHash } from "./native-expression-graph.mjs";
import { nativeGraphSchema } from "./native-program-codec.mjs";
import { hashObject } from "./snapshot.mjs";
import { createLinearAlgebra, LinearUndecided } from "./native-linear.mjs";

// Deterministic executable lowering of the canonical GS scalar IR.
// Only compiler-validated nodes reach the emitter. Source identifiers never
// become executable JS identifiers; generated positional names are private.

const operators=Object.freeze(Object.assign(Object.create(null),Object.fromEntries(Object.keys(nativeOperatorSyntax).map(op=>[op,emitter["js_"+op]]))));
// One rendering path for pure operators in ordinary and specialized loops.
function hostSequenceLayout(type){
  const cases=nativeChoiceCases(type);
  if(cases)return {type,cases:cases.map(f=>[f.name,hostSequenceLayout(f.type)])};
  if(isNativeGenericSequenceType(type))return {type,element:hostSequenceLayout(nativeSequenceElementType(type))};
  const fields=nativeRecordFields(type);
  if(fields){
    const children=fields.map(f=>[f.name,hostSequenceLayout(f.type)]).filter(([,layout])=>layout);
    if(children.length)return {fields:children};
  }
  return null;
}
function hostSequenceArgument(layout,value){
  if(!layout)return value;
  if(layout.cases){
    const entry=layout.cases.find(([tag])=>tag===value?.tag);
    if(!entry||!Object.hasOwn(value,"value"))throw new TypeError("Expected GS choice "+layout.type);
    return variant(layout.type,value.tag,hostSequenceArgument(entry[1],value.value));
  }
  if(layout.type){
    const branded=value?.[Symbol.for("gs-code/native-sequence-type")]===layout.type,items=branded?value.values:value;
    if(!Array.isArray(items)&&!(branded&&items&&typeof items[Symbol.iterator]==="function"))throw new TypeError("Expected GS sequence "+layout.type);
    return nativeSequenceValue(layout.type,Array.from(items,item=>hostSequenceArgument(layout.element,item)));
  }
  return Object.freeze({...value,...Object.fromEntries(layout.fields.map(([name,child])=>[name,hostSequenceArgument(child,value[name])]))});
}
function literalExpression(e){
  return e.type==="int"?emitter.js_int(e.value):e.type==="text"?JSON.stringify(e.value):String(e.value);
}
function pureExpression(e,args){
  if((e.op==="eq"||e.op==="ne")&&(e.args[0].type==="ints"||isNativeRecordType(e.args[0].type)||isNativeGenericSequenceType(e.args[0].type)||isNativeChoiceType(e.args[0].type)))
    return emitter["js_"+e.op+"_ints"](...args);
  if(Object.hasOwn(nativePrimitives,e.op))return emitter.emit_call(e.op,args.join(","));
  const render=operators[e.op];
  if(render)return render(...args);
  throw new Error("Unsupported canonical operation "+e.op);
}
function appendExpression(e,names){
  if(e.op==="literal")return literalExpression(e);
  if(e.op==="var")return names.get(e.name);
  return pureExpression(e,e.args.map(a=>appendExpression(a,names)));
}
function recordPrimitive(e,primitives){
  if(Object.hasOwn(nativePrimitives,e.op)||isNativeIteration(e))primitives.add(e.op);
  if(e.op==="seq_fold")primitives.add("fold");
  if((e.op==="eq"||e.op==="ne")&&(e.args[0].type==="ints"||isNativeRecordType(e.args[0].type)||isNativeGenericSequenceType(e.args[0].type)||isNativeChoiceType(e.args[0].type))){
    primitives.add("nativeEqual");
    if(e.args[0].type.includes("seq(")||e.args[0].type.includes("choice("))primitives.add("nativeStructuralEqual");
  }
}
function appendPrimitives(plan,primitives){
  const pending=plan.guard?[plan.guard,...plan.suffix]:plan.suffix.slice(),seen=new Set();
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;
    seen.add(e);recordPrimitive(e,primitives);
    for(const a of e.args??[])pending.push(a);
  }
}
function compilationView(original,{optimize=true,conditions=true,sharing=true}={}){
  const control=optimize&&conditions?nativeConditionalProgram(original):{program:original,changes:[]};
  const program=control.program;
  const sharingPlan=optimize&&sharing?nativeImplementationPlan(original):undefined;
  const implementation=sharingPlan?.implementation??(name=>name);
  return {control,program,sharingPlan,implementation};
}
export function nativeArithmeticTuningTargets(input,names){
  const original=validateNativeProgram(input),known=new Set(original.functions.map(fn=>fn.name));
  for(const name of names)if(!known.has(name))throw new Error("Unknown native function "+name);
  const {program,implementation}=compilationView(original);
  return {program,targets:names.map(name=>({function:name,implementation:implementation(name)}))};
}
export function nativeArithmeticTuningTarget(input,name){
  const {program,targets}=nativeArithmeticTuningTargets(input,[name]);
  return {program,functionName:targets[0].implementation};
}
function lowerModule(original,{optimize=true,interprocedural=true,conditions=true,collections=true,collectionComposition=interprocedural,sharing=true,rewrites,arithmeticProfile,arithmeticFeedback}={},functionName){
  const profile=optimize?normalizeArithmeticProfile(arithmeticProfile):undefined;
  const {control,program,sharingPlan,implementation}=compilationView(original,{optimize,conditions,sharing});
  const plans=optimize?(interprocedural?nativeProgramArithmeticPlans(program,rewrites,profile):{get:fn=>nativeFunctionArithmeticPlan(fn,rewrites,profile)}):undefined;
  const sequences=optimize&&collections?nativeCollectionPlans(program,{interprocedural:collectionComposition}):undefined;
  const selected=functionName===undefined?program.functions:program.functions.filter(f=>f.name===functionName);
  if(!selected.length)throw new Error("Unknown native function "+functionName);
  const changes=[...control.changes,...(sharingPlan?.changes??[])]
    .filter(r=>functionName===undefined||r.function===functionName);
  const changedFunctions=new Set(control.changes.map(r=>r.function));
  const lowered=new Map(),feedbackSelections=[];
  for(const fn of selected){
    // Shared leaves need no separate extraction. For callers retain the
    // source-level accounting of dispatch and iteration elimination.
    const alias=implementation(fn.name)!==fn.name;
    if(alias&&!nativeDependencies(fn).length)continue;
    let arithmetic=plans?.get(fn);
    const collection=sequences?.get(fn);
    if(!alias&&optimize&&profile&&arithmeticFeedback){
      const measured=applyArithmeticFeedback(fn,arithmetic,profile,rewrites,arithmeticFeedback);
      if(measured){arithmetic=measured.plan;feedbackSelections.push(measured.selection);}
    }
    for(const plan of [arithmetic,collection])
      for(const change of plan?.changes??[])changes.push(changedFunctions.has(fn.name)?{...change,pathSpace:"residual"}:change);
    if(alias)continue;
    const slots=nativeCallSharing(fn,sharingPlan,arithmetic,collection);
    if(slots)changes.push(slots.change);
    lowered.set(fn.name,{arithmetic,collection,slots});
  }
  return {control,program,implementation,lowered,optimization:{...summarize(original,changes,profile),...(feedbackSelections.length?{arithmeticFeedback:feedbackSelections}:{})},optimize,interprocedural};
}
export function compileNativeModule(input,options){
  return emit(validateNativeProgram(input),options);
}
export function compileNativeBundle(inputs,options){
  const link=linkNativePrograms(inputs);
  return emit(link.program,options,link);
}
export function describeNativeBundle(inputs,options){
  const link=linkNativePrograms(inputs);
  return link.report(lowerModule(link.program,options).optimization);
}
function emit(original,options,link){
  const {control,program,implementation,lowered,optimization,optimize,interprocedural}=lowerModule(original,options);
  const functions=new Map(program.functions.map((f,i)=>[f.name,"f"+i]));
  // Repeated call sites share invocation-local results. Pure scalar values
  // are exact keys; independent invocations share no mutable state.
  const calls=new Map(),incoming=new Map(),parents=new Map(),primitives=new Set(),iterationSteps=new Set(),admittedTargets=new Set();
  // A canonical transition is resident once per generated module, not
  // allocated or serialized at every recurrence invocation.
  const statePlans=new Map();
  function statePlan(plan){
    if(!statePlans.has(plan.key))statePlans.set(plan.key,{name:"sr"+statePlans.size,plan});
    return statePlans.get(plan.key).name;
  }
  const leaves=new Set(program.functions.filter(f=>!nativeDependencies(f).length).map(f=>f.name));
  for(const fn of program.functions){
    // Analyze the graph actually emitted. Several source names can now
    // reach the same implementation within a single entry invocation.
    if(implementation(fn.name)!==fn.name)continue;
    const {arithmetic,collection,slots}=lowered.get(fn.name);
    const dependencies=new Set(),seenSlots=new Set();
    function invocation(symbol,iteration,admitted=false){
      const callee=implementation(symbol);
      // Leaves cannot be intermediate vertices in the reverse walk.
      // Keep their original incoming edges separate. Two independent
      // symbols can share code without introducing a dynamic memo.
      const edge=leaves.has(callee)?symbol:callee;
      if(iteration)iterationSteps.add(callee);
      else{
        incoming.set(edge,(incoming.get(edge)??0)+1);
        if(admitted)admittedTargets.add(callee);
      }
      dependencies.add(callee);
      if(!parents.has(edge))parents.set(edge,new Map());
      const callers=parents.get(edge);
      callers.set(fn.name,Math.min(2,(callers.get(fn.name)??0)+(iteration?2:1)));
    }
    function visit(e){
      if(arithmetic?.get(e))return;
      const slot=slots?.get(e);
      if(slot){
        if(seenSlots.has(slot))return;
        seenSlots.add(slot);
      }
      const sequence=collection?.get(e);
      if(sequence){
        if(isNativeGenericSequenceType(sequence.sink.type)||
          sequence.sink.groups?.some(g=>g.demands.some(d=>d.kind==="copy"&&isNativeGenericSequenceType(d.type))))
          primitives.add("nativeSequenceValue");

        if(sequence.demand==="append-builder"||sequence.demand==="indexed-builder")appendPrimitives(sequence.sink.append,primitives);
        for(const node of sequence.nodes)if(node.kind==="guarded-append")appendPrimitives(node.append,primitives);
        if(sequence.demand==="affine-composition")for(const name of Object.keys(affineFoldRuntime))primitives.add(name);
        if(sequence.demand==="vector-affine-composition"){
          for(const name of [...Object.keys(vectorFoldRuntime),...Object.keys(exactMatrixRuntime)])primitives.add(name);
          statePlan(sequence.sink.composition);
        }
        if(sequence.demand==="state-power"){
          for(const name of ["evaluateExactMatrixRows","applyExactMatrix","multiplyExactMatrices"])primitives.add(name);
          primitives.add("executeStateRecurrence");statePlan(sequence.sink.recurrence);
          if(sequence.sink.recurrence.events){primitives.add("executeEventRecurrence");primitives.add("eventAffineFlip");}
        }
        for(const operand of sequence.operands)visit(operand);
        for(const step of sequence.steps)invocation(step,true);
        return;
      }
      recordPrimitive(e,primitives);
      if(isNativeInvocation(e))invocation(e.callee,isNativeIteration(e),control.isAdmitted?.(e));
      for(const arg of e.args??[])visit(arg);
    }
    visit(fn.body);for(const e of fn.requires)visit(e);calls.set(fn.name,dependencies);
  }
  // A second call site is not sufficient: two unrelated exported roots
  // never share an invocation-local memo. A repeated reverse path to an
  // ancestor (or repeated edge) establishes possible shared use in one
  // invocation. On expensive graph analysis retain the conservative cache.
  let memoWork=0;
  function repeatedWithinEntry(name){
    if(!optimize||!interprocedural)return true;
    const seen=new Set([name]),pending=[name];
    while(pending.length){
      const callee=pending.pop();
      for(const [caller,count] of parents.get(callee)??[]){
        if(++memoWork>100000)return true;
        if(count>1||seen.has(caller))return true;
        seen.add(caller);pending.push(caller);
      }
    }
    return false;
  }
  // Linking different symbols alone does not justify a runtime map at
  // a leaf. Identical local inputs already share a slot. For non-leaves,
  // retain the memo frontier that bounds work on convergent call paths.
  const memoized=new Set();
  for(const [edge,count] of incoming){
    const name=implementation(edge);
    if(count<2||iterationSteps.has(name)||memoized.has(name))continue;
    if(repeatedWithinEntry(edge))memoized.add(name);
  }
  const contexts=new Map();
  function needsContext(name){
    if(!contexts.has(name))contexts.set(name,memoized.has(name)||[...calls.get(name)].some(needsContext));
    return contexts.get(name);
  }
  const lines=[
    "// Generated from canonical GS Code IR. Regenerate from the GS source.",
    "export const semanticHash="+JSON.stringify(link?.semanticHash??original.semanticHash)+";",
    "export class NativeCompiledPreconditionError extends Error {",
    "  constructor(callee,values"+(link?",programIndex":"")+"){super(\"GS precondition failed for \"+callee);this.name=\"NativeCompiledPreconditionError\";this.callee=callee;this.argumentsMap=values;"+(link?"this.programIndex=programIndex;":"")+"}",
    "}"
  ];
  const hostLayouts=new Map(program.functions.map(fn=>[fn.name,fn.parameters.map(p=>hostSequenceLayout(p.type))]));
  const hostSequences=[...hostLayouts.values()].some(layouts=>layouts.some(Boolean));
  const structuralMaterialization=primitives.delete("nativeSequenceValue");
  if(hostSequences||structuralMaterialization||["seq","seq_concat","seq_set","map","filter"].some(op=>primitives.has(op)))lines.push(nativeSequenceValue.toString());
  if(hostSequences){
    lines.push(hostSequenceArgument.toString());
    if(program.functions.some(fn=>fn.parameters.some(p=>p.type.includes("choice("))))primitives.add("variant");
  }
  const structuralEquality=primitives.delete("nativeStructuralEqual");
  for(const op of [...primitives].sort())lines.push((op==="nativeEqual"?(structuralEquality?nativeStructuralFlatEqual:nativeEqual):op==="executeStateRecurrence"?executeStateRecurrence:op==="executeEventRecurrence"?executeEventRecurrence:op==="eventAffineFlip"?eventAffineFlip:affineFoldRuntime[op]??vectorFoldRuntime[op]??exactMatrixRuntime[op]??nativePrimitives[op]??iterationPrimitives[op]).toString());
  for(const {name,plan} of statePlans.values())lines.push("const "+name+"="+JSON.stringify(plan)+";");
  for(const fn of program.functions){
    if(implementation(fn.name)!==fn.name)continue;
    const names=new Map(fn.parameters.map((p,i)=>[p.name,"p"+i]));
    const {arithmetic,collection,slots}=lowered.get(fn.name);
    function stepCall(name,args){
      name=implementation(name);
      return emitter.emit_call(functions.get(name),[...(needsContext(name)?["ctx"]:[]),
        ...(admittedTargets.has(name)?["false"]:[]),...args].join(","));
    }
    function expression(e){
      const sequence=collection?.get(e);
      if(sequence)return renderNativeCollection(sequence,{expression,stepCall,appendExpression,statePlan});
      const plan=arithmetic?.get(e);
      if(plan){
        const rendered=renderNativeArithmetic(plan,names);
        return rendered.declarations.length?"(()=>{"+rendered.declarations.join("")+"return "+rendered.expression+";})()":rendered.expression;
      }
      if(e.op==="literal")return literalExpression(e);
      if(e.op==="var")return names.get(e.name);
      const args=e.args.map(expression);
      if(e.op==="call"){
        const callee=implementation(e.callee);
        const call=emitter.emit_call(functions.get(callee),[...(needsContext(callee)?["ctx"]:[]),
          ...(admittedTargets.has(callee)?[control.isAdmitted?.(e)?"true":"false"]:[]),...args].join(","));
        const slot=slots?.get(e);
        return slot?emitter.js_slot(slot,call):call;
      }
      if(isNativeIteration(e)){
        const callee=implementation(e.callee);
        const name=functions.get(callee),prefix=[...(needsContext(callee)?["ctx"]:[]),...(admittedTargets.has(callee)?["false"]:[])];
        const step=prefix.length?emitter.js_step(name,[...prefix,"...xs"].join(",")):name;
        return emitter.emit_call(e.op,[step,...(e.op==="map"?[JSON.stringify(e.type)]:[]),...args].join(","));
      }
      return pureExpression(e,args);
    }
    const args=[...names.values()];
    const internalArgs=[...(needsContext(fn.name)?["ctx"]:[]),...(admittedTargets.has(fn.name)?["admitted"]:[]),...args];
    lines.push("function "+functions.get(fn.name)+"("+internalArgs.join(",")+"){");
    const memo=memoized.has(fn.name);
    if(memo){
      const id=JSON.stringify(functions.get(fn.name));
      const key=fn.parameters.some(p=>isNativeRecordType(p.type)||isNativeGenericSequenceType(p.type)||isNativeChoiceType(p.type))?
        "JSON.stringify(["+args.join(",")+"],(k,v)=>typeof v===\"bigint\"?v.toString():v)":
        args.length===0?'""':args.length===1?args[0]:
        fn.parameters.some(p=>p.type==="text"||p.type==="ints")?"JSON.stringify(["+args.map(arg=>"String("+arg+")").join(",")+"])" :
        args.map(arg=>"String("+arg+")").join('+","+');
      lines.push("  let cache=ctx.get("+id+");if(!cache){cache=new Map();ctx.set("+id+",cache);}",
        "  const key="+key+";if(cache.has(key))return cache.get(key);");
    }
    if(fn.requires.length){
      const origin=link?.origins.get(fn.name);
      const pairs=fn.parameters.map(p=>"["+JSON.stringify(p.name)+","+names.get(p.name)+"]");
      lines.push("  if("+(admittedTargets.has(fn.name)?"!admitted&&":"")+"!("+fn.requires.map(expression).join("&&")+"))throw new NativeCompiledPreconditionError("+
        JSON.stringify(origin?.name??fn.name)+",new Map(["+pairs.join(",")+"])"+(origin?","+origin.programIndex:"")+");");
    }
    if(slots)lines.push("  let "+Array.from({length:slots.size},(_,i)=>"s"+i).join(",")+";");
    let body;
    const plan=arithmetic?.get(fn.body);
    if(plan){
      const rendered=renderNativeArithmetic(plan,names);
      for(const declaration of rendered.declarations)lines.push("  "+declaration);
      body=rendered.expression;
    }else body=expression(fn.body);
    if(memo)lines.push("  const value="+body+";cache.set(key,value);return value;","}");
    else lines.push("  return "+body+";","}");
  }
  // All entries preserve positional arity and the original public name.
  // Shared code can have a context, but every external call gets its own.
  const byName=new Map(program.functions.map(f=>[f.name,f]));
  function table(symbols){
    const entries=symbols.map(id=>{
      const f=byName.get(id),target=implementation(id),name=functions.get(target);
      const args=f.parameters.map((_,i)=>"p"+i);
      const prefix=[...(needsContext(target)?["new Map()"]:[]),...(admittedTargets.has(target)?["false"]:[])];
      const layouts=hostLayouts.get(id),admitted=args.map((arg,i)=>layouts[i]?"hostSequenceArgument("+JSON.stringify(layouts[i])+","+arg+")":arg);
      const entry=prefix.length||layouts.some(Boolean)?"("+args.join(",")+")=>"+name+"("+[...prefix,...admitted].join(",")+")":name;
      return "["+JSON.stringify(link?.origins.get(id).name??id)+","+entry+"]";
    });
    return "Object.freeze(Object.assign(Object.create(null),Object.fromEntries(["+entries.join(",")+"])))";
  }
  if(link){
    const units=link.units.map(u=>"Object.freeze({semanticHash:"+JSON.stringify(u.semanticHash)+",nativeFunctions:"+table(u.symbols)+"})");
    lines.push("export const nativePrograms=Object.freeze(["+units.join(",")+"]);","");
  }else lines.push("export const nativeFunctions="+table([...byName.keys()])+";","");
  return {source:lines.join("\n"),optimization:link?link.report(optimization):optimization};
}
function summarize(program,changes,profile){
  const sum=(name)=>{
    const n=changes.reduce((total,r)=>total+BigInt(r[name+"Exact"]??r[name]??0),0n);
    return n<=BigInt(Number.MAX_SAFE_INTEGER)?{[name]:Number(n)}:
      {[name]:Number.MAX_SAFE_INTEGER,[name+"Exact"]:n.toString()};
  };
  return {schema:"gs-code/native-optimization-v1",semanticHash:program.semanticHash,regions:changes.length,
    sharedFunctions:changes.filter(r=>r.method==="computation-sharing").length,
    sharedCalls:changes.reduce((n,r)=>n+(r.method==="call-sharing"?r.beforeCalls-r.afterCalls:0),0),
    costModel:"weighted-arithmetic-and-call-dispatch-v2",
    ...(profile?{arithmeticProfile:{identity:profile.identity,target:profile.target,runtime:profile.runtime,
      defaultBits:profile.defaultBits,memoryWeight:profile.memoryWeight,peakMemoryWeight:profile.peakMemoryWeight,minGainBps:profile.minGainBps,
      selectedRegions:changes.filter(r=>r.arithmeticEstimate).length}}:{}),
    ...sum("beforeCost"),...sum("afterCost"),...sum("beforeOperations"),...sum("afterOperations"),
    ...sum("beforeCalls"),...sum("afterCalls"),
    beforeConditions:changes.reduce((sum,r)=>sum+(r.beforeConditions??0),0),afterConditions:0,
    pathRefutations:changes.filter(r=>r.method==="path-refutation").length,
    admittedCalls:changes.filter(r=>r.operation==="call-precondition").length,
    normalizedPredicates:changes.filter(r=>r.operation==="predicate-normalization").length,
    removedMaterializations:changes.reduce((sum,r)=>sum+(r.removedMaterializations??0),0),
    removedFullPasses:changes.reduce((sum,r)=>sum+(r.removedFullPasses??0),0),
    collectionRegions:changes.filter(r=>r.method==="collection-demand"||r.method==="collection-recurrence"||r.method==="fold-composition").length,
    composedFolds:changes.filter(r=>r.method==="fold-composition").length,
    closedFormFolds:changes.filter(r=>r.method==="collection-recurrence").length,closedFormIterations:changes.filter(r=>r.method==="iteration-recurrence").length,acceleratedStateIterations:changes.filter(r=>r.method==="state-recurrence").length,changes};
}
export function describeNativeOptimization(input,{functionName,...options}={}){
  return lowerModule(validateNativeProgram(input),options,functionName).optimization;
}
export function emitNativeModule(input,options){return compileNativeModule(input,options).source;}

// --- Merged from src/native-codegen.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Static linking of independent, typed GS programs. Private symbols isolate
// each program's call graph. Only the ordinary compiler may then coalesce
// computations. User-facing identifiers stay in the per-program tables.

export function linkNativePrograms(inputs){
  if(!Array.isArray(inputs)||!inputs.length)throw new Error("Expected a nonempty list of native programs");
  const programs=Array.from(inputs,p=>validateNativeProgram(p));
  const origins=new Map(),parameters=new Set(),functions=[];
  for(const p of programs)for(const fn of p.functions)for(const arg of fn.parameters)parameters.add(arg.name);
  let serial=0;
  function symbol(){
    let name;
    do{name="_gs"+serial++;}while(parameters.has(name));
    return name;
  }
  const units=programs.map((p,programIndex)=>{
    const names=new Map();
    for(const fn of p.functions){
      const id=symbol();
      names.set(fn.name,id);
      origins.set(id,{programIndex,name:fn.name});
    }
    // Reuse unchanged compiler-owned subtrees, including every binding
    // and contract. Calls and iteration steps resolve within this unit.
    for(const fn of p.functions){
      const {semanticHash,...fields}=fn;
      const [body,...contracts]=mapNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures],(e,args)=>{
        if(args===undefined)return e;
        if(isNativeInvocation(e))return {...e,callee:names.get(e.callee),args};
        return args.every((arg,i)=>arg===e.args[i])?e:{...e,args};
      });
      functions.push({...fields,name:names.get(fn.name),body,
        requires:contracts.slice(0,fn.requires.length),ensures:contracts.slice(fn.requires.length)});
    }
    return {semanticHash:p.semanticHash,symbols:[...names.values()]};
  });
  const program=validateNativeProgram({schema:programs[0].schema,functions});
  const programHashes=units.map(u=>u.semanticHash);
  const semanticHash=hashObject(["gs-code/native-bundle-v1",programHashes]);
  function report(optimization){
    const changes=optimization.changes.map(change=>{
      const row={...change};
      for(const key of ["function","implementation","callee"])if(Object.hasOwn(row,key)){
        const origin=origins.get(row[key]);
        row[key]=origin.name;
        row[key==="function"?"programIndex":key+"ProgramIndex"]=origin.programIndex;
      }
      return row;
    });
    const feedback=optimization.arithmeticFeedback?.map(row=>{
      const origin=origins.get(row.function);
      return {...row,function:origin.name,programIndex:origin.programIndex};
    });
    return {...optimization,...(feedback?{arithmeticFeedback:feedback}:{}),schema:"gs-code/native-bundle-optimization-v1",semanticHash,programHashes,
      crossProgramShares:changes.filter(c=>c.method==="computation-sharing"&&c.programIndex!==c.implementationProgramIndex).length,
      changes};
  }
  return {program,semanticHash,units,origins,report};
}

// Constructive substitution of the existing typed, acyclic call graph.
// A callee with a structural totality theorem is a pure expression
// template. Actual arguments keep their interned identities, and an
// identical application is specialized only once. Entry requirements
// remain part of the domain, even if the entry itself is partial.
export function composeNativeTotalCalls(input,name,{maxWork=20000,allowIterations=false,region,select}={}){
  const program=validateNativeProgram(input),functions=new Map(program.functions.map(f=>[f.name,f])),root=functions.get(name);
  if(!root)return {status:"unsupported",reason:"unknown-entry"};
  const templates=new Map(),applications=new Map(),dependencies=new Map(),ids=new WeakMap();
  let serial=0,work=0,calls=0,reused=0;
  class Undecided extends Error{}
  function tick(){if(++work>maxWork)throw new Undecided("inline-work-budget");}
  const intern=e=>shareNativeExpressionRoots([e])[0];
  function identity(e){if(!ids.has(e))ids.set(e,++serial);return ids.get(e);}
  function substitute(fn,args){
    if(!nativeFunctionTotal(program,fn.name))throw new Undecided("partial-callee:"+fn.name);
    dependencies.set(fn.name,fn.semanticHash);
    const values=new Map(fn.parameters.map((p,i)=>[p.name,args[i]])),
      key=JSON.stringify([fn.name,args.map(identity)]);
    if(applications.has(key)){reused++;return applications.get(key);}
    const template=expand(fn),value=mapNativeExpressionGraph([template],(node,children)=>{
      tick();
      if(node.op==="var"){
        const bound=values.get(node.name);
        if(!bound)throw new Error("Unknown GS template binding "+node.name);
        return bound;
      }
      return intern(children?{...node,args:children}:node);
    })[0];
    applications.set(key,value);calls++;return value;
  }
  function roots(expressions){
    return mapNativeExpressionGraph(expressions,(e,args)=>{
      tick();
      if(e.op==="call"){
        const callee=functions.get(e.callee);
        if(!callee)throw new Error("Unknown GS template "+e.callee);
        if(select&&!select(callee.name)){
          if(!nativeFunctionTotal(program,callee.name))throw new Undecided("partial-callee:"+callee.name);
          dependencies.set(callee.name,callee.semanticHash);
          return intern({...e,args});
        }
        return substitute(callee,args);
      }
      if(isNativeInvocation(e)){
        if(!allowIterations)throw new Undecided("iteration-substitution-not-modeled");
        if(!nativeFunctionTotal(program,e.callee))throw new Undecided("partial-iteration:"+e.callee);
        dependencies.set(e.callee,functions.get(e.callee).semanticHash);
      }
      return intern(args?{...e,args}:e);
    });
  }
  function expand(fn){
    if(!templates.has(fn.name))templates.set(fn.name,roots([fn.body])[0]);
    return templates.get(fn.name);
  }
  try{
    // A compiler-owned subregion may be composed without disturbing
    // partial siblings or the entry's independently admitted domain.
    // The ordinary public entry path still composes its complete domain.
    const [body,...requires]=roots(region?[region]:[root.body,...root.requires]);
    const closure=[...dependencies].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,semanticHash])=>({name,semanticHash}));
    return {status:"equivalent",body,requires,work,calls,reused,dependencies:closure,
      executionHash:hashObject(["gs-code/total-call-composition-v1",closure,
        [body,...requires].map(nativeExpressionObjectHash)])};
  }catch(error){
    if(error instanceof Undecided||/expression nesting exceeds|Maximum call stack/.test(error.message))
      return {status:"unknown",reason:error.message,work,calls,reused};
    throw error;
  }
}

// The migration boundary additionally requires a total entry and returns
// the existing single-declaration canonical program representation.
export function inlineNativeTotalEntry(input,name,{maxWork=20000}={}){
  const program=validateNativeProgram(input),root=program.functions.find(f=>f.name===name);
  if(!root||!nativeFunctionTotal(program,name))return {status:"unsupported",reason:"entry-not-total"};
  const result=composeNativeTotalCalls(program,name,{maxWork});
  if(result.status!=="equivalent")return result;
  try{
    const projected=validateNativeProgram({schema:nativeGraphSchema,functions:[{
      name:root.name,parameters:root.parameters,resultType:root.resultType,requires:[],ensures:[],body:result.body
    }]});
    return {status:"equivalent",program:projected,work:result.work,calls:result.calls,reused:result.reused};
  }catch(error){
    if(/expression nesting exceeds/.test(error.message))return {status:"unknown",reason:error.message,work:result.work,calls:result.calls};
    throw error;
  }
}

// --- Merged from src/native-condition-opt.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Path-sensitive specialization of the canonical native program. Only
// total numeric predicates can disappear; partial operations remain at their
// original evaluation points. The residual program is a compiler artifact,
// not a replacement for the accepted source or its semantic identity.

const functions=new WeakMap(),programs=new WeakMap(),eligibility=new WeakMap(),contractKeys=new WeakMap();
const numeric=t=>t==="int"||t==="bool";
const comparisons=new Set(["eq","ne","lt","lte","gt","gte"]),arithmeticWeights={add:1,sub:1,neg:1,mul:3};
const relevant=new WeakMap();
const ring=new Set(["neg","add","sub","mul","eq","ne","lt","lte","gt","gte","not","and","or","if"]);
const boolean=value=>({op:"literal",type:"bool",value});
const supportedError=e=>e instanceof LinearUndecided||e instanceof NativeTheoryUndecided;
function total(e){
  if(eligibility.has(e))return eligibility.get(e);
  const yes=numeric(e.type)&&(e.op==="literal"||e.op==="var"||
    ring.has(e.op)&&e.args.every(total));
  eligibility.set(e,yes);return yes;
}
function hasCandidate(e){
  if(relevant.has(e))return relevant.get(e);
  const yes=e.op==="call"||e.op==="if"||e.op==="and"||e.op==="or"||
    e.type==="bool"&&!!e.args||(e.args??[]).some(hasCandidate);
  relevant.set(e,yes);return yes;
}
function planFunction(fn,callees){
  const changes=[],admitted=new Set();
  let algebra,exhausted=false,queries=0,visits=0;
  const values=new WeakMap(),decisions=new Map(),parameters=fn.parameters.filter(p=>numeric(p.type));
  const env=new Map();
  function kernel(){
    if(!algebra){
      // A deterministic work budget, not a timing-dependent optimization.
      // The native arithmetic kernel already charges expansion and search.
      algebra=createLinearAlgebra(parameters,{maxWork:30000,timeoutMs:Infinity,certificates:true});
      for(const p of parameters)env.set(p.name,algebra.variable(p.type,p.name));
    }
    return algebra;
  }
  function lower(e,bindings,cache){
    if(!total(e)||exhausted)return undefined;
    if(cache.has(e))return cache.get(e);
    let v;
    try{
      const a=kernel();
      if(e.op==="literal")v=a.constant(e.type,e.value);
      else if(e.op==="var")v=bindings.get(e.name);
      else{
        const args=e.args.map(child=>lower(child,bindings,cache));
        if(args.every(x=>x!==undefined)){
          if(e.op==="if")v=a.select(...args);
          else if(e.op==="and"||e.op==="or")v=a[e.op](...args);
          else if(e.op==="neg"||e.op==="not")v=a.unary(e.op,args[0]);
          else v=a.binary(e.op,...args);
        }
      }
    }catch(error){
      if(!supportedError(error))throw error;
      if(/budget exhausted/i.test(error.message))exhausted=true;
    }
    cache.set(e,v);return v;
  }
  const symbolic=e=>lower(e,env,values);
  function combine(context,v){
    if(!v||exhausted)return context;
    try{return context?kernel().and(context,v):v;}
    catch(error){if(!supportedError(error))throw error;exhausted=true;return context;}
  }
  // A successfully evaluated true conjunction or false disjunction supplies
  // facts even when its other child contains a partial call. Do not infer
  // facts from the unevaluated side of the opposite short-circuit outcome.
  function assume(context,e,positive){
    if(exhausted)return context;
    if(e.op==="not")return assume(context,e.args[0],!positive);
    if(e.op==="and"&&positive||e.op==="or"&&!positive){
      for(const child of e.args)context=assume(context,child,positive);
      return context;
    }
    const v=symbolic(e);
    if(!v)return context;
    try{return combine(context,positive?v:kernel().not(v));}
    catch(error){if(!supportedError(error))throw error;exhausted=true;return context;}
  }
  function decide(e,context){
    if(e.op==="literal"&&e.type==="bool")return {value:e.value,method:"path-constant"};
    if(e.type!=="bool"||!total(e)||exhausted)return undefined;
    return decideValue(symbolic(e),context);
  }
  function decideValue(v,context){
    if(!v||exhausted)return undefined;
    if(v.kind==="bool")return {value:v.value,method:"path-constant"};
    if(!context||context.kind==="bool"&&!context.value)return undefined;
    const key=context.id+":"+v.id;
    if(decisions.has(key))return decisions.get(key);
    let result;
    try{
      const a=kernel();
      for(const value of [true,false]){
        const violation=a.and(context,value?a.not(v):v);
        if(violation.kind==="bool"&&!violation.value){
          result={value,method:"path-fact"};break;
        }
        // The independent arithmetic checker consumes the generated
        // refutation, never launches another proof search. An unknown or
        // rejected certificate cannot justify dropping an evaluation.
        if(queries>=64)break;
        queries++;
        const proof=a.solve(violation);
        if(proof.status!=="unsat")continue;
        const checked=checkLinearRefutation(violation,parameters,proof.certificate,{maxWork:60000,timeoutMs:Infinity});
        if(checked.status==="verified"){
          result={value,method:"path-refutation",proofSteps:checked.steps,proofBranches:checked.branches};break;
        }
      }
    }catch(error){
      if(!supportedError(error))throw error;
      if(/budget exhausted/i.test(error.message))exhausted=true;
    }
    decisions.set(key,result);return result;
  }
  // Re-express a numeric relation as cheap unit-coefficient inequalities.
  // This uses exactly the same integer theory that establishes proofs.
  // Limit extraction to compact formulas and require a canonical symbolic
  // round trip before replacing the original total predicate.
  const intNames=parameters.filter(p=>p.type==="int").map(p=>p.name);
  function predicateCost(e){
    let cost=0,arithmeticCost=0,operations=0,work=0;
    const pending=[e];
    while(pending.length){
      if(++work>512)return undefined;
      const n=pending.pop();
      if(Object.hasOwn(arithmeticWeights,n.op)){
        const weight=arithmeticWeights[n.op];cost+=weight;arithmeticCost+=weight;operations++;
      }else if(n.args)cost++;
      for(const child of n.args??[])pending.push(child);
    }
    return {cost,arithmeticCost,operations};
  }
  function normalizePredicate(e,section,path){
    if(!comparisons.has(e.op)||!total(e))return;
    const before=predicateCost(e);
    if(!before||before.arithmeticCost<3)return;
    const formula=symbolic(e);
    if(!formula||formula.kind==="bool"||exhausted)return;
    let work=0;
    const integer=n=>({op:"literal",type:"int",value:n.toString()});
    const node=(op,...args)=>({op,type:"bool",args});
    function materialize(f){
      if(++work>64)return;
      if(f.kind==="bool")return boolean(f.value);
      if(f.kind==="boolean-variable")return {op:"var",type:"bool",name:f.name};
      if(f.kind==="le"){
        let index=-1;
        const coeff=f.expr.coeff;
        for(let i=0;i<coeff.length;i++)if(coeff[i]!==0n){
          if(index!==-1||coeff[i]!==1n&&coeff[i]!==-1n)return;
          index=i;
        }
        if(index<0)return boolean(f.expr.constant<=0n);
        const x={op:"var",type:"int",name:intNames[index]};
        return coeff[index]===1n?node("lte",x,integer(-f.expr.constant)):
          node("gte",x,integer(f.expr.constant));
      }
      if(f.kind==="not"){
        const arg=materialize(f.arg);return arg?node("not",arg):undefined;
      }
      if(f.kind==="and"||f.kind==="or"){
        const args=f.args.map(materialize);
        if(args.some(x=>!x)||!args.length)return;
        return args.reduce((a,b)=>node(f.kind,a,b));
      }
    }
    const candidate=materialize(formula);
    if(!candidate)return;
    const after=predicateCost(candidate);
    if(!after||after.cost>=before.cost||symbolic(candidate)!==formula)return;
    changes.push(Object.freeze({function:fn.name,section,path:Object.freeze(path),pathSpace:"source",
      method:"canonical-predicate",operation:"predicate-normalization",
      beforeCost:before.arithmeticCost,afterCost:after.arithmeticCost,
      beforeOperations:before.operations,afterOperations:after.operations,
      predicateCostBefore:before.cost,predicateCostAfter:after.cost}));
    return candidate;
  }
  function record(section,path,operation,evidence,extra={}){
    changes.push(Object.freeze({function:fn.name,section,path:Object.freeze(path),pathSpace:"source",
      method:evidence.method,operation,value:evidence.value,...extra,beforeCost:0,afterCost:0,
      beforeOperations:0,afterOperations:0,beforeConditions:1,afterConditions:0,
      ...(evidence.proofSteps===undefined?{}:{proofSteps:evidence.proofSteps,proofBranches:evidence.proofBranches})}));
  }
  function replace(e,args){
    return args.every((a,i)=>a===e.args[i])?e:{...e,args};
  }
  function visit(e,context,section,path){
    if(!e.args||exhausted||context?.kind==="bool"&&!context.value||!hasCandidate(e))return e;
    if(++visits>20000){exhausted=true;return e;}
    if(e.op==="if"){
      const [guard,yes,no]=e.args,known=decide(guard,context);
      if(known){
        record(section,path,"if",known);
        const branch=known.value?1:2;
        return visit(e.args[branch],assume(context,guard,known.value),section,[...path,branch]);
      }
      const next=visit(guard,context,section,[...path,0]);
      // A guard simplified by a proof can become constant even if the
      // original whole predicate was not recognized by symbolic lowering.
      if(next.op==="literal"&&next.type==="bool"){
        const branch=next.value?1:2;
        record(section,path,"if",{value:next.value,method:"path-constant"});
        return visit(e.args[branch],assume(context,guard,next.value),section,[...path,branch]);
      }
      return replace(e,[next,visit(yes,assume(context,guard,true),section,[...path,1]),
        visit(no,assume(context,guard,false),section,[...path,2])]);
    }
    if(e.op==="and"||e.op==="or"){
      const [left,right]=e.args,continues=e.op==="and",known=decide(left,context);
      if(known){
        record(section,path,e.op,known);
        return known.value===continues?
          visit(right,assume(context,left,continues),section,[...path,1]):boolean(known.value);
      }
      const next=visit(left,context,section,[...path,0]);
      if(next.op==="literal"&&next.type==="bool"){
        record(section,path,e.op,{value:next.value,method:"path-constant"});
        return next.value===continues?
          visit(right,assume(context,left,continues),section,[...path,1]):next;
      }
      // If right is known, do not erase an evaluated partial left operand.
      return replace(e,[next,visit(right,assume(context,left,continues),section,[...path,1])]);
    }
    if(e.op==="call"){
      const args=e.args.map((child,i)=>visit(child,context,section,[...path,i]));
      const callee=callees.get(e.callee);
      // Entry proof is about the original callee preconditions, never an
      // assertion from the callee's postconditions or a cached success.
      if(!exhausted&&callee?.requires.length&&callee.requires.every(total)&&
        callee.parameters.every(p=>numeric(p.type))&&args.every(total)){
        try{
          const inputs=args.map(symbolic);
          if(inputs.every(v=>v!==undefined)){
            const bindings=new Map(callee.parameters.map((p,i)=>[p.name,inputs[i]])),cache=new WeakMap();
            const conditions=callee.requires.map(r=>lower(r,bindings,cache));
            if(conditions.every(v=>v!==undefined)){
              const known=decideValue(kernel().and(...conditions),context);
              if(known?.value){
                // Clone this particular occurrence. A compiler-owned AST
                // may be shared between two paths, but its proof may not.
                const occurrence={...e,args};
                admitted.add(occurrence);
                record(section,path,"call-precondition",known,{callee:e.callee});
                return occurrence;
              }
            }
          }
        }catch(error){
          if(!supportedError(error))throw error;
          if(/budget exhausted/i.test(error.message))exhausted=true;
        }
      }
      return replace(e,args);
    }
    // Fold a pure boolean result under an established path. Calls and
    // other nonnumeric operations cannot be treated as total predicates.
    if(e.type==="bool"&&context){
      const known=decide(e,context);
      if(known){record(section,path,"predicate",known);return boolean(known.value);}
    }
    const normalized=normalizePredicate(e,section,path);
    if(normalized)return normalized;
    return replace(e,e.args.map((a,i)=>visit(a,context,section,[...path,i])));
  }
  let context;
  const requires=[];
  for(let i=0;i<fn.requires.length;i++){
    const e=fn.requires[i],known=decide(e,context);
    if(known?.value){
      record("requires",[i],"precondition",known);
      context=assume(context,e,true);
      continue;
    }
    const residual=visit(e,context,"requires",[i]);
    if(residual.op==="literal"&&residual.value===true){
      record("requires",[i],"precondition",{value:true,method:"path-constant"});
    }else requires.push(residual);
    context=assume(context,e,true);
  }
  const body=visit(fn.body,context,"body",[]);
  const changed=body!==fn.body||requires.length!==fn.requires.length||requires.some((e,i)=>e!==fn.requires[i]);
  if(!changed)return {fn,changes:Object.freeze([]),admitted};
  const {semanticHash,...fields}=fn;
  return {fn:{...fields,requires,body},changes:Object.freeze(changes),admitted};
}
function contractKey(fn){
  if(!contractKeys.has(fn))contractKeys.set(fn,hashObject([fn.parameters,fn.requires]));
  return contractKeys.get(fn);
}
export function nativeConditionalProgram(input){
  const program=validateNativeProgram(input);
  if(programs.has(program))return programs.get(program);
  const byName=new Map(program.functions.map(fn=>[fn.name,fn]));
  const plans=program.functions.map(fn=>{
    const callees=new Map(nativeDependencies(fn).map(name=>[name,byName.get(name)]));
    const dependencies=[...callees.values()].map(contractKey);
    const old=functions.get(fn);
    if(old&&old.dependencies.length===dependencies.length&&dependencies.every((x,i)=>x===old.dependencies[i]))
      return old;
    const plan={...planFunction(fn,callees),dependencies};
    functions.set(fn,plan);return plan;
  });
  const residual=plans.every((p,i)=>p.fn===program.functions[i])?program:
    validateNativeProgram({schema:program.schema,functions:plans.map(p=>p.fn)});
  // Retain compiler-owned residual functions across semantic revisions.
  // Map occurrence-local evidence through type validation. Never attach
  // a path proof to a structurally identical but separately evaluated call.
  const admitted=new Set();
  for(let i=0;i<plans.length;i++){
    const plan=plans[i],next=residual.functions[i];
    if(plan.admitted.size&&plan.fn!==next){
      const mapped=new Set();
      function transfer(before,after){
        if(plan.admitted.has(before))mapped.add(after);
        for(let j=0;j<(before.args?.length??0);j++)transfer(before.args[j],after.args[j]);
      }
      transfer(plan.fn.body,next.body);
      plan.admitted=mapped;
    }
    plan.fn=next;
    for(const occurrence of plan.admitted)admitted.add(occurrence);
  }
  const checkedNames=new Set(residual.functions.filter(fn=>fn.requires.length).map(fn=>fn.name));
  const changes=plans.flatMap(p=>p.changes).filter(r=>r.operation!=="call-precondition"||checkedNames.has(r.callee));
  const result=Object.freeze({program:residual,changes:Object.freeze(changes),
    isAdmitted:e=>admitted.has(e)&&checkedNames.has(e.callee)});
  programs.set(program,result);return result;
}

// --- Merged from src/native-condition-opt.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Small certificate kernel for integer affine inequalities.
// Trusted rules: Boolean decomposition, positive integer linear combination,
// exact division of integer left-hand coefficients with floor of the bound,
// and contradiction 0 <= negative. No search heuristic or model solver.
export const linearRefutationSchema="gs-code/linear-refutation-v2";

// Saturate deterministic facts before branching. A signed DAG node is
// expanded once on a branch. Disjunctions already satisfied by those facts
// disappear, contradictory alternatives close without arithmetic, and unit
// alternatives propagate without copying a branch.
export function* linearBranches(formula,tick){
  const stack=[{pending:[[formula,true]],choices:[],facts:new Map(),rows:[],booleans:new Map()}];
  function signed(f,positive){
    while(f.kind==="not"){tick();f=f.arg;positive=!positive;}
    return [f,positive];
  }
  function known(branch,f,positive){
    [f,positive]=signed(f,positive);
    const value=f.kind==="bool"?f.value:branch.facts.get(f);
    return value===undefined?undefined:value===positive;
  }
  while(stack.length){
    tick();
    const branch=stack.pop();let dead=false,split=false;
    for(;;){
      while(branch.pending.length){
        tick();
        const [f,positive]=signed(...branch.pending.pop());
        if(branch.facts.has(f)){
          if(branch.facts.get(f)!==positive){dead=true;break;}
          continue;
        }
        branch.facts.set(f,positive);
        switch(f.kind){
          case "bool":if(f.value!==positive)dead=true;break;
          case "boolean-variable":
            if(branch.booleans.has(f.name)&&branch.booleans.get(f.name)!==positive)dead=true;
            else branch.booleans.set(f.name,positive);
            break;
          case "le":{
            const x=f.expr;
            branch.rows.push(positive?{a:x.coeff,b:-x.constant}:{a:x.coeff.map(v=>-v),b:x.constant-1n});
            break;
          }
          case "and":case "or":
            if((f.kind==="and")===positive){
              for(const arg of f.args)branch.pending.push([arg,positive]);
            }else branch.choices.push({args:f.args,positive});
            break;
          default:throw new Error("Nonboolean linear constraint "+f.kind);
        }
        if(dead)break;
      }
      if(dead||!branch.choices.length)break;
      // Propagate every forced alternative before committing to a split.
      let selected=-1,alternatives,propagated=false;
      for(let i=branch.choices.length-1;i>=0;i--){
        const choice=branch.choices[i],unknown=[];
        let satisfied=false;
        for(const arg of choice.args){
          tick();
          const truth=known(branch,arg,choice.positive);
          if(truth===true){satisfied=true;break;}
          if(truth===undefined)unknown.push(arg);
        }
        if(satisfied){
          branch.choices.splice(i,1);
          if(selected>i)selected--;
          continue;
        }
        if(!unknown.length){dead=true;break;}
        if(unknown.length===1){
          branch.choices.splice(i,1);
          branch.pending.push([unknown[0],choice.positive]);
          propagated=true;break;
        }
        if(selected<0||unknown.length<alternatives.length){selected=i;alternatives=unknown;}
      }
      if(dead)break;
      if(propagated)continue;
      if(selected<0)break;
      const choice=branch.choices.splice(selected,1)[0];
      for(const arg of alternatives){
        tick(branch.choices.length+branch.facts.size+branch.rows.length+branch.booleans.size+1);
        stack.push({pending:[[arg,choice.positive]],choices:branch.choices.slice(),facts:new Map(branch.facts),
          rows:branch.rows.slice(),booleans:new Map(branch.booleans)});
      }
      split=true;break;
    }
    if(!dead&&!split)yield branch;
  }
}

// Trace objects are private solver provenance. Serialize only ancestors of
// the final contradictory inequality, sharing repeated derivations by index.
export function compactLinearTrace(root,inputCount,tick){
  const ids=new Map(),steps=[],stack=[[root,false]];
  const reference=trace=>typeof trace==="number"?trace:ids.get(trace);
  while(stack.length){
    tick();
    const [trace,ready]=stack.pop();
    if(typeof trace==="number"||ids.has(trace))continue;
    if(!ready){
      stack.push([trace,true]);
      for(const child of trace.parents)stack.push([child,false]);
    }else{
      const parents=trace.parents.map(reference);
      if(parents.some(id=>id===undefined))throw new Error("Broken linear proof provenance");
      ids.set(trace,inputCount+steps.length);
      steps.push(trace.kind==="divide"?["d",parents[0]]:["e",...parents,trace.pivot]);
    }
  }
  return {steps,contradiction:reference(root)};
}

const abs=x=>x<0n?-x:x;
function gcd(a,b,tick){
  a=abs(a);b=abs(b);
  while(b){tick();[a,b]=[b,a%b];}
  return a;
}
function floor(a,b){const q=a/b;return a<0n&&a%b!==0n?q-1n:q;}
const isIndex=(x,n)=>Number.isSafeInteger(x)&&x>=0&&x<n;
// Both whole-formula checking and branch reuse execute this one kernel.
// A branch certificate is evidence only for its supplied current rows.
function linearChecker(parameters,{maxWork=200000,timeoutMs=2000,maxBits=65536}={}){
  let work=0,steps=0;const deadline=performance.now()+timeoutMs;
  const reject=message=>{throw new Error(message);};
  const tick=(n=1)=>{
    work+=n;
    if(work>maxWork||performance.now()>deadline)reject("Linear certificate checking budget exhausted");
  };
  const width=parameters.filter(p=>p.type==="int").length;
  const bounded=x=>{
    if(typeof x!=="bigint")reject("Invalid linear coefficient");
    const bits=abs(x).toString(2).length;
    if(bits>maxBits)reject("Linear certificate coefficient budget exhausted");
    tick(1+Math.ceil(bits/64));return x;
  };
  function verify(input,proof){
    if(!proof||!Array.isArray(proof.steps)||proof.steps.length>maxWork-work)
      reject("Missing or invalid linear branch refutation");
    const rows=input.slice();
    for(const r of rows){if(r.a.length!==width)reject("Invalid linear row width");r.a.forEach(bounded);bounded(r.b);}
    for(const step of proof.steps){
      tick(width+1);steps++;
      if(!Array.isArray(step))reject("Invalid linear derivation");
      let row;
      if(step[0]==="d"&&step.length===2&&isIndex(step[1],rows.length)){
        const source=rows[step[1]];
        let divisor=0n;
        for(const v of source.a)divisor=gcd(divisor,v,tick);
        if(divisor<=1n)reject("Invalid integer division rule");
        row={a:source.a.map(v=>v/divisor),b:floor(source.b,divisor)};
      }else if(step[0]==="e"&&step.length===4&&isIndex(step[1],rows.length)&&isIndex(step[2],rows.length)&&isIndex(step[3],width)){
        const p=rows[step[1]],n=rows[step[2]],i=step[3],x=-n.a[i],y=p.a[i];
        if(x<=0n||y<=0n)reject("Invalid elimination signs");
        row={a:p.a.map((v,j)=>bounded(x*v+y*n.a[j])),b:bounded(x*p.b+y*n.b)};
      }else reject("Invalid linear derivation reference");
      rows.push(row);
    }
    if(!isIndex(proof.contradiction,rows.length))reject("Missing contradiction");
    const row=rows[proof.contradiction];
    if(row.b>=0n||row.a.some(v=>v!==0n))reject("Derivation does not establish a contradiction");
  }
  return {tick,verify,stats:()=>({steps,work})};
}
export function checkLinearBranchRefutation(rows,parameters,proof,options){
  const checker=linearChecker(parameters,options);
  try{checker.verify(rows,proof);return {status:"verified",...checker.stats()};}
  catch(error){return {status:"rejected",reason:error.message,...checker.stats()};}
}
export function checkLinearRefutation(formula,parameters,certificate,{maxWork=200000,...options}={}){
  const checker=linearChecker(parameters,{maxWork,...options});
  let branchCount=0;
  try{
    if(!certificate||certificate.schema!==linearRefutationSchema||!Array.isArray(certificate.branches)||
      certificate.branches.length>maxWork)throw new Error("Invalid linear certificate");
    for(const branch of linearBranches(formula,checker.tick))
      checker.verify(branch.rows,certificate.branches[branchCount++]);
    if(branchCount!==certificate.branches.length)throw new Error("Unexpected extra branch refutations");
    return {status:"verified",branches:branchCount,...checker.stats()};
  }catch(error){return {status:"rejected",reason:error.message,branches:branchCount,...checker.stats()};}
}
