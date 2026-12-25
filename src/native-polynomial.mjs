
// Exact polynomial semantics over mathematical integers. A nonlinear
// value initially retains its factored DAG. Expand only when a comparison
// cannot be established from identities or constructive bounds.
// Monomials in the memoized normal form are sorted index/exponent pairs.
export function createPolynomialKernel({width,tick,affine,node}){
  const converted=new WeakMap(),expanded=new Map(),factored=new Map(),
    normalForms=new WeakMap(),boundsCache=new WeakMap(),quadraticChecked=new WeakSet();
  const keyOf=powers=>powers.join(",");
  const charge=n=>tick(1+Math.ceil((n<0n?-n:n).toString(2).length/64));
  const scalar=v=>v.kind==="affine"&&v.coeff.every(x=>x===0n)?v.constant:undefined;
  const constant=n=>affine(Array(width).fill(0n),n);
  function terms(value){
    if(value.kind==="polynomial")return value.terms;
    if(converted.has(value))return converted.get(value);
    const result=[];
    tick(width+1);
    if(value.constant!==0n)result.push({powers:[],coefficient:value.constant});
    value.coeff.forEach((coefficient,index)=>{
      if(coefficient!==0n)result.push({powers:[index,1],coefficient});
    });
    converted.set(value,result);return result;
  }
  function merge(a,b){
    const out=[];let i=0,j=0;
    tick(a.length+b.length+1);
    while(i<a.length||j<b.length){
      if(j===b.length||i<a.length&&a[i]<b[j]){out.push(a[i],a[i+1]);i+=2;}
      else if(i===a.length||b[j]<a[i]){out.push(b[j],b[j+1]);j+=2;}
      else{
        const exponent=a[i+1]+b[j+1];
        if(!Number.isSafeInteger(exponent))tick(Number.MAX_SAFE_INTEGER);
        out.push(a[i],exponent);i+=2;j+=2;
      }
    }
    return out;
  }
  function put(map,powers,coefficient){
    if(coefficient===0n)return;
    charge(coefficient);
    const key=keyOf(powers),old=map.get(key);
    const sum=coefficient+(old?.coefficient??0n);
    charge(sum);
    if(sum!==0n)map.set(key,{powers,coefficient:sum});
    else map.delete(key);
  }
  function canonical(map){
    tick(map.size+1);
    let nonlinear=false;
    for(const {powers} of map.values())
      if(powers.length>2||powers.length===2&&powers[1]!==1){nonlinear=true;break;}
    if(!nonlinear){
      const coefficients=Array(width).fill(0n);let constant=0n;
      for(const {powers,coefficient} of map.values()){
        if(powers.length)coefficients[powers[0]]=coefficient;
        else constant=coefficient;
      }
      return affine(coefficients,constant);
    }
    const ordered=[...map].sort(([a],[b])=>a<b?-1:a>b?1:0);
    const key=ordered.map(([k,{coefficient}])=>k+"="+coefficient).join(";");
    if(!expanded.has(key))expanded.set(key,node("polynomial",{terms:ordered.map(([,term])=>term)}));
    return expanded.get(key);
  }
  function intrinsic(value){
    if(value.kind==="affine"){
      const n=scalar(value);
      return n===undefined?{}:{lower:n,upper:n};
    }
    if(!value.terms)return derivedBounds(value.operator,value.left,value.right);
    let lower=true,upper=true,constant=0n;
    for(const {powers,coefficient} of value.terms){
      if(!powers.length){constant=coefficient;continue;}
      // Every even monomial is nonnegative for all integer assignments.
      const even=powers.every((v,i)=>i%2===0||v%2===0);
      if(!even)return {};
      if(coefficient<0n)lower=false;
      else upper=false;
    }
    return {...(lower?{lower:constant}:{}),...(upper?{upper:constant}:{})};
  }
  function bounds(value){
    if(!boundsCache.has(value))boundsCache.set(value,intrinsic(value));
    return boundsCache.get(value);
  }
  function retain(value,derived){
    const previous=bounds(value),out={...previous};
    if(derived.lower!==undefined&&(out.lower===undefined||derived.lower>out.lower))out.lower=derived.lower;
    if(derived.upper!==undefined&&(out.upper===undefined||derived.upper<out.upper))out.upper=derived.upper;
    boundsCache.set(value,out);return value;
  }
  const addBound=(a,b)=>{
    if(a===undefined||b===undefined)return undefined;
    charge(a);charge(b);return a+b;
  };
  const multiplyBound=(a,b)=>{
    charge(a);charge(b);return a*b;
  };
  const negBound=a=>a===undefined?undefined:-a;
  function productBounds(a,b,x,y){
    // Squaring is a constructive nonnegativity rule. It does not require
    // enumeration of monomials, even for a large shared expression.
    if(a===b)return {lower:x.lower!==undefined&&x.lower>0n||x.upper!==undefined&&x.upper<0n?1n:0n};
    if(x.lower!==undefined&&x.upper!==undefined&&y.lower!==undefined&&y.upper!==undefined){
      const candidates=[multiplyBound(x.lower,y.lower),multiplyBound(x.lower,y.upper),multiplyBound(x.upper,y.lower),multiplyBound(x.upper,y.upper)];
      return {lower:candidates.reduce((a,b)=>a<b?a:b),upper:candidates.reduce((a,b)=>a>b?a:b)};
    }
    const positive=x=>x.lower!==undefined&&x.lower>=0n;
    const negative=x=>x.upper!==undefined&&x.upper<=0n;
    if(positive(x)&&positive(y))return {lower:multiplyBound(x.lower,y.lower)};
    if(negative(x)&&negative(y))return {lower:multiplyBound(x.upper,y.upper)};
    if(positive(x)&&negative(y))return {upper:multiplyBound(x.lower,y.upper)};
    if(negative(x)&&positive(y))return {upper:multiplyBound(x.upper,y.lower)};
    return {};
  }
  function derivedBounds(op,a,b,boundsFor=bounds){
    const x=boundsFor(a),y=boundsFor(b);
    return op==="mul"?productBounds(a,b,x,y):op==="add"?
      {lower:addBound(x.lower,y.lower),upper:addBound(x.upper,y.upper)}:
      {lower:addBound(x.lower,negBound(y.upper)),upper:addBound(x.upper,negBound(y.lower))};
  }
  // Contextual bounds are conditional on the caller's affine premises.
  // Keep them separate from the unconditional canonical value cache:
  // a fact obtained under one domain must never become a global theorem.
  function boundsUnder(value,affineBounds,memo=new WeakMap()){
    function visit(v){
      if(memo.has(v))return memo.get(v);
      tick();
      const intrinsic=bounds(v);
      const local=v.kind==="affine"?affineBounds(v):v.terms?{}:
        derivedBounds(v.operator,v.left,v.right,visit);
      const out={...intrinsic};
      if(local.lower!==undefined&&(out.lower===undefined||local.lower>out.lower))out.lower=local.lower;
      if(local.upper!==undefined&&(out.upper===undefined||local.upper<out.upper))out.upper=local.upper;
      memo.set(v,out);return out;
    }
    return visit(value);
  }
  function arithmetic(op,a,b){
    tick();
    const x=scalar(a),y=scalar(b);
    if(op==="add"){
      if(x===0n)return b;if(y===0n)return a;
    }else if(op==="sub"){
      if(a===b)return constant(0n);if(y===0n)return a;
    }else if(op==="mul"){
      if(x===0n||y===0n)return constant(0n);
      if(x===1n)return b;if(y===1n)return a;
    }
    if(x!==undefined&&y!==undefined){
      charge(x);charge(y);
      return constant(op==="add"?x+y:op==="sub"?x-y:x*y);
    }
    if(op!=="sub"&&a.id>b.id)[a,b]=[b,a];
    const key=op+":"+a.id+":"+b.id;
    if(!factored.has(key))factored.set(key,node("polynomial",{operator:op,left:a,right:b}));
    return factored.get(key);
  }
  function normalForm(value){
    if(value.kind==="affine"||value.terms)return value;
    if(normalForms.has(value))return normalForms.get(value);
    tick();
    const a=normalForm(value.left),b=normalForm(value.right),op=value.operator;
    let result;
    if(op==="sub"&&a===b)result=constant(0n);
    else{
      const out=new Map(),left=terms(a),right=terms(b);
      if(op==="mul"){
        for(const x of left)for(const y of right){
          // Charge before multiplying. Expansion is governed by the
          // existing proof work budget, not a separate semantic limit.
          charge(x.coefficient);charge(y.coefficient);
          put(out,merge(x.powers,y.powers),x.coefficient*y.coefficient);
        }
      }else{
        for(const x of left){tick();put(out,x.powers,x.coefficient);}
        for(const y of right){tick();put(out,y.powers,op==="sub"?-y.coefficient:y.coefficient);}
      }
      result=canonical(out);
    }
    retain(result,bounds(value));
    normalForms.set(value,result);return result;
  }
  // Expensive global bounds are requested only after the cheap factored
  // representation and canonical cancellation failed to decide a relation.
  function refineBounds(value){
    const normalized=normalForm(value);
    if(normalized.kind==="polynomial"&&!quadraticChecked.has(normalized)){
      const refined=quadraticBounds(normalized.terms,tick);
      retain(normalized,refined);quadraticChecked.add(normalized);
    }
    return bounds(normalized);
  }
  function exactDivide(value,divisor){
    if(divisor<=0n)throw new Error("Expected positive exact divisor");
    if(divisor===1n)return value;
    const out=new Map();
    for(const t of terms(normalForm(value))){
      tick();if(t.coefficient%divisor!==0n)return undefined;
      put(out,t.powers,t.coefficient/divisor);
    }
    return canonical(out);
  }
  return {arithmetic,bounds,boundsUnder,normalForm,refineBounds,terms,exactDivide};
}

