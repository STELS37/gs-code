// Construct a result directly from relations over one typed output.
// The caller supplies the exact algebraic isolator and owns verification.
// Both declaration authoring and repair use this same semantic constructor.
import {mapNativeExpressionGraph,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
import {nativeSequenceObservationMatches} from "./native-semantics.mjs";
import {nativeRecordFields,isNativeGenericSequenceType,nativeSequenceElementType,nativeChoiceCases,isNativeChoiceType} from "./native-values.mjs";

const yes={op:"literal",type:"bool",value:true},one={op:"literal",type:"int",value:"1"};
const isTrue=e=>e.op==="literal"&&e.value===true;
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
function intervalResult({baseline,rows,resultName,isolate,force}){
  if(baseline.type!=="int")return;
  let novel=force,found=false;
  const groups=new Map();
  for(const {guard,predicates,contract} of rows){
    if(contract)continue;
    const key=nativeExpressionObjectHash(guard);
    let group=groups.get(key);
    if(!group){group={guard,lower:new Map(),upper:new Map(),exact:new Map()};groups.set(key,group);}
    const stack=predicates.slice().reverse(),visited=new Set();
    while(stack.length){
      const predicate=stack.pop();
      if(visited.has(predicate))continue;
      visited.add(predicate);
      if(predicate.op==="and"){stack.push(predicate.args[1],predicate.args[0]);continue;}
      const bound=isolate(predicate,resultName);
      if(!bound)continue;
      found=true;
      if(bound.kind!=="exact"||!predicate.args.some(a=>a.op==="var"&&a.name===resultName))novel=true;
      group[bound.kind].set(nativeExpressionObjectHash(bound.expression),bound.expression);
    }
  }
  if(!novel||!found)return;
  const choose=(left,right,lower)=>conditional({op:lower?"lt":"gt",type:"bool",args:[left,right]},right,left);
  function extremum(values,lower){
    return values.size?reduce([...values.values()],(a,b)=>choose(a,b,lower)):undefined;
  }
  let body=baseline;
  for(const {guard,lower,upper,exact} of groups.values()){
    const lo=extremum(lower,true),hi=extremum(upper,false);
    let projected=exact.values().next().value;
    if(!projected){
      projected=hi?choose(body,hi,false):body;
      if(lo)projected=conditional({op:"lt",type:"bool",args:[body,lo]},lo,projected);
    }
    if(projected!==body)body=conditional(guard,projected,body);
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
function productClauses(rows,resultName){
  const out=[],no={op:"literal",type:"bool",value:false};
  const isFalse=e=>e.op==="literal"&&e.value===false,
    inverse=e=>e.op==="not"?e.args[0]:isTrue(e)?no:isFalse(e)?yes:negate(e),
    intersect=(a,b)=>isFalse(a)||isFalse(b)||complementary(a,b)?no:sameExpression(a,b)?a:both(a,b);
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
      if(predicate.op==="or"){
        if(!dependent.get(a)&&dependent.get(b)){
          pending.push({predicate:b,guard:intersect(guard,inverse(a))});continue;
        }
        if(!dependent.get(b)&&dependent.get(a)){
          pending.push({predicate:a,guard:intersect(guard,inverse(b))});continue;
        }
        if(a.op==="and"&&b.op==="and"){
          // Conjunction association is irrelevant to the partition.
          // Gather all independent conditions and retain every remaining
          // dependent conjunct in its respective branch.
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
          const left=split(a),right=split(b);
          if(left&&right&&complementary(left.guard,right.guard)){
            for(const choice of [right,left])
              for(let i=choice.terms.length-1;i>=0;i--)
                pending.push({predicate:choice.terms[i],guard:intersect(guard,choice.guard)});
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
function fixedVectorResult({baseline,rows,resultName,isolate,force}){
  if(baseline.type!=="ints")return;
  const zero={op:"literal",type:"int",value:"0"},
    integer=n=>({op:"literal",type:"int",value:String(n)}),
    literal=n=>n?.op==="literal"&&n.type==="int"?BigInt(n.value):undefined,
    result=n=>n?.op==="var"&&n.name===resultName,
    projection=(n,op)=>n?.op===op&&result(n.args[0]);
  const clauses=productClauses(rows,resultName),observed=new Set();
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
  // An explicit constant shape or an existing literal product determines
  // the finite set of coordinates. Do not invent a length for an opaque
  // collection or allocate an enormous vector from a lone length literal.
  if(shape===undefined){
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
    compose:solved=>({op:"ints",type:"ints",args:fields.map(f=>solved.get(f.name))})});
}

// The same sparse unit-pivot elimination handles a fixed integer vector
// and a named heterogeneous product. Coordinates keep their actual types.
// Guarded equations are simultaneous relations, not independent field
// assignments. Partition only within a connected coordinate component;
// unrelated conditions must never create a Cartesian product of cases.
// The leaf uses the ordinary sparse elimination kernel.
function guardedProductCoordinates({fields,clauses,project,base,isolate,forceShape,compose}){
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
  if(![...components.values()].some(c=>c.fields.length>1&&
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
          base:i=>initial.get(localFields[i].name),isolate,forceShape,
          compose:values=>values,partition:false})??initial;
      };
      let values;
      if(localFields.length===1||local.every(e=>isTrue(e.guard)))values=solve(local,false);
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
        function select(i){
          tick(1);
          if(i===decisions.length)return active.some(e=>!e.contract)?solve(active,true):initial;
          const {guard,yes:positive,no:negative}=decisions[i],start=active.length;
          active.push(...positive);const a=select(i+1);active.length=start;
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
function solveProductCoordinates({fields,clauses,project,base,isolate,forceShape=false,compose,partition=true}){
  if(partition){
    const guarded=guardedProductCoordinates({fields,clauses,project,base,isolate,forceShape,compose});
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
        for(const name of entry.deps){
          const value=exactValue(entry.predicate,name,isolate,resultDependence([entry.predicate],name));
          if(!value||dependencies(value).has(name))continue;
          define(name,value);constructed=true;break;
        }
      }
      if(!pivotNames.size)break;
      const name=pivotNames.values().next().value;pivotNames.delete(name);
      if(definitions.has(name))continue;
      const value=primitivePivot(name);
      if(value){define(name,value);constructed=true;}
    }
  }
  eliminate();
  for(const [i,field] of fields.entries()){
    if(definitions.has(field.name))continue;
    const local=[...(incidence.get(field.name)??[])].filter(e=>e.deps.size===1);
    const scalarRows=local.map(e=>({guard:e.guard,predicates:[e.predicate],contract:e.contract}));
    let candidate=scalarRows.some(r=>!r.contract)?nativeConstructiveResults({
      baseline:base(i),rows:scalarRows,resultName:field.name,isolate,force:true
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
function fixedRecordResult({baseline,rows,resultName,isolate}){
  if(!nativeRecordFields(baseline.type))return;
  const fields=[],bases=[],clauses=productClauses(rows,resultName);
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
  return solveProductCoordinates({fields,clauses:projected,project:e=>e,base:i=>bases[i],isolate,
    compose:(solved,replace)=>replace(product,solved)});
}

// Invert exact observation laws, not the size of the sequence. A
// symbolic index can describe an immutable update or concatenation of
// arbitrarily long, recursively typed collections. The candidate is
// still checked against all original postconditions.
function observedSequenceResult({baseline,rows,resultName}){
  if(!nativeSequenceElementType(baseline.type))return;
  const prefix=baseline.type==="ints"?"ints":"seq",get=prefix+"_get",
    read=e=>e?.op===get&&e.args[0].type===baseline.type,
    node=(op,...args)=>({op,type:baseline.type,args});
  let body=baseline,changed=false;
  for(const {predicate,guard,contract} of productClauses(rows,resultName)){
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
function exactStructuralResult({baseline,rows,resultName,isolate}){
  if(!isNativeGenericSequenceType(baseline.type)&&!isNativeChoiceType(baseline.type))return;
  let value=baseline,changed=false;
  for(const {predicate,guard,contract} of productClauses(rows,resultName)){
    if(contract)continue;
    const exact=exactValue(predicate,resultName,isolate,resultDependence([predicate],resultName));
    if(exact?.type===baseline.type){value=conditional(guard,exact,value);changed=true;}
  }
  if(changed)return value;
}
export function* nativeConstructiveResults(options){
  const structural=exactStructuralResult(options);
  if(structural)yield structural;
  const functional=functionalResult(options);
  if(functional)yield functional;
  const finite=finiteResult(options);
  if(finite)yield finite;
  const exclusion=exclusionResult(options);
  if(exclusion)yield exclusion;
  const translated=translatedIntervalResult(options);
  if(translated)yield translated;
  const observed=observedSequenceResult(options);
  if(observed)yield observed;
  const vector=fixedVectorResult(options);
  if(vector)yield vector;
  const record=fixedRecordResult(options);
  if(record)yield record;
  const boolean=booleanResult(options);
  if(boolean)yield boolean;
  const interval=intervalResult(options);
  if(interval)yield interval;
}
