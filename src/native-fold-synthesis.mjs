// A fold step a -> A(v,i,c)*a+B(v,i,c) is an ordered affine transfer.
// Derive its two coefficients from the shared exact polynomial basis.
// The composition is associative, but in general NOT commutative.
import {createNativeIntegerBasis,isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {sameTerms,termExpression} from "./native-recurrence.mjs";
import {shareNativeExpressionRoots,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
import {hashObject} from "./snapshot.mjs";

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
