import { polynomialStateRecurrence } from "./native-sequence-demand.mjs";
import { mapNativeExpressionGraph, nativeExpressionObjectHash, encodeNativeExpressionGraph, nativeExpressionGraphStats, shareNativeExpressionRoots } from "./native-expression-graph.mjs";
import { createNativeIntegerBasis, isNativeArithmeticRegion } from "./native-polynomial.mjs";
import { hashObject } from "./snapshot.mjs";

// Exact rational expression transport inside the integer machine model.
// A record n/d represents an integer-valued source expression; positivity
// of d preserves ordering. All expressions remain ordinary typed GS DAGs.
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
// Reuse the existing polynomial congruence partition to transport an
// exact integer quotient through every residue class.
function projectResidues(value,period,parameters,project,tick=()=>true){
  if(period===1n)return project(0n);
  const residue=fixedResidue(value,period,parameters),partition=residue===undefined?residuePartition(value,period,parameters):{residue};
  if(!partition)return;
  const memo=new Map();
  function emit(node){
    if(memo.has(node))return memo.get(node);
    if(!tick())return;
    let result;
    if(node.residue!==undefined)result=project(node.residue);
    else{
      const children=node.children.map(emit);if(children.some(c=>!c))return;
      result=selectResidues(parameters[node.index],period,children);
    }
    memo.set(node,result);return result;
  }
  return emit(partition);
}
// The existing recurrence certificate establishes equality of complete
// operator powers, including capture coefficients and the constant
// coordinate. Thus the actual count can be replaced by a finite
// transient plus a residue, not by a cycle found in sampled values.
// Only clock-independent rows are rendered here; other representations
// retain their existing interpreter and proof paths.
function scaledPeriodicStateRecurrence(plan,args,parameters,nonnegative){
  if(plan.period===undefined||plan.degree!==0||
    plan.observables?.some(p=>p.some((v,i)=>i%2===0&&v===plan.width)))return;
  const [count,seed,...captures]=args,period=BigInt(plan.period),transient=BigInt(plan.transient);
  if(period<1n||transient<0n)return;
  const prefix=[seed],zero=plain(lit(0)),arithmetic=(op,a,b)=>combine(op,[a,b],"int");
  let work=0;
  const tick=()=>++work<=4096;
  function at(n){
    // Rendering work is bounded independently of the runtime count.
    // Large periods still work when the proven residue is inexpensive.
    if(n<0n||n>4096n)return;
    while(BigInt(prefix.length)<=n){
      if(!tick())return;
      const next=scaledStateStep(plan,prefix.at(-1),captures,zero,parameters);
      if(!next)return;
      const roots=(next.items??[next]).map(v=>v.root);
      if(roots.some(r=>!r))return;
      const size=nativeExpressionGraphStats(encodeNativeExpressionGraph(roots));
      if(size.depth>96||size.expandedBytes>131072||(work+=size.nodes)>4096)return;
      prefix.push(next);
    }
    return prefix[Number(n)];
  }
  const offset=transient?arithmetic("sub",count,plain(lit(transient))):count;
  let result=projectResidues(offset,period,parameters,r=>at(transient+r),tick);
  if(!result)return;
  // The transient part is exact for every integer count below the
  // entrance to the periodic region. Negative counts return the seed.
  for(let i=transient-1n;i>=0n;i--){
    if(!tick())return;
    const value=at(i);
    if(!value)return;
    result=selectState(combine("lt",[count,plain(lit(i+1n))],"bool"),value,result);
    if(!result)return;
  }
  return nonnegative||transient>0n?result:selectState(combine("gte",[count,zero],"bool"),result,seed);
}
function controlValue(packed,env,names){
  return substituteScaled(termExpression(packed.map(([c,powers])=>({coefficient:BigInt(c),powers})),names),env);
}
function controlEntryCover(plan,region,seed,captures,start,parameters,project){
  const initial=plan.vector?seed?.items:[seed];
  if(!initial||initial.length!==plan.width||[...initial,...captures].some(a=>!a?.root))return;
  const inputs=[...initial,start,...captures],names=inputs.map((_,i)=>"$control"+i),
    env=new Map(names.map((n,i)=>[n,inputs[i]])),axes=new Map(),candidates=[];
  const cycles=region.kernel?[{period:1,word:[region.leaf],conditions:[]}]:region.cycles??[];
  for(const cycle of cycles){
    if(cycle.finite)continue;
    const conditions=[];let possible=true;
    for(const g of cycle.conditions){
      const v=controlValue(g.terms,env,names),ts=v&&recurrencePolynomialTerms(v.root,parameters);
      if(!ts){possible=false;break;}
      const predicate=controlEntryPredicate(g.kind,g.truth,ts,parameters,axes);
      if(predicate.constant===false){possible=false;break;}
      if(predicate.constant!==true)conditions.push(predicate);
    }
    if(!possible)continue;
    const kernel=region.kernel??region.cycleKernels[cycle.kernel],result=project(cycle,kernel);
    if(result){
      if(!conditions.length)return result;
      candidates.push({result,conditions});
    }
  }
  return coverControlEntries(candidates,axes);
}
function scaledControlWord(plan,cycle,kernel,count,seed,captures,start,parameters,known){
  const period=BigInt(cycle.period);
  function variant(residue){
    const prefix=combine("sub",[count,plain(lit(residue))],"int"),
      blocks=reduce({root:prefix.root,scale:prefix.scale*period},parameters);
    if(!blocks)return;
    let result=scaledStateRecurrence(kernel,[blocks,seed,...captures],parameters,start,true);
    if(!result)return;
    for(let i=0;i<Number(residue);i++){
      const leaf=plan.events.nodes[cycle.word[i]].kernel;
      if(!leaf)return;
      result=scaledStateStep(leaf,result,captures,combine("add",[start,combine("add",[prefix,plain(lit(i))],"int")],"int"),parameters);
      if(!result)return;
    }
    return result;
  }
  return known===undefined?projectResidues(count,period,parameters,variant):variant(known%period);
}
function scaledControlCycle(plan,args,parameters,start=plain(lit(0)),nonnegative=false,known){
  const [count,seed,...captures]=args;
  if(!count?.root)return;
  const result=controlEntryCover(plan,plan.events,seed,captures,start,parameters,
    (cycle,kernel)=>scaledControlWord(plan,cycle,kernel,count,seed,captures,start,parameters,known));
  if(result)return nonnegative?result:selectState(combine("gte",[count,plain(lit(0))],"bool"),result,seed);
}
// Compose state-valued decisions, not separate scalar approximations.
// Every coordinate is restricted by the same predicate before applying
// the next certified region. Polynomial normalization then removes
// cancellation and restores canonical coefficients in each leaf.
function stateDecisionCases(seed,parameters,project,tick){
  if(!seed||!tick())return;
  const vector=!!seed.items,items=vector?seed.items:[seed],seen=new Set(),pending=items.map(x=>x.root);
  let condition;
  while(pending.length){
    const e=pending.pop();if(seen.has(e))continue;seen.add(e);
    if(e.op==="if"){condition=e.args[0];break;}
    pending.push(...(e.args??[]));
  }
  if(!condition)return project(seed);
  const key=nativeExpressionObjectHash(condition);
  function branch(truth){
    const roots=mapNativeExpressionGraph(items.map(a=>a.root),(e,args)=>{
      if(e.op==="if"&&nativeExpressionObjectHash(e.args[0])===key)return args[truth?1:2];
      return args===undefined?e:{...e,args};
    }),next=roots.map((root,i)=>reduce({root,scale:items[i].scale},parameters));
    if(next.some(a=>!a))return;
    return stateDecisionCases(vector?{items:next}:next[0],parameters,project,tick);
  }
  return selectState(plain(condition),branch(true),branch(false));
}

