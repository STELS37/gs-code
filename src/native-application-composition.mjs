// Link application declarations, not transport adapters. Resource identity
// is explicit; equal types or names alone never imply shared business state.
import {compileNativeState,exportNativeStateModel,nativeStateInitial} from "./native-state.mjs";
import {parseNativeStateSource,parseNativeExpression,validateNativeExpression,evaluateNative} from "./native-language.mjs";
import {isNativeType} from "./native-values.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots,nativeExpressionObjectHash,encodeNativeExpressionGraph,nativeExpressionGraphStats} from "./native-expression-graph.mjs";
import {nativeAffineDefinitions,nativeAffineTransitionPower,nativeAffineRowExpression,sameNativeAffineRow} from "./native-polynomial.mjs";
import {getHeapStatistics} from "node:v8";
import {lowerNativeRepeatedFlow} from "./native-application-repeat.mjs";
import {hashObject} from "./snapshot.mjs";

export const nativeApplicationCompositionSchema="gs-code/native-application-composition-v3";
const legacyCompositionSchema="gs-code/native-application-composition-v1",previousCompositionSchema="gs-code/native-application-composition-v2";
export const isNativeApplicationComposition=input=>[nativeApplicationCompositionSchema,previousCompositionSchema,legacyCompositionSchema].includes(input?.schema);
const stateSchema="gs-code/native-state-v1";
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const own=(x,k)=>Object.hasOwn(x,k);
const validName=x=>typeof x==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(x);
const fail=m=>{throw new Error("GS application composition: "+m);};
function shape(value,required,optional=[]){
  if(!object(value)||required.some(k=>!own(value,k))||Object.keys(value).some(k=>!required.includes(k)&&!optional.includes(k)))fail("invalid declaration");
}
const list=(value,label)=>{if(!Array.isArray(value))fail("expected "+label+" array");return value;};
const ordered=map=>[...map].sort(([a],[b])=>a<b?-1:a>b?1:0);
const variable=(name,type)=>({op:"var",name,type});
const qualified=(component,name)=>component+"__"+name;
function rewrite(roots,substitute){
  return shareNativeExpressionRoots(mapNativeExpressionGraph(roots,(node,args)=>{
    if(node.op==="var"){
      const value=substitute(node);
      if(value===undefined)fail("unavailable binding "+node.name);
      return value;
    }
    return args===undefined?node:{...node,args};
  }));
}
function conjunction(terms){
  let level=terms;
  while(level.length>1){
    const next=[];
    for(let i=0;i<level.length;i+=2)next.push(i+1<level.length?{op:"and",type:"bool",args:[level[i],level[i+1]]}:level[i]);
    level=next;
  }
  return level;
}
function unique(expressions){
  const result=[],seen=new Set();
  for(const expression of expressions){
    const key=nativeExpressionObjectHash(expression);
    if(!seen.has(key)){seen.add(key);result.push(expression);}
  }
  return result;
}
// A simultaneous relation has a single allocator for computed values,
// independent of how many times a caller invokes that relation.
function flowBindings(){
  const locals=[],byExpression=new Map();
  function bind(value){
    if(value.op==="literal"||value.op==="var")return value;
    const key=nativeExpressionObjectHash(value),prior=byExpression.get(key);
    if(prior)return prior;
    const name="v"+locals.length,result=variable("local."+name,value.type);
    locals.push({name,type:value.type,expression:value});byExpression.set(key,result);
    return result;
  }
  return {locals,bind};
}
function lowerFlowStep(op,actuals,current,bind,facts,factsByField){
  const bound=rewrite(actuals,node=>node.name.startsWith("before.")?current.get(node.name.slice(7)):node).map(bind);
  const argumentValues=new Map(op.parameters.map((p,i)=>["arg."+p.name,bound[i]])),localValues=new Map();
  const read=node=>node.name.startsWith("before.")?current.get(node.name.slice(7)):
    node.name.startsWith("local.")?localValues.get(node.name):argumentValues.get(node.name);
  for(const local of op.locals??[])
    localValues.set("local."+local.name,bind(rewrite([local.expression],read)[0]));
  const guards=rewrite(op.requires,read),outputs=rewrite(op.updates.map(u=>u.expression),read).map(bind),
    patch=new Map(),affected=new Set();
  for(let i=0;i<op.updates.length;i++){
    const field=op.updates[i].field;
    patch.set(field,outputs[i]);
    for(const index of factsByField.get(field)??[])affected.add(index);
  }
  const next=field=>patch.get(field)??current.get(field);
  for(const i of [...affected].sort((a,b)=>a-b))
    guards.push(rewrite([facts[i]],node=>next(node.name.slice(7)))[0]);
  guards.push(...rewrite(op.ensures,node=>node.name.startsWith("after.")?next(node.name.slice(6)):read(node)));
  return {guards,patch};
}
const comparisons=new Set(["eq","ne","lt","lte","gt","gte"]);
const inverseComparison={eq:"ne",ne:"eq",lt:"gte",lte:"gt",gt:"lte",gte:"lt"};
function constantComparison(op,n){
  return op==="eq"?n===0n:op==="ne"?n!==0n:op==="lt"?n<0n:op==="lte"?n<=0n:op==="gt"?n>0n:n>=0n;
}
// Equality and order predicates keep their truth under multiplication
// by a nonzero (positive for order) rational factor. Cross multiplication
// compares exact integer coefficients and the constant coordinate.
function stableAffinePredicate(op,row,projected){
  if(!projected)return false;
  if(sameNativeAffineRow(row,projected))return true;
  if(!row.coefficients.size&&!projected.coefficients.size)
    return constantComparison(op,row.constant)===constantComparison(op,projected.constant);
  const first=row.coefficients.entries().next().value;
  const a=first?.[1]??row.constant,b=first?projected.coefficients.get(first[0])??0n:projected.constant;
  if(a===0n||b===0n||op!=="eq"&&op!=="ne"&&(a>0n)!==(b>0n))return false;
  if(row.constant*b!==projected.constant*a)return false;
  const names=new Set([...row.coefficients.keys(),...projected.coefficients.keys()]);
  return [...names].every(name=>(row.coefficients.get(name)??0n)*b===(projected.coefficients.get(name)??0n)*a);
}
// Prove an exact compact quotient of all N ordered admissions. For a
// translation, each affine ordered/equality predicate is affine in the
// iteration index. Its truth at both endpoints is equivalent to truth
// at every integer point. Other transforms may use a preserved predicate;
// disjunctions and disequalities are never inferred from endpoints.
const repeatCoordinate="$repeat.count";
const integer=value=>({op:"literal",type:"int",value:String(value)});
const typedNode=(op,type,...args)=>({op,type,args});
function powerFlowStep(relation,locals,count){
  const dynamic=typeof count!=="bigint";
  const definitions=locals.map(l=>({...l,name:"local."+l.name})),
    updates=[...relation.patch].map(([field,expression],i)=>({field,name:"$update"+i,expression})),
    affine=nativeAffineDefinitions([...definitions,...updates]),rows=new Map();
  for(const update of updates){
    const row=affine.form(update.name);
    if(!row)return;
    rows.set("before."+update.field,row);
  }
  const powered=nativeAffineTransitionPower(rows,dynamic?1n:count);
  if(!powered||dynamic&&!powered.translation)return;
  const guards=rewrite(relation.guards,node=>affine.get(node.name)??node),compareNames=new Map(),terms=[];
  let unresolved=false;
  mapNativeExpressionGraph(guards,node=>{
    if(node.op==="var"&&node.name.startsWith("local."))unresolved=true;
    if(comparisons.has(node.op)&&node.args.every(a=>a.type==="int")){
      const name="$guard"+terms.length;
      compareNames.set(node,name);terms.push({name,expression:{op:"sub",type:"int",args:node.args}});
    }
  });
  if(unresolved)return;
  const guardForms=nativeAffineDefinitions(terms);
  const classify=(node,children)=>{
    if(node.op==="var")return {mode:powered.changed.has(node.name)?undefined:"stable"};
    if(!children?.length||children.every(c=>c.mode==="stable"))return {mode:"stable"};
    const name=compareNames.get(node);
    if(name!==undefined){
      const row=guardForms.form(name),projected=row&&powered.project(row);
      if(row&&stableAffinePredicate(node.op,row,projected))return {mode:"stable",row,projected};
      if(row&&powered.translation&&node.op!=="ne")return {mode:"endpoints",row,projected};
      return {row,projected};
    }
    if(node.op==="and"&&children.every(c=>c.mode))return {mode:"endpoints"};
    if(node.op==="not"&&children[0].row){
      const {row,projected}=children[0],inverse=inverseComparison[node.args[0].op];
      if(inverse&&stableAffinePredicate(inverse,row,projected))return {mode:"stable"};
      if(inverse&&powered.translation&&inverse!=="ne")return {mode:"endpoints"};
    }
    return {};
  };
  const modes=mapNativeExpressionGraph(guards,classify);
  if(modes.some(m=>!m.mode))return;
  const preceding=new Map(),countValue=dynamic?variable(repeatCoordinate,"int"):undefined,
    lastCount=dynamic?typedNode("sub","int",countValue,integer(1)):undefined;
  // A translation has delta independent of every changed coordinate.
  // A runtime count is frozen at entry, so the same induction applies
  // with N as an admitted integer parameter instead of a literal.
  function translated(name,n){
    const row=powered.deltas.get(name);
    if(!row.coefficients.size&&row.constant===0n)return variable(name,"int");
    const delta=nativeAffineRowExpression(row);
    return typedNode("add","int",variable(name,"int"),typedNode("mul","int",n,delta));
  }
  const last=node=>{
    if(!powered.preceding.has(node.name))return node;
    if(!preceding.has(node.name))preceding.set(node.name,dynamic?translated(node.name,lastCount):
      nativeAffineRowExpression(powered.preceding.get(node.name)));
    return preceding.get(node.name);
  };
  let admissions=unique(guards.flatMap((guard,i)=>modes[i].mode==="stable"?[guard]:[guard,rewrite([guard],last)[0]]));
  if(dynamic){
    const zero=typedNode("eq","bool",countValue,integer(0));
    admissions=[typedNode("gte","bool",countValue,integer(0)),...admissions.map(g=>typedNode("or","bool",zero,g))];
  }
  return {guards:admissions,patch:new Map(updates.map(u=>{
      const name="before."+u.field;
      return [u.field,dynamic?translated(name,countValue):nativeAffineRowExpression(powered.final.get(name))];
    })),
    method:dynamic?"affine-parameterized-translation":powered.translation?"affine-translation":"affine-power",compositions:powered.compositions};
}
function repeatCount(value,scope){
  if(Number.isSafeInteger(value))value=integer(value);
  const typed=expression(value,scope,"int");
  let closed=true;
  mapNativeExpressionGraph([typed],node=>{if(node.op==="var")closed=false;});
  if(!closed)return typed;
  const count=evaluateNative(typed,new Map());
  if(count<0n)fail("repeat count must be nonnegative");
  return count;
}
// The general finite relation is still available when no exact affine
// quotient applies. Check materialization against the current compiler's
// memory capacity before allocating a potentially enormous source graph.
function admitRepeatedExpansion(relation,locals,count){
  const roots=[...relation.guards,...relation.patch.values(),...locals.map(l=>l.expression)];
  const graph=nativeExpressionGraphStats(encodeNativeExpressionGraph(roots));
  const heap=getHeapStatistics(),available=Math.max(0,heap.heap_size_limit-heap.used_heap_size);
  const estimatedPerStep=Math.max(1024,graph.graphBytes*8+graph.nodes*512);
  if(count*BigInt(estimatedPerStep)>BigInt(Math.floor(available/4)))
    fail("repeated relation exceeds current compiler materialization capacity; no compact affine quotient was established");
}
// Remove unused local coordinates and compare an exact affine quotient
// with the compact general graph. Neither an economic decision nor an
// unsupported ring changes the accepted transition.
function reduceFlowCoordinates(op){
  if(!op.locals?.length)return op;
  const original=op.locals;
  function project(affine){
    const substitute=node=>affine?.get(node.name)??node;
    const requires=unique(rewrite(op.requires,substitute)),ensures=rewrite(op.ensures,substitute);
    const updates=op.updates.map(u=>({...u,expression:rewrite([u.expression],substitute)[0]}));
    const live=new Set(),locals=[];
    function demand(roots){
      mapNativeExpressionGraph(roots,node=>{if(node.op==="var"&&node.name.startsWith("local."))live.add(node.name);});
    }
    demand([...requires,...ensures,...updates.map(u=>u.expression)]);
    for(let i=original.length-1;i>=0;i--){
      const local=original[i];
      if(!live.has("local."+local.name))continue;
      const expression=rewrite([local.expression],substitute)[0];
      demand([expression]);locals.push({...local,expression});
    }
    locals.reverse();
    const {locals:ignored,...rest}=op;
    return {...rest,requires,ensures,updates,...(locals.length?{locals}:{})};
  }
  function measure(operation){
    const roots=[...operation.requires,...operation.ensures,...operation.updates.map(u=>u.expression),
      ...(operation.locals??[]).map(l=>l.expression)];
    const stats=nativeExpressionGraphStats(encodeNativeExpressionGraph(roots));
    return {depth:stats.depth,bytes:stats.expandedBytes+(operation.locals?.length??0)*64};
  }
  const compact=project(),affine=nativeAffineDefinitions(original.map(l=>({...l,name:"local."+l.name})));
  const reduced=project(affine),base=measure(compact),candidate=measure(reduced);
  return candidate.depth<128&&candidate.bytes<base.bytes?reduced:compact;
}
// V1 publication records capture the resolved source, not a disposable
// optimized execution graph. Reconstruct their original expression
// encoding from the same local relation so old model and contract
// fingerprints remain reproducible. New authoring uses V2.
function inlineLegacyFlow(op){
  if(!op.locals?.length)return op;
  const values=new Map(),substitute=node=>values.get(node.name)??node;
  for(const local of op.locals)
    values.set("local."+local.name,rewrite([local.expression],substitute)[0]);
  const {locals,...rest}=op;
  return {...rest,requires:unique(rewrite(op.requires,substitute)),ensures:rewrite(op.ensures,substitute),
    updates:op.updates.map(u=>({...u,expression:rewrite([u.expression],substitute)[0]}))};
}
const expression=(value,scope,type)=>validateNativeExpression(typeof value==="string"?parseNativeExpression(value,scope):value,scope,type);
function rawModule(source,ancestors){
  if(typeof source==="string")source=source.trimStart().startsWith("{")?JSON.parse(source):parseNativeStateSource(source,{withViews:true});
  if(isNativeApplicationComposition(source))return linkComposition(source,ancestors).model;
  if(!object(source))fail("expected component source");
  return source;
}

