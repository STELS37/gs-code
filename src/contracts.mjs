// Portable finite-domain contract IR. Expressions are interpreted, never eval'd.
// The same contract can be checked against observations from different languages.
import {assertSnapshot,hashObject} from "./snapshot.mjs";
import {verifyBehavior} from "./behavior.mjs";

const types=new Set(["int","bool","string"]);
const own=(o,k)=>Object.hasOwn(o,k);
const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const identifier=v=>typeof v==="string"&&/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function shape(value,required,optional=[],at="value") {
  if(!record(value)||required.some(k=>!own(value,k))||
    Object.keys(value).some(k=>!required.includes(k)&&!optional.includes(k)))
    throw new Error("Invalid "+at+" fields");
}
function typeOf(v) {
  if(Number.isSafeInteger(v)) return "int";
  if(typeof v==="boolean") return "bool";
  if(typeof v==="string") return "string";
  throw new Error("Expected a safe integer, boolean or string");
}
function requireType(actual,expected,at) {
  if(actual!==expected) throw new Error(at+" expects "+expected+", got "+actual);
}
const typed=(type,run)=>({type,run});
const checkedInt=n=>{
  if(!Number.isSafeInteger(n)) throw new Error("Integer overflow in contract expression");
  return n===0?0:n;
};
function expression(e,env,depth=0) {
  if(depth>128) throw new Error("Contract expression nesting exceeds 128");
  if(!record(e)||typeof e.op!=="string") throw new Error("Expected a contract expression");
  const sub=x=>expression(x,env,depth+1);
  if(e.op==="literal") {
    shape(e,["op","value"],[],"literal");
    return typed(typeOf(e.value),()=>e.value===0?0:e.value);
  }
  if(e.op==="var") {
    shape(e,["op","name"],[],"variable");
    if(!env.has(e.name)) throw new Error("Unknown contract variable: "+e.name);
    return typed(env.get(e.name),args=>args[e.name]);
  }
  if(e.op==="if") {
    shape(e,["op","when","then","else"],[],"conditional expression");
    const w=sub(e.when),a=sub(e.then),b=sub(e.else);
    requireType(w.type,"bool","if");requireType(b.type,a.type,"if branches");
    return typed(a.type,args=>w.run(args)?a.run(args):b.run(args));
  }
  shape(e,["op","args"],[],"operator");
  if(!Array.isArray(e.args)) throw new Error("Operator args must be an array");
  const a=e.args.map(sub);
  const arity=n=>{if(a.length!==n)throw new Error(e.op+" expects "+n+" arguments");};
  const each=t=>a.forEach(x=>requireType(x.type,t,e.op));
  if(e.op==="not"||e.op==="to-string") {
    arity(1);if(e.op==="not")each("bool");
    return typed(e.op==="not"?"bool":"string",args=>e.op==="not"?!a[0].run(args):String(a[0].run(args)));
  }
  arity(2);
  if(e.op==="and"||e.op==="or") {
    each("bool");
    return typed("bool",args=>e.op==="and"?a[0].run(args)&&a[1].run(args):a[0].run(args)||a[1].run(args));
  }
  if(e.op==="eq"||e.op==="ne") {
    requireType(a[1].type,a[0].type,e.op);
    return typed("bool",args=>e.op==="eq"?a[0].run(args)===a[1].run(args):a[0].run(args)!==a[1].run(args));
  }
  const arithmetic={add:(x,y)=>checkedInt(x+y),sub:(x,y)=>checkedInt(x-y),mul:(x,y)=>checkedInt(x*y)};
  const comparison={lt:(x,y)=>x<y,lte:(x,y)=>x<=y,gt:(x,y)=>x>y,gte:(x,y)=>x>=y};
  if(own(arithmetic,e.op)||own(comparison,e.op)) {
    each("int");const numeric=own(arithmetic,e.op);
    const f=numeric?arithmetic[e.op]:comparison[e.op];
    return typed(numeric?"int":"bool",args=>f(a[0].run(args),a[1].run(args)));
  }
  throw new Error("Unknown contract operator: "+e.op);
}
function outcome(o,env,resultType,depth=0) {
  if(depth>128) throw new Error("Contract outcome nesting exceeds 128");
  if(!record(o))throw new Error("Expected a contract outcome");
  if(o.kind==="return") {
    shape(o,["kind","value"],[],"return");
    const value=expression(o.value,env);
    requireType(value.type,resultType,"return");
    return args=>({kind:"return",value:value.run(args)});
  }
  if(o.kind==="throw") {
    shape(o,["kind","name","message"],[],"throw");
    if(typeof o.name!=="string"||!o.name||typeof o.message!=="string")
      throw new Error("Expected a portable error name and message");
    return ()=>({kind:"throw",name:o.name,message:o.message});
  }
  if(o.kind==="if") {
    shape(o,["kind","when","then","else"],[],"conditional outcome");
    const w=expression(o.when,env),a=outcome(o.then,env,resultType,depth+1),b=outcome(o.else,env,resultType,depth+1);
    requireType(w.type,"bool","outcome if");
    return args=>w.run(args)?a(args):b(args);
  }
  throw new Error("Unknown contract outcome: "+o.kind);
}

