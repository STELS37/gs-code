// One exact additive recurrence kernel for counted iterations and folds.
// F(a,i,c)=a+P(i,c). Construct a rational polynomial S with S(0)=0
// and S(n+1)-S(n)=P(n); verify the identity with the common integer basis.
// Falling factorials give the discrete antiderivative without interpolation
// at arbitrary sample points. The denominator is always a positive integer.
import {createNativeIntegerBasis,isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {mapNativeExpressionGraph,nativeExpressionObjectHash,shareNativeExpressionRoots} from "./native-expression-graph.mjs";
import {hashObject} from "./snapshot.mjs";
const cache=new WeakMap();
class RecurrenceBudget extends Error {}
const lit=n=>({op:"literal",type:"int",value:String(n)}),variable=name=>({op:"var",type:"int",name});
const op=(name,...args)=>({op:name,type:"int",args});
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;};
const lcm=(a,b)=>a/gcd(a,b)*b;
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
  if(!xs.length)return lit(0);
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
    if(!xs.length)return lit(coefficient);
    let root=xs.reduce((a,b)=>op("mul",a,b));
    if(coefficient===-1n)return op("neg",root);
    if(coefficient!==1n)root=op("mul",lit(coefficient),root);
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
    const divisor=[...out.values()].reduce((d,t)=>gcd(d,t.coefficient),D),denominator=D/divisor,
      numeratorTerms=[...out.values()].map(t=>({...t,coefficient:t.coefficient/divisor})),
      numerator=shareNativeExpressionRoots([termExpression(numeratorTerms,names)])[0],i=variable(names[index]);
    const next=substitute(numerator,new Map([[names[index],op("add",i,lit(1))]]));
    const zero=substitute(numerator,new Map([[names[index],lit(0)]]));
    const delta=op("sub",next,numerator),expected=op("mul",lit(denominator),op("sub",fn.body,variable(names[0])));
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
      d=terms.reduce((v,t)=>gcd(v,t.coefficient),scale);
    if(d===1n)return {root,scale};
    return {root:termExpression(terms.map(t=>({...t,coefficient:t.coefficient/d})),names),scale:scale/d};
  }catch(e){if(e instanceof RecurrenceBudget)return {root,scale};throw e;}
}
