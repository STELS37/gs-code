// One exact demand algebra for length-preserving polynomial producers.
// The source IR and eager operand order remain authoritative. A producer
// can be skipped only when its element transformation is total and the
// receiving transition has an independently established refinement.
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots,nativeExpressionObjectHash} from "./native-expression-graph.mjs";
import {synthesizeAdditiveMomentPlan,synthesizeVectorAdditiveMomentPlan,synthesizeJointAdditiveMomentPlan,translateNativeMoments} from "./native-fold-synthesis.mjs";
import {countedFoldRecurrence} from "./native-recurrence-state.mjs";
import {evaluateExactMatrixRows} from "./native-recurrence-state.mjs";
import {isNativePersistentSequence,nativeSequenceAt,nativeSequenceValues,reduceNativeAlignedSequenceBlocks} from "./native-persistent-sequence.mjs";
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
// Specialize the shared partition over several independent numeric
// sources. Independent index terms retain their proved discrete prefix.
export function specializeNativeJointMoments(fn,evaluateTerm){
  const plan=synthesizeJointAdditiveMomentPlan(fn);
  if(!plan)return;
  const env=new Map(),families=new Map(),components=[];
  for(const component of plan.components){
    const coefficient=evaluateTerm(component.coefficient,env);
    if(!coefficient)continue;
    const key=JSON.stringify(component.powers),degree=component.indexPower,
      prior=families.get(key);
    if(!prior||prior.degree<degree)families.set(key,{powers:component.powers,degree});
    components.push({key,degree,coefficient});
  }
  return {families,coordinateCount:fn.parameters.length-2,
    result(moments,length){
      env.set(fn.parameters[1].name,BigInt(length));
      try{
        let value=plan.prefix?evaluateTerm(plan.prefix.numerator,env)/plan.prefix.denominator:0n;
        for(const {key,degree,coefficient} of components)value+=coefficient*moments.get(key)[degree];
        return value;
      }finally{env.clear();}
    }};
}

// All numerical requests use the same sparse monomial identity. Zero
// powers are absent. Factors are ordered by immutable source identity;
// aliases combine their powers. Reordering arguments therefore changes
// neither the cache entry nor its resource residency.
// Coordinate streams are exact affine maps of the logical row. Their
// physical first cell, stride and length identify numerical summaries;
// the caller's absolute index origin does not.
function momentPosition(f,row){return Number(f.intercept+BigInt(f.stride)*BigInt(row));}
function momentIdentity(cache,sources,origins,strides,powers,start,end){
  const factors=new Map();
  for(const [index,power] of powers){
    if(!power)continue;
    const source=sources[index],origin=origins[index],stride=end-start<=1?0:strides[index],
      intercept=BigInt(origin)-BigInt(start)*BigInt(stride);
    let id=cache.ids.get(source);
    if(id===undefined){id=++cache.serial;cache.ids.set(source,id);}
    const coordinate=id+":"+stride+":"+intercept,existing=factors.get(coordinate);
    if(existing)existing.power+=power;
    else factors.set(coordinate,{id,coordinate,source,origin,stride,intercept,power});
  }
  const ordered=[...factors.values()].sort((a,b)=>a.id-b.id||a.origin-b.origin||a.stride-b.stride);
  return {key:JSON.stringify([end-start,ordered.map(f=>[f.id,f.origin,f.stride,f.power])]),factors:ordered};
}

