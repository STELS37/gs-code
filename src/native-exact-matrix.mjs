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
export const exactMatrixRuntime=Object.freeze({evaluateExactMatrixRows,applyExactMatrix,multiplyExactMatrices,identityExactMatrix,powerExactMatrix});