const regions=new WeakMap(),ringOperators=new Set(["neg","add","sub","mul"]);
export function isNativeArithmeticRegion(e){
  if(regions.has(e))return regions.get(e);
  const yes=e.type==="int"&&(e.op==="literal"||e.op==="var"||
    ringOperators.has(e.op)&&e.args.every(isNativeArithmeticRegion));
  regions.set(e,yes);return yes;
}

// One exact integer basis for executable cost selection and computation
// identities. Callers choose the coordinate order and supply a work budget.
// The optimizer's DAG and the typed IR have the same ring operations.
export function createNativeIntegerBasis(names,tick){
  const indices=new Map(names.map((name,i)=>[name,i]));
  const width=names.length,affines=new Map();let algebraId=0;
  const affine=(coeff,constant)=>{
    const key=coeff.join(",")+";"+constant;
    if(!affines.has(key))affines.set(key,{kind:"affine",id:++algebraId,coeff,constant});
    return affines.get(key);
  };
  const kernel=createPolynomialKernel({width,tick,affine,node:(kind,fields)=>({kind,id:++algebraId,...fields})});
  const number=n=>affine(Array(width).fill(0n),n),lowered=new Map(),definitions=new Map();
  function symbolic(n){
    if(lowered.has(n))return lowered.get(n);
    tick();
    let result;
    if(n.op==="literal"){
      tick(width+1+(typeof n.value==="string"?Math.ceil(n.value.length/16):0));
      result=number(BigInt(n.value));
    }
    else if(n.op==="var"){
      if(definitions.has(n.name))result=definitions.get(n.name);
      else{
        tick(width+1);
        const index=indices.get(n.name);
        if(index===undefined)throw new Error("Unbound integer input "+n.name);
        const coeff=Array(width).fill(0n);coeff[index]=1n;result=affine(coeff,0n);
      }
    }else if(n.op==="neg")result=kernel.arithmetic("sub",number(0n),symbolic(n.args[0]));
    else if(n.op==="sub"||n.op==="add"||n.op==="mul")result=kernel.arithmetic(n.op,...n.args.map(symbolic));
    else throw new Error("Expected an integer ring expression");
    lowered.set(n,result);return result;
  }
  return {normalForm:root=>kernel.normalForm(symbolic(root)),terms:kernel.terms,
    defineAffine(name,root){
      if(indices.has(name)||definitions.has(name))throw new Error("Duplicate integer definition "+name);
      const value=kernel.normalForm(symbolic(root));
      if(value.kind!=="affine")return;
      definitions.set(name,value);return value;
    }};
}

