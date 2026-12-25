import { createNativeIntegerBasis, isNativeArithmeticRegion } from './native-polynomial.mjs';
import { mapNativeExpressionGraph, shareNativeExpressionRoots } from './native-expression-graph.mjs';
import { sameTerms, termExpression, reduceRecurrenceScale, additivePolynomialRecurrence, recurrencePolynomialTerms } from './native-recurrence-scaled.mjs';
import { hashObject } from './snapshot.mjs';
import { extractEventRecurrence, executeEventRecurrence } from './native-recurrence-event.mjs';

// Canonical affine state transitions for scalar and fixed-shape vector
// iterations. The polynomial kernel proves the transition on independent
// state coordinates, the exact index and captured integer inputs.
const cache=new WeakMap();
class StateBudget extends Error {}
const literal=n=>({op:"literal",type:"int",value:String(n)});
const variable=name=>({op:"var",type:"int",name});
const operation=(op,...args)=>({op,type:"int",args});
// A strictly acyclic off-diagonal graph for M-I establishes nilpotence
// independently of capture values. Its longest path is an upper bound
// on the last nonzero power, not a numerical eigenvalue approximation.
function nilpotentDepth(rows){
  const marks=new Uint8Array(rows.length),depth=new Int32Array(rows.length);
  const unit=terms=>terms.length===1&&terms[0][0]==="1"&&!terms[0][1].length;
  function visit(i){
    if(marks[i]===1)return -1;
    if(marks[i]===2)return depth[i];
    marks[i]=1;let d=0,diagonal=false;
    for(const [j,terms] of rows[i]){
      if(i===j){if(!unit(terms))return -1;diagonal=true;continue;}
      const child=visit(j);if(child<0)return -1;d=Math.max(d,child+1);
    }
    if(!diagonal)return -1;
    marks[i]=2;return depth[i]=d;
  }
  let result=0;
  for(let i=0;i<rows.length;i++){const d=visit(i);if(d<0)return;result=Math.max(result,d);}
  return result;
}
export function affineStateRecurrence(fn){
  if(!fn)return;
  if(cache.has(fn))return cache.get(fn);
  let result;
  try{
    result=extract(fn);
  }catch(error){if(!(error instanceof StateBudget))throw error;}
  if(Object.isFrozen(fn))cache.set(fn,result);
  return result;
}
export const countedRecurrence=fn=>additivePolynomialRecurrence(fn)??affineStateRecurrence(fn);

// A fold that does not depend on the element is a counted recurrence,
// including non-unit affine operators and checked event transitions.
// Drop the unused coordinate before using the existing recurrence proof.
// Algebraically cancelled scalar dependencies use the same exact basis.
const foldCounts=new WeakMap();
export function countedFoldRecurrence(fn){
  if(!fn)return;
  if(foldCounts.has(fn))return foldCounts.get(fn);
  let result;
  if(fn.requires.length===0&&fn.parameters.length>=3&&
     fn.parameters[1].type==="int"&&fn.parameters[2].type==="int"){
    const valueName=fn.parameters[1].name,seen=new Set(),pending=[fn.body];
    let readsValue=false,invokes=false;
    while(pending.length){
      const node=pending.pop();if(seen.has(node))continue;seen.add(node);
      if(node.op==="var"&&node.name===valueName)readsValue=true;
      if(node.callee!==undefined)invokes=true;
      pending.push(...(node.args??[]));
    }
    let body=fn.body;
    if(!invokes&&readsValue&&fn.resultType==="int"&&fn.parameters.every(p=>p.type==="int")){
      const terms=recurrencePolynomialTerms(body,fn.parameters);
      if(terms&&!terms.some(t=>t.powers.some((slot,i)=>i%2===0&&slot===1))){
        body=termExpression(terms,fn.parameters.map(p=>p.name));readsValue=false;
      }
    }
    if(!invokes&&!readsValue){
      const projected={parameters:[fn.parameters[0],...fn.parameters.slice(2)],requires:[],
        resultType:fn.resultType,body};
      result=countedRecurrence(projected);
    }
  }
  if(Object.isFrozen(fn))foldCounts.set(fn,result);
  return result;
}
function extract(fn){
  let work=0;
  const tick=(n=1)=>{if((work+=n)>100000)throw new StateBudget();};
  const context=normalizeStateCoordinates(fn,tick);
  if(!context)return;
  const {roots,names}=context;
  if(roots.every(isNativeArithmeticRegion))return stateOperator(roots,context);
  return extractEventRecurrence(roots,context,(rs,clockStride=1n,optional=false)=>{
    // A non-closing leaf must not discard proved operators of its
    // sibling branches. Each leaf gets bounded independent proof work.
    let local=0;
    const charge=(n=1)=>{if(!optional)tick(n);if((local+=n)>20000)throw new StateBudget();};
    const b=createNativeIntegerBasis(names,charge);
    try{return stateOperator(rs,{...context,tick:charge,basis:b,terms:r=>b.terms(b.normalForm(r)),clockStride});}
    catch(error){if(!(error instanceof StateBudget))throw error;}
  });
}

