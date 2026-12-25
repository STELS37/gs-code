import { mapNativeExpressionGraph, nativeExpressionObjectHash, shareNativeExpressionRoots, evaluateNativeGraph } from './native-expression-graph.mjs';
import { nativeIntegerBox } from './native-arithmetic-cost.mjs';
import { nativeLinearProduct } from './native-constructive-linear.mjs';
import { simplifyConstructiveExpression, areGuardsMutuallyExclusive } from './native-constructive-simplify.mjs';
import { nativeLazyOperators, nativeSequenceObservationMatches } from './native-semantics.mjs';
import { nativeRecordFields, isNativeGenericSequenceType, nativeSequenceElementType, nativeChoiceCases, isNativeChoiceType } from './native-values.mjs';

// Construct a result directly from relations over one typed output.
// The caller supplies the exact algebraic isolator and owns verification.
// Both declaration authoring and repair use this same semantic constructor.

const yes={op:"literal",type:"bool",value:true},one={op:"literal",type:"int",value:"1"};
const isTrue=e=>e.op==="literal"&&e.value===true;
const no={op:"literal",type:"bool",value:false};
const isFalse=e=>e.op==="literal"&&e.value===false;
const inverse=e=>isTrue(e)?no:isFalse(e)?yes:e.op==="not"?e.args[0]:negate(e);
const conditional=(condition,a,b)=>isTrue(condition)?a:{op:"if",type:a.type,args:[condition,a,b]};
const both=(a,b)=>isTrue(a)?b:isTrue(b)?a:{op:"and",type:"bool",args:[a,b]};
const either=(a,b)=>isTrue(a)||isTrue(b)?yes:{op:"or",type:"bool",args:[a,b]};
const negate=a=>({op:"not",type:"bool",args:[a]});
function reduce(values,combine){
  if(!values.length)return yes;
  while(values.length>1){
    const next=[];
    for(let i=0;i<values.length;i+=2)next.push(i+1<values.length?combine(values[i],values[i+1]):values[i]);
    values=next;
  }
  return values[0];
}
// For feasible interval conjunctions, preserve the nearest baseline
// value. Exact equalities and overlapping guards share this construction.
function intervalResult({baseline,rows,resultName,isolate,force,syntheticBaseline=false,assumptions=null,piecewiseOnly=false}){
  if(baseline.type!=="int")return;
  let novel=force,found=false;
  const zero={op:"literal",type:"int",value:"0"},one={op:"literal",type:"int",value:"1"};
  const groups=new Map();
  let effectiveRows=rows;
  if(piecewiseOnly){
    const unpacked=productClauses(rows,resultName,assumptions);
    const guardKeys=new Set(unpacked.filter(c=>!c.contract).map(c=>nativeExpressionObjectHash(c.guard)));
    if(guardKeys.size<2)return;
    effectiveRows=unpacked.map(c=>({guard:c.guard,predicates:[c.predicate],contract:c.contract}));
    novel=true;
  }
  let unisolated=false;
  for(const {guard,predicates,contract} of effectiveRows){
    if(contract)continue;
    const key=nativeExpressionObjectHash(guard);
    let group=groups.get(key);
    if(!group){group={guard,lower:new Map(),upper:new Map(),exact:new Map(),scaledLower:new Map(),scaledUpper:new Map()};groups.set(key,group);}
    const stack=predicates.slice().reverse(),visited=new Set();
    while(stack.length){
      const predicate=stack.pop();
      if(visited.has(predicate))continue;
      visited.add(predicate);
      if(predicate.op==="and"){stack.push(predicate.args[1],predicate.args[0]);continue;}
      if(isTrue(predicate))continue;
      const bound=isolate(predicate,resultName);
      if(bound){
        found=true;
        if(bound.kind!=="exact"||!predicate.args.some(a=>a.op==="var"&&a.name===resultName))novel=true;
        group[bound.kind].set(nativeExpressionObjectHash(bound.expression),bound.expression);
        continue;
      }
      // One-sided unbounded scaled witness fallback for non-divisible a*result >= E / b*result <= F.
      let isolatedScaled=false;
      if(["lt","lte","gt","gte"].includes(predicate.op)&&predicate.args?.length===2&&predicate.args.every(a=>a.type==="int")){
        const [a,b]=predicate.args;
        const [L,R]=predicate.op==="lte"?[a,b]:predicate.op==="lt"?[{op:"add",type:"int",args:[a,one]},b]:
          predicate.op==="gte"?[b,a]:[{op:"add",type:"int",args:[b,one]},a];
        const form=isolate({op:"eq",type:"bool",args:[{op:"sub",type:"int",args:[L,R]},zero]},resultName,{affine:true});
        if(form?.coefficient){
          if(form.coefficient>0n){
            group.scaledUpper.set(nativeExpressionObjectHash(form.expression)+":"+form.coefficient,{coeff:form.coefficient,expr:form.expression});
          }else{
            const rhs=form.expression.op==="neg"?form.expression.args[0]:
              form.expression.op==="literal"?{op:"literal",type:"int",value:String(-BigInt(form.expression.value))}:
              {op:"neg",type:"int",args:[form.expression]};
            group.scaledLower.set(nativeExpressionObjectHash(rhs)+":"+(-form.coefficient),{coeff:-form.coefficient,expr:rhs});
          }
          found=true;novel=true;isolatedScaled=true;
        }
      }
      if(!isolatedScaled)unisolated=true;
    }
  }
  if(!novel||!found||(piecewiseOnly&&unisolated))return;
  const choose=(left,right,lower)=>conditional({op:lower?"lt":"gt",type:"bool",args:[left,right]},right,left);
  function extremum(values,lower){
    return values.size?reduce([...values.values()],(a,b)=>choose(a,b,lower)):undefined;
  }
  const groupList=[...groups.values()];
  let body=baseline;
  for(let gi=0;gi<groupList.length;gi++){
    const {guard,lower,upper,exact,scaledLower,scaledUpper}=groupList[gi];
    // One-sided scaled bounds: if no opposite bound exists, a*v >= E is satisfied by v = max(E, 0)
    // and b*v <= F is satisfied by v = min(F, 0), without division.
    const effLower=new Map(lower),effUpper=new Map(upper);
    let usedScaledLower=false,usedScaledUpper=false,usedExtremalUpper=false,usedExtremalLower=false;
    if(scaledLower.size&&!upper.size&&!scaledUpper.size){
      usedScaledLower=true;
      for(const {expr} of scaledLower.values()){
        const suf=choose(zero,expr,true);
        effLower.set(nativeExpressionObjectHash(suf),suf);
      }
    }else if(scaledUpper.size&&!lower.size&&!scaledLower.size){
      usedScaledUpper=true;
      for(const {expr} of scaledUpper.values()){
        const suf=choose(zero,expr,false);
        effUpper.set(nativeExpressionObjectHash(suf),suf);
      }
    }else if(scaledLower.size&&upper.size&&!scaledUpper.size){
      // Exact Extremal Endpoint Theorem: with a*v >= E (a >= 2) and unit upper bounds v <= U_k,
      // if any feasible integer exists, U = min(U_k) is guaranteed to satisfy all bounds without division.
      usedExtremalUpper=true;
    }else if(scaledUpper.size&&lower.size&&!scaledLower.size){
      // Dual Exact Extremal Endpoint Theorem: with b*v <= F (b >= 2) and unit lower bounds v >= L_j,
      // if any feasible integer exists, L = max(L_j) is guaranteed to satisfy all bounds without division.
      usedExtremalLower=true;
    }else if(piecewiseOnly&&(scaledLower.size||scaledUpper.size)&&!exact.size){
      return;
    }else if(!exact.size&&!effLower.size&&!effUpper.size){
      continue;
    }
    const lo=extremum(effLower,true),hi=extremum(effUpper,false);
    let projected=exact.values().next().value;
    if(!projected){
      if(syntheticBaseline&&usedScaledLower&&lo)projected=lo;
      else if(syntheticBaseline&&usedScaledUpper&&hi)projected=hi;
      else if(syntheticBaseline&&usedExtremalUpper&&hi)projected=hi;
      else if(syntheticBaseline&&usedExtremalLower&&lo)projected=lo;
      else if(!syntheticBaseline&&(usedScaledLower||usedScaledUpper||usedExtremalUpper||usedExtremalLower)){
        const checks=[];
        const checkLower=usedScaledLower||usedExtremalUpper;
        for(const {coeff,expr} of (checkLower?scaledLower:scaledUpper).values()){
          const lhs={op:"mul",type:"int",args:[{op:"literal",type:"int",value:String(coeff)},body]};
          checks.push({op:checkLower?"gte":"lte",type:"bool",args:[lhs,expr]});
        }
        for(const expr of lower.values())checks.push({op:"gte",type:"bool",args:[body,expr]});
        for(const expr of upper.values())checks.push({op:"lte",type:"bool",args:[body,expr]});
        const okCond=reduce(checks,both);
        const fallback=(usedScaledLower||usedExtremalLower)?lo:hi;
        projected=conditional(okCond,body,fallback);
      }else if(syntheticBaseline&&(isTrue(guard)||piecewiseOnly)&&(lo||hi)){
        projected=lo&&hi?(effLower.size<=effUpper.size?lo:hi):lo??hi;
      }else{
        projected=hi?choose(body,hi,false):body;
        if(lo)projected=conditional({op:"lt",type:"bool",args:[body,lo]},lo,projected);
      }
    }
    if(piecewiseOnly&&syntheticBaseline&&gi===0)body=projected;
    else if(projected!==body)body=conditional(guard,projected,body);
  }
  return body;
}
// Result-dependence is a structural fact shared by the constructive paths.
const resultVariable=(node,name)=>node.op==="var"&&node.name===name;
const sameExpression=(a,b)=>a===b||nativeExpressionObjectHash(a)===nativeExpressionObjectHash(b);
const integerComparison=e=>["eq","ne","lt","lte","gt","gte"].includes(e.op)&&
  e.args?.length===2&&e.args.every(a=>a.type==="int");
