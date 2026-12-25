import { nativeDependencies, nativeFunctionTotal } from './native-language.mjs';
import { isNativeGenericSequenceType, nativeRecordFields } from './native-values.mjs';
import { additivePolynomialRecurrence, sameTerms, termExpression } from './native-recurrence-scaled.mjs';
import { countedRecurrence, countedFoldRecurrence, exactIntegerRowBasis } from './native-recurrence-state.mjs';
import { synthesizeVectorFold } from './native-vector-fold.mjs';
import { nativeSequenceBuilderPlan } from './native-owned-sequence.mjs';
import { nativeExpressionObjectHash, mapNativeExpressionGraph, nativeExpressionReferenceStats, shareNativeExpressionRoots } from './native-expression-graph.mjs';
import { composeNativeTotalCalls } from './native-codegen.mjs';
import { nativeComponentIndex } from './native-components.mjs';
import { nativeFoldAbsorption } from './native-semantics.mjs';
import { createNativeIntegerBasis, isNativeArithmeticRegion } from './native-polynomial.mjs';
import { hashObject } from './snapshot.mjs';

// Demand-directed finite-sequence lowering. The accepted typed program
// remains unchanged. Only producers with total element transformations
// may be virtualized; an eager partial producer remains an operand.


// An equality reduction can be answered by one shared exact key
// directory, independently of its seed, query and reduction kind.
// Admit typed paths/products, not arbitrary textual key encodings.
const keyedFoldPlans=new WeakMap();
export function nativeEqualityFoldPlan(fn){
  if(!fn||fn.parameters.length<3)return;
  if(keyedFoldPlans.has(fn))return keyedFoldPlans.get(fn);
  function describe(){
    const [acc,row,index]=fn.parameters,body=fn.body,
      variable=(e,p)=>e.op==="var"&&e.name===p.name&&e.type===p.type,
      literal=(e,value)=>e.op==="literal"&&e.type==="int"&&e.value===String(value);
    let kind,predicate;
    if(acc.type==="bool"&&["and","or"].includes(body.op)&&body.args.some(e=>variable(e,acc))){
      kind=body.op==="and"?"all":"any";predicate=body.args.find(e=>!variable(e,acc));
    }else if(acc.type==="int"&&body.op==="add"&&body.args.some(e=>variable(e,acc))){
      const term=body.args.find(e=>!variable(e,acc));
      if(term?.op==="if"&&literal(term.args[1],1)&&literal(term.args[2],0)){
        kind="count";predicate=term.args[0];
      }
    }else if(acc.type==="int"&&body.op==="if"&&variable(body.args[1],index)&&variable(body.args[2],acc)){
      const guard=body.args[0],gate=e=>
        e.op==="lt"&&variable(e.args[0],acc)&&literal(e.args[1],0)||
        e.op==="gt"&&literal(e.args[0],0)&&variable(e.args[1],acc);
      if(guard.op==="and"&&guard.args.some(gate)){
        kind="first";predicate=guard.args.find(e=>!gate(e));
      }
    }
    if(!predicate||!["eq","ne"].includes(predicate.op)||kind==="first"&&predicate.op!=="eq")return;
    const keyType=predicate.args[0].type;
    function leaves(type,prefix=[]){
      if(["int","bool","text"].includes(type))return [{type,path:prefix}];
      const fields=nativeRecordFields(type);
      if(!fields)return;
      const parts=[];
      for(const field of fields){
        const child=leaves(field.type,[...prefix,field.name]);if(!child)return;
        parts.push(...child);
      }
      return parts;
    }
    const queryLeaves=leaves(keyType);if(!queryLeaves)return;
    function path(e){
      if(variable(e,row))return [];
      if(e.op==="field"){
        const p=path(e.args[0]);
        if(p)return [...p,e.args[1].value];
      }
    }
    function projection(e){
      const p=path(e);
      if(p)return leaves(e.type,p);
      if(e.op!=="record")return;
      const fields=new Map(),parts=[];
      for(let i=0;i<e.args.length;i+=2)fields.set(e.args[i].value,e.args[i+1]);
      for(const field of nativeRecordFields(e.type)??[]){
        const child=projection(fields.get(field.name));if(!child)return;
        parts.push(...child);
      }
      return parts;
    }
    const keyEncoder=parts=>v=>JSON.stringify(parts.map(({type,path})=>{
      const cell=path.reduce((a,k)=>a[k],v);
      return type==="int"?String(cell):cell;
    }));
    const independent=e=>!mapNativeExpressionGraph([e],(n,args)=>
      n.op==="var"&&[acc,row,index].some(p=>n.name===p.name)||!!args?.some(Boolean))[0];
    for(const [key,query] of [predicate.args,[predicate.args[1],predicate.args[0]]]){
      const p=projection(key);
      if(!p||!independent(query))continue;
      // Canonical typed leaf paths erase equivalent record construction
      // geometry without materializing a temporary product per row.
      return {kind,complement:predicate.op==="ne",query,keyOf:keyEncoder(queryLeaves),project:keyEncoder(p),
        identity:JSON.stringify([row.type,keyType,p])};
    }
  }
  const plan=describe();keyedFoldPlans.set(fn,plan);return plan;
}

const programCache=new WeakMap(),localProgramCache=new WeakMap(),functionCache=new WeakMap(),localFunctionCache=new WeakMap(),foldDependencies=new WeakMap();
const collectionOperations=new Set(["map_ints","map","filter","fold","seq_fold","iterate","ints_len","ints_get","ints_concat","seq_len","seq_get","seq_concat"]);
const compositionRoots=new Set([...collectionOperations,"call","record","ints"]);
class PlanBudget extends Error {}

// Fold and counted iteration use one checked discrete antiderivative.
// The existing fold emitter retains its affine (degree <= 1) specialization.
function affineRecurrence(fn){
  const recurrence=additivePolynomialRecurrence(fn,{index:2,ignored:[1]});
  if(recurrence&&recurrence.degree<=1)return {...recurrence,key:Number(recurrence.zeroBase)+":"+Number(recurrence.zeroSlope)};
}
function usedFolds(fn){
  if(!foldDependencies.has(fn)){
    const names=new Set(),seen=new Set(),pending=[fn.body,...fn.requires];
    while(pending.length){
      const e=pending.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="fold"||e.op==="seq_fold"||e.op==="iterate")names.add(e.op+":"+e.callee);
      for(const child of e.args??[])pending.push(child);
    }
    foldDependencies.set(fn,Object.freeze([...names]));
  }
  return foldDependencies.get(fn);
}