// Compose a topological region over the existing exact integer basis.
// Unsupported or economically expensive regions retain their original
// definitions. Affine forms are rendered only when a consumer needs them.
export function nativeAffineDefinitions(definitions,{maxWork=2000000}={}){
  const localNames=new Set(definitions.map(d=>d.name)),names=new Set(),candidates=[];
  const exhausted=Symbol("affine composition work"),forms=new Map(),expressions=new Map();
  let work=0;
  const tick=(cost=1)=>{work+=cost;if(work>maxWork)throw exhausted;};
  for(const definition of definitions){
    if(!isNativeArithmeticRegion(definition.expression))continue;
    const refs=new Set(),seen=new Set(),stack=[definition.expression];
    while(stack.length){
      const n=stack.pop();
      if(seen.has(n))continue;seen.add(n);
      if(n.op==="var"){
        refs.add(n.name);
        if(!localNames.has(n.name))names.add(n.name);
      }else stack.push(...(n.args??[]));
    }
    candidates.push({definition,refs});
  }
  const coordinates=[...names].sort(),basis=createNativeIntegerBasis(coordinates,tick);
  try{
    for(const {definition,refs} of candidates){
      if([...refs].some(name=>localNames.has(name)&&!forms.has(name)))continue;
      const form=basis.defineAffine(definition.name,definition.expression);
      if(form)forms.set(definition.name,form);
    }
  }catch(error){if(error!==exhausted)throw error;}
  function form(name){
    const value=forms.get(name);
    if(!value)return;
    return {coefficients:new Map(coordinates.flatMap((coordinate,i)=>value.coeff[i]===0n?[]:[[coordinate,value.coeff[i]]])),
      constant:value.constant};
  }
  return Object.freeze({has:name=>forms.has(name),form,get(name){
    if(expressions.has(name))return expressions.get(name);
    const row=form(name);if(!row)return;
    const result=nativeAffineRowExpression(row);expressions.set(name,result);return result;
  }});
}

