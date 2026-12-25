import { createNativeIntegerBasis, isNativeArithmeticRegion } from './native-polynomial.mjs';
import { integerSquareRoot } from './native-polynomial.mjs';
import { nativeDependencies } from './native-language.mjs';
import { mapNativeExpressionGraph, encodeNativeExpressionGraph, shareNativeExpressionRoots, nativeExpressionObjectHash } from './native-expression-graph.mjs';
import { nativeArithmeticCostModel } from './native-arithmetic-cost.mjs';
import { nativeFunctions as costModel } from '../scripts/legacy-archive/generated/native-optimization.mjs';
import { hashObject } from './snapshot.mjs';

// Cost-directed lowering of total integer regions. Canonical source IR
// stays intact; the execution plan shares the verifier's polynomial theory.
const simpleCost=Number(costModel.arithmetic_cost(1n,0n,0n,0n));
const weights={add:simpleCost,sub:simpleCost,neg:simpleCost,mul:Number(costModel.arithmetic_cost(0n,1n,0n,0n))};
const bindingCost=Number(costModel.arithmetic_cost(0n,0n,1n,0n));
const callCost=Number(costModel.arithmetic_cost(0n,0n,0n,1n));
const operation=op=>Object.hasOwn(weights,op);
class BudgetExhausted extends Error {}
// Rule snapshots are immutable cache contexts; a new catalog identity
// cannot return an execution plan compiled under a different rule set.
const contexts=new WeakMap(),context=()=>({plans:new WeakMap(),functionPlans:new WeakMap(),
  summaries:new WeakMap(),programPlans:new WeakMap(),globalPlans:new WeakMap()});
