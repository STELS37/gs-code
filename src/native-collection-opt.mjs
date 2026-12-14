// Demand-directed finite-sequence lowering. The accepted typed program
// remains unchanged. Only producers with total element transformations
// may be virtualized; an eager partial producer remains an operand.
import {nativeDependencies} from "./native-language.mjs";
import {isNativeArithmeticRegion} from "./native-arithmetic-opt.mjs";
import {createLinearAlgebra,LinearUndecided} from "./native-linear.mjs";

const programCache=new WeakMap(),functionCache=new WeakMap(),totalityCache=new WeakMap(),recurrences=new WeakMap(),foldDependencies=new WeakMap();
class PlanBudget extends Error {}

// All current non-invocation IR operations are total on the typed domain.
// A call or iteration is total only if every reachable callee is total.
// These are structural facts, not postconditions or a successful test run.
function totality(program){
  const source=new Map(program.functions.map(f=>[f.name,f])),current=new Map();
  function visit(name){
    if(current.has(name))return current.get(name);
    const fn=source.get(name),deps=nativeDependencies(fn).map(visit);
    const cached=totalityCache.get(fn);
    const yes=cached&&deps.length===cached.deps.length&&deps.every((d,i)=>d===cached.deps[i])?
      cached.yes:!fn.requires.length&&deps.every(Boolean);
    totalityCache.set(fn,{deps,yes});current.set(name,yes);return yes;
  }
  return visit;
}

// Recognize an additive recurrence by exact polynomial equality, not by
// sampling or an unverified recurrence guess:
//
// F(a,v,i,c) = a + B(c) + i*D(c)
// B=F(0,0,0,c), D=F(0,0,1,c)-B.
//
// The body must be a total integer ring region. No evaluated partial step
// is omitted; no arbitrary iteration is claimed to have a closed form.
function affineRecurrence(fn){
  if(recurrences.has(fn))return recurrences.get(fn);
  let result;
  if(!fn.requires.length&&fn.resultType==="int"&&fn.parameters.length>=3&&
    fn.parameters.every(p=>p.type==="int")&&isNativeArithmeticRegion(fn.body)){
    try{
      const a=createLinearAlgebra(fn.parameters,{maxWork:12000,timeoutMs:Infinity});
      const variables=new Map(fn.parameters.map(p=>[p.name,a.variable("int",p.name)]));
      const [acc,value,index]=fn.parameters.map(p=>p.name);
      const zero=a.constant("int",0n),one=a.constant("int",1n);
      function lower(e,bindings,memo){
        if(memo.has(e))return memo.get(e);
        let v;
        if(e.op==="var")v=bindings.get(e.name);
        else if(e.op==="literal")v=a.constant("int",e.value);
        else if(e.op==="neg")v=a.unary("neg",lower(e.args[0],bindings,memo));
        else v=a.binary(e.op,...e.args.map(child=>lower(child,bindings,memo)));
        memo.set(e,v);return v;
      }
      const actual=lower(fn.body,variables,new WeakMap()),substituted=new Map(variables);
      substituted.set(acc,zero);substituted.set(value,zero);substituted.set(index,zero);
      const base=lower(fn.body,substituted,new WeakMap());
      substituted.set(index,one);
      const slope=a.binary("sub",lower(fn.body,substituted,new WeakMap()),base);
      const expected=a.binary("add",a.binary("add",variables.get(acc),base),
        a.binary("mul",variables.get(index),slope));
      const equal=(x,y)=>{const formula=a.binary("eq",x,y);return formula.kind==="bool"&&formula.value;};
      if(equal(actual,expected)){
        const zeroBase=equal(base,zero),zeroSlope=equal(slope,zero);
        result=Object.freeze({zeroBase,zeroSlope,key:Number(zeroBase)+":"+Number(zeroSlope)});
      }
    }catch(error){if(!(error instanceof LinearUndecided))throw error;}
  }
  recurrences.set(fn,result);return result;
}
function usedFolds(fn){
  if(!foldDependencies.has(fn)){
    const names=new Set(),seen=new Set(),pending=[fn.body,...fn.requires];
    while(pending.length){
      const e=pending.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="fold")names.add(e.callee);
      for(const child of e.args??[])pending.push(child);
    }
    foldDependencies.set(fn,Object.freeze([...names]));
  }
  return foldDependencies.get(fn);
}

