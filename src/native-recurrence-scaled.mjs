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
// Partition the integer polynomial count by congruence, retaining the
// existing exact rational expression transport in each residue leaf.
// CRT separates even composite moduli into a low-bit and an odd class.
function residuePartition(count,period,parameters){
  const ts=recurrencePolynomialTerms(count.root,parameters);
  if(!ts||ts.some(t=>t.coefficient%count.scale!==0n))return;
  const mod=x=>(x%period+period)%period;
  let work=0;const memo=new Map();
  const normalize=terms=>{
    const m=new Map();
    for(const t of terms){
      const key=t.powers.join(","),v=mod((m.get(key)?.coefficient??0n)+t.coefficient);
      if(v)m.set(key,{powers:t.powers,coefficient:v});else m.delete(key);
    }
    return [...m.values()].sort((a,b)=>a.powers.join(",")<b.powers.join(",")?-1:1);
  };
  function build(terms){
    if((work+=1+terms.length)>4096)return;
    const key=JSON.stringify(terms.map(t=>[String(t.coefficient),t.powers]));
    if(memo.has(key))return memo.get(key);
    const vars=terms.filter(t=>t.powers.length);
    if(!vars.length){
      const result={residue:terms[0]?.coefficient??0n};
      memo.set(key,result);return result;
    }
    const index=Math.min(...vars.map(t=>t.powers[0])),children=[];
    for(let r=0n;r<period;r++){
      const next=[];
      for(const t of terms){
        const powers=t.powers.slice();let coefficient=t.coefficient;
        if(powers[0]===index){
          let v=r,e=BigInt(powers[1]),pow=1n;
          while(e){if(e&1n)pow=mod(pow*v);v=mod(v*v);e>>=1n;}
          coefficient=mod(coefficient*pow);powers.splice(0,2);
        }
        next.push({coefficient,powers});
      }
      const child=build(normalize(next));if(!child)return;
      children.push(child);
    }
    const result=children.every(c=>c===children[0])?children[0]:{index,children};
    memo.set(key,result);return result;
  }
  return build(normalize(ts.map(t=>({...t,coefficient:t.coefficient/count.scale}))));
}
function selectResidues(parameter,period,children){
  const v={op:"var",type:"int",name:parameter.name};
  function select(p,values){
    let result=values.at(-1);
    for(let i=values.length-2;i>=0;i--){
      if(values[i]!==result)result=selectState(plain(make("residue_eq",[v,lit(p),lit(i)],"bool")),values[i],result);
      if(!result)return;
    }
    return result;
  }
  let two=1n,odd=period;
  while(odd%2n===0n){two*=2n;odd/=2n;}
  if(two===1n||odd===1n)return select(period,children);
  // CRT: choose the two coprime coordinates separately. This avoids
  // rebuilding a conjunction for every combined residue.
  const groups=Array.from({length:Number(two)},()=>Array(Number(odd)));
  for(let i=0;i<children.length;i++)groups[i%Number(two)][i%Number(odd)]=children[i];
  const values=groups.map(g=>select(odd,g));
  return values.every(Boolean)?select(two,values):undefined;
}
// Prove coverage of input-dependent entry regions by partitioning
// canonical integer observations. Each predicate is a threshold or
// equality on a primitive polynomial direction; treating independent
// observations as a Cartesian product is a conservative overapproximation.
// A missing cell never supplies a fabricated fallback.
function controlEntryPredicate(kind,truth,terms,parameters,axes){
  const c=terms.find(t=>!t.powers.length)?.coefficient??0n,
    vars=terms.filter(t=>t.powers.length).sort((a,b)=>a.powers.join(",")<b.powers.join(",")?-1:1);
  if(!vars.length)return {constant:(kind==="lt"?c<0n:c===0n)===truth};
  const d=vars.reduce((v,t)=>gcd(v,t.coefficient),0n)*(vars[0].coefficient<0n?-1n:1n),
    direction=vars.map(t=>({...t,coefficient:t.coefficient/d})),
    key=JSON.stringify(direction.map(t=>[String(t.coefficient),t.powers]));
  if(kind==="eq"&&(-c)%d!==0n)return {constant:!truth};
  if(!axes.has(key))axes.set(key,{key,root:termExpression(direction,parameters.map(p=>p.name)),cuts:new Set()});
  const axis=axes.get(key),floor=(a,b)=>a/b-(a<0n&&a%b!==0n?1n:0n);
  if(kind==="eq"){
    const value=-c/d;
    axis.cuts.add(value);axis.cuts.add(value+1n);
  }else axis.cuts.add(d>0n?-floor(c,d):floor(c,-d)+1n);
  return {key,test:value=>(kind==="lt"?d*value+c<0n:d*value+c===0n)===truth};
}
function coverControlEntries(candidates,axes){
  let work=0;
  const memo=new Map(),ordered=[...axes.values()].sort((a,b)=>a.key<b.key?-1:1);
  function build(active,index){
    if(!active.length||++work>4096)return;
    const unconditional=active.find(c=>c.conditions.every(g=>g.axis<index));
    if(unconditional)return unconditional.result;
    if(index===ordered.length)return;
    const key=index+":"+active.map(c=>c.id).join(",");
    if(memo.has(key))return memo.get(key);
    const axis=ordered[index],cuts=[...axis.cuts].sort((a,b)=>a<b?-1:1),cells=[];
    for(let i=0;i<=cuts.length;i++){
      const value=i===0?cuts[0]-1n:cuts[i-1],
        filtered=active.filter(c=>c.conditions.every(g=>g.axis!==index||g.test(value))),
        result=build(filtered,index+1);
      if(!result)return;
      cells.push(result);
    }
    let result=cells.at(-1);
    for(let i=cuts.length-1;i>=0;i--){
      if(cells[i]!==result)result=selectState(plain(make("lt",[axis.root,lit(cuts[i])],"bool")),cells[i],result);
      if(!result)return;
    }
    memo.set(key,result);return result;
  }
  const ids=new Map(ordered.map((a,i)=>[a.key,i]));
  return build(candidates.map((c,id)=>({id,result:c.result,conditions:c.conditions.map(g=>({axis:ids.get(g.key),test:g.test}))})),0);
}
function scaledControlCycle(plan,args,parameters){
  const [count,seed,...captures]=args,initial=plan.vector?seed?.items:[seed];
  if(!count?.root||!initial||initial.length!==plan.width||[...initial,...captures].some(a=>!a?.root))return;
  const inputs=[...initial,plain(lit(0)),...captures],names=inputs.map((_,i)=>"$control"+i),
    env=new Map(names.map((n,i)=>[n,inputs[i]])),axes=new Map(),candidates=[];
  for(const cycle of plan.events.cycles??[]){
    if(cycle.finite)continue;
    const period=BigInt(cycle.period);
    const conditions=[];let possible=true;
    for(const g of cycle.conditions){
      const v=substituteScaled(termExpression(g.terms.map(([c,powers])=>({coefficient:BigInt(c),powers})),names),env);
      const ts=v&&recurrencePolynomialTerms(v.root,parameters);
      if(!ts){possible=false;break;}
      const predicate=controlEntryPredicate(g.kind,g.truth,ts,parameters,axes);
      if(predicate.constant===false){possible=false;break;}
      if(predicate.constant!==true)conditions.push(predicate);
    }
    if(!possible)continue;
    const residue=fixedResidue(count,period,parameters),partition=residue===undefined?residuePartition(count,period,parameters):{residue};
    if(!partition)continue;
    const kernel=plan.events.cycleKernels[cycle.kernel],variants=new Map(),memo=new Map();
    function variant(residue){
      if(variants.has(residue))return variants.get(residue);
      const prefix=combine("sub",[count,plain(lit(residue))],"int"),
        blocks=reduce({root:prefix.root,scale:prefix.scale*period},parameters);
      if(!blocks)return;
      let result=scaledStateRecurrence(kernel,[blocks,seed,...captures],parameters,0n,true);
      if(!result)return;
      for(let i=0;i<Number(residue);i++){
        const leaf=plan.events.nodes[cycle.word[i]].kernel;
        if(!leaf)return;
        result=scaledStateStep(leaf,result,captures,combine("add",[prefix,plain(lit(i))],"int"),parameters);
        if(!result)return;
      }
      variants.set(residue,result);return result;
    }
    function emit(node){
      if(memo.has(node))return memo.get(node);
      let result;
      if(node.residue!==undefined)result=variant(node.residue);
      else{
        const children=node.children.map(emit);if(children.some(c=>!c))return;
        result=selectResidues(parameters[node.index],period,children);
      }
      memo.set(node,result);return result;
    }
    const result=emit(partition);
    if(result){
      if(!conditions.length)return selectState(combine("gte",[count,plain(lit(0))],"bool"),result,seed);
      candidates.push({result,conditions});
    }
  }
  const result=coverControlEntries(candidates,axes);
  if(result)return selectState(combine("gte",[count,plain(lit(0))],"bool"),result,seed);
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