const ordinary=context(),profileContexts=new WeakMap();
function planContext(rewrites,profile){
  if(profile){
    if(!profileContexts.has(profile))profileContexts.set(profile,{ordinary:context(),rewrites:new WeakMap()});
    const c=profileContexts.get(profile);
    if(!nativeRewriteIdentity(rewrites))return c.ordinary;
    if(!c.rewrites.has(rewrites))c.rewrites.set(rewrites,context());
    return c.rewrites.get(rewrites);
  }
  if(!nativeRewriteIdentity(rewrites))return ordinary;
  if(!contexts.has(rewrites))contexts.set(rewrites,context());
  return contexts.get(rewrites);
}
export {isNativeArithmeticRegion};
function graphCost(root,tick=()=>{}){
  const seen=new Set(),uses=new Map(),order=[];
  let arithmetic=0,operations=0;
  function visit(n){
    uses.set(n,(uses.get(n)??0)+1);
    if(seen.has(n))return;
    seen.add(n);tick();
    for(const a of n.args??[])visit(a);
    if(operation(n.op)){arithmetic+=weights[n.op];operations++;order.push(n);}
  }
  visit(root);
  const shared=order.filter(n=>uses.get(n)>1);
  return {cost:arithmetic+shared.length*bindingCost,operations,shared};
}
function buildPlan(expression,resolveCall,rewrites,model,baselineShared=false){
  let work=0,serial=0,reusedTemplates=0;
  const tick=(n=1)=>{work+=n;if(work>20000)throw new BudgetExhausted();};
  const charge=n=>tick(1+Math.ceil((n<0n?-n:n).toString(2).length/64));
  const nodes=new Map(),variables=new Set();
  function intern(key,body){
    if(!nodes.has(key))nodes.set(key,Object.freeze({id:++serial,...body}));
    return nodes.get(key);
  }
  const lit=value=>{charge(value);return intern("i:"+value,{op:"literal",value});};
  const variable=name=>{variables.add(name);return intern("v:"+name,{op:"var",name});};
  const value=n=>n.op==="literal"?n.value:undefined;
  function make(op,a,b){
    tick();
    const x=value(a),y=b===undefined?undefined:value(b);
    if(op==="neg"){
      if(x!==undefined)return lit(-x);
      if(a.op==="neg")return a.args[0];
    }else if(x!==undefined&&y!==undefined){
      charge(x);charge(y);
      return lit(op==="add"?x+y:op==="sub"?x-y:x*y);
    }else if(op==="add"){
      if(x===0n)return b;if(y===0n)return a;
    }else if(op==="sub"){
      if(a===b)return lit(0n);if(y===0n)return a;
      if(x===0n)return make("neg",b);
    }else if(op==="mul"){
      if(x===0n||y===0n)return lit(0n);
      if(x===1n)return b;if(y===1n)return a;
      if(x===-1n)return make("neg",b);if(y===-1n)return make("neg",a);
    }
    if((op==="add"||op==="mul")&&a.id>b.id)[a,b]=[b,a];
    const args=Object.freeze(b===undefined?[a]:[a,b]);
    const depth=1+Math.max(...args.map(n=>n.depth??0));
    if(depth>384)throw new BudgetExhausted();
    return intern(op+":"+args.map(n=>n.id).join(":"),{op,args,depth});
  }
  // A global candidate is compared with locally optimized arguments and
  // direct operations, plus a conservative dispatch estimate. Callee body
  // costs are deliberately omitted: this discourages indiscriminate inlining.
  // The baseline is a count of occurrences, not a traversal of them.
  // Accumulate exact BigInt costs over the DAG once. A node referenced
  // twice contributes twice to the expanded baseline but is visited once.
  const baselines=new Map();
  function baseline(e){
    if(baselines.has(e))return baselines.get(e);
    tick();
    let result;
    if(resolveCall&&isNativeArithmeticRegion(e)){
      const local=planNativeArithmetic(e,rewrites);
      if(local)result=[BigInt(local.afterCost),BigInt(local.afterOperations),0n];
    }
    if(!result){
      result=e.op==="call"?[BigInt(callCost),0n,1n]:operation(e.op)?[BigInt(weights[e.op]),1n,0n]:[0n,0n,0n];
      for(const child of e.args??[]){
        const cost=baseline(child);
        for(let i=0;i<3;i++)result[i]+=cost[i];
      }
    }
    baselines.set(e,result);return result;
  }
  const [originalCost,originalOperations,originalCalls]=baseline(expression);
  const instances=new Map(),inheritedRules=new Map();
  function instantiate(root,env){
    // A previously established callee plan is a compact, immutable
    // arithmetic template. Substitute the arguments into its DAG once.
    const memo=new Map();
    function visit(n){
      if(memo.has(n))return memo.get(n);
      tick();
      const result=n.op==="literal"?lit(n.value):n.op==="var"?env.get(n.name):
        make(n.op,...n.args.map(visit));
      memo.set(n,result);return result;
    }
    return visit(root);
  }
  const rootBindings=new Map();
  const lowered=new WeakMap();
  function lower(e,env=rootBindings,depth=0){
    // A shared source node may only reuse its value under the same
    // argument substitution. Each callee instance owns its bindings.
    let memo=lowered.get(env);
    if(!memo){memo=new Map();lowered.set(env,memo);}
    if(memo.has(e))return memo.get(e);
    tick();
    let result;
    if(e.op==="literal")result=lit(BigInt(e.value));
    else if(e.op==="var")result=env===rootBindings?variable(e.name):env.get(e.name);
    else if(e.op==="call"){
      if(!resolveCall||depth>=128)throw new BudgetExhausted();
      const resolved=resolveCall(e.callee);
      if(!resolved)throw new Error("Ineligible arithmetic invocation");
      const {fn,plan}=resolved;
      const args=e.args.map(a=>lower(a,env,depth));
      let instancesOf=instances.get(fn);
      if(!instancesOf){instancesOf=new Map();instances.set(fn,instancesOf);}
      const key=args.map(a=>a.id).join(",");
      if(instancesOf.has(key))result=instancesOf.get(key);
      else{
        const bindings=new Map(fn.parameters.map((p,i)=>[p.name,args[i]]));
        result=plan?(reusedTemplates++,instantiate(plan.root,bindings)):lower(fn.body,bindings,depth+1);
        for(const info of plan?.researchRules??[])inheritedRules.set(info.rule,info);
        instancesOf.set(key,result);
      }
    }else result=make(e.op,...e.args.map(a=>lower(a,env,depth)));
    memo.set(e,result);return result;
  }
  const original=lower(expression);
  const estimateBefore=model?.measure(expression,{shared:baselineShared,tick});
  const scores=model?new WeakMap():undefined;
  function scoreGraph(root,chargeWork=()=>{}){
    if(scores?.has(root)){chargeWork();return scores.get(root);}
    const score=graphCost(root,chargeWork);
    if(model){score.estimate=model.measure(root,{shared:true,tick:chargeWork});scores.set(root,score);}
    return score;
  }
  const rank=s=>model?s.estimate.rank:s.cost;
  let best=original,score=scoreGraph(best),method="total-region-dag",researchRules=[...inheritedRules.values()];
  function consider(candidate,label,rules=researchRules,proposed=scoreGraph(candidate)){
    if(rank(proposed)<rank(score)){best=candidate;score=proposed;method=label;researchRules=rules;}
  }
  if(score.cost!==0&&(model||originalCost>=4)){
    // Exact sparse normalization is a second candidate, not an obligatory
    // expansion. The cheap factored DAG remains available on exhaustion.
    try{
      const names=[...variables].sort(),basis=createNativeIntegerBasis(names,tick);
      const normal=basis.normalForm(original),terms=basis.terms(normal);
      // Multivariate Horner extraction groups terms on one variable at a
      // time. Prefer repeated variables; try the opposite order as well.
      // Powers use a shared squaring DAG rather than repeated multiplication.
      function power(v,n){
        tick();
        if(n===0)return lit(1n);if(n===1)return v;
        const half=power(v,Math.floor(n/2)),square=make("mul",half,half);
        return n%2?make("mul",square,v):square;
      }
      function horner(ts,reverse){
        tick(ts.length+1);
        if(!ts.length)return lit(0n);
        const counts=new Map();
        for(const t of ts)for(let i=0;i<t.powers.length;i+=2){
          tick();const id=t.powers[i];
          counts.set(id,(counts.get(id)??0)+1);
        }
        if(!counts.size)return lit(ts.reduce((sum,t)=>sum+t.coefficient,0n));
        const index=[...counts].sort((a,b)=>b[1]-a[1]||(reverse?b[0]-a[0]:a[0]-b[0]))[0][0];
        const grouped=new Map();
        for(const t of ts){
          const powers=[];let exponent=0;
          for(let i=0;i<t.powers.length;i+=2){
            if(t.powers[i]===index)exponent=t.powers[i+1];
            else powers.push(t.powers[i],t.powers[i+1]);
          }
          if(!grouped.has(exponent))grouped.set(exponent,[]);
          grouped.get(exponent).push({powers,coefficient:t.coefficient});
        }
        const exponents=[...grouped.keys()].sort((a,b)=>b-a),v=variable(names[index]);
        let previous=exponents[0],result=horner(grouped.get(previous),reverse);
        for(const exponent of exponents.slice(1)){
          result=make("add",make("mul",result,power(v,previous-exponent)),horner(grouped.get(exponent),reverse));
          previous=exponent;
        }
        return previous?make("mul",result,power(v,previous)):result;
      }
      function checkCandidate(candidate,label){
        // Same canonical normal form establishes exact ring equality. No
        // search or approximate samples participate in accepting a plan.
        if(candidate){
          const proposed=scoreGraph(candidate,model?tick:undefined);
          if(rank(proposed)<rank(score)&&basis.normalForm(candidate)===normal)
            consider(candidate,label,researchRules,proposed);
        }
      }
      function squareCandidate(){
        const coefficients=new Map(terms.map(t=>[t.powers.join(","),t.coefficient]));
        let factor=0n,pivot=-1;
        const abs=x=>x<0n?-x:x;
        const gcd=(a,b)=>{
          b=abs(b);
          while(b){charge(a);charge(b);[a,b]=[b,a%b];}
          return a;
        };
        for(const {powers,coefficient} of terms){
          tick(powers.length+1);
          const degree=powers.filter((_,i)=>i%2).reduce((a,b)=>a+b,0);
          if(degree>2)return;
          if(degree===2){
            factor=gcd(factor,coefficient);
            if(powers.length===2&&powers[1]===2)pivot=powers[0];
          }
        }
        if(pivot<0||factor===0n)return;
        const diagonal=coefficients.get(pivot+",2");
        if(diagonal<0n)factor=-factor;
        const root=integerSquareRoot(diagonal/factor,tick);
        if(root===0n||root*root!==diagonal/factor)return;
        const divisor=2n*factor*root;
        const linear=[];
        for(let i=0;i<names.length;i++){
          let coefficient;
          if(i===pivot)coefficient=root;
          else{
            const pair=i<pivot?[i,1,pivot,1]:[pivot,1,i,1];
            const cross=coefficients.get(pair.join(","))??0n;
            if(cross%divisor!==0n)return;
            coefficient=cross/divisor;
          }
          if(coefficient!==0n)linear.push(make("mul",lit(coefficient),variable(names[i])));
        }
        const offset=coefficients.get(pivot+",1")??0n;
        if(offset%divisor!==0n)return;
        const bias=offset/divisor;
        let form=lit(bias);
        for(const term of linear)form=make("add",form,term);
        charge(factor);charge(bias);
        const remainder=(coefficients.get("")??0n)-factor*bias*bias;
        return make("add",make("mul",lit(factor),make("mul",form,form)),lit(remainder));
      }
      checkCandidate(squareCandidate(),"polynomial-square");
      for(const reverse of [false,true])checkCandidate(horner(terms,reverse),"polynomial-horner");
    }catch(error){if(!(error instanceof BudgetExhausted))throw error;}
  }
  // Collective laws supply an additional candidate, not a replacement
  // for the built-in polynomial search. A separate work allowance keeps
  // exhausted learned matching from losing an already available plan.
  if(nativeRewriteIdentity(rewrites)&&score.cost>0){
    work=0;
    try{
      function rewrite(root,used){
        return mapNativeExpressionGraph([root],(n,args)=>{
          tick();
          let selected=args===undefined?n:make(n.op,...args);
          if(!operation(selected.op))return selected;
          const applicable=nativeRewritesFor(rewrites,selected);
          if(!applicable.length)return selected;
          let local=rank(scoreGraph(selected,tick));
          // Only strict cost improvements are adopted at a vertex. No
          // cycles or speculative equal-cost rewrite expansion.
          for(const {rule,info} of applicable){
            for(const bindings of matchNativeRewrite(rule,selected,tick)){
              const candidate=mapNativeExpressionGraph([rule.rhs],(e,children)=>{
                tick();
                return e.op==="literal"?lit(BigInt(e.value)):e.op==="var"?bindings.get(e.name):
                  make(e.op,...children);
              })[0];
              const cost=rank(scoreGraph(candidate,tick));
              if(cost<local){
                selected=candidate;local=cost;used.set(info.rule,info);break;
              }
            }
          }
          return selected;
        })[0];
      }
      for(const initial of new Set([original,best])){
        let root=initial,previous=rank(scoreGraph(root,tick));
        const used=new Map(inheritedRules);
        if(initial===best)for(const info of researchRules)used.set(info.rule,info);
        while(previous>0){
          const candidate=rewrite(root,used),proposed=scoreGraph(candidate,tick);
          if(rank(proposed)>=previous)break;
          consider(candidate,"research-polynomial",[...used.values()],proposed);
          root=candidate;previous=rank(proposed);
        }
      }
    }catch(error){if(!(error instanceof BudgetExhausted))throw error;}
  }
  // No-cost increase for this static arithmetic cost model. Never change
  // the source representation, or force an expensive algebraic candidate.
  if(model?!model.improves(score.estimate,estimateBefore):score.cost>=originalCost)return undefined;
  const count=(name,n)=>n<=BigInt(Number.MAX_SAFE_INTEGER)?{[name]:Number(n)}:
    {[name]:Number.MAX_SAFE_INTEGER,[name+"Exact"]:n.toString()};
  return Object.freeze({root:best,shared:Object.freeze(score.shared),method,
    ...(model?{arithmeticEstimate:model.describe(estimateBefore,score.estimate)}:{}),
    ...(researchRules.length?{researchRules:Object.freeze(researchRules.sort((a,b)=>a.rule.localeCompare(b.rule)))}:{}),
    ...count("beforeCost",originalCost),afterCost:score.cost,...count("beforeOperations",originalOperations),afterOperations:score.operations,
    ...(resolveCall?{...count("beforeCalls",originalCalls),afterCalls:0,instantiatedCalls:[...instances.values()].reduce((n,m)=>n+m.size,0),reusedTemplates}:{})});
}
export function planNativeArithmetic(expression,rewrites,model){
  if(!isNativeArithmeticRegion(expression)||!operation(expression.op))return undefined;
  const {plans}=planContext(rewrites,model);
  if(plans.has(expression))return plans.get(expression);
  let result;
  try{result=buildPlan(expression,undefined,rewrites,model);}catch(error){
    if(!(error instanceof BudgetExhausted))throw error;
    // A profile does not make a failed estimate evidence of a benefit.
    if(model)result=planNativeArithmetic(expression,rewrites);
  }
  plans.set(expression,result);return result;
}