function stateOperator(roots,{vector,width,captures,names,basis,tick,terms,indexName,clockStride=1n}){
  function affineRows(){
    const rows=[];
    let degree=0;
    for(const root of roots){
      const source=terms(root),groups=new Map();
      for(const {coefficient,powers} of source){
        let stateSlot=-1,indexDegree=0;const captured=[];
        for(let j=0;j<powers.length;j+=2){
          const k=powers[j],exp=powers[j+1];
          if(k<width){if(stateSlot>=0||exp!==1)return;stateSlot=k;}
          else if(k===width)indexDegree=exp;
          else captured.push(k-width-1,exp);
        }
        if(stateSlot>=0&&indexDegree)return;
        degree=Math.max(degree,indexDegree);if(degree>32)return;
        const col=stateSlot>=0?stateSlot:width+indexDegree;
        if(!groups.has(col))groups.set(col,[]);
        groups.get(col).push([String(coefficient),captured]);tick();
      }
      const row=[...groups].sort((a,b)=>a[0]-b[0]);
      // Recover canonical monomials from the stored sparse representation.
      // The row certificate is exact equality of these independent
      // coordinates, including all captured polynomial coefficients.
      const recovered=[];
      for(const [col,coefficients] of row)for(const [c,p] of coefficients){
        const powers=col<width?[col,1]:col>width?[width,col-width]:[];
        for(let j=0;j<p.length;j+=2)powers.push(width+1+p[j],p[j+1]);
        recovered.push({coefficient:BigInt(c),powers});
      }
      if(!sameTerms(source,recovered))throw new Error("Invalid affine state transition certificate");
      rows.push(row);
    }
    // Include the clock coordinates [1,i,...,i^degree]. The binomial
    // expansion advances all of them simultaneously by the block stride.
    const i=variable(indexName);
    let next=literal(1);
    for(let k=0;k<=degree;k++){
      const expected=terms(next),row=[];let coefficient=1n;
      for(let j=0;j<=k;j++){
        row.push([width+j,[[String(coefficient*clockStride**BigInt(k-j)),[]]]]);coefficient=coefficient*BigInt(k-j)/BigInt(j+1);tick();
      }
      const recovered=row.map(([col,ts])=>({coefficient:BigInt(ts[0][0]),powers:col===width?[]:[width,col-width]}));
      if(!sameTerms(expected,recovered))throw new Error("Invalid affine clock certificate");
      rows.push(row);next=operation("mul",next,operation("add",i,literal(clockStride)));
    }
    return {rows,degree};
  }
  const transition=affineRows()??liftedStateRows(roots,names,width,basis,tick,clockStride);
  if(!transition)return;
  const {rows,degree,observables}=transition;
  const depth=nilpotentDepth(rows),period=depth===undefined?statePowerPeriod(rows,captures):undefined;
  if(observables){for(const p of observables)Object.freeze(p);Object.freeze(observables);}

  for(const row of rows){for(const entry of row){
    for(const t of entry[1]){Object.freeze(t[1]);Object.freeze(t);}Object.freeze(entry[1]);Object.freeze(entry);
  }Object.freeze(row);}Object.freeze(rows);
  const body={schema:"gs-code/affine-state-recurrence-v1",vector,width,degree,captures,rows,
    ...(observables?{observables}:{}),
    ...(depth!==undefined?{nilpotentDepth:depth}:{}),...period};
  return Object.freeze({...body,key:hashObject(body)});
}

