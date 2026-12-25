// Data-dependent affine transfers on exact vector states.  The same
// coordinate normalizer and sparse matrix representation serve counted
// recurrences; the last coordinate is the constant 1, not mutable state.
import {normalizeStateCoordinates} from "./native-recurrence-state.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {sameTerms} from "./native-recurrence-scaled.mjs";
import {hashObject} from "./snapshot.mjs";
import {evaluateExactMatrixRows,applyExactMatrix,multiplyExactMatrices,identityExactMatrix,powerExactMatrix} from "./native-recurrence-state.mjs";

const schema="gs-code/affine-vector-fold-v1",cache=new WeakMap();
class VectorFoldBudget extends Error {}
function coordinates(fn){
  if(fn?.resultType!=="ints"||fn.parameters[0]?.type!=="ints")return;
  let work=0;
  const tick=(n=1)=>{if((work+=n)>100000)throw new VectorFoldBudget();};
  const c=normalizeStateCoordinates(fn,tick,{inputNames:["$value","$index"]});
  return c&&c.roots.every(isNativeArithmeticRegion)?c:undefined;
}
function classification(rows,width){
  const state=rows.slice(0,width);
  const constant=t=>t.every(([,p])=>!p.some((v,i)=>i%2===0&&v<2));
  const fixedMultiplier=state.every(row=>row.every(([j,t])=>j===width||constant(t)));
  return {fixedMultiplier,
    constantTransfer:fixedMultiplier&&state.every(row=>row.every(([,t])=>constant(t))),
    zeroMultiplier:state.every(row=>row.every(([j])=>j===width)),
    unitMultiplier:state.every((row,i)=>{
      const linear=row.filter(([j])=>j!==width);
      return linear.length===1&&linear[0][0]===i&&linear[0][1].length===1&&linear[0][1][0][0]==="1"&&!linear[0][1][0][1].length;
    }),
    zeroOffset:state.every(row=>row.every(([j])=>j!==width))};
}
const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const y of Object.values(x))freeze(y);Object.freeze(x);}return x;};
const keyFor=(fn,body)=>hashObject([fn.semanticHash,body]);
// Reassemble every coordinate polynomial independently from the proposed
// rows. Affine coefficients contain only (value,index,captures); the
// augmented bottom row is exactly [0,...,0,1]. Matrix multiplication
// over the integer ring is associative by distributivity and finite-sum
// reindexing, and evaluation respects composition on [state,1].
export function verifyVectorFoldPlan(fn,plan){
  const c=coordinates(fn);
  if(!c||!plan||plan.schema!==schema||plan.width!==c.width||plan.captures!==c.captures||
     !Array.isArray(plan.rows)||plan.rows.length!==c.width+1)throw new Error("Invalid vector fold plan");
  const w=c.width;
  if(JSON.stringify(plan.rows[w])!==JSON.stringify([[w,[["1",[]]]]]))
    throw new Error("Invalid constant coordinate");
  let coefficientTerms=0;
  for(let i=0;i<w;i++){
    const row=plan.rows[i],recovered=[];
    if(!Array.isArray(row))throw new Error("Invalid sparse row");
    let last=-1;
    for(const entry of row){
      if(!Array.isArray(entry)||entry.length!==2)throw new Error("Invalid sparse entry");
      const [j,ts]=entry;
      if(!Number.isInteger(j)||j<=last||j>w||!Array.isArray(ts)||!ts.length)
        throw new Error("Invalid sparse column");
      last=j;const seen=new Set();
      for(const term of ts){
        if(!Array.isArray(term)||term.length!==2)throw new Error("Invalid coefficient term");
        const [value,p]=term;
        if(typeof value!=="string"||!(/^-?[1-9][0-9]*$/).test(value)||!Array.isArray(p)||p.length%2)
          throw new Error("Invalid coefficient polynomial");
        let previous=-1;
        for(let k=0;k<p.length;k+=2){
          if(!Number.isInteger(p[k])||p[k]<=previous||p[k]>=2+c.captures||
             !Number.isSafeInteger(p[k+1])||p[k+1]<=0)throw new Error("Invalid coefficient coordinate");
          previous=p[k];
        }
        const key=p.join(",");
        if(seen.has(key))throw new Error("Duplicate coefficient term");
        seen.add(key);c.tick();coefficientTerms++;
        recovered.push({coefficient:BigInt(value),powers:[...(j<w?[j,1]:[]),...p.map((v,k)=>k%2?v:v+w)]});
      }
    }
    if(!sameTerms(c.terms(c.roots[i]),recovered))throw new Error("Vector fold refinement differs from source");
  }
  const flags=classification(plan.rows,w);
  for(const [k,v] of Object.entries(flags))if(plan[k]!==v)throw new Error("Invalid vector fold classification");
  const body={schema,width:w,captures:c.captures,rows:plan.rows,...flags};
  if(plan.key!==keyFor(fn,body))throw new Error("Invalid vector fold identity");
  return freeze({status:"verified",proof:"exact-coordinate-polynomials-and-augmented-matrix-composition-v1",
    stepHash:fn.semanticHash,planHash:plan.key,width:w,coefficientTerms,...flags});
}
export function synthesizeVectorFold(fn){
  if(!fn)return;
  if(cache.has(fn))return cache.get(fn);
  let result;
  try{
    const c=coordinates(fn);
    if(c){
      const {width:w}=c,rows=[];
      for(const root of c.roots){
        const groups=new Map();
        for(const {coefficient,powers} of c.terms(root)){
          let col=w;const p=[];
          for(let j=0;j<powers.length;j+=2){
            const k=powers[j],e=powers[j+1];
            if(k<w){if(col!==w||e!==1){if(Object.isFrozen(fn))cache.set(fn,undefined);return;}col=k;}
            else p.push(k-w,e);
          }
          if(!groups.has(col))groups.set(col,[]);
          groups.get(col).push([String(coefficient),p]);
        }
        rows.push([...groups].sort((a,b)=>a[0]-b[0]));
      }
      rows.push([[w,[["1",[]]]]]);
      const body={schema,width:w,captures:c.captures,rows,...classification(rows,w)};
      const plan={...body,key:keyFor(fn,body)};
      result=freeze({...plan,evidence:verifyVectorFoldPlan(fn,plan)});
    }
  }catch(e){if(!(e instanceof VectorFoldBudget))throw e;}
  if(Object.isFrozen(fn))cache.set(fn,result);
  return result;
}