export function linkNativeApplicationComposition(input){return linkComposition(input,new Set());}
function linkComposition(input,parents){
  if(parents.has(input))fail("component composition cycle");
  const ancestors=new Set(parents);ancestors.add(input);
  shape(input,["schema","components"],["share","initial","invariants","views","workflows","presentation"]);
  if(!isNativeApplicationComposition(input)||!object(input.components)||!Object.keys(input.components).length)
    fail("expected application components");
  const legacy=input.schema===legacyCompositionSchema,generalRecurrences=input.schema===nativeApplicationCompositionSchema;
  const modules=new Map(),coordinates=new Map(),fields=new Map(),aliases=new Map(),helpers=new Map();
  // Pure helper identities contain no component coordinates. Intern the
  // actual function body and its already resolved dependencies, so two
  // independently imported equivalent steps share the same declaration.
  function define(declaration){
    const {body,requires,ensures,parameters,resultType}=declaration;
    const name="gs_repeat_"+hashObject([parameters,resultType,nativeExpressionObjectHash(body),
      requires.map(nativeExpressionObjectHash),ensures.map(nativeExpressionObjectHash)]);
    if(!helpers.has(name))helpers.set(name,{name,...declaration});
    return name;
  }
  function importHelpers(functions){
    const byName=new Map((functions??[]).map(f=>[f.name,f])),names=new Map();
    function resolve(name){
      if(names.has(name))return names.get(name);
      const fn=byName.get(name);
      if(!fn)fail("unknown state helper "+name);
      const {name:old,semanticHash,...declaration}=fn;
      const body=mapNativeExpressionGraph([fn.body],(node,args)=>{
        const value=args===undefined?node:{...node,args};
        return node.callee===undefined?value:{...value,callee:resolve(node.callee)};
      })[0];
      const result=define({...declaration,body});names.set(name,result);return result;
    }
    for(const name of byName.keys())resolve(name);
    return names;
  }
  const viewNames=new Map(),operationNames=new Map(),views=[],operations=[],invariants=[];
  const defaults=new Map(),componentDescriptors=[];
  // Compile each original state contract before linking. Constructive
  // updates and inferred effects retain their original meaning.
  for(const [name,value] of ordered(Object.entries(input.components))){
    if(!validName(name))fail("invalid component "+name);
    const raw=rawModule(value,ancestors),{views:localViews=[],presentation,...stateInput}=raw;
    const compiled=compileNativeState(stateInput),state=exportNativeStateModel(compiled);
    modules.set(name,{state,helperNames:importHelpers(state.functions),views:list(localViews,"component views"),values:nativeStateInitial(compiled,{})});
    for(const field of state.fields)coordinates.set(name+"."+field.name,field);
    componentDescriptors.push({name,modelHash:compiled.modelHash,fields:state.fields.length,operations:state.operations.length});
  }
  const share=input.share??{};
  if(!object(share))fail("invalid shared coordinates");
  for(const [name,members] of ordered(Object.entries(share))){
    if(!validName(name)||!Array.isArray(members)||members.length<2)fail("invalid shared field "+name);
    let type;
    for(const member of members){
      const field=coordinates.get(member);
      if(!field||aliases.has(member)||type!==undefined&&type!==field.type)
        fail("incompatible or repeated shared coordinate "+member);
      type=field.type;aliases.set(member,name);
    }
    fields.set(name,{name,type});
  }
  for(const [coordinate,field] of coordinates){
    if(aliases.has(coordinate))continue;
    const [module]=coordinate.split("."),name=qualified(module,field.name);
    if(fields.has(name))fail("linked field name collision "+name);
    aliases.set(coordinate,name);fields.set(name,{name,type:field.type});
  }
  const declarations=ordered(fields).map(([,f])=>f);
  const beforeScope=new Map(declarations.map(f=>["before."+f.name,f.type]));
  const overrides=new Map();
  for(const item of list(input.initial??[],"initial")){
    shape(item,["field","expression"]);
    const field=fields.get(item.field);
    if(!field||overrides.has(item.field))fail("invalid initial override "+item.field);
    overrides.set(item.field,expression(item.expression,new Map(),field.type));
  }
  function reserve(map,name,coordinate){
    if(!validName(name)||map.has(name))fail("linked declaration name collision "+name);
    map.set(name,coordinate);
  }
  for(const [module,{state,helperNames,views:localViews,values}] of modules){
    const fieldNames=new Map(state.fields.map(f=>[f.name,aliases.get(module+"."+f.name)]));
    const localViewNames=new Map();
    for(const view of localViews){
      shape(view,["name","type","expression"]);
      if(!validName(view.name)||!isNativeType(view.type)||localViewNames.has(view.name))fail("invalid component view");
      const name=qualified(module,view.name);
      reserve(viewNames,name,module+"."+view.name);localViewNames.set(view.name,name);
    }
    const substitute=node=>{
      const dot=node.name.indexOf("."),scope=node.name.slice(0,dot),name=node.name.slice(dot+1);
      if(scope==="arg"||scope==="local")return node;
      const mapped=scope==="view"?localViewNames.get(name):["before","after","state"].includes(scope)?fieldNames.get(name):undefined;
      return mapped===undefined?undefined:{...node,name:scope+"."+mapped};
    };
    invariants.push(...rewrite(state.invariants,substitute));
    for(const op of state.operations){
      const name=qualified(module,op.name);
      reserve(operationNames,name,module+"."+op.name);
      const updates=rewrite(op.updates.map(u=>u.expression),substitute),written=new Map();
      for(let i=0;i<op.updates.length;i++){
        const field=fieldNames.get(op.updates[i].field),expression=updates[i],prior=written.get(field);
        // Two local coordinates can intentionally alias one resource.
        // Identical simultaneous assignments describe one update.
        if(prior&&nativeExpressionObjectHash(prior)!==nativeExpressionObjectHash(expression))
          fail("operation assigns conflicting values to a shared field: "+module+"."+op.name);
        written.set(field,expression);
      }
      operations.push({name,parameters:op.parameters,requires:rewrite(op.requires,substitute),ensures:rewrite(op.ensures,substitute),
        ...(op.locals?.length?{locals:op.locals.map(l=>{
          const expression=mapNativeExpressionGraph(rewrite([l.expression],substitute),(node,args)=>{
            const value=args===undefined?node:{...node,args};
            if(node.callee===undefined)return value;
            const callee=helperNames.get(node.callee);
            if(callee===undefined)fail("unknown component helper "+node.callee);
            return {...value,callee};
          })[0];
          return {...l,expression};
        })}:{}),
        updates:[...written].map(([field,expression])=>({field,expression}))});
    }
    for(const view of localViews)views.push({name:localViewNames.get(view.name),type:view.type,
      expression:rewrite([view.expression],substitute)[0]});
    for(const item of state.initial??[]){
      const name=fieldNames.get(item.field);
      if(overrides.has(name))continue;
      const valueHash=hashObject(values[item.field]),prior=defaults.get(name);
      if(prior&&prior.valueHash!==valueHash)fail("conflicting initial values for "+name+"; declare its initial value");
      if(!prior)defaults.set(name,{valueHash,expression:item.expression});
    }
  }
  for(const value of list(input.invariants??[],"invariants"))invariants.push(expression(value,beforeScope,"bool"));
  const facts=unique(invariants),initial=declarations.flatMap(f=>{
    const value=overrides.get(f.name)??defaults.get(f.name)?.expression;
    return value?[{field:f.name,expression:value}]:[];
  });
  const addedViews=list(input.views??[],"views");
  for(const view of addedViews){
    shape(view,["name","type","expression"]);
    if(!isNativeType(view.type))fail("invalid view type");
    reserve(viewNames,view.name,view.name);
  }
  const viewScope=new Map([...declarations.map(f=>["state."+f.name,f.type]),
    ...[...views,...addedViews].map(v=>["view."+v.name,v.type])]);
  views.push(...addedViews.map(v=>({name:v.name,type:v.type,expression:expression(v.expression,viewScope,v.type)})));

  const operationByCoordinate=new Map(operations.map(op=>[operationNames.get(op.name),op])),workflowDescriptors=[];
  const factsByField=new Map();
  facts.forEach((f,i)=>{
    const reads=new Set();
    mapNativeExpressionGraph([f],node=>{if(node.op==="var")reads.add(node.name.slice(7));});
    for(const field of reads){
      if(!factsByField.has(field))factsByField.set(field,[]);
      factsByField.get(field).push(i);
    }
  });
  // Named flows are ordinary simultaneous typed operations after lowering.
  // Substitution of the existing transitions preserves ordered batch
  // semantics, including every intermediate guarantee and frame equation.
  for(const flow of list(input.workflows??[],"workflows")){
    shape(flow,["name","parameters","steps"],["ensures"]);
    reserve(operationNames,flow.name,flow.name);
    const parameters=list(flow.parameters,"flow parameters"),args=new Map();
    for(const p of parameters){
      shape(p,["name","type"]);
      if(!validName(p.name)||!isNativeType(p.type)||args.has("arg."+p.name))fail("invalid flow parameter");
      args.set("arg."+p.name,p.type);
    }
    const scope=new Map([...beforeScope,...args]),current=new Map(declarations.map(f=>[f.name,variable("before."+f.name,f.type)]));
    const touched=new Set(),guards=[],calls=[],{locals,bind}=flowBindings();
    const baseline=new Map(current);
    function install(relation){
      guards.push(...relation.guards);
      for(const [field,value] of relation.patch){current.set(field,value);touched.add(field);}
    }
    const steps=list(flow.steps,"flow steps");
    if(!steps.length)fail("expected a nonempty flow");
    for(const step of steps){
      shape(step,["operation"],legacy?["arguments"]:["arguments","repeat"]);
      const op=operationByCoordinate.get(step.operation);
      if(!op)fail("unknown component operation "+step.operation);
      const supplied=step.arguments,actuals=supplied===undefined?
        op.parameters.map(p=>{
          const name="arg."+p.name;
          if(args.get(name)!==p.type)fail("no matching flow parameter for "+step.operation+"."+p.name);
          return variable(name,p.type);
        }):list(supplied,"flow arguments").map((arg,i)=>{
          if(!op.parameters[i])fail("too many flow arguments");
          return expression(arg,scope,op.parameters[i].type);
        });
      if(actuals.length!==op.parameters.length)fail("flow argument count mismatch");
      const count=own(step,"repeat")?repeatCount(step.repeat,scope):1n,dynamic=typeof count!=="bigint",descriptor={
        operation:op.name,arguments:op.parameters.length,inferredArguments:supplied===undefined};
      if(count===1n)install(lowerFlowStep(op,actuals,current,bind,facts,factsByField));
      else if(dynamic||count>1n){
        const unit=flowBindings(),relation=lowerFlowStep(op,actuals,baseline,unit.bind,facts,factsByField);
        const powered=powerFlowStep(relation,unit.locals,count);
        if(powered){
          const before=node=>node.name.startsWith("before.")?current.get(node.name.slice(7)):node;
          const countValue=dynamic?bind(rewrite([count],before)[0]):undefined;
          const read=node=>node.name===repeatCoordinate?countValue:before(node);
          install({guards:rewrite(powered.guards,read),
            patch:new Map([...powered.patch].map(([field,value])=>[field,bind(rewrite([value],read)[0])]))});
          descriptor.strategy=powered.method;descriptor.transformCompositions=powered.compositions;
        }else if(generalRecurrences){
          const before=node=>node.name.startsWith("before.")?current.get(node.name.slice(7)):node;
          const countValue=dynamic?bind(rewrite([count],before)[0]):integer(count);
          const repeated=lowerNativeRepeatedFlow(relation,unit.locals,countValue,{define,bind,current});
          install(repeated);
          descriptor.strategy=repeated.method;
          if(repeated.stateType)Object.assign(descriptor,{stateType:repeated.stateType,guarded:repeated.guarded,captures:repeated.captureCount});
        }else{
          if(dynamic)fail("runtime repeat has no compact affine translation with exact intermediate admission");
          admitRepeatedExpansion(relation,unit.locals,count);
          for(let i=0n;i<count;i++)install(lowerFlowStep(op,actuals,current,bind,facts,factsByField));
          descriptor.strategy="ordered-relation";
        }
      }else descriptor.strategy="identity";
      if(own(step,"repeat"))descriptor.repeat=dynamic?count:String(count);
      calls.push(descriptor);
    }
    const outputScope=new Map([...scope,...declarations.map(f=>["after."+f.name,f.type])]);
    let admission=unique(guards);
    // The ordered relation is pure, but an unbounded recurrence must not
    // be demanded after an earlier admission has already been rejected.
    if(generalRecurrences){
      let invokes=false;
      mapNativeExpressionGraph(locals.map(l=>l.expression),node=>{if(node.callee!==undefined)invokes=true;});
      if(invokes)admission=conjunction(admission);
    }
    const op=(legacy?inlineLegacyFlow:reduceFlowCoordinates)({name:flow.name,parameters,requires:admission,...(locals.length?{locals}:{}),updates:declarations.filter(f=>touched.has(f.name))
      .map(f=>({field:f.name,expression:current.get(f.name)})),
      ensures:list(flow.ensures??[],"flow guarantees").map(e=>expression(e,outputScope,"bool"))});
    operations.push(op);operationByCoordinate.set(flow.name,op);
    workflowDescriptors.push({name:flow.name,steps:calls,writes:op.updates.map(u=>u.field),
      ...(!legacy?{localCoordinates:op.locals?.length??0,eliminatedCoordinates:locals.length-(op.locals?.length??0)}:{})});
  }
  const model={schema:stateSchema,fields:declarations,invariants:facts,operations,
    ...(helpers.size?{functions:[...helpers.values()]}:{}),
    ...(initial.length?{initial}:{}),views,...(own(input,"presentation")?{presentation:input.presentation}:{})};
  const composition={schema:"gs-code/native-application-link-v1",components:componentDescriptors,
    fields:ordered(aliases).map(([coordinate,field])=>({coordinate,field})),
    operations:ordered(operationNames).map(([name,coordinate])=>({coordinate,name})),
    views:ordered(viewNames).map(([name,coordinate])=>({coordinate,name})),
    workflows:workflowDescriptors,logicalFields:coordinates.size,physicalFields:declarations.length};
  return {model,composition};
}