// Specialize exact event regions and compose their verified operators.
// In the quotient partition each endpoint carries its proven residue
// modulo the common control period. No division is approximated.
function scaledDynamicPhases(plan,certificate,args,parameters){
  const [count,seed,...captures]=args,initial=plan.vector?seed?.items:[seed],zero=plain(lit(0)),one=plain(lit(1));
  if(!count?.root||!initial||initial.length!==plan.width||[...initial,...captures].some(a=>!a?.root))return;
  const inputs=[...initial,zero,...captures],names=inputs.map((_,i)=>"$phase"+i),
    env=new Map(names.map((n,i)=>[n,inputs[i]])),
    arithmetic=(op,a,b)=>!a||op!=="neg"&&!b?undefined:reduce(combine(op,b===undefined?[a]:[a,b],"int"),parameters);
  let work=0;
  const tick=()=>++work<=4096;
  function choose(op,a,b,yes,no){
    if(!tick())return;
    const diff=arithmetic("sub",a,b),terms=diff&&recurrencePolynomialTerms(diff.root,parameters);
    if(terms&&terms.every(t=>!t.powers.length)){
      const v=terms[0]?.coefficient??0n,truth=op==="lt"?v<0n:v<=0n;
      return truth?yes():no();
    }
    const y=yes(),n=no();
    if(!y||!n)return;
    return selectState(combine(op,[a,b],"bool"),y,n);
  }
  const regions=certificate.regions;
  let modulus=1n;
  for(const region of regions)for(const c of region.cycles??[]){
    const p=BigInt(c.period);modulus=modulus/gcd(modulus,p)*p;
  }
  const mod=x=>(x%modulus+modulus)%modulus,point=(value,r)=>({value,r:mod(r)}),
    origin=point(zero,0n);
  function applyRegion(region,start,end,state){
    if(!state||!tick())return;
    const length=arithmetic("sub",end.value,start.value);
    if(!length)return;
    const ts=recurrencePolynomialTerms(length.root,parameters);
    if(ts&&!ts.length)return state;
    if(region.kernel)return scaledStateRecurrence(region.kernel,[length,state,...captures],parameters,start.value,true);
    return stateDecisionCases(state,parameters,s=>controlEntryCover(plan,region,s,captures,start.value,parameters,
      (cycle,kernel)=>scaledControlWord(plan,cycle,kernel,length,s,captures,start.value,parameters,mod(end.r-start.r))),tick);
  }
  const observations=certificate.cuts.map(c=>controlValue(plan.events.guards[c.guard].terms,env,names));
  if(observations.some(v=>!v||!recurrencePolynomialTerms(v.root,parameters)))return;
  function floorCases(value,divisor,project){
    return projectResidues(value,divisor*modulus,parameters,r=>{
      const rem=r%divisor,sub=arithmetic("sub",value,plain(lit(rem))),
        quotient=sub&&reduce({root:sub.root,scale:sub.scale*divisor},parameters);
      return quotient&&project(point(quotient,(r-rem)/divisor),rem);
    },tick);
  }
  function uniform(end){
    const cuts=[];
    function specialize(index){
      if(!tick())return;
      if(index===certificate.cuts.length)return project(0,0,origin,end,seed);
      const c=certificate.cuts[index],g=plan.events.guards[c.guard],stride=BigInt(c.stride),positive=stride>0n,
        d=positive?stride:-stride,v=observations[index],
        numerator=positive?arithmetic("neg",v):v;
      if(!numerator)return;
      // For a strict increasing comparison, ceil(-g0/d) is
      // floor((-g0+d-1)/d); decreasing comparisons flip after floor(g0/d).
      const input=g.kind==="lt"&&positive?arithmetic("add",numerator,plain(lit(d-1n))):numerator;
      if(!input)return;
      return floorCases(input,d,(q,rem)=>{
        let cut=q;
        if(g.kind==="lt"&&!positive){
          const value=arithmetic("add",q.value,one);if(!value)return;
          cut=point(value,q.r+1n);
        }
        cuts[index]={kind:g.kind,positive,cut,absent:g.kind==="eq"&&rem!==0n};
        return specialize(index+1);
      });
    }
    function project(index,mask,start,end,state){
      if(!state||!tick())return;
      if(index===cuts.length)return applyRegion(regions[mask],start,end,state);
      const c=cuts[index],cut=c.cut,branch=(truth,a,b,s)=>project(index+1,truth?mask|1<<index:mask,a,b,s);
      if(c.kind==="eq"){
        const outside=()=>branch(false,start,end,state);
        if(c.absent)return outside();
        return choose("lt",cut.value,start.value,outside,()=>choose("lt",cut.value,end.value,()=>{
          const prefix=branch(false,start,cut,state),value=arithmetic("add",cut.value,one);
          if(!prefix||!value)return;
          const next=point(value,cut.r+1n),event=branch(true,cut,next,prefix);
          return event&&branch(false,next,end,event);
        },outside));
      }
      const before=(a,b,s)=>branch(c.positive,a,b,s),after=(a,b,s)=>branch(!c.positive,a,b,s);
      return choose("lte",cut.value,start.value,()=>after(start,end,state),()=>
        choose("lte",end.value,cut.value,()=>before(start,end,state),()=>{
          const prefix=before(start,cut,state);return prefix&&after(cut,end,prefix);
        }));
    }
    return specialize(0);
  }
  function monotone(end){
    const guard=certificate.cuts[0].guard,deltas=new Map();
    for(let i=0;i<plan.events.nodes.length;i++){
      const node=plan.events.nodes[i];if(!Object.hasOwn(node,"kernel"))continue;
      const v=controlValue(node.drifts[guard],env,names),ts=v&&recurrencePolynomialTerms(v.root,parameters);
      if(!ts||ts.some(t=>t.powers.length))return;
      const n=ts[0]?.coefficient??0n;if(n%v.scale!==0n)return;
      deltas.set(i,n/v.scale);
    }
    const ds=[...deltas.values()],increasing=ds.every(d=>d>=0n);
    if(!increasing&&!ds.every(d=>d<=0n))return;
    const before=regions[increasing?1:0],after=regions[increasing?0:1],
      h=increasing?observations[0]:arithmetic("sub",arithmetic("neg",observations[0]),one);
    if(!h)return;
    return choose("lt",h,zero,()=>controlEntryCover(plan,before,seed,captures,zero,parameters,(cycle,kernel)=>{
      const increments=cycle.word.map(id=>increasing?deltas.get(id):-deltas.get(id)),
        total=increments.reduce((s,d)=>s+d,0n),
        whole=()=>scaledControlWord(plan,cycle,kernel,count,seed,captures,zero,parameters,end.r);
      if(total===0n)return whole();
      // All prefix increments are nonnegative. For h<0, q=floor
      // ((-h-1)/total) full blocks remain strictly before the boundary.
      // The remainder identifies the exact first crossing within the
      // next word, independently of the growing data.
      const numerator=arithmetic("sub",arithmetic("neg",h),one);
      if(!numerator)return;
      return floorCases(numerator,total,(q,rem)=>{
        let offset=0n,j=0;
        while(offset<=rem&&j<increments.length)offset+=increments[j++];
        if(offset<=rem)return;
        const period=BigInt(cycle.period),value=arithmetic("add",arithmetic("mul",q.value,plain(lit(period))),plain(lit(j)));
        if(!value)return;
        const cut=point(value,q.r*period+BigInt(j));
        return choose("lte",end.value,cut.value,whole,()=>{
          const prefix=scaledControlWord(plan,cycle,kernel,cut.value,seed,captures,zero,parameters,cut.r);
          return prefix&&applyRegion(after,cut,end,prefix);
        });
      });
    }),()=>applyRegion(after,origin,end,seed));
  }
  return choose("lte",count,zero,()=>seed,()=>projectResidues(count,modulus,parameters,r=>
    (certificate.monotone?monotone:uniform)(point(count,r)),tick));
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
  }else{
    const certificate=eventPhaseCertificate(plan);
    return (certificate&&scaledDynamicPhases(plan,certificate,args,parameters))??scaledControlCycle(plan,args,parameters);
  }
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
          (scaledStateRecurrence(recurrence,args,parameters)??scaledPeriodicStateRecurrence(recurrence,args,parameters,false)):
          scaledRecurrenceExpression(recurrence,args,parameters);
    }
    const r=combine(e.op,args,e.type);
    if(r&&args.every((a,i)=>a.scale===1n&&a.root===e.args[i]))return plain(e);
    return r&&e.type==="int"?reduce(r,parameters):r;
  })[0];
}