// Independent total demands commute across one admitted source. Factor
// unary producer chains by their exact prefix, not their final shape.
// Cheap closed forms and direct static index/length queries remain
// independent; partial transitions retain the original evaluation order.
function foldProduct(root,isTotal,recurrenceFor){
  if(!["ints","record"].includes(root.op)||root.args.length<2)return;
  const groups=new Map(),stage=e=>["map_ints","map","filter"].includes(e.op)&&isTotal(e.callee);
  for(const [index,e] of root.args.entries()){
    let kind,source;
    if(["fold","seq_fold"].includes(e.op)&&["int","bool"].includes(e.type)&&isTotal(e.callee)&&
      !(e.op==="fold"&&(recurrenceFor(e.callee,"fold")||
        e.args[0].op==="var"&&recurrenceFor(e.callee,"fold-count")))){
      kind="fold";source=e.args[0];
    }else if(["ints_len","seq_len","ints_get","seq_get"].includes(e.op)){
      kind=e.op.endsWith("_len")?"length":"get";source=e.args[0];
    }else if(stage(e)){kind="copy";source=e;}
    else continue;
    const chain=[];let base=source;
    while(stage(base)){chain.push(base);base=base.args[0];}
    if((kind==="get"||kind==="length")&&!chain.some(e=>e.op==="filter"))continue;
    if(kind==="copy"&&!chain.length)continue;
    const key=nativeExpressionObjectHash(base);
    let group=groups.get(key);if(!group)groups.set(key,group=[]);
    group.push({index,kind,base,chain:chain.reverse()});
  }
  const selected=new Map();let serial=0;
  for(const group of groups.values())if(group.length>1){
    for(const demand of group)selected.set(demand.index,{...demand,group:serial});
    serial++;
  }
  if(selected.size)return selected;
}
function extract(root,isTotal,recurrenceFor,appendFor,absorptionFor){
  const op=root.op,product=foldProduct(root,isTotal,recurrenceFor),
    absorption=["fold","seq_fold"].includes(op)?absorptionFor(root.callee):undefined;
  const streamAppend=e=>{
    if(e.op!=="fold"||e.args[1].op!=="ints"||e.args[1].args.length||!isTotal(e.callee))return;
    const append=appendFor(e.callee);
    if(append?.kind==="append"&&append.guard&&append.independent)return append;
  };
  const append=op==="fold"||op==="iterate"?appendFor(root.callee):undefined;
  const builder=append?Object.freeze({sink:Object.freeze({kind:"append-builder",op,append}),
    operands:Object.freeze(root.args.slice()),nodes:Object.freeze([]),steps:Object.freeze([]),
    demand:append.kind==="set"?"indexed-builder":"append-builder",removedMaterializations:1,removedFullPasses:0,finalMaterialization:true}):undefined;
  const rootStream=append&&streamAppend(root);
  if(builder&&!rootStream)return builder;
  // Direct length demands keep eager source admission. Existing fused
  // producer plans remain preferable when a source is itself a producer.
  const fromLength=op==="fold"&&!builder&&root.args[0].op==="var",
    counted=op==="iterate"?recurrenceFor(root.callee,op):fromLength?recurrenceFor(root.callee,"fold-count"):undefined;
  if(counted){
    const recurrence=counted;
    if(recurrence.schema==="gs-code/affine-state-recurrence-v1"){
      return Object.freeze({sink:Object.freeze({kind:"state-power",recurrence,step:root.callee,fromLength}),
        operands:Object.freeze(root.args.slice()),nodes:Object.freeze([]),steps:Object.freeze(recurrence.vector||recurrence.events?[root.callee]:[]),
        demand:"state-power",removedMaterializations:0,removedFullPasses:1,finalMaterialization:recurrence.vector});
    }
    return Object.freeze({sink:Object.freeze({kind:"counted-polynomial",recurrence,fromLength}),
      operands:Object.freeze(root.args.slice()),nodes:Object.freeze([]),steps:Object.freeze([]),
      demand:"counted-polynomial",removedMaterializations:0,removedFullPasses:1,finalMaterialization:false});
  }
  if(op==="iterate")return;
  if(!product&&!["map_ints","map","filter","fold","seq_fold","ints_len","ints_get","ints_concat","seq_len","seq_get","seq_concat"].includes(op))return;
  if(op==="filter"&&!isTotal(root.callee))return;
  const candidate=op==="fold"&&!builder?recurrenceFor(root.callee,op):undefined;
  const vectorComposition=candidate?.schema==="gs-code/affine-vector-fold-v1"?candidate:undefined;
  const composition=vectorComposition??(candidate?.schema==="gs-code/affine-fold-v1"?candidate:undefined),recurrence=composition?undefined:candidate;
  if(!product&&root.args[0].type!=="ints"&&!isNativeGenericSequenceType(root.args[0].type)&&!((rootStream||recurrence||composition||absorption)&&root.args[0].type==="text"))return builder;
  const operands=[],nodes=[];
  let removed=0,work=0;
  const tick=()=>{if(++work>192)throw new PlanBudget();};
  const operand=e=>{
    tick();
    const id=operands.length;
    operands.push(e);return id;
  };
  function node(fields){
    tick();
    const n=Object.freeze({id:nodes.length,...fields});nodes.push(n);return n;
  }
  function producer(e){
    tick();
    if(["map_ints","map","filter"].includes(e.op)&&isTotal(e.callee)){
      const input=producer(e.args[0]),captures=e.args.slice(1).map(operand);
      removed++;return node({kind:e.op==="filter"?"filter":"map",input,step:e.callee,captures:Object.freeze(captures)});
    }
    const append=streamAppend(e);
    if(append){
      const input=producer(e.args[0]),captures=e.args.slice(2).map(operand);
      removed++;return node({kind:"guarded-append",input,append,captures:Object.freeze(captures)});
    }
    if(e.op==="ints_concat"||e.op==="seq_concat"){
      const left=producer(e.args[0]),right=producer(e.args[1]);
      removed++;return node({kind:"concat",left,right});
    }
    return node({kind:"leaf",operand:operand(e),type:e.type});
  }
  try{
    let input,sink;
    if(product){
      const outputs=[],groups=[];
      let stageOccurrences=0,materialized=0,foldOccurrences=0;
      for(const [index,e] of root.args.entries()){
        const descriptor=product.get(index);
        if(!descriptor){outputs.push(Object.freeze({operand:operand(e)}));continue;}
        const {group,kind,base,chain}=descriptor;
        if(kind==="fold")foldOccurrences++;
        const entry=groups[group]??(groups[group]={input:producer(base),stages:[],demands:[],prefixes:new Map(),identities:new Map()});
        let parent=-1;
        for(const stage of chain){
          tick();stageOccurrences++;
          const key=nativeExpressionObjectHash(stage);
          if(!entry.prefixes.has(key)){
            entry.prefixes.set(key,entry.stages.length);
            entry.stages.push(Object.freeze({parent,kind:stage.op==="filter"?"filter":"map",step:stage.callee,
              captures:Object.freeze(stage.args.slice(1).map(operand))}));
          }
          parent=entry.prefixes.get(key);
        }
        const identity=nativeExpressionObjectHash(e);
        if(!entry.identities.has(identity)){
          entry.identities.set(identity,entry.demands.length);
          const demand={kind,parent,type:e.type};
          if(kind==="fold")Object.assign(demand,{step:e.callee,seed:operand(e.args[1]),captures:Object.freeze(e.args.slice(2).map(operand)),
            absorption:absorptionFor(e.callee)});
          else if(kind==="get")Object.assign(demand,{index:operand(e.args[1]),fallback:operand(e.args[2])});
          else if(kind==="copy")materialized++;
          entry.demands.push(Object.freeze(demand));
        }
        outputs.push(Object.freeze({group,demand:entry.identities.get(identity)}));
      }
      // Admit every operand in its original eager order. Only identical
      // pure prefixes share their admission; all delayed steps are total.
      if(operands.length>64)return;
      const steps=[...nodes.filter(n=>n.kind==="map"||n.kind==="filter").map(n=>n.step),
        ...groups.flatMap(g=>[...g.stages.map(s=>s.step),...g.demands.filter(d=>d.kind==="fold").map(d=>d.step)])];
      const streams=groups.map(g=>Object.freeze({input:g.input,stages:Object.freeze(g.stages),demands:Object.freeze(g.demands)}));
      const uniqueStages=streams.reduce((n,g)=>n+g.stages.length,0);
      const passes=Math.max(0,removed+stageOccurrences+foldOccurrences-streams.length);
      removed+=stageOccurrences-materialized;
      return Object.freeze({sink:Object.freeze({kind:"product-fold",record:op==="record",outputs:Object.freeze(outputs),groups:Object.freeze(streams)}),
        operands:Object.freeze(operands),nodes:Object.freeze(nodes),steps:Object.freeze(steps),
        demand:"product-fold",dynamic:true,removedMaterializations:removed,
        sharedProducerStages:stageOccurrences-uniqueStages,producerStages:uniqueStages,
        removedFullPasses:passes,finalMaterialization:true});
    }
    if(op==="ints_concat"||op==="seq_concat"||op==="filter"||rootStream){
      // The outer producer is the final materialization, not an eliminated
      // array. Flatten only when there is an intermediate array to avoid.
      input=producer(root);removed--;
      sink={kind:"copy",type:root.type};
    }else{
      input=producer(root.args[0]);
      if(op==="map_ints"||op==="map")sink={kind:"map",type:root.type,step:root.callee,captures:root.args.slice(1).map(operand)};
      else if(op==="fold"||op==="seq_fold")sink={kind:recurrence?"affine-fold":"fold",step:root.callee,seed:operand(root.args[1]),captures:root.args.slice(2).map(operand),recurrence,absorption};
      else if(op==="ints_get"||op==="seq_get")sink={kind:"get",index:operand(root.args[1]),fallback:operand(root.args[2])};
      else sink={kind:"length"};
    }
    // Preserve stream fusion when it already removes materializations.
    // Direct folds can instead use the proved ordered composition.
    if(composition&&removed===0){
      const kind=vectorComposition?"vector-affine-composition":"affine-composition";
      return Object.freeze({sink:Object.freeze({kind,step:root.callee,composition}),
        operands:Object.freeze(root.args.slice()),nodes:Object.freeze([]),steps:Object.freeze([root.callee]),
        demand:kind,removedMaterializations:0,removedFullPasses:0,finalMaterialization:Boolean(vectorComposition)});
    }
    if(removed<=0&&!recurrence&&!absorption||operands.length>64)return builder;
    if(sink.captures)Object.freeze(sink.captures);
    const demand=sink.kind==="length"?"length":sink.kind==="get"?"element":recurrence?"affine-fold":"stream";
    const dynamic=!!absorption||nodes.some(n=>n.kind==="guarded-append"||n.kind==="filter"),steps=[];
    function needed(n,values){
      if(n.kind==="map"){
        if(values)steps.push(n.step);
        needed(n.input,values);
      }else if(n.kind==="filter"){steps.push(n.step);needed(n.input,true);}
      else if(n.kind==="guarded-append")needed(n.input,true);
      else if(n.kind==="concat"){needed(n.left,values);needed(n.right,values);}
    }
    if(dynamic){
      if(!recurrence||!recurrence.zeroBase||!recurrence.zeroSlope)
        needed(input,demand!=="length"&&!recurrence);
    }else if(demand!=="length"&&!recurrence)steps.push(...nodes.filter(n=>n.kind==="map").map(n=>n.step));
    if(sink.step&&(!recurrence||!recurrence.zeroBase||!recurrence.zeroSlope))steps.push(sink.step);
    return Object.freeze({input,sink:Object.freeze(sink),operands:Object.freeze(operands),nodes:Object.freeze(nodes),
      steps:Object.freeze(steps),demand,dynamic,removedMaterializations:removed,
      removedFullPasses:dynamic&&(demand==="length"||demand==="element"||recurrence)?Math.max(0,removed-1):removed+(recurrence?1:0),
      finalMaterialization:sink.kind==="copy"||sink.kind==="map"});
  }catch(error){if(!(error instanceof PlanBudget))throw error;return builder;}
}

