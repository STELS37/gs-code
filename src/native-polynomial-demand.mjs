// One exact demand algebra for length-preserving polynomial producers.
// The source IR and eager operand order remain authoritative. A producer
// can be skipped only when its element transformation is total and the
// receiving transition has an independently established refinement.
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
import {synthesizeAdditiveMomentPlan,synthesizeVectorAdditiveMomentPlan} from "./native-fold-synthesis.mjs";
import {countedFoldRecurrence} from "./native-recurrence-state.mjs";
import {evaluateExactMatrixRows} from "./native-exact-matrix.mjs";
import {isNativePersistentSequence,nativeSequenceAt,nativeSequenceValues} from "./native-persistent-sequence.mjs";
import {hashObject} from "./snapshot.mjs";
import {nativeResourceClient,nativeResources} from "./native-resources.mjs";

const plans=new WeakMap();
const variable=(name,type="int")=>({op:"var",type,name});
const add=(a,b)=>({op:"add",type:"int",args:[a,b]});
const replace=(body,bindings)=>mapNativeExpressionGraph([body],(node,args)=>
  node.op==="var"?bindings.get(node.name)??node:args===undefined?node:{...node,args})[0];
const mapEligible=fn=>fn&&fn.requires.length===0&&fn.resultType==="int"&&
  fn.parameters.every(p=>p.type==="int")&&isNativeArithmeticRegion(fn.body);
const candidate=e=>(e.op==="fold"||e.op==="ints_len"||e.op==="ints_get")&&
  (e.args?.[0]?.op==="map_ints"||e.args?.[0]?.op==="ints_concat");

// Specialize only coefficient expressions. Neither the declaration,
// captures, nor the consumer belongs to the numerical moment identity.
export function specializeNativeMoments(fn,captures,seed,evaluateTerm){
  const scalar=typeof seed==="bigint",
    plan=scalar?synthesizeAdditiveMomentPlan(fn):Array.isArray(seed)?synthesizeVectorAdditiveMomentPlan(fn):undefined;
  if(!plan||!scalar&&seed.length!==plan.width)return;
  const names=fn.parameters.map(p=>p.name),env=new Map(names.map((name,i)=>[name,i<3?0n:captures[i-3]])),
    evaluate=e=>evaluateTerm(e,env);
  if(!plan.unitMultiplier){
    if(scalar){
      if(evaluate(plan.multiplier)!==1n)return;
    }else{
      const linear=evaluateExactMatrixRows(plan.matrix.slice(0,plan.width).map(row=>row.filter(([j])=>j!==plan.width)),
        [0n,0n,...captures]);
      if(!linear.every((row,i)=>row.length===1&&row[0][0]===i&&row[0][1]===1n))return;
    }
  }
  const families=new Map(),rows=[],compiled=scalar?[plan]:plan.rows;
  let coefficientCount=0;
  for(const row of compiled){
    const coefficients=[];
    for(const component of row.components){
      const coefficient=evaluate(component.coefficient);
      if(!coefficient)continue;
      const {valuePower:p,indexPower:q}=component;
      families.set(p,Math.max(families.get(p)??0,q));
      coefficients.push({p,q,coefficient});coefficientCount++;
    }
    rows.push({coefficients,prefix:row.prefix});
  }
  const separable=compiled.some(row=>row.prefix)&&!compiled.some(row=>row.components.some(c=>c.indexPower>0));
  return {families,coefficientCount,separable,vector:!scalar,
    result(moments,length){
      env.set(names[2],BigInt(length));
      try{
        const values=rows.map((row,i)=>{
          let total=(scalar?seed:seed[i])+(row.prefix?evaluate(row.prefix.numerator)/row.prefix.denominator:0n);
          for(const {p,q,coefficient} of row.coefficients)total+=coefficient*moments.get(p)[q];
          return total;
        });
        return scalar?values[0]:Object.freeze(values);
      }finally{env.set(names[2],0n);}
    }};
}
export function addNativeMomentPoint(moments,value,p,index,sign){
  let contribution=p===1?value:p===2?value*value:value**BigInt(p);
  if(sign!==1n)contribution*=sign;
  moments[0]+=contribution;
  if(moments.length===1)return;
  const coordinate=BigInt(index);
  for(let j=1;j<moments.length;j++){
    contribution*=coordinate;moments[j]+=contribution;
  }
}
export function evaluateNativeMoments(plan,source){
  const entries=[...plan.families].map(([p,degree])=>[p,Array(degree+1).fill(0n)]);
  if(entries.length){
    let index=0;
    for(const value of nativeSequenceValues(source)){
      for(const [p,total] of entries)addNativeMomentPoint(total,value,p,index,1n);
      index++;
    }
  }
  return plan.result(new Map(entries),source.length);
}