// --- Merged from src/native-recurrence-scaled.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// One exact additive recurrence kernel for counted iterations and folds.
// F(a,i,c)=a+P(i,c). Construct a rational polynomial S with S(0)=0
// and S(n+1)-S(n)=P(n); verify the identity with the common integer basis.
// Falling factorials give the discrete antiderivative without interpolation
// at arbitrary sample points. The denominator is always a positive integer.
const cache=new WeakMap();
class RecurrenceBudget extends Error {}
const _r13g1_lit=n=>({op:"literal",type:"int",value:String(n)}),variable=name=>({op:"var",type:"int",name});
const op=(name,...args)=>({op:name,type:"int",args});
const _r13g1_gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const lcm=(a,b)=>a/_r13g1_gcd(a,b)*b;
function addTerms(out,powers,value){
  const key=powers.join(","),old=out.get(key);
  const coefficient=(old?.coefficient??0n)+value;
  if(coefficient)out.set(key,{powers,coefficient});else out.delete(key);
}
// A canonical polynomial observation, sharing the same bounded exact
// normal form as the recurrence certificates. Failure means unknown.
export function recurrencePolynomialTerms(root,parameters){
  if(!isNativeArithmeticRegion(root))return;
  try{return basisFor(parameters.map(p=>p.name)).terms(root);}
  catch(e){if(!(e instanceof RecurrenceBudget))throw e;}
}
export function sameTerms(a,b){
  if(a.length!==b.length)return false;
  const map=new Map(a.map(t=>[t.powers.join(","),t.coefficient]));
  return b.every(t=>map.get(t.powers.join(","))===t.coefficient);
}
function balancedSum(xs){
  if(!xs.length)return _r13g1_lit(0);
  while(xs.length>1){
    const next=[];for(let i=0;i<xs.length;i+=2)next.push(i+1<xs.length?op("add",xs[i],xs[i+1]):xs[i]);
    xs=next;
  }
  return xs[0];
}
export function termExpression(terms,names){
  const vars=names.map(variable),powers=new Map();
  function pow(i,n){
    const key=i+":"+n;
    if(!powers.has(key)){
      if(n===1)powers.set(key,vars[i]);
      else{const h=pow(i,Math.floor(n/2)),square=op("mul",h,h);powers.set(key,n%2?op("mul",square,vars[i]):square);}
    }
    return powers.get(key);
  }
  return balancedSum(terms.map(({powers:ps,coefficient})=>{
    const xs=[];for(let i=0;i<ps.length;i+=2)xs.push(pow(ps[i],ps[i+1]));
    if(!xs.length)return _r13g1_lit(coefficient);
    let root=xs.reduce((a,b)=>op("mul",a,b));
    if(coefficient===-1n)return op("neg",root);
    if(coefficient!==1n)root=op("mul",_r13g1_lit(coefficient),root);
    return root;
  }));
}
function substitute(root,env){
  return mapNativeExpressionGraph([root],(n,args)=>n.op==="var"?env.get(n.name)??n:args===undefined?n:{...n,args})[0];
}
function basisFor(names,budget=100000){
  let work=0;const tick=(n=1)=>{if((work+=n)>budget)throw new RecurrenceBudget();};
  const basis=createNativeIntegerBasis(names,tick);
  return {terms:r=>basis.terms(basis.normalForm(r)),tick};
}
function sumPowers(degree,tick){
  const D=Array.from({length:degree+1},(_,k)=>BigInt(k+1)).reduce(lcm,1n);
  const stirling=[[1n]];
  for(let d=1;d<=degree;d++){
    const prev=stirling[d-1];stirling.push(Array.from({length:d+1},(_,k)=>BigInt(k)*(prev[k]??0n)+(prev[k-1]??0n)));
  }
  const falling=[[1n]];
  for(let k=0;k<=degree;k++){
    const p=falling[k],out=Array(k+2).fill(0n);
    for(let j=0;j<p.length;j++){out[j]-=BigInt(k)*p[j];out[j+1]+=p[j];tick();}
    falling.push(out);
  }
  const sums=stirling.map(row=>{
    const out=Array(degree+2).fill(0n);
    row.forEach((s,k)=>{
      if(s)falling[k+1].forEach((v,j)=>{out[j]+=v*s*(D/BigInt(k+1));tick();});
    });
    return out;
  });
  return {D,sums};
}
export function additivePolynomialRecurrence(fn,{index=1,ignored=[]}={}){
  if(!fn)return;
  const key=index+":"+ignored.join(",");
  let entries=cache.get(fn);if(!entries){entries=new Map();if(Object.isFrozen(fn))cache.set(fn,entries);}
  if(entries.has(key))return entries.get(key);
  let result;
  if(fn.requires.length||fn.resultType!=="int"||fn.parameters.length<=index||
    fn.parameters.some(p=>p.type!=="int")||!isNativeArithmeticRegion(fn.body)){
    entries.set(key,undefined);return;
  }
  try{
    const names=fn.parameters.map(p=>p.name),basis=basisFor(names),terms=basis.terms(fn.body);
    const acc=terms.find(t=>t.powers.length===2&&t.powers[0]===0&&t.powers[1]===1);
    if(acc?.coefficient!==1n){entries.set(key,undefined);return;}
    const rest=terms.filter(t=>t!==acc);
    let degree=0;
    const components=[];
    for(const t of rest){
      const powers=[],ps=t.powers;let exponent=0;
      for(let i=0;i<ps.length;i+=2){
        const slot=ps[i],n=ps[i+1];
        if(slot===0||ignored.includes(slot)){entries.set(key,undefined);return;}
        if(slot===index)exponent=n;else powers.push(slot,n);
      }
      degree=Math.max(degree,exponent);components.push({exponent,powers,coefficient:t.coefficient});
    }
    // The shared symbolic proof work is bounded; do not expand huge degrees.
    if(degree>32)throw new RecurrenceBudget();
    const {D,sums}=sumPowers(degree,basis.tick),out=new Map();
    for(const {exponent,powers,coefficient} of components){
      sums[exponent].forEach((v,k)=>{
        if(!v)return;
        const ps=[];let inserted=false;
        for(let j=0;j<powers.length;j+=2){
          if(!inserted&&powers[j]>index){if(k)ps.push(index,k);inserted=true;}
          ps.push(powers[j],powers[j+1]);
        }
        if(!inserted&&k)ps.push(index,k);
        addTerms(out,ps,coefficient*v);basis.tick();
      });
    }
    const divisor=[...out.values()].reduce((d,t)=>_r13g1_gcd(d,t.coefficient),D),denominator=D/divisor,
      numeratorTerms=[...out.values()].map(t=>({...t,coefficient:t.coefficient/divisor})),
      numerator=shareNativeExpressionRoots([termExpression(numeratorTerms,names)])[0],i=variable(names[index]);
    const next=substitute(numerator,new Map([[names[index],op("add",i,_r13g1_lit(1))]]));
    const zero=substitute(numerator,new Map([[names[index],_r13g1_lit(0)]]));
    const delta=op("sub",next,numerator),expected=op("mul",_r13g1_lit(denominator),op("sub",fn.body,variable(names[0])));
    if(basis.terms(zero).length||!sameTerms(basis.terms(delta),basis.terms(expected)))throw new Error("Invalid discrete antiderivative");
    const zeroBase=!components.some(t=>t.exponent===0),zeroSlope=!components.some(t=>t.exponent===1);
    result=Object.freeze({schema:"gs-code/additive-recurrence-v1",numerator,denominator,degree,index,
      zeroBase,zeroSlope,parameters:Object.freeze(names),key:hashObject(["gs-code/additive-recurrence-v1",names,index,nativeExpressionObjectHash(numerator),String(denominator)])});
  }catch(error){if(!(error instanceof RecurrenceBudget))throw error;}
  entries.set(key,result);return result;
}
// Divide a common integer factor in the exact polynomial numerator.
// Used by scaled lowering, including after specializing captures.
export function reduceRecurrenceScale(root,scale,parameters){
  if(scale===1n||!isNativeArithmeticRegion(root))return {root,scale};
  try{
    const names=parameters.map(p=>p.name),basis=basisFor(names),terms=basis.terms(root),
      d=terms.reduce((v,t)=>_r13g1_gcd(v,t.coefficient),scale);
    if(d===1n)return {root,scale};
    return {root:termExpression(terms.map(t=>({...t,coefficient:t.coefficient/d})),names),scale:scale/d};
  }catch(e){if(e instanceof RecurrenceBudget)return {root,scale};throw e;}
}

