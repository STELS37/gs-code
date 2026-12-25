import { nativeImplementationPlan, nativeCallSharing } from './native-computation.mjs';
import { nativeDependencies, validateNativeProgram, nativeFunctionTotal } from './native-language.mjs';
import { nativeConditionalProgram } from './native-condition-opt.mjs';
import { nativeCollectionPlans, renderNativeCollection } from './native-collection-opt.mjs';
import { affineFoldRuntime } from './native-fold-synthesis.mjs';
import { exactMatrixRuntime, executeStateRecurrence } from './native-recurrence-state.mjs';
import { vectorFoldRuntime } from './native-vector-fold.mjs';
import { executeEventRecurrence, eventAffineFlip } from './native-recurrence-event.mjs';
import { nativeProgramArithmeticPlans, nativeFunctionArithmeticPlan, renderNativeArithmetic } from './native-arithmetic-opt.mjs';
import { normalizeArithmeticProfile } from './native-arithmetic-cost.mjs';
import { applyArithmeticFeedback } from './native-arithmetic-feedback.mjs';
import { nativePrimitives, iterationPrimitives, isNativeInvocation, isNativeIteration, isNativeRecordType, isNativeGenericSequenceType, nativeSequenceElementType, nativeRecordFields, nativeSequenceValue, nativeChoiceCases, isNativeChoiceType } from './native-values.mjs';
import { nativeFlatEqual as nativeEqual, nativeStructuralFlatEqual } from './native-app-client.mjs';
import { nativeFunctions as emitter } from '../scripts/legacy-archive/generated/native-emitter.mjs';
import { nativeOperatorSyntax } from './native-syntax.mjs';
import { mapNativeExpressionGraph, shareNativeExpressionRoots, nativeExpressionObjectHash } from './native-expression-graph.mjs';
import { nativeGraphSchema } from './native-program-codec.mjs';
import { hashObject } from './snapshot.mjs';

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