// Close the requested coordinates under polynomial pullback.
// Monomials of captures are coefficients, not dynamic coordinates.
function liftedStateRows(roots,names,width,basis,tick,clockStride=1n){
  const observables=[],ids=new Map(),rows=[],powersCache=new Map();
  let degree=0;
  const add=powers=>{
    const key=powers.join(",");
    if(ids.has(key))return ids.get(key);
    if(observables.length>=128||powers.reduce((n,v,i)=>i%2?n+v:n,0)>32)
      throw new StateBudget();
    const id=observables.length;
    ids.set(key,id);observables.push(powers);
    return id;
  };
  for(let i=0;i<width;i++)add([i,1]);
  const next=[...roots,operation("add",variable(names[width]),literal(clockStride))];
  function power(i,n){
    const key=i+":"+n;
    if(!powersCache.has(key)){
      tick();
      const h=n===1?next[i]:power(i,Math.floor(n/2)),square=n===1?h:operation("mul",h,h);
      powersCache.set(key,n===1?square:n%2?operation("mul",square,next[i]):square);
    }
    return powersCache.get(key);
  }
  const terms=root=>basis.terms(basis.normalForm(root));
  for(let i=0;i<observables.length;i++){
    const p=observables[i],xs=[];
    for(let j=0;j<p.length;j+=2){
      if(p[j]===width)degree=Math.max(degree,p[j+1]);
      xs.push(power(p[j],p[j+1]));
    }
    const pullback=xs.length?xs.reduce((a,b)=>operation("mul",a,b)):literal(1);
    const source=terms(pullback),groups=new Map();
    for(const {coefficient,powers} of source){
      let j=0;while(j<powers.length&&powers[j]<=width)j+=2;
      const dynamic=powers.slice(0,j),captured=powers.slice(j).map((v,k)=>k%2?v:v-width-1),
        key=dynamic.join(",");
      if(!groups.has(key))groups.set(key,{dynamic,coefficients:[]});
      groups.get(key).coefficients.push([String(coefficient),captured]);tick();
    }
    const row=[...groups].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,g])=>[add(g.dynamic),g.coefficients]).sort((a,b)=>a[0]-b[0]);
    const recovered=[];
    for(const [col,coefficients] of row)for(const [c,p] of coefficients){
      recovered.push({coefficient:BigInt(c),powers:[...observables[col],...p.map((v,k)=>k%2?v:v+width+1)]});
    }
    if(!sameTerms(source,recovered))throw new Error("Invalid polynomial observable closure");
    rows.push(row);
  }
  return {rows,observables,degree};
}