// --- Merged from src/native-recurrence-event.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Event-directed execution of pure conditional state transitions.
// All atoms and transition leaves are derived from the typed expression
// graph. A leaf can skip k steps only when each selected path predicate
// is proved to evolve affinely under repeated application of that leaf.

const phaseCertificates=new WeakMap();
export const eventPhaseCertificate=plan=>phaseCertificates.get(plan);

const literal=(value,type="int")=>({op:"literal",type,value:type==="int"?String(value):value});
const _r14_0_op=(name,...args)=>({op:name,type:"int",args});
const bool=n=>n.op==="literal"&&n.type==="bool"?n.value:undefined;
const _r14_0_gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const pack=terms=>Object.freeze(terms.map(t=>Object.freeze([String(t.coefficient),Object.freeze(t.powers.slice())])));
const isLeaf=n=>Object.hasOwn(n,"kernel");
const comparisons=new Set(["lt","lte","gt","gte","eq","ne"]);

// Earliest strictly positive integer k at which the predicate changes.
// v+k*d is an exact integer, not a numerical approximation.
export function eventAffineFlip(kind,v,d){
  if(d===0n)return undefined;
  if(kind==="lt"){
    if(v<0n&&d>0n)return (-v+d-1n)/d;
    if(v>=0n&&d<0n)return v/(-d)+1n;
    return undefined;
  }
  if(v===0n)return 1n;
  const k=-v/d;
  return k>0n&&v+k*d===0n?k:undefined;
}