// Compile a function's maximal eligible regions once. Both executable
// lowering and the agent report consume the same immutable plan.
function functionPlan(fn,classify,resolveCall,rewrites,profile){
  const selected=new Map(),changes=[];
  function visit(e,section,path){
    const model=profile?nativeArithmeticCostModel(fn,profile,{admitted:section==="body"}):undefined;
    if(isNativeArithmeticRegion(e)){
      record(e,section,path,planNativeArithmetic(e,rewrites,model));
      return;
    }
    if(resolveCall&&classify(e)){
      let plan;
      try{plan=buildPlan(e,resolveCall,model?undefined:rewrites);}catch(error){if(!(error instanceof BudgetExhausted))throw error;}
      if(plan){
        // The existing call-dispatch selection stays intact. Re-rank
        // the now-pure inlined graph without charging its shared vertices
        // twice; the estimate is explicitly scoped to that lowered graph.
        if(model){
          try{
            const refined=buildPlan(plan.root,undefined,rewrites,model,true);
            if(refined)plan=Object.freeze({...plan,root:refined.root,shared:refined.shared,
              afterCost:refined.afterCost,afterOperations:refined.afterOperations,method:refined.method,
              researchRules:Object.freeze([...new Map([...(plan.researchRules??[]),...(refined.researchRules??[])].map(r=>[r.rule,r])).values()]),
              arithmeticEstimate:Object.freeze({...refined.arithmeticEstimate,scope:"inlined-region"})});
          }catch(error){if(!(error instanceof BudgetExhausted))throw error;}
        }
        record(e,section,path,plan);return;
      }
    }
    for(let i=0;i<(e.args?.length??0);i++)visit(e.args[i],section,[...path,i]);
  }
  function record(e,section,path,plan){
    if(!plan)return;
    selected.set(e,plan);
    changes.push(Object.freeze({function:fn.name,section,path:Object.freeze(path),method:plan.method,
      beforeCost:plan.beforeCost,afterCost:plan.afterCost,
      beforeOperations:plan.beforeOperations,afterOperations:plan.afterOperations,
      ...(plan.researchRules?.length?{researchRules:plan.researchRules}:{}),
      ...(plan.arithmeticEstimate?{arithmeticEstimate:plan.arithmeticEstimate}:{}),
      ...(plan.beforeCostExact===undefined?{}:{beforeCostExact:plan.beforeCostExact}),
      ...(plan.beforeOperationsExact===undefined?{}:{beforeOperationsExact:plan.beforeOperationsExact}),
      ...(plan.beforeCalls===undefined?{}:{beforeCalls:plan.beforeCalls,afterCalls:0,instantiatedCalls:plan.instantiatedCalls,reusedTemplates:plan.reusedTemplates,
        ...(plan.beforeCallsExact===undefined?{}:{beforeCallsExact:plan.beforeCallsExact})})}));
  }
  fn.requires.forEach((e,i)=>visit(e,"requires",[i]));
  visit(fn.body,"body",[]);
  return Object.freeze({get:e=>selected.get(e),changes:Object.freeze(changes)});
}
export function nativeFunctionArithmeticPlan(fn,rewrites,profile){
  const {functionPlans}=planContext(rewrites,profile);
  if(!functionPlans.has(fn))functionPlans.set(fn,functionPlan(fn,undefined,undefined,rewrites,profile));
  return functionPlans.get(fn);
}

