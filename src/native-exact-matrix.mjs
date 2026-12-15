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