export function extractEventRecurrence(roots,context,operatorFor){
  const {vector,width,captures,names,tick,terms}=context;
  const guards=[],guardIds=new Map(),atoms=new WeakMap(),nodeIds=new WeakMap(),memo=new Map(),nodes=[];
  let serial=0;
  function atom(e){
    if(atoms.has(e))return atoms.get(e);
    let result;
    if(comparisons.has(e.op)&&e.args[0].type==="int"&&e.args.every(isNativeArithmeticRegion)){
      const kind=e.op==="eq"||e.op==="ne"?"eq":"lt",reverse=e.op==="gt"||e.op==="lte",
        complement=e.op==="ne"||e.op==="gte"||e.op==="lte";
      let ts=terms(_r14_0_op("sub",e.args[reverse?1:0],e.args[reverse?0:1]));
      if(!ts.length||ts.length===1&&!ts[0].powers.length){
        const v=ts[0]?.coefficient??0n;
        result={constant:(kind==="lt"?v<0n:v===0n)!==complement};
      }else{
        const divisor=ts.reduce((v,t)=>_r14_0_gcd(v,t.coefficient),0n),sign=kind==="eq"&&ts[0].coefficient<0n?-1n:1n;
        ts=ts.map(t=>({...t,coefficient:t.coefficient/divisor*sign}));
        const data=pack(ts),key=kind+":"+JSON.stringify(data);
        if(!guardIds.has(key)){
          guardIds.set(key,guards.length);
          guards.push(Object.freeze({kind,terms:data}));
        }
        result={guard:guardIds.get(key),complement};
      }
    }
    atoms.set(e,result);return result;
  }
  function simplify(input,guard,truth){
    return shareNativeExpressionRoots(mapNativeExpressionGraph(input,(e,args)=>{
      tick();
      if(!args)return e;
      let n=args.every((a,i)=>a===e.args[i])?e:{...e,args};
      if(n.op==="if"){
        const c=bool(args[0]);
        if(c!==undefined)return args[c?1:2];
        if(args[1]===args[2])return args[1];
      }
      if(n.op==="not"){
        const a=bool(args[0]);if(a!==undefined)return literal(!a,"bool");
        if(args[0].op==="not")return args[0].args[0];
      }
      if(n.op==="and"||n.op==="or"){
        const a=bool(args[0]),b=bool(args[1]),isAnd=n.op==="and";
        if(a!==undefined)return a===isAnd?args[1]:args[0];
        if(b!==undefined)return b===isAnd?args[0]:args[1];
        if(args[0]===args[1])return args[0];
      }
      if((n.op==="eq"||n.op==="ne")&&args[0].type==="bool"){
        const a=bool(args[0]),b=bool(args[1]),eq=n.op==="eq";
        if(args[0]===args[1])return literal(eq,"bool");
        if(a!==undefined&&b!==undefined)return literal((a===b)===eq,"bool");
        if(a!==undefined||b!==undefined){
          const v=a??b,other=a!==undefined?args[1]:args[0];
          return v===eq?other:{op:"not",type:"bool",args:[other]};
        }
      }
      const g=atom(n);
      if(g?.constant!==undefined)return literal(g.constant,"bool");
      if(g&&g.guard===guard)return literal(truth!==g.complement,"bool");
      return n;
    }));
  }
  const keyOf=rs=>rs.map(r=>{
    if(!nodeIds.has(r))nodeIds.set(r,++serial);
    return nodeIds.get(r);
  }).join(",");
  const leafRoots=new Map(),branches=new Map(),leaves=new Map();
  function build(input,depth=0){
    const rs=simplify(input),key=keyOf(rs);
    if(memo.has(key))return memo.get(key);
    tick();
    if(nodes.length>=256||depth>=128)return undefined;
    if(rs.every(isNativeArithmeticRegion)){
      // Equal polynomial leaves share the same transition even when
      // syntactically different branch expressions produced them.
      const k=JSON.stringify(rs.map(r=>pack(terms(r))));
      if(leaves.has(k)){const id=leaves.get(k);memo.set(key,id);return id;}
      const kernel=operatorFor(rs)??null;
      const id=nodes.length;nodes.push({kernel});leafRoots.set(id,rs);leaves.set(k,id);memo.set(key,id);return id;
    }
    const seen=new Set(),pending=rs.slice().reverse();let selected;
    while(pending.length){
      const e=pending.pop();if(seen.has(e))continue;seen.add(e);
      const g=atom(e);
      if(g?.guard!==undefined){selected=g.guard;break;}
      for(let j=(e.args?.length??0)-1;j>=0;j--)pending.push(e.args[j]);
    }
    if(selected===undefined)return;
    const yes=build(simplify(rs,selected,true),depth+1);if(yes===undefined)return;
    const no=build(simplify(rs,selected,false),depth+1);if(no===undefined)return;
    if(yes===no){memo.set(key,yes);return yes;}
    const k=selected+":"+yes+":"+no;
    if(branches.has(k)){const id=branches.get(k);memo.set(key,id);return id;}
    const id=nodes.length;nodes.push({guard:selected,yes,no});branches.set(k,id);memo.set(key,id);return id;
  }
  const root=build(roots);if(root===undefined)return;
  if(isLeaf(nodes[root]))return nodes[root].kernel??undefined;
  // Retain only the reduced, reachable decision graph.
  const reachable=new Set(),used=new Set(),pending=[root];
  while(pending.length){
    const id=pending.pop();if(reachable.has(id))continue;reachable.add(id);
    const n=nodes[id];if(!isLeaf(n)){used.add(n.guard);pending.push(n.yes,n.no);}
  }
  const active=[...used].sort((a,b)=>a-b),guardMap=new Map(active.map((id,i)=>[id,i])),
    nodeOrder=[...reachable].sort((a,b)=>a-b),nodeMap=new Map(nodeOrder.map((id,i)=>[id,i])),
    actualGuards=Object.freeze(active.map(id=>guards[id]));
  const clock=names[width],stateTerms=actualGuards.map(g=>g.terms.map(([c,powers])=>({coefficient:BigInt(c),powers}))),
    guardRoots=stateTerms.map(t=>termExpression(t,names));
  let clockIndependent=stateTerms.every(ts=>ts.every(t=>!t.powers.some((v,j)=>j%2===0&&v===width))),
    certified=0;
  const actualNodes=nodeOrder.map(id=>{
    const n=nodes[id];
    if(!isLeaf(n))return Object.freeze({guard:guardMap.get(n.guard),yes:nodeMap.get(n.yes),no:nodeMap.get(n.no)});
    const rs=leafRoots.get(id);
    clockIndependent&&=rs.every(r=>terms(r).every(t=>!t.powers.some((v,j)=>j%2===0&&v===width)));
    if(!n.kernel)return Object.freeze({kernel:null,drifts:Object.freeze(actualGuards.map(()=>null))});
    const next=[...rs,_r14_0_op("add",{op:"var",type:"int",name:clock},literal(1))],
      bindings=new Map(names.slice(0,width+1).map((name,i)=>[name,next[i]]));
    const pullback=e=>mapNativeExpressionGraph([e],(v,args)=>v.op==="var"?bindings.get(v.name)??v:args===undefined?v:{...v,args})[0];
    const drifts=Object.freeze(guardRoots.map(g=>{
      const delta=terms(_r14_0_op("sub",pullback(g),g)),normal=termExpression(delta,names);
      // g(F^k(s)) = g(s)+k*d(s) follows by induction from d(F(s))=d(s).
      if(!sameTerms(terms(pullback(normal)),delta))return null;
      certified++;return pack(delta);
    }));
    return Object.freeze({kernel:n.kernel,drifts});
  });
  // When every atom is affine in the clock alone, the complete schedule
  // is independent of runtime values. Retain it for symbolic projection.
  function clockSchedule(){
    const coefficients=[];
    for(const g of actualGuards){
      let a=0n,b=0n;
      for(const [c,p] of g.terms){
        if(!p.length)b+=BigInt(c);
        else if(p.length===2&&p[0]===width&&p[1]===1)a+=BigInt(c);
        else return;
      }
      coefficients.push([a,b]);
    }
    const phases=[];let start=0n;
    for(let k=0;k<=2*actualGuards.length;k++){
      const values=coefficients.map(([a,b])=>a*start+b);
      let id=nodeMap.get(root),end;
      while(!isLeaf(actualNodes[id])){
        const n=actualNodes[id],g=actualGuards[n.guard],v=values[n.guard];
        id=(g.kind==="lt"?v<0n:v===0n)?n.yes:n.no;
      }
      for(let i=0;i<actualGuards.length;i++){
        const flip=eventAffineFlip(actualGuards[i].kind,values[i],coefficients[i][0]);
        if(flip!==undefined&&(end===undefined||start+flip<end))end=start+flip;
      }
      const last=phases.at(-1),boundary=end===undefined?null:String(end);
      if(last?.leaf===id)last.end=boundary;
      else phases.push({start:String(start),end:boundary,leaf:id});
      if(end===undefined)return Object.freeze(phases.map(p=>Object.freeze(p)));
      start=end;
    }
  }
  // A root comparison with two polynomial leaves can also define a
  // symbolic schedule. A unit crossing has an integer distance; the
  // destination half-space is invariant under its own transition.
  function oneCrossing(){
    const n=actualNodes[nodeMap.get(root)],yes=actualNodes[n.yes],no=actualNodes[n.no];
    if(!yes.kernel||!no.kernel)return;
    const value=t=>t===null?undefined:!t.length?0n:t.length===1&&!t[0][1].length?BigInt(t[0][0]):undefined,
      dy=value(yes.drifts[n.guard]),dn=value(no.drifts[n.guard]),kind=actualGuards[n.guard].kind;
    if(dy===undefined||dn===undefined)return;
    if(kind==="lt"){
      if(dy<=0n&&dn>=0n)return Object.freeze({moving:null});
      if(dy===1n&&dn>=0n)return Object.freeze({moving:"yes",distance:"negate"});
      if(dn===-1n&&dy<=0n)return Object.freeze({moving:"no",distance:"plus-one"});
    }else{
      if(dy===0n&&dn===0n)return Object.freeze({moving:null});
      if(dy!==0n&&dn===0n)return Object.freeze({moving:"yes",distance:"one"});
    }
  }
  const staticPhases=clockSchedule(),crossing=staticPhases?undefined:oneCrossing(),
    decision={root:nodeMap.get(root),nodes:Object.freeze(actualNodes),
      guards:actualGuards,clockIndependent,certifiedDrifts:certified},
    rootsFor=id=>leafRoots.get(nodeOrder[id]),
    control=staticPhases||crossing?undefined:discoverControlCycles(decision,context,rootsFor,operatorFor),
    partition=staticPhases||crossing?undefined:discoverEventPhasePartition(decision,context,rootsFor,operatorFor);
  if(!certified&&!clockIndependent&&!control?.cycles.length&&!partition)return;
  const events=Object.freeze({...decision,
    ...(staticPhases?{staticPhases}:{}),...(crossing?{oneCrossing:crossing}:{}),...(control?.cycles.length?control:{}),
    ...(partition?{phaseKey:hashObject(partition)}:{})});
  const body={schema:"gs-code/affine-state-recurrence-v1",vector,width,captures,degree:0,events},
    plan=Object.freeze({...body,key:hashObject(body)});
  // Projection certificates need not be shipped in every generated JS
  // runtime. Their identity is nevertheless included in the recurrence key.
  if(partition)phaseCertificates.set(plan,partition);
  return plan;
}

