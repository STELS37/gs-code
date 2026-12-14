// Exact row quotient for independent matrix outputs. This optimization
// never changes an operand, reduction order, rounding or weight format.
// The sampled key is only a candidate index; every reused row is checked
// word-for-word, including the sign of zero and NaN payload bits.
const fail=reason=>{throw new Error("GS tensor row reuse: "+reason);};
const wordView=a=>new Uint32Array(a.buffer,a.byteOffset,a.length);
function shape(a,m,k){
  if(!(a instanceof Float32Array)||!Number.isSafeInteger(m)||!Number.isSafeInteger(k)||m<1||k<1||a.length!==m*k)
    fail("invalid matrix extent");
}
export function tensorRowReuseEligible(m,k,n){
  // Cost heuristic only. The proof and execution do not depend on it.
  return m>=4&&m<=0x7fffffff&&k>=8&&n>=16&&m*k*n>=65536;
}
export function verifyTensorRowReuse(a,m,k,representatives){
  shape(a,m,k);
  if(!(representatives instanceof Int32Array)||representatives.length!==m)fail("invalid representative coverage");
  const bits=wordView(a);let uniqueRows=0,verifiedWords=0;
  for(let i=0;i<m;i++){
    const r=representatives[i];
    if(r<0||r>i||representatives[r]!==r)fail("invalid representative identity");
    if(r===i){uniqueRows++;continue;}
    for(let j=0;j<k;j++){
      verifiedWords++;
      if(bits[i*k+j]!==bits[r*k+j])fail("rows are not bitwise equal");
    }
  }
  return {status:"verified",proof:"independent-ordered-f32-row-equivalence-v1",rows:m,uniqueRows,
    reusedRows:m-uniqueRows,verifiedWords};
}
export function planTensorRowReuse(a,m,k,n){
  shape(a,m,k);
  if(!tensorRowReuseEligible(m,k,n))return;
  const bits=wordView(a),reps=new Int32Array(m),buckets=new Map();
  // Constant-size signatures keep the ordinary all-distinct case cheap.
  // A bounded collision chain prevents adversarial quadratic scanning.
  const p=[0,Math.floor(k/3),Math.floor(2*k/3),k-1];let unique=0,runs=0,previous=false;
  for(let i=0;i<m;i++){
    const offset=i*k;
    let key=0x811c9dc5;
    for(const j of p)key=Math.imul(key^bits[offset+j],0x01000193);
    let bucket=buckets.get(key);
    if(!bucket){bucket=[];buckets.set(key,bucket);}
    let rep=i;
    for(const r of bucket){
      let equal=true;
      for(let j=0;j<k;j++)if(bits[offset+j]!==bits[r*k+j]){equal=false;break;}
      if(equal){rep=r;break;}
    }
    if(rep===i){
      if(bucket.length>=8)return; // ambiguous signatures: use ordinary kernel
      bucket.push(i);unique++;
      if(!previous)runs++;
    }
    reps[i]=rep;previous=rep===i;
  }
  const skipped=m-unique,saved=skipped*k*n;
  // Avoid fragmented dispatches and marginal savings. No approximation.
  if(skipped<Math.max(2,Math.ceil(m/8))||saved<4*m*k+2*m*n+2048*runs)return;
  const evidence=verifyTensorRowReuse(a,m,k,reps);
  return {representatives:reps,evidence,runs};
}
export function executeTensorRowReuse(a,out,m,k,n,execute,metrics){
  const plan=metrics?planTensorRowReuse(a,m,k,n):undefined;
  if(!plan){execute(a,out,m);return;}
  if(!(out instanceof Float32Array)||out.length!==m*n||
    a.buffer===out.buffer&&a.byteOffset<out.byteOffset+out.byteLength&&out.byteOffset<a.byteOffset+a.byteLength)
    fail("invalid or overlapping output extent");
  const {representatives:reps,evidence}=plan;
  // Each maximal run of representatives uses the original target kernel
  // on precisely the original operands. No temporary dense tensor.
  for(let first=0;first<m;){
    if(reps[first]!==first){first++;continue;}
    let end=first+1;while(end<m&&reps[end]===end)end++;
    execute(a.subarray(first*k,end*k),out.subarray(first*n,end*n),end-first);
    first=end;
  }
  // A bitwise copy preserves the representative output, not a recalculation.
  const bits=wordView(out);
  for(let i=0;i<m;i++)if(reps[i]!==i)bits.copyWithin(i*n,reps[i]*n,(reps[i]+1)*n);
  metrics.kernels=(metrics.kernels??0)+1;
  metrics.rows=(metrics.rows??0)+m;
  metrics.uniqueRows=(metrics.uniqueRows??0)+evidence.uniqueRows;
  metrics.reusedRows=(metrics.reusedRows??0)+evidence.reusedRows;
  metrics.verifiedWords=(metrics.verifiedWords??0)+evidence.verifiedWords;
  metrics.kernelRuns=(metrics.kernelRuns??0)+plan.runs;
  metrics.scalarProductsEliminated=(metrics.scalarProductsEliminated??0)+evidence.reusedRows*k*n;
}