// Composition is a candidate for demand lowering, not a general-purpose
// inlining pass. Expose a total region only when the existing collection
// planner can remove more work. Unselected regions keep their calls.
function functionPlan(fn,isTotal,recurrenceFor,appendFor,absorptionFor,compose){
  const selected=new Map(),changes=[],visited=new Set();
  let work=0,compositionWork=0;
  const benefit=plan=>plan?plan.removedMaterializations+plan.removedFullPasses+
    Number(!!plan.sink.absorption)+(plan.demand==="product-fold"?
      plan.sink.groups.reduce((n,g)=>n+g.demands.filter(d=>d.kind==="get"||d.absorption).length,0):0):0;
  function visit(e,section,path,composedPath=false){
    if(visited.has(e)||++work>20000)return;
    visited.add(e);
    let plan=extract(e,isTotal,recurrenceFor,appendFor,absorptionFor),expanded,composition;
    if(!composedPath&&compose&&compositionRoots.has(e.op)&&compositionWork<20000){
      const result=compose(e,Math.min(4000,20000-compositionWork));
      if(result){
        compositionWork+=result.work??1;
        if(result.status==="equivalent"&&result.calls){
          const candidate=extract(result.body,isTotal,recurrenceFor,appendFor,absorptionFor);
          if(candidate&&(!plan||benefit(candidate)>benefit(plan))&&nativeExpressionReferenceStats(candidate.operands).occurrences<=8000){
            plan=candidate;expanded=result.body;
            composition={calls:result.calls,reused:result.reused,executionHash:result.executionHash};
          }
        }
      }
    }
    if(plan){
      selected.set(e,plan);
      changes.push(Object.freeze({function:fn.name,section,path:Object.freeze(path),
        ...(composedPath?{pathSpace:"composed-operands"}:{}),
        ...(composition?{callComposition:composition}:{}),
        method:plan.demand==="state-power"?"state-recurrence":plan.demand==="counted-polynomial"?"iteration-recurrence":plan.demand==="affine-fold"?"collection-recurrence":(plan.demand==="affine-composition"||plan.demand==="vector-affine-composition")?"fold-composition":"collection-demand",
        operation:e.op,demand:plan.demand,beforeCost:0,afterCost:0,beforeOperations:0,afterOperations:0,
        removedMaterializations:plan.removedMaterializations,removedFullPasses:plan.removedFullPasses,

        ...(plan.demand==="append-builder"?plan.sink.append.guard?
          {strategy:"private-guarded-append",maxAppendWidth:plan.sink.append.width}:
          {strategy:"private-linear-append",appendWidth:plan.sink.append.width}:
          plan.demand==="indexed-builder"?{strategy:plan.sink.append.guard?"private-guarded-update":"private-indexed-update"}:{}),
        ...(plan.dynamic?{strategy:plan.demand==="product-fold"?"stream-product-fold":"stream-guarded-append",
          guardedProducers:plan.nodes.filter(n=>n.kind==="guarded-append").length,
          ...(plan.demand==="product-fold"?{sharedFolds:plan.sink.groups.reduce((n,g)=>n+g.demands.filter(d=>d.kind==="fold").length,0),
            sharedDemands:plan.sink.groups.reduce((n,g)=>n+g.demands.length,0),sourceGroups:plan.sink.groups.length,
            sharedProducerStages:plan.sharedProducerStages,producerStages:plan.producerStages}: {})}:{}),
        finalMaterialization:plan.finalMaterialization,...(plan.sink.fromLength?{source:"length-only"}:{}),
        ...(plan.sink.absorption?{absorbingState:plan.sink.absorption}:{}),
        ...(plan.demand==="product-fold"?{finiteDemands:plan.sink.groups.reduce((n,g)=>n+g.demands.filter(d=>d.kind==="get"||d.absorption).length,0)}:{}),
        ...(plan.demand==="affine-composition"||plan.demand==="vector-affine-composition"?{composition:plan.sink.composition.evidence.proof,planHash:plan.sink.composition.key,
          fixedMultiplier:plan.sink.composition.fixedMultiplier,zeroOffset:plan.sink.composition.zeroOffset,
          ...(plan.demand==="vector-affine-composition"?{width:plan.sink.composition.width,constantTransfer:plan.sink.composition.constantTransfer}:{}),
          strategy:"cost-aware-balanced-ordered-composition"}:{}),
        ...(plan.demand==="state-power"?{recurrence:plan.sink.recurrence.events?"checked-event-guard-drift":plan.sink.recurrence.observables?"checked-polynomial-observable-closure":"checked-affine-state-transition",width:plan.sink.recurrence.width,
          operatorWidth:plan.sink.recurrence.events?Math.max(0,...plan.sink.recurrence.events.nodes.filter(n=>n.kernel).map(n=>n.kernel.rows.length)):plan.sink.recurrence.rows.length,
          indexDegree:plan.sink.recurrence.degree,strategy:plan.sink.recurrence.events?"event-directed":plan.sink.recurrence.nilpotentDepth!==undefined?"finite-binomial":plan.sink.recurrence.period!==undefined?"period-reduction":"binary-power",
          ...(plan.sink.recurrence.events?.cycles?{controlCycles:plan.sink.recurrence.events.cycles.length,
            controlOperators:plan.sink.recurrence.events.cycleKernels.length,
            finiteControlCycles:plan.sink.recurrence.events.cycles.filter(c=>c.finite).length}:{}),
          ...(plan.sink.recurrence.period!==undefined?{period:plan.sink.recurrence.period,transient:plan.sink.recurrence.transient}:{}),
          ...(plan.sink.recurrence.nilpotentDepth!==undefined?{nilpotentDepth:plan.sink.recurrence.nilpotentDepth}:{})}:
          plan.sink.recurrence?plan.demand==="counted-polynomial"?{
          recurrence:"checked-discrete-antiderivative",degree:plan.sink.recurrence.degree,
          denominator:String(plan.sink.recurrence.denominator)}:{recurrence:"accumulator+base+index*slope",zeroBase:plan.sink.recurrence.zeroBase,
          zeroSlope:plan.sink.recurrence.zeroSlope}:{})}));
      // Visit surviving operands by unique graph identity rather than
      // recursively walking every expanded occurrence of a shared DAG.
      // A composed operand has a path in the projected graph, not source.
      const pending=new Set(plan.operands),seen=new Set(),stack=[[expanded??e,path]];
      while(pending.size&&stack.length){
        const [n,p]=stack.pop();
        if(seen.has(n))continue;
        seen.add(n);
        if(pending.delete(n)){visit(n,section,p,composedPath||!!expanded);continue;}
        for(let i=(n.args?.length??0)-1;i>=0;i--)stack.push([n.args[i],[...p,i]]);
      }
      // Some existing specializations synthesize their own operands.
      for(const operand of pending)visit(operand,section,path,true);
      return;
    }
    for(let i=0;i<(e.args?.length??0);i++)visit(e.args[i],section,[...path,i],composedPath);
  }
  fn.requires.forEach((e,i)=>visit(e,"requires",[i]));
  visit(fn.body,"body",[]);
  return Object.freeze({get:e=>selected.get(e),changes:Object.freeze(changes)});
}
export function nativeCollectionPlans(program,{interprocedural=true}={}){
  const programs=interprocedural?programCache:localProgramCache,functions=interprocedural?functionCache:localFunctionCache;
  if(programs.has(program))return programs.get(program);
  const isTotal=name=>nativeFunctionTotal(program,name),byName=new Map(program.functions.map(f=>[f.name,f]));
  const potential=new Map();
  function hasCollection(name){
    if(potential.has(name))return potential.get(name);
    const fn=byName.get(name);
    const found=mapNativeExpressionGraph([fn.body],(e,args)=>collectionOperations.has(e.op)||
      e.op==="call"&&hasCollection(e.callee)||!!args?.some(Boolean))[0];
    potential.set(name,found);return found;
  }
  function compositionCandidates(fn){
    if(!interprocedural||!nativeDependencies(fn).length)return;
    const eligible=new Set();
    mapNativeExpressionGraph([fn.body,...fn.requires],(e,args)=>{
      const call=e.op==="call"||!!args?.some(a=>a.call),
        collection=collectionOperations.has(e.op)||e.op==="call"&&hasCollection(e.callee)||!!args?.some(a=>a.collection),
        total=(!e.callee||isTotal(e.callee))&&(!args||args.every(a=>a.total));
      if(call&&collection&&total&&compositionRoots.has(e.op))eligible.add(e);
      return {call,collection,total};
    });
    if(eligible.size)return eligible;
  }

  const appendFor=name=>{const plan=nativeSequenceBuilderPlan(byName.get(name));return plan?.inline?plan:undefined;};
  const absorptionFor=name=>isTotal(name)?nativeFoldAbsorption(byName.get(name))?.kind:undefined;
  const recurrenceFor=(name,op)=>{
    if(!isTotal(name))return;
    const fn=byName.get(name);
    if(op==="iterate")return countedRecurrence(fn);
    if(op==="fold-count"){
      // The degree-one fused length lowering already handles this case.
      if(affineRecurrence(fn))return;
      return countedFoldRecurrence(fn);
    }
    if(fn.resultType==="ints"){
      const vector=synthesizeVectorFold(fn);
      if(vector&&(vector.constantTransfer||vector.zeroMultiplier||vector.fixedMultiplier&&!vector.unitMultiplier))return vector;
      return;
    }
    const closed=affineRecurrence(fn);if(closed)return closed;
    const composition=synthesizeAffineFold(fn);
    // Simple additive folds already use a cheap serial loop. Variable
    // multipliers are eligible for the explicit parallel execution path.
    if(composition?.fixedMultiplier&&!composition.unitMultiplier)return composition;
  };
  const result=Object.freeze({get(fn){
    const deps=nativeDependencies(fn).map(isTotal);
    const folds=usedFolds(fn).map(key=>{
      const i=key.indexOf(":"),name=key.slice(i+1),op=key.slice(0,i);
      return appendFor(name)?"append:"+byName.get(name).semanticHash:
        (recurrenceFor(name,op)?.key??"")+":"+(op==="fold"?recurrenceFor(name,"fold-count")?.key??"":"")+":"+(absorptionFor(name)??"");
    });
    const candidates=compositionCandidates(fn),
      identity=candidates?nativeComponentIndex(program).get(fn.name).bindingIdentity:undefined;
    const old=functions.get(fn);
    if(old&&identity===old.identity&&deps.length===old.deps.length&&deps.every((d,i)=>d===old.deps[i])&&
      folds.length===old.folds.length&&folds.every((d,i)=>d===old.folds[i]))return old.plan;
    const compose=candidates?(e,maxWork)=>candidates.has(e)?
      composeNativeTotalCalls(program,fn.name,{region:e,maxWork,allowIterations:true,select:hasCollection}):undefined:undefined;
    const plan=functionPlan(fn,isTotal,recurrenceFor,appendFor,absorptionFor,compose);
    functions.set(fn,{deps,folds,identity,plan});return plan;
  }});
  programs.set(program,result);return result;
}