// Self-contained generated/interpreted runtime. The selected leaf remains
// valid for precisely the proved prefix before the first possible flip.
export function executeEventRecurrence(count,seed,captures,plan,step,metrics,start,applyKernel){
  const {events,width,vector}=plan;
  if(metrics){metrics.method="event-directed";metrics.phases=metrics.phases??0;}
  function direct(n){
    const end=start+n;
    for(;start<end;start++)seed=step(seed,start,...captures);
    count-=n;
    if(metrics)metrics.originalSteps=(metrics.originalSteps??0)+Number(n);
  }
  // Shape-changing exceptional inputs retain exact original steps
  // until they enter the proved fixed-shape state space.
  while(vector&&seed.length!==width&&count>0n)direct(1n);
  const equal=(a,b)=>vector?a.length===b.length&&a.every((v,i)=>v===b[i]):a===b;
  let anchor=seed,anchorIndex=start,window=1n,visits=0n,singles=0,probe=16n;
  while(count>0n){
    const coordinates=[...(vector?seed:[seed]),start,...captures],monomials=new Map(),values=new Map();
    function evaluate(terms){
      let value=0n;
      for(const [c,p] of terms){
        const key=p.join(",");let product=monomials.get(key);
        if(product===undefined){
          product=1n;
          for(let j=0;j<p.length;j+=2)product*=coordinates[p[j]]**BigInt(p[j+1]);
          monomials.set(key,product);
        }
        value+=BigInt(c)*product;
      }
      return value;
    }
    let id=events.root;const path=[];
    while(!Object.hasOwn(events.nodes[id],"kernel")){
      const node=events.nodes[id],g=events.guards[node.guard];
      let v=values.get(node.guard);
      if(v===undefined){v=evaluate(g.terms);values.set(node.guard,v);}
      path.push(node.guard);
      id=(g.kind==="lt"?v<0n:v===0n)?node.yes:node.no;
    }
    const leaf=events.nodes[id];let length=leaf.kernel?count:1n;
    for(const g of path){
      if(length===1n)break;
      const d=leaf.drifts[g];
      if(d===null){length=1n;break;}
      const flip=eventAffineFlip(events.guards[g].kind,values.get(g),evaluate(d));
      if(flip!==undefined&&flip<length)length=flip;
    }
    // Compare certified complete control blocks with the current leaf's
    // stable interval. A block's guard drifts bound its valid repetitions.
    let kernel=leaf.kernel,repetitions=length,selected;
    if(length<count&&events.cycles){
      for(const cycle of events.cycles){
        if(cycle.firstLeaf!==id)continue;
        const period=BigInt(cycle.period);let blocks=count/period;
        if(blocks<2n||blocks*period<=length)continue;
        for(const g of cycle.conditions){
          const v=evaluate(g.terms);
          if((g.kind==="lt"?v<0n:v===0n)!==g.truth){blocks=0n;break;}
          if(g.drift!==undefined){
            const flip=eventAffineFlip(g.kind,v,evaluate(g.drift));
            if(flip!==undefined&&flip<blocks)blocks=flip;
          }
        }
        const span=blocks*period;
        if(blocks<2n||span<=length)continue;
        kernel=events.cycleKernels[cycle.kernel];repetitions=blocks;length=span;selected=cycle;
        if(span===count)break;
      }
    }
    if(selected&&metrics){
      metrics.controlPeriod=selected.period;
      metrics.controlBlocks=String(BigInt(metrics.controlBlocks??"0")+repetitions);
      metrics.controlSteps=String(BigInt(metrics.controlSteps??"0")+length);
      metrics.controlRuns=(metrics.controlRuns??0)+1;
    }
    if(metrics)metrics.phases++;
    if(!kernel||length===1n&&step){direct(1n);singles++;}
    else{
      const m=metrics?{}:undefined;
      seed=applyKernel(repetitions,seed,captures,kernel,undefined,m,start);
      start+=length;count-=length;singles=0;probe=16n;
      if(metrics){
        metrics.operatorRuns=(metrics.operatorRuns??0)+1;
        for(const k of ["matrixVectorProducts","matrixSquares"])if(m[k])metrics[k]=(metrics[k]??0)+m[k];
      }
    }
    // A repeated exact state of a proved time-independent deterministic
    // transition certifies a period for this orbit. Brent checkpoints
    // retain only one state regardless of the logical iteration count.
    if(events.clockIndependent&&count>0n){
      visits++;
      if(equal(seed,anchor)){
        const period=start-anchorIndex,skip=count/period*period;
        if(skip>0n){
          count-=skip;start+=skip;
          if(metrics){metrics.orbitPeriod=String(period);metrics.orbitSkipped=String(BigInt(metrics.orbitSkipped??"0")+skip);}
        }
        anchor=seed;anchorIndex=start;visits=0n;window=1n;
      }else if(visits>=window){anchor=seed;anchorIndex=start;window*=2n;visits=0n;}
    }
    // Amortize decision analysis for long runs of unprofitable single
    // steps; re-enter event analysis instead of permanently disabling it.
    if(singles>=64&&step&&count>0n){
      direct(count<probe?count:probe);singles=0;
      if(probe<4096n)probe*=2n;
      if(metrics)metrics.directWindows=(metrics.directWindows??0)+1;
    }
  }
  return vector&&!Object.isFrozen(seed)?Object.freeze(seed.slice()):seed;
}

