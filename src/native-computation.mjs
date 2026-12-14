// Typed identities for total computations. Source revisions, implementation
// identities and proof obligations describe different things. Only immutable
// compiler-owned code reaches this index.
import {nativeDependencies,nativeFunctionTotal,validateNativeProgram} from "./native-language.mjs";
import {isNativeInvocation} from "./native-values.mjs";
import {isNativeArithmeticRegion,createNativeIntegerBasis} from "./native-polynomial.mjs";
import {nativeFunctions as costModel} from "./generated/native-optimization.mjs";
import {digest} from "./snapshot.mjs";

const schema="gs-code/native-computation-v1";
const indexes=new WeakMap(),summaries=new WeakMap(),plans=new WeakMap();
class Exhausted extends Error {}

const forwards=fn=>fn.body.op==="call"&&fn.body.args.length===fn.parameters.length&&
  fn.body.args.every((a,i)=>a.op==="var"&&a.name===fn.parameters[i].name);

// Cheap necessary condition, never proof. Project integer polynomials into
// Z/(2^32) at one fixed point. Other operations deliberately lose information:
// commutative mixing also covers reversed comparisons and renamed callees.
// Collisions go to the full typed normal form, including the whole call DAG.
const projections=new WeakMap();
function projection(e){
  if(projections.has(e))return projections.get(e);
  const value=project(e);projections.set(e,value);return value;
}
function project(e){
  if(e.op==="var")return 3;
  if(e.op==="literal"){
    if(e.type!=="int")return e.type==="bool"?Number(e.value):e.value.length;
    return e.value.length<16?Number(e.value)|0:Number(BigInt.asIntN(32,BigInt(e.value)));
  }
  if(isNativeInvocation(e))return 7;
  switch(e.op){
    case "neg":return -projection(e.args[0])|0;
    case "add":return projection(e.args[0])+projection(e.args[1])|0;
    case "sub":return projection(e.args[0])-projection(e.args[1])|0;
    case "mul":return Math.imul(projection(e.args[0]),projection(e.args[1]));
    default:{
      let value=11;
      for(const arg of e.args)value=value+projection(arg)|0;
      return value;
    }
  }
}

// Keep every call/iteration edge in the key. Only regions made entirely of
// integer literals, variables and ring operations can expand or cancel.
// A transparent forwarding edge is the sole exception. Its implementation
// is always chosen at a non-forwarding definition.
function describe(fn,dependencies){
  const body=fn.body;
  if(forwards(fn)){
    return Object.freeze({key:dependencies.get(body.callee),forward:true});
  }
  let work=0,operations=0,products=0,calls=0;
  const tick=(n=1)=>{if((work+=n)>20000)throw new Exhausted();};
  const slots=new Map(fn.parameters.map((p,i)=>[p.name,i]));
  const integers=fn.parameters.filter(p=>p.type==="int").map(p=>p.name);
  let basis;
  function count(e){
    tick();
    if(!e.args){
      if(e.op==="literal"&&typeof e.value==="string")tick(Math.ceil(e.value.length/16));
      return;
    }
    operations++;
    if(e.op==="mul")products++;
    if(isNativeInvocation(e))calls++;
    for(const child of e.args)count(child);
  }
  function encode(e){
    tick();
    if(isNativeArithmeticRegion(e)){
      basis??=createNativeIntegerBasis(integers,tick);
      const terms=basis.terms(basis.normalForm(e));
      return ["ring",terms.map(({powers,coefficient})=>[powers,coefficient.toString()])];
    }
    if(e.op==="var")return ["var",e.type,slots.get(e.name)];
    if(e.op==="literal")return ["literal",e.type,e.value];
    const args=e.args.map(encode);
    if(isNativeInvocation(e))return [e.op,e.type,dependencies.get(e.callee),args];
    let op=e.op;
    // Only eager, symmetric operands may trade places. Preserve control
    // flow, the argument order of calls and the order of collection steps.
    if(op==="gt"||op==="gte"){op=op==="gt"?"lt":"lte";args.reverse();}
    else if(op==="eq"||op==="ne"||op==="add"||op==="mul"){
      const left=JSON.stringify(args[0]),right=JSON.stringify(args[1]);
      tick(Math.ceil((left.length+right.length)/64));
      if(left>right)args.reverse();
    }
    return [op,e.type,args];
  }
  count(body);
  const key=digest(JSON.stringify([schema,fn.parameters.map(p=>p.type),fn.resultType,encode(body)]));
  const cost=costModel.arithmetic_cost(BigInt(operations-products-calls),BigInt(products),0n,BigInt(calls));
  return Object.freeze({key,forward:false,cost,operations:BigInt(operations)});
}