// Exact moments of an admitted immutable numeric source. The resource
// pool owns reconstructible summaries, not the input collection. Identity
// is a weak key and the summary key contains range and power; coefficients
// and the requesting computation do not belong to it.
const momentPools=new WeakMap();
let unaccountedMoments;
function momentCache(resources){
  let c=resources===false?unaccountedMoments:momentPools.get(resources);
  if(c)return c;
  c={ids:new WeakMap(),serial:0,entries:new Map(),bytes:0};
  c.client=nativeResourceClient(resources,"native-polynomial-moments",target=>{
    while(c.bytes>target&&c.entries.size){
      const key=c.entries.keys().next().value;
      c.bytes-=c.entries.get(key).bytes;c.entries.delete(key);
    }
    return c.bytes;
  });
  if(resources===false)unaccountedMoments=c;else momentPools.set(resources,c);
  return c;
}
export function evaluateNativeMomentRange(plan,source,start=0,end=source.length,{resources=nativeResources,metrics}={}){
  if(!Array.isArray(source)||!Object.isFrozen(source)||!Number.isSafeInteger(start)||
    !Number.isSafeInteger(end)||start<0||end<start||end>source.length)
    throw new Error("GS moments: expected admitted immutable source range");
  if(!plan.families.size)return plan.result(new Map(),end-start);
  const cache=momentCache(resources);
  let id=cache.ids.get(source);
  if(id===undefined){id=++cache.serial;cache.ids.set(source,id);}
  const values=new Map(),missing=[];
  for(const [p,degree] of plan.families){
    const key=id+":"+start+":"+end+":"+p,prior=cache.entries.get(key);
    if(prior&&prior.total.length>degree){
      cache.entries.delete(key);cache.entries.set(key,prior);
      values.set(p,prior.total);
      if(metrics)metrics.momentHits++;
    }else{
      const total=Array(degree+1).fill(0n);
      missing.push({p,key,total});values.set(p,total);
    }
  }
  if(missing.length){
    // Scan a range once for every missing family, in its local
    // coordinates. The caller's recurrence already owns the origin.
    for(let i=start;i<end;i++){
      const value=source[i];
      for(const {p,total} of missing)addNativeMomentPoint(total,value,p,i-start,1n);
    }
    if(metrics){metrics.momentBuilds+=missing.length;metrics.sourceReads+=end-start;}
    for(const {key,total} of missing){
      const prior=cache.entries.get(key);
      if(prior){cache.entries.delete(key);cache.bytes-=prior.bytes;}
      const bytes=96+total.reduce((n,v)=>n+32+Math.ceil(v.toString(16).length/2),0);
      while(cache.entries.size>=128){
        const oldest=cache.entries.keys().next().value;
        cache.bytes-=cache.entries.get(oldest).bytes;cache.entries.delete(oldest);
      }
      cache.entries.set(key,{total:Object.freeze(total),bytes});cache.bytes+=bytes;
    }
    cache.client.update(cache.bytes);
  }
  return plan.result(values,end-start);
}