// --- Merged from src/native-recurrence-event.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Optional proof discovery for repeated words of an existing decision DAG.
// Transport every path predicate to the initial state. A full block
// either preserves its truth or advances it by a proved invariant drift.
class CycleBudget extends Error {}
const _r14_0_lit=n=>({op:"literal",type:"int",value:String(n)});
const _r14_0_variable=name=>({op:"var",type:"int",name});
const _r12g1_op=(_r12g1_op,...args)=>({_r12g1_op,type:"int",args});
const _r12g1_gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const freezeTerms=ts=>Object.freeze(ts.map(t=>Object.freeze([String(t.coefficient),Object.freeze(t.powers.slice())])));

export function discoverControlCycles(events,context,rootsFor,operatorFor,{stableOnly=false}={}){
  const {width,names}=context,{nodes,guards,root}=events;
  // Independent optional search budget: failure does not invalidate the
  // earlier event-distance or exact-iteration execution paths.
  let work=0,examined=0,attempts=0;
  const tick=(n=1)=>{if((work+=n)>100000)throw new CycleBudget();};
  const basis=createNativeIntegerBasis(names,tick),terms=e=>basis.terms(basis.normalForm(e));
  const coordinates=names.slice(0,width+1),initial=coordinates.map(_r14_0_variable),
    guardRoots=guards.map(g=>termExpression(g.terms.map(([c,powers])=>({coefficient:BigInt(c),powers})),names));
  const cycles=[],cycleKernels=[],operatorIds=new Map(),residentIds=new Map(),seen=new Set();
  const finish=()=>Object.freeze({cycles:Object.freeze(cycles),cycleKernels:Object.freeze(cycleKernels)});
  function normalize(root){return termExpression(terms(root),names);}
  function substitute(roots,state){
    const bindings=new Map(coordinates.map((name,i)=>[name,state[i]]));
    return mapNativeExpressionGraph(roots,(e,args)=>{
      tick();return e.op==="var"?bindings.get(e.name)??e:args===undefined?e:{...e,args};
    });
  }
  // Positive rescaling preserves strict order; either sign preserves
  // equality. Canonicalize before comparing repeated predicates.
  function predicate(kind,e){
    const ts=terms(e).slice().sort((a,b)=>{
      const x=a.powers.join(","),y=b.powers.join(",");return x<y?-1:x>y?1:0;
    });
    if(!ts.length||ts.length===1&&!ts[0].powers.length){
      const v=ts[0]?.coefficient??0n;return {constant:kind==="lt"?v<0n:v===0n};
    }
    const d=ts.reduce((v,t)=>_r12g1_gcd(v,t.coefficient),0n),sign=kind==="eq"&&ts[0].coefficient<0n?-1n:1n,
      normalized=ts.map(t=>({...t,coefficient:t.coefficient/d*sign})),data=freezeTerms(normalized);
    return {kind,terms:data,root:termExpression(normalized,names),key:kind+":"+JSON.stringify(data),
      opposite:kind==="lt"?kind+":"+JSON.stringify(normalized.map(t=>[String(-t.coefficient),t.powers])):undefined};
  }
  function advance(state,leaf){
    return shareNativeExpressionRoots(substitute([...rootsFor(leaf),_r12g1_op("add",_r14_0_variable(coordinates[width]),_r14_0_lit(1))],state).map(normalize));
  }
  // Enumerate symbolic decision words and remove exact contradictions.
  function choices(state,known){
    const values=new Map(),stack=[{id:root,tests:known}],out=[];
    while(stack.length){
      tick();const {id,tests}=stack.pop(),node=nodes[id];
      if(Object.hasOwn(node,"kernel")){
        out.push({id,tests});continue;
      }
      let p=values.get(node.guard);
      if(!p){p=predicate(guards[node.guard].kind,substitute([guardRoots[node.guard]],state)[0]);values.set(node.guard,p);}
      if(p.constant!==undefined){stack.push({id:p.constant?node.yes:node.no,tests});continue;}
      if(tests.has(p.key)){stack.push({id:tests.get(p.key).truth?node.yes:node.no,tests});continue;}
      for(const truth of [false,true]){
        if(truth&&p.opposite&&tests.get(p.opposite)?.truth)continue;
        const extended=new Map(tests);extended.set(p.key,{...p,truth});
        stack.push({id:truth?node.yes:node.no,tests:extended});
      }
    }
    return out;
  }
  function certificate(tests,state,allowDrift){
    const conditions=[];
    for(const p of [...tests.values()].sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0)){
      const pulled=substitute([p.root],state)[0],next=predicate(p.kind,pulled);
      const condition={kind:p.kind,terms:p.terms,truth:p.truth};
      if(next.constant!==undefined&&next.constant===p.truth||next.key===p.key){
        conditions.push(Object.freeze(condition));continue;
      }
      const delta=terms(_r12g1_op("sub",pulled,p.root));
      // A one-sided difference is sufficient for half-space invariance.
      if(p.kind==="lt"&&delta.every(t=>t.powers.every((e,i)=>i%2===0||e%2===0)&&
        (p.truth?t.coefficient<0n:t.coefficient>0n))){
        conditions.push(Object.freeze(condition));continue;
      }
      if(!allowDrift)return;
      // Under the block B, prove d(B(s))=d(s) for d=p(B(s))-p(s).
      // Then p(B^k(s))=p(s)+k*d(s), including every path prefix.
      const drift=termExpression(delta,names);
      if(!sameTerms(terms(substitute([drift],state)[0]),delta))return;
      conditions.push(Object.freeze({...condition,drift:freezeTerms(delta)}));
    }
    return Object.freeze(conditions);
  }
  try{
    let frontier=[{state:initial,tests:new Map(),word:[]}];
    for(let period=1;period<=8&&frontier.length&&cycles.length<16;period++){
      const next=[];
      for(const previous of frontier){
        for(const {id,tests} of choices(previous.state,previous.tests)){
          if(++examined>384)throw new CycleBudget();
          const word=[...previous.word,id],state=advance(previous.state,id),
            conditions=certificate(tests,state,period>1);
          if(conditions){
            // A single stable leaf with proved drifts is already handled
            // by the ordinary event operator. Keep finite words for
            // multi-leaf control, not redundant subdivisions.
            if(!stableOnly&&period===1&&nodes[id].kernel&&nodes[id].drifts.every(d=>d!==null&&d.length===0))continue;
            const finite=conditions.some(p=>p.drift!==undefined),
              key=JSON.stringify([word,conditions]);
            if((!stableOnly||!finite)&&!seen.has(key)){
              seen.add(key);
              const roots=state.slice(0,width),operatorKey=period+":"+JSON.stringify(roots.map(r=>freezeTerms(terms(r))));
              if(!operatorIds.has(operatorKey)&&attempts<24){
                attempts++;
                const kernel=period===1?nodes[id].kernel??operatorFor(roots,1n,true):operatorFor(roots,BigInt(period),true);
                if(kernel){
                  if(!residentIds.has(kernel.key)){residentIds.set(kernel.key,cycleKernels.length);cycleKernels.push(kernel);}
                  operatorIds.set(operatorKey,residentIds.get(kernel.key));
                }
                else operatorIds.set(operatorKey,null);
              }
              const kernel=operatorIds.get(operatorKey);
              if(kernel!==undefined&&kernel!==null){
                cycles.push(Object.freeze({period,firstLeaf:word[0],word:Object.freeze(word),conditions,kernel,...(finite?{finite:true}:{})}));
                if(cycles.length>=16)return finish();
                // An indefinitely valid block needs no longer extension.
                // Finite blocks may be followed by another phase.
                if(!finite)continue;
              }
            }
          }
          if(period<8)next.push({state,tests,word});
        }
      }
      frontier=next;
    }
  }catch(error){if(!(error instanceof CycleBudget))throw error;}
  return finish();
}

