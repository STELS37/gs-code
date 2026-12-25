import { validateNativeProgram, nativeDependencies } from './native-language.mjs';
import { hashObject } from './snapshot.mjs';
import { createLinearAlgebra, LinearUndecided } from './native-linear.mjs';
import { NativeTheoryUndecided } from './native-values.mjs';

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