// A summary depends on the compiler-owned function and its direct child
// summaries, not the current whole-program hash. Editing a callee therefore
// invalidates affected callers transitively, while unrelated plans survive.
export function nativeProgramArithmeticPlans(program,rewrites,profile){
  const {programPlans,summaries,globalPlans}=planContext(rewrites,profile);
  if(programPlans.has(program))return programPlans.get(program);
  const byName=new Map(program.functions.map(f=>[f.name,f])),current=new Map();
  function summarize(name){
    if(current.has(name))return current.get(name);
    const fn=byName.get(name),deps=nativeDependencies(fn).map(summarize);
    const old=summaries.get(fn);
    if(old&&old.deps.length===deps.length&&deps.every((d,i)=>d===old.deps[i])){
      current.set(name,old);return old;
    }
    const callable=new Map(deps.filter(d=>d.total).map(d=>[d.fn.name,d.fn]));
    const cache=new WeakMap();
    function classify(e){
      if(cache.has(e))return cache.get(e);
      const total=isNativeArithmeticRegion(e)||e.type==="int"&&
        (operation(e.op)||e.op==="call"&&callable.has(e.callee))&&e.args.every(classify);
      cache.set(e,total);return total;
    }
    const total=fn.resultType==="int"&&!fn.requires.length&&fn.parameters.every(p=>p.type==="int")&&classify(fn.body);
    const result={fn,deps,total,classify,callable};
    summaries.set(fn,result);current.set(name,result);return result;
  }
  function prepare(summary){
    // Evaluate dependencies in postorder rather than recursively asking
    // every call site to recompile the same transitive callee.
    const pending=[[summary,false]];
    while(pending.length){
      const [s,ready]=pending.pop();
      if(globalPlans.has(s))continue;
      if(!s.callable.size){globalPlans.set(s,nativeFunctionArithmeticPlan(s.fn,rewrites,profile));continue;}
      if(!ready){
        pending.push([s,true]);
        for(const d of s.deps)if(d.total&&!globalPlans.has(d))pending.push([d,false]);
        continue;
      }
      const resolve=name=>{
        const d=summarize(name);
        if(!d.total)return undefined;
        // Keep the ordinary global arithmetic candidate as the starting
        // template, even if a learned callee plan has a different shape.
        // The same learned rules are considered after inlining, against
        // the optimized local-argument baseline and ordinary candidates.
        const plan=nativeRewriteIdentity(rewrites)||profile?nativeProgramArithmeticPlans(program).get(d.fn):globalPlans.get(d);
        // Every transitively total callee is a dependency of one of the
        // already prepared direct callees. Fall back to its body if its
        // executable plan retained the original root.
        return {fn:d.fn,plan:plan?.get(d.fn.body)};
      };
      globalPlans.set(s,functionPlan(s.fn,s.classify,resolve,rewrites,profile));
    }
    return globalPlans.get(summary);
  }
  const result=Object.freeze({get:fn=>prepare(summarize(fn.name))});
  programPlans.set(program,result);return result;
}