// Prove repetition of the entire operator, not a sampled trajectory.
// Signed permutation cycles give arbitrary exact periods directly.
// Otherwise compare canonical sparse powers over the capture polynomial
// ring. A repeated power M^t=M^(t+p) proves the same reduction for every
// later exponent and every assignment of the captured integers.
function statePowerPeriod(rows,captureCount){
  const permutation=rows.every(r=>r.length===1&&r[0][1].length===1&&
    !r[0][1][0][1].length&&["1","-1"].includes(r[0][1][0][0]))&&
    new Set(rows.map(r=>r[0][0])).size===rows.length;
  if(permutation){
    const seen=new Set();let period=1n;
    const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;};
    for(let i=0;i<rows.length;i++){
      if(seen.has(i))continue;
      let j=i,n=0n,sign=1n;
      do{seen.add(j);sign*=BigInt(rows[j][0][1][0][0]);j=rows[j][0][0];n++;}while(j!==i);
      if(sign===-1n)n*=2n;
      period=period/gcd(period,n)*n;
    }
    return {period:String(period),transient:0};
  }
  if(rows.length>64)return;
  try{
    let work=0;
    const tick=(n=1)=>{if((work+=n)>20000)throw new StateBudget();};
    const names=Array.from({length:captureCount},(_,i)=>"$capture"+i),
      basis=createNativeIntegerBasis(names,tick);
    function cell(root){
      const terms=basis.terms(basis.normalForm(root));
      if(!terms.length)return;
      return {root:termExpression(terms,names),key:terms.map(t=>[String(t.coefficient),t.powers])
        .sort((a,b)=>a[1].join(",")<b[1].join(",")?-1:a[1].join(",")>b[1].join(",")?1:0)};
    }
    const matrix=rows.map(row=>row.map(([j,ts])=>[j,cell(termExpression(
      ts.map(([c,powers])=>({coefficient:BigInt(c),powers})),names))])),
      identity=rows.map((_,i)=>[[i,cell(literal(1))]]);
    const key=m=>JSON.stringify(m.map(row=>row.map(([j,c])=>[j,c.key])));
    const seen=new Map([[key(identity),0]]);
    let current=matrix;
    for(let n=1;n<=16;n++){
      const k=key(current);
      if(seen.has(k)){
        const transient=seen.get(k);
        return {period:String(n-transient),transient};
      }
      seen.set(k,n);
      if(n===16)break;
      current=current.map(row=>{
        const out=new Map();
        for(const [j,a] of row)for(const [k,b] of matrix[j]){
          tick();
          const product=operation("mul",a.root,b.root);
          out.set(k,out.has(k)?operation("add",out.get(k),product):product);
        }
        return [...out].sort((a,b)=>a[0]-b[0]).map(([j,r])=>[j,cell(r)]).filter(([,c])=>c);
      });
    }
  }catch(error){if(!(error instanceof StateBudget))throw error;}
}

// Self-contained runtime shared by the interpreter and generated modules.
// Rows are sparse. Coefficients are evaluated once per invocation, then
// the exact integer operator is applied by binary powering or by a finite
// binomial sum when its nilpotence certificate is available.
export function executeStateRecurrence(count,seed,captures,plan,step,metrics,start=0n){
  if(count<=0n)return seed;
  if(plan.events)return executeEventRecurrence(count,seed,captures,plan,step,metrics,start,executeStateRecurrence);

  while(plan.vector&&seed.length!==plan.width){
    seed=step(seed,start,...captures);count--;start++;
    if(metrics)metrics.initialSteps=(metrics.initialSteps??0)+1;
    if(count===0n)return seed;
  }
  if(plan.period!==undefined){
    const transient=BigInt(plan.transient);
    if(count>=transient)count=transient+(count-transient)%BigInt(plan.period);
    if(metrics){metrics.period=plan.period;metrics.transient=plan.transient;metrics.method="period-reduction";metrics.remainingSteps=String(count);}
    if(count===0n)return plan.vector?(Object.isFrozen(seed)?seed:Object.freeze(seed.slice())):seed;
  }
  let rows=evaluateExactMatrixRows(plan.rows,captures),initial=plan.vector?seed:[seed];
  const coordinates=[...initial,start];
  let state=plan.observables?plan.observables.map(p=>{
    let value=1n;
    for(let j=0;j<p.length;j+=2)value*=coordinates[p[j]]**BigInt(p[j+1]);
    return value;
  }):[...initial,1n,...Array.from({length:plan.degree},(_,i)=>start**BigInt(i+1))];
  function apply(matrix,values){
    if(metrics)metrics.matrixVectorProducts=(metrics.matrixVectorProducts??0)+1;
    return applyExactMatrix(matrix,values);
  }
  function square(matrix){
    if(metrics)metrics.matrixSquares=(metrics.matrixSquares??0)+1;
    return multiplyExactMatrices(matrix,matrix);
  }
  if(plan.nilpotentDepth!==undefined){
    if(metrics)metrics.method="finite-binomial";
    const difference=rows.map((row,i)=>row.filter(([j])=>j!==i));
    let delta=state,choose=1n;
    for(let k=1;k<=plan.nilpotentDepth&&BigInt(k)<=count;k++){
      delta=apply(difference,delta);
      if(delta.every(v=>v===0n))break;
      choose=choose*(count-BigInt(k)+1n)/BigInt(k);
      state=state.map((v,i)=>v+choose*delta[i]);
    }
  }else{
    if(metrics&&!plan.period)metrics.method="binary-power";
    while(count){
      if(count&1n)state=apply(rows,state);
      count>>=1n;
      if(count)rows=square(rows);
    }
  }
  return plan.vector?Object.freeze(state.slice(0,plan.width)):state[0];
}