// The resident interpreter consumes the same admitted producer graph as
// the hosted emitter. Scalar observation sinks need no materialized
// sequence. Only the execution algebra differs: resident blocks carry
// composable summaries instead of final flat loop accumulators.
const residentShapes=new WeakMap();
export function nativeResidentStreamShape(plan){
  if(!plan)return;
  if(residentShapes.has(plan))return residentShapes.get(plan);
  function describe(){
    const demands=[],outputs=[];
    function chain(node){
      const stages=[];
      while(node.kind==="map"||node.kind==="filter"){stages.push(node);node=node.input;}
      if(node.kind!=="leaf")return;
      return {source:node.operand,stages:stages.reverse()};
    }
    function demand(base,stages,sink){
      if(!["length","fold"].includes(sink.kind))return;
      const path=[...base.stages,...stages];
      // Total trailing maps cannot affect a length observation.
      if(sink.kind==="length")while(path.at(-1)?.kind==="map")path.pop();
      const index=demands.length;
      demands.push({source:base.source,stages:path,sink});
      return index;
    }
    if(plan.sink.kind==="product-fold"){
      const groups=[];
      for(const group of plan.sink.groups){
        const base=chain(group.input);if(!base)return;
        const paths=[];
        for(const stage of group.stages)paths.push([...(stage.parent<0?[]:paths[stage.parent]),stage]);
        const indices=[];
        for(const sink of group.demands){
          const index=demand(base,sink.parent<0?[]:paths[sink.parent],sink);
          if(index===undefined)return;
          indices.push(index);
        }
        groups.push(indices);
      }
      for(const output of plan.sink.outputs)
        outputs.push(output.demand===undefined?{operand:output.operand}:{demand:groups[output.group][output.demand]});
      if(!demands.some(d=>d.stages.length))return;
      return {demands,outputs,record:plan.sink.record,product:true};
    }
    if(!plan.input)return;
    const base=chain(plan.input);if(!base)return;
    const index=demand(base,[],plan.sink);
    if(index===undefined||!demands[index].stages.length)return;
    return {demands,outputs:[{demand:index}],product:false};
  }
  const shape=describe();
  residentShapes.set(plan,shape);return shape;
}

