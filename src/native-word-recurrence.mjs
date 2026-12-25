// Finite-word recurrence certificates. Reuse the exact integer polynomial
// basis: the quotient map Z -> Z/(2^32) preserves +, -, and *. All other
// round-independent word expressions are opaque coefficients, never
// polynomialized across a comparison, high product, shift or bitwise law.
import {additivePolynomialRecurrence,recurrencePolynomialTerms} from "./native-recurrence.mjs";
import {multiplyExactMatrices,identityExactMatrix} from "./native-recurrence-state.mjs";
import {affineStateRecurrence} from "./native-recurrence-state.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {hashObject} from "./snapshot.mjs";
import {kernelHex as polynomialHex,initialWords as polynomialWorkspace,
  semanticHash as polynomialHash} from "../scripts/legacy-archive/generated/native-word-polynomial.mjs";
const word=n=>BigInt.asUintN(32,n),lit=n=>({op:"literal",type:"int",value:String(n)}),
  variable=name=>({op:"var",type:"int",name}),op=(name,...args)=>({op:name,type:"int",args});
const arithmetic=Object.freeze({u32_add:"add",u32_sub:"sub",u32_mul:"mul"});
const unavailable=Symbol("not a polynomial word recurrence");

// A single exact source projection feeds affine, lifted and finite
// polynomial-function reduction. Opaque atoms are shared by identity.
function wordPolynomialTransition(nodes,carriers,usesState,usesRound){
  const stateSlots=new Map(carriers.map((c,i)=>[c.id,i])),width=carriers.length,
    atoms=[],slots=new Map(),memo=new Map();
  const names=Array.from({length:width},(_,i)=>"state"+i),clock=width;
  names.push("clock");
  function expression(id){
    if(memo.has(id))return memo.get(id);
    const n=nodes[id];let result;
    if(stateSlots.has(id))result=variable(names[stateSlots.get(id)]);
    else if(n.op==="round")result=variable("clock");
    else if(n.op==="constant")result=lit(n.value);
    else if(!usesState(id)&&!usesRound(id)){
      if(!slots.has(id)){
        slots.set(id,names.length);names.push("coefficient"+atoms.length);atoms.push(id);
      }
      result=variable(names[slots.get(id)]);
    }else if(Object.hasOwn(arithmetic,n.op))result=op(arithmetic[n.op],...n.args.map(expression));
    else throw unavailable;
    memo.set(id,result);return result;
  }
  try{
    const roots=carriers.map(c=>expression(c.value)),parameters=names.map(name=>({name,type:"int"}));
    return {roots,parameters,atoms,width,clock};
  }catch(error){if(error===unavailable)return;throw error;}
}
export function wordAffineRecurrence(nodes,carriers,usesState,usesRound){
  const projection=wordPolynomialTransition(nodes,carriers,usesState,usesRound);
  if(!projection)return;
  const {roots,parameters,atoms,width,clock}=projection,laws=[];
    for(let row=0;row<width;row++){
      const terms=recurrencePolynomialTerms(roots[row],parameters);
      if(!terms)return;
      const byState=new Map(),bias=new Map();
      for(const t of terms){
        const coefficient=word(t.coefficient);if(!coefficient)continue;
        let state=-1,degree=0;const factors=[];
        for(let i=0;i<t.powers.length;i+=2){
          const slot=t.powers[i],power=t.powers[i+1];
          if(slot<width){
            if(state!==-1||power!==1)return;
            state=slot;
          }else if(slot===clock)degree=power;
          else factors.push([atoms[slot-width-1],power]);
        }
        const term={coefficient,factors};
        if(state>=0){
          if(degree)return;
          if(!byState.has(state))byState.set(state,[]);
          byState.get(state).push(term);
        }
        else{
          if(degree>32)return;
          if(!bias.has(degree))bias.set(degree,[]);
          bias.get(degree).push(term);
        }
      }
      const linear=byState.get(row)??[],coupled=[...byState.keys()].some(i=>i!==row),
        unit=!coupled&&linear.length===1&&linear[0].coefficient===1n&&!linear[0].factors.length;
      if(!unit&&[...bias.keys()].some(d=>d!==0))return;
      laws.push({carrier:carriers[row],linear,byState:[...byState].sort((a,b)=>a[0]-b[0]),
        coupled,bias:[...bias].sort((a,b)=>a[0]-b[0]),unit});
    }
    return laws;
}

