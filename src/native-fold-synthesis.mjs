// A fold step a -> A(v,i,c)*a+B(v,i,c) is an ordered affine transfer.
// Derive its two coefficients from the shared exact polynomial basis.
// The composition is associative, but in general NOT commutative.
import {createNativeIntegerBasis,isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {sameTerms,termExpression,additivePolynomialRecurrence} from "./native-recurrence.mjs";
import {shareNativeExpressionRoots,nativeExpressionObjectHash,mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {hashObject} from "./snapshot.mjs";
import {synthesizeVectorFold} from "./native-vector-fold.mjs";
import {exactIntegerRowBasis} from "./native-recurrence-state.mjs";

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

// Establish an affine accumulator law for total scalar expressions
// with arbitrary immutable reads. Every accumulator-independent
// integer subtree is an uninterpreted integer atom in the SAME ring
// proof; a lazy conditional is one atom, never evaluated eagerly by
// traversing its alternatives. The verified coefficients are then
// substituted back into the original typed expression graph.
export function synthesizeObservedAffineFold(fn){
  if(!fn||fn.requires.length||fn.resultType!=="int"||
    fn.parameters.slice(0,3).some(p=>p.type!=="int")||fn.parameters.length<3)return;
  const accumulator=fn.parameters[0].name,depends=new Map(),atoms=new Map(),terms=new Map(),
    names=new Set(fn.parameters.map(p=>p.name)),parameters=fn.parameters.slice(0,3),
    ring=new Set(["add","sub","mul","neg"]);
  let work=0,serial=0;
  try{
    mapNativeExpressionGraph([fn.body],(e,args)=>{
      if(++work>8192)throw new FoldBudget();
      const value=e.op==="var"&&e.name===accumulator||!!args?.some(Boolean);
      depends.set(e,value);return value;
    });
    function abstract(e,depth=0){
      if(terms.has(e))return terms.get(e);
      if(depth>192||++work>16384||e.type!=="int")throw new FoldBudget();
      let term;
      if(!depends.get(e)){
        if(e.op==="literal"||e.op==="var"&&parameters.some(p=>p.name===e.name))term=e;
        else{
          let name;
          do{name="$observed_"+serial++;}while(names.has(name));
          names.add(name);parameters.push({name,type:"int"});atoms.set(name,e);term=variable(name);
        }
      }else if(e.op==="var"&&e.name===accumulator)term=e;
      else if(ring.has(e.op))term={...e,args:e.args.map(a=>abstract(a,depth+1))};
      else throw new FoldBudget();
      terms.set(e,term);return term;
    }
    const body=abstract(fn.body),plan=synthesizeAffineFold({parameters,resultType:"int",requires:[],body});
    if(!plan)return;
    const [multiplier,offset]=mapNativeExpressionGraph([plan.multiplier,plan.offset],(e,args)=>
      e.op==="var"&&atoms.has(e.name)?atoms.get(e.name):args?{...e,args}:e);
    return Object.freeze({multiplier,offset,unitMultiplier:plan.unitMultiplier,evidence:plan.evidence});
  }catch(error){if(!(error instanceof FoldBudget))throw error;}
}

// Specialize a verified, total additive offset in the existing integer
// ring. Non-ring expressions (including lazy reads) are opaque atoms:
// their alternatives are never pulled out or speculatively evaluated.
// The result is a sparse linear combination of canonical row monomials.
// Each monomial has a compact positional ABI and only its live captures.
// Neither the requesting function nor its numerical coefficient belongs
// to the moment's identity.
const observedBasisPlans=new WeakMap();
export function synthesizeObservedAdditiveBasis(fn,offset,captures){
  if(!fn||fn.requires.length||fn.resultType!=="int"||!offset||offset.type!=="int"||
    fn.parameters.length!==captures.length+3)return;
  // Like the ordinary verified moment plan, a static proof may live
  // with its immutable declaration. A canonical expanded expression
  // must also agree, since callees can change independently. The plan
  // contains only capture positions, never actual source objects.
  const reusable=Object.isFrozen(fn)&&fn.parameters.slice(3).every(p=>p.type==="ints"),
    canonical=shareNativeExpressionRoots([offset])[0],prior=reusable?observedBasisPlans.get(fn):undefined;
  if(prior?.offset===canonical)return prior.plan;
  const parameters=fn.parameters.map((p,i)=>({name:"$basis_"+i,type:p.type})),
    slots=new Map(fn.parameters.map((p,i)=>[p.name,i])),
    ring=new Set(["add","sub","mul","neg"]);
  try{
    const normalized=shareNativeExpressionRoots(mapNativeExpressionGraph([canonical],(e,args)=>{
      if(e.op==="var"){
        const at=slots.get(e.name);
        if(at===undefined||at===0)throw new FoldBudget();
        if(at>=3){
          const v=captures[at-3];
          if(e.type==="int"&&typeof v==="bigint")return literal(v);
          if(e.type==="bool"&&typeof v==="boolean")return {op:"literal",type:"bool",value:v};
        }
        return {op:"var",type:e.type,name:parameters[at].name};
      }
      return args?{...e,args}:e;
    }))[0];
    // Bound distributive growth before invoking the polynomial kernel.
    // A factored alternative preserves multiplication of nonconstant
    // expressions and extracts only its exact outer integer coefficient.
    const expanded=mapNativeExpressionGraph([normalized],(e,args)=>{
      if(!ring.has(e.op))return 1;
      const [a,b]=args;
      return Math.min(129,e.op==="mul"?a*b:e.op==="neg"?a:a+b);
    })[0];
    function partition(factored){
      const atoms=new Map(),memo=new Map(),factors=new Map(),names=[],ordered=[];
      let work=0;
      function charge(n=1){
        if((work+=n)>16384)throw new FoldBudget();
      }
      function atom(e){
        e=shareNativeExpressionRoots([e])[0];
        if(!atoms.has(e)){
          if(atoms.size>=64)throw new FoldBudget();
          const name="$moment_"+atoms.size;
          ordered.push(e);names.push(name);atoms.set(e,variable(name));
        }
        return atoms.get(e);
      }
      function factor(e,depth=0){
        if(factors.has(e))return factors.get(e);
        if(depth>128)throw new FoldBudget();
        charge();
        let coefficient=1n,core=e;
        if(e.op==="literal"&&e.type==="int"){
          coefficient=BigInt(e.value);core=undefined;
        }else if(e.op==="neg"){
          const a=factor(e.args[0],depth+1);
          coefficient=-a.coefficient;core=a.core;
        }else if(e.op==="mul"){
          const a=factor(e.args[0],depth+1),b=factor(e.args[1],depth+1);
          coefficient=a.coefficient*b.coefficient;
          if(!coefficient)core=undefined;
          else if(!a.core||!b.core)core=a.core??b.core;
          else{
            const x=nativeExpressionObjectHash(a.core),y=nativeExpressionObjectHash(b.core);
            core=shareNativeExpressionRoots([x<=y?op("mul",a.core,b.core):op("mul",b.core,a.core)])[0];
          }
        }
        if(coefficient>=1n<<4096n||coefficient<=-(1n<<4096n))throw new FoldBudget();
        const result={coefficient,core};factors.set(e,result);return result;
      }
      function abstract(e,depth=0){
        if(memo.has(e))return memo.get(e);
        if(depth>128||e.type!=="int")throw new FoldBudget();
        charge();
        let result;
        if(e.op==="literal")result=e;
        else if(ring.has(e.op)&&(!factored||e.op!=="mul"))
          result={...e,args:e.args.map(a=>abstract(a,depth+1))};
        else if(factored&&e.op==="mul"){
          const {coefficient,core}=factor(e);
          // Zero and literal factors are exact identities in the
          // integer ring. Every remaining core is an opaque value.
          if(!coefficient||!core)result=literal(coefficient);
          else{
            const v=atom(core);
            result=coefficient===1n?v:op("mul",literal(coefficient),v);
          }
        }else result=atom(e);
        memo.set(e,result);return result;
      }
      const root=abstract(normalized),terms=basisFor(names),source=terms(root);
      if(source.length>32||source.some(t=>t.powers.some((p,i)=>i%2===1&&p>16)))return;
      if(!sameTerms(source,terms(termExpression(source,names))))throw new Error("Invalid observed moment partition");
      const order=ordered.map((e,i)=>({i,key:nativeExpressionObjectHash(e)}))
        .sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0),positions=new Map(order.map(({i},j)=>[i,j]));
      return {source:source.map(t=>({...t,powers:Array.from({length:t.powers.length/2},(_,j)=>
        [positions.get(t.powers[2*j]),t.powers[2*j+1]]).sort((a,b)=>a[0]-b[0]).flat()})),
        names,ordered:order.map(({i})=>ordered[i]),factored};
    }
    let partitioned;
    if(expanded<=128){
      try{partitioned=partition(false);}
      catch(error){if(!(error instanceof FoldBudget))throw error;}
    }
    if(!partitioned)partitioned=partition(true);
    if(!partitioned)return;
    const {source,names,ordered,factored}=partitioned;
    const byName=new Map(names.map((name,i)=>[name,ordered[i]])),components=[];
    let constant=0n;
    for(const term of source){
      if(!term.powers.length){constant+=term.coefficient;continue;}
      const unit=termExpression([{powers:term.powers,coefficient:1n}],names),
        body=mapNativeExpressionGraph([unit],(e,args)=>
          e.op==="var"?byName.get(e.name):args?{...e,args}:e)[0],
        used=new Set();
      mapNativeExpressionGraph([body],(e)=>{
        if(e.op==="var")used.add(e.name);
        return null;
      });
      const indices=parameters.slice(3).flatMap((p,i)=>used.has(p.name)?[i]:[]),
        selected=parameters.slice(0,3).concat(indices.map(i=>parameters[i+3])),
        compact=selected.map((p,i)=>({name:"$basis_"+i,type:p.type})),
        renames=new Map(selected.map((p,i)=>[p.name,compact[i].name])),
        expression=shareNativeExpressionRoots(mapNativeExpressionGraph([body],(e,args)=>
          e.op==="var"?{...e,name:renames.get(e.name)}:args?{...e,args}:e))[0];
      const identity="observed-moment-v1:"+nativeExpressionObjectHash(expression),
        driverDependent=used.has(parameters[1].name),
        indexed=used.has(parameters[2].name);
      const prefix=!driverDependent&&!indices.length&&isNativeArithmeticRegion(expression)?
        additivePolynomialRecurrence({parameters:compact,requires:[],resultType:"int",
          body:op("add",variable(compact[0].name),expression)},{index:2,ignored:[1]}):undefined;
      components.push(Object.freeze({identity,parameters:Object.freeze(compact.map(Object.freeze)),
        captureIndices:Object.freeze(indices),coefficient:term.coefficient,offset:expression,indexed,driverDependent,prefix}));
    }
    const plan=Object.freeze({constant,components:Object.freeze(components),factored});
    if(reusable)observedBasisPlans.set(fn,{offset:canonical,plan});
    return plan;
  }catch(error){if(!(error instanceof FoldBudget))throw error;}
}

// A row law costs more than just a monomial count. Estimate expanded
// scalar work (the current positional compiler's execution model),
// with a fixed recorder/accumulator cost and a conservative charge for
// reading a collection. A declined refinement keeps the original law.
const observedRowCosts=new WeakMap();
export function observedMomentRowCost(root){
  const canonical=shareNativeExpressionRoots([root])[0],known=observedRowCosts.get(canonical);
  if(known!==undefined)return known;
  const cost=8+mapNativeExpressionGraph([canonical],(e,args)=>
    Math.min(65536,(e.op==="ints_get"?8:e.op==="ints_len"?3:e.op==="mul"?2:
      e.op==="var"||e.op==="literal"?0:1)+(args??[]).reduce((a,b)=>a+b,0)))[0];
  observedRowCosts.set(canonical,cost);return cost;
}
// Reduce the span of coefficient-free row laws when the consumers
// are linearly dependent. Every candidate lives on the same admitted
// driver and capture ABI (checked by the caller). This is the row-space
// basis, not a new collection or persistent cache.
// One weakly owned static certificate per canonical leading expression.
// No sequence identity or captured value is retained here. Request
// permutations reuse the same exact coefficient matrix proof.
const observedMomentSpans=new WeakMap();
export function synthesizeObservedMomentSpan(offsets,coefficients,metrics){
  if(!offsets.length||offsets.length>64||coefficients.length>64||
    coefficients.some(r=>r.length!==offsets.length))return;
  // Do not retain an unbounded coefficient key for a declined proof.
  const limit=1n<<4096n;
  if(coefficients.some(r=>r.some(c=>typeof c!=="bigint"||c>=limit||c<=-limit)))return;
  offsets=Object.freeze(shareNativeExpressionRoots(offsets).slice());
  const rows=coefficients.map((row,i)=>({row,i,key:row.join(",")})),
    ordered=rows.slice().sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0),
    key=ordered.map(r=>r.key).join(";"),anchor=offsets[0],
    prior=observedMomentSpans.get(anchor);
  function reorder(plan){
    if(!plan)return;
    const recipes=[];
    for(let i=0;i<ordered.length;i++)recipes[ordered[i].i]=plan.recipes[i];
    return {...plan,recipes:Object.freeze(recipes)};
  }
  if(prior?.key===key&&prior.offsets.length===offsets.length&&
    prior.offsets.every((e,i)=>e===offsets[i])){
    if(metrics)metrics.observedPullSpanProofReuses++;
    return reorder(prior.plan);
  }
  const span=exactIntegerRowBasis(ordered.map(r=>r.row));
  if(metrics)metrics.observedPullSpanProofBuilds++;
  function remember(plan){
    observedMomentSpans.set(anchor,{offsets,key,plan});
    return reorder(plan);
  }
  if(!span||span.basis.length>=Math.min(offsets.length,coefficients.length))return remember(undefined);
  const combine=row=>{
    let terms=row.flatMap((c,i)=>!c?[]:[c===1n?offsets[i]:c===-1n?op("neg",offsets[i]):op("mul",literal(c),offsets[i])]);
    if(!terms.length)return literal(0n);
    while(terms.length>1){
      const next=[];
      for(let i=0;i<terms.length;i+=2)next.push(i+1<terms.length?op("add",terms[i],terms[i+1]):terms[i]);
      terms=next;
    }
    return shareNativeExpressionRoots(terms)[0];
  };
  const basis=span.basis.map(combine);
  return remember(Object.freeze({basis:Object.freeze(basis),
    recipes:Object.freeze(span.recipes.map(r=>Object.freeze({weights:Object.freeze(r.weights),denominator:r.denominator}))),
    supports:Object.freeze(span.basis.map(row=>Object.freeze(row.flatMap((c,i)=>c?[i]:[])))),
    cost:basis.reduce((n,e)=>n+observedMomentRowCost(e),0)}));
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
// A moment coordinate identifies an input value, not its position in
// a particular function signature. This partition serves scalar,
// vector and jointly indexed collection reductions.
function partitionMomentCoordinates(parameters,source,index,coordinates){
  const names=parameters.map(p=>p.name),slots=new Map(coordinates.map((slot,i)=>[slot,i])),
    groups=new Map(),independent=[],reconstructed=[];
  for(const term of source){
    let indexPower=0;
    const powers=[],valuePowers=[];
    for(let i=0;i<term.powers.length;i+=2){
      const slot=term.powers[i],exponent=term.powers[i+1];
      if(slots.has(slot))valuePowers.push([slots.get(slot),exponent]);
      else if(slot===index)indexPower=exponent;
      else powers.push(slot,exponent);
    }
    if(!valuePowers.length){independent.push(term);continue;}
    if(valuePowers.some(([,p])=>p>16)||valuePowers.reduce((n,[,p])=>n+p,0)>32||indexPower>8)return;
    const key=JSON.stringify([valuePowers,indexPower]);
    if(!groups.has(key))groups.set(key,{powers:valuePowers,indexPower,terms:[]});
    groups.get(key).terms.push({coefficient:term.coefficient,powers});
  }
  if(groups.size>32)return;
  const components=[...groups.values()].map(({powers,indexPower,terms:coefficients})=>{
    for(const t of coefficients){
      const factors=powers.map(([i,p])=>[coordinates[i],p]);
      if(indexPower)factors.push([index,indexPower]);
      for(let i=0;i<t.powers.length;i+=2)factors.push(t.powers.slice(i,i+2));
      factors.sort((a,b)=>a[0]-b[0]);
      reconstructed.push({coefficient:t.coefficient,powers:factors.flat()});
    }
    return Object.freeze({powers:Object.freeze(powers.map(Object.freeze)),indexPower,
      coefficient:termExpression(coefficients,names)});
  });
  if(!sameTerms(source,[...reconstructed,...independent]))
    throw new Error("Invalid additive moment partition");
  const prefix=independent.length?additivePolynomialRecurrence({parameters,requires:[],resultType:"int",
    body:op("add",variable(names[0]),termExpression(independent,names))},{index,ignored:coordinates}):undefined;
  if(independent.length&&!prefix)return;
  return Object.freeze({components:Object.freeze(components),prefix});
}
function partitionMomentTerms(parameters,source){
  const joint=partitionMomentCoordinates(parameters,source,2,[1]);
  if(!joint)return;
  const components=joint.components.map(c=>Object.freeze({valuePower:c.powers[0][1],
    indexPower:c.indexPower,coefficient:c.coefficient})).sort((a,b)=>a.valuePower-b.valuePower||a.indexPower-b.indexPower);
  return Object.freeze({components:Object.freeze(components),prefix:joint.prefix});
}

// The composed row transition has already specialized scalar captures.
// Require the exact unit accumulator coefficient in the ring. All
// remaining coordinates are immutable aligned source cells. The same
// checked partition and discrete prefix used by ordinary folds applies
// to any number of distinct value coordinates.
export function synthesizeJointAdditiveMomentPlan(fn){
  if(!fn||fn.requires.length||fn.resultType!=="int"||fn.parameters.length<3||
    fn.parameters.some(p=>p.type!=="int")||!isNativeArithmeticRegion(fn.body))return;
  try{
    const source=basisFor(fn.parameters.map(p=>p.name))(fn.body),acc=source.filter(t=>t.powers[0]===0);
    if(acc.length!==1||acc[0].coefficient!==1n||acc[0].powers.length!==2||acc[0].powers[1]!==1)return;
    const partition=partitionMomentCoordinates(fn.parameters,source.filter(t=>t!==acc[0]),1,
      fn.parameters.slice(2).map((_,i)=>i+2));
    if(partition?.components.length)return partition;
  }catch(error){if(!(error instanceof FoldBudget))throw error;}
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