// Dynamic producers do not have a length until their guards run. Emit
// one traversal of the same producer graph, giving each stage its own
// input index and the sink its output index. No intermediate sequence or
// per-element iterator object is allocated. Total unused values can be
// omitted, but guards remain demanded even for a length-only consumer.
function renderDynamicCollection(plan,{expression,stepCall,appendExpression}){
  const {input,sink}=plan,q=i=>"q"+i,lines=[];
  const captures=n=>n.captures.map(q),
    activeFold=(d,r)=>d.absorption==="true"?"!"+r:d.absorption==="false"?r:d.absorption==="nonnegative"?r+"<0n":"true";
  let serial=0;
  const fresh=prefix=>prefix+serial++;
  function walk(n,consume,values){
    if(n.kind==="concat"){walk(n.left,consume,values);walk(n.right,consume,values);return;}
    if(n.kind==="leaf"){
      const i=fresh("i"),v=fresh("v"),source=q(n.operand)+(isNativeGenericSequenceType(n.type)?".values":"");
      lines.push("for(let "+i+"=0;"+i+"<"+source+".length;"+i+"++){");
      if(values)lines.push("const "+v+"="+(n.type==="text"?"BigInt("+source+".charCodeAt("+i+"))":source+"["+i+"]")+";");
      consume(values?v:undefined);lines.push("}");return;
    }
    if(n.kind==="map"&&!values){walk(n.input,consume,false);return;}
    const needsIndex=n.kind==="map"||n.kind==="filter"||n.append.reads.includes(n.append.parameters[2]);
    const index=needsIndex?fresh("k"):undefined;
    if(needsIndex)lines.push("let "+index+"=0n;");
    walk(n.input,v=>{
      const at=needsIndex?fresh("t"):"0n";
      if(needsIndex)lines.push("const "+at+"="+index+"++;");
      if(n.kind==="map"){
        const value=fresh("v");
        lines.push("const "+value+"="+stepCall(n.step,[v,at,...captures(n)])+";");
        consume(value);return;
      }
      if(n.kind==="filter"){
        lines.push("if("+stepCall(n.step,[v,at,...captures(n)])+"){");
        consume(values?v:undefined);lines.push("}");return;
      }
      const {append}=n,names=new Map(append.parameters.slice(1).map((name,i)=>[name,[v,at,...captures(n)][i]]));
      lines.push("if(("+appendExpression(append.guard,names)+")==="+append.when+"){");
      for(const term of append.suffix){
        const value=fresh("v");
        if(values)lines.push("const "+value+"="+appendExpression(term,names)+";");
        consume(values?value:undefined);
      }
      lines.push("}");
    },true);
  }
  if(sink.kind==="product-fold"){
    const accumulators=sink.groups.map(group=>{
      // The group is a tree of distinct stream prefixes. Each prefix
      // owns its input ordinal; fan-out shares the computed element.
      // Mark value demand backwards, so a map feeding only lengths
      // does not run its total element transformation.
      const consumers=new Map(),children=new Map(),needed=new Set();
      const add=(map,key,value)=>{
        if(!map.has(key))map.set(key,[]);
        map.get(key).push(value);
      };
      const names=group.demands.map((d,i)=>{
        add(consumers,d.parent,i);
        const name=fresh("r");
        if(d.kind!=="length")needed.add(d.parent);
        const initial=d.kind==="fold"?q(d.seed):d.kind==="get"?q(d.fallback):d.kind==="copy"?"[]":"0n";
        lines.push("let "+name+"="+initial+";");
        return name;
      });
      for(let i=group.stages.length-1;i>=0;i--){
        const stage=group.stages[i];add(children,stage.parent,i);
        if(stage.kind==="filter"||needed.has(i))needed.add(stage.parent);
      }
      const stageIndices=group.stages.map((s,i)=>{
        if(s.kind==="map"&&!needed.has(i))return;
        const name=fresh("k");lines.push("let "+name+"=0n;");return name;
      });
      // All direct consumers of a prefix share its output ordinal.
      const indices=new Map();
      for(const [parent,items] of consumers){
        if(items.some(i=>["fold","get"].includes(group.demands[i].kind))){
          const name=fresh("j");lines.push("let "+name+"=0n;");indices.set(parent,name);
        }
      }
      const active=new Map();
      function live(parent){
        if(active.has(parent))return active.get(parent);
        const conditions=(consumers.get(parent)??[]).map(i=>{
          const d=group.demands[i];
          return d.kind==="fold"?activeFold(d,names[i]):d.kind==="get"?
            "("+q(d.index)+">=0n&&"+indices.get(parent)+"<="+q(d.index)+")":"true";
        });
        for(const child of children.get(parent)??[])conditions.push(live(child));
        const condition=conditions.includes("true")?"true":conditions.length?
          "("+[...new Set(conditions)].join("||")+")":"false";
        active.set(parent,condition);return condition;
      }
      function dispatch(parent,v){
        const ordinal=indices.get(parent),at=ordinal?fresh("t"):undefined;
        if(ordinal)lines.push("const "+at+"="+ordinal+"++;");
        for(const i of consumers.get(parent)??[]){
          const d=group.demands[i],r=names[i];
          if(d.kind==="fold"){
            const condition=activeFold(d,r);
            lines.push((condition==="true"?"":"if("+condition+")")+r+"="+stepCall(d.step,[r,v,at,...captures(d)])+";");
          }
          else if(d.kind==="get")lines.push("if("+at+"==="+q(d.index)+")"+r+"="+v+";");
          else if(d.kind==="length")lines.push(r+"++;");
          else lines.push(r+".push("+v+");");
        }
        for(const i of children.get(parent)??[]){
          const s=group.stages[i],k=stageIndices[i],condition=live(i);
          if(condition!=="true")lines.push("if("+condition+"){");
          if(!k)dispatch(i,undefined);
          else{
            const at=fresh("t");lines.push("const "+at+"="+k+"++;");
            const value=stepCall(s.step,[v,at,...captures(s)]);
            if(s.kind==="filter"){
              lines.push("if("+value+"){");dispatch(i,v);lines.push("}");
            }else{
              const name=fresh("v");lines.push("const "+name+"="+value+";");dispatch(i,name);
            }
          }
          if(condition!=="true")lines.push("}");
        }
      }
      const condition=live(-1),label=fresh("scan");
      if(condition!=="true")lines.push(label+":{if(!("+condition+"))break "+label+";");
      walk(group.input,v=>{
        dispatch(-1,v);
        if(condition!=="true")lines.push("if(!("+condition+"))break "+label+";");
      },needed.has(-1));
      if(condition!=="true")lines.push("}");
      return names.map((name,i)=>{
        const d=group.demands[i];
        return d.kind!=="copy"?name:isNativeGenericSequenceType(d.type)?
          "nativeSequenceValue("+JSON.stringify(d.type)+","+name+")":"Object.freeze("+name+")";
      });
    });
    // A repeated sequence-valued output must share its final immutable
    // value too, not allocate a second typed wrapper.
    for(const group of accumulators)for(let i=0;i<group.length;i++)if(group[i].includes("(")){
      const name=fresh("o");lines.push("const "+name+"="+group[i]+";");group[i]=name;
    }
    const values=sink.outputs.map(output=>output.demand!==undefined?accumulators[output.group][output.demand]:q(output.operand));
    if(sink.record){
      const pairs=[];
      for(let i=0;i<values.length;i+=2)pairs.push("["+values[i]+"]:"+values[i+1]);
      lines.push("return Object.freeze({"+pairs.join(",")+"});");
    }else lines.push("return Object.freeze(["+values.join(",")+"]);");
  }else if(sink.kind==="affine-fold"&&sink.recurrence.zeroBase&&sink.recurrence.zeroSlope)
    lines.push("return "+q(sink.seed)+";");
  else{
    if(sink.kind==="get")lines.push("if("+q(sink.index)+"<0n)return "+q(sink.fallback)+";");
    if(sink.kind==="fold"){
      lines.push("let r="+q(sink.seed)+";");
      if(sink.absorption)lines.push("if(!("+activeFold(sink,"r")+"))return r;");
    }
    if(sink.kind==="map"||sink.kind==="copy")lines.push("const r=[];");
    if(sink.kind!=="copy")lines.push("let j=0n;");
    const lengthOnly=sink.kind==="length"||sink.kind==="affine-fold";
    walk(input,v=>{
      if(lengthOnly)lines.push("j++;");
      else if(sink.kind==="get")lines.push("if(j++==="+q(sink.index)+")return "+v+";");
      else if(sink.kind==="fold"){
        lines.push("r="+stepCall(sink.step,["r",v,"j++",...captures(sink)])+";");
        if(sink.absorption)lines.push("if(!("+activeFold(sink,"r")+"))return r;");
      }
      else if(sink.kind==="map")lines.push("r.push("+stepCall(sink.step,[v,"j++",...captures(sink)])+");");
      else lines.push("r.push("+v+");");
    },!lengthOnly);
    if(sink.kind==="length")lines.push("return j;");
    else if(sink.kind==="get")lines.push("return "+q(sink.fallback)+";");
    else if(sink.kind==="fold")lines.push("return r;");
    else if(sink.kind==="affine-fold"){
      const seed=q(sink.seed),{zeroBase,zeroSlope}=sink.recurrence;
      lines.push("const n=j;if(n===0n)return "+seed+";");
      if(!zeroBase)lines.push("const b="+stepCall(sink.step,["0n","0n","0n",...captures(sink)])+";");
      const base=zeroBase?"0n":"b";
      if(!zeroSlope)lines.push("if(n===1n)return "+seed+"+"+base+";",
        "const d="+stepCall(sink.step,["0n","0n","1n",...captures(sink)])+"-"+base+";",
        "return "+seed+(zeroBase?"":"+n*b")+"+(n*(n-1n)/2n)*d;");
      else lines.push("return "+seed+"+n*b;");
    }else lines.push(isNativeGenericSequenceType(sink.type)?"return nativeSequenceValue("+JSON.stringify(sink.type)+",r);":"return Object.freeze(r);");
  }
  return "(("+plan.operands.map((_,i)=>q(i)).join(",")+")=>{"+lines.join("")+"})("+
    plan.operands.map(expression).join(",")+")";
}