// Render the exact sparse integer basis in stable coordinate order.
// Both the affine definition quotient and repeated transitions use this
// single encoding; zeros never become live state dependencies.
export function nativeAffineRowExpression({coefficients,constant}){
  const literal=value=>({op:"literal",type:"int",value:String(value)}),
    node=(op,...args)=>({op,type:"int",args}),terms=[];
  for(const [name,c] of [...coefficients].sort(([a],[b])=>a<b?-1:a>b?1:0)){
    if(c===0n)continue;
    const v={op:"var",type:"int",name};
    terms.push(c===1n?v:c===-1n?node("neg",v):node("mul",literal(c),v));
  }
  if(constant!==0n||!terms.length)terms.push(literal(constant));
  let level=terms;
  while(level.length>1){
    const next=[];
    for(let i=0;i<level.length;i+=2)next.push(i+1<level.length?node("add",level[i],level[i+1]):level[i]);
    level=next;
  }
  return level[0];
}
const coordinateRow=name=>({coefficients:new Map([[name,1n]]),constant:0n});
export function sameNativeAffineRow(a,b){
  return a.constant===b.constant&&a.coefficients.size===b.coefficients.size&&
    [...a.coefficients].every(([name,c])=>b.coefficients.get(name)===c);
}
// A sparse row denotes an affine function over exact mathematical
// integers. Missing transform rows are identity coordinates. Compose
// simultaneously, including the constant coordinate; do not iterate a
// value-dependent update on a partially modified input.
export function nativeAffineTransitionPower(rows,count,{maxWork=2000000}={}){
  if(typeof count!=="bigint"||count<1n)throw new Error("Expected positive exact affine power");
  const exhausted=Symbol("affine transition power budget");
  let work=0,compositions=0;
  const tick=(cost=1)=>{work+=cost;if(work>maxWork)throw exhausted;};
  const charge=n=>tick(1+Math.ceil((n<0n?-n:n).toString(2).length/64));
  function times(a,b){
    if(a===0n||b===0n)return 0n;
    charge(a);charge(b);return a*b;
  }
  function addCoefficient(coefficients,name,c){
    if(c===0n)return;
    const value=(coefficients.get(name)??0n)+c;
    charge(value);
    if(value===0n)coefficients.delete(name);else coefficients.set(name,value);
  }
  function substitute(row,transform){
    const coefficients=new Map();let constant=row.constant;
    for(const [name,c] of row.coefficients){
      tick();
      const replacement=transform.get(name);
      if(!replacement){addCoefficient(coefficients,name,c);continue;}
      constant+=times(c,replacement.constant);charge(constant);
      for(const [coordinate,value] of replacement.coefficients)
        addCoefficient(coefficients,coordinate,times(c,value));
    }
    return {coefficients,constant};
  }
  function compose(outer,inner){
    compositions++;
    return new Map([...outer].map(([name,row])=>[name,substitute(row,inner)]));
  }
  try{
    const changed=new Set([...rows].filter(([name,row])=>!sameNativeAffineRow(row,coordinateRow(name))).map(([name])=>name));
    const deltas=new Map([...rows].map(([name,row])=>{
      const coefficients=new Map(row.coefficients);
      addCoefficient(coefficients,name,-1n);
      return [name,{coefficients,constant:row.constant}];
    }));
    const translation=[...deltas.values()].every(row=>[...row.coefficients.keys()].every(name=>!changed.has(name)));
    let preceding,final;
    if(translation){
      const at=n=>new Map([...deltas].map(([name,row])=>{
        const coefficients=new Map();
        for(const [coordinate,c] of row.coefficients)addCoefficient(coefficients,coordinate,times(c,n));
        addCoefficient(coefficients,name,1n);
        return [name,{coefficients,constant:times(row.constant,n)}];
      }));
      preceding=at(count-1n);final=at(count);
    }else{
      // Binary powering of simultaneous transformations. This operates
      // on coefficients, not a syntactic tree or N intermediate states.
      let n=count-1n,base=rows,result=new Map([...rows.keys()].map(name=>[name,coordinateRow(name)]));
      while(n){
        tick();if(n&1n)result=compose(base,result);
        n>>=1n;if(n)base=compose(base,base);
      }
      preceding=result;final=compose(rows,preceding);
    }
    // Guard analysis consumes the same exact substitution, within this
    // operation's economic budget. A resource miss leaves the general
    // relation available; it is not a mathematical claim.
    return Object.freeze({changed,translation,deltas,preceding,final,compositions,
      project(row){
        try{return substitute(row,rows);}
        catch(error){if(error!==exhausted)throw error;}
      }});
  }catch(error){if(error!==exhausted)throw error;}
}

// --- Merged from src/native-polynomial.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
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