// Emit only the selected pure region. Shared expressions are evaluated once
// in topological order. Nested conditional branches keep their own region.
export function renderNativeArithmetic(plan,names){
  const shared=new Map(plan.shared.map((n,i)=>[n,"t"+i]));
  const operator={add:"+",sub:"-",mul:"*"};
  function expression(n,definition=false){
    if(!definition&&shared.has(n))return shared.get(n);
    if(n.op==="literal")return "("+n.value+"n)";
    if(n.op==="var")return names.get(n.name);
    if(n.op==="neg")return "(-"+expression(n.args[0])+")";
    return "("+expression(n.args[0])+operator[n.op]+expression(n.args[1])+")";
  }
  const declarations=plan.shared.map(n=>"const "+shared.get(n)+"="+expression(n,true)+";");
  return {declarations,expression:expression(plan.root)};
}

// --- Merged from src/native-arithmetic-opt.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Independently certified integer-ring rewrite patterns for the native
// arithmetic planner. A source experiment may prove equality only on its
// own contracts; the abstract rule must instead hold for all bindings.

const schema="gs-code/native-ring-rewrite-v1",certified=new WeakSet(),sets=new WeakMap();
class Exhausted extends Error {}
const commutative=op=>op==="add"||op==="mul";
const _r11g1_operation=op=>op==="add"||op==="sub"||op==="mul"||op==="neg";
const key=node=>node.op+":"+(node.args?.length??0);