function extract(root,isTotal,recurrenceFor){
  const op=root.op;
  if(!["map_ints","fold","ints_len","ints_get","ints_concat"].includes(op))return;
  const recurrence=op==="fold"?recurrenceFor(root.callee):undefined;
  if(root.args[0].type!=="ints"&&!(recurrence&&root.args[0].type==="text"))return;
  const operands=[],nodes=[];
  let removed=0,work=0;
  const tick=()=>{if(++work>192)throw new PlanBudget();};
  const operand=e=>{
    tick();
    const id=operands.length;
    operands.push(e);return id;
  };
  function node(fields){
    tick();
    const n=Object.freeze({id:nodes.length,...fields});nodes.push(n);return n;
  }
  function producer(e){
    tick();
    if(e.op==="map_ints"&&isTotal(e.callee)){
      const input=producer(e.args[0]),captures=e.args.slice(1).map(operand);
      removed++;return node({kind:"map",input,step:e.callee,captures:Object.freeze(captures)});
    }
    if(e.op==="ints_concat"){
      const left=producer(e.args[0]),right=producer(e.args[1]);
      removed++;return node({kind:"concat",left,right});
    }
    return node({kind:"leaf",operand:operand(e)});
  }
  try{
    let input,sink;
    if(op==="ints_concat"){
      // The outer concat is the final materialization, not an eliminated
      // array. Flatten only when there is an intermediate array to avoid.
      input=producer(root);removed--;
      sink={kind:"copy"};
    }else{
      input=producer(root.args[0]);
      if(op==="map_ints")sink={kind:"map",step:root.callee,captures:root.args.slice(1).map(operand)};
      else if(op==="fold")sink={kind:recurrence?"affine-fold":"fold",step:root.callee,seed:operand(root.args[1]),captures:root.args.slice(2).map(operand),recurrence};
      else if(op==="ints_get")sink={kind:"get",index:operand(root.args[1]),fallback:operand(root.args[2])};
      else sink={kind:"length"};
    }
    if(removed<=0&&!recurrence||operands.length>64)return;
    if(sink.captures)Object.freeze(sink.captures);
    const demand=sink.kind==="length"?"length":sink.kind==="get"?"element":recurrence?"affine-fold":"stream";
    const steps=demand==="length"||recurrence?[]:nodes.filter(n=>n.kind==="map").map(n=>n.step);
    if(sink.step&&(!recurrence||!recurrence.zeroBase||!recurrence.zeroSlope))steps.push(sink.step);
    return Object.freeze({input,sink:Object.freeze(sink),operands:Object.freeze(operands),nodes:Object.freeze(nodes),
      steps:Object.freeze(steps),demand,removedMaterializations:removed,
      removedFullPasses:removed+(recurrence?1:0),finalMaterialization:sink.kind==="copy"||sink.kind==="map"});
  }catch(error){if(!(error instanceof PlanBudget))throw error;}
}

function functionPlan(fn,isTotal,recurrenceFor){
  const selected=new Map(),changes=[];
  let work=0;
  function visit(e,section,path){
    if(++work>20000)return;
    const plan=extract(e,isTotal,recurrenceFor);
    if(plan){
      selected.set(e,plan);
      changes.push(Object.freeze({function:fn.name,section,path:Object.freeze(path),method:plan.demand==="affine-fold"?"collection-recurrence":"collection-demand",
        operation:e.op,demand:plan.demand,beforeCost:0,afterCost:0,beforeOperations:0,afterOperations:0,
        removedMaterializations:plan.removedMaterializations,removedFullPasses:plan.removedFullPasses,
        finalMaterialization:plan.finalMaterialization,
        ...(plan.sink.recurrence?{recurrence:"accumulator+base+index*slope",zeroBase:plan.sink.recurrence.zeroBase,
          zeroSlope:plan.sink.recurrence.zeroSlope}:{})}));
      // Nested independent plans in captured operands remain eligible.
      // Preserve their paths in the original residual expression tree.
      const pending=plan.operands.slice();
      function operands(n,p){
        if(pending[0]===n){pending.shift();visit(n,section,p);return;}
        for(let i=0;i<(n.args?.length??0);i++)operands(n.args[i],[...p,i]);
      }
      operands(e,path);
      return;
    }
    for(let i=0;i<(e.args?.length??0);i++)visit(e.args[i],section,[...path,i]);
  }
  fn.requires.forEach((e,i)=>visit(e,"requires",[i]));
  visit(fn.body,"body",[]);
  return Object.freeze({get:e=>selected.get(e),changes:Object.freeze(changes)});
}
export function nativeCollectionPlans(program){
  if(programCache.has(program))return programCache.get(program);
  const isTotal=totality(program),byName=new Map(program.functions.map(f=>[f.name,f]));
  const recurrenceFor=name=>isTotal(name)?affineRecurrence(byName.get(name)):undefined;
  const result=Object.freeze({get(fn){
    const deps=nativeDependencies(fn).map(isTotal);
    const folds=usedFolds(fn).map(name=>recurrenceFor(name)?.key);
    const old=functionCache.get(fn);
    if(old&&deps.length===old.deps.length&&deps.every((d,i)=>d===old.deps[i])&&
      folds.length===old.folds.length&&folds.every((d,i)=>d===old.folds[i]))return old.plan;
    const plan=functionPlan(fn,isTotal,recurrenceFor);
    functionCache.set(fn,{deps,folds,plan});return plan;
  }});
  programCache.set(program,result);return result;
}

