// A fold step a -> A(v,i,c)*a+B(v,i,c) is an ordered affine transfer.
// Derive its two coefficients from the shared exact polynomial basis.
// The composition is associative, but in general NOT commutative.
import {createNativeIntegerBasis,isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {sameTerms,termExpression,additivePolynomialRecurrence} from "./native-recurrence.mjs";
import {shareNativeExpressionRoots,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
import {hashObject} from "./snapshot.mjs";
import {synthesizeVectorFold} from "./native-vector-fold.mjs";

const cache=new WeakMap();
class FoldBudget extends Error {}
const variable=name=>({op:"var",type:"int",name}),literal=n=>({op:"literal",type:"int",value:String(n)});
const op=(name,...args)=>({op:name,type:"int",args});
function basisFor(names){
  let work=0;
  const basis=createNativeIntegerBasis(names,(n=1)=>{if((work+=n)>100000)throw new FoldBudget();});
  return root=>basis.terms(basis.normalForm(root));
}
function eligible(fn){
  return fn&&fn.requires.length===0&&fn.resultType==="int"&&fn.parameters.length>=3&&
    fn.parameters.every(p=>p.type==="int")&&isNativeArithmeticRegion(fn.body);
}
function classify(A,B){
  const fixedMultiplier=A.every(t=>!t.powers.some((v,i)=>i%2===0&&(v===1||v===2)));
  const unitMultiplier=A.length===1&&A[0].powers.length===0&&A[0].coefficient===1n;
  return {fixedMultiplier,unitMultiplier,zeroOffset:B.length===0};
}
let compositionProof;
function proveComposition(){
  if(compositionProof)return compositionProof;
  const names=["p","q","r","s","t","u","a"],terms=basisFor(names),[p,q,r,s,t,u,a]=names.map(variable);
  const compose=([x,y],[z,w])=>[op("mul",z,x),op("add",op("mul",z,y),w)];
  const apply=([x,y],v)=>op("add",op("mul",x,v),y),x=[p,q],y=[r,s],z=[t,u],identity=[literal(1),literal(0)];
  const equal=(x,y)=>x.every((v,i)=>sameTerms(terms(v),terms(y[i])));
  if(!equal(compose(compose(x,y),z),compose(x,compose(y,z)))||
     !equal(compose(x,identity),x)||!equal(compose(identity,x),x)||
     !sameTerms(terms(apply(compose(x,y),a)),terms(apply(y,apply(x,a)))))
    throw new Error("Invalid affine composition algebra");
  return compositionProof="exact-polynomial-ordered-affine-monoid-v1";
}
export function verifyAffineFoldPlan(fn,plan){
  if(!eligible(fn)||!plan||plan.schema!=="gs-code/affine-fold-v1")throw new Error("Invalid affine fold plan");
  const names=fn.parameters.map(p=>p.name),terms=basisFor(names);
  if(!isNativeArithmeticRegion(plan.multiplier)||!isNativeArithmeticRegion(plan.offset))throw new Error("Invalid affine coefficients");
  const A=terms(plan.multiplier),B=terms(plan.offset);
  if([...A,...B].some(t=>t.powers.some((v,i)=>i%2===0&&v===0)))throw new Error("Affine coefficient depends on accumulator");
  if(!sameTerms(terms(fn.body),terms(op("add",op("mul",variable(names[0]),plan.multiplier),plan.offset))))throw new Error("Affine fold refinement differs from source");
  const flags=classify(A,B);
  for(const [key,value] of Object.entries(flags))if(plan[key]!==value)throw new Error("Invalid affine fold classification");
  const key=hashObject([plan.schema,fn.semanticHash??nativeExpressionObjectHash(fn.body),nativeExpressionObjectHash(plan.multiplier),nativeExpressionObjectHash(plan.offset),flags]);
  if(plan.key!==key)throw new Error("Invalid affine fold identity");
  return {status:"verified",proof:proveComposition(),stepHash:fn.semanticHash,planHash:key,...flags,coefficientTerms:A.length+B.length};
}
export function synthesizeAffineFold(fn){
  if(!eligible(fn))return;
  if(cache.has(fn))return cache.get(fn);
  let result;
  try{
    const names=fn.parameters.map(p=>p.name),terms=basisFor(names)(fn.body),A=[],B=[];
    for(const t of terms){
      const at=t.powers[0]===0?t.powers[1]:0;
      if(at>1){if(Object.isFrozen(fn))cache.set(fn,undefined);return;}
      (at===1?A:B).push({coefficient:t.coefficient,powers:at===1?t.powers.slice(2):t.powers});
    }
    const [multiplier,offset]=shareNativeExpressionRoots([termExpression(A,names),termExpression(B,names)]),flags=classify(A,B),schema="gs-code/affine-fold-v1";
    const key=hashObject([schema,fn.semanticHash??nativeExpressionObjectHash(fn.body),nativeExpressionObjectHash(multiplier),nativeExpressionObjectHash(offset),flags]);
    const plan={schema,multiplier,offset,...flags,key};
    result=Object.freeze({...plan,evidence:Object.freeze(verifyAffineFoldPlan(fn,plan))});
  }catch(error){if(!(error instanceof FoldBudget))throw error;}
  if(Object.isFrozen(fn))cache.set(fn,result);
  return result;
}

// Refine the same verified affine coefficients into index-independent
// and index-dependent pieces. The existing discrete-antiderivative
// checker proves the prefix of the latter; no sampled identities.
const indexPlans=new WeakMap();
export function synthesizeAffineIndexPlan(fn){
  if(!fn)return;
  if(indexPlans.has(fn))return indexPlans.get(fn);
  const scalar=synthesizeAffineFold(fn);
  let result;
  if(scalar)try{
    const names=fn.parameters.map(p=>p.name),terms=basisFor(names),A=terms(scalar.multiplier),B=terms(scalar.offset),
      power=(term,slot)=>{
        const at=term.powers.findIndex((v,i)=>i%2===0&&v===slot);
        return at<0?0:term.powers[at+1];
      };
    if(!A.some(t=>power(t,2))){
      const degree=B.reduce((d,t)=>Math.max(d,power(t,2)),0);
      // All terms independent of the element, including constants and
      // captures, belong to the exact length-dependent prefix.
      const local=B.filter(t=>power(t,1)),indexed=B.filter(t=>!power(t,1));
      let separable;
      if(scalar.fixedMultiplier&&indexed.length&&local.every(t=>!power(t,2))){
        const offset=termExpression(local,names),indexOffset=termExpression(indexed,names);
        if(!sameTerms(terms(op("add",offset,indexOffset)),B))throw new Error("Invalid separable affine offset");
        const prefix=additivePolynomialRecurrence({parameters:fn.parameters,requires:[],resultType:"int",
          body:op("add",variable(names[0]),indexOffset)},{index:2,ignored:[1]});
        if(prefix)separable=Object.freeze({offset,zeroOffset:local.length===0,prefix});
      }
      // Small bounded degree permits a compact closed polynomial
      // transfer. Higher degree keeps the existing exact evaluator.
      let relative;
      if(degree>0&&degree<=8){
        const groups=Array.from({length:degree+1},()=>[]);
        for(const t of B){
          const powers=[];
          for(let i=0;i<t.powers.length;i+=2)if(t.powers[i]!==2)powers.push(t.powers[i],t.powers[i+1]);
          groups[power(t,2)].push({coefficient:t.coefficient,powers});
        }
        const coefficients=shareNativeExpressionRoots(groups.map(group=>termExpression(group,names)));
        let reconstructed=coefficients.at(-1);
        for(let i=degree-1;i>=0;i--)reconstructed=op("add",op("mul",reconstructed,variable(names[2])),coefficients[i]);
        if(!sameTerms(terms(reconstructed),B))throw new Error("Invalid relative affine coefficients");
        relative=Object.freeze({degree,coefficients:Object.freeze(coefficients),multiplier:scalar.multiplier,
          fixedMultiplier:scalar.fixedMultiplier,unitMultiplier:scalar.unitMultiplier,evidence:scalar.evidence});
      }
      if(separable||relative)result=Object.freeze({separable,relative});
    }
  }catch(error){if(!(error instanceof FoldBudget))throw error;}
  if(Object.isFrozen(fn))indexPlans.set(fn,result);
  return result;
}

// A unit accumulator admits a common basis independent of function names,
// capture values and even the polynomial used by a particular consumer:
//   sum B(v,i,c) = sum_(p,q) C[p,q](c) * sum_i v[i]^p * i^q.
// Derive the basis from the independently checked affine coefficients.
// Reconstruct the coefficient partition using the same exact ring.
const momentPlans=new WeakMap(),vectorMomentPlans=new WeakMap();
function partitionMomentTerms(parameters,source){
  const names=parameters.map(p=>p.name),groups=new Map(),independent=[],reconstructed=[];
  for(const term of source){
    let valuePower=0,indexPower=0;
    const powers=[];
    for(let i=0;i<term.powers.length;i+=2){
      const slot=term.powers[i],exponent=term.powers[i+1];
      if(slot===1)valuePower=exponent;
      else if(slot===2)indexPower=exponent;
      else powers.push(slot,exponent);
    }
    if(!valuePower){independent.push(term);continue;}
    if(valuePower>16||indexPower>8)return;
    const key=valuePower+":"+indexPower;
    if(!groups.has(key))groups.set(key,{valuePower,indexPower,terms:[]});
    groups.get(key).terms.push({coefficient:term.coefficient,powers});
  }
  if(groups.size>32)return;
  const components=[...groups.values()].sort((a,b)=>a.valuePower-b.valuePower||a.indexPower-b.indexPower)
    .map(({valuePower,indexPower,terms:coefficients})=>{
      for(const t of coefficients)reconstructed.push({coefficient:t.coefficient,
        powers:[1,valuePower,...(indexPower?[2,indexPower]:[]),...t.powers]});
      return Object.freeze({valuePower,indexPower,coefficient:termExpression(coefficients,names)});
    });
  if(!sameTerms(source,[...reconstructed,...independent]))
    throw new Error("Invalid additive moment partition");
  const prefix=independent.length?additivePolynomialRecurrence({parameters,requires:[],resultType:"int",
    body:op("add",variable(names[0]),termExpression(independent,names))},{index:2,ignored:[1]}):undefined;
  if(independent.length&&!prefix)return;
  return Object.freeze({components:Object.freeze(components),prefix});
}
export function synthesizeAdditiveMomentPlan(fn){
  if(!fn)return;
  if(momentPlans.has(fn))return momentPlans.get(fn);
  const scalar=synthesizeAffineFold(fn);
  let result;
  if(scalar?.fixedMultiplier)try{
    const source=basisFor(fn.parameters.map(p=>p.name))(scalar.offset),
      partition=partitionMomentTerms(fn.parameters,source);
    if(partition?.components.length)result=Object.freeze({...partition,
      multiplier:scalar.multiplier,unitMultiplier:scalar.unitMultiplier,evidence:scalar.evidence});
  }catch(error){if(!(error instanceof FoldBudget))throw error;}
  if(Object.isFrozen(fn))momentPlans.set(fn,result);
  return result;
}
// The verified vector certificate already expresses each coordinate as
// an affine row over (value,index,captures). The offset column uses the
// same partition as a scalar fold. No coordinate-specific data cache.
export function synthesizeVectorAdditiveMomentPlan(fn){
  if(!fn)return;
  if(vectorMomentPlans.has(fn))return vectorMomentPlans.get(fn);
  const vector=synthesizeVectorFold(fn);
  if(!vector?.fixedMultiplier)return;
  const parameters=fn.parameters.map(p=>({name:p.name,type:"int"})),
    rows=vector.rows.slice(0,vector.width).map(row=>{
      const terms=row.find(([column])=>column===vector.width)?.[1]??[];
      return partitionMomentTerms(parameters,terms.map(([c,powers])=>({coefficient:BigInt(c),
        powers:powers.map((v,i)=>i%2?v:v+1)})));
    });
  const result=rows.every(Boolean)?Object.freeze({rows:Object.freeze(rows),width:vector.width,
    matrix:vector.rows,unitMultiplier:vector.unitMultiplier,evidence:vector.evidence}):undefined;
  if(Object.isFrozen(fn))vectorMomentPlans.set(fn,result);
  return result;
}

// Translate ordinary moments by an exact binomial change of origin.
// This is the transpose of translating a polynomial's coefficients.
// M[k] represents sum(v^p * localIndex^k); the first k+1 values
// suffice for every requested degree <= k.
export function translateNativeMoments(moments,delta){
  if(delta===0n)return moments.slice();
  const powers=[1n];
  for(let i=1;i<moments.length;i++)powers.push(powers[i-1]*delta);
  return moments.map((_,k)=>{
    let coefficient=1n,total=0n;
    for(let j=0;j<=k;j++){
      total+=coefficient*powers[k-j]*moments[j];
      if(j<k)coefficient=coefficient*BigInt(k-j)/BigInt(j+1);
    }
    return total;
  });
}

// Horner translation p(x+d). Each stage multiplies the partial
// polynomial by (x+d), then adds the next exact integer coefficient.
// Thus the vector represents the same polynomial at a new origin.
export function translateAffinePolynomial(coefficients,delta){
  if(delta===0n)return coefficients.slice();
  const out=[coefficients.at(-1)];
  for(let i=coefficients.length-2;i>=0;i--){
    out.push(0n);
    for(let j=out.length-1;j>0;j--)out[j]=out[j-1]+delta*out[j];
    out[0]=delta*out[0]+coefficients[i];
  }
  return out;
}

// All runtime helpers are self-contained for the portable JS emitter.
// A power-of-two fixed multiplier has an exact compact shift summary.
export function affineFoldFactor(step,captures,flags){
  if(!(flags&1))return {};
  const factor=step(1n,0n,0n,...captures)-step(0n,0n,0n,...captures);
  const shift=factor>0n&&(factor&(factor-1n))===0n?BigInt(factor.toString(2).length-1):undefined;
  return {factor,shift};
}
export function composeAffineTransfers(left,right){
  if(left.shift!==undefined&&right.shift!==undefined)
    return {shift:left.shift+right.shift,offset:(left.offset<<right.shift)+right.offset};
  if(left.shift!==undefined||right.shift!==undefined)throw new Error("Mixed affine representations");
  return {multiplier:right.multiplier*left.multiplier,offset:right.multiplier*left.offset+right.offset};
}
export function applyAffineTransfer(summary,seed){
  return (summary.shift!==undefined?seed<<summary.shift:summary.multiplier*seed)+summary.offset;
}
export function summarizeAffineFold(step,values,captures,{factor,shift}={},flags=0,indexBase=0,metrics){
  const text=typeof values==="string",at=i=>text?BigInt(values.charCodeAt(i)):values[i],levels=[];
  function block(start,end){
    let offset=0n,multiplier=1n;
    if(factor!==undefined){
      if(!(flags&2)){
        if(factor===0n){if(end>start)offset=step(0n,at(end-1),BigInt(indexBase+end-1),...captures);}
        else for(let i=start;i<end;i++)offset=step(offset,at(i),BigInt(indexBase+i),...captures);
      }
      if(shift!==undefined)return {shift:shift*BigInt(end-start),offset};
      return {multiplier:factor**BigInt(end-start),offset};
    }
    for(let i=start;i<end;i++){
      const v=at(i),j=BigInt(indexBase+i),b=step(0n,v,j,...captures),a=step(1n,v,j,...captures)-b;
      multiplier*=a;offset=a*offset+b;
    }
    return {multiplier,offset};
  }
  // Binary carry over small sequential blocks: only logarithmically many
  // live summaries and a balanced multiplication/shift tree.
  const merge=(a,b)=>{if(metrics)metrics.compositions=(metrics.compositions??0)+1;return composeAffineTransfers(a,b);};
  for(let start=0;start<values.length;start+=128){
    let value=block(start,Math.min(values.length,start+128)),level=0;
    if(metrics)metrics.blocks=(metrics.blocks??0)+1;
    while(levels[level]!==undefined){value=merge(levels[level],value);levels[level++]=undefined;}
    levels[level]=value;
    if(metrics)metrics.maxLiveSummaries=Math.max(metrics.maxLiveSummaries??0,levels.filter(x=>x!==undefined).length);
  }
  let result;
  for(let i=levels.length-1;i>=0;i--)if(levels[i]!==undefined)result=result===undefined?levels[i]:merge(result,levels[i]);
  return result??(shift!==undefined?{shift:0n,offset:0n}:{multiplier:1n,offset:0n});
}
export function executeAffineFold(step,values,seed,captures,flags){
  const n=values.length;if(!n)return seed;
  const config=affineFoldFactor(step,captures,flags),{factor,shift}=config;
  const text=typeof values==="string",at=i=>text?BigInt(values.charCodeAt(i)):values[i];
  if(factor===0n)return step(0n,at(n-1),BigInt(n-1),...captures);
  if(factor!==undefined&&(flags&2))return seed===0n?0n:seed*(factor**BigInt(n));
  // For tiny or arbitrary-growth transfers the ordinary recurrence may
  // be cheaper. Use the balanced path automatically for a proved fixed
  // power-of-two multiplier and nontrivial input.
  if(shift!==undefined&&shift>0n&&n>=256)
    return applyAffineTransfer(summarizeAffineFold(step,values,captures,config,flags),seed);
  let result=seed;
  for(let i=0;i<n;i++)result=step(result,at(i),BigInt(i),...captures);
  return result;
}
export const affineFoldRuntime=Object.freeze({affineFoldFactor,composeAffineTransfers,applyAffineTransfer,summarizeAffineFold,executeAffineFold});