// Division in the word ring is valid only after keeping enough
// numerator bits for its even denominator factor.
function rationalWordMoment(degree,coefficients,denominator,certificate,kind){
  let odd=denominator,shift=0;
  while((odd&1n)===0n){odd>>=1n;shift++;}
  if(shift>32)return;
  let inverse=1n;
  for(let k=0;k<5;k++)inverse=word(inverse*(2n-odd*inverse));
  if(word(odd*inverse)!==1n)throw Error("Invalid word moment denominator");
  return Object.freeze({degree,coefficients:Object.freeze(coefficients.map(c=>String(BigInt.asUintN(64,c)))),
    shift,inverse:Number(inverse),certificate,kind});
}
const moments=new Map();
// S_k(n)=sum_{i=0}^{n-1} i^k. The existing exact antiderivative
// certifies its rational polynomial. To evaluate in a word ring, retain
// the low 32+v2(D) numerator bits, divide by that power of two, and
// invert the odd denominator. A 64-bit Horner evaluation suffices for
// all admitted moments (degree <=32).
export function wordClockMoment(degree){
  if(!Number.isInteger(degree)||degree<0||degree>32)return;
  if(moments.has(degree))return moments.get(degree);
  const a=variable("acc"),i=variable("clock"),
    parameters=[{name:"acc",type:"int"},{name:"clock",type:"int"}];
  let power=lit(1);
  for(let k=0;k<degree;k++)power=op("mul",power,i);
  const plan=additivePolynomialRecurrence({parameters,resultType:"int",requires:[],body:op("add",a,power)});
  if(!plan)return;
  const terms=recurrencePolynomialTerms(plan.numerator,parameters);
  if(!terms)return;
  const coefficients=Array(degree+2).fill(0n);
  for(const t of terms){
    if(t.powers.length&&!(t.powers.length===2&&t.powers[0]===1))throw Error("Non-clock moment term");
    coefficients[t.powers[1]??0]=t.coefficient;
  }
  const result=rationalWordMoment(degree,coefficients,plan.denominator,plan.key,"sum-powers");
  moments.set(degree,result);return result;
}

// A constant operator may be powered at compile time, without expanding
// the round count or computing any unbounded intermediate integer.
export function wordAffinePowerConstants(a,n){
  const [[scale,shift]]=wordAffineMatrixPower({width:1,rows:[[Number(word(a))]]},n);
  return {scale:BigInt(scale),shift:BigInt(shift)};
}

// Constant coupled operators act on [state,bias]. Bias expressions
// are arbitrary immutable lane values; the lower half is an identity.
// This representation works in any residue ring, including singular
// matrices and even coefficients. No inverse or field assumption.
export function wordConstantAffineMatrix(laws){
  if(!laws.length||laws.some(l=>l.bias.some(([degree])=>degree!==0)))return;
  const width=laws.length,rows=[];
  for(const law of laws){
    const row=Array(width).fill(0n);
    for(const [slot,terms] of law.byState){
      if(terms.some(t=>t.factors.length))return;
      row[slot]=word(terms.reduce((n,t)=>n+t.coefficient,0n));
    }
    rows.push(row.map(Number));
  }
  return {width,rows};
}
export function wordAffineMatrixPower(matrix,count){
  const {width,rows}=matrix,d=2*width,
    reduced=m=>m.map(row=>row.map(([j,c])=>[j,word(c)]).filter(([,c])=>c)),
    multiply=(a,b)=>reduced(multiplyExactMatrices(a,b));
  let power=rows.map((row,i)=>[...row.map((c,j)=>[j,BigInt(c)]).filter(([,c])=>c),[width+i,1n]]);
  power.push(...Array.from({length:width},(_,i)=>[[width+i,1n]]));
  let result=identityExactMatrix(d);
  while(count>0n){
    if(count&1n)result=multiply(power,result);
    count>>=1n;
    if(count)power=multiply(power,power);
  }
  return result.slice(0,width).map(row=>{
    const out=Array(d).fill(0);for(const [j,c] of row)out[j]=Number(c);return out;
  });
}

// Reuse the exact state's polynomial pullback closure. A nilpotent
// difference M-I proves that finitely many binomial terms suffice even
// if the original state transition is nonlinear in other coordinates.
export function wordLiftedRecurrence(nodes,carriers,usesState,usesRound){
  const p=wordPolynomialTransition(nodes,carriers,usesState,usesRound);
  if(!p)return;
  const {roots,parameters,atoms,width}=p,state={op:"var",type:"ints",name:"state"},
    slots=new Map(parameters.slice(0,width).map((v,i)=>[v.name,i])),
    values=mapNativeExpressionGraph(roots,(e,args)=>e.op==="var"&&slots.has(e.name)?
      {op:"ints_get",type:"int",args:[state,lit(slots.get(e.name)),lit(0)]}:args===undefined?e:{...e,args});
  const plan=affineStateRecurrence({parameters:[{name:"state",type:"ints"},...parameters.slice(width)],
    requires:[],resultType:"ints",body:{op:"ints",type:"ints",args:values}});
  if(!plan||plan.nilpotentDepth===undefined||plan.nilpotentDepth>32)return;
  return {plan,atoms};
}

