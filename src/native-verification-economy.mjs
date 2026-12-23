// Exact execution is the last cheap native proof route before a general solver.
// A finite envelope must cover every admitted input. On an open or expensive
// domain, execution can only refute a claim, never establish it.
import {evaluateNative} from "./native-language.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";

const scalar=new Set(["int","bool"]);
const operations=new Set(["literal","var","add","sub","mul","neg","not","and","or","if","eq","ne","lt","lte","gt","gte","call"]);
const reverse={lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq",ne:"ne"};
const comparison=new Set(Object.keys(reverse));
const maxCases=128,maxWork=16384,maxBits=16384,maxNodes=512,maxDepth=64;
function literalInteger(node){
  if(node?.type!=="int")return;
  if(node.op==="literal"&&String(node.value).length<=128)return BigInt(node.value);
  if(node.op==="neg"&&node.args?.[0]?.op==="literal"&&String(node.args[0].value).length<=128)
    return -BigInt(node.args[0].value);
}
// Account for the expanded execution, not just the number of distinct DAG
// nodes. The bound includes callee guards, both branches, integer growth and
// the postcondition work with the actual abstract width of each result.
// Contracts/predicates stay call-free here: the ordinary witness interpreter
// has explicit definedness semantics for calls in function bodies.
function inspect(parameters,guards,predicates,bodies,functions,definitions){
  const literals=new Set(),active=new Set(),callPlans=new Map();
  let nodes=0;
  const scope=(bindings,allowCalls)=>({bindings,allowCalls,memo:new Map()});
  const initial=new Map(parameters.map(p=>[p.name,p.type==="int"?512:1]));
  function visit(node,depth,context){
    if(depth>maxDepth||!node||!scalar.has(node.type)||!operations.has(node.op))return;
    const cached=context.memo.get(node);
    if(cached)return depth+cached.height<=maxDepth?cached:undefined;
    if(++nodes>maxNodes)return;
    const children=[];
    for(const arg of node.args??[]){
      const checked=visit(arg,depth+1,context);
      if(!checked)return;
      children.push(checked);
    }
    let cost=1+children.reduce((n,c)=>n+c.cost,0),
      height=children.length?1+Math.max(...children.map(c=>c.height)):0,
      bits=node.type==="bool"?1:512;
    if(node.op==="call"){
      if(!context.allowCalls||active.has(node.callee))return;
      const fn=functions?.get(node.callee);
      if(!fn||fn.resultType!==node.type||fn.parameters.length!==children.length||
        fn.parameters.some((p,i)=>!scalar.has(p.type)||p.type!==node.args[i].type))return;
      const key=JSON.stringify([node.callee,children.map(c=>c.bits)]);
      let plan=callPlans.get(key);
      if(!plan){
        active.add(node.callee);
        try{
          const bindings=new Map(fn.parameters.map((p,i)=>[p.name,children[i].bits]));
          const guardScope=scope(bindings,false),bodyScope=scope(bindings,true);
          let total=0,h=0;
          for(const guard of fn.requires){
            const checked=visit(guard,depth+1,guardScope);
            if(!checked||(total+=checked.cost)>maxWork)return;
            h=Math.max(h,checked.height+1);
          }
          const body=visit(fn.body,depth+1,bodyScope);
          if(!body)return;
          plan={bits:body.bits,cost:total+body.cost,height:Math.max(h,body.height+1)};
          callPlans.set(key,plan);
        }finally{active.delete(node.callee);}
      }
      bits=plan.bits;cost+=plan.cost;height=Math.max(height,plan.height);
    }else if(node.op==="literal"&&node.type==="int"){
      const v=literalInteger(node);
      if(v===undefined)return;
      literals.add(v);bits=(v<0n?-v:v).toString(2).length;
    }else if(node.op==="var"){
      bits=context.bindings.get(node.name);
      if(bits===undefined)return;
    }else if(node.type==="int"&&children.length){
      bits=node.op==="mul"?children[0].bits+children[1].bits:
        node.op==="add"||node.op==="sub"?Math.max(children[0].bits,children[1].bits)+1:
        Math.max(...children.map(c=>c.bits));
    }
    // Large intermediate integers consume a larger portion of the same
    // work budget. A failed admission simply leaves the solver route intact.
    if(node.op==="mul")cost+=Math.ceil(children[0].bits*children[1].bits/65536);
    if(bits>maxBits||cost>maxWork||depth+height>maxDepth)return;
    const result={cost,bits,height};context.memo.set(node,result);return result;
  }
  let cost=0;
  // Bound derived intermediate widths before estimating the full observation.
  for(const {name,expression} of definitions){
    const plan=visit(expression,0,scope(initial,false));
    if(!plan||(cost+=plan.cost)>maxWork)return;
    initial.set(name,plan.bits);
  }
  const guardScope=scope(initial,false),bodyScope=scope(initial,true),bindings=new Map(initial);
  for(const root of guards){
    const plan=visit(root,0,guardScope);
    if(!plan||(cost+=plan.cost)>maxWork)return;
  }
  for(const [name,root] of bodies){
    const plan=visit(root,0,bodyScope);
    if(!plan||(cost+=plan.cost)>maxWork)return;
    bindings.set(name,plan.bits);
  }
  const predicateScope=scope(bindings,false);
  for(const root of predicates){
    const plan=visit(root,0,predicateScope);
    if(!plan||(cost+=plan.cost)>maxWork)return;
  }
  return {cost:Math.max(1,cost),literals:[...literals]};
}
// A projection is an over-approximation of the admissible input domain.
// Intersect conjunctions and unite alternatives; never intersect alternatives.
// Sparse finite alternatives retain their exact integer intervals.
const universal=()=>[{lo:undefined,hi:undefined}];
const loMax=(a,b)=>a===undefined?b:b===undefined?a:a>b?a:b;
const hiMin=(a,b)=>a===undefined?b:b===undefined?a:a<b?a:b;
function normalizeIntervals(intervals){
  const sorted=intervals.filter(({lo,hi})=>lo===undefined||hi===undefined||lo<=hi)
    .sort((a,b)=>a.lo===b.lo?0:a.lo===undefined?-1:b.lo===undefined?1:a.lo<b.lo?-1:1);
  const out=[];
  for(const interval of sorted){
    const last=out.at(-1);
    if(last&&(last.hi===undefined||interval.lo===undefined||interval.lo<=last.hi+1n)){
      if(last.hi!==undefined&&(interval.hi===undefined||interval.hi>last.hi))last.hi=interval.hi;
    }else out.push({...interval});
  }
  // Widen unusually complicated projections rather than expand a large
  // symbolic disjunction into its Cartesian product.
  return out.length>maxCases?[{lo:out[0].lo,hi:out.at(-1).hi}]:out;
}
function intersectIntervals(a,b){
  const out=[];
  let i=0,j=0;
  while(i<a.length&&j<b.length){
    const x=a[i],y=b[j],lo=loMax(x.lo,y.lo),hi=hiMin(x.hi,y.hi);
    if(lo===undefined||hi===undefined||lo<=hi)out.push({lo,hi});
    if(x.hi===y.hi){i++;j++;}
    else if(y.hi===undefined||x.hi!==undefined&&x.hi<y.hi)i++;
    else j++;
  }
  return normalizeIntervals(out);
}
function domainSize(intervals){
  let count=0n;
  for(const {lo,hi} of intervals){
    if(lo===undefined||hi===undefined)return;
    count+=hi-lo+1n;
  }
  return count;
}
function conjuncts(guards){
  const seen=new Set(),pending=[...guards],out=[];
  while(pending.length){
    const node=pending.pop();
    if(seen.has(node))continue;seen.add(node);
    if(seen.size>maxNodes)return;
    if(node.op==="and")pending.push(...node.args);else out.push(node);
  }
  return out;
}
function integerDomains(parameters,guards){
  const names=new Set(parameters.filter(p=>p.type==="int").map(p=>p.name)),memo=new Map();
  function merge(a,b,intersection){
    const out=new Map();
    for(const [name,left] of a){
      const right=b.get(name);
      if(right)out.set(name,intersection?intersectIntervals(left,right):normalizeIntervals([...left,...right]));
      else if(intersection)out.set(name,left);
    }
    if(intersection)for(const [name,right] of b)if(!out.has(name))out.set(name,right);
    return out;
  }
  function visit(node,depth=0){
    if(depth>maxDepth||!node)return new Map();
    if(memo.has(node))return memo.get(node);
    if(memo.size>=maxNodes)return new Map();
    let result=new Map();
    if(node.op==="and"||node.op==="or"){
      const left=visit(node.args[0],depth+1),right=visit(node.args[1],depth+1);
      result=merge(left,right,node.op==="and");
    }else if(comparison.has(node.op)){
      let [a,b]=node.args,op=node.op;
      if(a.op!=="var"){[a,b]=[b,a];op=reverse[op];}
      const value=literalInteger(b);
      if(a.op==="var"&&names.has(a.name)&&value!==undefined){
        const intervals=op==="eq"?[{lo:value,hi:value}]:
          op==="ne"?[{hi:value-1n},{lo:value+1n}]:
          op==="gt"?[{lo:value+1n}]:op==="gte"?[{lo:value}]:
          op==="lt"?[{hi:value-1n}]:[{hi:value}];
        result.set(a.name,intervals);
      }
    }
    memo.set(node,result);return result;
  }
  let domains=new Map();
  for(const guard of guards)domains=merge(domains,visit(guard),true);
  return new Map([...names].map(name=>[name,domains.get(name)??universal()]));
}
function expressionReferences(root){
  const refs=new Set(),seen=new Set(),stack=[root];
  while(stack.length){
    const node=stack.pop();
    if(seen.has(node))continue;seen.add(node);
    if(seen.size>maxNodes)return;
    if(node.op==="var")refs.add(node.name);
    else stack.push(...(node.args??[]));
  }
  return refs;
}
// A conjunct x = E, with x absent from E, is a total functional
// coordinate definition in the admitted scalar fragment. Choose an
// acyclic set of such equations. All other conjuncts are still evaluated.
function coordinateProjection(parameters,guards,domains){
  const terms=conjuncts(guards);
  if(!terms)return;
  const byName=new Map(parameters.map((p,i)=>[p.name,{...p,index:i}]));
  const sizes=new Map(parameters.map(p=>[p.name,p.type==="bool"?2n:p.type==="int"?domainSize(domains.get(p.name)):undefined]));
  const candidates=[];
  for(const term of terms){
    if(term.op!=="eq")continue;
    for(const [left,right] of [term.args,[term.args[1],term.args[0]]]){
      if(left.op!=="var"||!byName.has(left.name)||sizes.get(left.name)===1n)continue;
      const refs=expressionReferences(right);
      if(!refs||refs.has(left.name)||[...refs].some(name=>!byName.has(name)))continue;
      candidates.push({name:left.name,expression:right,refs,term});
    }
  }
  candidates.sort((a,b)=>{
    const x=sizes.get(a.name),y=sizes.get(b.name);
    if(x!==y)return x===undefined?-1:y===undefined?1:x>y?-1:1;
    return byName.get(b.name).index-byName.get(a.name).index;
  });
  const selected=new Map(),selectedTerms=new Set();
  function reaches(name,from,seen=new Set()){
    if(name===from)return true;
    if(seen.has(name))return false;seen.add(name);
    return [...(selected.get(name)?.refs??[])].some(dep=>reaches(dep,from,seen));
  }
  for(const item of candidates){
    if(selected.has(item.name)||selectedTerms.has(item.term)||
      [...item.refs].some(dep=>reaches(dep,item.name)))continue;
    selected.set(item.name,item);selectedTerms.add(item.term);
  }
  const ordered=[],done=new Set();
  function order(name){
    if(done.has(name)||!selected.has(name))return;
    done.add(name);
    const item=selected.get(name);
    for(const dep of item.refs)order(dep);
    ordered.push(item);
  }
  for(const name of selected.keys())order(name);
  return {definitions:ordered,selected,remaining:terms.filter(term=>!selectedTerms.has(term))};
}
// A selected conjunct x = y makes equality of any aliases in that
// component independent of their shared value. Retain the defining
// equations for reconstruction; reduce only the remaining observation.
function reduceAliasEqualities(roots,selected){
  const representative=node=>{
    if(node?.op!=="var")return;
    let name=node.name;
    while(selected.get(name)?.expression.op==="var")name=selected.get(name).expression.name;
    return name;
  };
  let nodes=0;
  const exceeded=Symbol("alias projection budget");
  try{
    return mapNativeExpressionGraph(roots,(node,args)=>{
      if(++nodes>maxNodes*2)throw exceeded;
      if(node.op==="eq"||node.op==="ne"){
        const a=representative(args[0]),b=representative(args[1]);
        if(a!==undefined&&a===b&&args[0].type===args[1].type)
          return {op:"literal",type:"bool",value:node.op==="eq"};
      }
      return args===undefined?node:{...node,args};
    });
  }catch(error){if(error!==exceeded)throw error;}
}
function observedCoordinates(roots,selected){
  const seen=new Set(),used=new Set(),stack=[...roots];
  while(stack.length){
    const node=stack.pop();
    if(seen.has(node))continue;seen.add(node);
    if(seen.size>maxNodes*2)return;
    if(node.op==="var"){
      const derived=selected.get(node.name);
      if(derived)stack.push(derived.expression);else used.add(node.name);
    }else stack.push(...(node.args??[]));
  }
  return used;
}
function samples(intervals,literals,limit){
  const out=new Set();
  const add=v=>{
    if(v!==undefined&&out.size<limit&&intervals.some(({lo,hi})=>
      (lo===undefined||v>=lo)&&(hi===undefined||v<=hi)))out.add(v);
  };
  for(const v of [0n,1n,-1n,2n,-2n])add(v);
  for(const {lo,hi} of intervals){
    add(lo);add(hi);add(lo===undefined?undefined:lo+1n);add(hi===undefined?undefined:hi-1n);
    if(lo!==undefined&&hi!==undefined)add(lo+(hi-lo)/2n);
  }
  for(const v of literals){add(v);add(v-1n);add(v+1n);}
  return [...out];
}
function finiteValues(intervals){
  return intervals.flatMap(({lo,hi})=>Array.from({length:Number(hi-lo+1n)},(_,i)=>lo+BigInt(i)));
}
function* exhaustiveRows(dimensions,index=0,row=[]){
  if(index===dimensions.length){yield row.slice();return;}
  for(const value of dimensions[index]){
    row[index]=value;yield* exhaustiveRows(dimensions,index+1,row);
  }
}
function* sampledRows(dimensions,limit){
  if(dimensions.some(d=>!d.length))return;
  const base=dimensions.map(d=>d[0]),seen=new Set();
  function* emit(row){
    if(seen.size>=limit)return;
    const key=row.map(v=>typeof v==="boolean"?(v?"t":"f"):v.toString()).join(",");
    if(!seen.has(key)){seen.add(key);yield row;}
  }
  // Cover boundary values jointly, then vary one input, then pairs.
  for(let j=0;j<Math.max(1,...dimensions.map(d=>d.length))&&seen.size<limit;j++)
    yield* emit(dimensions.map(d=>d[j%d.length]));
  for(let j=1;j<limit&&seen.size<limit;j++){
    let any=false;
    for(let i=0;i<dimensions.length&&seen.size<limit;i++)if(j<dimensions[i].length){
      const row=base.slice();row[i]=dimensions[i][j];yield* emit(row);any=true;
    }
    if(!any)break;
  }
  for(let i=0;i<dimensions.length&&seen.size<limit;i++)
    for(let j=i+1;j<dimensions.length&&seen.size<limit;j++)
      for(let a=1;a<dimensions[i].length&&seen.size<limit;a++)
        for(let b=1;b<dimensions[j].length&&seen.size<limit;b++){
          const row=base.slice();row[i]=dimensions[i][a];row[j]=dimensions[j][b];yield* emit(row);
        }
  for(const row of exhaustiveRows(dimensions)){
    if(seen.size>=limit)break;
    yield* emit(row);
  }
}
// examine: undefined = outside the semantic domain, true = satisfied,
// object = concrete violation, using the existing native interpreter.
export function decideNativeExecution({parameters,guards,predicates=[],bodies=[],functions,examine,projectUnobserved=false,defaultValue,extraWork=0}){
  if(parameters.length>128)return;
  const domains=integerDomains(parameters,guards);
  const projection=coordinateProjection(parameters,guards,domains);
  if(!projection)return;
  const {definitions,selected}=projection;
  let {remaining}=projection;
  if(projectUnobserved&&definitions.some(d=>d.expression.op==="var"&&!scalar.has(d.expression.type))){
    const terms=reduceAliasEqualities([...remaining,...predicates,...bodies.map(([,e])=>e)],selected);
    if(!terms)return;
    const split=remaining.length,end=split+predicates.length;
    remaining=terms.slice(0,split);predicates=terms.slice(split,end);
    bodies=bodies.map(([name],i)=>[name,terms[end+i]]);
  }
  const free=parameters.filter(p=>!selected.has(p.name));
  // The verifier supplies the entire semantic observation. An arbitrary
  // callback is not sufficient authority for dropping unobserved inputs.
  const used=projectUnobserved?observedCoordinates([...remaining,...predicates,...bodies.map(([,e])=>e)],selected):undefined;
  const independent=used?free.filter(p=>used.has(p.name)):free;
  const irrelevant=used?free.filter(p=>!used.has(p.name)):[];
  if(independent.length>32||independent.some(p=>!scalar.has(p.type)))return;
  // Opaque values may be carried unchanged through an exact alias equation.
  // They are not sampled as if an infinite collection type were finite.
  // Every actual observation of such a value retains the normal proof route.
  const types=new Map(parameters.map(p=>[p.name,p.type]));
  const opaqueAliases=definitions.filter(d=>!scalar.has(types.get(d.name)));
  if(opaqueAliases.some(d=>d.expression.op!=="var"||types.get(d.expression.name)!==types.get(d.name)))return;
  const opaqueTerms=new Set(opaqueAliases.map(d=>d.term));
  const checkedGuards=opaqueTerms.size?[...remaining,...definitions.filter(d=>!opaqueTerms.has(d.term)).map(d=>d.term)]:guards;
  const checkedDefinitions=definitions.filter(d=>!opaqueTerms.has(d.term));
  const plan=inspect(parameters,checkedGuards,predicates,bodies,functions,checkedDefinitions);
  if(!plan)return;
  const irrelevantValues=new Map();
  for(const p of irrelevant){
    const value=p.type==="bool"?false:p.type==="int"?0n:p.type.length<=2048?defaultValue?.(p.type):undefined;
    if(value===undefined)return;
    irrelevantValues.set(p.name,value);
  }
  const limit=Math.min(maxCases,Math.floor(maxWork/(plan.cost+opaqueAliases.length*4+extraWork)));
  if(limit<1)return;
  const projectionEvidence={...(definitions.length?{derivedCoordinates:definitions.length}:{}),
    ...(irrelevant.length?{unobservedCoordinates:irrelevant.length}:{})};
  let cardinality=1n,finite=true;
  // A contradiction in any coordinate projection makes the whole domain
  // empty, even if that coordinate is functionally determined.
  if([...domains.values()].some(intervals=>!intervals.length))
    return {kind:"exhaustive",examinedCells:0,admittedCells:0,domainCells:0,...projectionEvidence};
  for(const p of independent){
    if(p.type==="bool"){cardinality*=2n;continue;}
    const size=domainSize(domains.get(p.name));
    if(size===undefined)finite=false;else cardinality*=size;
  }
  const exhaustive=finite&&cardinality<=BigInt(limit);
  const dimensions=independent.map(p=>p.type==="bool"?[false,true]:
    exhaustive?finiteValues(domains.get(p.name)):samples(domains.get(p.name),plan.literals,limit));
  let examinedCells=0,admittedCells=0;
  for(const row of (exhaustive?exhaustiveRows(dimensions):sampledRows(dimensions,limit))){
    examinedCells++;
    const env=new Map(independent.map((p,i)=>[p.name,row[i]]));
    for(const [name,value] of irrelevantValues)env.set(name,value);
    for(const {name,expression} of definitions)env.set(name,evaluateNative(expression,env,functions));
    // Restore declaration order for the existing positional witness ABI.
    const outcome=examine(new Map(parameters.map(p=>[p.name,env.get(p.name)])));
    if(outcome===undefined)continue;
    admittedCells++;
    if(outcome!==true)return {kind:"counterexample",examinedCells,admittedCells,outcome,
      ...(exhaustive?{domainCells:Number(cardinality)}:{}),...projectionEvidence};
  }
  if(exhaustive)return {kind:"exhaustive",examinedCells,admittedCells,domainCells:Number(cardinality),...projectionEvidence};
}
