// Canonical bounded addresses. Exact affine coefficients are derived from
// the common polynomial kernel, not from a separate expression language.
// Address arithmetic is exact at the source boundary; word lowering is
// accepted only when its modular address agrees with a proved address.
import {machinePolynomial,polynomialIdentity} from "./native-machine-domain.mjs";
import {hashObject} from "./snapshot.mjs";
import {verifyStorageLifetimes} from "./native-storage-lifetime.mjs";
const fail=reason=>{throw new Error("GS physical address: "+reason);};
const literal=value=>({op:"literal",type:"int",value:String(value)});
const variable=name=>({op:"var",type:"int",name});
const op=(name,...args)=>({op:name,type:"int",args});
const maxWord=4294967295n;
const signature=names=>({parameters:names.map(name=>({name}))});

function affine(names,expression){
  const [terms]=machinePolynomial(signature(names),[expression]);
  let constant=0n;const coefficients=names.map(()=>0n);
  for(const {powers,coefficient} of terms){
    if(!powers.length)constant+=coefficient;
    else if(powers.length===2&&powers[1]===1)coefficients[powers[0]]+=coefficient;
    else fail("address expression is not affine over bounded input indices");
  }
  return {constant,coefficients};
}
function bounds(form,limits){
  let lo=form.constant,hi=form.constant;
  form.coefficients.forEach((c,i)=>{const v=c*(BigInt(limits[i])-1n);if(v<0n)lo+=v;else hi+=v;});
  return [lo,hi];
}
function reduce(form,limits){
  return {constant:form.constant,coefficients:form.coefficients.map((c,i)=>limits[i]===1?0n:c)};
}
function fromAddress(address,n){
  return typeof address==="number"?{constant:BigInt(address),coefficients:Array(n).fill(0n)}:
    {constant:BigInt(address.constant),coefficients:address.coefficients.map(BigInt)};
}
function canonical(form,limits){
  const reduced=reduce(form,limits),[lo,hi]=bounds(reduced,limits);
  if(lo<0n||hi>maxWord)fail("address is outside the 32-bit address space");
  if(reduced.coefficients.every(c=>c===0n))return Number(reduced.constant);
  return {constant:String(reduced.constant),coefficients:reduced.coefficients.map(String),min:Number(lo),max:Number(hi)};
}
export function indexedPhysicalAddress(base,count,index,names,limits){
  if(!Number.isSafeInteger(count)||count<1)fail("invalid array extent");
  const form=reduce(affine(names,index),limits),[lo,hi]=bounds(form,limits);
  if(lo<0n||hi>=BigInt(count))fail("cannot establish index bounds [0,"+count+"): inferred ["+lo+","+hi+"]");
  return canonical({constant:BigInt(base)+4n*form.constant,coefficients:form.coefficients.map(c=>4n*c)},limits);
}
// Translate an already proved object-relative address into an allocated
// region. Canonical exact bounds are recomputed, not copied from metadata.
export function relocatePhysicalAddress(address,base,limits){
  if(!Number.isSafeInteger(base)||base<0||base%4)fail("invalid object placement base");
  const form=fromAddress(address,limits.length);
  return canonical({constant:form.constant+BigInt(base),coefficients:form.coefficients},limits);
}
export function addressBounds(address){return typeof address==="number"?[address,address]:[address.min,address.max];}
export function addressKey(address){return typeof address==="number"?"c:"+address:"a:"+address.constant+":"+address.coefficients.join(",");}
export function addressExpression(address,names){
  if(typeof address==="number")return literal(address);
  let root=literal(address.constant);
  address.coefficients.forEach((c,i)=>{if(c!=="0")root=op("add",root,c==="1"?variable(names[i]):op("mul",literal(c),variable(names[i])));});
  return root;
}
export function addressDependencies(address,names){
  return typeof address==="number"?[]:names.filter((_,i)=>address.coefficients[i]!=="0");
}
export function evaluateAddress(address,values){
  if(typeof address==="number")return address;
  return Number(address.coefficients.reduce((v,c,i)=>v+BigInt(c)*values[i],BigInt(address.constant)));
}
// All cells are aligned 32-bit words, so unequal addresses cannot overlap.
// A constant difference, interval separation, and the affine gcd test are
// independent sufficient conditions for disjointness; otherwise may-alias.
function gcd(a,b){a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;}
export function addressRelation(a,b,limits){
  if(addressKey(a)===addressKey(b))return "same";
  const [al,ah]=addressBounds(a),[bl,bh]=addressBounds(b);
  if(ah<bl||bh<al)return "disjoint";
  const x=fromAddress(a,limits.length),y=fromAddress(b,limits.length);
  const difference=reduce({constant:x.constant-y.constant,coefficients:x.coefficients.map((c,i)=>c-y.coefficients[i])},limits);
  const [lo,hi]=bounds(difference,limits);
  if(lo===0n&&hi===0n)return "same";
  if(lo>0n||hi<0n)return "disjoint";
  const divisor=difference.coefficients.reduce(gcd,0n);
  return divisor!==0n&&difference.constant%divisor!==0n?"disjoint":"may-alias";
}
export function physicalCellExtent(cell){return (cell.count??1)*4;}
export function physicalAddressCell(model,address){
  const [lo,hi]=addressBounds(address);
  // Canonical cells are disjoint sorted ranges, including merged views.
  // Locate a range without walking or expanding its declared words.
  let left=0,right=model.cells.length;
  while(left<right){const mid=(left+right)>>>1;if(model.cells[mid].address<=lo)left=mid+1;else right=mid;}
  const cell=model.cells[left-1];
  if(!cell||lo<cell.address||hi+4>cell.address+physicalCellExtent(cell)||lo%4||hi%4)fail("access outside declared word range");
  return cell;
}
// Decode actual arithmetic into the same modular normal form. Only an
// address congruent to a source-validated access obtains that provenance.
// A decoded value depending on a load, rather than an admitted index,
// cannot enter this proof through an invented symbolic parameter.
export function createPhysicalAddressResolver(model){
  const fn=signature(model.parameters),limits=model.parameterLimits;
  const key=e=>{
    const form=reduce(affine(model.parameters,e),limits);
    const root=addressExpression({constant:String(form.constant),coefficients:form.coefficients.map(String)},model.parameters);
    return polynomialIdentity(machinePolynomial(fn,[root])[0],32);
  };
  const known=new Map();
  for(const s of model.steps)if(s.op!=="let"){
    const k=key(addressExpression(s.address,model.parameters));known.set(k,s.address);
  }
  return expression=>{
    const k=key(expression);
    if(!known.has(k))fail("machine address has no proved source provenance");
    return known.get(k);
  };
}
// Polynomial keys for symbolic array reads contain names, not temporary
// basis coordinate numbers, so equal values share across proof roots.
export function physicalValueKey(root){
  const names=new Set(),seen=new Set(),pending=[root];
  while(pending.length){const e=pending.pop();if(seen.has(e))continue;seen.add(e);if(e.op==="var")names.add(e.name);else pending.push(...(e.args??[]));}
  const coordinates=[...names].sort(),[terms]=machinePolynomial(signature(coordinates),[root]);
  const normalized=terms.map(({powers,coefficient})=>[
    Array.from({length:powers.length/2},(_,i)=>[coordinates[powers[i*2]],powers[i*2+1]]),String(BigInt.asUintN(32,coefficient))
  ]).filter(([,coefficient])=>coefficient!=="0");
  normalized.sort((a,b)=>{const x=JSON.stringify(a[0]),y=JSON.stringify(b[0]);return x<y?-1:x>y?1:0;});
  return hashObject(normalized);
}