const closedForms=new WeakMap();
// A nilpotent difference also has a finite symbolic polynomial form.
// Check the entire augmented state, including its clock coordinates:
// N(0)=D*v0 and N(n+1)=M*N(n). This verifies the generated expressions
// independently of the binomial construction before scalar projection.
export function polynomialStateRecurrence(plan,start=0n){
  if(!plan||plan.nilpotentDepth===undefined)return;
  let forms=closedForms.get(plan);
  if(!forms){forms=new Map();if(Object.isFrozen(plan))closedForms.set(plan,forms);}
  const symbolicStart=start===null&&plan.degree>0,clock=symbolicStart?"symbolic":plan.degree?String(start):"0";
  if(forms.has(clock))return forms.get(clock);
  let result;
  try{
    let work=0;
    const tick=(n=1)=>{if((work+=n)>200000)throw new StateBudget();};
    const countName="$count",seedNames=Array.from({length:plan.width},(_,i)=>"$seed"+i),
      captureNames=Array.from({length:plan.captures},(_,i)=>"$capture"+i),
      startName="$start",names=[countName,...seedNames,...captureNames,...(symbolicStart?[startName]:[])],count=variable(countName);
    const matrix=plan.rows.map(row=>row.map(([j,ts])=>[j,termExpression(ts.map(([c,powers])=>({coefficient:BigInt(c),powers})),captureNames)])),
      difference=matrix.map((row,i)=>row.filter(([j])=>j!==i));
    const zero=literal(0),one=literal(1),z=e=>e.op==="literal"&&e.value==="0",u=e=>e.op==="literal"&&e.value==="1",
      add=(a,b)=>z(a)?b:z(b)?a:operation("add",a,b),
      mul=(a,b)=>z(a)||z(b)?zero:u(a)?b:u(b)?a:operation("mul",a,b);
    function apply(rows,state){
      return rows.map(row=>{
        tick(row.length+1);
        return row.reduce((r,[j,c])=>add(r,mul(c,state[j])),zero);
      });
    }
    function substitute(roots,value){
      return mapNativeExpressionGraph(roots,(e,args)=>e.op==="var"&&e.name===countName?value:args===undefined?e:{...e,args});
    }
    const initial=plan.observables?plan.observables.map(p=>{
      if(symbolicStart)return termExpression([{coefficient:1n,powers:p}],[...seedNames,startName]);
      const powers=p.slice(),i=powers.findIndex((v,j)=>j%2===0&&v===plan.width);
      const coefficient=i<0?1n:(start??0n)**BigInt(powers[i+1]);
      if(i>=0)powers.splice(i,2);
      return coefficient===0n?zero:termExpression([{coefficient,powers}],seedNames);
    }):[...seedNames.map(variable),one,...Array.from({length:plan.degree},(_,i)=>
      symbolicStart?termExpression([{coefficient:1n,powers:[0,i+1]}],[startName]):literal((start??0n)**BigInt(i+1)))];
    let denominator=1n;
    for(let k=2;k<=plan.nilpotentDepth;k++)denominator*=BigInt(k);
    let numerators=initial.map(e=>mul(literal(denominator),e)),delta=initial,falling=one,factorial=1n;
    for(let k=1;k<=plan.nilpotentDepth;k++){
      delta=apply(difference,delta);
      factorial*=BigInt(k);
      falling=mul(falling,k===1?count:operation("sub",count,literal(k-1)));
      const choose=mul(literal(denominator/factorial),falling);
      numerators=numerators.map((e,i)=>add(e,mul(choose,delta[i])));
      tick(numerators.length);
    }
    const basis=createNativeIntegerBasis(names,tick),terms=e=>basis.terms(basis.normalForm(e)),
      atZero=substitute(numerators,zero),atNext=substitute(numerators,operation("add",count,one)),
      expected=apply(matrix,numerators);
    for(let i=0;i<numerators.length;i++){
      if(!sameTerms(terms(atZero[i]),terms(mul(literal(denominator),initial[i])))||
        !sameTerms(terms(atNext[i]),terms(expected[i])))throw new Error("Invalid polynomial state recurrence certificate");
    }
    const parameters=names.map(name=>({name,type:"int"})),
      components=numerators.slice(0,plan.width).map(root=>{
        const reduced=reduceRecurrenceScale(root,denominator,parameters);
        return Object.freeze({numerator:shareNativeExpressionRoots([reduced.root])[0],denominator:reduced.scale});
      });
    result=Object.freeze({schema:"gs-code/polynomial-state-recurrence-v1",
      degree:plan.nilpotentDepth,countName,seedNames:Object.freeze(seedNames),captureNames:Object.freeze(captureNames),
      components:Object.freeze(components),...(symbolicStart?{startName}:{})});
  }catch(error){if(!(error instanceof StateBudget))throw error;}
  forms.set(clock,result);
  return result;
}