// Structural beta substitution of total pointwise producers. Each leaf
// has an independent origin in every enclosing map and in the fold.
// Origins are captures, not parts of the raw data-moment identity.
function segmentStep(segment,fold,foldCaptures){
  const a=variable("$acc",fold.resultType),v=variable("$value"),i=variable("$index"),
    parameters=[{name:a.name,type:a.type},{name:v.name,type:"int"},{name:i.name,type:"int"}],sources=[];
  function capture(source){
    const name="$c"+sources.length;parameters.push({name,type:"int"});sources.push(source);return variable(name);
  }
  const index=offsets=>offsets.length?add(i,capture({offsets})):i;
  let value=v;
  for(const {node,offsets} of segment.stages){
    const args=[value,index(offsets),...node.captures.map(operand=>capture({operand}))];
    value=replace(node.fn.body,new Map(node.fn.parameters.map((p,j)=>[p.name,args[j]])));
  }
  const args=[a,value,index(segment.offsets),...foldCaptures.map(operand=>capture({operand}))],
    [body]=shareNativeExpressionRoots([replace(fold.body,new Map(fold.parameters.map((p,j)=>[p.name,args[j]])))]);
  const step=Object.freeze({name:fold.name,parameters:Object.freeze(parameters.map(Object.freeze)),
    resultType:fold.resultType,requires:Object.freeze([]),ensures:Object.freeze([]),body,
    schema:"gs-code/native-execution-graph-v1",
    semanticHash:hashObject([parameters.map(p=>p.type),nativeExpressionObjectHash(body)])});
  const moments=fold.resultType==="int"?synthesizeAdditiveMomentPlan(step):synthesizeVectorAdditiveMomentPlan(step),
    counted=moments?undefined:countedFoldRecurrence(step);
  if(!moments&&!counted)return;
  return {step,sources,counted};
}
export function nativePolynomialDemandPlan(expression,functions){
  if(!candidate(expression))return;
  const prior=plans.get(expression);
  if(prior&&prior.dependencies.every(([name,fn])=>functions.get(name)===fn))return prior.plan;
  const dependencies=[],lookup=name=>{const fn=functions.get(name);dependencies.push([name,fn]);return fn;};
  const operands=[],nodes=[],checkpoints=[],segments=[];
  let virtual=0,work=0,plan;
  const exhausted=Symbol("polynomial demand effort");
  function operand(expression){operands.push(expression);return operands.length-1;}
  function node(fields){
    const n={...fields,id:nodes.length};nodes.push(n);
    const at=operands.length-1;
    (checkpoints[at]??=[]).push(n);return n;
  }
  function producer(e){
    if(++work>64)throw exhausted;
    if(e.op==="map_ints"){
      const fn=lookup(e.callee);
      if(mapEligible(fn)){
        const input=producer(e.args[0]),captures=e.args.slice(1).map(operand);
        virtual++;return node({kind:"map",input,fn,captures});
      }
    }
    if(e.op==="ints_concat"){
      const left=producer(e.args[0]),right=producer(e.args[1]);
      virtual++;return node({kind:"concat",left,right});
    }
    return node({kind:"leaf",operand:operand(e)});
  }
  function collect(n,offsets=[],maps=[]){
    if(n.kind==="leaf"){
      segments.push({operand:n.operand,id:n.id,offsets,
        stages:maps.slice().reverse().map(({node,origin})=>({node,offsets:offsets.slice(origin)}))});
    }else if(n.kind==="map")collect(n.input,offsets,[...maps,{node:n,origin:offsets.length}]);
    else{collect(n.left,offsets,maps);collect(n.right,[...offsets,n.left.id],maps);}
  }
  try{
    const root=producer(expression.args[0]);
    if(virtual){
      collect(root);
      const tail=expression.args.slice(1).map(operand);
      if(expression.op==="fold"){
        const fn=lookup(expression.callee);
        if(fn&&fn.requires.length===0&&["int","ints"].includes(fn.resultType)&&
          fn.parameters.slice(1).every(p=>p.type==="int")){
          const composed=segments.map(segment=>segmentStep(segment,fn,tail.slice(1)));
          if(composed.every(Boolean))plan={op:expression.op,operands,checkpoints,segments,root:root.id,tail,composed};
        }
      }else plan={op:expression.op,operands,checkpoints,segments,root:root.id,tail};
    }
  }catch(error){if(error!==exhausted)throw error;}
  if(Object.isFrozen(expression))plans.set(expression,{dependencies,plan});
  return plan;
}
export function createNativePolynomialAdmission(){return {values:[],lengths:[],persistent:[]};}
export function admitNativePolynomialOperand(plan,admission,value){
  const {values,lengths,persistent}=admission,index=values.length;
  values.push(value);
  // Check each producer at the point where the original eager evaluator
  // would finish it. In particular a concat overflow cannot be reordered
  // past a later capture or fallback that may fail.
  for(const n of plan.checkpoints[index]??[]){
    if(n.kind==="leaf"){
      lengths[n.id]=value.length;persistent[n.id]=isNativePersistentSequence(value);
    }else if(n.kind==="map"){
      lengths[n.id]=lengths[n.input.id];persistent[n.id]=persistent[n.input.id]&&lengths[n.id]>=1024;
    }else{
      const a=lengths[n.left.id],b=lengths[n.right.id],p=persistent[n.left.id]||persistent[n.right.id];
      if(a+b>4294967295){
        if(p)throw new Error("GS persistent sequence: unrepresentable sequence length");
        throw new RangeError("Invalid array length");
      }
      lengths[n.id]=a+b;persistent[n.id]=p&&(a===0?persistent[n.right.id]:b===0?persistent[n.left.id]:true);
    }
  }
}
export function executeNativePolynomialDemand(plan,{values,lengths},runtime){
  const {evaluateTerm,evaluateStep,observe,moment,counted}=runtime,
    offset=ids=>ids.reduce((sum,id)=>sum+lengths[id],0),length=lengths[plan.root];
  // Length and point observations are sufficient for selection and every
  // origin. Do not observe or materialize any unselected mapped element.
  for(const segment of plan.segments)observe?.("ints_len",[values[segment.operand]]);
  if(plan.op==="ints_len")return BigInt(length);
  if(plan.op==="ints_get"){
    const [index,fallback]=plan.tail.map(i=>values[i]);
    if(index<0n||index>=BigInt(length))return fallback;
    const coordinate=Number(index);
    for(const segment of plan.segments){
      const local=coordinate-offset(segment.offsets);
      if(local<0||local>=lengths[segment.id])continue;
      const source=values[segment.operand];
      observe?.("ints_get",[source,BigInt(local),fallback]);
      let value=nativeSequenceAt(source,local);
      for(const {node,offsets} of segment.stages)value=evaluateStep(node.fn,
        [value,BigInt(local+offset(offsets)),...node.captures.map(i=>values[i])]);
      return value;
    }
    throw new Error("Invalid polynomial demand coordinate");
  }
  let seed=values[plan.tail[0]];
  for(let s=0;s<plan.segments.length;s++){
    const segment=plan.segments[s],source=values[segment.operand];
    if(!source.length)continue;
    const {step,sources,counted:recurrence}=plan.composed[s],
      captures=sources.map(c=>c.offsets?BigInt(offset(c.offsets)):values[c.operand]);
    observe?.("fold",[source,seed,...captures],step);
    if(recurrence){
      seed=counted(BigInt(source.length),seed,captures,recurrence,(a,i,...cs)=>evaluateStep(step,[a,0n,i,...cs]));
      continue;
    }
    const specialized=specializeNativeMoments(step,captures,seed,evaluateTerm);
    if(specialized){seed=moment?.(source,specialized)??evaluateNativeMoments(specialized,source);continue;}
    // A capture-specialized nonidentity multiplier or a mismatched
    // vector seed remains the exact composed step, including its first
    // shape-establishing transition. No materialized producer is needed.
    let i=0n;
    for(const value of nativeSequenceValues(source))seed=evaluateStep(step,[seed,value,i++,...captures]);
  }
  return seed;
}
