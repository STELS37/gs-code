// Exact global bounds for a sparse degree-two integer polynomial.
// Complete squares without floating point or rational-expression expansion.
// Nonpositive curvature or an unbounded linear direction yields no bound,
// not a claim of satisfiability. Relax eliminated variables to the reals;
// the final one-dimensional minimum is attained on the integer lattice.
export function quadraticBounds(terms,tick){
  const variables=new Set();
  for(const {powers} of terms){
    tick(powers.length+1);
    let degree=0;
    for(let i=0;i<powers.length;i+=2){
      variables.add(powers[i]);degree+=powers[i+1];
    }
    if(degree>2)return {};
  }
  const ids=[...variables].sort((a,b)=>a-b),size=ids.length+1;
  if(size<2)return {};
  tick(size*size);
  const index=new Map(ids.map((id,i)=>[id,i])),last=size-1;
  // 2*p(x) = [x,1]^T M [x,1]; cross coefficients remain integral.
  const matrix=Array.from({length:size},()=>Array(size).fill(0n));
  for(const {powers,coefficient:c} of terms){
    if(!powers.length)matrix[last][last]+=2n*c;
    else if(powers.length===2){
      const i=index.get(powers[0]);
      if(powers[1]===2)matrix[i][i]+=2n*c;
      else{matrix[i][last]+=c;matrix[last][i]+=c;}
    }else{
      const i=index.get(powers[0]),j=index.get(powers[2]);
      matrix[i][j]+=c;matrix[j][i]+=c;
    }
  }
  const abs=x=>x<0n?-x:x;
  const charge=x=>tick(1+Math.ceil(abs(x).toString(2).length/64));
  const gcd=(a,b)=>{
    a=abs(a);b=abs(b);
    while(b){charge(a);charge(b);[a,b]=[b,a%b];}
    return a;
  };
  const floor=(a,b)=>{const q=a/b;return a<0n&&a%b!==0n?q-1n:q;};
  const ceil=(a,b)=>-floor(-a,b);
  function lower(sign){
    let m=matrix.map(row=>row.map(v=>sign*v)),scale=2n;
    while(m.length>1){
      const n=m.length-1,active=[];
      for(let i=0;i<n;i++){
        tick(n+1);
        if(m[i][i]<0n)return undefined;
        if(m[i][i]===0n){
          // A zero diagonal with any nonzero coupling or linear term
          // cannot provide a global lower bound in that direction.
          if(m[i].some(v=>v!==0n))return undefined;
        }else active.push(i);
      }
      if(active.length<n){
        const keep=[...active,n];
        m=keep.map(i=>keep.map(j=>m[i][j]));
        continue;
      }
      if(n===1){
        const a=m[0][0],b=2n*m[0][1],c=m[1][1];
        // a>0; check the two integers adjacent to the exact rational vertex.
        charge(a);charge(b);charge(c);charge(scale);
        const x=floor(-b,2n*a);
        const evaluate=v=>{charge(v);return (a*v+b)*v+c;};
        const left=evaluate(x),right=evaluate(x+1n);
        return ceil(left<right?left:right,scale);
      }
      // Prefer a small pivot, reducing coefficient growth in the remainder.
      let pivot=0;
      for(let i=1;i<n;i++)if(m[i][i]<m[pivot][pivot])pivot=i;
      const p=m[pivot][pivot],keep=Array.from({length:n+1},(_,i)=>i).filter(i=>i!==pivot);
      charge(p);charge(scale);
      // Completing the square: the dropped term is nonnegative and the
      // remaining quadratic form is (p*M_rest - col*row)/(scale*p).
      const next=keep.map(i=>keep.map(j=>{
        charge(m[i][j]);charge(m[i][pivot]);charge(m[pivot][j]);
        const v=p*m[i][j]-m[i][pivot]*m[pivot][j];charge(v);return v;
      }));
      scale*=p;
      let common=scale;
      for(const row of next)for(const v of row){
        if(common>1n)common=gcd(common,v);
      }
      if(common>1n){
        scale/=common;
        for(const row of next)for(let j=0;j<row.length;j++)row[j]/=common;
      }
      m=next;
    }
    return ceil(m[0][0],scale);
  }
  const lo=lower(1n),negative=lower(-1n);
  return {...(lo===undefined?{}:{lower:lo}),...(negative===undefined?{}:{upper:-negative})};
}

// An integer quadratic inequality in one variable is exactly an interval
// or its complement. Reduce it to the existing affine algebra. No root
// approximation, search over assignments, or external nonlinear solver.
export function quadraticIntegerInterval(terms,tick){
  let index, a=0n,b=0n,c=0n;
  for(const {powers,coefficient} of terms){
    tick(powers.length+1);
    if(!powers.length){c+=coefficient;continue;}
    if(powers.length!==2||powers[1]>2||powers[1]<1||
      index!==undefined&&index!==powers[0])return;
    index=powers[0];
    if(powers[1]===2)a+=coefficient;else b+=coefficient;
  }
  if(a===0n||index===undefined)return;
  const negated=a<0n;
  // p <= 0 iff not(-p+1 <= 0) over integers.
  if(negated){a=-a;b=-b;c=1n-c;}
  const abs=x=>x<0n?-x:x;
  const charge=x=>tick(1+Math.ceil(abs(x).toString(2).length/64));
  charge(a);charge(b);charge(c);
  const d=b*b-4n*a*c;
  charge(d);
  if(d<0n)return {index,negated,empty:true};
  const root=integerSquareRoot(d,tick);
  const floor=(x,y)=>{const q=x/y;return x<0n&&x%y!==0n?q-1n:q;};
  const divisor=2n*a,lower=-floor(root+b,divisor),upper=floor(root-b,divisor);
  return {index,negated,empty:lower>upper,lower,upper};
}

export function integerSquareRoot(n,tick){
  if(n<0n)throw new Error("Negative integer square root");
  if(n===0n)return 0n;
  const bits=n.toString(2).length;
  tick(1+Math.ceil(bits/64));
  let root=1n<<BigInt(Math.ceil(bits/2));
  // Newton iteration from an upper bound, returning floor(sqrt(n)).
  for(;;){
    tick(2+Math.ceil((bits+root.toString(2).length)/64));
    const next=(root+n/root)>>1n;
    if(next>=root)return root;
    root=next;
  }
}