// All runtime functions are self-contained for generated portable modules.
// Block boundaries are logical, not changes to the original fold indices.
export function summarizeVectorFold(step,values,captures,plan,indexBase=0,start=0,metrics){
  const w=plan.width,n=values.length,text=typeof values==="string",
    at=i=>text?BigInt(values.charCodeAt(i)):values[i],levels=[],powers=new Map();
  const fixed=plan.fixedMultiplier?evaluateExactMatrixRows(plan.rows,[0n,0n,...captures]):undefined;
  if(plan.constantTransfer)return powerExactMatrix(fixed,BigInt(n-start),metrics);
  const linear=fixed?.map((row,i)=>i===w?row:row.filter(([j])=>j!==w));
  function block(from,to){
    if(linear){
      let offset=Array(w).fill(0n);
      if(!plan.zeroOffset)for(let i=from;i<to;i++)offset=step(offset,at(i),BigInt(indexBase+i),...captures);
      const len=to-from;
      if(!powers.has(len))powers.set(len,powerExactMatrix(linear,BigInt(len),metrics));
      return powers.get(len).map((row,i)=>i<w&&offset[i]!==0n?[...row,[w,offset[i]]]:row);
    }
    let matrix=identityExactMatrix(w+1);
    for(let i=from;i<to;i++){
      matrix=multiplyExactMatrices(evaluateExactMatrixRows(plan.rows,[at(i),BigInt(indexBase+i),...captures]),matrix);
      if(metrics)metrics.matrixProducts=(metrics.matrixProducts??0)+1;
    }
    return matrix;
  }
  function merge(left,right){
    if(metrics)metrics.compositions=(metrics.compositions??0)+1;
    return multiplyExactMatrices(right,left);
  }
  for(let i=start;i<n;i+=128){
    let value=block(i,Math.min(i+128,n)),level=0;
    if(metrics)metrics.blocks=(metrics.blocks??0)+1;
    while(levels[level]!==undefined){value=merge(levels[level],value);levels[level++]=undefined;}
    levels[level]=value;
    if(metrics)metrics.maxLiveSummaries=Math.max(metrics.maxLiveSummaries??0,levels.filter(v=>v!==undefined).length);
  }
  let result;
  for(let i=levels.length-1;i>=0;i--)if(levels[i]!==undefined)result=result===undefined?levels[i]:merge(result,levels[i]);
  return result??identityExactMatrix(w+1);
}
export function applyVectorFold(matrix,seed){
  return Object.freeze(applyExactMatrix(matrix,[...seed,1n]).slice(0,seed.length));
}
export function executeVectorFold(step,values,seed,captures,plan,metrics){
  const n=values.length;if(!n)return seed;
  const text=typeof values==="string",at=i=>text?BigInt(values.charCodeAt(i)):values[i];
  let start=0;
  // Until the seed reaches the proved width, retain the original
  // get/fallback semantics. The affine certificate assumes that width.
  while(start<n&&seed.length!==plan.width){
    seed=step(seed,at(start),BigInt(start),...captures);start++;
    if(metrics)metrics.initialSteps=(metrics.initialSteps??0)+1;
  }
  if(start===n)return seed;
  if(plan.zeroMultiplier)return step(seed,at(n-1),BigInt(n-1),...captures);
  if(plan.constantTransfer||(plan.fixedMultiplier&&!plan.unitMultiplier&&n-start>=256&&plan.width<=16)){
    return applyVectorFold(summarizeVectorFold(step,values,captures,plan,0,start,metrics),seed);
  }
  let result=seed;
  for(let i=start;i<n;i++)result=step(result,at(i),BigInt(i),...captures);
  return result;
}
export const vectorFoldRuntime=Object.freeze({summarizeVectorFold,applyVectorFold,executeVectorFold});
