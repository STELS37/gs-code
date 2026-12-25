// Demand-directed finite-sequence lowering. The accepted typed program
// remains unchanged. Only producers with total element transformations
// may be virtualized; an eager partial producer remains an operand.
import {nativeDependencies,nativeFunctionTotal} from "./native-language.mjs";
import {isNativeGenericSequenceType,nativeRecordFields} from "./native-values.mjs";
import {additivePolynomialRecurrence} from "./native-recurrence.mjs";
import {countedRecurrence,countedFoldRecurrence} from "./native-recurrence-state.mjs";
import {synthesizeAffineFold} from "./native-fold-synthesis.mjs";
import {synthesizeVectorFold} from "./native-vector-fold.mjs";

import {nativeSequenceBuilderPlan} from "./native-owned-sequence.mjs";
import {nativeExpressionObjectHash,mapNativeExpressionGraph,nativeExpressionReferenceStats} from "./native-expression-graph.mjs";
import {composeNativeTotalCalls} from "./native-codegen.mjs";
import {nativeComponentIndex} from "./native-components.mjs";
import {nativeFoldAbsorption} from "./native-semantics.mjs";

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
