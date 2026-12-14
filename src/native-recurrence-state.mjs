// Canonical affine state transitions for scalar and fixed-shape vector
// iterations. The polynomial kernel proves the transition on independent
// state coordinates, the exact index and captured integer inputs.
import {createNativeIntegerBasis} from "./native-polynomial.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots} from "./native-expression-graph.mjs";
import {sameTerms,termExpression,reduceRecurrenceScale,additivePolynomialRecurrence} from "./native-recurrence.mjs";
import {hashObject} from "./snapshot.mjs";
const cache=new WeakMap();
class StateBudget extends Error {}
const literal=n=>({op:"literal",type:"int",value:String(n)});
const variable=name=>({op:"var",type:"int",name});
const operation=(op,...args)=>({op,type:"int",args});
const exact=e=>e?.op==="literal"&&e.type==="int"?BigInt(e.value):
  e?.op==="neg"&&e.args[0].op==="literal"?-BigInt(e.args[0].value):undefined;
const ring=new Set(["add","sub","mul","neg"]);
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
function extract(fn){
  const [state,index,...captures]=fn.parameters,vector=fn.resultType==="ints";
  if(fn.requires.length||!state||index?.type!=="int"||
    state.type!==(vector?"ints":"int")||(!vector&&fn.resultType!=="int")||captures.some(p=>p.type!=="int"))return;
  // The result must establish the same number of coordinates on every
  // positive step. A different-length seed is handled by one exact step.
  const shapes=new WeakMap();
  function shape(e){
    if(shapes.has(e))return shapes.get(e);
    let result;
    if(e.op==="ints")result=e.args.length;
    else if(e.op==="ints_concat"){
      const a=shape(e.args[0]),b=shape(e.args[1]);
      if(a!==undefined&&b!==undefined)result=Math.min(129,a+b);
    }
    shapes.set(e,result);return result;
  }
  const width=vector?shape(fn.body):1;
  if(width===undefined||width>128)return;
  let work=0;
  const tick=(n=1)=>{if((work+=n)>100000)throw new StateBudget();};
  const stateNames=Array.from({length:width},(_,i)=>"$state"+i),indexName="$index",
    captureNames=captures.map((_,i)=>"$capture"+i),names=[...stateNames,indexName,...captureNames],
    stateVars=stateNames.map(variable),stateRef={kind:"vector",items:stateVars},bindings=new Map([
      [state.name,vector?stateRef:stateVars[0]],[index.name,variable(indexName)],
      ...captures.map((p,i)=>[p.name,variable(captureNames[i])])]);
  const basis=createNativeIntegerBasis(names,tick),terms=e=>basis.terms(basis.normalForm(e));
  const normalized=mapNativeExpressionGraph([fn.body],(e,args)=>{
    tick();
    if(e.op==="var")return bindings.get(e.name);
    if(e.op==="literal")return e.type==="int"?e:undefined;
    if(!args||args.some(a=>!a))return;
    if(ring.has(e.op)&&args.every(a=>a.type==="int"))return operation(e.op,...args);
    if(e.op==="ints"&&args.every(a=>a.type==="int")){
      tick(args.length);if(args.length>128)return;return {kind:"vector",items:args};
    }
    if(e.op==="ints_concat"&&args.every(a=>a.kind==="vector")){
      const size=args[0].items.length+args[1].items.length;tick(size);if(size>128)return;
      return {kind:"vector",items:args[0].items.concat(args[1].items)};
    }
    if(e.op==="ints_len"&&args[0].kind==="vector")return literal(args[0].items.length);
    if(e.op==="ints_get"&&args[0].kind==="vector"&&args[1].type==="int"&&args[2].type==="int"){
      const i=exact(args[1]);if(i===undefined)return;
      return i>=0n&&i<BigInt(args[0].items.length)?args[0].items[Number(i)]:args[2];
    }
  })[0];
  if(!normalized||vector&&normalized.kind!=="vector"||!vector&&normalized.type!=="int")return;
  const roots=vector?normalized.items:[normalized],rows=[];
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
  // expansion advances all of them simultaneously from i to i+1.
  const i=variable(indexName);
  let next=literal(1);
  for(let k=0;k<=degree;k++){
    const expected=terms(next),row=[];let coefficient=1n;
    for(let j=0;j<=k;j++){
      row.push([width+j,[[String(coefficient),[]]]]);coefficient=coefficient*BigInt(k-j)/BigInt(j+1);tick();
    }
    const recovered=row.map(([col,ts])=>({coefficient:BigInt(ts[0][0]),powers:col===width?[]:[width,col-width]}));
    if(!sameTerms(expected,recovered))throw new Error("Invalid affine clock certificate");
    rows.push(row);next=operation("mul",next,operation("add",i,literal(1)));
  }
  const depth=nilpotentDepth(rows);
  for(const row of rows){for(const entry of row){
    for(const t of entry[1]){Object.freeze(t[1]);Object.freeze(t);}Object.freeze(entry[1]);Object.freeze(entry);
  }Object.freeze(row);}Object.freeze(rows);
  const body={schema:"gs-code/affine-state-recurrence-v1",vector,width,degree,captures:captures.length,rows,
    ...(depth!==undefined?{nilpotentDepth:depth}:{})};
  return Object.freeze({...body,key:hashObject(body)});
}