// Gather the demanded monomial families before scanning. An ordered
// boundary sweep shares overlapping ranges, including different local
// index origins. Each demanded source cell and each distinct power at
// that cell is read or computed once. Only finished summaries enter
// the resource-accounted cache.
// The exact numeric summaries of resident input blocks belong to the
// same bounded demand scope as all other derived values. Their identity
// contains only source node capabilities, relative views and powers.
// Neither a source revision, a coefficient, nor an absolute index is
// part of a block key. Translate the moment vector when joining blocks.
function residentMomentSegment(items,start,end,summary,metrics){
  const sources=[],origins=[],strides=[],indices=new Map(),demands=items.map(item=>{
    const factors=item.factors.map(f=>{
      if(!indices.has(f.coordinate)){
        indices.set(f.coordinate,sources.length);sources.push(f.source);origins.push(momentPosition(f,start));strides.push(f.stride);
      }
      return {column:indices.get(f.coordinate),power:f.power};
    });
    return {item,factors,columns:factors.map(f=>f.column),degree:item.degree};
  }),work={};
  function key(d,views,count){
    const factors=new Map();
    for(let i=0;i<views.length;i++){
      const v=views[i],id=summary.id(v.node),coordinate=id+":"+v.offset+":"+v.stride,
        prior=factors.get(coordinate);
      if(prior)prior.power+=d.factors[i].power;
      else factors.set(coordinate,{id,offset:v.offset,stride:v.stride,power:d.factors[i].power});
    }
    return "joint-moment-block:"+JSON.stringify([count,
      [...factors.values()].sort((a,b)=>a.id-b.id||a.offset-b.offset||a.stride-b.stride)
        .map(f=>[f.id,f.offset,f.stride,f.power])]);
  }
  const empty=d=>Array(d.degree+1).fill(0n);
  const results=reduceNativeAlignedSequenceBlocks(sources,start,end,demands,{
    empty,
    read(d,views,count){
      const value=summary.get(key(d,views,count));
      if(value?.length>d.degree)return value;
    },
    write(d,views,count,total){
      const k=key(d,views,count),prior=summary.get(k);
      if(prior?.length>=total.length)return;
      const bytes=64+total.reduce((n,v)=>n+32+Math.ceil(v.toString(16).length/2),0);
      if(!summary.put(k,Object.freeze(total),bytes)&&metrics)
        metrics.blockRetentionMisses=(metrics.blockRetentionMisses??0)+1;
    },
    block(missing,columns,count){
      // Share powers of the same source at each row across all missing
      // moment families. No intermediate input or output vector.
      const values=new Map(missing.map(d=>[d,empty(d)])),powerIds=new Map(),powers=[],row=new Map(),
        assignments=missing.map(d=>d.factors.map(f=>{
          const k=f.column+":"+f.power;
          if(!powerIds.has(k)){powerIds.set(k,powers.length);powers.push({...f});}
          return powerIds.get(k);
        }));
      for(let i=0;i<count;i++){
        for(const [c,v] of columns)row.set(c,v.values[v.offset+i*v.stride]);
        for(const f of powers){
          const x=row.get(f.column);
          f.value=f.power===1?x:f.power===2?x*x:x**BigInt(f.power);
        }
        const index=BigInt(i);
        for(let j=0;j<missing.length;j++){
          const d=missing[j],total=values.get(d),ids=assignments[j];
          let term=ids.length?powers[ids[0]].value:1n;
          for(let k=1;k<ids.length;k++)term*=powers[ids[k]].value;
          total[0]+=term;
          for(let q=1;q<total.length;q++){term*=index;total[q]+=term;}
        }
      }
      return values;
    },
    combine(d,left,right,cut){
      const shifted=translateNativeMoments(right.slice(0,d.degree+1),BigInt(cut));
      return shifted.map((v,i)=>v+left[i]);
    }
  },work,origins,strides);
  for(const d of demands){
    const item=d.item,total=translateNativeMoments(results.get(d).slice(0,d.degree+1),BigInt(start-item.start));
    for(let i=0;i<total.length;i++)item.total[i]+=total[i];
  }
  if(metrics){
    metrics.sourceReads+=work.sourceReads??0;
    for(const [from,to] of [["reusedBlocks","blockHits"],["reusedElements","blockReusedElements"],
      ["evaluatedBlocks","blockBuilds"],["evaluatedElements","blockEvaluatedRows"],["compositions","blockCompositions"]])
      metrics[to]=(metrics[to]??0)+(work[from]??0);
  }
}

