// Deterministic executable lowering of the canonical GS scalar IR.
// Only compiler-validated nodes reach the emitter. Source identifiers never
// become executable JS identifiers; generated positional names are private.
import {validateNativeProgram} from "./native-language.mjs";
import {nativeConditionalProgram} from "./native-condition-opt.mjs";
import {nativeCollectionPlans,renderNativeCollection} from "./native-collection-opt.mjs";
import {nativeProgramArithmeticPlans,nativeFunctionArithmeticPlan,renderNativeArithmetic} from "./native-arithmetic-opt.mjs";
import {nativePrimitives,iterationPrimitives,isNativeInvocation,isNativeIteration,nativeEqual} from "./native-values.mjs";

const binary={add:"+",sub:"-",mul:"*",eq:"===",ne:"!==",lt:"<",lte:"<=",gt:">",gte:">=",and:"&&",or:"||"};
export function compileNativeModule(input,{optimize=true,interprocedural=true,conditions=true,collections=true}={}){
  const original=validateNativeProgram(input);
  const control=optimize&&conditions?nativeConditionalProgram(original):{program:original,changes:[]};
  const program=control.program,optimization=[...control.changes],changedFunctions=new Set(control.changes.map(c=>c.function));
  const plans=optimize?(interprocedural?nativeProgramArithmeticPlans(program):{get:nativeFunctionArithmeticPlan}):undefined;
  const arithmeticPlans=new Map(program.functions.map(f=>[f.name,plans?.get(f)]));
  const sequencePlans=optimize&&collections?nativeCollectionPlans(program):undefined;
  const collectionPlans=new Map(program.functions.map(f=>[f.name,sequencePlans?.get(f)]));
  const functions=new Map(program.functions.map((f,i)=>[f.name,"f"+i]));
  // Repeated call sites share invocation-local results. Pure scalar values
  // are exact keys; independent invocations share no mutable state.
  const calls=new Map(),incoming=new Map(),parents=new Map(),primitives=new Set(),iterationSteps=new Set(),admittedTargets=new Set();
  for(const fn of program.functions){
    const dependencies=new Set();
    function invocation(callee,iteration,admitted=false){
      if(iteration)iterationSteps.add(callee);
      else{
        incoming.set(callee,(incoming.get(callee)??0)+1);
        if(admitted)admittedTargets.add(callee);
      }
      dependencies.add(callee);
      if(!parents.has(callee))parents.set(callee,new Map());
      const callers=parents.get(callee);
      callers.set(fn.name,Math.min(2,(callers.get(fn.name)??0)+(iteration?2:1)));
    }
    function visit(e){
      if(arithmeticPlans.get(fn.name)?.get(e))return;
      const sequence=collectionPlans.get(fn.name)?.get(e);
      if(sequence){
        for(const operand of sequence.operands)visit(operand);
        for(const step of sequence.steps)invocation(step,true);
        return;
      }
      if(Object.hasOwn(nativePrimitives,e.op))primitives.add(e.op);
      if(isNativeIteration(e))primitives.add(e.op);
      if((e.op==="eq"||e.op==="ne")&&e.args[0].type==="ints")primitives.add("nativeEqual");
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
  const memoized=new Set([...incoming].filter(([name,count])=>count>1&&!iterationSteps.has(name)&&repeatedWithinEntry(name)).map(([name])=>name));
  const contexts=new Map();
  function needsContext(name){
    if(!contexts.has(name))contexts.set(name,memoized.has(name)||[...calls.get(name)].some(needsContext));
    return contexts.get(name);
  }
  const lines=[
    "// Generated from canonical GS Code IR. Regenerate from the GS source.",
    "export const semanticHash="+JSON.stringify(original.semanticHash)+";",
    "export class NativeCompiledPreconditionError extends Error {",
    "  constructor(callee,values){super(\"GS precondition failed for \"+callee);this.name=\"NativeCompiledPreconditionError\";this.callee=callee;this.argumentsMap=values;}",
    "}"
  ];
  for(const op of [...primitives].sort())lines.push((op==="nativeEqual"?nativeEqual:nativePrimitives[op]??iterationPrimitives[op]).toString());
  for(const fn of program.functions){
    const names=new Map(fn.parameters.map((p,i)=>[p.name,"p"+i]));
    const arithmetic=arithmeticPlans.get(fn.name),collection=collectionPlans.get(fn.name);
    for(const plan of [arithmetic,collection])
      for(const change of plan?.changes??[])optimization.push(changedFunctions.has(fn.name)?{...change,pathSpace:"residual"}:change);
    function stepCall(name,args){
      return functions.get(name)+"("+[...(needsContext(name)?["ctx"]:[]),
        ...(admittedTargets.has(name)?["false"]:[]),...args].join(",")+")";
    }
    function expression(e){
      const sequence=collection?.get(e);
      if(sequence)return renderNativeCollection(sequence,{expression,stepCall});
      const plan=arithmetic?.get(e);
      if(plan){
        const rendered=renderNativeArithmetic(plan,names);
        return rendered.declarations.length?"(()=>{"+rendered.declarations.join("")+"return "+rendered.expression+";})()":rendered.expression;
      }
      if(e.op==="literal")return e.type==="int"?"("+e.value+"n)":e.type==="text"?JSON.stringify(e.value):String(e.value);
      if(e.op==="var")return names.get(e.name);
      const args=e.args.map(expression);
      if(e.op==="call")return functions.get(e.callee)+"("+
        [...(needsContext(e.callee)?["ctx"]:[]),...(admittedTargets.has(e.callee)?[control.isAdmitted?.(e)?"true":"false"]:[]),...args].join(",")+")";
      if(isNativeIteration(e)){
        const name=functions.get(e.callee),prefix=[...(needsContext(e.callee)?["ctx"]:[]),...(admittedTargets.has(e.callee)?["false"]:[])];
        const step=prefix.length?"(...xs)=>"+name+"("+[...prefix,"...xs"].join(",")+")":name;
        return e.op+"("+[step,...args].join(",")+")";
      }
      if((e.op==="eq"||e.op==="ne")&&e.args[0].type==="ints")
        return "("+(e.op==="ne"?"!":"")+"nativeEqual("+args.join(",")+"))";
      if(Object.hasOwn(nativePrimitives,e.op))return e.op+"("+args.join(",")+")";
      if(e.op==="if")return "("+args[0]+"?"+args[1]+":"+args[2]+")";
      if(e.op==="neg"||e.op==="not")return "("+(e.op==="neg"?"-":"!")+args[0]+")";
      if(Object.hasOwn(binary,e.op))return "("+args[0]+binary[e.op]+args[1]+")";
      throw new Error("Unsupported canonical operation "+e.op);
    }
    const args=[...names.values()];
    const internalArgs=[...(needsContext(fn.name)?["ctx"]:[]),...(admittedTargets.has(fn.name)?["admitted"]:[]),...args];
    lines.push("function "+functions.get(fn.name)+"("+internalArgs.join(",")+"){");
    const memo=memoized.has(fn.name);
    if(memo){
      const id=JSON.stringify(functions.get(fn.name));
      const key=args.length===0?'""':args.length===1?args[0]:
        fn.parameters.some(p=>p.type==="text"||p.type==="ints")?"JSON.stringify(["+args.map(arg=>"String("+arg+")").join(",")+"])" :
        args.map(arg=>"String("+arg+")").join('+","+');
      lines.push("  let cache=ctx.get("+id+");if(!cache){cache=new Map();ctx.set("+id+",cache);}",
        "  const key="+key+";if(cache.has(key))return cache.get(key);");
    }
    if(fn.requires.length){
      const pairs=fn.parameters.map(p=>"["+JSON.stringify(p.name)+","+names.get(p.name)+"]");
      lines.push("  if("+(admittedTargets.has(fn.name)?"!admitted&&":"")+"!("+fn.requires.map(expression).join("&&")+"))throw new NativeCompiledPreconditionError("+
        JSON.stringify(fn.name)+",new Map(["+pairs.join(",")+"]));");
    }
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
  // Internal typed ABI: inputs are already BigInt or boolean. No postcondition
  // evaluation is added here, matching the native interpreter's execution.
  lines.push("export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries(["+
    program.functions.map(f=>{
      const name=functions.get(f.name),args=f.parameters.map((_,i)=>"p"+i);
      const prefix=[...(needsContext(f.name)?["new Map()"]:[]),...(admittedTargets.has(f.name)?["false"]:[])];
      const entry=prefix.length?"("+args.join(",")+")=>"+name+"("+[...prefix,...args].join(",")+")":name;
      return "["+JSON.stringify(f.name)+","+entry+"]";
    }).join(",")+"])));","");
  return {source:lines.join("\n"),optimization:summarize(original,optimization)};
}
function summarize(program,changes){
  return {schema:"gs-code/native-optimization-v1",semanticHash:program.semanticHash,regions:changes.length,
    costModel:"weighted-arithmetic-and-call-dispatch-v2",
    beforeCost:changes.reduce((sum,r)=>sum+r.beforeCost,0),afterCost:changes.reduce((sum,r)=>sum+r.afterCost,0),
    beforeOperations:changes.reduce((sum,r)=>sum+r.beforeOperations,0),afterOperations:changes.reduce((sum,r)=>sum+r.afterOperations,0),
    beforeCalls:changes.reduce((sum,r)=>sum+(r.beforeCalls??0),0),afterCalls:0,
    beforeConditions:changes.reduce((sum,r)=>sum+(r.beforeConditions??0),0),afterConditions:0,
    pathRefutations:changes.filter(r=>r.method==="path-refutation").length,
    admittedCalls:changes.filter(r=>r.operation==="call-precondition").length,
    normalizedPredicates:changes.filter(r=>r.operation==="predicate-normalization").length,
    removedMaterializations:changes.reduce((sum,r)=>sum+(r.removedMaterializations??0),0),
    removedFullPasses:changes.reduce((sum,r)=>sum+(r.removedFullPasses??0),0),
    collectionRegions:changes.filter(r=>r.method==="collection-demand"||r.method==="collection-recurrence").length,
    closedFormFolds:changes.filter(r=>r.method==="collection-recurrence").length,changes};
}
export function describeNativeOptimization(input,{functionName}={}){
  const original=validateNativeProgram(input),control=nativeConditionalProgram(original),program=control.program;
  const changes=control.changes.filter(r=>functionName===undefined||r.function===functionName);
  const changedFunctions=new Set(control.changes.map(r=>r.function));
  const functions=functionName===undefined?program.functions:program.functions.filter(f=>f.name===functionName);
  if(functionName!==undefined&&!functions.length)throw new Error("Unknown native function "+functionName);
  const plans=nativeProgramArithmeticPlans(program),collections=nativeCollectionPlans(program);
  for(const fn of functions)for(const plan of [plans.get(fn),collections.get(fn)])
    for(const change of plan.changes)changes.push(changedFunctions.has(fn.name)?{...change,pathSpace:"residual"}:change);
  return summarize(original,changes);
}
export function emitNativeModule(input,options){return compileNativeModule(input,options).source;}
