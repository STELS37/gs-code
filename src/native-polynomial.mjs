import {quadraticBounds} from "./native-quadratic.mjs";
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
  const number=n=>affine(Array(width).fill(0n),n),lowered=new Map();
  function symbolic(n){
    if(lowered.has(n))return lowered.get(n);
    tick();
    let result;
    if(n.op==="literal"){
      tick(width+1+(typeof n.value==="string"?Math.ceil(n.value.length/16):0));
      result=number(BigInt(n.value));
    }
    else if(n.op==="var"){
      tick(width+1);
      const index=indices.get(n.name);
      if(index===undefined)throw new Error("Unbound integer input "+n.name);
      const coeff=Array(width).fill(0n);coeff[index]=1n;result=affine(coeff,0n);
    }else if(n.op==="neg")result=kernel.arithmetic("sub",number(0n),symbolic(n.args[0]));
    else if(n.op==="sub"||n.op==="add"||n.op==="mul")result=kernel.arithmetic(n.op,...n.args.map(symbolic));
    else throw new Error("Expected an integer ring expression");
    lowered.set(n,result);return result;
  }
  return {normalForm:root=>kernel.normalForm(symbolic(root)),terms:kernel.terms};
}