const binomials=new Map();
// Falling factorial (n)_k / k!. Pascal's identity follows from
// (n+1)_k-(n)_k=k*(n)_(k-1), which is checked in the common exact
// polynomial basis, including the zero base.
export function wordBinomialMoment(k){
  if(!Number.isInteger(k)||k<0||k>32)return;
  if(binomials.has(k))return binomials.get(k);
  const n=variable("n"),parameters=[{name:"n",type:"int"}];
  let numerator=lit(1),previous=lit(1),next=lit(1),denominator=1n;
  for(let j=0;j<k;j++){
    previous=numerator;
    numerator=op("mul",numerator,op("sub",n,lit(j)));
    next=op("mul",next,op("sub",op("add",n,lit(1)),lit(j)));
    denominator*=BigInt(j+1);
  }
  const terms=recurrencePolynomialTerms(numerator,parameters);
  if(!terms)return;
  if(k){
    const difference=recurrencePolynomialTerms(op("sub",op("sub",next,numerator),op("mul",lit(k),previous)),parameters);
    if(!difference||difference.length||terms.some(t=>!t.powers.length))throw Error("Invalid binomial identity");
  }
  const coefficients=Array(k+1).fill(0n);
  for(const t of terms)coefficients[t.powers[1]??0]=t.coefficient;
  const result=rationalWordMoment(k,coefficients,denominator,
    hashObject(["gs-code/word-binomial-v1",k,coefficients.map(String),String(denominator)]),"binomial");
  binomials.set(k,result);return result;
}