// A constant-drift observation moves by the same nonzero integer at EVERY source
// transition. Its truth schedule is therefore independent of the other
// state coordinates, even when the observation itself uses state.
// Specialize the existing decision DAG, never a second source evaluator.
// Keep only the resulting operators; leaf indices refer to the original
// decision graph. This certificate is used for symbolic projection.
export function discoverEventPhasePartition(events,context,rootsFor,operatorFor){
  const leaves=events.nodes.filter(n=>Object.hasOwn(n,"kernel")),cuts=[];
  let monotone=false;
  for(let i=0;i<events.guards.length;i++){
    let stride;
    if(leaves.every(n=>{
      const d=n.drifts[i];
      if(!d||d.length!==1||d[0][1].length||d[0][0]==="0")return false;
      if(stride===undefined)stride=d[0][0];
      return stride===d[0][0];
    }))cuts.push(Object.freeze({guard:i,stride}));
  }
  // If uniform clocks do not explain the changing boundary, try a
  // single state observation with capture-only per-leaf increments.
  // The actual captures must establish monotonicity at projection time.
  if(!cuts.length){
    for(let i=0;i<events.guards.length;i++){
      if(events.guards[i].kind!=="lt")continue;
      if(leaves.every(n=>n.drifts[i]&&n.drifts[i].every(t=>t[1].every((v,j)=>j%2||v>context.width)))&&
        leaves.some(n=>n.drifts[i].length)){
        cuts.push(Object.freeze({guard:i}));monotone=true;break;
      }
    }
  }
  // Region specialization is optional proof search. Bound the Cartesian
  // graph construction independently of the regular event optimizer.
  if(!cuts.length||2**cuts.length>8)return;
  const regions=[],shared=new Map();
  for(let mask=0;mask<2**cuts.length;mask++){
    const assignment=new Map(cuts.map((g,i)=>[g.guard,!!(mask&1<<i)])),
      nodes=events.nodes.slice(),memo=new Map(),keys=new Map();
    function restrict(id){
      if(memo.has(id))return memo.get(id);
      const n=events.nodes[id];let result=id;
      if(!Object.hasOwn(n,"kernel")){
        if(assignment.has(n.guard))result=restrict(assignment.get(n.guard)?n.yes:n.no);
        else{
          const yes=restrict(n.yes),no=restrict(n.no),key=n.guard+":"+yes+":"+no;
          if(yes===no)result=yes;
          else if(yes!==n.yes||no!==n.no){
            if(!keys.has(key)){keys.set(key,nodes.length);nodes.push({guard:n.guard,yes,no});}
            result=keys.get(key);
          }
        }
      }
      memo.set(id,result);return result;
    }
    const root=restrict(events.root),n=nodes[root];
    if(Object.hasOwn(n,"kernel")){
      if(!n.kernel)return;
      regions.push(Object.freeze({kernel:n.kernel,leaf:root}));continue;
    }
    // Distinct truth assignments can induce identical reduced roots.
    const graphKey=JSON.stringify([root,nodes.slice(events.nodes.length)]);
    let region=shared.get(graphKey);
    if(!region){
      const control=discoverControlCycles({...events,root,nodes},context,rootsFor,operatorFor,{stableOnly:true});
      if(!control.cycles.length)return;
      region=Object.freeze(control);shared.set(graphKey,region);
    }
    regions.push(region);
  }
  return Object.freeze({cuts:Object.freeze(cuts),regions:Object.freeze(regions),...(monotone?{monotone:true}:{})});
}