// --- merged from src/native-state-coordinates.mjs (R10) ---
// Normalize typed scalar/vector transitions onto independent exact coordinates.
// The caller supplies its proof budget and dynamic input coordinates.
const _scLit=n=>({op:"literal",type:"int",value:String(n)});
const _scVar=name=>({op:"var",type:"int",name});
const _scOp=(op,...args)=>({op,type:"int",args});
const _scExact=e=>e?.op==="literal"&&e.type==="int"?BigInt(e.value):
  e?.op==="neg"&&e.args[0].op==="literal"?-BigInt(e.args[0].value):undefined;
const _scRing=new Set(["add","sub","mul","neg"]);
export function normalizeStateCoordinates(fn,tick,{inputNames=["$index"]}={}){
  if(!fn)return;
  const [state,...tail]=fn.parameters,inputs=tail.slice(0,inputNames.length),captures=tail.slice(inputNames.length),vector=fn.resultType==="ints";
  if(fn.requires.length||!state||inputs.length!==inputNames.length||inputs.some(p=>p.type!=="int")||
    state.type!==(vector?"ints":"int")||(!vector&&fn.resultType!=="int")||captures.some(p=>p.type!=="int"))return;
  // The result must establish the same number of coordinates on every
  // positive step. A different-length seed is handled by one exact step.
  const shapes=new WeakMap();
  function shape(e){
    if(shapes.has(e))return shapes.get(e);
    let result;
    if(e.op==="ints")result=e.args.length;
    else if(e.op==="var"&&e.name===state.name)result=-1;
    else if(e.op==="if"){
      const a=shape(e.args[1]),b=shape(e.args[2]);
      if(a===b)result=a;else if(a===-1)result=b;else if(b===-1)result=a;
    }else if(e.op==="ints_concat"){
      const a=shape(e.args[0]),b=shape(e.args[1]);
      if(a!==undefined&&b!==undefined&&a>=0&&b>=0)result=Math.min(129,a+b);
    }
    shapes.set(e,result);return result;
  }
  const width=vector?shape(fn.body):1;
  if(width===undefined||width<0||width>128)return;
  const stateNames=Array.from({length:width},(_,i)=>"$state"+i),indexName="$index",
    captureNames=captures.map((_,i)=>"$capture"+i),names=[...stateNames,...inputNames,...captureNames],
    stateVars=stateNames.map(_scVar),stateRef={kind:"vector",items:stateVars},bindings=new Map([
      [state.name,vector?stateRef:stateVars[0]],...inputs.map((p,i)=>[p.name,_scVar(inputNames[i])]),
      ...captures.map((p,i)=>[p.name,_scVar(captureNames[i])])]);
  const basis=createNativeIntegerBasis(names,tick),terms=e=>basis.terms(basis.normalForm(e));
  const normalized=mapNativeExpressionGraph([fn.body],(e,args)=>{
    tick();
    if(e.op==="var")return bindings.get(e.name);
    if(e.op==="literal")return e.type==="int"||e.type==="bool"?e:undefined;
    if(!args||args.some(a=>!a))return;
    if(_scRing.has(e.op)&&args.every(a=>a.type==="int"))return _scOp(e.op,...args);
    if(e.op==="if"&&args[0].type==="bool"){
      const [c,y,n]=args;
      if(y.kind==="vector"&&n.kind==="vector"&&y.items.length===n.items.length)
        return {kind:"vector",items:y.items.map((v,i)=>({op:"if",type:"int",args:[c,v,n.items[i]]}))};
      if(y.type===n.type&&["int","bool"].includes(y.type))return {op:"if",type:y.type,args};
    }
    if(["lt","lte","gt","gte","eq","ne"].includes(e.op)&&args.every(a=>a.type==="int"))
      return {op:e.op,type:"bool",args};
    if(["eq","ne","and","or","not"].includes(e.op)&&args.every(a=>a.type==="bool"))
      return {op:e.op,type:"bool",args};

    if(e.op==="ints"&&args.every(a=>a.type==="int")){
      tick(args.length);if(args.length>128)return;return {kind:"vector",items:args};
    }
    if(e.op==="ints_concat"&&args.every(a=>a.kind==="vector")){
      const size=args[0].items.length+args[1].items.length;tick(size);if(size>128)return;
      return {kind:"vector",items:args[0].items.concat(args[1].items)};
    }
    if(e.op==="ints_len"&&args[0].kind==="vector")return _scLit(args[0].items.length);
    if(e.op==="ints_get"&&args[0].kind==="vector"&&args[1].type==="int"&&args[2].type==="int"){
      const i=_scExact(args[1]);if(i===undefined)return;
      return i>=0n&&i<BigInt(args[0].items.length)?args[0].items[Number(i)]:args[2];
    }
  })[0];
  if(!normalized||vector&&normalized.kind!=="vector"||!vector&&normalized.type!=="int")return;
  const roots=shareNativeExpressionRoots(vector?normalized.items:[normalized]);
  if(vector&&roots.length!==width)return;
  return {roots,vector,width,captures:captures.length,names,basis,tick,terms,indexName};
}