// Integer polynomial FUNCTIONS over Z/(2^32), not formal polynomial
// expressions. Every integer polynomial has integral coefficients in
// the falling factorial basis. The k-th basis polynomial is divisible
// by k! at every word input. Once v2(k!)>=32 it is the zero function.
// This finite quotient admits exact composition of even nonlinear maps.
export const wordPolynomialDimension=34;
export const wordPolynomialSemanticHash=polynomialHash;
const trim=a=>{while(a.length>1&&a.at(-1)===0)a.pop();return a;};
let polynomialKernel;
function getPolynomialKernel(){
  if(polynomialKernel)return polynomialKernel;
  const memory=new WebAssembly.Memory({initial:1,maximum:1}),
    run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(polynomialHex,"hex")),{env:{memory}}).exports,
    words=new DataView(memory.buffer),raw=new Uint8Array(memory.buffer),
    dimension=Number(run.wp_dimension()),workspace=Number(run.wp_workspace_words()),status=Number(run.wp_status_word());
  if(dimension!==wordPolynomialDimension||workspace!==polynomialWorkspace.length||status<0||status>=workspace)
    throw Error("Invalid GS word polynomial workspace");
  return polynomialKernel={run,words,raw,dimension,workspace,status};
}
// Stage mathematical words before borrowing the reusable physical arena.
// In particular, an input iterator or proxy cannot reenter its owner
// while a computation is in progress. All arithmetic belongs to GS.
function polynomialInput(values,limit=wordPolynomialDimension){
  const a=Array.from(values,v=>Number(word(BigInt(v))));
  return a.length>limit?a.slice(0,limit):a;
}
function polynomialScope(run,dataWords=0){
  const k=getPolynomialKernel(),end=4*(k.workspace+dataWords);
  if(end>k.raw.length)throw Error("GS word polynomial arena extent");
  const put=(offset,values)=>{for(let i=0;i<values.length;i++)k.words.setUint32(4*(offset+i),values[i],true);},
    get=(offset,count)=>Array.from({length:count},(_,i)=>k.words.getUint32(4*(offset+i),true));
  k.raw.fill(0,0,end);put(0,polynomialWorkspace);
  try{return run(k,put,get);}
  finally{k.raw.fill(0,0,end);}
}
function polynomialResult(k,get,entry,...args){
  if(k.run[entry](k.workspace,0,...args)!==1||get(k.status,1)[0]!==1)
    throw Error("Invalid GS word polynomial function");
  return trim(get(0,k.dimension));
}
export function evaluateWordPolynomialFunction(coefficients,x){
  const a=polynomialInput(coefficients),v=word(BigInt(x));
  return polynomialScope((k,put)=>{
    put(0,a);return k.run.wp_value(k.workspace,0,v);
  });
}
function canonicalFunction(values){
  const a=polynomialInput(values);
  if(a.length!==wordPolynomialDimension)throw Error("Invalid polynomial determining grid");
  return polynomialScope((k,put,get)=>{
    put(0,a);return polynomialResult(k,get,"wp_canonical");
  });
}
const sampleFunction=f=>canonicalFunction(Array.from({length:wordPolynomialDimension},(_,i)=>f(BigInt(i))));
export function composeWordPolynomialFunctions(outer,inner){
  const a=polynomialInput(outer),b=polynomialInput(inner);
  return polynomialScope((k,put,get)=>{
    put(0,a);put(k.dimension,b);return polynomialResult(k,get,"wp_compose");
  });
}
export function powerWordPolynomialFunction(f,n){
  n=BigInt(n);if(n<=0n)return [0,1];
  if(n<=4294967295n){
    const a=polynomialInput(f);
    return polynomialScope((k,put,get)=>{
      put(0,a);return polynomialResult(k,get,"wp_power",n);
    });
  }
  // The native record clock is a word. Preserve the unbounded host
  // API by composing the very same GS functions for wider counts.
  let result=[0,1],power=polynomialInput(f);
  while(n>0n){
    if(n&1n)result=composeWordPolynomialFunctions(power,result);
    n>>=1n;
    if(n)power=composeWordPolynomialFunctions(power,power);
  }
  return result;
}
// Portable bulk execution prepares a single powered function for the
// whole collection. Only fixed-size physical staging is host-owned;
// lane evaluation, composition, normalization and power are GS code.
export function applyWordPolynomialFunction(coefficients,values,rounds=1n){
  const a=polynomialInput(coefficients),data=Uint32Array.from(values,v=>Number(word(BigInt(v)))),n=BigInt(rounds);
  if(!data.length||n<=0n)return data;
  const k=getPolynomialKernel(),capacity=k.raw.length/4-k.workspace;
  if(n!==1n&&n<=4294967295n&&data.length<=capacity){
    return polynomialScope((kernel,put,get)=>{
      put(0,a);put(kernel.workspace,data);
      if(kernel.run.wp_transform(kernel.workspace+data.length,0,n)!==1||get(kernel.status,1)[0]!==1)
        throw Error("GS word polynomial transformation failed");
      data.set(get(kernel.workspace,data.length));
      return data;
    },data.length);
  }
  const power=n===1n?a:powerWordPolynomialFunction(a,n);
  for(let at=0;at<data.length;at+=capacity){
    const count=Math.min(capacity,data.length-at);
    polynomialScope((kernel,put,get)=>{
      put(0,power);put(kernel.workspace,data.subarray(at,at+count));
      if(kernel.run.wp_apply(kernel.workspace+count,0)!==1)
        throw Error("GS word polynomial application failed");
      data.set(get(kernel.workspace,count),at);
    },count);
  }
  return data;
}
function constantPolynomialFunction(nodes,carrier,usesState,usesRound){
  const p=wordPolynomialTransition(nodes,[carrier],usesState,usesRound);
  if(!p||p.atoms.length)return;
  const terms=recurrencePolynomialTerms(p.roots[0],p.parameters);
  if(!terms||terms.some(t=>t.powers.length&&(t.powers.length!==2||t.powers[0]!==0)))return;
  function power(x,n){
    let r=1n;while(n>0n){if(n&1n)r=word(r*x);n>>=1n;if(n)x=word(x*x);}return r;
  }
  const f=sampleFunction(x=>terms.reduce((v,t)=>word(v+word(t.coefficient)*
    power(x,BigInt(t.powers[1]??0))),0n));
  if(f.length<3)return; // the ordinary affine reduction is cheaper
  return f;
}
export function wordPolynomialPowerPlan(nodes,carrier,usesState,usesRound,rounds){
  const f=constantPolynomialFunction(nodes,carrier,usesState,usesRound);
  if(!f)return;
  const certificate=hashObject(["gs-code/word-polynomial-function-v1",32,wordPolynomialDimension,f]);
  if(rounds.kind==="constant")return {kind:"static",coefficients:powerWordPolynomialFunction(f,rounds.value),certificate};
  // Exact equality in the finite function quotient proves eventual
  // periodicity for EVERY initial word, not just a sampled trajectory.
  const seen=new Map(),table=[];let p=[0,1];
  for(let i=0;i<=64;i++){
    const key=p.join(",");
    if(seen.has(key))return {kind:"period",transient:seen.get(key),period:i-seen.get(key),table,certificate};
    seen.set(key,i);table.push(p);p=composeWordPolynomialFunctions(f,p);
  }
  const powers=[f];
  for(let k=1;k<32;k++)powers.push(composeWordPolynomialFunctions(powers.at(-1),powers.at(-1)));
  return {kind:"binary",table:powers,certificate};
}