export function compileContract(contract,{maxCases=100000}={}) {
  shape(contract,["schema","operations"],[],"contract");
  if(contract.schema!=="gs-code/contract-v1"||!Array.isArray(contract.operations)||!contract.operations.length)
    throw new Error("Expected gs-code/contract-v1 with operations");
  if(!Number.isSafeInteger(maxCases)||maxCases<1)throw new Error("Invalid case budget");
  const ids=new Set(),cases=[];
  for(const operation of contract.operations) {
    shape(operation,["id","inputs","resultType","before"],["after"],"operation");
    const {id,inputs,resultType}=operation;
    if(!identifier(id)||ids.has(id)||!Array.isArray(inputs)||!types.has(resultType))
      throw new Error("Invalid or duplicate contract operation: "+id);
    ids.add(id);
    const env=new Map();
    let count=1;
    for(const input of inputs) {
      shape(input,["name","type","values"],[],"input");
      const {name,type,values}=input;
      if(!identifier(name)||env.has(name)||!types.has(type)||!Array.isArray(values)||!values.length)
        throw new Error("Invalid or duplicate contract input: "+name);
      env.set(name,type);
      for(const v of values) requireType(typeOf(v),type,name);
      if(new Set(values).size!==values.length)throw new Error("Duplicate domain value: "+name);
      count*=values.length;
      if(!Number.isSafeInteger(count)||count>maxCases-cases.length)throw new Error("Contract case budget exceeded");
    }
    if(count>maxCases-cases.length)throw new Error("Contract case budget exceeded");
    const before=outcome(operation.before,env,resultType);
    const after=own(operation,"after")?outcome(operation.after,env,resultType):null;
    // Iterative mixed-radix expansion; no recursion over the number of inputs.
    for(let i=0;i<count;i++) {
      let n=i;
      const pairs=inputs.map(x=>{
        const value=x.values[n%x.values.length];n=Math.floor(n/x.values.length);
        return [x.name,value===0?0:value];
      });
      const args=Object.fromEntries(pairs);
      const caseId=id+":"+hashObject(args);
      cases.push({id:caseId,operation:id,args,before:before(args),...(after?{after:after(args)}:{})});
    }
  }
  cases.sort((a,b)=>cmp(a.id,b.id));
  const body={schema:"gs-code/contract-plan-v1",contractHash:hashObject(contract),cases};
  return {...body,planHash:hashObject(body)};
}
export function verifyContract(before,after,contract,baseline,candidate,options) {
  const plan=compileContract(contract,options);
  for(const receipt of [baseline,candidate])
    if(receipt?.planHash!==plan.planHash)throw new Error("Observations do not match the contract plan");
  const oracle={schema:"gs-code/oracle-v1",scenarios:plan.cases.map(({id,before,after})=>({id,before,...(after?{after}:{})}))};
  const report=verifyBehavior(before,after,oracle,baseline,candidate);
  const byId=new Map(plan.cases.map(c=>[c.id,c]));
  return {...report,schema:"gs-code/contract-verification-v1",planHash:plan.planHash,
    contractHash:plan.contractHash,caseCount:plan.cases.length,
    cases:report.cases.map(c=>({...c,operation:byId.get(c.id).operation,args:byId.get(c.id).args})),
    scope:"Finite declared domains and externally supplied observations; not a proof over arbitrary inputs."};
}

// Runners receive inputs only, not the expected outcomes. The hashes bind
// data to a snapshot and plan; they are not signatures or execution attestation.
export function contractRequest(plan) {
  if(plan?.schema!=="gs-code/contract-plan-v1"||!Array.isArray(plan.cases))
    throw new Error("Expected a compiled contract plan");
  const {planHash,...body}=plan;
  if(hashObject(body)!==planHash)throw new Error("Contract plan fingerprint mismatch");
  return {schema:"gs-code/contract-request-v1",planHash,
    cases:plan.cases.map(({id,operation,args})=>({id,operation,args:structuredClone(args)}))};
}
export function contractReceipt(graph,plan,scenarios) {
  assertSnapshot(graph);
  const request=contractRequest(plan);
  if(!Array.isArray(scenarios))throw new Error("Observations must be an array");
  return {schema:"gs-code/observations-v1",snapshotHash:graph.snapshotHash,
    planHash:request.planHash,scenarios:structuredClone(scenarios)};
}