// Check object-relative effects against concrete placement. Lifetimes
// and initialization are rederived from the logical program, not from
// the allocation strategy's annotations.
export function verifyPhysicalObjectLayout(model){
  const {objects,logicalSteps,steps,arena,allocation,parameterLimits}=model;
  if(!objects||!logicalSteps||!arena||!allocation||logicalSteps.length!==steps.length)fail("invalid object layout");
  const declarations=new Map(objects.map(o=>[o.id,o])),observed=new Map(),offsets=new Map(allocation.placements.map(p=>[p.id,p.offset]));
  let initializedReads=0;
  for(let i=0;i<logicalSteps.length;i++){
    const source=logicalSteps[i],actual=steps[i];
    if(!source.object){if(source!==actual)fail("placement changed an external effect");continue;}
    const object=declarations.get(source.object);
    if(!object||!offsets.has(source.object)||!["load","store"].includes(source.op))fail("unknown logical object");
    let life=observed.get(object.id);
    if(!life){life={id:object.id,bytes:object.bytes,start:i,end:i+1,initialized:new Set()};observed.set(object.id,life);}
    life.end=i+1;
    const relative=relocatePhysicalAddress(source.address,0,parameterLimits);
    const [lo,hi]=addressBounds(relative),key=addressKey(relative);
    if(hashObject(relative)!==hashObject(source.address)||lo<0||hi+4>object.bytes||lo%4||hi%4)
      fail("object-relative access outside allocation");
    if(source.op==="load"){if(!life.initialized.has(key))fail("object read before initialization");initializedReads++;}
    else life.initialized.add(key);
    const expected=relocatePhysicalAddress(source.address,arena.address+offsets.get(object.id),parameterLimits);
    if(actual.op!==source.op||actual.bind!==source.bind||actual.value!==source.value||
       hashObject(expected)!==hashObject(actual.address))fail("incorrect logical-to-physical address refinement");
  }
  if(observed.size!==objects.length||objects.some(o=>{
    const life=observed.get(o.id);return !life||o.start!==life.start||o.end!==life.end;
  }))fail("object lifetime annotation differs from actual effects");
  const certificate=verifyStorageLifetimes([...observed.values()].map(({initialized,...o})=>o),allocation.placements,{capacity:arena.count*4});
  return {...certificate,initializedReads};
}