// The entire operand list is evaluated eagerly, once, and in source order
// before any delayed total transformation. This includes ignored captures,
// a fold seed and an indexed access fallback. No lazy expression escapes.
export function renderNativeCollection(plan,{expression,stepCall,appendExpression,statePlan=JSON.stringify}){
  if(plan.dynamic)return renderDynamicCollection(plan,{expression,stepCall,appendExpression});
  if(plan.sink.kind==="append-builder"){
    const {op,append}=plan.sink,counted=op==="iterate",args=plan.operands.map((_,i)=>"q"+i);
    const names=new Map(append.parameters.map((name,i)=>[name,["r",...(counted?["i"]:["v","i"]),...args.slice(2)][i]]));
    const suffix=append.suffix.map(e=>appendExpression(e,names));
    const loop=counted?"for(let i=0n;i<q0;i++){":"for(let j=0;j<q0.length;j++){const i=BigInt(j),v=typeof q0===\"string\"?BigInt(q0.charCodeAt(j)):q0[j];";
    let update=append.kind==="set"?
      "const at="+suffix[0]+",item="+suffix[1]+";if(at>=0n&&at<BigInt(r.length))r[Number(at)]=item;":
      "r.push("+suffix.join(",")+");";
    if(append.guard)update="if(("+appendExpression(append.guard,names)+")==="+append.when+"){"+update+"}";
    return "(("+args.join(",")+")=>{if("+(counted?"q0<=0n":"q0.length===0")+")return q1;const r=q1.slice();"+
      loop+update+"}return Object.freeze(r);})("+plan.operands.map(expression).join(",")+")";
  }
  if(plan.sink.kind==="vector-affine-composition"){
    const args=plan.operands.map(expression),p=plan.sink.composition;
    return "executeVectorFold((a,v,i,...cs)=>"+stepCall(plan.sink.step,["a","v","i","...cs"])+","+args[0]+","+args[1]+",["+args.slice(2).join(",")+"],"+statePlan(p)+")";
  }
  if(plan.sink.kind==="affine-composition"){
    const args=plan.operands.map(expression),p=plan.sink.composition,flags=Number(p.fixedMultiplier)+2*Number(p.zeroOffset);
    return "executeAffineFold((a,v,i,...cs)=>"+stepCall(plan.sink.step,["a","v","i","...cs"])+","+args[0]+","+args[1]+",["+args.slice(2).join(",")+"],"+flags+")";
  }
  if(plan.sink.kind==="state-power"){
    const r=plan.sink.recurrence,args=plan.operands.map(expression);
    const fromLength=plan.sink.fromLength,count=fromLength?"BigInt(("+args[0]+").length)":args[0];
    const step=r.vector||r.events?"(a,i,...cs)=>"+stepCall(plan.sink.step,fromLength?["a","0n","i","...cs"]:["a","i","...cs"]):"undefined";
    return "executeStateRecurrence("+count+","+args[1]+",["+args.slice(2).join(",")+"],"+
      statePlan(r)+","+step+")";
  }

  if(plan.sink.kind==="counted-polynomial"){
    const r=plan.sink.recurrence,count=plan.sink.fromLength?"n":"q0",
      names=new Map([[r.parameters[r.index],count],...r.parameters.slice(r.index+1).map((p,i)=>[p,"q"+(i+2)])]);
    // Emit shared polynomial subexpressions once, after the empty-count
    // check. The IIFE retains the original eager argument evaluation.
    const declarations=[],memo=new WeakMap();
    function render(e){
      if(e.op==="literal")return "("+e.value+"n)";
      if(e.op==="var")return names.get(e.name);
      if(memo.has(e))return memo.get(e);
      const args=e.args.map(render),name="r"+declarations.length;
      const value=e.op==="neg"?"-"+args[0]:args[0]+({add:"+",sub:"-",mul:"*"})[e.op]+args[1];
      declarations.push("const "+name+"="+value+";");memo.set(e,name);return name;
    }
    const value=render(r.numerator),args=plan.operands.map((_,i)=>"q"+i);
    return "(("+args.join(",")+")=>{"+(plan.sink.fromLength?"const n=BigInt(q0.length);":"")+"if("+count+"<=0n)return q1;"+declarations.join("")+"return q1+"+value+
      (r.denominator===1n?"":"/"+r.denominator+"n")+";})("+plan.operands.map(expression).join(",")+")";
  }

  const {input,sink,nodes}=plan,q=i=>"q"+i,lines=[],lengths=new Map();
  for(const n of nodes){
    if(n.kind==="map"){lengths.set(n,lengths.get(n.input));continue;}
    const name="l"+n.id;
    lines.push("const "+name+"="+(n.kind==="leaf"?q(n.operand)+(isNativeGenericSequenceType(n.type)?".values":"")+".length":lengths.get(n.left)+"+"+lengths.get(n.right))+";");
    lengths.set(n,name);
  }
  const length=lengths.get(input);
  const captures=n=>n.captures.map(q);
  function get(n,index){
    if(n.kind==="leaf")return q(n.operand)+(isNativeGenericSequenceType(n.type)?".values":"")+"["+index+"]";
    if(n.kind==="map")return stepCall(n.step,[get(n.input,index),"BigInt("+index+")",...captures(n)]);
    const left=lengths.get(n.left);
    return "("+index+"<"+left+"?"+get(n.left,index)+":"+get(n.right,"("+index+"-"+left+")")+")";
  }
  if(sink.kind==="length")lines.push("return BigInt("+length+");");
  else if(sink.kind==="affine-fold"){
    const seed=q(sink.seed),{zeroBase,zeroSlope}=sink.recurrence;
    if(zeroBase&&zeroSlope)lines.push("return "+seed+";");
    else{
      lines.push("const n=BigInt("+length+");if(n===0n)return "+seed+";");
      if(!zeroBase)lines.push("const b="+stepCall(sink.step,["0n","0n","0n",...captures(sink)])+";");
      const base=zeroBase?"0n":"b";
      if(!zeroSlope){
        lines.push("if(n===1n)return "+seed+"+"+base+";",
          "const d="+stepCall(sink.step,["0n","0n","1n",...captures(sink)])+"-"+base+";",
          "return "+seed+(zeroBase?"":"+n*b")+"+(n*(n-1n)/2n)*d;");
      }else lines.push("return "+seed+"+n*b;");
    }
  }
  else if(sink.kind==="get"){
    lines.push("if("+q(sink.index)+"<0n||"+q(sink.index)+">=BigInt("+length+"))return "+q(sink.fallback)+";",
      "const j=Number("+q(sink.index)+");return "+get(input,"j")+";");
  }else{
    lines.push(sink.kind==="fold"?"let r="+q(sink.seed)+";":"const r=Array("+length+");","let j=0;");
    let segment=0;
    // Map indices are local to their input sequence, while the final fold
    // or map uses the global index. At a concat boundary record the start
    // index of each enclosing map, then visit each leaf exactly once.
    function walk(n,stages,offset){
      if(n.kind==="map"){walk(n.input,[{node:n,offset},...stages],offset);return;}
      if(n.kind==="concat"){
        walk(n.left,stages,offset);
        const next="o"+n.id;
        lines.push("const "+next+"=j;");
        walk(n.right,stages,next);return;
      }
      const i="i"+segment++;
      lines.push("for(let "+i+"=0;"+i+"<"+lengths.get(n)+";"+i+"++,j++){let v="+q(n.operand)+(isNativeGenericSequenceType(n.type)?".values":"")+"["+i+"];");
      const indices=new Map();
      function indexAt(start){
        const raw=start===offset?i:start==="0"?"j":"(j-"+start+")";
        if(!indices.has(raw)){
          const name="k"+indices.size;
          lines.push("const "+name+"=BigInt("+raw+");");indices.set(raw,name);
        }
        return indices.get(raw);
      }
      for(const {node,offset:start} of stages)
        lines.push("v="+stepCall(node.step,["v",indexAt(start),...captures(node)])+";");
      if(sink.kind==="map")lines.push("r[j]="+stepCall(sink.step,["v",indexAt("0"),...captures(sink)])+";");
      else if(sink.kind==="fold")lines.push("r="+stepCall(sink.step,["r","v",indexAt("0"),...captures(sink)])+";");
      else lines.push("r[j]=v;");
      lines.push("}");
    }
    walk(input,[],"0");
    lines.push(sink.kind==="fold"?"return r;":isNativeGenericSequenceType(sink.type)?"return nativeSequenceValue("+JSON.stringify(sink.type)+",r);":"return Object.freeze(r);");
  }
  return "(("+plan.operands.map((_,i)=>q(i)).join(",")+")=>{"+lines.join("")+"})("+
    plan.operands.map(expression).join(",")+")";
}

// --- Merged from src/native-collection-opt.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// A fold step a -> A(v,i,c)*a+B(v,i,c) is an ordered affine transfer.
// Derive its two coefficients from the shared exact polynomial basis.
// The composition is associative, but in general NOT commutative.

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