// Parameter positions identify source bindings, but placeholder numbering
// follows the left-hand pattern, independently of names and unused inputs.
export function certifyNativeRewrite(before,after){
  if(before.resultType!=="int"||after.resultType!=="int"||
     before.parameters.length!==after.parameters.length||
     before.parameters.some((p,i)=>p.type!==after.parameters[i].type)||
     !_r11g1_operation(before.body.op)||!isNativeArithmeticRegion(before.body)||
     !isNativeArithmeticRegion(after.body))return;
  const slots=new Map(before.parameters.map((p,i)=>[p.name,i])),
    other=new Map(after.parameters.map((p,i)=>[p.name,i])),roles=new Map();
  let valid=true,work=0;
  const tick=(n=1)=>{if((work+=n)>20000)throw new Exhausted();};
  function normalize(root,bindings,declare){
    return mapNativeExpressionGraph([root],(e,args)=>{
      tick();
      if(e.op==="var"){
        const position=bindings.get(e.name);
        if(position===undefined){valid=false;return e;}
        if(!roles.has(position)){
          if(!declare){valid=false;return e;}
          roles.set(position,"$"+roles.size);
        }
        return {...e,name:roles.get(position)};
      }
      return args===undefined?e:{...e,args};
    })[0];
  }
  try{
    const [lhs,rhs]=shareNativeExpressionRoots([normalize(before.body,slots,true),normalize(after.body,other,false)]);
    if(!valid||nativeExpressionObjectHash(lhs)===nativeExpressionObjectHash(rhs))return;
    const names=[...roles.values()],basis=createNativeIntegerBasis(names,tick);
    const normal=basis.normalForm(lhs);
    if(basis.normalForm(rhs)!==normal)return;
    const graph=encodeNativeExpressionGraph([lhs,rhs]);
    const rule=Object.freeze({id:hashObject([schema,graph]),lhs,rhs,
      proof:hashObject([schema,names.length,basis.terms(normal).map(t=>[t.powers,t.coefficient.toString()])])});
    certified.add(rule);return rule;
  }catch(error){if(!(error instanceof Exhausted||error instanceof RangeError))throw error;}
}
// The set pins the exact accepted laws and source receipts for one
// compilation. Only locally certified rule objects enter the index.
export function createNativeRewriteSet(entries){
  const unique=new Map();
  for(const {rule,experiment,evidence} of entries){
    if(!certified.has(rule))throw new Error("Uncertified native rewrite");
    const origin=Object.freeze({experiment,evidence});
    const known=unique.get(rule.id);
    if(known){
      if(!known.origins.some(o=>o.experiment===experiment&&o.evidence===evidence))known.origins.push(origin);
    }else unique.set(rule.id,{rule,origins:[origin]});
  }
  const index=new Map(),descriptions=[];
  for(const {rule,origins} of [...unique.values()].sort((a,b)=>a.rule.id.localeCompare(b.rule.id))){
    origins.sort((a,b)=>String(a.experiment).localeCompare(String(b.experiment))||String(a.evidence).localeCompare(String(b.evidence)));
    const info=Object.freeze({rule:rule.id,proof:rule.proof,origins:Object.freeze(origins)});
    const entry=Object.freeze({rule,info}),bucket=key(rule.lhs);
    if(!index.has(bucket))index.set(bucket,[]);
    index.get(bucket).push(entry);descriptions.push(info);
  }
  if(!descriptions.length)return undefined;
  const result=Object.freeze({schema,identity:hashObject([schema,descriptions]),count:descriptions.length,
    rules:Object.freeze(descriptions)});
  for(const bucket of index.values())Object.freeze(bucket);
  sets.set(result,index);return result;
}
export const nativeRewriteIdentity=set=>sets.has(set)?set.identity:undefined;
export const nativeRewritesFor=(set,node)=>sets.get(set)?.get(key(node))??[];
// The planner's nodes are already structurally interned. Matching a
// repeated hole therefore uses object identity, not a tree expansion.
// Match both orders of commutative nodes, with the planner's work budget
// charging the actual branch copies and compared DAG pairs.
export function* matchNativeRewrite(rule,target,tick){
  if(!certified.has(rule))return;
  const branches=[{pending:[[rule.lhs,target]],matched:new Map(),bindings:new Map()}];
  while(branches.length){
    const {pending,matched,bindings}=branches.pop();
    let valid=true;
    while(pending.length){
      tick();
      const [pattern,node]=pending.pop();
      if(matched.has(pattern)){if(matched.get(pattern)!==node){valid=false;break;}continue;}
      matched.set(pattern,node);
      if(pattern.op==="var"){bindings.set(pattern.name,node);continue;}
      if(pattern.op!==node.op){valid=false;break;}
      if(pattern.op==="literal"){
        if(BigInt(pattern.value)!==BigInt(node.value)){valid=false;break;}
        continue;
      }
      if(pattern.args.length!==node.args?.length){valid=false;break;}
      if(commutative(pattern.op)&&pattern.args[0]!==pattern.args[1]&&node.args[0]!==node.args[1]){
        tick(pending.length+matched.size+bindings.size+1);
        branches.push({pending:[...pending,[pattern.args[1],node.args[0]],[pattern.args[0],node.args[1]]],
          matched:new Map(matched),bindings:new Map(bindings)});
      }
      for(let i=pattern.args.length-1;i>=0;i--)pending.push([pattern.args[i],node.args[i]]);
    }
    if(valid)yield bindings;
  }
}
