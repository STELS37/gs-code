// Exact rational expression transport inside the integer machine model.
// A record n/d represents an integer-valued source expression; positivity
// of d preserves ordering. All expressions remain ordinary typed GS DAGs.
import {reduceRecurrenceScale,termExpression,recurrencePolynomialTerms} from "./native-recurrence.mjs";
import {polynomialStateRecurrence} from "./native-recurrence-state.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
const lit=n=>({op:"literal",type:"int",value:String(n)});
const make=(op,args,type="int")=>({op,type,args});
const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a<0n?-a:a;};
const factor=(e,n)=>n===1n?e:make("mul",[e,lit(n)]);
const plain=root=>({root,scale:1n});
function align(a,b){
  const d=a.scale/gcd(a.scale,b.scale)*b.scale;
  return [factor(a.root,d/a.scale),factor(b.root,d/b.scale),d];
}
function combine(op,args,type){
  if(args.some(a=>!a?.root))return undefined;
  const [a,b,c]=args;
  if(op==="if"){
    const [y,n,scale]=align(b,c);return {root:make(op,[a.root,y,n],type),scale};
  }
  if(op==="add"||op==="sub"){
    const [x,y,scale]=align(a,b);return {root:make(op,[x,y]),scale};
  }
  if(op==="mul")return {root:make(op,[a.root,b.root]),scale:a.scale*b.scale};
  if(op==="neg")return {root:make(op,[a.root]),scale:a.scale};
  if(["lt","lte","gt","gte","eq","ne"].includes(op)){
    const [x,y]=align(a,b);return plain(make(op,[x,y],"bool"));
  }
  if(["and","or","not"].includes(op))return plain(make(op,args.map(x=>x.root),"bool"));
  return undefined;
}
// Reduce common integer coefficients when useful, without a separate
// rational proof kernel. The polynomial normal form is exact.
const reduce=(r,parameters)=>r&&r.scale.toString(2).length<=4096?reduceRecurrenceScale(r.root,r.scale,parameters):undefined;
function substituteScaled(root,env){
  return mapNativeExpressionGraph([root],(e,children)=>{
    if(e.op==="var")return env.get(e.name);
    if(e.op==="literal")return plain(e);
    return combine(e.op,children,e.type);
  })[0];
}
export function scaledRecurrenceExpression(recurrence,args,parameters){
  if(args.some(a=>!a?.root))return;
  const [count,seed,...captures]=args;
  const env=new Map([[recurrence.parameters[recurrence.index],count],
    ...recurrence.parameters.slice(recurrence.index+1).map((name,i)=>[name,captures[i]])]);
  const sum=substituteScaled(recurrence.numerator,env);
  if(!sum)return;
  const exact=reduce({root:sum.root,scale:sum.scale*recurrence.denominator},parameters);
  if(!exact)return;
  const added=reduce(combine("add",[seed,exact],"int"),parameters);
  if(!added)return;
  return combine("if",[plain(make("gte",[count.root,lit(0)],"bool")),added,seed],"int");
}
function scaledStateRecurrence(plan,args,parameters,start=0n,nonnegative=false){
  const [count,seed,...captures]=args,initial=plan.vector?seed.items:[seed];
  if(!count.root||!initial||initial.length!==plan.width||
    [...initial,...captures].some(a=>!a.root))return;
  const form=polynomialStateRecurrence(plan,typeof start==="bigint"?start:null);if(!form)return;
  const env=new Map([[form.countName,count],...form.seedNames.map((n,i)=>[n,initial[i]]),
    ...form.captureNames.map((n,i)=>[n,captures[i]])]);
  if(form.startName)env.set(form.startName,start);
  const guard=plain(make("gte",[count.root,lit(0)],"bool")),items=[];
  for(let i=0;i<form.components.length;i++){
    const {numerator,denominator}=form.components[i],sum=substituteScaled(numerator,env);
    if(!sum)return;
    const value=reduce({root:sum.root,scale:sum.scale*denominator},parameters);
    if(!value)return;
    items.push(nonnegative?value:combine("if",[guard,value,initial[i]],"int"));
  }
  return plan.vector?{items}:items[0];
}
// Compose exact polynomial transitions through source-level decisions.
// The selected interval uses the absolute clock and the full prefix
// state from earlier phases. No unnecessary conditional copies are
// introduced into the arithmetic leaf of a fixed phase.
function selectState(condition,a,b){
  if(!a||!b)return;
  if(a.items&&b.items&&a.items.length===b.items.length){
    const items=a.items.map((x,i)=>combine("if",[condition,x,b.items[i]],"int"));
    return items.every(Boolean)?{items}:undefined;
  }
  return combine("if",[condition,a,b],"int");
}
// A single exact row transition can be projected even if that leaf is
// not unipotent (for example, one residual sign flip). Its rows have
// already been checked against the original polynomial transition.
function scaledStateStep(plan,seed,captures,clock,parameters){
  const initial=plan.vector?seed?.items:[seed];
  if(!initial||initial.length!==plan.width||[...initial,clock,...captures].some(a=>!a?.root))return;
  const inputs=[...initial,clock,...captures],names=inputs.map((_,i)=>"$row"+i),
    env=new Map(names.map((n,i)=>[n,inputs[i]])),items=[];
  for(let i=0;i<plan.width;i++){
    const terms=[];
    for(const [col,cs] of plan.rows[i]){
      const dynamic=plan.observables?plan.observables[col]:
        col<plan.width?[col,1]:col===plan.width?[]:[plan.width,col-plan.width];
      for(const [c,p] of cs)terms.push({coefficient:BigInt(c),powers:[...dynamic,...p.map((v,j)=>j%2?v:v+plan.width+1)]});
    }
    const value=substituteScaled(termExpression(terms,names),env);
    if(!value)return;
    const reduced=reduce(value,parameters);if(!reduced)return;
    items.push(reduced);
  }
  return plan.vector?{items}:items[0];
}
// Prove a fixed count residue in the polynomial ring. This is a
// sufficient congruence test, not an assumed divisibility of an input.
function fixedResidue(count,period,parameters){
  const terms=recurrencePolynomialTerms(count.root,parameters);if(!terms)return;
  const modulus=count.scale*period;let constant=0n;
  for(const t of terms){
    if(t.powers.length){if(t.coefficient%modulus)return;}
    else constant=t.coefficient;
  }
  if(constant%count.scale)return;
  return ((constant/count.scale)%period+period)%period;
}
function scaledControlCycle(plan,args,parameters){
  const [count,seed,...captures]=args,initial=plan.vector?seed?.items:[seed];
  if(!count?.root||!initial||initial.length!==plan.width||[...initial,...captures].some(a=>!a?.root))return;
  const inputs=[...initial,plain(lit(0)),...captures],names=inputs.map((_,i)=>"$control"+i),
    env=new Map(names.map((n,i)=>[n,inputs[i]]));
  for(const cycle of plan.events.cycles??[]){
    if(cycle.finite)continue;
    const period=BigInt(cycle.period),residue=fixedResidue(count,period,parameters);
    if(residue===undefined)continue;
    // The entry predicates must be known for every admitted input.
    // A symbolic or data-dependent schedule stays in the event runtime.
    if(!cycle.conditions.every(g=>{
      const v=substituteScaled(termExpression(g.terms.map(([c,powers])=>({coefficient:BigInt(c),powers})),names),env);
      if(!v)return false;
      const ts=recurrencePolynomialTerms(v.root,parameters);
      if(!ts||ts.some(t=>t.powers.length))return false;
      const n=ts[0]?.coefficient??0n;
      return (g.kind==="lt"?n<0n:n===0n)===g.truth;
    }))continue;
    const prefix=combine("sub",[count,plain(lit(residue))],"int"),
      blocks=reduce({root:prefix.root,scale:prefix.scale*period},parameters),
      kernel=plan.events.cycleKernels[cycle.kernel];
    if(!blocks)continue;
    let result=scaledStateRecurrence(kernel,[blocks,seed,...captures],parameters,0n,true);
    if(!result)continue;
    // Complete blocks preserve entry conditions; hence the certified
    // word's initial remainder is precisely the original residual path.
    for(let i=0;i<Number(residue);i++){
      const leaf=plan.events.nodes[cycle.word[i]].kernel;
      if(!leaf){result=undefined;break;}
      const clock=combine("add",[prefix,plain(lit(i))],"int");
      result=scaledStateStep(leaf,result,captures,clock,parameters);
      if(!result)break;
    }
    if(result)return selectState(combine("gte",[count,plain(lit(0))],"bool"),result,seed);
  }
}
function scaledEventRecurrence(plan,args,parameters){
  const [count,initial,...captures]=args;
  if(!count?.root||!initial)return;
  const phases=plan.events.staticPhases,
    apply=(id,length,seed,start)=>plan.events.nodes[id].kernel?scaledStateRecurrence(plan.events.nodes[id].kernel,[length,seed,...captures],parameters,start,true):undefined,
    relation=(op,a,b)=>combine(op,[a,b],"bool"),arith=(op,a,b)=>combine(op,b===undefined?[a]:[a,b],"int"),
    zero=plain(lit(0));
  let result;
  if(phases){
    let prefix=initial;const variants=[];
    for(const p of phases){
      const start=plain(lit(p.start)),length=p.start==="0"?count:arith("sub",count,start),
        partial=apply(p.leaf,length,prefix,BigInt(p.start));
      if(!partial)return;
      variants.push(partial);
      if(p.end!==null){
        prefix=apply(p.leaf,plain(lit(BigInt(p.end)-BigInt(p.start))),prefix,BigInt(p.start));
        if(!prefix)return;
      }
    }
    result=variants.at(-1);
    for(let i=variants.length-2;i>=0;i--){
      result=selectState(relation("lt",count,plain(lit(phases[i].end))),variants[i],result);
      if(!result)return;
    }
  }else if(plan.events.oneCrossing){
    const node=plan.events.nodes[plan.events.root],g=plan.events.guards[node.guard],crossing=plan.events.oneCrossing,
      seeds=plan.vector?initial.items:[initial];
    if(!seeds||seeds.length!==plan.width||seeds.some(s=>!s.root))return;
    const names=[...seeds.map((_,i)=>"$eventSeed"+i),"$eventClock",...captures.map((_,i)=>"$eventCapture"+i)],
      env=new Map(names.map((n,i)=>[n,[...seeds,zero,...captures][i]])),
      value=substituteScaled(termExpression(g.terms.map(([c,powers])=>({coefficient:BigInt(c),powers})),names),env);
    if(!value)return;
    let yes=apply(node.yes,count,initial,0n),no=apply(node.no,count,initial,0n);
    if(!yes||!no)return;
    if(crossing.moving!==null){
      const moving=crossing.moving==="yes"?node.yes:node.no,terminal=moving===node.yes?node.no:node.yes,
        distance=crossing.distance==="negate"?arith("neg",value):crossing.distance==="plus-one"?arith("add",value,plain(lit(1))):plain(lit(1)),
        prefix=apply(moving,distance,initial,0n);
      if(!prefix)return;
      const tail=apply(terminal,arith("sub",count,distance),prefix,distance);
      if(!tail)return;
      if(moving===node.yes)yes=selectState(relation("lte",count,distance),yes,tail);
      else no=selectState(relation("lte",count,distance),no,tail);
    }
    result=selectState(relation(g.kind,value,zero),yes,no);
  }else return scaledControlCycle(plan,args,parameters);
  return result?selectState(relation("gte",count,zero),result,initial):undefined;
}
function constantInteger(a){
  if(!a?.root)return;
  const e=a.root,n=e.op==="literal"&&e.type==="int"?BigInt(e.value):
    e.op==="neg"&&e.args[0].op==="literal"?-BigInt(e.args[0].value):undefined;
  return n!==undefined&&n%a.scale===0n?n/a.scale:undefined;
}
export function lowerScaledRecurrences(root,parameters,resolve){
  return mapNativeExpressionGraph([root],(e,args)=>{
    if(!["int","bool","ints"].includes(e.type))return undefined;
    if(e.op==="var"||e.op==="literal")return e.type==="ints"?undefined:plain(e);
    if(!args||args.some(a=>!a))return undefined;
    if(e.op==="ints"&&args.every(a=>a.root))return args.length<=128?{items:args}:undefined;
    if(e.op==="ints_concat"&&args.every(a=>a.items)){
      const n=args[0].items.length+args[1].items.length;
      return n<=128?{items:args[0].items.concat(args[1].items)}:undefined;
    }
    if(e.op==="ints_len"&&args[0].items)return plain(lit(args[0].items.length));
    if(e.op==="ints_get"&&args[0].items&&args[2].root){
      const i=constantInteger(args[1]);if(i===undefined)return;
      return i>=0n&&i<BigInt(args[0].items.length)?args[0].items[Number(i)]:args[2];
    }
    if(e.op==="if"&&e.type==="ints"&&args[0].root&&args[1].items&&args[2].items&&
      args[1].items.length===args[2].items.length)
      return {items:args[1].items.map((a,i)=>combine("if",[args[0],a,args[2].items[i]],"int"))};
    if(e.op==="iterate"){
      const recurrence=resolve(e);
      if(!recurrence)return;
      return recurrence.events?scaledEventRecurrence(recurrence,args,parameters):
        recurrence.schema==="gs-code/affine-state-recurrence-v1"?
          scaledStateRecurrence(recurrence,args,parameters):scaledRecurrenceExpression(recurrence,args,parameters);
    }
    const r=combine(e.op,args,e.type);
    if(r&&args.every((a,i)=>a.scale===1n&&a.root===e.args[i]))return plain(e);
    return r&&e.type==="int"?reduce(r,parameters):r;
  })[0];
}