// --- Merged from src/native-recurrence-state.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Sparse exact integer operators, shared by counted recurrences and
// ordered data-dependent transfers. Rows store only nonzero coefficients.
export function evaluateExactMatrixRows(rows,inputs){
  const monomials=new Map();
  function coefficient(terms){
    let total=0n;
    for(const [c,p] of terms){
      const key=p.join(",");let product=monomials.get(key);
      if(product===undefined){
        product=1n;
        for(let j=0;j<p.length;j+=2)product*=inputs[p[j]]**BigInt(p[j+1]);
        monomials.set(key,product);
      }
      total+=BigInt(c)*product;
    }
    return total;
  }
  return rows.map(row=>row.map(([j,t])=>[j,coefficient(t)]).filter(([,c])=>c!==0n));
}
export function applyExactMatrix(rows,values){
  return rows.map(row=>row.reduce((sum,[j,c])=>sum+(c===1n?values[j]:c===-1n?-values[j]:c*values[j]),0n));
}
export function multiplyExactMatrices(left,right){
  return left.map(row=>{
    const out=new Map();
    for(const [j,a] of row)for(const [k,b] of right[j]){
      const next=(out.get(k)??0n)+(a===1n?b:b===1n?a:a===-1n?-b:b===-1n?-a:a*b);
      if(next)out.set(k,next);else out.delete(k);
    }
    return [...out].sort((a,b)=>a[0]-b[0]);
  });
}
export function identityExactMatrix(width){
  return Array.from({length:width},(_,i)=>[[i,1n]]);
}
export function powerExactMatrix(matrix,count,metrics){
  let result=identityExactMatrix(matrix.length);
  while(count>0n){
    if(count&1n){result=multiplyExactMatrices(matrix,result);if(metrics)metrics.matrixProducts=(metrics.matrixProducts??0)+1;}
    count>>=1n;
    if(count){matrix=multiplyExactMatrices(matrix,matrix);if(metrics)metrics.matrixProducts=(metrics.matrixProducts??0)+1;}
  }
  return result;
}
// Canonical primitive integer rows spanning the same rational row
// space. Fraction-free Gauss-Jordan elimination, with exact reconstruction
// of every original row. The rational weights are evaluated only on the
// reduced scalar results; all data-row arithmetic remains integer.
export function exactIntegerRowBasis(source){
  const width=source[0]?.length??0;
  if(!width||width>64||source.length>64||source.some(r=>r.length!==width))return;
  const abs=a=>a<0n?-a:a;
  let work=0;
  const limit=1n<<4096n;
  const tick=(a=0n)=>{
    if(++work>200000||abs(a)>=limit)throw budget;
  },budget=Symbol("row basis work");
  function gcd(a,b){
    a=abs(a);b=abs(b);
    while(b){tick();[a,b]=[b,a%b];}
    return a;
  }
  function primitive(row){
    let g=0n;
    for(const c of row){tick(c);g=gcd(g,c);}
    if(!g)return row;
    if(row.find(c=>c!==0n)<0n)g=-g;
    return g===1n?row:row.map(c=>c/g);
  }
  try{
    const rows=source.map(r=>primitive(r.slice())),pivots=[];
    let rank=0;
    for(let column=0;column<width&&rank<rows.length;column++){
      const next=rows.findIndex((r,i)=>i>=rank&&r[column]!==0n);
      if(next<0)continue;
      [rows[rank],rows[next]]=[rows[next],rows[rank]];
      const pivot=rows[rank],a=pivot[column];
      for(let i=0;i<rows.length;i++){
        if(i===rank||!rows[i][column])continue;
        const row=rows[i],b=row[column],g=gcd(a,b);
        rows[i]=primitive(row.map((c,j)=>{
          const v=c*(a/g)-pivot[j]*(b/g);tick(v);return v;
        }));
      }
      pivots.push(column);rank++;
    }
    const basis=rows.slice(0,rank);
    const recipes=source.map(row=>{
      let denominator=1n;
      for(let i=0;i<rank;i++){
        const p=basis[i][pivots[i]],d=p/gcd(p,row[pivots[i]]);
        denominator=denominator/gcd(denominator,d)*d;tick(denominator);
      }
      const weights=basis.map((r,i)=>{
        const c=row[pivots[i]]*denominator/r[pivots[i]];tick(c);return c;
      });
      // Reconstruct the exact source, not a numerical sample or a
      // fingerprint. Also establish that each coefficient is integral
      // after multiplication by the common positive denominator.
      for(let j=0;j<width;j++){
        let total=0n;
        for(let i=0;i<rank;i++){total+=weights[i]*basis[i][j];tick(total);}
        if(total!==row[j]*denominator)throw new Error("Invalid exact row basis");
      }
      return {weights,denominator};
    });
    return {basis,pivots,recipes};
  }catch(error){if(error!==budget)throw error;}
}
export const exactMatrixRuntime=Object.freeze({evaluateExactMatrixRows,applyExactMatrix,multiplyExactMatrices,identityExactMatrix,powerExactMatrix});