// Self-contained runtime shared by the interpreter and generated modules.
// Rows are sparse. Coefficients are evaluated once per invocation, then
// the exact integer operator is applied by binary powering or by a finite
// binomial sum when its nilpotence certificate is available.
export function executeStateRecurrence(count,seed,captures,plan,step,metrics){
  if(count<=0n)return seed;
  let start=0n;
  if(plan.vector&&seed.length!==plan.width){
    seed=step(seed,0n,...captures);count--;start=1n;
    if(metrics)metrics.initialSteps=(metrics.initialSteps??0)+1;
    if(count===0n)return seed;
  }
  const monomials=new Map();
  function coefficient(terms){
    let total=0n;
    for(const [c,p] of terms){
      const key=p.join(",");let product=monomials.get(key);
      if(product===undefined){
        product=1n;for(let j=0;j<p.length;j+=2)product*=captures[p[j]]**BigInt(p[j+1]);
        monomials.set(key,product);
      }
      total+=BigInt(c)*product;
    }
    return total;
  }
  let rows=plan.rows.map(row=>row.map(([j,t])=>[j,coefficient(t)]).filter(([,c])=>c!==0n)),
    state=[...(plan.vector?seed:[seed]),1n,...Array(plan.degree).fill(start)];
  function apply(matrix,values){
    if(metrics)metrics.matrixVectorProducts=(metrics.matrixVectorProducts??0)+1;
    return matrix.map(row=>row.reduce((sum,[j,c])=>sum+(c===1n?values[j]:c===-1n?-values[j]:c*values[j]),0n));
  }
  function square(matrix){
    if(metrics)metrics.matrixSquares=(metrics.matrixSquares??0)+1;
    return matrix.map(row=>{
      const out=new Map();
      for(const [j,a] of row)for(const [k,b] of matrix[j]){
        const next=(out.get(k)??0n)+a*b;
        if(next)out.set(k,next);else out.delete(k);
      }
      return [...out];
    });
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
    if(metrics)metrics.method="binary-power";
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
export function polynomialStateRecurrence(plan){
  if(!plan||plan.nilpotentDepth===undefined)return;
  if(closedForms.has(plan))return closedForms.get(plan);
  let result;
  try{
    let work=0;
    const tick=(n=1)=>{if((work+=n)>200000)throw new StateBudget();};
    const countName="$count",seedNames=Array.from({length:plan.width},(_,i)=>"$seed"+i),
      captureNames=Array.from({length:plan.captures},(_,i)=>"$capture"+i),
      names=[countName,...seedNames,...captureNames],count=variable(countName);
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
    const initial=[...seedNames.map(variable),one,...Array(plan.degree).fill(zero)];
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
      components:Object.freeze(components)});
  }catch(error){if(!(error instanceof StateBudget))throw error;}
  if(Object.isFrozen(plan))closedForms.set(plan,result);
  return result;
}