// The entire operand list is evaluated eagerly, once, and in source order
// before any delayed total transformation. This includes ignored captures,
// a fold seed and an indexed access fallback. No lazy expression escapes.
export function renderNativeCollection(plan,{expression,stepCall}){
  const {input,sink,nodes}=plan,q=i=>"q"+i,lines=[],lengths=new Map();
  for(const n of nodes){
    if(n.kind==="map"){lengths.set(n,lengths.get(n.input));continue;}
    const name="l"+n.id;
    lines.push("const "+name+"="+(n.kind==="leaf"?q(n.operand)+".length":lengths.get(n.left)+"+"+lengths.get(n.right))+";");
    lengths.set(n,name);
  }
  const length=lengths.get(input);
  const captures=n=>n.captures.map(q);
  function get(n,index){
    if(n.kind==="leaf")return q(n.operand)+"["+index+"]";
    if(n.kind==="map")return stepCall(n.step,[get(n.input,index),"BigInt("+index+")",...captures(n)]);
    const left=lengths.get(n.left);
    return "("+index+"<"+left+"?"+get(n.left,index)+":"+get(n.right,"("+index+"-"+left+")")+")";
  }
  if(sink.kind==="length")lines.push("return BigInt("+length+");");
  else if(sink.kind==="affine-fold"){
    const seed=q(sink.seed),{zeroBase,zeroSlope}=sink.recurrence;
    if(zeroBase&&zeroSlope)lines.push("return "+seed+";");
    else{
      lines.push("const n=BigInt("+length+");if(n===0n)return "+seed+";");
      if(!zeroBase)lines.push("const b="+stepCall(sink.step,["0n","0n","0n",...captures(sink)])+";");
      const base=zeroBase?"0n":"b";
      if(!zeroSlope){
        lines.push("if(n===1n)return "+seed+"+"+base+";",
          "const d="+stepCall(sink.step,["0n","0n","1n",...captures(sink)])+"-"+base+";",
          "return "+seed+(zeroBase?"":"+n*b")+"+(n*(n-1n)/2n)*d;");
      }else lines.push("return "+seed+"+n*b;");
    }
  }
  else if(sink.kind==="get"){
    lines.push("if("+q(sink.index)+"<0n||"+q(sink.index)+">=BigInt("+length+"))return "+q(sink.fallback)+";",
      "const j=Number("+q(sink.index)+");return "+get(input,"j")+";");
  }else{
    lines.push(sink.kind==="fold"?"let r="+q(sink.seed)+";":"const r=Array("+length+");","let j=0;");
    let segment=0;
    // Map indices are local to their input sequence, while the final fold
    // or map uses the global index. At a concat boundary record the start
    // index of each enclosing map, then visit each leaf exactly once.
    function walk(n,stages,offset){
      if(n.kind==="map"){walk(n.input,[{node:n,offset},...stages],offset);return;}
      if(n.kind==="concat"){
        walk(n.left,stages,offset);
        const next="o"+n.id;
        lines.push("const "+next+"=j;");
        walk(n.right,stages,next);return;
      }
      const i="i"+segment++;
      lines.push("for(let "+i+"=0;"+i+"<"+lengths.get(n)+";"+i+"++,j++){let v="+q(n.operand)+"["+i+"];");
      const indices=new Map();
      function indexAt(start){
        const raw=start===offset?i:start==="0"?"j":"(j-"+start+")";
        if(!indices.has(raw)){
          const name="k"+indices.size;
          lines.push("const "+name+"=BigInt("+raw+");");indices.set(raw,name);
        }
        return indices.get(raw);
      }
      for(const {node,offset:start} of stages)
        lines.push("v="+stepCall(node.step,["v",indexAt(start),...captures(node)])+";");
      if(sink.kind==="map")lines.push("r[j]="+stepCall(sink.step,["v",indexAt("0"),...captures(sink)])+";");
      else if(sink.kind==="fold")lines.push("r="+stepCall(sink.step,["r","v",indexAt("0"),...captures(sink)])+";");
      else lines.push("r[j]=v;");
      lines.push("}");
    }
    walk(input,[],"0");
    lines.push(sink.kind==="fold"?"return r;":"return Object.freeze(r);");
  }
  return "(("+plan.operands.map((_,i)=>q(i)).join(",")+")=>{"+lines.join("")+"})("+
    plan.operands.map(expression).join(",")+")";
}