// Cache on the declaration and the *current* transitive callee keys. A
// structurally reused caller can acquire a partial callee in a later edit.
export function nativeComputationIndex(input){
  const program=validateNativeProgram(input);
  if(indexes.has(program))return indexes.get(program);
  const source=new Map(program.functions.map(f=>[f.name,f])),current=new Map();
  function get(name){
    if(current.has(name))return current.get(name);
    const fn=source.get(name);
    if(!nativeFunctionTotal(program,name)){current.set(name,undefined);return;}
    const dependencies=new Map();
    for(const dep of nativeDependencies(fn)){
      const child=get(dep);
      if(!child){current.set(name,undefined);return;}
      dependencies.set(dep,child.key);
    }
    let entry=summaries.get(fn);
    if(!entry||[...dependencies].some(([dep,key])=>entry.dependencies.get(dep)!==key)){
      let value;
      try{value=describe(fn,dependencies);}
      catch(error){if(!(error instanceof Exhausted))throw error;}
      entry={dependencies,value};summaries.set(fn,entry);
    }
    current.set(name,entry.value);
    return entry.value;
  }
  const buckets=new Map();
  function bucket(name){
    if(!nativeFunctionTotal(program,name))return;
    if(!buckets.has(name)){
      const fn=source.get(name);
      buckets.set(name,forwards(fn)?bucket(fn.body.callee):
        fn.resultType+":"+fn.parameters.length+":"+projection(fn.body));
    }
    return buckets.get(name);
  }
  const index=Object.freeze({get,bucket});
  indexes.set(program,index);return index;
}

export function nativeImplementationPlan(input){
  const program=validateNativeProgram(input);
  if(plans.has(program))return plans.get(program);
  const index=nativeComputationIndex(program),best=new Map(),aliases=new Map(),changes=[];
  const seen=new Set(),repeated=new Set();
  for(const fn of program.functions){
    const bucket=index.bucket(fn.name);
    if(bucket===undefined)continue;
    if(seen.has(bucket))repeated.add(bucket);
    else seen.add(bucket);
  }
  const candidates=program.functions.filter(f=>repeated.has(index.bucket(f.name)));
  for(const fn of candidates){
    const candidate=index.get(fn.name);
    if(!candidate||candidate.forward)continue;
    const known=best.get(candidate.key);
    if(!known||costModel.prefer_implementation(candidate.cost,candidate.operations,known.cost,known.operations))
      best.set(candidate.key,{name:fn.name,cost:candidate.cost,operations:candidate.operations});
  }
  for(const fn of candidates){
    const component=index.get(fn.name);
    if(!component)continue;
    const implementation=best.get(component.key).name;
    if(implementation===fn.name)continue;
    aliases.set(fn.name,implementation);
    changes.push(Object.freeze({function:fn.name,section:"body",path:Object.freeze([]),
      method:"computation-sharing",implementation,computationHash:component.key,
      beforeCost:0,afterCost:0,beforeOperations:0,afterOperations:0}));
  }
  const result=Object.freeze({implementation:name=>aliases.get(name)??name,total:name=>nativeFunctionTotal(program,name),changes:Object.freeze(changes)});
  plans.set(program,result);return result;
}

// A repeated call with the same immutable inputs can use a local slot.
// The emitter initializes it on demand at the original call sites. Thus
// the first use may be inside either branch, or may never be reached.
// Walk only operands that survive arithmetic and collection lowering.
export function nativeCallSharing(fn,plan,arithmetic,collection){
  if(!plan||!nativeDependencies(fn).length)return;
  const groups=new Map();
  function visit(e){
    if(!e.args||arithmetic?.get(e))return;
    const sequence=collection?.get(e);
    if(sequence){for(const operand of sequence.operands)visit(operand);return;}
    if(e.op==="call"&&plan.total(e.callee)&&e.args.every(a=>a.op==="var"||a.op==="literal")){
      const key=JSON.stringify([plan.implementation(e.callee),e.args]);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(e);return;
    }
    for(const arg of e.args)visit(arg);
  }
  visit(fn.body);
  const slots=new WeakMap();
  let size=0,uses=0;
  for(const group of groups.values())if(group.length>1){
    const slot="s"+size++;
    uses+=group.length;
    for(const call of group)slots.set(call,slot);
  }
  if(!size)return;
  return {size,get:e=>slots.get(e),change:{function:fn.name,section:"body",path:[],
    method:"call-sharing",beforeCalls:uses,afterCalls:size,
    beforeCost:0,afterCost:0,beforeOperations:0,afterOperations:0}};
}