function resultDependence(roots,resultName){
  const facts=new Map();
  mapNativeExpressionGraph(roots,(node,children)=>{
    const dependent=resultVariable(node,resultName)||!!children?.some(Boolean);
    facts.set(node,dependent);return dependent;
  });
  return facts;
}
function exactValue(node,resultName,isolate,dependent){
  if(node.op!=="eq")return;
  const [a,b]=node.args;
  if(resultVariable(a,resultName)&&!dependent.get(b))return b;
  if(resultVariable(b,resultName)&&!dependent.get(a))return a;
  const bound=isolate(node,resultName);
  if(bound?.kind==="exact")return bound.expression;
}
// Specialize all occurrences of one shared decision in a comparison.
// This exposes ordinary affine boundaries without distributing unrelated
// decisions into a Cartesian product. The original relation is still proved.
function splitResultComparison(predicate,resultName,isolate,dependent=resultDependence([predicate],resultName)){
  if(!integerComparison(predicate)||!dependent.get(predicate))return;
  const stack=predicate.args.slice().reverse(),seen=new Set();
  let decision;
  while(stack.length){
    const node=stack.pop();
    if(seen.has(node)||!dependent.get(node))continue;
    seen.add(node);
    if(node.op==="if"&&node.type==="int"){decision=node.args[0];break;}
    for(let i=(node.args?.length??0)-1;i>=0;i--)stack.push(node.args[i]);
  }
  if(!decision)return;
  const identity=nativeExpressionObjectHash(decision);
  const bounds=[1,2].map(branch=>{
    const [specialized]=mapNativeExpressionGraph([predicate],(node,args)=>{
      if(node.op==="if"&&node.type==="int"&&nativeExpressionObjectHash(node.args[0])===identity)
        return args[branch];
      return args===undefined||args.every((a,i)=>a===node.args[i])?node:{...node,args};
    });
    return isolate(specialized.op==="ne"?{...specialized,op:"eq"}:specialized,resultName);
  });
  if(bounds.some(Boolean))return {decision,independent:!dependent.get(decision),bounds};
}
const opposite=Object.freeze({eq:"ne",ne:"eq",lt:"gte",gte:"lt",lte:"gt",gt:"lte"});
function complementary(a,b){
  return a.op==="not"&&sameExpression(a.args[0],b)||b.op==="not"&&sameExpression(a,b.args[0])||
    Object.hasOwn(opposite,a.op)&&opposite[a.op]===b.op&&
    a.args.every((arg,i)=>sameExpression(arg,b.args[i]));
}
// A partition of inputs with a uniquely determined result in each part
// is already executable. Construct the decision directly rather than
// enumerate boundary witnesses and retest the complete relation.
function functionalResult({baseline,rows,resultName,isolate}){
  const tasks=rows.filter(row=>!row.contract);
  if(tasks.length!==1)return;
  const {guard,predicates}=tasks[0],dependent=resultDependence(predicates,resultName);
  if(![...dependent].some(([node,value])=>value&&(node.op==="or"||node.op==="if")))return;
  const exact=value=>({value,piecewise:false}),piecewise=(condition,a,b)=>
    ({value:conditional(condition,a.value,b.value),piecewise:true});
  const facts=mapNativeExpressionGraph(predicates,(node,children)=>{
    if(!dependent.get(node)||node.type!=="bool")return;
    const args=node.args??[];
    if(resultVariable(node,resultName))return exact(yes);
    if(node.op==="not"&&resultVariable(args[0],resultName))
      return exact({op:"literal",type:"bool",value:false});
    if(node.op==="eq"){
      const value=exactValue(node,resultName,isolate,dependent);
      if(value)return exact(value);
      const split=splitResultComparison(node,resultName,isolate,dependent);
      if(split?.independent&&split.bounds.every(b=>b?.kind==="exact"))
        return piecewise(split.decision,...split.bounds.map(b=>exact(b.expression)));
    }
    if(node.op==="and")return children[0]??children[1];
    if(node.op==="if"&&!dependent.get(args[0])&&children[1]&&children[2])
      return piecewise(args[0],children[1],children[2]);
    if(node.op==="or"&&children.every(Boolean)&&args.every(a=>a.op==="and"&&!dependent.get(a.args[0]))&&
      complementary(args[0].args[0],args[1].args[0]))
      return piecewise(args[0].args[0],children[0],children[1]);
  });
  const solution=facts.find(f=>f?.piecewise);
  if(solution)return conditional(guard,solution.value,baseline);
}
// Substitute the requested result into the shared relation graph. Retain
// every result-independent vertex, including expensive input expressions.
function relationTester(rows,resultName){
  const roots=rows.flatMap(row=>row.predicates),dependent=resultDependence(roots,resultName);
  return value=>{
    const mapped=mapNativeExpressionGraph(roots,(node,args)=>
      resultVariable(node,resultName)?value:args===undefined?node:{...node,args},
      node=>!dependent.get(node));
    let offset=0;
    return reduce(rows.map(({guard,predicates})=>{
      const terms=mapped.slice(offset,offset+predicates.length);offset+=predicates.length;
      return conditional(guard,reduce(terms,both),yes);
    }),both);
  };
}
function orderedChoices(choices,fallback){
  if(!choices.length)return fallback;
  const choice=reduce(choices,(a,b)=>({
    condition:either(a.condition,b.condition),
    value:conditional(a.condition,a.value,b.value)
  }));
  return conditional(choice.condition,choice.value,fallback);
}
// A disjunction of exact (possibly guarded) equalities has a finite
// witness set. Its own equality is established by construction, so only
// remaining obligations need to be tested for each alternative.
function finiteResult({baseline,rows,resultName,isolate}){
  if(baseline.type==="bool")return;
  const tasks=rows.filter(row=>!row.contract);
  if(tasks.length!==1)return;
  const task=tasks[0],predicate=task.predicates.find(e=>e.op==="or");
  if(!predicate)return;
  const dependent=resultDependence([predicate],resultName),alternatives=[],seen=new Set(),stack=[predicate];
  while(stack.length){
    let node=stack.pop(),guard=yes;
    if(seen.has(node))continue;
    seen.add(node);
    if(node.op==="or"){stack.push(node.args[1],node.args[0]);continue;}
    while(node.op==="and"){
      const [left,right]=node.args;
      if(!dependent.get(left)){guard=both(guard,left);node=right;}
      else if(!dependent.get(right)){guard=both(guard,right);node=left;}
      else break;
    }
    const value=exactValue(node,resultName,isolate,dependent);
    if(!value)return;
    alternatives.push({guard,value});
  }
  if(!alternatives.length)return;
  const remaining=rows.map(row=>row===task?{...row,predicates:row.predicates.filter(e=>e!==predicate)}:row)
    .filter(row=>row.predicates.length);
  const admissible=relationTester(remaining,resultName),valid=relationTester(rows,resultName);
  const choices=alternatives.map(({guard,value})=>({condition:both(guard,admissible(value)),value}));
  return conditional(valid(baseline),baseline,conditional(task.guard,orderedChoices(choices,baseline),baseline));
}
// Normalize a translated integer coordinate: a shared input expression
// plus an exact constant. Independent non-additive terms are opaque,
// retaining their original semantics and identity.
function translatedIntegers(expressions){
  return mapNativeExpressionGraph(expressions,(node,children)=>{
    if(node.op==="literal"&&node.type==="int")return {offset:BigInt(node.value)};
    const [a,b]=children??[];
    if(node.op==="neg"&&!a.base)return {offset:-a.offset};
    if(node.op==="add"){
      if(!a.base)return {base:b.base,offset:a.offset+b.offset};
      if(!b.base)return {base:a.base,offset:a.offset+b.offset};
    }
    if(node.op==="sub"&&!b.base)return {base:a.base,offset:a.offset-b.offset};
    return {base:node,offset:0n};
  });
}
// In one translated coordinate, interval intersection and finite point
// subtraction are compile-time set operations. Project to the closest
// remaining integer, preserving every already admissible baseline.
// The balanced selector visits only the relevant surviving interval.
function translatedIntervalResult({baseline,rows,resultName,isolate}){
  if(baseline.type!=="int")return;
  const bounds=[];
  let guard,guardKey,exclusions=0,ranges=0;
  for(const row of rows){
    if(row.contract&&!isTrue(row.guard))return;
    const stack=row.predicates.slice().reverse(),seen=new Set();
    while(stack.length){
      const predicate=stack.pop();
      if(seen.has(predicate))continue;
      seen.add(predicate);
      if(isTrue(predicate))continue;
      if(predicate.op==="and"){stack.push(predicate.args[1],predicate.args[0]);continue;}
      const excluded=predicate.op==="ne",
        bound=isolate(excluded?{...predicate,op:"eq"}:predicate,resultName);
      if(!bound||excluded&&bound.kind!=="exact")return;
      if(!row.contract){
        const key=nativeExpressionObjectHash(row.guard);
        if(guardKey!==undefined&&key!==guardKey)return;
        guard=row.guard;guardKey=key;
      }
      bounds.push({kind:excluded?"excluded":bound.kind,expression:bound.expression});
      if(excluded)exclusions++;else ranges++;
    }
  }
  // The existing exact, convex, and unbounded exclusion constructors
  // remain the canonical representations for their simpler fragments.
  if(!guard||exclusions<2||!ranges)return;
  const parts=translatedIntegers([...bounds.map(b=>b.expression),baseline]),prior=parts.pop(),base=parts[0].base,
    identity=base&&nativeExpressionObjectHash(base),sameBase=p=>(p.base&&nativeExpressionObjectHash(p.base))===identity;
  if(parts.some(p=>!sameBase(p)))return;
  let lower,upper;
  const holes=new Set();
  for(const [i,bound] of bounds.entries()){
    const value=parts[i].offset;
    if(bound.kind==="excluded"){holes.add(value);continue;}
    if(bound.kind!=="upper")lower=lower===undefined||value>lower?value:lower;
    if(bound.kind!=="lower")upper=upper===undefined||value<upper?value:upper;
  }
  if(lower!==undefined&&upper!==undefined&&lower>upper)return;
  const intervals=[],ordered=[...holes].filter(v=>(lower===undefined||v>=lower)&&(upper===undefined||v<=upper))
    .sort((a,b)=>a<b?-1:a>b?1:0);
  let start=lower;
  for(const value of ordered){
    if(start===undefined||start<value)intervals.push({lo:start,hi:value-1n});
    start=value+1n;
  }
  if(upper===undefined||start===undefined||start<=upper)intervals.push({lo:start,hi:upper});
  if(!intervals.length)return;
  const int=value=>({op:"literal",type:"int",value:String(value)}),
    offset=base?{op:"sub",type:"int",args:[baseline,base]}:baseline,
    absolute=value=>!base?int(value):value===0n?base:{op:"add",type:"int",args:[base,int(value)]},
    compare=(op,value)=>({op,type:"bool",args:[offset,int(value)]});
  // A baseline expressed in the same coordinate can be projected entirely
  // during construction, without emitting a runtime selector.
  if(sameBase(prior)){
    let best,distance;
    for(const {lo,hi} of intervals){
      const value=lo!==undefined&&prior.offset<lo?lo:hi!==undefined&&prior.offset>hi?hi:prior.offset,
        delta=value<prior.offset?prior.offset-value:value-prior.offset;
      if(distance===undefined||delta<distance){best=value;distance=delta;}
      if(delta===0n)return baseline;
    }
    return conditional(guard,absolute(best),baseline);
  }
  function select(lo,hi){
    if(hi-lo===1){
      const range=intervals[lo];
      let value=baseline;
      if(range.hi!==undefined)value=conditional(compare("gt",range.hi),absolute(range.hi),value);
      if(range.lo!==undefined)value=conditional(compare("lt",range.lo),absolute(range.lo),value);
      return value;
    }
    const mid=lo+Math.floor((hi-lo)/2),
      // Arithmetic right shift is exact floor division for negative sums.
      split=(intervals[mid-1].hi+intervals[mid].lo)>>1n;
    return conditional(compare("lte",split),select(lo,mid),select(mid,hi));
  }
  return conditional(guard,select(0,intervals.length),baseline);
}
// A finite set of excluded integers does not need an adjacent witness
// test for every endpoint. When the baseline is excluded, an integer
// strictly below every forbidden value is a constructive witness.
function exclusionResult({baseline,rows,resultName,isolate}){
  if(baseline.type!=="int")return;
  const forbidden=new Map();
  let taskGuard,taskKey;
  for(const row of rows){
    const stack=row.predicates.slice(),seen=new Set();
    while(stack.length){
      const predicate=stack.pop();
      if(seen.has(predicate))continue;
      seen.add(predicate);
      if(isTrue(predicate))continue;
      if(predicate.op==="and"){stack.push(predicate.args[1],predicate.args[0]);continue;}
      if(predicate.op!=="ne"||predicate.args.length!==2)return;
      const bound=isolate({...predicate,op:"eq"},resultName);
      if(bound?.kind!=="exact")return;
      if(row.contract){
        if(!isTrue(row.guard))return;
      }else{
        const key=nativeExpressionObjectHash(row.guard);
        if(taskKey!==undefined&&key!==taskKey)return;
        taskKey=key;taskGuard=row.guard;
      }
      forbidden.set(nativeExpressionObjectHash(bound.expression),bound.expression);
    }
  }
  // Retain the existing single-point witness identity. For multiple
  // points the same balanced extremum is shared by the entire relation.
  if(!taskGuard||forbidden.size<2)return;
  const least=reduce([...forbidden.values()],(left,right)=>
    conditional({op:"lt",type:"bool",args:[left,right]},left,right));
  const outside={op:"sub",type:"int",args:[least,one]};
  const valid=relationTester(rows,resultName);
  return conditional(taskGuard,conditional(valid(baseline),baseline,outside),baseline);
}
// For fixed inputs, a Boolean combination of isolated integer comparisons
// is constant between consecutive boundaries. A feasible integer is the
// baseline or a boundary/adjacent integer. Boolean outputs have just two
// possible values. No expansion into disjunctive normal form is needed.
// Unsupported residual predicates remain in the candidate tests and in
// the independent proof obligations, not treated as established facts.
function booleanResult(options){
  const {baseline,rows,resultName,isolate,force}=options,type=baseline.type;
  if(type!=="int"&&type!=="bool")return;
  const endpoints=new Map();
  let complex=false,mentionsResult=false,taskHasRange=false;
  const nonConvex=e=>e.op==="if"||e.type==="bool"&&(["or","not","ne"].includes(e.op)||
    e.op==="eq"&&e.args[0].type==="bool");
  function addEndpoint(expression,guard){
    const key=nativeExpressionObjectHash(expression),prior=endpoints.get(key);
    if(prior){
      if(nativeExpressionObjectHash(prior.guard)!==nativeExpressionObjectHash(guard))
        prior.guard=either(prior.guard,guard);
    }else endpoints.set(key,{expression,guard});
  }
  function collect(predicates,guard,taskGoal){
    const seen=new Set(),stack=predicates.slice().reverse();
    let dependent;
    function addBound(bound,domain){
      addEndpoint(bound.expression,domain);
      // Strict bounds have already been shifted by the isolator.
      // Include complementary regions on the other side.
      if(bound.kind!=="upper")addEndpoint({op:"sub",type:"int",args:[bound.expression,one]},domain);
      if(bound.kind!=="lower")addEndpoint({op:"add",type:"int",args:[bound.expression,one]},domain);
    }
    while(stack.length){
      const e=stack.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="var"&&e.name===resultName){
        if(taskGoal){mentionsResult=true;if(type==="bool")complex=true;}
      }
      if(type==="bool"&&e.op==="eq"&&e.args.some(a=>a.op==="var"&&a.name===resultName)&&
        !e.args.every(a=>a.op==="var"&&a.name===resultName)){
        // Keep the existing exact equality path for ordinary repairs.
        const other=e.args.find(a=>!(a.op==="var"&&a.name===resultName));
        let nestedResult=false;
        mapNativeExpressionGraph([other],n=>{if(n.op==="var"&&n.name===resultName)nestedResult=true;});
        if(taskGoal)mentionsResult=true;
        if(!nestedResult)continue;
      }
      if(taskGoal&&nonConvex(e))complex=true;
      if(type==="int"){
        const bound=isolate(e.op==="ne"?{...e,op:"eq"}:e,resultName);
        if(bound){
          if(taskGoal){mentionsResult=true;if(bound.kind!=="exact")taskHasRange=true;}
          addBound(bound,guard);
          continue;
        }
        if(integerComparison(e)){
          dependent??=resultDependence(predicates,resultName);
          const split=splitResultComparison(e,resultName,isolate,dependent);
          if(split){
            if(taskGoal){mentionsResult=true;complex=true;}
            for(const [i,bound] of split.bounds.entries())if(bound)
              addBound(bound,split.independent?both(guard,i===0?split.decision:negate(split.decision)):guard);
          }
        }
      }
      for(const child of e.args??[])stack.push(child);
    }
  }
  for(const {guard,predicates,contract} of rows)if(!contract)collect(predicates,guard,true);
  const taskComplex=complex||force&&type==="bool";
  if(!mentionsResult||!taskComplex&&!taskHasRange)return;
  // The admissible result space is the intersection of new goals with
  // the existing contract. Even a convex task can need disjunctive
  // construction when the contract has holes or disconnected regions.
  const contracts=rows.filter(row=>row.contract);
  if(!taskComplex){
    let contractComplex=false;
    mapNativeExpressionGraph(contracts.flatMap(row=>row.predicates),(node,children)=>{
      const dependent=node.op==="var"&&node.name===resultName||!!children?.some(Boolean);
      if(dependent&&nonConvex(node))contractComplex=true;
      return dependent;
    });
    if(!contractComplex)return;
  }
  for(const {guard,predicates} of contracts)collect(predicates,guard,false);
  const valid=relationTester(rows,resultName);
  if(type==="bool")return conditional(valid(baseline),baseline,negate(baseline));
  if(!endpoints.size)return;
  const choices=[...endpoints.values()].map(({expression,guard})=>
    ({condition:both(guard,valid(expression)),value:expression}));
  // When only the contract is disjunctive, retain the ordinary interval
  // projection whenever it is admissible. Search boundaries only when
  // the new interval and the old contract require a different witness.
  if(!taskComplex){
    const preferred=intervalResult(options);
    if(preferred)choices.unshift({condition:valid(preferred),value:preferred});
  }
  const preserved=valid(baseline);
  let body=baseline;
  for(let i=choices.length-1;i>=0;i--)body=conditional(choices[i].condition,choices[i].value,body);
  body=conditional(preserved,baseline,body);
  const [depth]=mapNativeExpressionGraph([body],(_node,children)=>
    children?.length?1+Math.max(...children):0);
  // Preserve existing compact straight-line choices when they fit.
  // Otherwise use an ordered decision tree, not a deeper source limit.
  return depth<=128?body:conditional(preserved,baseline,orderedChoices(choices,baseline));
}
// A product contract uses the same input-guarded clauses as task repair.
// Expose independent Boolean decisions without enumerating result values.
// Any residual relation stays intact for the existing proof obligations.
function intCmpInterval(pred){
  if(!pred)return null;
  let op=pred.op,args=pred.args;
  if(op==="not"&&args?.length===1&&args[0]&&Object.hasOwn(opposite,args[0].op)){
    op=opposite[args[0].op];
    args=args[0].args;
  }
  if(!Object.hasOwn(opposite,op)||args?.length!==2||args[0].type!=="int"||args[1].type!=="int")return null;
  const [a,b]=args;
  const intLit=e=>e?.op==="literal"&&e.type==="int"&&e.value.length<=128?BigInt(e.value):null;
  const aLit=intLit(a),bLit=intLit(b);
  let key,c;
  if(bLit!==null&&aLit===null){key=nativeExpressionObjectHash(a);c=bLit;}
  else if(aLit!==null&&bLit===null){
    key=nativeExpressionObjectHash(b);c=aLit;
    op={lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq",ne:"ne"}[op];
  }else{
    const ha=nativeExpressionObjectHash(a),hb=nativeExpressionObjectHash(b);
    if(ha<=hb){key=ha+"-"+hb;c=0n;}
    else{key=hb+"-"+ha;c=0n;op={lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq",ne:"ne"}[op];}
  }
  if(op==="eq")return {key,lo:c,hi:c};
  if(op==="gt")return {key,lo:c+1n,hi:null};
  if(op==="gte")return {key,lo:c,hi:null};
  if(op==="lt")return {key,lo:null,hi:c-1n};
  if(op==="lte")return {key,lo:null,hi:c};
  if(op==="ne")return {key,ne:c};
  return null;
}
function mutuallyExclusiveGuards(a,b,depth=0,assumptions=null){
  if(depth>4)return false;
  if(complementary(a,b))return true;
  if(a.op==="or")return mutuallyExclusiveGuards(a.args[0],b,depth+1,assumptions)&&mutuallyExclusiveGuards(a.args[1],b,depth+1,assumptions);
  if(b.op==="or")return mutuallyExclusiveGuards(a,b.args[0],depth+1,assumptions)&&mutuallyExclusiveGuards(a,b.args[1],depth+1,assumptions);
  const flat=expr=>{
    const out=[],stack=[expr],seen=new Set();
    while(stack.length){
      const e=stack.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="and")stack.push(e.args[1],e.args[0]);
      else out.push(e);
    }
    return out;
  };
  const ca=flat(a),cb=flat(b);
  for(const p of ca){
    if(p.op==="or"&&mutuallyExclusiveGuards(p,b,depth+1,assumptions))return true;
    const ip=intCmpInterval(p);
    for(const q of cb){
      if(q.op==="or"&&mutuallyExclusiveGuards(p,q,depth+1,assumptions))return true;
      if(complementary(p,q))return true;
      if(ip){
        const iq=intCmpInterval(q);
        if(iq&&ip.key===iq.key){
          if(ip.ne!==undefined&&iq.lo!==undefined&&iq.hi!==undefined&&iq.lo===ip.ne&&iq.hi===ip.ne)return true;
          if(iq.ne!==undefined&&ip.lo!==undefined&&ip.hi!==undefined&&ip.lo===iq.ne&&ip.hi===iq.ne)return true;
          if(ip.ne===undefined&&iq.ne===undefined){
            if((ip.hi!==null&&iq.lo!==null&&ip.hi<iq.lo)||(iq.hi!==null&&ip.lo!==null&&iq.hi<ip.lo))return true;
          }
        }
      }
    }
  }
  return areGuardsMutuallyExclusive(a,b,assumptions);
}
function productClauses(rows,resultName,assumptions=null){
  const out=[];
  const intersect=(a,b)=>isFalse(a)||isFalse(b)||complementary(a,b)?no:sameExpression(a,b)?a:both(a,b);
  for(const row of rows){
    const dependent=resultDependence(row.predicates,resultName),
      pending=row.predicates.slice().reverse().map(predicate=>({predicate,guard:row.guard})),seen=new Set(),
      start=out.length,budget=32*(dependent.size+1);
    let work=0;
    while(pending.length){
      if(++work>budget){
        // Shared conditional graphs may have exponentially many paths.
        // Retain the ordinary conjunction form if splitting is costly.
        out.length=start;
        const stack=row.predicates.slice().reverse(),visited=new Set();
        while(stack.length){
          const predicate=stack.pop();
          if(visited.has(predicate))continue;
          visited.add(predicate);
          if(predicate.op==="and")stack.push(predicate.args[1],predicate.args[0]);
          else out.push({predicate,guard:row.guard,contract:row.contract});
        }
        break;
      }
      const {predicate,guard}=pending.pop();
      if(isFalse(guard))continue;
      const key=nativeExpressionObjectHash(predicate)+":"+nativeExpressionObjectHash(guard);
      if(seen.has(key))continue;
      seen.add(key);
      const [a,b,c]=predicate.args??[];
      if(predicate.op==="and"){
        pending.push({predicate:b,guard},{predicate:a,guard});continue;
      }
      if(predicate.op==="if"&&predicate.type==="bool"&&!dependent.get(a)){
        if(sameExpression(b,c))pending.push({predicate:b,guard});
        else pending.push({predicate:c,guard:intersect(guard,inverse(a))},{predicate:b,guard:intersect(guard,a)});
        continue;
      }
      // Lift input-only conditional expressions containing result-dependent arms out of
      // comparison predicates (e.g. result.x == if(flag, result.y + 1, result.y - 1) or
      // if(flag, result.x, result.y) >= k) so downstream linear/affine solvers see pure rows.
      if(["eq","ne","lt","lte","gt","gte"].includes(predicate.op)&&predicate.args?.length===2){
        let liftedIf=null;
        mapNativeExpressionGraph([predicate],n=>{
          if(!liftedIf&&n.op==="if"&&n.args?.length===3&&!dependent.get(n.args[0])&&
            (dependent.get(n.args[1])||dependent.get(n.args[2]))){
            liftedIf=n;
          }
        });
        if(liftedIf){
          const substIf=(root,replacement)=>mapNativeExpressionGraph([root],(n,args)=>{
            if(n===liftedIf)return replacement;
            return args===undefined||args.every((v,i)=>v===n.args[i])?n:{...n,args};
          })[0];
          const [cond,tArm,fArm]=liftedIf.args;
          const tPred=substIf(predicate,tArm),fPred=substIf(predicate,fArm);
          // Recompute dependence lazily for newly constructed nodes so nested lifts work cleanly.
          for(const [node,val] of resultDependence([tPred,fPred],resultName))dependent.set(node,val);
          if(sameExpression(tPred,fPred))pending.push({predicate:tPred,guard});
          else pending.push({predicate:fPred,guard:intersect(guard,inverse(cond))},{predicate:tPred,guard:intersect(guard,cond)});
          continue;
        }
      }
      if(predicate.op==="or"){
        if(!dependent.get(a)&&dependent.get(b)){
          pending.push({predicate:b,guard:intersect(guard,inverse(a))});continue;
        }
        if(!dependent.get(b)&&dependent.get(a)){
          pending.push({predicate:a,guard:intersect(guard,inverse(b))});continue;
        }
        // Flatten N-way piecewise disjunctions (g1 && P1) || (g2 && P2) || ... || (gk && Pk)
        // when the input-only guards g1..gk are pairwise mutually exclusive.
        const disjuncts=[],orStack=[predicate];
        while(orStack.length&&disjuncts.length<=12){
          const cur=orStack.pop();
          if(cur.op==="or")orStack.push(cur.args[1],cur.args[0]);
          else disjuncts.push(cur);
        }
        if(disjuncts.length>=2&&disjuncts.length<=12&&disjuncts.every(d=>d.op==="and")){
          function split(branch){
            const conditions=[],terms=[],stack=[branch],visited=new Set();
            while(stack.length){
              const e=stack.pop();
              if(visited.has(e))continue;
              visited.add(e);
              if(e.op==="and"){stack.push(e.args[1],e.args[0]);continue;}
              (dependent.get(e)?terms:conditions).push(e);
            }
            if(conditions.length&&terms.length)
              return {guard:reduce(conditions,both),terms};
          }
          const parts=disjuncts.map(split);
          if(parts.every(Boolean)){
            let pairwiseExclusive=true;
            for(let i=0;i<parts.length&&pairwiseExclusive;i++){
              for(let j=i+1;j<parts.length;j++){
                if(!mutuallyExclusiveGuards(parts[i].guard,parts[j].guard,0,assumptions)){pairwiseExclusive=false;break;}
              }
            }
            if(pairwiseExclusive){
              for(let k=parts.length-1;k>=0;k--){
                const choice=parts[k];
                for(let i=choice.terms.length-1;i>=0;i--)
                  pending.push({predicate:choice.terms[i],guard:intersect(guard,choice.guard)});
              }
              continue;
            }
            // Priority disjointification for overlapping N-way piecewise disjunctions:
            // (g1 && P1) || (g2 && P2) || ... -> strengthen each gk with !g_j for any prior
            // overlapping g_j (j < k). Resulting guards are pairwise disjoint by construction
            // and their union equals g1 || ... || gk, so any witness satisfies the disjunction.
            for(let k=parts.length-1;k>=0;k--){
              const choice=parts[k];
              let effGuard=choice.guard;
              for(let j=0;j<k;j++){
                if(!mutuallyExclusiveGuards(parts[j].guard,choice.guard,0,assumptions)){
                  effGuard=intersect(effGuard,inverse(parts[j].guard));
                }
              }
              if(isFalse(effGuard))continue;
              for(let i=choice.terms.length-1;i>=0;i--)
                pending.push({predicate:choice.terms[i],guard:intersect(guard,effGuard)});
            }
            continue;
          }
        }
      }
      out.push({predicate,guard,contract:row.contract});
    }
  }
  return out;
}
// Construct a fixed-shape integer product from its component relations.
// The existing integer isolator is a unit-pivot elimination kernel. Work
// on a sparse incidence graph and keep solved definitions as shared terms;
// do not enumerate possible vectors or construct a second numeric theory.
function fixedVectorResult({baseline,rows,resultName,isolate,force,syntheticBaseline=false,assumptions=null}){
  if(baseline.type!=="ints")return;
  const zero={op:"literal",type:"int",value:"0"},
    integer=n=>({op:"literal",type:"int",value:String(n)}),
    literal=n=>n?.op==="literal"&&n.type==="int"?BigInt(n.value):undefined,
    result=n=>n?.op==="var"&&n.name===resultName,
    projection=(n,op)=>n?.op===op&&result(n.args[0]);
  const clauses=productClauses(rows,resultName,assumptions),observed=new Set();
  let shape,taskShape=false;
  for(const {predicate:e,guard,contract} of clauses){
    if(isTrue(guard)&&e.op==="eq"){
      const [a,b]=e.args;
      const n=projection(a,"ints_len")?literal(b):projection(b,"ints_len")?literal(a):undefined;
      if(n!==undefined){
        if(n<0n||shape!==undefined&&shape!==n)return;
        shape=n;if(!contract)taskShape=true;
      }
    }
  }
  const baseWidth=baseline.op==="ints"?baseline.args.length:undefined;
  // Piecewise dynamic-shape vector construction: when no unconditional constant
  // length exists, handle pairwise mutually exclusive guarded length specs
  // (e.g. (n<=0 && ints_len(result)==0) || (n>0 && ints_len(result)==2 && ...)).
  if(shape===undefined){
    const byGuard=new Map();
    let conflict=false;
    for(const {predicate:e,guard,contract} of clauses){
      if(isTrue(guard)||isFalse(guard)||e.op!=="eq")continue;
      const [a,b]=e.args;
      const n=projection(a,"ints_len")?literal(b):projection(b,"ints_len")?literal(a):undefined;
      if(n===undefined)continue;
      if(n<0n||n>16n){conflict=true;break;}
      const gk=nativeExpressionObjectHash(guard);
      const prev=byGuard.get(gk);
      if(prev){
        if(prev.shape!==n){conflict=true;break;}
        if(!contract)prev.taskShape=true;
      }else byGuard.set(gk,{guard,shape:n,taskShape:!contract});
    }
    const branches=[...byGuard.values()];
    if(!conflict&&branches.length>=2&&branches.length<=8&&branches.some(b=>b.taskShape)){
      let pairwiseExclusive=true;
      for(let i=0;i<branches.length&&pairwiseExclusive;i++){
        for(let j=i+1;j<branches.length;j++){
          if(!mutuallyExclusiveGuards(branches[i].guard,branches[j].guard,0,assumptions)){
            pairwiseExclusive=false;break;
          }
        }
      }
      if(pairwiseExclusive){
        const bodies=[];
        let allSolved=true;
        for(const br of branches){
          const bShape=br.shape,bWidth=Number(bShape);
          if(bWidth===0){
            bodies.push({op:"ints",type:"ints",args:[]});
            continue;
          }
          const brAssumptions=assumptions?[...assumptions,br.guard]:[br.guard];
          const brClauses=[];
          for(const c of clauses){
            if(isTrue(c.guard)){brClauses.push(c);continue;}
            if(sameExpression(c.guard,br.guard)){brClauses.push({...c,guard:yes});continue;}
            if(!mutuallyExclusiveGuards(c.guard,br.guard,0,assumptions))brClauses.push(c);
          }
          const brObserved=new Set();
          mapNativeExpressionGraph(brClauses.map(c=>c.predicate),n=>{
            if(projection(n,"ints_get")){
              const i=literal(n.args[1]);
              if(i!==undefined&&i>=0n&&i<bShape)brObserved.add(i);
            }
          });
          if(bShape>BigInt((baseWidth??0)+brObserved.size)){allSolved=false;break;}
          const brFields=Array.from({length:bWidth},(_,i)=>({op:"var",type:"int",name:"$field_"+i}));
          const brProject=root=>mapNativeExpressionGraph([root],(n,args)=>{
            if(result(n))return null;
            if(projection(n,"ints_len"))return integer(bShape);
            if(projection(n,"ints_get")){
              const i=literal(n.args[1]);
              if(i===undefined)return null;
              return i>=0n&&i<bShape?brFields[Number(i)]:args[2];
            }
            return args?.includes(null)?null:args===undefined?n:{...n,args};
          })[0];
          const brBase=i=>baseWidth!==undefined?(baseline.args[i]??zero):
            {op:"ints_get",type:"int",args:[baseline,integer(i),zero]};
          const solved=solveProductCoordinates({
            fields:brFields,clauses:brClauses,project:brProject,base:brBase,isolate,
            forceShape:br.taskShape&&bShape!==BigInt(baseWidth??-1),
            syntheticBaseline,assumptions:brAssumptions,
            compose:vals=>({op:"ints",type:"ints",args:brFields.map(f=>vals.get(f.name))})
          });
          if(!solved){allSolved=false;break;}
          bodies.push(solved);
        }
        if(allSolved&&bodies.length===branches.length){
          if(syntheticBaseline){
            let acc=bodies[bodies.length-1];
            for(let i=bodies.length-2;i>=0;i--)acc=conditional(branches[i].guard,bodies[i],acc);
            return acc;
          }
          let acc=baseline;
          for(let i=bodies.length-1;i>=0;i--)acc=conditional(branches[i].guard,bodies[i],acc);
          return acc;
        }
      }
    }
    // An explicit constant shape or an existing literal product determines
    // the finite set of coordinates. Do not invent a length for an opaque
    // collection or allocate an enormous vector from a lone length literal.
    if(force||baseWidth===undefined)return;
    shape=BigInt(baseWidth);
  }
  mapNativeExpressionGraph(clauses.map(c=>c.predicate),n=>{
    if(projection(n,"ints_get")){
      const i=literal(n.args[1]);
      if(i!==undefined&&i>=0n&&i<shape)observed.add(i);
    }
  });
  // Dense materialization must be supported by actual component terms or
  // the baseline product. Sparse/opaque shapes retain the ordinary search.
  if(shape>BigInt((baseWidth??0)+observed.size))return;
  const width=Number(shape),fields=Array.from({length:width},(_,i)=>
    ({op:"var",type:"int",name:"$field_"+i}));
  // Rewrite only projections at statically known coordinates. Raw result
  // uses and dynamic indices remain obligations for the final verifier.
  function project(root){
    return mapNativeExpressionGraph([root],(n,args)=>{
      if(result(n))return null;
      if(projection(n,"ints_len"))return integer(shape);
      if(projection(n,"ints_get")){
        const i=literal(n.args[1]);
        if(i===undefined)return null;
        return i>=0n&&i<shape?fields[Number(i)]:args[2];
      }
      return args?.includes(null)?null:args===undefined?n:{...n,args};
    })[0];
  }
  const base=i=>baseWidth!==undefined?(baseline.args[i]??zero):
    {op:"ints_get",type:"int",args:[baseline,integer(i),zero]};
  return solveProductCoordinates({fields,clauses,project,base,isolate,forceShape:taskShape&&shape!==BigInt(baseWidth??-1),
    syntheticBaseline,assumptions,
    compose:solved=>({op:"ints",type:"ints",args:fields.map(f=>solved.get(f.name))})});
}

// The same sparse unit-pivot elimination handles a fixed integer vector
// and a named heterogeneous product. Coordinates keep their actual types.
// Guarded equations are simultaneous relations, not independent field
// assignments. Partition only within a connected coordinate component;
// unrelated conditions must never create a Cartesian product of cases.
// The leaf uses the ordinary sparse elimination kernel.
function guardedProductCoordinates({fields,clauses,project,base,isolate,forceShape,syntheticBaseline=false,assumptions=null,compose}){
  if(!clauses.some(c=>!c.contract&&!isTrue(c.guard)))return;
  const indices=new Map(fields.map((f,i)=>[f.name,i])),parent=fields.map((_,i)=>i),entries=[];
  function root(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const projected=clauses.map(c=>({...c,predicate:project(c.predicate)})).filter(c=>c.predicate);
  // Each equation joins exactly the coordinates it actually mentions.
  // Walk each shared predicate once, preserving its typed input operands.
  for(const clause of projected){
    const names=new Set();
    mapNativeExpressionGraph([clause.predicate],n=>{
      if(n.op==="var"&&indices.has(n.name))names.add(indices.get(n.name));
    });
    const coordinates=[...names];
    if(!coordinates.length)continue;
    for(let i=1;i<coordinates.length;i++)parent[root(coordinates[i])]=root(coordinates[0]);
    entries.push({...clause,coordinates});
  }
  const components=new Map();
  for(const [i,field] of fields.entries()){
    const key=root(i);
    let component=components.get(key);
    if(!component){component={fields:[],entries:[]};components.set(key,component);}
    component.fields.push(field);
  }
  for(const entry of entries)components.get(root(entry.coordinates[0])).entries.push(entry);
  if(![...components.values()].some(c=>
    c.entries.some(e=>!e.contract&&!isTrue(e.guard))))return;
  const bases=new Map(fields.map((f,i)=>[f.name,base(i)])),solved=new Map(bases);
  // The ordinary constructive path remains available if a component
  // has too many distinct overlapping conditions for this bounded
  // symbolic construction. No constraint or proof is discarded.
  const exhausted=Symbol("guarded product construction effort"),
    budget=32*(fields.length+entries.length+1);
  let work=0;
  const tick=n=>{if((work+=n)>budget)throw exhausted;};
  const replace=(expression,values)=>mapNativeExpressionGraph([expression],(n,args)=>{
    if(n.op==="var"&&values.has(n.name))return values.get(n.name);
    return args===undefined||args.every((v,i)=>v===n.args[i])?n:{...n,args};
  })[0];
  try{
    for(const component of components.values()){
      const localFields=component.fields,local=component.entries;
      if(!local.some(e=>!e.contract))continue;
      const initial=new Map(localFields.map(f=>[f.name,bases.get(f.name)]));
      const solve=(active,unconditional)=> {
        tick(active.length+localFields.length);
        return solveProductCoordinates({fields:localFields,clauses:unconditional?
          active.map(e=>({...e,guard:yes})):active,project:e=>e,
          base:i=>initial.get(localFields[i].name),isolate,forceShape,syntheticBaseline,
          compose:values=>values,partition:false})??initial;
      };
      let values;
      if(local.every(e=>isTrue(e.guard)))values=solve(local,false);
      else{
        const active=[],decisions=[],byGuard=new Map();
        for(const entry of local){
          const guard=entry.guard;
          if(isTrue(guard)){active.push(entry);continue;}
          if(guard.op==="literal"&&guard.value===false)continue;
          const key=nativeExpressionObjectHash(guard);
          let choice=byGuard.get(key);
          if(!choice){
            let decision=decisions.find(d=>complementary(d.guard,guard));
            if(decision)choice=decision.no;
            else{
              decision={guard,yes:[],no:[]};decisions.push(decision);
              choice=decision.yes;
            }
            byGuard.set(key,choice);
          }
          choice.push(entry);
        }
        const taken=[];
        function select(i){
          tick(1);
          if(i===decisions.length)return active.some(e=>!e.contract)?solve(active,true):initial;
          const {guard,yes:positive,no:negative}=decisions[i],start=active.length;
          if(taken.some(g=>mutuallyExclusiveGuards(g,guard,0,assumptions))){
            active.push(...negative);const b=select(i+1);active.length=start;
            return b;
          }
          taken.push(guard);active.push(...positive);const a=select(i+1);active.length=start;taken.pop();
          active.push(...negative);const b=select(i+1);active.length=start;
          return new Map(localFields.map(({name})=>{
            const left=a.get(name),right=b.get(name);
            return [name,sameExpression(left,right)?left:conditional(guard,left,right)];
          }));
        }
        values=select(0);
      }
      for(const [name,value] of values)solved.set(name,value);
    }
    return compose(solved,replace);
  }catch(error){if(error!==exhausted)throw error;}
}
function solveProductCoordinates({fields,clauses,project,base,isolate,forceShape=false,syntheticBaseline=false,assumptions=null,compose,partition=true}){
  if(partition){
    const guarded=guardedProductCoordinates({fields,clauses,project,base,isolate,forceShape,syntheticBaseline,assumptions,compose});
    if(guarded)return guarded;
  }
  let taskField=false;
  const fieldSet=new Set(fields.map(f=>f.name));
  const definitions=new Map(),incidence=new Map(),entries=[],queue=[],queued=new Set(),pivotNames=new Set();
  const integerFields=new Set(fields.filter(f=>f.type==="int").map(f=>f.name));
  function dependencies(root){
    const names=new Set();
    mapNativeExpressionGraph([root],n=>{if(n.op==="var"&&fieldSet.has(n.name))names.add(n.name);});
    return names;
  }
  const replace=(root,values)=>mapNativeExpressionGraph([root],(n,args)=>{
    if(n.op==="var"&&values.has(n.name))return values.get(n.name);
    return args===undefined||args.every((v,i)=>v===n.args[i])?n:{...n,args};
  })[0];
  function enqueue(entry){
    if(entry.deps.size&&entry.predicate.op==="eq"&&isTrue(entry.guard)&&!queued.has(entry)){
      queued.add(entry);queue.push(entry);
    }
  }
  function attach(entry){
    entry.deps=dependencies(entry.predicate);
    for(const name of entry.deps){
      let adjacent=incidence.get(name);if(!adjacent)incidence.set(name,adjacent=new Set());
      adjacent.add(entry);
      if(integerFields.has(name)&&entry.predicate.op==="eq"&&isTrue(entry.guard))pivotNames.add(name);
    }
  }
  for(const clause of clauses){
    const predicate=project(clause.predicate);
    if(!predicate)continue;
    const entry={...clause,predicate};attach(entry);entries.push(entry);
    if(!entry.contract&&entry.deps.size)taskField=true;
  }
  if(!forceShape&&!taskField)return;
  // Prefer already isolated equations. Substitution can expose further
  // exact equations, including systems with unit pivots but no initially
  // isolated component. Only incident relations are rebuilt.
  for(const entry of entries.slice().sort((a,b)=>a.deps.size-b.deps.size))enqueue(entry);
  let cursor=0,constructed=false;
  function define(name,value){
    definitions.set(name,value);
    const affected=[...(incidence.get(name)??[])],replacement=new Map([[name,value]]);
    for(const entry of affected){
      for(const dependency of entry.deps)incidence.get(dependency).delete(entry);
      entry.predicate=replace(entry.predicate,replacement);
      attach(entry);enqueue(entry);
    }
  }
  // The scalar isolator also exposes an exact constant coefficient
  // and its residual expression. If no unit pivot exists, synthesize
  // one by integer row combinations, without introducing division.
  // Only incident equalities participate; guarded/inequality relations
  // remain obligations of the original system.
  const literal=value=>({op:"literal",type:"int",value:String(value)}),
    scale=(value,k)=>k===1n?value:k===-1n?{op:"neg",type:"int",args:[value]}:
      k===0n?literal(0):{op:"mul",type:"int",args:[literal(k),value]},
    sum=(a,b)=>({op:"add",type:"int",args:[a,b]});
  function primitivePivot(name){
    let divisor,rhs;
    for(const entry of incidence.get(name)??[]){
      if(entry.predicate.op!=="eq"||!isTrue(entry.guard))continue;
      const form=isolate(entry.predicate,name,{affine:true});
      if(!form?.coefficient||dependencies(form.expression).has(name))continue;
      let {coefficient,expression}=form;
      if(coefficient<0n){coefficient=-coefficient;expression=scale(expression,-1n);}
      if(divisor===undefined){divisor=coefficient;rhs=expression;}
      else if(coefficient%divisor!==0n){
        // Extended Euclid: u*divisor + v*coefficient = gcd.
        // Each derived row is an exact consequence of both premises.
        let a=divisor,b=coefficient,u=1n,v=0n,c=0n,d=1n;
        while(b){const q=a/b;[a,b]=[b,a-q*b];[u,c]=[c,u-q*c];[v,d]=[d,v-q*d];}
        rhs=u===0n?scale(expression,v):v===0n?scale(rhs,u):sum(scale(rhs,u),scale(expression,v));
        divisor=a;
      }
      if(divisor===1n)return rhs;
    }
    // A nonunit gcd can still give an exact integer expression if the
    // combined right-hand polynomial is divisible by that coefficient.
    // Reuse the ordinary scaled isolator instead of adding a quotient
    // operator or assuming divisibility from the surrounding domain.
    if(divisor!==undefined){
      const lhs=scale({op:"var",type:"int",name},divisor),
        bound=isolate({op:"eq",type:"bool",args:[lhs,rhs]},name);
      if(bound?.kind==="exact"&&!dependencies(bound.expression).has(name))return bound.expression;
    }
  }
  function eliminate(){
    for(;;){
      while(cursor<queue.length){
        const entry=queue[cursor++];queued.delete(entry);
        const orderedDeps=[...entry.deps].sort((a,b)=>(incidence.get(a)?.size??0)-(incidence.get(b)?.size??0));
        for(const name of orderedDeps){
          const value=exactValue(entry.predicate,name,isolate,resultDependence([entry.predicate],name));
          if(!value||dependencies(value).has(name))continue;
          define(name,value);constructed=true;break;
        }
      }
      if(!pivotNames.size)break;
      let name=null,bestDeg=Infinity;
      for(const cand of pivotNames){
        const deg=incidence.get(cand)?.size??0;
        if(deg<bestDeg){bestDeg=deg;name=cand;}
      }
      pivotNames.delete(name);
      if(definitions.has(name))continue;
      const value=primitivePivot(name);
      if(value){define(name,value);constructed=true;}
    }
  }
  eliminate();
  // Joint inequalities must be solved before selecting free coordinates.
  // Choosing each baseline independently can destroy a feasible product.
  const unresolved=fields.map((field,index)=>({field,index})).filter(({field})=>!definitions.has(field.name));
  if(unresolved.length>1&&entries.some(e=>e.deps.size>1)){
    if(entries.some(e=>e.deps.size>1&&e.predicate.op!=="eq")){
      const differences=nativeDifferenceProduct({fields:unresolved.map(e=>e.field),entries,
        base:i=>base(unresolved[i].index),isolate,preserveBaseline:!syntheticBaseline});
      if(differences){
        for(const [name,value] of differences){define(name,value);constructed=true;}
        eliminate();
      }
    }
    const remaining=fields.map((field,index)=>({field,index})).filter(({field})=>!definitions.has(field.name));
    if(remaining.length>1&&entries.some(e=>e.deps.size>1)){
      const linear=nativeLinearProduct({fields:remaining.map(e=>e.field),entries,
        base:i=>base(remaining[i].index),isolate,preserveBaseline:!syntheticBaseline});
      if(linear){
        for(const [name,value] of linear){define(name,value);constructed=true;}
        eliminate();
      }
    }
    const stillRemaining=fields.map((field,index)=>({field,index})).filter(({field})=>!definitions.has(field.name));
    if(stillRemaining.length>1&&entries.some(e=>e.deps.size>1)){
      const affine=nativeAffineProduct({fields:stillRemaining.map(e=>e.field),entries,
        base:i=>base(stillRemaining[i].index),isolate,preserveBaseline:!syntheticBaseline});
      if(affine){
        for(const [name,value] of affine){define(name,value);constructed=true;}
        eliminate();
      }
    }
  }
  for(const [i,field] of fields.entries()){
    if(definitions.has(field.name))continue;
    const local=[...(incidence.get(field.name)??[])].filter(e=>e.deps.size===1);
    const scalarRows=local.map(e=>({guard:e.guard,predicates:[e.predicate],contract:e.contract}));
    let candidate=scalarRows.some(r=>!r.contract)?nativeConstructiveResults({
      baseline:base(i),rows:scalarRows,resultName:field.name,isolate,force:true,syntheticBaseline
    }).next().value:undefined;
    if(!candidate){
      let value=base(i),changed=false;
      for(const row of scalarRows){
        if(row.contract)continue;
        const exact=exactValue(row.predicates[0],field.name,isolate,resultDependence(row.predicates,field.name));
        if(exact){value=conditional(row.guard,exact,value);changed=true;}
      }
      if(changed)candidate=value;
    }
    if(candidate&&!dependencies(candidate).size){
      define(field.name,candidate);constructed=true;
    }else define(field.name,base(i));
    eliminate();
  }
  if(!constructed&&!forceShape)return;
  // Reverse elimination resolves free coordinates first. Earlier symbolic
  // definitions reference only later coordinates and retain shared nodes.
  const solved=new Map();
  for(const [name,value] of [...definitions].reverse())
    solved.set(name,replace(value,solved));
  return compose(solved,replace);
}
const label=value=>({op:"literal",type:"text",value});
function recordNode(type,entries){
  return {op:"record",type,args:entries.flatMap(([name,value])=>[label(name),value])};
}
function fieldNode(value,name,type){
  if(value.op==="record"){
    for(let i=0;i<value.args.length;i+=2)if(value.args[i].value===name)return value.args[i+1];
  }
  return {op:"field",type,args:[value,label(name)]};
}
export function nativeDefaultExpression(type){
  const cases=nativeChoiceCases(type);
  if(cases)return {op:"variant",type,args:[label(type),label(cases[0].name),nativeDefaultExpression(cases[0].type)]};
  if(isNativeGenericSequenceType(type))return {op:"seq",type,args:[label(nativeSequenceElementType(type))]};
  const fields=nativeRecordFields(type);
  if(fields)return recordNode(type,fields.map(f=>[f.name,nativeDefaultExpression(f.type)]));
  return type==="int"?{op:"literal",type:"int",value:"0"}:
    type==="bool"?{op:"literal",type:"bool",value:false}:
    type==="text"?label(""):type==="ints"?{op:"ints",type:"ints",args:[]}:undefined;
}
function fixedRecordResult({baseline,rows,resultName,isolate,syntheticBaseline=false,assumptions=null}){
  if(!nativeRecordFields(baseline.type))return;
  const fields=[],bases=[],clauses=productClauses(rows,resultName,assumptions);
  function template(type,value){
    const descriptor=nativeRecordFields(type);
    if(!descriptor){
      const field={op:"var",type,name:"$field_"+fields.length};
      fields.push(field);bases.push(value);return field;
    }
    const byName=new Map(descriptor.map(f=>[f.name,f]));
    const order=value.op==="record"?value.args.filter((_,i)=>i%2===0).map(e=>byName.get(e.value)):descriptor;
    return recordNode(type,order.map(f=>[f.name,template(f.type,fieldNode(value,f.name,f.type))]));
  }
  const product=template(baseline.type,baseline);
  function project(root){
    return mapNativeExpressionGraph([root],(node,args)=>{
      if(resultVariable(node,resultName))return product;
      if(node.op==="field")return fieldNode(args[0],args[1].value,node.type);
      return args===undefined||args.every((v,i)=>v===node.args[i])?node:{...node,args};
    })[0];
  }
  // Equality of a structural product is the conjunction of its leaf
  // equalities. Use the same coordinates for a whole-record assignment
  // as for individually authored component relations.
  const projected=[];
  for(const clause of clauses){
    const pending=[project(clause.predicate)],seen=new Set();
    while(pending.length){
      const predicate=pending.pop();
      if(seen.has(predicate))continue;
      seen.add(predicate);
      const [a,b]=predicate.args??[];
      const members=predicate.op==="eq"?nativeRecordFields(a.type):undefined;
      if(members){
        for(let i=members.length-1;i>=0;i--){
          const {name,type}=members[i];
          pending.push({op:"eq",type:"bool",args:[fieldNode(a,name,type),fieldNode(b,name,type)]});
        }
      }else projected.push({...clause,predicate});
    }
  }
  return solveProductCoordinates({fields,clauses:projected,project:e=>e,base:i=>bases[i],isolate,syntheticBaseline,assumptions,
    compose:(solved,replace)=>replace(product,solved)});
}

// Invert exact observation laws, not the size of the sequence. A
// symbolic index can describe an immutable update or concatenation of
// arbitrarily long, recursively typed collections. The candidate is
// still checked against all original postconditions.
function observedSequenceResult({baseline,rows,resultName,assumptions}){
  if(!nativeSequenceElementType(baseline.type))return;
  const prefix=baseline.type==="ints"?"ints":"seq",get=prefix+"_get",
    read=e=>e?.op===get&&e.args[0].type===baseline.type,
    node=(op,...args)=>({op,type:baseline.type,args});
  let body=baseline,changed=false;
  for(const {predicate,guard,contract} of productClauses(rows,resultName,assumptions)){
    if(contract||predicate.op!=="eq")continue;
    const [a,b]=predicate.args,
      projection=e=>read(e)&&resultVariable(e.args[0],resultName),
      observation=projection(a)?a:projection(b)?b:undefined,
      desired=observation===a?b:a;
    if(!observation||desired.op!=="if")continue;
    const dependent=resultDependence([predicate],resultName);
    if(dependent.get(desired)||observation.args.slice(1).some(e=>dependent.get(e)))continue;
    const [,index,fallback]=observation.args,[condition,yesValue,noValue]=desired.args;
    const sameRead=e=>read(e)&&sameExpression(e.args[1],index)&&sameExpression(e.args[2],fallback);
    const matches=sequence=>nativeSequenceObservationMatches({...observation,args:[sequence,index,fallback]},desired,nativeExpressionObjectHash);
    let candidate;
    if(sameRead(yesValue)&&read(noValue)&&sameExpression(noValue.args[2],fallback)){
      const joined=node(prefix+"_concat",yesValue.args[0],noValue.args[0]);
      if(matches(joined))candidate=joined;
    }
    if(!candidate&&sameRead(noValue)){
      const pending=[condition],seen=new Set();
      while(pending.length){
        const e=pending.pop();
        if(seen.has(e))continue;
        seen.add(e);
        if(e.op==="and"){pending.push(...e.args);continue;}
        if(e.op!=="eq")continue;
        const [left,right]=e.args,at=sameExpression(left,index)?right:sameExpression(right,index)?left:undefined;
        if(at?.type!=="int")continue;
        const updated=node(prefix+"_set",noValue.args[0],at,yesValue);
        if(matches(updated)){candidate=updated;break;}
      }
    }
    if(candidate){body=conditional(guard,candidate,body);changed=true;}
  }
  if(changed)return body;
}
// A universal indexed equality over a source sequence specifies a map.
// The fold has its ordinary typed ABI: accumulator, element, index,
// followed by immutable captures. Expose the pointwise projection to
// both construction and independent proof, without enumerating values.
export function nativePointwiseEquation(fold,resolve,acceptTarget){
  if(!["fold","seq_fold"].includes(fold.op)||fold.type!=="bool"||!isTrue(fold.args[1]))return;
  const step=resolve(fold.callee);
  if(!step||step.requires.length||step.body.op!=="and"||step.parameters.length!==fold.args.length+1)return;
  const variable=p=>({op:"var",type:p.type,name:p.name}),
    [acc,element,index,...captures]=step.parameters.map(variable);
  const [a,b]=step.body.args,eq=sameExpression(a,acc)?b:sameExpression(b,acc)?a:undefined;
  if(eq?.op!=="eq")return;
  const bindings=new Map(captures.map((v,i)=>[v.name,fold.args[i+2]]));
  function read(e){
    if(!["ints_get","seq_get"].includes(e.op)||!sameExpression(e.args[1],index))return;
    const target=e.args[0].op==="var"&&bindings.get(e.args[0].name);
    if(target&&acceptTarget(target))return target;
  }
  const [left,right]=eq.args,target=read(left)??read(right);
  if(!target)return;
  const projection=read(left)?right:left,used=new Set();
  mapNativeExpressionGraph([projection],n=>{if(n.op==="var")used.add(n.name);});
  if(used.has(acc.name))return;
  const inputs=captures.filter(v=>used.has(v.name));
  if(inputs.some(v=>acceptTarget(bindings.get(v.name))))return;
  return {target,source:fold.args[0],projection,parameters:[element,index,...inputs],
    captures:inputs.map(v=>bindings.get(v.name))};
}
// A tagged result is a finite sum of ordinary payload problems. Fixing
// one tag specializes the existing match DAG, including the default of
// every inactive projection. This only constructs candidates. The proof
// still sees the original contract and all operand-definedness checks.
function specializeResult(roots,name,value,dependent=resultDependence(roots,name)){
  return mapNativeExpressionGraph(roots,(node,args)=>{
    if(resultVariable(node,name))return value;
    const [a,b,c]=args,selection=nativeLazyOperators[node.op];
    if(selection&&a.op==="literal")return args[selection[a.value?1:0]];
    if(a.op==="variant"&&(node.op==="is_case"||node.op==="case_get")){
      const active=a.args[1].value===b.value;
      return node.op==="is_case"?(active?yes:no):active?a.args[2]:c;
    }
    if(node.op==="field")return fieldNode(a,b.value,node.type);
    if(node.op==="not")return inverse(a);
    if(node.op==="and")return isFalse(b)?no:both(a,b);
    if(node.op==="or")return isFalse(b)?a:either(a,b);
    if(node.op==="if"){
      if(b===c)return b;
      if(isTrue(b)&&isFalse(c))return a;
      if(isFalse(b)&&isTrue(c))return inverse(a);
    }
    if(node.op==="eq"||node.op==="ne"){
      const eq=node.op==="eq";
      if(sameExpression(a,b))return eq?yes:no;
      if(a.op==="literal"&&b.op==="literal")return eq?no:yes;
      if(a.type==="bool"&&(a.op==="literal"||b.op==="literal")){
        const [bit,term]=a.op==="literal"?[a,b]:[b,a];
        return bit.value===eq?term:inverse(term);
      }
      if(a.op==="variant"&&b.op==="variant"){
        if(a.args[1].value!==b.args[1].value)return eq?no:yes;
        return {...node,args:[a.args[2],b.args[2]]};
      }
    }
    return {...node,args};
  },node=>!dependent.get(node));
}
// Recognize the exact canonical lazy match emitted by the typed parser.
// A singleton still observes its subject. Other decision DAGs remain
// available to ordinary specialization.
export function nativeMatchArms(root){
  if(root.op!=="if"||root.args[0].op!=="is_case")return;
  const subject=root.args[0].args[0],cases=nativeChoiceCases(subject.type);
  if(!cases||root.args[0].args[1].value!==cases[0].name)return;
  const arms=[];
  let node=root;
  for(let i=0;i<cases.length-1;i++){
    if(node.op!=="if")return;
    const [test,arm,next]=node.args;
    if(test.op!=="is_case"||test.args[1].value!==cases[i].name||!sameExpression(test.args[0],subject))return;
    arms.push(arm);node=next;
  }
  if(cases.length===1){
    if(!sameExpression(node.args[1],node.args[2]))return;
    node=node.args[1];
  }
  arms.push(node);
  return {subject,cases,arms};
}

// Each box over-approximates its arm. Disjoint projections on just one
// integer therefore suffice for a balanced selector. A gap or another
// unsatisfied obligation is still checked by the independent verifier.
function separatedChoices(branches){
  const variables=new Map();
  mapNativeExpressionGraph([branches[0].condition],n=>{
    if(n.op==="var"&&n.type==="int")variables.set(n.name,n);
  });
  if(!variables.size)return;
  const parameters=[...variables.values()];
  const boxes=branches.map(({condition})=>nativeIntegerBox({parameters,requires:[condition]}));
  if(boxes.some(b=>b.empty))return;
  for(const variable of parameters){
    const parts=boxes.map(({box},i)=>{
      const [lo,hi]=box.get(variable.name);
      return {lo,hi,value:branches[i].value};
    }).sort((a,b)=>a.lo===b.lo?0:a.lo===undefined?-1:b.lo===undefined?1:a.lo<b.lo?-1:1);
    if(parts.some((part,i)=>i&&(part.lo===undefined||parts[i-1].hi===undefined||parts[i-1].hi>=part.lo)))continue;
    function select(start,end){
      if(end-start===1)return parts[start].value;
      const mid=Math.floor((start+end)/2),cut={op:"literal",type:"int",value:String(parts[mid].lo)};
      return conditional({op:"lt",type:"bool",args:[variable,cut]},select(start,mid),select(mid,end));
    }
    return select(0,parts.length);
  }
}
function observedChoiceResult({baseline,rows,resultName,isolate,syntheticBaseline=false,assumptions}){
  const cases=nativeChoiceCases(baseline.type);
  if(!cases)return;
  const roots=rows.flatMap(r=>r.predicates),dependent=resultDependence(roots,resultName);
  if(![...dependent.keys()].some(n=>(n.op==="is_case"||n.op==="case_get")&&
    resultVariable(n.args[0],resultName)))return;
  const tasks=rows.filter(r=>!r.contract&&r.predicates.some(e=>dependent.get(e)));
  if(!tasks.length)return;
  const guards=new Map(tasks.map(r=>[nativeExpressionObjectHash(r.guard),r.guard]));
  const scope=reduce([...guards.values()],(a,b)=>complementary(a,b)?yes:either(a,b)),branches=[];
  const matches=roots.map(root=>{
    const match=nativeMatchArms(root);
    return match&&resultVariable(match.subject,resultName)?match.arms:undefined;
  });
  // A local obligation is vacuous outside its input guard.
  const admitted=({guard,predicate})=>isTrue(guard)||isTrue(predicate)?predicate:
    isFalse(predicate)?Object.hasOwn(opposite,guard.op)?{...guard,op:opposite[guard.op]}:inverse(guard):
      conditional(guard,predicate,yes);
  for(const [index,{name,type}] of cases.entries()){
    const slot={op:"var",type,name:resultName},
      inject=payload=>({op:"variant",type:baseline.type,args:[label(baseline.type),label(name),payload]}),
      projected=specializeResult(roots.map((root,i)=>matches[i]?.[index]??root),resultName,inject(slot),dependent);
    let offset=0;
    const clauses=productClauses(rows.map(row=>{
      const predicates=projected.slice(offset,offset+row.predicates.length);
      offset+=predicates.length;
      return {predicates,guard:sameExpression(row.guard,scope)?yes:row.guard};
    }),resultName,assumptions);
    const uses=resultDependence(clauses.map(c=>c.predicate),resultName),conditions=[],local=[];
    for(const clause of clauses){
      if(uses.get(clause.predicate))local.push(clause);
      else conditions.push(admitted(clause));
    }
    if(conditions.some(isFalse))continue;
    const condition=reduce(conditions,both);
    // Solve only the active payload. A state transition or an edit may
    // retain unaffected fields from the old payload of this same tag.
    const base=()=>baseline.op==="variant"?
      baseline.args[1].value===name?baseline.args[2]:nativeDefaultExpression(type):
      {op:"case_get",type,args:[baseline,label(name),nativeDefaultExpression(type)]};
    const normGuard=g=>g.op==="not"&&Object.hasOwn(opposite,g.args[0].op)?{...g.args[0],op:opposite[g.args[0].op]}:g;
    for(const c of local)if(sameExpression(normGuard(c.guard),normGuard(condition)))c.guard=yes;
    const branchAssumptions=assumptions?[...assumptions,condition]:[condition];
    let payload;
    if(type==="ints"&&local.length){
      payload=fixedVectorResult({
        baseline:base(),
        rows:local.map(c=>({guard:c.guard,predicates:[c.predicate],contract:Boolean(c.contract)})),
        resultName,isolate,force:false,syntheticBaseline,assumptions:branchAssumptions
      });
    }
    if(!payload){
      payload=solveProductCoordinates({fields:[slot],clauses:local,project:e=>e,base,isolate,syntheticBaseline,assumptions:branchAssumptions,
        compose:solved=>solved.get(resultName)})??base();
    }
    branches.push({condition,value:inject(payload),payload,local});
  }
  if(!branches.length)return;
  const [a,b]=branches;
  let body;
  // An input partition already selects a unique tag. Do not emit
  // runtime tests of the payload equations in this common case.
  if(branches.length===1)body=a.value;
  else if(branches.length===2&&complementary(a.condition,b.condition))
    body=a.condition.op==="not"?conditional(b.condition,b.value,a.value):
      conditional(a.condition,a.value,b.value);
  else body=separatedChoices(branches);
  if(!body&&branches.length>=2&&branches.length<=8){
    let pairwiseDisjoint=true;
    for(let i=0;i<branches.length&&pairwiseDisjoint;i++){
      for(let j=i+1;j<branches.length;j++){
        if(!mutuallyExclusiveGuards(branches[i].condition,branches[j].condition,0,assumptions)){
          pairwiseDisjoint=false;break;
        }
      }
    }
    if(pairwiseDisjoint){
      let allSatisfied=true;
      for(const br of branches){
        if(!br.local.length)continue;
        const terms=specializeResult(br.local.map(c=>c.predicate),resultName,br.payload);
        const residual=reduce(terms.map((predicate,i)=>admitted({guard:br.local[i].guard,predicate})),both);
        const brAssumptions=assumptions?[...assumptions,br.condition]:[br.condition];
        const simp=simplifyConstructiveExpression(residual,{assumptions:brAssumptions});
        if(!isTrue(simp)){allSatisfied=false;break;}
      }
      if(allSatisfied){
        let cascade=branches[branches.length-1].value;
        for(let i=branches.length-2;i>=0;i--){
          cascade=conditional(branches[i].condition,branches[i].value,cascade);
        }
        body=cascade;
      }
    }
  }
  if(!body){
    // For overlapping alternatives, test the residual equations after
    // construction, preferring any already admissible result.
    const choices=branches.map(({condition,value,payload,local})=>{
      const terms=specializeResult(local.map(c=>c.predicate),resultName,payload);
      return {value,condition:both(condition,reduce(terms.map((predicate,i)=>
        admitted({guard:local[i].guard,predicate})),both))};
    });
    const saved=specializeResult(roots,resultName,baseline,dependent);
    let offset=0;
    const valid=reduce(rows.map(({guard,predicates})=>{
      const predicate=reduce(saved.slice(offset,offset+predicates.length),both);
      offset+=predicates.length;return admitted({guard,predicate});
    }),both);
    const fallback=choices.pop().value;
    body=orderedChoices(choices,fallback);
    if(!isFalse(valid))body=conditional(valid,baseline,body);
  }
  return conditional(scope,body,baseline);
}
function exactStructuralResult({baseline,rows,resultName,isolate,assumptions}){
  if(!isNativeGenericSequenceType(baseline.type)&&!isNativeChoiceType(baseline.type))return;
  let value=baseline,changed=false;
  for(const {predicate,guard,contract} of productClauses(rows,resultName,assumptions)){
    if(contract)continue;
    const exact=exactValue(predicate,resultName,isolate,resultDependence([predicate],resultName));
    if(exact?.type===baseline.type){value=conditional(guard,exact,value);changed=true;}
  }
  if(changed)return value;
}
function dependentDisjunctionBranches(rows,resultName){
  function allConjunctsDependent(expr,dep){
    const stack=[expr],seen=new Set();
    while(stack.length){
      const e=stack.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="and"){stack.push(e.args[1],e.args[0]);continue;}
      if(!dep.get(e))return false;
    }
    return true;
  }
  function flattenAnd(predicates){
    const out=[],stack=predicates.slice().reverse();
    while(stack.length){
      const e=stack.pop();
      if(e.op==="and"){stack.push(e.args[1],e.args[0]);continue;}
      out.push(e);
    }
    return out;
  }
  function flattenOr(expr){
    const out=[],stack=[expr];
    while(stack.length){
      const e=stack.pop();
      if(e.op==="or"&&e.args?.length===2){stack.push(e.args[1],e.args[0]);continue;}
      out.push(e);
      if(out.length>8)return null;
    }
    return out.length>=2?out:null;
  }
  for(let r=0;r<rows.length;r++){
    const row=rows[r];
    if(row.contract)continue;
    const flatPreds=flattenAnd(row.predicates);
    const dep=resultDependence(flatPreds,resultName);
    for(let p=0;p<flatPreds.length;p++){
      const pred=flatPreds[p];
      if(pred.op!=="or")continue;
      const arms=flattenOr(pred);
      if(arms&&arms.every(arm=>allConjunctsDependent(arm,dep))){
        return arms.map(branch=>rows.map((item,ri)=>ri!==r?item:
          {...item,predicates:flatPreds.map((q,qi)=>qi===p?branch:q)}));
      }
    }
  }
}
export function* nativeConstructiveResults(options){
  const seen=new Set();
  const assumptions=[];
  if(Array.isArray(options?.assumptions)){
    for(const p of options.assumptions)if(p)assumptions.push(p);
  }
  if(Array.isArray(options?.rows)){
    for(const row of options.rows){
      if(row.contract&&isTrue(row.guard)&&Array.isArray(row.predicates)){
        for(const p of row.predicates)assumptions.push(p);
      }
    }
  }
  const simplifyOpts=assumptions.length?{assumptions}:undefined;
  const runOpts=assumptions.length?{...options,assumptions}:options;
  for(const raw of rawNativeConstructiveResults(runOpts)){
    const simplified=simplifyConstructiveExpression(raw,simplifyOpts);
    const key=nativeExpressionObjectHash(simplified);
    if(!seen.has(key)){seen.add(key);yield simplified;}
  }
}
function* rawNativeConstructiveResults(options){
  const choice=observedChoiceResult(options);
  if(choice)yield choice;
  const structural=exactStructuralResult(options);
  if(structural)yield structural;
  const functional=functionalResult(options);
  if(functional)yield functional;
  const piecewiseInterval=intervalResult({...options,piecewiseOnly:true});
  if(piecewiseInterval)yield piecewiseInterval;
  const finite=finiteResult(options);
  if(finite)yield finite;
  const exclusion=exclusionResult(options);
  if(exclusion)yield exclusion;
  const translated=translatedIntervalResult(options);
  if(translated)yield translated;
  const observed=observedSequenceResult(options);
  if(observed)yield observed;
  // Existential disjunction choice on product types (record/ints):
  // when a task row contains a dependent disjunction A || B || ... that is not a
  // complementary guard partition, satisfying any branch satisfies the disjunction.
  const depth=options.disjunctionDepth??0;
  const isProduct=options.baseline?.type==="ints"||!!nativeRecordFields(options.baseline?.type);
  if(depth<2&&isProduct){
    const branches=dependentDisjunctionBranches(options.rows,options.resultName);
    if(branches){
      const taskRows=options.rows.filter(r=>!r.contract);
      const sharedGuard=taskRows.length&&taskRows.every(r=>sameExpression(r.guard,taskRows[0].guard))?taskRows[0].guard:null;
      const stripGuard=sharedGuard&&!isTrue(sharedGuard);
      const unguard=rows=>stripGuard?rows.map(r=>r.contract?r:{...r,guard:yes}):rows;
      const innerBranches=branches.map(unguard);
      const perBranch=innerBranches.map(branchRows=>
        [...nativeConstructiveResults({...options,rows:branchRows,disjunctionDepth:depth+1,syntheticBaseline:true})]);
      const yielded=new Set();
      const wrap=expr=>stripGuard?conditional(sharedGuard,expr,options.baseline):expr;
      const simplifyOpts=options.assumptions?.length?{assumptions:options.assumptions}:undefined;
      if(perBranch.length>=2&&perBranch.every(list=>list.length>0)){
        let combined=perBranch[perBranch.length-1][0];
        for(let i=perBranch.length-2;i>=0;i--){
          const ci=perBranch[i][0];
          if(sameExpression(ci,combined))continue;
          const rawTest=relationTester(innerBranches[i],options.resultName)(ci);
          const test=simplifyConstructiveExpression(rawTest,simplifyOpts);
          combined=conditional(test,ci,combined);
        }
        if(!options.syntheticBaseline&&!sameExpression(combined,options.baseline)){
          const baseOk=simplifyConstructiveExpression(relationTester(unguard(options.rows),options.resultName)(options.baseline),simplifyOpts);
          combined=conditional(baseOk,options.baseline,combined);
        }
        const finalCombined=wrap(combined);
        const key=nativeExpressionObjectHash(finalCombined);
        yielded.add(key);yield finalCombined;
      }
      for(const list of perBranch){
        for(const candidate of list){
          const wrapped=wrap(candidate);
          const key=nativeExpressionObjectHash(wrapped);
          if(!yielded.has(key)){yielded.add(key);yield wrapped;}
        }
      }
      if(yielded.size)return;
    }
  }
  const vector=fixedVectorResult(options);
  if(vector)yield vector;
  const record=fixedRecordResult(options);
  if(record)yield record;
  const boolean=booleanResult(options);
  if(boolean)yield boolean;
  const interval=intervalResult(options);
  if(interval)yield interval;
}

// --- Merged from src/native-constructive.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Construct integer product witnesses from difference constraints.
// The ordinary typed isolator owns arithmetic normalization. This module
// only schedules that exact relation graph; it is NOT a proof authority.

// Distances are shared typed expressions, not copies of path trees. For
// every edge u -> v of weight c, the original constraint is v <= u+c.
// N-1 synchronous relaxations suffice for N vertices without a negative
// cycle. All initial distances are finite: the baseline provides the
// implicit super-source edges. Subtracting the origin distance restores
// the fixed zero coordinate without changing any difference. Infeasible
// or unsupported obligations still fail the independent original proof.
export function nativeDifferenceProduct({fields,entries,base,isolate,preserveBaseline=true}){
  if(fields.length<2)return;
  // Never invoke the graph interner during ES module initialization.
  // Existing evaluator/model import cycles must remain order independent.
  const share=node=>shareNativeExpressionRoots([node])[0];
  const literal=value=>share({op:"literal",type:"int",value:String(value)});
  const zero=literal(0);
  const integer=node=>node.op==="literal"&&node.type==="int";
  const operation=(op,type,...args)=>share({op,type,args});
  const neg=value=>integer(value)?literal(-BigInt(value.value)):
    value.op==="neg"?value.args[0]:
    value.op==="add"&&integer(value.args[1])?add(neg(value.args[0]),literal(-BigInt(value.args[1].value))):
    value.op==="sub"&&integer(value.args[1])?add(neg(value.args[0]),value.args[1]):
    operation("neg","int",value);
  const add=(a,b)=>{
    if(integer(a)&&integer(b))return literal(BigInt(a.value)+BigInt(b.value));
    if(a===zero)return b;
    if(b===zero)return a;
    if(integer(a)&&!integer(b))return add(b,a);
    if(integer(b)){
      if(a.op==="add"&&integer(a.args[1]))return add(a.args[0],literal(BigInt(a.args[1].value)+BigInt(b.value)));
      if(a.op==="sub"&&integer(a.args[1]))return add(a.args[0],literal(BigInt(b.value)-BigInt(a.args[1].value)));
    }
    return operation("add","int",a,b);
  };
  const sub=(a,b)=>{
    if(integer(a)&&integer(b))return literal(BigInt(a.value)-BigInt(b.value));
    if(b===zero)return a;
    if(a===zero)return neg(b);
    if(a===b)return zero;
    if(integer(b))return add(a,literal(-BigInt(b.value)));
    if(b.op==="neg")return add(a,b.args[0]);
    return operation("sub","int",a,b);
  };
  const minimum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    BigInt(a.value)<=BigInt(b.value)?a:b:
    operation("if","int",operation("lte","bool",a,b),a,b);

  const indices=new Map(fields.map((f,i)=>[f.name,i])),parent=fields.map((_,i)=>i);
  function root(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const relevant=[];
  for(const entry of entries){
    const coordinates=[...entry.deps].filter(name=>indices.has(name)).map(name=>indices.get(name));
    if(!coordinates.length)continue;
    for(let i=1;i<coordinates.length;i++)parent[root(coordinates[i])]=root(coordinates[0]);
    relevant.push({...entry,coordinates});
  }
  const components=new Map();
  for(const [i,field] of fields.entries()){
    const key=root(i);
    let group=components.get(key);
    if(!group){group={fields:[],entries:[]};components.set(key,group);}
    group.fields.push({field,index:i});
  }
  for(const entry of relevant)components.get(root(entry.coordinates[0])).entries.push(entry);
  const values=new Map(),normalized=new WeakMap();
  // The isolator may retain input-only arithmetic such as 0+7. Fold it
  // once using canonical GS evaluation before it is copied into paths.
  // Never execute calls, collections, branches or nonconstant operands.
  const boundary=root=>mapNativeExpressionGraph([root],(node,args)=>{
    if(normalized.has(node))return normalized.get(node);
    let value=args===undefined?node:{...node,args};
    if(["neg","add","sub","mul"].includes(node.op)&&node.type==="int"&&
      args?.every(n=>integer(n)&&n.value.length<=128))
      value=literal(evaluateNativeGraph([value],new Map())[0]);
    else value=share(value);
    normalized.set(node,value);return value;
  },node=>normalized.has(node))[0];
  for(const component of components.values()){
    const local=component.fields,rows=component.entries;
    // Preserve ordinary scalar and equation-only construction identities.
    // Unsupported rows fence their whole connected component, not just
    // the one relation the constructor failed to understand.
    if(local.length<2||local.some(({field})=>field.type!=="int")||
      !rows.some(e=>!e.contract&&e.coordinates.length>1&&e.predicate.op!=="eq")||
      rows.some(e=>e.guard.op!=="literal"||e.guard.value!==true))continue;
    const localIndices=new Map(local.map(({field},i)=>[field.name,i+1]));
    const dependencies=expression=>{
      const result=new Set();
      mapNativeExpressionGraph([expression],node=>{
        if(node.op==="var"&&indices.has(node.name))result.add(node.name);
      });
      return result;
    };
    const edges=[],keys=new Set();
    function edge(from,to,weight){
      weight=boundary(weight);
      const key=from+":"+to+":"+nativeExpressionObjectHash(weight);
      if(!keys.has(key)){keys.add(key);edges.push({from,to,weight});}
    }
    let supported=true;
    for(const row of rows){
      // Exact elimination leaves reflexive rows in the original ledger.
      // Their typed operands are identical, so they constrain no distance.
      // They still remain among the caller's full proof obligations.
      const predicate=row.predicate;
      if(["eq","lte","gte"].includes(predicate.op)&&predicate.args?.length===2&&
        nativeExpressionObjectHash(predicate.args[0])===nativeExpressionObjectHash(predicate.args[1]))continue;
      const name=fields[row.coordinates[0]].name,
        bound=isolate(row.predicate,name);
      if(!bound){supported=false;break;}
      const others=[...dependencies(bound.expression)];
      let from=0,weight=bound.expression;
      if(others.length){
        if(others.length!==1||others[0]===name){supported=false;break;}
        // expression = other + offset, with exact unit coefficient.
        // Reuse the same polynomial basis rather than a second parser.
        const affine=isolate({op:"eq",type:"bool",args:[bound.expression,zero]},others[0],{affine:true});
        if(affine?.coefficient!==1n||dependencies(affine.expression).size){supported=false;break;}
        from=localIndices.get(others[0]);weight=neg(affine.expression);
      }
      const to=localIndices.get(name);
      if(from===undefined||to===undefined){supported=false;break;}
      if(bound.kind!=="lower")edge(from,to,weight);
      if(bound.kind!=="upper")edge(to,from,neg(weight));
    }
    if(!supported||!edges.length)continue;
    // Acyclic predecessors need one ordered pass, not N copies of every
    // relation. Kahn's prefix is final: no residual vertex reaches it.
    // Only the cyclic remainder and its descendants need bounded rounds.
    const count=local.length+1;
    const outgoing=Array.from({length:count},()=>[]),incoming=Array.from({length:count},()=>[]);
    for(const e of edges){outgoing[e.from].push(e);incoming[e.to].push(e);}
    const minOpt=(a,b)=>a===null?b:b===null?a:minimum(a,b);
    const addOpt=(a,w)=>a===null?null:add(a,w);
    function relaxGraph(adj,outOf,toOf,init,seedEdges){
      const degree=new Uint32Array(count);
      for(const e of seedEdges)degree[toOf(e)]++;
      const order=[];
      for(let i=0;i<count;i++)if(!degree[i])order.push(i);
      for(let i=0;i<order.length;i++)for(const e of adj[order[i]])if(--degree[toOf(e)]===0)order.push(toOf(e));
      const residual=seedEdges.filter(e=>degree[outOf(e)]>0),rounds=local.length-order.length;
      if(seedEdges.length+Math.max(0,rounds)*residual.length>32*(local.length+seedEdges.length+1))return null;
      let dist=init.slice();
      for(const u of order){
        if(dist[u]===null)continue;
        for(const e of adj[u])dist[toOf(e)]=minOpt(dist[toOf(e)],addOpt(dist[u],e.weight));
      }
      for(let pass=0;pass<rounds;pass++){
        const next=dist.slice();
        for(const e of residual){
          const u=outOf(e);
          if(dist[u]===null)continue;
          next[toOf(e)]=minOpt(next[toOf(e)],addOpt(dist[u],e.weight));
        }
        if(next.every((value,i)=>value===dist[i]))break;
        dist=next;
      }
      return dist;
    }
    let solved=false;
    if(!preserveBaseline){
      // For fresh implicit declarations (no user baseline to preserve),
      // avoid spurious min(0, ...) super-source branches whenever all
      // vertices are reachable from the origin (forward or reverse).
      const reach=adj=>{
        const seen=new Uint8Array(count),q=[0];seen[0]=1;
        for(let i=0;i<q.length;i++)for(const e of adj[q[i]]){
          const nxt=adj===outgoing?e.to:e.from;
          if(!seen[nxt]){seen[nxt]=1;q.push(nxt);}
        }
        return q.length===count;
      };
      const init=Array(count).fill(null);init[0]=zero;
      if(reach(incoming)){
        // Reverse shortest path to origin: r[u] <= w + r[v] => -r[v] <= -r[u] + w
        const rev=relaxGraph(incoming,e=>e.to,e=>e.from,init,edges);
        if(rev&&rev.every(v=>v!==null)){
          for(const [i,{field}] of local.entries())values.set(field.name,sub(rev[0],rev[i+1]));
          solved=true;
        }
      }else if(reach(outgoing)){
        const fwd=relaxGraph(outgoing,e=>e.from,e=>e.to,init,edges);
        if(fwd&&fwd.every(v=>v!==null)){
          for(const [i,{field}] of local.entries())values.set(field.name,sub(fwd[i+1],fwd[0]));
          solved=true;
        }
      }
    }
    if(!solved){
      const distance=relaxGraph(outgoing,e=>e.from,e=>e.to,[zero,...local.map(({index})=>boundary(base(index)))],edges);
      if(!distance)continue;
      for(const [i,{field}] of local.entries())values.set(field.name,sub(distance[i+1],distance[0]));
    }
  }
  if(values.size)return values;
}

// --- Merged from src/native-constructive.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Construct integer product witnesses from general coupled affine inequalities.
// Uses exact symbolic Fourier-Motzkin elimination over Z with unit-pivot
// projection and baseline-preserving back-substitution.
// The ordinary typed isolator owns arithmetic normalization; this module is
// NOT a proof authority. Independent checks of the original GS contracts,
// goals, definedness and collateral behavior remain authoritative.

const MAX_COMPONENT_VARS=16;
const MAX_CONSTRAINTS=192;
const MAX_NEW_PAIRS=128;

function bigAbs(n){return n<0n?-n:n;}
function bigGcd(a,b){
  a=bigAbs(a);b=bigAbs(b);
  while(b!==0n){const t=a%b;a=b;b=t;}
  return a;
}
function floorDiv(a,b){
  // Exact floor(a / b) for BigInt with b > 0n.
  const q=a/b,r=a%b;
  return r<0n?q-1n:q;
}

export function nativeAffineProduct({fields,entries,base,isolate}){
  if(fields.length<2)return;
  // Never invoke the graph interner during ES module initialization.
  const share=node=>shareNativeExpressionRoots([node])[0];
  const literal=value=>share({op:"literal",type:"int",value:String(value)});
  const yes=share({op:"literal",type:"bool",value:true});
  const zero=literal(0),one=literal(1);
  const integer=node=>node.op==="literal"&&node.type==="int";
  const operation=(op,type,...args)=>share({op,type,args});
  const neg=value=>integer(value)?literal(-BigInt(value.value)):
    value.op==="neg"?value.args[0]:operation("neg","int",value);
  const add=(a,b)=>{
    if(integer(a)&&integer(b))return literal(BigInt(a.value)+BigInt(b.value));
    if(a===zero)return b;
    if(b===zero)return a;
    if(integer(a)&&b.op==="add"&&integer(b.args[0]))return add(literal(BigInt(a.value)+BigInt(b.args[0].value)),b.args[1]);
    if(integer(a)&&b.op==="add"&&integer(b.args[1]))return add(literal(BigInt(a.value)+BigInt(b.args[1].value)),b.args[0]);
    if(integer(b)&&a.op==="add"&&integer(a.args[0]))return add(literal(BigInt(b.value)+BigInt(a.args[0].value)),a.args[1]);
    if(integer(b)&&a.op==="add"&&integer(a.args[1]))return add(literal(BigInt(b.value)+BigInt(a.args[1].value)),a.args[0]);
    return operation("add","int",a,b);
  };
  const sub=(a,b)=>integer(a)&&integer(b)?literal(BigInt(a.value)-BigInt(b.value)):
    b===zero?a:a===zero?neg(b):operation("sub","int",a,b);
  const scale=(value,k)=>{
    if(k===0n)return zero;
    if(k===1n)return value;
    if(k===-1n)return neg(value);
    if(integer(value))return literal(k*BigInt(value.value));
    return operation("mul","int",literal(k),value);
  };
  const minimum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    (BigInt(a.value)<=BigInt(b.value)?a:b):
    operation("if","int",operation("lte","bool",a,b),a,b);
  const maximum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    (BigInt(a.value)>=BigInt(b.value)?a:b):
    operation("if","int",operation("gte","bool",a,b),a,b);
  const both=(a,b)=>a===yes?b:b===yes?a:operation("and","bool",a,b);
  const conditional=(cond,a,b)=>cond===yes?a:a===b?a:operation("if",a.type,cond,a,b);

  function reduce(values,combine){
    if(!values.length)return;
    let cur=values.slice();
    while(cur.length>1){
      const next=[];
      for(let i=0;i<cur.length;i+=2)next.push(i+1<cur.length?combine(cur[i],cur[i+1]):cur[i]);
      cur=next;
    }
    return cur[0];
  }
  function isMinIf(e){
    return e.op==="if"&&e.args[0].op==="lte"&&
      e.args[0].args[0]===e.args[1]&&e.args[0].args[1]===e.args[2];
  }
  function isMaxIf(e){
    return e.op==="if"&&e.args[0].op==="gte"&&
      e.args[0].args[0]===e.args[1]&&e.args[0].args[1]===e.args[2];
  }
  // Sound structural check: does `expr >= b` hold identically because `b` (or a
  // tighter integer constant) is already a leaf of a max-tree (or -min-tree)?
  function loDominatesBase(expr,b){
    if(expr===b||nativeExpressionObjectHash(expr)===nativeExpressionObjectHash(b))return true;
    if(integer(expr)&&integer(b)&&BigInt(expr.value)>=BigInt(b.value))return true;
    if(isMaxIf(expr))return loDominatesBase(expr.args[1],b)||loDominatesBase(expr.args[2],b);
    if(expr.op==="neg")return hiDominatesBase(expr.args[0],neg(b));
    return false;
  }
  function hiDominatesBase(expr,b){
    if(expr===b||nativeExpressionObjectHash(expr)===nativeExpressionObjectHash(b))return true;
    if(integer(expr)&&integer(b)&&BigInt(expr.value)<=BigInt(b.value))return true;
    if(isMinIf(expr))return hiDominatesBase(expr.args[1],b)||hiDominatesBase(expr.args[2],b);
    if(expr.op==="neg")return loDominatesBase(expr.args[0],neg(b));
    return false;
  }
  function reduceBounds(values,isMax){
    if(!values.length)return;
    const seen=new Set(),nonConst=[];
    let bestConst=null;
    for(const v of values){
      if(integer(v)){
        const n=BigInt(v.value);
        if(bestConst===null||(isMax?n>bestConst:n<bestConst))bestConst=n;
      }else{
        const h=nativeExpressionObjectHash(v);
        if(!seen.has(h)){seen.add(h);nonConst.push(v);}
      }
    }
    if(bestConst!==null)nonConst.unshift(literal(bestConst));
    return reduce(nonConst,isMax?maximum:minimum);
  }

  const indices=new Map(fields.map((f,i)=>[f.name,i]));
  const parent=fields.map((_,i)=>i);
  function find(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const relevant=[];
  for(const entry of entries){
    const coordinates=[...entry.deps].filter(name=>indices.has(name)).map(name=>indices.get(name));
    if(!coordinates.length)continue;
    for(let i=1;i<coordinates.length;i++)parent[find(coordinates[i])]=find(coordinates[0]);
    relevant.push({...entry,coordinates});
  }
  const components=new Map();
  for(const [i,field] of fields.entries()){
    const key=find(i);
    let group=components.get(key);
    if(!group){group={fields:[],entries:[]};components.set(key,group);}
    group.fields.push({field,index:i});
  }
  for(const entry of relevant)components.get(find(entry.coordinates[0])).entries.push(entry);

  const normalized=new WeakMap();
  const boundary=root=>mapNativeExpressionGraph([root],(node,args)=>{
    if(normalized.has(node))return normalized.get(node);
    let value=args===undefined?node:{...node,args};
    if(["neg","add","sub","mul"].includes(node.op)&&node.type==="int"&&
      args?.every(n=>integer(n)&&n.value.length<=128))
      value=literal(evaluateNativeGraph([value],new Map())[0]);
    else value=share(value);
    normalized.set(node,value);return value;
  },node=>normalized.has(node))[0];

  const dependencies=expression=>{
    const result=new Set();
    mapNativeExpressionGraph([expression],node=>{
      if(node.op==="var"&&indices.has(node.name))result.add(node.name);
    });
    return result;
  };

  function normalizeConstraint(coeffs,rhs){
    let g=0n;
    for(const c of coeffs)if(c!==0n)g=g===0n?bigAbs(c):bigGcd(g,c);
    if(g===0n)return null;
    if(g>1n&&integer(rhs)){
      const nextCoeffs=coeffs.map(c=>c/g);
      const nextRhs=literal(floorDiv(BigInt(rhs.value),g));
      return {coeffs:nextCoeffs,rhs:nextRhs};
    }
    return {coeffs,rhs:boundary(rhs)};
  }

  function deduplicate(list){
    const byKey=new Map();
    for(const item of list){
      const norm=normalizeConstraint(item.coeffs,item.rhs);
      if(!norm)continue;
      const key=norm.coeffs.join(",");
      const prior=byKey.get(key);
      if(!prior)byKey.set(key,norm);
      else prior.rhs=minimum(prior.rhs,norm.rhs);
    }
    return [...byKey.values()];
  }

  const values=new Map();
  for(const component of components.values()){
    const local=component.fields,rows=component.entries;
    if(local.length<2||local.length>MAX_COMPONENT_VARS||
      local.some(({field})=>field.type!=="int")||
      !rows.some(e=>!e.contract)||
      !rows.some(e=>e.coordinates.length>1&&e.predicate.op!=="eq")||
      rows.some(e=>e.guard.op!=="literal"||e.guard.value!==true))continue;

    const k=local.length;
    const localIndexByName=new Map(local.map(({field},i)=>[field.name,i]));
    const initial=[];
    let supported=true;

    const flatRows=[];
    for(const row of rows){
      const stack=[row.predicate];
      while(stack.length){
        const p=stack.pop();
        if(p.op==="literal"&&p.value===true)continue;
        if(p.op==="and"){stack.push(p.args[1],p.args[0]);continue;}
        flatRows.push(p);
      }
    }

    for(const predicate of flatRows){
      if(["eq","lte","gte"].includes(predicate.op)&&predicate.args?.length===2&&
        nativeExpressionObjectHash(predicate.args[0])===nativeExpressionObjectHash(predicate.args[1]))continue;
      if(!["eq","lt","lte","gt","gte"].includes(predicate.op)||
        predicate.args?.length!==2||predicate.args.some(a=>a.type!=="int")){
        supported=false;break;
      }
      const [left,right]=predicate.args;
      let diff;
      if(predicate.op==="lte"||predicate.op==="eq")diff=sub(left,right);
      else if(predicate.op==="lt")diff=add(sub(left,right),one);
      else if(predicate.op==="gte")diff=sub(right,left);
      else diff=add(sub(right,left),one);

      const coeffs=Array(k).fill(0n);
      let rem=diff;
      for(const vName of dependencies(diff)){
        const locIdx=localIndexByName.get(vName);
        if(locIdx===undefined){supported=false;break;}
        let form=isolate({op:"eq",type:"bool",args:[rem,zero]},vName,{affine:true});
        let coeff;
        if(form){
          coeff=form.coefficient;
        }else{
          // A variable may cancel algebraically after equality substitution
          // (e.g. (amount - fee - res) + fee + res == amount). Adding v shifts
          // its slope by +1 so the same exact isolator confirms slope == 0.
          const vNode=share({op:"var",type:"int",name:vName});
          form=isolate({op:"eq",type:"bool",args:[add(rem,vNode),zero]},vName,{affine:true});
          if(!form||form.coefficient!==1n){supported=false;break;}
          coeff=0n;
        }
        if(dependencies(form.expression).has(vName)){supported=false;break;}
        coeffs[locIdx]=coeff;
        rem=neg(form.expression);
      }
      if(!supported)break;
      if(dependencies(rem).size){supported=false;break;}
      const rhs=boundary(neg(rem));
      initial.push({coeffs,rhs});
      if(predicate.op==="eq"){
        initial.push({coeffs:coeffs.map(c=>-c),rhs:boundary(neg(rhs))});
      }
    }
    if(!supported)continue;

    let current=deduplicate(initial);
    if(!current.length||current.length>MAX_CONSTRAINTS)continue;

    // Forward symbolic Fourier-Motzkin elimination with unit-pivot preference
    // and bounded backtracking when non-unit coefficients force an order choice.
    let orderBudget=8;
    function eliminateOrder(activeSet,constraints){
      if(activeSet.size===0)return [];
      const candidates=[];
      for(const v of activeSet){
        const pos=[],negList=[],indep=[];
        let allPosUnit=true,allNegUnit=true,maxCoeff=1n;
        for(const c of constraints){
          const a=c.coeffs[v];
          if(a>0n){pos.push(c);if(a!==1n)allPosUnit=false;if(a>maxCoeff)maxCoeff=a;}
          else if(a<0n){negList.push(c);if(a!==-1n)allNegUnit=false;if(-a>maxCoeff)maxCoeff=-a;}
          else indep.push(c);
        }
        // Require at least one unit side so elimination is exact over Z
        // and back-substitution needs no division operator.
        if(!allPosUnit&&!allNegUnit)continue;
        const pairs=pos.length*negList.length;
        if(pairs>MAX_NEW_PAIRS)continue;
        const tier=(allPosUnit&&allNegUnit)?0:1;
        const score=pairs-(pos.length+negList.length);
        const coeffRank=maxCoeff>1000000n?1000000:Number(maxCoeff);
        candidates.push({v,tier,coeffRank,score,pos,negList,indep,allPosUnit,allNegUnit});
      }
      if(!candidates.length)return null;
      candidates.sort((a,b)=>a.tier-b.tier||a.coeffRank-b.coeffRank||a.score-b.score||a.v-b.v);
      const tryCount=candidates[0].tier===0?1:Math.min(candidates.length,3);
      for(let i=0;i<tryCount;i++){
        if(i>0){
          if(orderBudget<=0)break;
          orderBudget--;
        }
        const {v,pos,negList,indep,allPosUnit,allNegUnit}=candidates[i];
        const next=indep.slice();
        for(const lo of negList){
          const p=-lo.coeffs[v];
          for(const hi of pos){
            const q=hi.coeffs[v];
            const newCoeffs=Array(k).fill(0n);
            for(let j=0;j<k;j++){
              if(j===v)continue;
              newCoeffs[j]=p*hi.coeffs[j]+q*lo.coeffs[j];
            }
            const newRhs=boundary(add(scale(hi.rhs,p),scale(lo.rhs,q)));
            next.push({coeffs:newCoeffs,rhs:newRhs});
          }
        }
        const reduced=deduplicate(next);
        if(reduced.length>MAX_CONSTRAINTS)continue;
        const restActive=new Set(activeSet);
        restActive.delete(v);
        const tail=eliminateOrder(restActive,reduced);
        if(tail!==null)return [{varIdx:v,pos,negList,allPosUnit,allNegUnit},...tail];
      }
      return null;
    }

    const steps=eliminateOrder(new Set(Array.from({length:k},(_,i)=>i)),current);
    if(!steps)continue;

    // Back-substitution in reverse elimination order, preserving baseline
    // wherever it already satisfies all bounds for the current coordinate.
    const solved=Array(k).fill(null);
    for(let s=steps.length-1;s>=0;s--){
      const {varIdx,pos,negList,allPosUnit,allNegUnit}=steps[s];
      const b=boundary(base(local[varIdx].index));

      const evalLinearOther=c=>{
        let acc=zero;
        for(let j=0;j<k;j++){
          if(j===varIdx||c.coeffs[j]===0n)continue;
          acc=add(acc,scale(solved[j],c.coeffs[j]));
        }
        return acc;
      };

      // Lower bounds: (-a) * v >= sum_other - rhs, with p = -a > 0.
      const lowers=negList.map(c=>({
        p:-c.coeffs[varIdx],
        expr:boundary(sub(evalLinearOther(c),c.rhs))
      }));
      // Upper bounds: a * v <= rhs - sum_other, with q = a > 0.
      const uppers=pos.map(c=>({
        q:c.coeffs[varIdx],
        expr:boundary(sub(c.rhs,evalLinearOther(c)))
      }));

      const loHasBase=lowers.some(x=>x.p===1n&&loDominatesBase(x.expr,b));
      const hiHasBase=uppers.some(x=>x.q===1n&&hiDominatesBase(x.expr,b));

      let chosen;
      if(allPosUnit&&allNegUnit){
        const lo=lowers.length?reduceBounds(lowers.map(x=>x.expr),true):undefined;
        const hi=uppers.length?reduceBounds(uppers.map(x=>x.expr),false):undefined;
        if(loHasBase&&lo){
          // Baseline is already a lower bound, so lo >= b; on every feasible
          // point lo <= hi, making lo both exact and baseline-preserving without
          // nesting the upper-bound min tree.
          chosen=lo;
        }else if(hiHasBase&&hi){
          chosen=hi;
        }else{
          let v=hi?reduceBounds([b,hi],false):b;
          if(lo)v=reduceBounds([lo,v],true);
          chosen=v;
        }
      }else if(allNegUnit){
        // All lower bounds have p = 1; upper bounds may have q > 1.
        // If lowers exist, max(lowers) is guaranteed by exact FM projection
        // to satisfy every q_j * lo <= U_j. If no lowers exist, min(0, U_j)
        // is guaranteed <= floor(U_j / q_j) for all q_j >= 1.
        const fallback=lowers.length?
          reduceBounds(lowers.map(x=>x.expr),true):
          reduceBounds(uppers.map(x=>x.q===1n?x.expr:minimum(zero,x.expr)),false);
        if(loHasBase&&lowers.length){
          chosen=fallback;
        }else{
          let ok=yes;
          for(const {expr} of lowers)ok=both(ok,operation("gte","bool",b,expr));
          for(const {q,expr} of uppers)ok=both(ok,operation("lte","bool",scale(b,q),expr));
          chosen=conditional(ok,b,fallback);
        }
      }else{
        // Symmetric: all upper bounds have q = 1; lower bounds may have p > 1.
        const fallback=uppers.length?
          reduceBounds(uppers.map(x=>x.expr),false):
          reduceBounds(lowers.map(x=>x.p===1n?x.expr:maximum(zero,x.expr)),true);
        if(hiHasBase&&uppers.length){
          chosen=fallback;
        }else{
          let ok=yes;
          for(const {p,expr} of lowers)ok=both(ok,operation("gte","bool",scale(b,p),expr));
          for(const {expr} of uppers)ok=both(ok,operation("lte","bool",b,expr));
          chosen=conditional(ok,b,fallback);
        }
      }
      solved[varIdx]=boundary(chosen);
    }

    for(let i=0;i<k;i++)values.set(local[i].field.name,solved[i]);
  }

  if(values.size)return values;
}