// A constant coordinate belongs to the coefficient, not to the
// varying data family. The all-constant basis is the ordered sum of
// unit moments; use the existing exact translation law and binary
// composition instead of visiting every row.
function unitMomentVector(length,degree){
  let n=BigInt(length),size=1n,used=0n,total=Array(degree+1).fill(0n),
    block=[1n,...Array(degree).fill(0n)];
  while(n){
    if(n&1n){
      const shifted=translateNativeMoments(block,used);
      total=total.map((v,i)=>v+shifted[i]);used+=size;
    }
    n>>=1n;
    if(n){const shifted=translateNativeMoments(block,size);block=block.map((v,i)=>v+shifted[i]);size*=2n;}
  }
  return total;
}
const scaledMoments=(total,scale)=>scale===1n?total:Object.freeze(total.map(v=>scale*v));

export function evaluateNativeMomentBatch(requests,{resources=nativeResources,metrics,blockSummary}={}){
  if(!requests.length)return [];
  const cache=blockSummary?{ids:new WeakMap(),serial:0}:momentCache(resources),misses=new Map(),answers=[],
    constants=new WeakMap(),units=new Map();
  function fixed(source,index){
    let entries=constants.get(source);
    if(!entries){entries=new Map();constants.set(source,entries);}
    if(!entries.has(index)){
      entries.set(index,nativeSequenceAt(source,index));
      if(metrics){metrics.sourceReads++;metrics.constantReads=(metrics.constantReads??0)+1;}
    }
    return entries.get(index);
  }
  const hit=shared=>{
    if(metrics){metrics.momentHits++;if(shared)metrics.momentShares=(metrics.momentShares??0)+1;}
  };
  for(const {sources,start,end,families,origins=sources.map(()=>start),strides=sources.map(()=>1)} of requests){
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||
      origins.length!==sources.length||strides.length!==sources.length||
      sources.some((s,i)=>{
        if(!(Array.isArray(s)||blockSummary&&isNativePersistentSequence(s))||!Object.isFrozen(s)||
          !Number.isSafeInteger(origins[i])||!Number.isSafeInteger(strides[i]))return true;
        if(start===end)return false;
        const first=origins[i],last=BigInt(first)+BigInt(strides[i])*BigInt(end-start-1);
        return first<0||first>=s.length||last<0n||last>=BigInt(s.length);
      }))throw new Error("GS moments: expected admitted immutable source range");
    const values=new Map();answers.push(values);
    for(const [label,{powers,degree}] of families){
      let scale=1n;
      const varying=[];
      // A singleton has no varying coordinates either, but keeping its
      // normal one-cell identity lets existing numeric block summaries
      // share the same demand as a larger partition's boundary leaf.
      for(const [i,p] of powers){
        if(end-start>1&&strides[i]===0)scale*=fixed(sources[i],origins[i])**BigInt(p);
        else varying.push([i,p]);
      }
      if(varying.length!==powers.length&&metrics)metrics.constantFamilies=(metrics.constantFamilies??0)+1;
      if(start===end||scale===0n){values.set(label,Object.freeze(Array(degree+1).fill(0n)));continue;}
      if(!varying.length){
        const k=end-start+":"+degree;
        if(!units.has(k))units.set(k,Object.freeze(unitMomentVector(end-start,degree)));
        values.set(label,scaledMoments(units.get(k),scale));
        if(metrics)metrics.constantOnlyFamilies=(metrics.constantOnlyFamilies??0)+1;
        continue;
      }
      const {key,factors}=momentIdentity(cache,sources,origins,strides,varying,start,end),
        prior=cache.entries?.get(key);
      if(prior&&prior.total.length>degree){
        cache.entries.delete(key);cache.entries.set(key,prior);values.set(label,scaledMoments(prior.total,scale));hit(false);continue;
      }
      let item=misses.get(key);
      if(!item){
        item={key,factors,start,end,degree,outputs:[]};misses.set(key,item);
      }else{item.degree=Math.max(item.degree,degree);hit(true);}
      item.outputs.push([values,label,scale]);
    }
  }
  const events=new Map(),active=new Set();
  function event(index){
    if(!events.has(index))events.set(index,{add:[],remove:[]});
    return events.get(index);
  }
  for(const item of misses.values()){
    item.total=Array(item.degree+1).fill(0n);
    if(item.start<item.end){
      event(item.start).add.push(item);
      event(item.end).remove.push(item);
    }
  }
  const boundaries=[...events.keys()].sort((a,b)=>a-b);
  if(metrics&&boundaries.length)metrics.momentSweeps=(metrics.momentSweeps??0)+1;
  for(let at=0;at+1<boundaries.length;at++){
    const start=boundaries[at],end=boundaries[at+1],e=events.get(start);
    for(const item of e.remove)active.delete(item);
    for(const item of e.add)active.add(item);
    if(!active.size)continue;
    const items=[...active];
    if(blockSummary){
      residentMomentSegment(items,start,end,blockSummary,metrics);
      if(metrics){
        metrics.momentRows=(metrics.momentRows??0)+end-start;
        metrics.momentPasses=(metrics.momentPasses??0)+1;
      }
      continue;
    }
    const columns=new Map(),cells=[],powers=[],row=[];
    for(const item of items){
      item.indices=item.factors.map(f=>{
        if(!columns.has(f.coordinate)){
          columns.set(f.coordinate,{source:cells.length,exponents:new Map()});cells.push(f);
        }
        const c=columns.get(f.coordinate);
        if(!c.exponents.has(f.power)){
          c.exponents.set(f.power,powers.length);powers.push({source:c.source,power:f.power});
        }
        return c.exponents.get(f.power);
      });
    }
    if(cells.length===1&&powers.length===items.length&&items.every(item=>item.factors.length===1)){
      // Keep the lean univariate path when no power is duplicated.
      const {source,stride}=cells[0],origin=momentPosition(cells[0],start);
      for(let i=start;i<end;i++){
        const value=source[origin+(i-start)*stride];
        for(const item of items)addNativeMomentPoint(item.total,value,item.factors[0].power,i-item.start,1n);
      }
    }else{
      const origins=cells.map(f=>momentPosition(f,start));
      for(let i=start;i<end;i++){
        for(let c=0;c<cells.length;c++)row[c]=cells[c].source[origins[c]+(i-start)*cells[c].stride];
        for(const factor of powers){
          const value=row[factor.source],p=factor.power;
          factor.value=p===1?value:p===2?value*value:value**BigInt(p);
        }
        for(const item of items){
          let contribution=item.indices.length?powers[item.indices[0]].value:1n;
          for(let j=1;j<item.indices.length;j++)contribution*=powers[item.indices[j]].value;
          item.total[0]+=contribution;
          if(item.degree){
            const coordinate=BigInt(i-item.start);
            for(let q=1;q<item.total.length;q++){contribution*=coordinate;item.total[q]+=contribution;}
          }
        }
      }
    }
    if(metrics){
      metrics.sourceReads+=(end-start)*cells.length;
      metrics.momentRows=(metrics.momentRows??0)+end-start;
      metrics.momentPasses=(metrics.momentPasses??0)+1;
    }
  }
  if(metrics){
    metrics.momentBuilds+=misses.size;
    metrics.jointMomentBuilds=(metrics.jointMomentBuilds??0)+
      [...misses.values()].filter(item=>item.factors.length>1).length;
  }
  for(const {key,total,outputs} of misses.values()){
    if(blockSummary){
      const frozen=Object.freeze(total);
      for(const [values,label,scale] of outputs)values.set(label,scaledMoments(frozen,scale));
      continue;
    }
    const prior=cache.entries.get(key);
    if(prior){cache.entries.delete(key);cache.bytes-=prior.bytes;}
    const frozen=Object.freeze(total),bytes=96+key.length*2+total.reduce((n,v)=>n+32+Math.ceil(v.toString(16).length/2),0);
    while(cache.entries.size>=128){
      const oldest=cache.entries.keys().next().value;
      cache.bytes-=cache.entries.get(oldest).bytes;cache.entries.delete(oldest);
    }
    cache.entries.set(key,{total:frozen,bytes});cache.bytes+=bytes;
    for(const [values,label,scale] of outputs)values.set(label,scaledMoments(frozen,scale));
  }
  if(!blockSummary&&misses.size)cache.client.update(cache.bytes);
  return answers;
}
export function evaluateNativeMomentRange(plan,source,start=0,end=source.length,options){
  const families=new Map([...plan.families].map(([p,degree])=>[p,{powers:[[0,p]],degree}]));
  const [moments]=evaluateNativeMomentBatch([{sources:[source],start,end,families}],options);
  return plan.result(moments,end-start);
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
// After a stable filter prefix every length-preserving map and the
// receiving fold have the same ordinal. Reuse the existing composed
// segment certificate and its coefficient-independent moment basis.
// A weak declaration trie retains only symbolic compositions, never
// admitted values or sequence roots. Coefficient changes need no new
// polynomial certificate.
const ordinalStreamPlans=new WeakMap();
function ordinalStreamComposition(stages,fold,captures){
  const cacheable=Object.isFrozen(fold)&&stages.every(s=>Object.isFrozen(s.fn));
  let node;
  if(cacheable){
    if(!ordinalStreamPlans.has(fold))ordinalStreamPlans.set(fold,{next:new WeakMap()});
    node=ordinalStreamPlans.get(fold);
    for(const {fn} of stages){
      if(!node.next.has(fn))node.next.set(fn,{next:new WeakMap()});
      node=node.next.get(fn);
    }
    if(Object.hasOwn(node,"composed"))return node.composed;
  }
  let index=0;
  const admit=xs=>xs.map(()=>index++),
    segment={offsets:[],stages:stages.map(s=>({offsets:[],node:{fn:s.fn,captures:admit(s.captures)}}))},
    composed=segmentStep(segment,fold,admit(captures));
  if(node)node.composed=composed;
  return composed;
}
export function specializeNativeOrdinalStream(stages,fold,captures,seed,evaluateTerm){
  if(typeof seed!=="bigint"||!fold||fold.resultType!=="int"||fold.requires.length||
    fold.parameters.some(p=>p.type!=="int")||!isNativeArithmeticRegion(fold.body)||
    captures.length!==fold.parameters.length-3||captures.some(v=>typeof v!=="bigint")||
    stages.some(s=>!mapEligible(s.fn)||s.captures.length!==s.fn.parameters.length-2||
      s.captures.some(v=>typeof v!=="bigint")))return;
  const values=[...stages.flatMap(s=>s.captures),...captures],
    composed=ordinalStreamComposition(stages,fold,captures);
  if(!composed)return;
  const bound=composed.sources.map(s=>values[s.operand]),
    plan=specializeNativeMoments(composed.step,bound,seed,evaluateTerm);
  if(plan)return plan;
  // A wholly value-independent polynomial has only a discrete prefix,
  // not a numerical moment family. Retain the filtered cardinality.
  const recurrence=composed.counted;
  if(recurrence&&recurrence.schema!=="gs-code/affine-state-recurrence-v1"){
    return {families:new Map(),result(_moments,length){
      const env=new Map([[recurrence.parameters[recurrence.index],BigInt(length)],
        ...recurrence.parameters.slice(recurrence.index+1).map((name,i)=>[name,bound[i]])]);
      return seed+evaluateTerm(recurrence.numerator,env)/recurrence.denominator;
    }};
  }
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
