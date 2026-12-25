import { validateNativeExpression, nativeArguments, evaluateNative, parseNativeRelationsSource, validateNativeProgram } from "./native-language.mjs";
import { nativeScalarTypes, encodeNativeValue } from "./native-values.mjs";
import { nativeSequenceAt, nativeSequenceValues, nativeOrderedSequenceSplice, nativeOrderedSequenceSplices, persistentNativeOrderedSequence, nativeSequenceOrderedBound, nativeOrderedStorageStats } from "./native-persistent-sequence.mjs";
import { nativeOrderedPageBound } from "./native-ordered-page.mjs";
import { createStorageMemory, storageSlotKernelModule, storageSharedSlotKernelModule, projectStorageCoordinates } from "./native-storage-lifetime.mjs";
import { hashObject } from "./snapshot.mjs";
import { nativeResourceClient, nativeResources } from "./native-resources.mjs";
import { kernelHex } from "../scripts/legacy-archive/generated/native-search-kernel.mjs";
import { nativeGraphSchema } from "./native-program-codec.mjs";
import { mapNativeExpressionGraph } from "./native-expression-graph.mjs";
import { compileNativeRecordBuffer } from "./native-record-buffer.mjs";
import { openNativeJournal, NativeJournalConflict } from "./native-journal.mjs";
import { createNativeIntegerDirectory, createNativeTupleDirectory } from "./native-primary-directory.mjs";

// Declarative, demand-driven relations over the canonical GS expression IR.
// Relations are keyed finite maps. Views denote pure functions of relations;
// the runtime maintains their exact deltas rather than rerunning queries.

const schema="gs-code/native-relations-v1",plans=new WeakMap();
const own=(o,k)=>Object.hasOwn(o,k);
const validName=s=>typeof s==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(s);
const fail=m=>{throw new Error("GS relations "+m);};
function exact(o,required,optional=[]){
  if(!o||typeof o!=="object"||Array.isArray(o)||required.some(k=>!own(o,k))||
    Object.keys(o).some(k=>!required.includes(k)&&!optional.includes(k)))fail("invalid declaration or request");
}
function freeze(o){
  if(o&&typeof o==="object"&&!Object.isFrozen(o)){for(const v of Object.values(o))freeze(v);Object.freeze(o);}
  return o;
}
const obj=entries=>Object.fromEntries(entries);
function fieldsOf(fields,parameters=false){
  if(!Array.isArray(fields))fail("expected fields");
  const seen=new Set();
  return fields.map(f=>{
    const rows=parameters&&f?.type==="rows";
    exact(f,["name","type"],rows?["fields","key"]:[]);
    if(!validName(f.name)||!(nativeScalarTypes.includes(f.type)||parameters&&f.type==="ints"||rows)||seen.has(f.name))fail("invalid or duplicate field "+f.name);
    seen.add(f.name);
    if(rows){
      const fields=fieldsOf(f.fields).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
      if(!fields.length)fail("empty action row input");
      if(own(f,"key")&&(!Array.isArray(f.key)||!f.key.length||new Set(f.key).size!==f.key.length||
        f.key.some(k=>!fields.some(field=>field.name===k))))fail("invalid action row input key");
      return {name:f.name,type:"rows",fields,...(own(f,"key")?{key:f.key.slice()}:{})};
    }
    return {name:f.name,type:f.type};
  });
}
function keyOf(row,key){return JSON.stringify(key.map(k=>encodeNativeValue(row[k])));}
const encodeRow=row=>obj(Object.entries(row).map(([k,v])=>[k,encodeNativeValue(v)]));
const sameRow=(a,b,fields)=>a===b||!!a&&!!b&&fields.every(f=>a[f.name]===b[f.name]);
const scalarBindings=(fields,prefix="row.")=>new Map(fields.map(f=>[prefix+f.name,f.type]));
function references(expression,out,prefix="row."){
  if(expression.op==="var"&&expression.name.startsWith(prefix))out.add(expression.name.slice(prefix.length));
  for(const arg of expression.args??[])references(arg,out,prefix);
  return out;
}
function sameReadSet(before,after,fields){
  return !!before&&!!after&&fields.every(f=>before[f]===after[f]);
}
function toRowExpression(e,prefix){
  if(e.op==="var")return {...e,name:"row."+e.name.slice(prefix.length)};
  return e.args?{...e,args:e.args.map(a=>toRowExpression(a,prefix))}:e;
}

export function compileNativeRelations(input){
  if(plans.has(input))return input;
  if(typeof input==="string")input=input.trimStart().startsWith("{")?JSON.parse(input):parseNativeRelationsSource(input);
  exact(input,["relations","views"],["schema","modelHash","constraints","operations"]);
  if(input.schema!==undefined&&input.schema!==schema)fail("unknown model schema");
  if(!Array.isArray(input.relations)||!Array.isArray(input.views)||!input.relations.length)fail("expected base relations and views");
  const nodes=new Map(),raw=new Map(),visiting=new Set(),ordered=[];
  function add(name,node){
    if(!validName(name)||nodes.has(name)||raw.has(name))fail("invalid or duplicate relation "+name);
    nodes.set(name,node);
  }
  for(const relation of input.relations){
    exact(relation,["name","fields","key"]);
    const fields=fieldsOf(relation.fields),byName=new Map(fields.map(f=>[f.name,f]));
    if(!Array.isArray(relation.key)||!relation.key.length||new Set(relation.key).size!==relation.key.length||
      relation.key.some(k=>!byName.has(k)))fail("invalid key for "+relation.name);
    add(relation.name,{kind:"base",name:relation.name,fields,key:relation.key.slice()});
  }
  for(const view of input.views){
    if(!validName(view?.name)||nodes.has(view.name)||raw.has(view.name))fail("invalid or duplicate view");
    raw.set(view.name,view);
  }
  function resolve(name){
    if(nodes.has(name))return nodes.get(name);
    const view=raw.get(name);
    if(!view)fail("unknown relation "+name);
    if(visiting.has(name))fail("cyclic relation dependency at "+name);
    visiting.add(name);
    if(!["select","group","join"].includes(view.kind))fail("unknown view operator "+view.kind);
    const left=view.kind==="join"?resolve(view.left):resolve(view.source);
    const right=view.kind==="join"?resolve(view.right):undefined;
    const env=right?new Map([...scalarBindings(left.fields,"left."),...scalarBindings(right.fields,"right.")]):scalarBindings(left.fields);
    const where=validateNativeExpression(view.where??{op:"literal",value:true},env,"bool");
    function expressions(items){
      if(!Array.isArray(items))fail("expected typed expressions");
      const fields=fieldsOf(items.map(({name,type})=>({name,type})));
      return items.map((item,i)=>{
        exact(item,["name","type","expression"]);
        return {...fields[i],expression:validateNativeExpression(item.expression,env,item.type)};
      });
    }
    let node;
    if(view.kind==="select"){
      exact(view,["kind","name","source","fields"],["where"]);
      const selected=expressions(view.fields);
      if(selected.some(f=>left.key.includes(f.name)))fail("selection inherits its source key");
      const keys=left.key.map(k=>left.fields.find(f=>f.name===k));
      node={kind:view.kind,name,source:left.name,key:left.key.slice(),
        fields:[...keys,...selected.map(({name,type})=>({name,type}))],where,selected};
    }else if(view.kind==="group"){
      exact(view,["kind","name","source","by","aggregates"],["where"]);
      const by=expressions(view.by);
      if(!Array.isArray(view.aggregates)||!view.aggregates.length)fail("expected aggregates");
      const aggregates=view.aggregates.map(a=>{
        if(a?.op==="count"){exact(a,["name","op"]);return {name:a.name,op:a.op};}
        exact(a,["name","op","expression"]);
        if(!["sum","min","max"].includes(a.op))fail("unknown aggregate "+a.op);
        return {name:a.name,op:a.op,expression:validateNativeExpression(a.expression,env,"int")};
      });
      const fields=fieldsOf([...by.map(({name,type})=>({name,type})),...aggregates.map(a=>({name:a.name,type:"int"}))]);
      // Min and max of the same expression share one exact ordered
      // multiplicity state. It is execution metadata, not model identity.
      const extrema=[],slots=new Map(),extremumSlots=aggregates.map(a=>{
        if(a.op!=="min"&&a.op!=="max")return -1;
        const identity=hashObject(a.expression);
        if(!slots.has(identity)){slots.set(identity,extrema.length);extrema.push(a.expression);}
        return slots.get(identity);
      });
      node={kind:view.kind,name,source:left.name,key:by.map(f=>f.name),fields,where,by,aggregates,extrema,extremumSlots};
    }else{
      exact(view,["kind","name","left","right","on","fields"],["where"]);
      if(!Array.isArray(view.on)||!view.on.length)fail("expected join equalities");
      const leftEnv=scalarBindings(left.fields,"left."),rightEnv=scalarBindings(right.fields,"right.");
      const on=view.on.map(pair=>{
        exact(pair,["left","right"]);
        const l=validateNativeExpression(pair.left,leftEnv),r=validateNativeExpression(pair.right,rightEnv);
        if(l.type!==r.type||!nativeScalarTypes.includes(l.type))fail("incompatible join key types");
        return {left:l,right:r};
      });
      const keys=[...left.key.map(k=>({name:"left_"+k,type:left.fields.find(f=>f.name===k).type})),
        ...right.key.map(k=>({name:"right_"+k,type:right.fields.find(f=>f.name===k).type}))];
      const selected=expressions(view.fields);
      const fields=fieldsOf([...keys,...selected.map(({name,type})=>({name,type}))]);
      const side=(source,prefix)=>({
        source:source.name,key:source.key,
        expressions:on.map(pair=>toRowExpression(pair[prefix],prefix+".")),
        reads:[...new Set([...source.key,...[where,...selected.map(f=>f.expression),...on.map(p=>p[prefix])]
          .flatMap(e=>[...references(e,new Set(),prefix+".")])])]
      });
      node={kind:view.kind,name,left:left.name,right:right.name,key:keys.map(f=>f.name),fields,where,on,selected,
        sides:[side(left,"left"),side(right,"right")]};
    }
    if(node.kind!=="join"){
      const expressions=[where,...(node.selected??node.by).map(f=>f.expression),
        ...(node.aggregates??[]).flatMap(a=>a.expression?[a.expression]:[])];
      node.reads=[...new Set(expressions.flatMap(e=>[...references(e,new Set())]))];
    }
    visiting.delete(name);nodes.set(name,node);ordered.push(node);return node;
  }
  for(const name of [...raw.keys()].sort())resolve(name);
  const body={schema,relations:[...nodes.values()].filter(n=>n.kind==="base").sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)
    .map(({name,fields,key})=>({name,fields,key})),views:ordered.map(n=>n.kind==="select"?
    {kind:n.kind,name:n.name,source:n.source,where:n.where,fields:n.selected}:n.kind==="join"?
    {kind:n.kind,name:n.name,left:n.left,right:n.right,on:n.on,where:n.where,fields:n.selected}:
    {kind:n.kind,name:n.name,source:n.source,where:n.where,by:n.by,aggregates:n.aggregates})};
  // Integrity constraints are part of the canonical model, not callbacks
  // supplied by individual clients. A reference targets a complete base key;
  // the normalized column order shares ordinary join/index access paths.
  if(input.constraints!==undefined&&!Array.isArray(input.constraints))fail("expected relation constraints");
  const constraints=[],constraintKeys=new Set();
  for(const constraint of input.constraints??[]){
    let normalized;
    if(constraint?.kind==="empty"){
      exact(constraint,["kind","relation"]);
      if(!nodes.has(constraint.relation))fail("unknown assertion relation "+constraint.relation);
      normalized={kind:"empty",relation:constraint.relation};
    }else if(constraint?.kind==="reference"){
      exact(constraint,["kind","source","fields","target","key"]);
      const source=nodes.get(constraint.source),target=nodes.get(constraint.target);
      if(source?.kind!=="base"||target?.kind!=="base")fail("reference requires base relations");
      const {fields,key}=constraint;
      if(!Array.isArray(fields)||!Array.isArray(key)||fields.length!==target.key.length||
        key.length!==target.key.length||new Set(key).size!==key.length||
        !target.key.every(k=>key.includes(k))||new Set(fields).size!==fields.length)
        fail("reference requires the complete target key");
      const columns=target.key.map(k=>fields[key.indexOf(k)]);
      for(let i=0;i<columns.length;i++){
        const field=source.fields.find(f=>f.name===columns[i]);
        const targetField=target.fields.find(f=>f.name===target.key[i]);
        if(!field||field.type!==targetField.type)fail("incompatible reference field "+columns[i]);
      }
      normalized={kind:"reference",source:source.name,fields:columns,target:target.name,key:target.key.slice()};
    }else fail("unknown relation constraint");
    const identity=hashObject(normalized);
    if(constraintKeys.has(identity))fail("duplicate relation constraint");
    constraintKeys.add(identity);constraints.push(normalized);
  }
  constraints.sort((a,b)=>{const x=hashObject(a),y=hashObject(b);return x<y?-1:x>y?1:0;});
  // Existing unconstrained model identities and journal compatibility survive.
  if(constraints.length)body.constraints=constraints;
  if(input.operations!==undefined&&!Array.isArray(input.operations))fail("expected relation operations");
  const operations=new Map(),operationSources=new Map(),compilingOperations=new Set();
  for(const operation of input.operations??[]){
    exact(operation,["name","parameters","steps"]);
    if(!validName(operation.name)||operationSources.has(operation.name))fail("invalid or duplicate action "+operation.name);
    operationSources.set(operation.name,operation);
  }
  function compileOperation(name){
    if(operations.has(name))return operations.get(name);
    const operation=operationSources.get(name);
    if(!operation)fail("unknown observed action "+name);
    if(compilingOperations.has(name))fail("cyclic action observation "+name);
    compilingOperations.add(name);
    const parameters=fieldsOf(operation.parameters,true),env=scalarBindings(parameters.filter(p=>p.type!=="rows"),"arg."),aliases=new Map(),steps=[];
    const rowInputs=new Map(parameters.filter(p=>p.type==="rows").map(p=>[p.name,p.fields]));
    for(const name of rowInputs.keys())env.set("arg."+name+".count","int");
    if(!Array.isArray(operation.steps)||!operation.steps.length||operation.steps.at(-1)?.kind!=="return")
      fail("action must end with a return");
    function bind(items,fields,complete,conditional=false,collection=false){
      if(!Array.isArray(items))fail("expected action bindings");
      const names=new Set(),values=[];
      for(const item of items){
        exact(item,["name","expression"],[...(conditional?["when"]:[]),...(collection?["many"]:[])]);
        if(!validName(item.name)||names.has(item.name))fail("invalid or duplicate action binding "+item.name);
        const target=fields?.find(f=>f.name===item.name);
        if(fields&&!target)fail("unknown action binding "+item.name);
        const many=own(item,"many");
        if(many&&(item.many!==true||target?.type!=="int"))fail("collection partition requires integer column");
        const expression=validateNativeExpression(item.expression,env,many?"ints":target?.type);
        if(!nativeScalarTypes.includes(expression.type)&&!((many||fields===undefined||target?.type==="ints")&&expression.type==="ints"))fail("invalid action binding type");
        const when=own(item,"when")?validateNativeExpression(item.when,env,"bool"):undefined;
        names.add(item.name);values.push({name:item.name,expression,...(many?{many:true}:{}),...(when?{when}:{})});
      }
      if(complete&&names.size!==fields.length)fail("action read requires complete key");
      return fields?fields.filter(f=>names.has(f.name)).map(f=>values.find(v=>v.name===f.name)):values.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
    }
    function declareRead(alias,node){
      if(!node||!validName(alias)||["arg","present","local"].includes(alias)||aliases.has(alias))
        fail("invalid action read "+alias);
      aliases.set(alias,node);
      env.set("present."+alias,"bool");
      for(const f of node.fields)env.set(alias+"."+f.name,f.type);
    }
    function compileRead(step,allowAfter=true){
      exact(step,["kind","alias","relation","key"],allowAfter?["after"]:[]);
      if(own(step,"after")&&step.after!==true)fail("invalid post-state read");
      const node=nodes.get(step.relation);
      if(!node)fail("unknown action read relation "+step.relation);
      const key=bind(step.key,node.key.map(k=>node.fields.find(f=>f.name===k)),true);
      declareRead(step.alias,node);
      return {kind:"read",alias:step.alias,relation:node.name,key,...(step.after?{after:true}:{})};
    }
    function compileObserve(step){
      exact(step,["kind","alias","action","args"],["when"]);
      const callee=compileOperation(step.action);
      if(callee.parameters.some(p=>p.type==="rows")||
        callee.steps.some(s=>s.kind==="set"||s.kind==="delete"||s.kind==="each"||s.after))
        fail("observed action must be read-only with scalar or integer sequence arguments");
      const args=bind(step.args,callee.parameters,true);
      const when=step.when===undefined?undefined:validateNativeExpression(step.when,env,"bool");
      const fields=callee.steps.at(-1).fields.map(f=>({name:f.name,type:f.expression.type}));
      declareRead(step.alias,{kind:"observation",fields});
      return {kind:"observe",alias:step.alias,action:step.action,args,...(when?{when}:{})};
    }
    function compileLet(step){
      exact(step,["kind","name","expression"]);
      if(!validName(step.name)||env.has("local."+step.name))fail("invalid or duplicate action local "+step.name);
      const expression=validateNativeExpression(step.expression,env);
      if(!nativeScalarTypes.includes(expression.type)&&expression.type!=="ints")fail("invalid action local type");
      env.set("local."+step.name,expression.type);
      return {kind:"let",name:step.name,expression};
    }
    function compileRequirement(step){
      exact(step,["kind","expression"],["code","message"]);
      if(own(step,"code")===own(step,"message"))fail("invalid action rejection");
      if(own(step,"code")&&(typeof step.code!=="string"||!step.code))fail("invalid action rejection");
      return {kind:"require",expression:validateNativeExpression(step.expression,env,"bool"),
        ...(own(step,"code")?{code:step.code}:{message:validateNativeExpression(step.message,env,"text")})};
    }
    function compileMutation(step){
      const write=step.kind==="set";
      exact(step,write?["kind","alias","fields"]:["kind","alias"],["when"]);
      const node=aliases.get(step.alias);
      if(node?.kind!=="base")fail("action mutation requires base read");
      const fields=write?bind(step.fields,node.fields.filter(f=>!node.key.includes(f.name)),false):undefined;
      if(write&&!fields.length&&node.fields.length!==node.key.length)fail("empty action set");
      return {kind:step.kind,alias:step.alias,...(write?{fields}:{}),
        ...(step.when!==undefined?{when:validateNativeExpression(step.when,env,"bool")}:{})};
    }
    function compileEach(step){
      const fromRows=own(step,"input");
      exact(step,["kind","name",fromRows?"input":"values","steps"],fromRows?["indexed","when"]:["distinct","excluded","indexed","when"]);
      if(!validName(step.name)||env.has("local."+step.name)||!Array.isArray(step.steps)||!step.steps.length||
        own(step,"distinct")&&step.distinct!==true)fail("invalid mutation comprehension");
      if(fromRows&&!rowInputs.has(step.input))fail("unknown action row input "+step.input);
      const values=fromRows?undefined:validateNativeExpression(step.values,env,"ints");
      const excluded=step.excluded===undefined?undefined:validateNativeExpression(step.excluded,env,"ints");
      const when=step.when===undefined?undefined:validateNativeExpression(step.when,env,"bool");
      const priorEnv=new Map(env),priorAliases=new Map(aliases);
      const itemType=fromRows?"record("+rowInputs.get(step.input).map(f=>f.name+":"+f.type).join(",")+")":"int";
      env.set("local."+step.name,itemType);
      if(own(step,"indexed")){
        if(!validName(step.indexed)||env.has("local."+step.indexed))fail("invalid action collection index");
        env.set("local."+step.indexed,"int");
      }
      const steps=step.steps.map(s=>{
        if(s?.kind==="read")return compileRead(s,false);
        if(s?.kind==="observe")return compileObserve(s);
        if(s?.kind==="let")return compileLet(s);
        if(s?.kind==="require")return compileRequirement(s);
        if(s?.kind==="set"||s?.kind==="delete")return compileMutation(s);
        if(s?.kind==="each")return compileEach(s);
        fail("invalid mutation comprehension step");
      });
      env.clear();for(const pair of priorEnv)env.set(...pair);
      aliases.clear();for(const pair of priorAliases)aliases.set(...pair);
      return {kind:"each",name:step.name,...(fromRows?{input:step.input}:{values}),steps,...(step.distinct?{distinct:true}:{}),...(excluded?{excluded}:{}),...(step.indexed?{indexed:step.indexed}:{}),...(when?{when}:{})};
    }
    function compileCollect(step){
      exact(step,["kind","name","alias","relation","by","observations","where","expression"],["descending","lower","upper","limit","alternatives","order","matches","search"]);
      if(!validName(step.name)||env.has("local."+step.name)||!Array.isArray(step.observations))fail("invalid action collection");
      const node=nodes.get(step.relation);
      if(!node)fail("unknown action collection relation "+step.relation);
      if(own(step,"alternatives")&&!Array.isArray(step.alternatives))fail("invalid collection alternatives");
      const partitions=[step.by,...(step.alternatives??[])].map(p=>bind(p,node.fields,false,true,true));
      // A collection is a set union of source rows. Canonicalize the
      // alternatives independently of declaration order or repetition.
      const unique=new Map(partitions.map(p=>[hashObject(p),p]));
      const [by,...alternatives]=[...unique.keys()].sort().map(k=>unique.get(k));
      const options=obj(["descending","lower","upper","limit"].filter(k=>own(step,k)).map(k=>[k,validateNativeExpression(step[k],env,k==="descending"?"bool":"int")]));
      const priorEnv=new Map(env),priorAliases=new Map(aliases);
      declareRead(step.alias,node);
      const observations=step.observations.map(s=>{
        if(s?.kind==="read")return compileRead(s,false);
        if(s?.kind==="observe")return compileObserve(s);
        if(s?.kind==="let")return compileLet(s);
        fail("action collection observation must be read, observe or let");
      });
      const where=validateNativeExpression(step.where,env,"bool"),expression=validateNativeExpression(step.expression,env,"int");
      let matches;
      if(own(step,"matches")){
        if(!Array.isArray(step.matches)||!step.matches.length)fail("invalid collection match");
        const rowScope=scalarBindings(node.fields,step.alias+".");
        const canonical=items=>[...new Map(items.map(x=>[hashObject(x),x])).entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,x])=>x);
        matches=canonical(step.matches.map(item=>{
          exact(item,["sources","needle"],["folded"]);
          if(!Array.isArray(item.sources)||!item.sources.length||own(item,"folded")&&item.folded!==true)fail("invalid collection match");
          return {sources:canonical(item.sources.map(e=>validateNativeExpression(e,rowScope,"text"))),
            needle:validateNativeExpression(item.needle,priorEnv,"text"),...(item.folded?{folded:true}:{})};
        }));
      }
      let search;
      if(own(step,"search")){
        const spec=step.search;
        exact(spec,["body","names","query"],["mode"]);
        const rowScope=scalarBindings(node.fields,step.alias+".");
        search={body:validateNativeExpression(spec.body,rowScope,"text"),names:validateNativeExpression(spec.names,rowScope,"text"),
          query:validateNativeExpression(spec.query,priorEnv,"text"),
          ...(own(spec,"mode")?{mode:validateNativeExpression(spec.mode,priorEnv,"text")}:{})};
      }
      let order;
      if(own(step,"order")){
        if(!Array.isArray(step.order)||!step.order.length)fail("invalid collection ordering");
        order=step.order.map(item=>{
          exact(item,["expression","direction"]);
          const expression=validateNativeExpression(item.expression,env);
          if(!nativeScalarTypes.includes(expression.type)||!["asc","desc"].includes(item.direction))fail("invalid collection ordering");
          return {expression,direction:item.direction};
        });
      }
      env.clear();for(const pair of priorEnv)env.set(...pair);
      aliases.clear();for(const pair of priorAliases)aliases.set(...pair);
      env.set("local."+step.name,"ints");
      return {kind:"collect",name:step.name,alias:step.alias,relation:node.name,by,observations,where,expression,
        ...(matches?{matches}:{}),...(search?{search}:{}),...(alternatives.length?{alternatives}:{}),...(order?{order}:{}),...options};
    }
    let postPhase=false;
    for(const [index,step] of operation.steps.entries()){
      if(step?.kind==="read"){
        if(step.after)postPhase=true;
        else if(postPhase)fail("pre-state read after post-state phase");
        steps.push(compileRead(step));
      }else if(step?.kind==="observe"){
        steps.push(compileObserve(step));
      }else if(step?.kind==="let"){
        steps.push(compileLet(step));
      }else if(step?.kind==="each"){
        if(postPhase)fail("mutation comprehension after post-state read");
        steps.push(compileEach(step));
      }else if(step?.kind==="collect"){
        steps.push(compileCollect(step));
      }else if(step?.kind==="choose"){
        exact(step,["kind","alias","relation","by","observations","where","order"]);
        const node=nodes.get(step.relation);
        if(!node)fail("unknown action choice relation "+step.relation);
        const by=bind(step.by,node.fields,false,true);
        declareRead(step.alias,node);
        if(!Array.isArray(step.observations)||!Array.isArray(step.order))fail("invalid action choice");
        const observations=step.observations.map(observation=>{
          if(observation?.kind==="read")return compileRead(observation,false);
          if(observation?.kind==="observe")return compileObserve(observation);
          if(observation?.kind==="let")return compileLet(observation);
          fail("action choice observation must be read, observe or let");
        });
        const where=validateNativeExpression(step.where,env,"bool");
        const order=step.order.map(item=>{
          exact(item,["expression","direction"]);
          const expression=validateNativeExpression(item.expression,env);
          if(!nativeScalarTypes.includes(expression.type)||!["asc","desc"].includes(item.direction))
            fail("invalid action choice ordering");
          return {expression,direction:item.direction};
        });
        steps.push({kind:"choose",alias:step.alias,relation:node.name,by,observations,where,order});
      }else if(step?.kind==="require"){
        steps.push(compileRequirement(step));
      }else if(step?.kind==="set"||step?.kind==="delete"){
        if(postPhase)fail("mutation after post-state read");
        steps.push(compileMutation(step));
      }else if(step?.kind==="return"){
        exact(step,["kind","fields"]);
        if(index!==operation.steps.length-1)fail("action return must be final");
        steps.push({kind:"return",fields:bind(step.fields,undefined,false)});
      }else fail("unknown relation action step");
    }
    const compiled={name:operation.name,parameters,steps};
    operations.set(operation.name,compiled);compilingOperations.delete(name);return compiled;
  }
  for(const name of operationSources.keys())compileOperation(name);
  if(operations.size)body.operations=[...operations.values()].sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  const modelHash=hashObject(body);
  if(input.modelHash!==undefined&&input.modelHash!==modelHash)fail("model fingerprint mismatch");
  const model=freeze({...body,modelHash});
  const consumers=new Map(),rank=new Map(ordered.map((n,i)=>[n.name,i]));
  for(const node of ordered)for(const source of new Set(node.kind==="join"?[node.left,node.right]:[node.source])){
    if(!consumers.has(source))consumers.set(source,[]);
    consumers.get(source).push(node.name);
  }
  for(const node of nodes.values())freeze(node);
  plans.set(model,{nodes,ordered,consumers,rank,operations});return model;
}

export function createNativeRelations(input,{initial={},initialRevision=0,residency={},resources=nativeResources,computation="exact"}={}){
  const model=compileNativeRelations(input),{nodes,ordered,consumers,rank,operations}=plans.get(model);
  if(!["exact","machine"].includes(computation))fail("unknown computation projection");
  const physical=computation==="machine"?createNativeRelationEvaluator(model):undefined;
  const compute=(e,env)=>physical?physical.evaluate(e,env):evaluateNative(e,env);
  const evaluate=(expression,row)=>compute(expression,{get:name=>row[name.slice(4)],has:name=>own(row,name.slice(4))});
  const assertions=(model.constraints??[]).filter(c=>c.kind==="empty");
  const referencePlans=[];
  if(!initial||typeof initial!=="object"||Array.isArray(initial))fail("expected initial relation data");
  // Each entry is {row, members?}. Group multiplicity is internal even
  // when a count is not selected. It must survive zero-sum changes.
  const tables=new Map(),active=new Set(),indexes=new Map(),indexesBySource=new Map(),accesses=new Map(),joinIndexes=new Map(),groupAccesses=new WeakMap(),sideAccesses=new WeakMap(),primaryMemory=createStorageMemory();
  if(!residency||typeof residency!=="object"||Array.isArray(residency))fail("invalid residency options");
  const incremental=residency.incremental??true,adaptive=residency.adaptive??true,deltaBudget=residency.deltaWork??20000;
  const memo=createRelationMemo(residency.pointMemo,{adaptive});
  if(typeof incremental!=="boolean"||typeof adaptive!=="boolean"||!Number.isSafeInteger(deltaBudget)||deltaBudget<1)fail("invalid incremental residency");
  class DeltaBudget extends Error {}
  class AdaptiveBudget extends Error {}
  const maxDemandIndexEntries=residency.maxDemandIndexEntries??250000;
  const indexIdleOperations=residency.indexIdleOperations??4096;
  if(!Number.isSafeInteger(maxDemandIndexEntries)||maxDemandIndexEntries<0||
    !Number.isSafeInteger(indexIdleOperations)||indexIdleOperations<1)fail("invalid index residency");
  const demandIndexes=new Map(),accessesBySource=new Map();
  let demandEntries=0,demandBytes=0,residencyClock=0,indexEvictions=0,indexExpirations=0,resourceIndexEvictions=0;
  const membershipBytes=(bucket,key)=>128+2*(bucket.length+key.length);
  function touchIndex(index,pin=false){
    if(index.primary)return;
    if(pin&&!index.pinned){
      if(demandIndexes.delete(index.id)){demandEntries-=index.entries;demandBytes-=index.bytes;}
      index.pinned=true;
    }
    if(index.pinned)return;
    if(!demandIndexes.delete(index.id)){demandEntries+=index.entries;demandBytes+=index.bytes;}
    index.lastAccess=residencyClock;demandIndexes.set(index.id,index);
  }
  function dropIndex(index,expired){
    demandIndexes.delete(index.id);demandEntries-=index.entries;demandBytes-=index.bytes;
    indexes.delete(index.id);
    const set=indexesBySource.get(index.source);set.delete(index);
    if(!set.size)indexesBySource.delete(index.source);
    index.buckets=undefined;index.entries=0;index.bytes=0;
    index.coveredKey=undefined;index.coveredGram=undefined;
    index.lexicalCoverage=undefined;index.lexicalStats=undefined;
    if(expired)indexExpirations++;else indexEvictions++;
  }
  function trimIndexes(){
    for(const index of demandIndexes.values()){
      if(residencyClock-index.lastAccess<=indexIdleOperations&&demandEntries<=maxDemandIndexEntries)break;
      dropIndex(index,residencyClock-index.lastAccess>indexIdleOperations);
    }
  }
  function advanceResidency(){residencyClock++;memo.advance();}
  const resourceBytes=()=>memo.estimatedBytes()+demandBytes;
  // Index acceleration and computed point values have independent
  // lifetimes. Do not throw away a tiny hot result to reclaim a huge index.
  const indexResource=nativeResourceClient(resources,"relation-index",target=>{
    while(demandBytes>target&&demandIndexes.size){
      dropIndex(demandIndexes.values().next().value,false);resourceIndexEvictions++;
    }
    return demandBytes;
  },{priority:1});
  const pointResource=nativeResourceClient(resources,"relation-result",target=>memo.reclaim(target),{priority:2});
  function resourceOperation(run){
    return pointResource.run(()=>indexResource.run(()=>{
      try{return run();}
      finally{trimIndexes();pointResource.update(memo.estimatedBytes());indexResource.update(demandBytes);}
    }));
  }
  if(!Number.isSafeInteger(initialRevision)||initialRevision<0)fail("invalid initial revision");
  let revision=initialRevision,committing=false;
  function nodeFor(name){
    const node=nodes.get(name);if(!node)fail("unknown relation "+name);return node;
  }
  function typedRow(node,raw){return obj(nativeArguments({parameters:node.fields},raw));}
  function typedKey(node,raw){
    return keyOf(obj(nativeArguments({parameters:node.key.map(k=>node.fields.find(f=>f.name===k))},raw)),node.key);
  }
  for(const {name} of model.relations){
    const node=nodeFor(name),rows=own(initial,name)?initial[name]:[];
    if(!Array.isArray(rows))fail("expected initial rows for "+name);
    function* entries(){
      for(const raw of rows){
        const row=typedRow(node,raw);
        yield [keyOf(row,node.key),{row}];
      }
    }
    tables.set(name,createNativeRowTable(node.fields,entries(),{
      mode:residency.primaryStorage??"auto",expectedRows:rows.length,name,key:node.key,memory:primaryMemory}));
  }
  for(const name of Object.keys(initial))if(nodeFor(name).kind!=="base")fail("initial data must target base relations");
  const project=(node,row)=>row&&evaluate(node.where,row)?{row:obj([
    ...node.key.map(k=>[k,row[k]]),...node.selected.map(f=>[f.name,evaluate(f.expression,row)])])}:null;
  const groupKey=(node,row)=>obj(node.by.map(f=>[f.name,evaluate(f.expression,row)]));
  function zeroGroup(node,key){return {row:obj([...Object.entries(key),...node.aggregates.map(a=>[a.name,0n])]),members:0n};}
  const emptyExtremum=Object.freeze([]);
  const pageBound=computation==="machine"?nativeOrderedPageBound:undefined;
  const boundOrdered=(values,value,stride=1,upper=false)=>nativeSequenceOrderedBound(values,value,{stride,upper,pageBound});
  function changeExtremum(previous,value,sign){
    // Ordered value/count pairs reuse GS's existing immutable block
    // sequence. Updates share unchanged blocks and cannot corrupt the
    // committed group during preview or failed durable publication.
    let values=previous?.values??emptyExtremum;
    const at=boundOrdered(values,value,2),found=nativeSequenceAt(values,at)===value;
    const prior=found?nativeSequenceAt(values,at+1):0n,next=prior+sign;
    if(next<0n)throw new Error("Negative extremum multiplicity");
    if(!next)values=nativeOrderedSequenceSplice(values,at,2,[]);
    else if(found)values=nativeOrderedSequenceSplice(values,at+1,1,[next]);
    else values=nativeOrderedSequenceSplice(values,at,0,[value,next]);
    return {values,bytes:nativeOrderedStorageStats(values).estimatedBytes};
  }
  function contribute(node,row,sign,get,set){
    if(!row||!evaluate(node.where,row))return false;
    const key=groupKey(node,row),id=keyOf(key,node.key),old=get(id)??zeroGroup(node,key);
    const members=old.members+sign;
    if(members<0n)throw new Error("Negative relation multiplicity");
    // An extremum has no scalar identity on an empty set. A group with
    // extrema is absent when empty, including a keyless global group.
    if(members===0n&&(node.key.length||node.extrema.length)){set(id,null);return true;}
    const extrema=node.extrema.map((e,i)=>changeExtremum(old.extrema?.[i],evaluate(e,row),sign));
    const fields=node.aggregates.map((a,i)=>{
      const slot=node.extremumSlots[i];
      if(slot<0)return [a.name,old.row[a.name]+sign*(a.op==="count"?1n:evaluate(a.expression,row))];
      const values=extrema[slot].values;
      return [a.name,nativeSequenceAt(values,a.op==="min"?0:values.length-2)];
    });
    set(id,{row:obj([...Object.entries(key),...fields]),members,
      ...(extrema.length?{extrema,extremaBytes:extrema.reduce((n,e)=>n+e.bytes+128,0)}:{})});return true;
  }
  const expressionKey=(expressions,row)=>JSON.stringify(expressions.map(e=>encodeNativeValue(evaluate(e,row))));
  const indexKey=(index,row)=>index.columns?keyOf(row,index.columns):expressionKey(index.expressions,row);
  // Literal search semantics are exact UTF-16 substring matching. Folded
  // mode uses NFC + default Unicode lowercasing, not locale-specific or
  // morphological equivalence. Trigrams are only a necessary condition.
  const normalizeMatch=(text,folded)=>folded?text.normalize("NFC").toLowerCase().normalize("NFC"):text;
  function gramKeys(text){
    const keys=new Set();
    for(let i=0;i+3<=text.length;i++)keys.add(JSON.stringify([text.slice(i,i+3)]));
    return keys;
  }
  function analyzeLexical(index,row){
    return lexicalDocument(evaluate(index.expressions[0],row),evaluate(index.expressions[1],row));
  }
  function indexKeys(index,row){
    if(!index.grams)return [indexKey(index,row)];
    if(index.grams==="lexical")return lexicalKeys(analyzeLexical(index,row),index.lexicalCoverage);
    if(index.coveredKey!==undefined)return new Set(index.expressions.some(e=>normalizeMatch(evaluate(e,row),index.grams==="folded").includes(index.coveredGram))?[index.coveredKey]:[]);
    const keys=new Set();
    for(const e of index.expressions)
      for(const key of gramKeys(normalizeMatch(evaluate(e,row),index.grams==="folded")))keys.add(key);
    return keys;
  }
  // A singleton bucket is its row key, not a separately allocated Set.
  // Promote only when actual multiplicity requires it, and demote again
  // after deletions. Both states implement exactly the same membership.
  // One secondary membership representation supplies both equality
  // lookup and ordered endpoints; there is no second aggregate cache.
  const scalarId=key=>BigInt(JSON.parse(key)[0]);
  const scalarKey=value=>JSON.stringify([value.toString()]);
  const orderedPosition=(values,value,upper=false)=>boundOrdered(values,value,1,upper);
  const orderedBucket=values=>({ordered:true,values,size:values.length});
  const orderedBytes=(key,bucket)=>!bucket?0:typeof bucket==="string"?membershipBytes(key,bucket):
    64+2*key.length+nativeOrderedStorageStats(bucket.values).estimatedBytes;
  function bucketHas(bucket,key){
    if(typeof bucket==="string")return bucket===key;
    if(!bucket)return false;
    if(!bucket.ordered)return bucket.has(key);
    const value=scalarId(key),i=orderedPosition(bucket.values,value);
    return nativeSequenceAt(bucket.values,i)===value;
  }
  function* bucketKeys(bucket){
    if(typeof bucket==="string")yield bucket;
    else if(bucket?.ordered)for(const value of bucket.values)yield scalarKey(value);
    else if(bucket)yield* bucket;
  }
  function orderedChanges(bucket,changes){
    const values=!bucket?emptyExtremum:typeof bucket==="string"?Object.freeze([scalarId(bucket)]):bucket.values;
    const sorted=[...changes].map(([key,present])=>[scalarId(key),present]).sort(([a],[b])=>a<b?-1:a>b?1:0);
    const edits=[];
    for(const [value,present] of sorted){
      const at=orderedPosition(values,value),found=nativeSequenceAt(values,at)===value;
      if(found===present)continue;
      const last=edits.at(-1);
      // All offsets name the same committed root. Several inserted
      // keys can precede one removed key at the same original ordinal.
      if(last?.at===at){
        if(present)last.insert.push(value);else last.remove=1;
      }else edits.push({at,remove:found?1:0,insert:present?[value]:[]});
    }
    if(!edits.length)return bucket;
    const next=nativeOrderedSequenceSplices(values,edits);
    return next.length===0?undefined:next.length===1?scalarKey(nativeSequenceAt(next,0)):orderedBucket(next);
  }
  function addBucket(buckets,id,key){
    const old=buckets.get(id);
    if(old===undefined)buckets.set(id,key);
    else if(typeof old==="string"){if(old!==key)buckets.set(id,new Set([old,key]));}
    else old.add(key);
  }
  function removeBucket(buckets,id,key){
    const old=buckets.get(id);
    if(typeof old==="string"){if(old===key)buckets.delete(id);}
    else if(old){
      old.delete(key);
      if(old.size===1)buckets.set(id,old.values().next().value);
      else if(!old.size)buckets.delete(id);
    }
  }
  // A primary table is already an exact index. Reuse it even when the join
  // lists the key columns in another order. Only non-key access paths need
  // an additional bucket structure.
  function accessFor(source,expressions,grams){
    const id=hashObject(grams?[source,expressions,{grams}]:[source,expressions]);
    if(accesses.has(id))return accesses.get(id);
    const node=nodeFor(source),columns=expressions.map(e=>e.op==="var"?e.name.slice(4):undefined);
    const primary=!grams&&columns.length===node.key.length&&node.key.every(k=>columns.includes(k));
    const permutation=primary?node.key.map(k=>columns.indexOf(k)):undefined;
    const access={id,source,expressions,primary,permutation,...(grams?{grams}:{}),
      expressionIds:expressions.map(e=>hashObject(e)),
      columns:columns.every(c=>c!==undefined)?columns:undefined,
      reads:[...new Set(expressions.flatMap(e=>[...references(e,new Set())]))],
      identity:primary&&permutation.every((n,i)=>n===i)};
    accesses.set(id,access);
    if(!accessesBySource.has(source))accessesBySource.set(source,new Set());
    accessesBySource.get(source).add(access);
    return access;
  }
  function primaryKey(access,bucket){
    if(access.identity)return bucket;
    const values=JSON.parse(bucket);
    return JSON.stringify(access.permutation.map(i=>values[i]));
  }
  function accessForSide(side){
    if(!sideAccesses.has(side))sideAccesses.set(side,accessFor(side.source,side.expressions));
    return sideAccesses.get(side);
  }
  function accessForGroup(node){
    if(!groupAccesses.has(node))groupAccesses.set(node,accessFor(node.source,node.by.map(f=>f.expression)));
    return groupAccesses.get(node);
  }
  // Select representation from the model, independently of read order.
  const endpointGroups=new Map();
  for(const node of ordered){
    if(node.kind!=="group"||!node.key.length||!node.extrema.length||
      node.where.op!=="literal"||node.where.value!==true)continue;
    const source=nodeFor(node.source);
    if(source.kind!=="base"||source.key.length!==1||source.fields.find(f=>f.name===source.key[0]).type!=="int")continue;
    if(!node.aggregates.every(a=>a.op==="count"||
      (a.op==="min"||a.op==="max")&&a.expression.op==="var"&&a.expression.name==="row."+source.key[0]))continue;
    const access=accessForGroup(node);
    if(!access.primary){access.ordered=true;endpointGroups.set(node.name,access);}
  }
  function orderBuckets(buckets){
    for(const [key,bucket] of buckets){
      if(typeof bucket==="string"||bucket.ordered)continue;
      const values=[...bucket].map(scalarId).sort((a,b)=>a<b?-1:a>b?1:0);
      buckets.set(key,orderedBucket(persistentNativeOrderedSequence(values)));
    }
  }
  // Ordered access is also discovered from a typed collection demand.
  // Upgrade a resident equality index in place, preserving its identity
  // and accounting rather than allocating a second physical index.
  function prepareOrderedAccess(access,candidate){
    if(access.primary||access.grams)return false;
    const node=nodeFor(access.source);
    if(node.kind!=="base"||node.key.length!==1||node.fields.find(f=>f.name===node.key[0]).type!=="int")return false;
    if(candidate)return !!access.ordered&&indexes.has(access.id);
    if(!access.ordered){
      const index=indexes.get(access.id);
      if(index){
        const ordered=new Map(index.buckets);
        orderBuckets(ordered);
        const bytes=[...ordered].reduce((n,[key,bucket])=>n+orderedBytes(key,bucket),0);
        if(!index.pinned)demandBytes+=bytes-index.bytes;
        index.buckets=ordered;index.bytes=bytes;
      }
      access.ordered=true;
    }
    return true;
  }
  const projectedEntries=(table,names)=>table.projectedEntries?.(names)??table;
  const projectedGet=(table,key,names)=>names&&table.getProjected?table.getProjected(key,names):table.get(key);
  function ensureIndex(side,pin=false,work){
    const index=accesses.get(side.id)===side?side:accessForSide(side);
    if(index.primary)return index;
    if(indexes.has(index.id)){touchIndex(index,pin);return index;}
    if(index.grams&&index.oversizeRevision===revision)return;
    const table=materialize(index.source),buckets=new Map();let bytes=0,entries=0;
    const lexical=index.grams==="lexical"?{count:0,length:0}:undefined;
    const direct=!index.grams&&index.columns&&table.packed&&table.keyEntries;
    const entriesSource=direct?table.keyEntries(index.columns):projectedEntries(table,index.reads);
    for(const [key,entry] of entriesSource){
      if(work)work.indexedRows++;
      let keys;
      if(direct)keys=[entry];
      else if(lexical){
        const doc=analyzeLexical(index,entry.row);lexical.count++;lexical.length+=doc.length;keys=lexicalKeys(doc);
      }else keys=indexKeys(index,entry.row);
      for(const bucket of keys){
        if(index.grams&&entries>=maxDemandIndexEntries){
          // No oversized search index is admitted. The exact scan remains
          // available; repeated reads of this revision need not retry it.
          index.oversizeRevision=revision;index.overflowRows=table.size;
          if(work)work.postingBuildAborts=(work.postingBuildAborts??0)+1;
          return;
        }
        addBucket(buckets,bucket,key);bytes+=membershipBytes(bucket,key);entries++;
      }
    }
    if(index.ordered){
      orderBuckets(buckets);
      bytes=0;for(const [key,bucket] of buckets)bytes+=orderedBytes(key,bucket);
    }
    index.buckets=buckets;index.entries=entries;index.bytes=bytes;
    if(lexical){index.lexicalStats=lexical;index.bytes+=64;}
    indexes.set(index.id,index);touchIndex(index,pin);
    if(!indexesBySource.has(index.source))indexesBySource.set(index.source,new Set());
    indexesBySource.get(index.source).add(index);
    return index;
  }
  // If the whole corpus does not fit, retain one demanded posting
  // under the SAME access identity. Uncovered keys are unknown, never
  // empty. Replacement is local until its exact membership is complete.
  function ensurePosting(index,keys,work){
    const resident=indexes.has(index.id);
    if(resident&&(index.coveredKey===undefined||keys.has(index.coveredKey))){
      touchIndex(index);return index;
    }
    const table=tables.get(index.source);
    if(!resident&&(index.overflowRows===undefined||table.size<index.overflowRows/2)){
      work.indexBuilds++;
      const full=ensureIndex(index,false,work);
      if(full)return full;
    }
    if(maxDemandIndexEntries===0)return;
    const requested=[...keys].sort(),sampled=[];
    const stride=Math.max(1,Math.ceil(requested.length/16));
    for(let i=0;i<requested.length;i+=stride)sampled.push({key:requested[i],gram:JSON.parse(requested[i])[0],count:0});
    let sampledRows=0;
    const texts=row=>index.expressions.map(e=>normalizeMatch(evaluate(e,row),index.grams==="folded"));
    if(sampled.length>1)for(const [,entry] of projectedEntries(table,index.reads)){
      const values=texts(entry.row);
      for(const item of sampled)if(values.some(v=>v.includes(item.gram)))item.count++;
      if(++sampledRows===64)break;
    }
    work.postingSampleRows=(work.postingSampleRows??0)+sampledRows;
    const best=sampled.reduce((a,b)=>a.count<=b.count?a:b);
    if(index.failedPosting?.key===best.key&&index.failedPosting.revision===revision)return;
    const buckets=new Map();let entries=0,bytes=membershipBytes(best.key,"");
    work.indexBuilds++;
    for(const [id,entry] of projectedEntries(table,index.reads)){
      work.indexedRows++;
      if(!texts(entry.row).some(v=>v.includes(best.gram)))continue;
      if(entries>=maxDemandIndexEntries){
        index.failedPosting={key:best.key,revision};
        work.postingBuildAborts=(work.postingBuildAborts??0)+1;return;
      }
      addBucket(buckets,best.key,id);entries++;bytes+=membershipBytes(best.key,id);
    }
    if(resident)dropIndex(index,false);
    index.coveredKey=best.key;index.coveredGram=best.gram;
    index.buckets=buckets;index.entries=entries;index.bytes=bytes;
    indexes.set(index.id,index);touchIndex(index);
    if(!indexesBySource.has(index.source))indexesBySource.set(index.source,new Set());
    indexesBySource.get(index.source).add(index);
    work.postingPartialBuilds=(work.postingPartialBuilds??0)+1;
    return index;
  }
  function ensureLexical(index,keys,work){
    const resident=indexes.has(index.id);
    const covers=()=>index.lexicalCoverage===undefined||[...keys].every(k=>index.lexicalCoverage.has(k));
    if(resident&&covers()){touchIndex(index);return index;}
    const table=tables.get(index.source);
    if(!resident&&(index.overflowRows===undefined||table.size<index.overflowRows/2)){
      work.indexBuilds++;
      const full=ensureIndex(index,false,work);if(full)return full;
    }
    if(maxDemandIndexEntries===0)return;
    const identity=JSON.stringify([...keys].sort());
    if(index.failedPosting?.key===identity&&index.failedPosting.revision===revision)return;
    const buckets=new Map(),stats={count:0,length:0};
    let entries=0,bytes=64;
    for(const key of keys)bytes+=membershipBytes(key,"");
    work.indexBuilds++;
    for(const [id,entry] of projectedEntries(table,index.reads)){
      work.indexedRows++;
      const doc=analyzeLexical(index,entry.row);stats.count++;stats.length+=doc.length;
      for(const key of lexicalKeys(doc,keys)){
        if(entries>=maxDemandIndexEntries){
          index.failedPosting={key:identity,revision};work.postingBuildAborts=(work.postingBuildAborts??0)+1;return;
        }
        addBucket(buckets,key,id);entries++;bytes+=membershipBytes(key,id);
      }
    }
    if(resident)dropIndex(index,false);
    index.lexicalCoverage=new Set(keys);index.lexicalStats=stats;
    index.buckets=buckets;index.entries=entries;index.bytes=bytes;
    indexes.set(index.id,index);touchIndex(index);
    if(!indexesBySource.has(index.source))indexesBySource.set(index.source,new Set());
    indexesBySource.get(index.source).add(index);
    work.postingPartialBuilds=(work.postingPartialBuilds??0)+1;
    return index;
  }
  function* storedKeys(index,bucket){
    if(index.primary){
      const key=primaryKey(index,bucket);
      if(tables.get(index.source).has(key))yield key;
    }else yield* bucketKeys(index.buckets.get(bucket));
  }
  function joined(node,left,right){
    if(!left||!right)return null;
    const side=name=>name.startsWith("left.")?[left,name.slice(5)]:[right,name.slice(6)];
    const env={get:name=>{const [row,key]=side(name);return row[key];},has:name=>{const [row,key]=side(name);return own(row,key);}};
    if(!compute(node.where,env))return null;
    return {row:obj([
      ...node.sides[0].key.map(k=>["left_"+k,left[k]]),
      ...node.sides[1].key.map(k=>["right_"+k,right[k]]),
      ...node.selected.map(f=>[f.name,compute(f.expression,env)])
    ])};
  }
  const joinRowKey=(left,right)=>JSON.stringify([...JSON.parse(left),...JSON.parse(right)]);
  // Materialize only when an agent actually requests the result. Every
  // ancestor is activated first, so subsequent deltas are topological.
  function materialize(name){
    if(tables.has(name))return tables.get(name);
    const node=nodeFor(name),table=new Map();
    if(node.kind==="join"){
      const left=materialize(node.left),right=materialize(node.right);
      const [l,r]=node.sides.map(side=>ensureIndex(side,true));
      for(const [key,entry] of projectedEntries(left,node.sides[0].reads))for(const other of storedKeys(r,indexKey(l,entry.row))){
        const result=joined(node,entry.row,projectedGet(right,other,node.sides[1].reads).row);
        if(result)table.set(joinRowKey(key,other),result);
      }
      joinIndexes.set(name,[l,r]);
    }else if(node.kind==="select"){
      const source=materialize(node.source);
      for(const [key,entry] of projectedEntries(source,[...new Set([...node.key,...node.reads])])){const next=project(node,entry.row);if(next)table.set(key,next);}
    }else{
      const source=materialize(node.source);
      if(!node.key.length&&!node.extrema.length)table.set("[]",zeroGroup(node,{}));
      const set=(key,entry)=>entry?table.set(key,entry):table.delete(key);
      for(const [,entry] of projectedEntries(source,node.reads))contribute(node,entry.row,1n,key=>table.get(key),set);
    }
    tables.set(name,table);active.add(name);memo.discardRelation(name);return table;
  }
  // Push restrictions through projections and grouping keys. In a join a
  // restriction that depends on one input can be pushed to that input.
  // Aggregate-value or mixed-side restrictions use ordinary materialization.
  const matchPlans=new Map();
  function substitute(e,bindings){
    if(e.op==="var")return bindings.get(e.name.slice(4));
    if(!e.args)return e;
    const args=e.args.map(a=>substitute(a,bindings));
    return args.some(a=>!a)?undefined:{...e,args};
  }
  function restrictionPlan(node,access){
    if(matchPlans.has(access.id))return matchPlans.get(access.id);
    let result;
    if(node.kind==="select"){
      const bindings=new Map(node.key.map(k=>[k,{op:"var",type:node.fields.find(f=>f.name===k).type,name:"row."+k}]));
      for(const f of node.selected)bindings.set(f.name,f.expression);
      const expressions=access.expressions.map(e=>substitute(e,bindings));
      if(expressions.every(Boolean))result={kind:"select",source:accessFor(node.source,expressions)};
    }else if(node.kind==="group"&&node.key.length&&access.expressions.length){
      // A predicate on grouping keys is constant within each group. Its
      // pullback selects complete groups, including filtered/zero-sum ones;
      // it never depends on the aggregate result or on partial membership.
      const bindings=new Map(node.by.map(f=>[f.name,f.expression]));
      const expressions=access.expressions.map(e=>substitute(e,bindings));
      if(expressions.every(Boolean))result={kind:"group",source:accessFor(node.source,expressions)};
    }else if(node.kind==="join"&&access.expressions.length){
      const sides=node.sides.map((side,i)=>{
        const prefix=i===0?"left":"right",source=nodeFor(side.source);
        const bindings=new Map(source.key.map(k=>[prefix+"_"+k,
          {op:"var",type:source.fields.find(f=>f.name===k).type,name:"row."+k}]));
        for(const f of node.selected){
          const other=i===0?"right.":"left.";
          if(!references(f.expression,new Set(),other).size)bindings.set(f.name,toRowExpression(f.expression,prefix+"."));
        }
        const expressions=access.expressions.map(e=>substitute(e,bindings));
        const positions=expressions.flatMap((e,i)=>e?[i]:[]);
        return {source,expressions,positions};
      });
      const candidates=sides.flatMap(({source,expressions,positions},side)=>positions.length?[{
        kind:"join",side,positions,source:accessFor(source.name,positions.map(i=>expressions[i]))
      }]:[]);
      // Push every separable equality, even if some depend on the other
      // input. Prefer primary access, then a larger bound subset. Residual
      // expressions are checked on the original joined row.
      candidates.sort((a,b)=>Number(b.source.primary)-Number(a.source.primary)||b.positions.length-a.positions.length);
      result=candidates[0];
      if(result){
        // Join equality is a semantic dependency, not just an index hint.
        // Transfer every known bound expression to its equal expression on
        // the opposite input, including chains of repeated equalities. This
        // is important when a requested user key is selected from only one
        // side but both subgraphs must be restricted to that same user.
        const inputs=sides.map(({expressions,positions})=>positions.map(position=>({
          position,expression:expressions[position],id:hashObject(expressions[position])
        })));
        const joinKeys=node.sides.map(side=>side.expressions.map(expression=>({expression,id:hashObject(expression)})));
        let changed=true;
        while(changed){
          changed=false;
          for(let i=0;i<2;i++)for(let j=0;j<joinKeys[i].length;j++){
            const own=joinKeys[i][j],other=joinKeys[1-i][j];
            for(const fact of inputs[i])if(fact.id===own.id&&!inputs[1-i].some(f=>f.id===other.id&&f.position===fact.position)){
              inputs[1-i].push({...other,position:fact.position});changed=true;
            }
          }
        }
        result.inputs=inputs.map((facts,i)=>facts.length?{
          access:accessFor(sides[i].source.name,facts.map(f=>f.expression)),positions:facts.map(f=>f.position)
        }:undefined);
      }
      if(result&&result.positions.length!==access.expressions.length){
        const other=1-result.side,opposite=sides[other];
        const positions=opposite.positions.filter(i=>!result.positions.includes(i));
        // Fuse the opposite-side constraints with its ordinary join key.
        // Expressions that already occur in that key share one lookup slot.
        const expressions=[...node.sides[other].expressions],slots=expressions.map(e=>hashObject(e)),checks=[];
        for(const i of positions){
          const e=opposite.expressions[i],identity=hashObject(e);
          let slot=slots.indexOf(identity);
          if(slot<0){slot=slots.length;slots.push(identity);expressions.push(e);}
          checks.push({position:i,slot});
        }
        if(checks.length){result.opposite=accessFor(opposite.source.name,expressions);result.checks=checks;}
        result.residual=true;
      }
    }
    matchPlans.set(access.id,result);return result;
  }
  const directCardinality=node=>node.kind==="group"&&node.where.op==="literal"&&node.where.value===true&&node.aggregates.every(a=>a.op==="count");
  const cardinalityRoots=new WeakSet();
  function packedGroup(node,id,work,trace,candidate){
    const table=tables.get(node.source);
    if(!physical||!table?.packed||node.extrema.length)return;
    const access=accessForGroup(node);
    if(access.primary)return;
    const countOnly=directCardinality(node);
    let size,keys;
    if(!access.expressions.length){
      size=table.size;trace?.observe(nodeFor(node.source),wholeRelation);
    }else{
      const existing=indexes.has(access.id);
      if(candidate&&!existing)return;
      const index=candidate?access:ensureIndex(access);
      if(!existing){work.indexBuilds++;work.indexedRows+=table.size;}
      trace?.observe(access,id);
      if(candidate)candidate.usedIndexes.add(index);
      const bucket=index.buckets.get(id);
      size=typeof bucket==="string"?1:bucket?.size??0;
      keys=()=>table.numericDirectory&&bucket?.ordered?bucket.values:bucketKeys(bucket);
    }
    if(!countOnly&&size<32)return;
    const result=countOnly?{members:BigInt(size),values:node.aggregates.map(()=>BigInt(size)),rows:0}:
      nativeRelationReduction(node,table,keys?.(),work);
    if(!result)return;
    if(access.expressions.length)work.bucketLookups++;
    work.groupRows+=result.rows;
    if(countOnly)work.cardinalityReductions=(work.cardinalityReductions??0)+1;
    if(candidate){
      // The committed reduction and a sparse exact derivative together
      // denote the candidate group. Never copy or modify base pages, build
      // an index, or publish cached future values during a post-state read.
      for(const {before,after} of candidate.baseChanges(node.source)){
        if(sameReadSet(before,after,node.reads))continue;
        for(const [row,sign] of [[before,-1n],[after,1n]]){
          if(!row||access.expressions.length&&indexKey(access,row)!==id||!evaluate(node.where,row))continue;
          result.members+=sign;
          for(let i=0;i<node.aggregates.length;i++){
            const a=node.aggregates[i];
            result.values[i]+=sign*(a.op==="count"?1n:evaluate(a.expression,row));
          }
          work.packedReductionDeltaRows=(work.packedReductionDeltaRows??0)+1;
        }
      }
      if(result.members<0n)throw Error("Negative relation multiplicity");
    }
    if(!result.members&&node.key.length)return {entry:undefined};
    const parts=JSON.parse(id),key=obj(node.by.map((f,i)=>[f.name,f.type==="int"?BigInt(parts[i]):parts[i]]));
    return {entry:{row:obj([...Object.entries(key),...node.aggregates.map((a,i)=>[a.name,result.values[i]])]),members:result.members}};
  }
  function point(name,id,work,trace,readOnly){
    readOnly?.tick();
    const node=nodeFor(name);
    if(tables.has(name)){trace?.observe(node,id);work.primaryLookups++;return readOnly?.candidate?readOnly.get(name,id):tables.get(name).get(id);}
    const staged=readOnly?.candidate?readOnly.managed(name,id):undefined;
    if(staged){work.memoHits=(work.memoHits??0)+1;return staged.value;}
    work.derivedLookups++;
    if(node.kind==="select"){
      const entry=point(node.source,id,work,trace,readOnly);
      return project(node,entry?.row)??undefined;
    }
    if(node.kind==="join"){
      const keys=JSON.parse(id),split=node.sides[0].key.length;
      const left=point(node.left,JSON.stringify(keys.slice(0,split)),work,trace,readOnly)?.row;
      if(!left)return;
      const right=point(node.right,JSON.stringify(keys.slice(split)),work,trace,readOnly)?.row;
      if(!right||indexKey(accessForSide(node.sides[0]),left)!==indexKey(accessForSide(node.sides[1]),right))return;
      work.joinPairs++;return joined(node,left,right)??undefined;
    }
    const reduced=(!readOnly||readOnly.candidate)&&packedGroup(node,id,work,trace,readOnly);
    if(reduced)return reduced.entry;
    let entry=node.key.length||node.extrema.length?undefined:zeroGroup(node,{});
    const access=accessForGroup(node);
    for(const [,source] of matching(access,id,work,trace,readOnly,node.reads)){
      work.groupRows++;
      contribute(node,source.row,1n,()=>entry,(_,next)=>{entry=next;});
    }
    return entry;
  }
  function* matching(access,bucket,work,trace,readOnly,projection){
    readOnly?.tick();
    const node=nodeFor(access.source);
    if(access.primary){
      const id=primaryKey(access,bucket),entry=point(access.source,id,work,trace,readOnly);
      if(entry)yield [id,entry];
      return;
    }
    if(!tables.has(access.source)){
      const plan=restrictionPlan(node,access);
      if(plan?.kind==="select"){
        for(const [id,entry] of matching(plan.source,bucket,work,trace,readOnly)){
          const row=project(node,entry.row);
          if(row)yield [id,row];
        }
        return;
      }
      if(plan?.kind==="group"){
        // Only this demanded bucket is reduced; no intermediate relation
        // or second persistent index is created. The source observations
        // also cover future insertions into a previously absent group.
        const groups=new Map();
        for(const [,entry] of matching(plan.source,bucket,work,trace,readOnly)){
          readOnly?.tick();work.groupRows++;
          contribute(node,entry.row,1n,id=>groups.get(id),(id,next)=>{if(next)groups.set(id,next);else groups.delete(id);});
        }
        for(const pair of groups){readOnly?.tick();yield pair;}
        return;
      }
      if(plan?.kind==="join"){
        const side=plan.side,other=node.sides[1-side],ownSide=node.sides[side];
        const opposite=plan.opposite??accessForSide(other),ownAccess=accessForSide(ownSide);
        const values=plan.residual?JSON.parse(bucket):undefined;
        const ownBucket=values?JSON.stringify(plan.positions.map(i=>values[i])):bucket;
        for(const [id,entry] of matching(plan.source,ownBucket,work,trace,readOnly)){
          let joinKey=indexKey(ownAccess,entry.row);
          if(plan.checks){
            const keys=JSON.parse(joinKey);let admitted=true;
            for(const {position,slot} of plan.checks){
              if(slot<keys.length&&keys[slot]!==values[position]){admitted=false;break;}
              keys[slot]=values[position];
            }
            if(!admitted)continue;
            joinKey=JSON.stringify(keys);
          }
          for(const [otherId,otherEntry] of matching(opposite,joinKey,work,trace,readOnly)){
            const pair=side===0?[entry,otherEntry]:[otherEntry,entry];
            const keys=side===0?[id,otherId]:[otherId,id];
            work.joinPairs++;
            const row=joined(node,pair[0].row,pair[1].row);
            if(row&&(!plan.residual||indexKey(access,row.row)===bucket))yield [joinRowKey(...keys),row];
          }
        }
        return;
      }
      if(readOnly?.candidate){
        // A post-state observation may need a mixed-side predicate or
        // an aggregate value, but must never materialize a committed view
        // while candidate overlays are being validated. Evaluate the same
        // pure operators locally, then apply the residual restriction.
        const accepts=entry=>!access.expressions.length||indexKey(access,entry.row)===bucket;
        if(node.kind==="join"){
          const [left,right]=node.sides.map(accessForSide);
          for(const [id,entry] of matching(accessFor(node.left,[]),"[]",work,trace,readOnly)){
            for(const [other,neighbor] of matching(right,indexKey(left,entry.row),work,trace,readOnly)){
              work.joinPairs++;
              const result=joined(node,entry.row,neighbor.row);
              if(result&&accepts(result))yield [joinRowKey(id,other),result];
            }
          }
        }else if(node.kind==="group"){
          const groups=new Map();
          if(!node.key.length&&!node.extrema.length)groups.set("[]",zeroGroup(node,{}));
          for(const [,entry] of matching(accessFor(node.source,[]),"[]",work,trace,readOnly)){
            work.groupRows++;
            contribute(node,entry.row,1n,id=>groups.get(id),(id,next)=>{if(next)groups.set(id,next);else groups.delete(id);});
          }
          for(const pair of groups)if(accepts(pair[1]))yield pair;
        }else throw new Error("Unexpected dormant candidate access");
        return;
      }
      if(readOnly)throw new DeltaBudget("dormant unrestricted source");
      work.materializedFallbacks++;materialize(access.source);
    }
    // The empty restriction is a full scan; it needs no extra index.
    if(!access.expressions.length){
      trace?.observe(node,wholeRelation);
      const table=tables.get(access.source);
      for(const pair of readOnly?.candidate?readOnly.entries(access.source):projection?projectedEntries(table,projection):table){readOnly?.tick();yield pair;}
      return;
    }
    // Watch the entire bucket contents, including non-key fields and
    // missing matches. These observations remain valid even if the
    // physical secondary index is later reclaimed.
    trace?.observe(access,bucket);
    const existing=indexes.has(access.id);
    if(readOnly&&!existing){
      // An exact composite index is not necessary to obtain an exact
      // answer. Reuse the smallest already resident subset bucket and
      // check the remaining equalities on its rows. A complete primary
      // key is also a valid subset. Never allocate an index or activate
      // a view while staging an atomic transaction.
      const table=tables.get(access.source),values=JSON.parse(bucket);
      const primarySlots=node.key.map(k=>access.expressions.findIndex(e=>e.op==="var"&&e.name==="row."+k));
      if(primarySlots.every(i=>i>=0)){
        readOnly.tick();work.primaryLookups++;
        const id=JSON.stringify(primarySlots.map(i=>values[i])),entry=readOnly.candidate?readOnly.get(access.source,id):table.get(id);
        if(entry&&indexKey(access,entry.row)===bucket)yield [id,entry];
        return;
      }
      const positions=new Map(access.expressionIds.map((id,i)=>[id,i]));
      let best;
      for(const index of indexesBySource.get(access.source)??[]){
        readOnly.tick();
        if(index.grams)continue; // A posting bucket is not an equality bucket.
        const slots=index.expressionIds.map(id=>positions.get(id));
        if(slots.some(i=>i===undefined))continue;
        const key=JSON.stringify(slots.map(i=>values[i])),contents=index.buckets.get(key);
        const size=typeof contents==="string"?1:contents?.size??0;
        if(!best||size<best.size)best={index,key,size};
        if(size===0)break;
      }
      if(best){
        work.bucketLookups++;readOnly.usedIndexes.add(best.index);
        for(const id of readOnly.candidate?readOnly.keys(best.index,best.key):storedKeys(best.index,best.key)){
          readOnly.tick();const entry=readOnly.candidate?readOnly.get(access.source,id):table.get(id);
          if(entry&&indexKey(access,entry.row)===bucket)yield [id,entry];
        }
      }else for(const [id,entry] of readOnly.candidate?readOnly.entries(access.source):table){
        readOnly.tick();
        if(indexKey(access,entry.row)===bucket)yield [id,entry];
      }
      return;
    }
    const index=readOnly?access:ensureIndex(access);
    if(readOnly)readOnly.usedIndexes.add(index);
    if(!existing){work.indexBuilds++;work.indexedRows+=tables.get(access.source).size;}
    work.bucketLookups++;
    for(const id of readOnly?.candidate?readOnly.keys(index,bucket):storedKeys(index,bucket)){
      readOnly?.tick();
      const entry=readOnly?.candidate?readOnly.get(access.source,id):projectedGet(tables.get(access.source),id,projection);
      if(entry)yield [id,entry];
    }
  }
  // Sparse differentiation of dormant views. Materialized tables are a
  // boundary: reuse the exact deltas already computed by the transaction.
  // Dormant intermediates are never activated here. For a group root,
  // operate directly on resident aggregate states (including membership).
  // A bounded read-only old-state lookup supplies only affected neighbors.
  const baseDependencies=new Map();
  function baseSources(name){
    if(baseDependencies.has(name))return baseDependencies.get(name);
    const node=nodeFor(name),sources=node.kind==="base"?new Set([name]):
      new Set((node.kind==="join"?[node.left,node.right]:[node.source]).flatMap(dep=>[...baseSources(dep)]));
    baseDependencies.set(name,sources);return sources;
  }
  function stageResidentDeltas(deltas){
    const patches=new Map(),fallbacks=new Set();
    let work=0,contributions=0,joinPairs=0,rootStart=0,rootCredit=Infinity;
    const policy={charges:new Map(),suspended:new Set(),skipped:0};
    const readOnly={usedIndexes:new Set(),tick(){
      if(work-rootStart>=rootCredit)throw new AdaptiveBudget("maintenance exceeds observed reuse credit");
      if(work>=deltaBudget)throw new DeltaBudget("sparse delta budget exhausted");
      work++;
    }};
    const tick=()=>readOnly.tick();
    const evaluated=new Map(),oldValues=new Map(),changedBuckets=new Map();
    const queryWork={primaryLookups:0,derivedLookups:0,bucketLookups:0,indexBuilds:0,indexedRows:0,groupRows:0,joinPairs:0,materializedFallbacks:0};
    const empty=new Map();
    function oldEntry(name,id){
      tick();
      const table=tables.get(name);
      if(table)return table.get(id);
      const resident=memo.managedEntry(name,id);
      if(resident)return resident.value;
      if(!oldValues.has(name))oldValues.set(name,new Map());
      const values=oldValues.get(name);
      if(!values.has(id))values.set(id,point(name,id,queryWork,undefined,readOnly));
      return values.get(id);
    }
    function addDelta(out,node,id,before,after){
      if(!sameRow(before,after,node.fields))out.set(id,{before,after});
    }
    function groupDelta(node,changes,get,accept){
      const out=new Map();
      for(const {before,after} of changes.values()){
        tick();
        if(sameReadSet(before,after,node.reads))continue;
        for(const [row,sign] of [[before,-1n],[after,1n]]){
          if(!row||!evaluate(node.where,row))continue;
          const id=keyOf(groupKey(node,row),node.key);
          if(!accept(id))continue;
          contribute(node,row,sign,key=>out.has(key)?out.get(key):get(key),(key,value)=>out.set(key,value));
          contributions++;
        }
      }
      return out;
    }
    function indexedChanges(access,changes){
      // The same physical access may be used by different demand slices.
      // Index the actual delta identity as well as its access expression.
      if(!changedBuckets.has(changes))changedBuckets.set(changes,new Map());
      const byAccess=changedBuckets.get(changes);
      if(byAccess.has(access.id))return byAccess.get(access.id);
      const buckets=new Map();
      for(const [id,{after}] of changes){
        tick();
        if(after)addBucket(buckets,indexKey(access,after),id);
      }
      byAccess.set(access.id,buckets);return buckets;
    }
    const admits=(demand,row)=>!!row&&(!demand||indexKey(demand.access,row)===demand.bucket);
    function slice(node,changes,demand){
      if(!demand||!changes.size)return changes;
      const out=new Map();
      for(const [id,{before,after}] of changes){
        tick();addDelta(out,node,id,admits(demand,before)?before:undefined,admits(demand,after)?after:undefined);
      }
      return out;
    }
    // Fuse a constant demand on either input with its ordinary join key.
    // Repeated equalities are checked, not overwritten. These are lookup
    // plans only; staged reads still reuse resident indexes or bounded scans.
    function joinBinding(access,demand){
      if(!demand)return {access,bucket:key=>key};
      const expressions=[...access.expressions],ids=[...access.expressionIds],slots=[];
      for(const e of demand.access.expressions){
        const identity=hashObject(e);let i=ids.indexOf(identity);
        if(i<0){i=ids.length;ids.push(identity);expressions.push(e);}
        slots.push(i);
      }
      const values=JSON.parse(demand.bucket),combined=accessFor(access.source,expressions);
      return {access:combined,bucket(key){
        const bound=JSON.parse(key);
        for(let j=0;j<slots.length;j++){
          const i=slots[j];if(i<bound.length&&bound[i]!==values[j])return;
          bound[i]=values[j];
        }
        return JSON.stringify(bound);
      }};
    }
    function sourceDelta(name,demand){
      const identity=demand?JSON.stringify([name,demand.access.id,demand.bucket]):name;
      if(evaluated.has(identity))return evaluated.get(identity);
      const node=nodeFor(name);
      if(tables.has(name)){
        const result=slice(node,deltas.get(name)??empty,demand);
        evaluated.set(identity,result);return result;
      }
      tick();
      const plan=demand?restrictionPlan(node,demand.access):undefined;
      // If an equality depends on an aggregate value or inseparable mixed
      // expression, compute the ordinary derivative and restrict its rows.
      // Never use a partial group as its original aggregate state.
      if(demand&&!plan){
        const result=slice(node,sourceDelta(name),demand);
        evaluated.set(identity,result);return result;
      }
      const out=new Map();
      if(node.kind==="join"){
        const accesses=node.sides.map(accessForSide),values=demand?JSON.parse(demand.bucket):undefined;
        const demands=accesses.map((_,i)=>{
          const input=plan?.inputs[i];
          return input?{access:input.access,bucket:JSON.stringify(input.positions.map(j=>values[j]))}:undefined;
        });
        const bindings=accesses.map((access,i)=>joinBinding(access,demands[i]));
        const changes=accesses.map((a,i)=>sourceDelta(a.source,demands[i]));
        const pairs=new Map();
        for(let side=0;side<2;side++){
          if(!changes[side].size)continue;
          const own=accesses[side],opposite=accesses[1-side],bound=bindings[1-side];
          const additions=indexedChanges(opposite,changes[1-side]);
          for(const [id,{before,after}] of changes[side]){
            tick();
            if(sameReadSet(before,after,node.sides[side].reads))continue;
            const keys=new Set([before,after].filter(Boolean).map(row=>indexKey(own,row)));
            for(const bucket of keys){
              const add=other=>{
                tick();const pair=side===0?[id,other]:[other,id];
                pairs.set(joinRowKey(...pair),pair);
              };
              // Old neighbors and changed new neighbors must both obey the
              // input demand; together they cover movement into/out of it.
              const requested=bound.bucket(bucket);
              if(requested!==undefined)for(const [other] of matching(bound.access,requested,queryWork,undefined,readOnly))add(other);
              for(const other of bucketKeys(additions.get(bucket)))add(other);
            }
          }
        }
        for(const [id,pair] of pairs){
          tick();joinPairs++;
          const before=pair.map((key,i)=>changes[i].has(key)?changes[i].get(key).before:oldEntry(accesses[i].source,key)?.row);
          const after=pair.map((key,i)=>changes[i].has(key)?changes[i].get(key).after:before[i]);
          const result=rows=>rows.every((row,i)=>admits(demands[i],row))&&indexKey(accesses[0],rows[0])===indexKey(accesses[1],rows[1])?
            joined(node,...rows)?.row:undefined;
          addDelta(out,node,id,result(before),result(after));
        }
      }else{
        const input=plan?{access:plan.source,bucket:demand.bucket}:undefined;
        const changes=sourceDelta(node.source,input);
        if(node.kind==="select"){
          for(const [id,{before,after}] of changes){
            tick();
            if(sameReadSet(before,after,node.reads))continue;
            addDelta(out,node,id,project(node,before)?.row,project(node,after)?.row);
          }
        }else{
          const rows=groupDelta(node,changes,id=>oldEntry(name,id),()=>true);
          for(const [id,entry] of rows)addDelta(out,node,id,oldEntry(name,id)?.row,entry?.row);
        }
      }
      // The output predicate also covers nonseparable residual conditions.
      const result=slice(node,out,demand);
      evaluated.set(identity,result);return result;
    }
    for(const name of memo.managedRelations()){
      const node=nodeFor(name);
      let relevant=false;
      for(const source of baseSources(name))if(deltas.get(source)?.size){relevant=true;break;}
      if(!relevant){policy.skipped++;continue;}
      rootStart=work;rootCredit=memo.maintenanceCredit(name);
      try{
        if(rootCredit<=0)throw new AdaptiveBudget("no recent reuse credit");
        const projection=memo.managedProjection(name);
        const demand=projection?{access:accessFor(node.source,projection.positions.map(i=>node.by[i].expression)),
          bucket:JSON.stringify(projection.values)}:undefined;
        const changes=sourceDelta(node.source,demand);
        const rows=groupDelta(node,changes,id=>memo.managedEntry(name,id).value,id=>!!memo.managedEntry(name,id));
        for(const [id,value] of rows)patches.set(memo.managedEntry(name,id).key,value??undefined);
      }catch(error){
        if(error instanceof AdaptiveBudget)policy.suspended.add(name);
        else if(error instanceof DeltaBudget){
          // All entries for this root return to exact demand evaluation.
          memo.stageManagedFallback(name,fallbacks);
        }else throw error;
      }finally{policy.charges.set(name,work-rootStart);}
    }
    return {patches,fallbacks,work,contributions,joinPairs,usedIndexes:readOnly.usedIndexes,policy};
  }
  // All public keyed reads use one demand identity, including reads made
  // by declarative actions. This preserves incremental aggregate residency
  // across API queries and operation invocations without a second cache.
  function endpointRead(node,id,work,candidate){
    const access=endpointGroups.get(node.name);
    if(!access||tables.has(node.name))return;
    const existing=indexes.has(access.id);
    if(candidate&&!existing)return;
    const index=candidate?access:ensureIndex(access);
    if(!existing){work.indexBuilds++;work.indexedRows+=tables.get(access.source).size;}
    work.bucketLookups++;work.endpointReads=(work.endpointReads??0)+1;
    const bucket=candidate?candidate.orderedBucket(index,id):index.buckets.get(id);
    if(!bucket)return {entry:undefined};
    const values=typeof bucket==="string"?undefined:bucket.values;
    const size=values?.length??1;
    const min=values?nativeSequenceAt(values,0):scalarId(bucket);
    const max=values?nativeSequenceAt(values,size-1):min;
    // Observational row only. Internal derivatives needing full aggregate
    // state continue through point/contribute.
    const keys=JSON.parse(id);
    const key=obj(node.by.map((f,i)=>[f.name,f.type==="int"?BigInt(keys[i]):keys[i]]));
    return {entry:{row:obj([...Object.entries(key),...node.aggregates.map(a=>[a.name,a.op==="count"?BigInt(size):a.op==="min"?min:max])]),members:BigInt(size)}};
  }
  function readPoint(node,id){
    const work={primaryLookups:0,derivedLookups:0,bucketLookups:0,indexBuilds:0,indexedRows:0,groupRows:0,joinPairs:0,materializedFallbacks:0,memoHits:0};
    const endpoint=endpointRead(node,id,work);
    if(endpoint)return {entry:endpoint.entry,work};
    // A direct count is already an observation of the existing primary
    // directory or shared index. Do not retain another managed value,
    // even if the caller configured an unusually low memo threshold.
    if(physical&&directCardinality(node)&&!tables.has(node.name)&&tables.get(node.source)?.packed&&!accessForGroup(node).primary){
      if(!cardinalityRoots.has(node)){memo.discardRelation(node.name);cardinalityRoots.add(node);}
      const result=packedGroup(node,id,work);
      if(result){work.derivedLookups++;return {entry:result.entry,work};}
    }
    const ticket=tables.has(node.name)?undefined:memo.begin(node.name,id,incremental&&node.kind==="group");
    let entry;
    if(ticket?.hit){work.memoHits=1;entry=ticket.value;}
    else{
      entry=point(node.name,id,work,ticket?.trace);
      memo.finish(ticket,entry,work);
    }
    return {entry,work};
  }
  // A declarative action observes and transforms one resident revision.
  // All decisions, key reads and staged writes share this synchronous
  // transaction; only the canonical net base delta reaches the journal.
  function invoke(request,commit,beforeCommit){
    if(committing)fail("reentrant action");
    exact(request,["operation","arguments"],["expectedRevision","offset","limit"]);
    if(own(request,"expectedRevision")&&request.expectedRevision!==revision)fail("revision conflict");
    const action=operations.get(request.operation);
    if(!action)fail("unknown relation action "+request.operation);
    const args=request.arguments,scalarParameters=action.parameters.filter(p=>p.type!=="rows");
    exact(args,action.parameters.map(p=>p.name));
    const env=new Map([...nativeArguments({parameters:scalarParameters},obj(scalarParameters.map(p=>[p.name,args[p.name]])))].map(([k,v])=>["arg."+k,v]));
    // Row inputs are typed transient request data. Admit the complete
    // request before planning any writes; never materialize input tables.
    const inputRows=new Map();
    for(const p of action.parameters)if(p.type==="rows"){
      if(!Array.isArray(args[p.name]))fail("expected action row input "+p.name);
      const rows=args[p.name].map(row=>Object.freeze(obj(nativeArguments({parameters:p.fields},row))));
      if(p.key){
        const keys=new Set();
        for(const row of rows){const key=keyOf(row,p.key);if(keys.has(key))fail("duplicate action row input key "+p.name);keys.add(key);}
      }
      inputRows.set(p.name,Object.freeze(rows));
      env.set("arg."+p.name+".count",BigInt(rows.length));
    }
    const aliases=new Map(),writes=new Map(),changes=[];
    const missing=name=>fail("action reads absent field "+name);
    const value=(e,scope=env)=>compute(e,{has:name=>scope.has(name),get(name){return scope.has(name)?scope.get(name):missing(name);}});
    const fields=(items,scope=env)=>obj(items.map(f=>[f.name,value(f.expression,scope)]));
    let result;
    const readWork={},postReadWork={};
    let observationDepth=0;
    advanceResidency();
    function addWork(work,candidate){
      const metrics=candidate?postReadWork:readWork;
      for(const [metric,n] of Object.entries(work)){
        const name=observationDepth&&["choiceCandidates","choiceEligible","collectionCandidates","collectionEligible"].includes(metric)?
          "observed"+metric[0].toUpperCase()+metric.slice(1):metric;
        metrics[name]=(metrics[name]??0)+n;
      }
    }
    const emptyWork=()=>({primaryLookups:0,derivedLookups:0,bucketLookups:0,indexBuilds:0,indexedRows:0,groupRows:0,joinPairs:0,materializedFallbacks:0,memoHits:0});
    function bindRow(alias,node,key,id,row,scope,bindings){
      bindings.set(alias,{node,key,id,row});
      scope.set("present."+alias,!!row);
      if(row)for(const f of node.fields)scope.set(alias+"."+f.name,row[f.name]);
    }
    function read(step,scope,bindings,candidate){
      const node=nodeFor(step.relation),key=fields(step.key,scope),id=typedKey(node,key);
      let entry,work;
      if(candidate){
        work=emptyWork();
        const endpoint=endpointRead(node,id,work,candidate);
        entry=endpoint?endpoint.entry:point(node.name,id,work,undefined,candidate);
      }else ({entry,work}=readPoint(node,id));
      addWork(work,candidate);
      bindRow(step.alias,node,key,id,entry?.row,scope,bindings);
    }
    // Rank only the demanded bucket. Correlated reads use the same point
    // engine and the winning bindings are reused for subsequent mutations.
    // The ordered minimum is streamed; no persisted queue or sort buffer.
    const preObservations=new Map(),postObservations=new Map();
    function observe(step,scope,candidate){
      if(step.when&&!value(step.when,scope)){scope.set("present."+step.alias,false);return;}
      const callee=operations.get(step.action),args=fields(step.args,scope);
      const identity=JSON.stringify([callee.name,callee.parameters.map(p=>encodeNativeValue(args[p.name]))]);
      const memo=candidate?postObservations:preObservations;
      let output=memo.get(identity);
      if(output===undefined){
        const nested=new Map(Object.entries(args).map(([name,v])=>["arg."+name,v]));
        observationDepth++;
        try{output=runSteps(callee.steps,candidate,nested,new Map());}
        finally{observationDepth--;}
        memo.set(identity,output);
        addWork({observationCalls:1},candidate);
      }else addWork({observationMemoHits:1},candidate);
      scope.set("present."+step.alias,true);
      for(const [name,v] of Object.entries(output))scope.set(step.alias+"."+name,v);
    }
    function choose(step,candidate,parent=env,parentBindings=aliases){
      const node=nodeFor(step.relation),by=step.by.filter(f=>!f.when||value(f.when,parent));
      const expressions=by.map(f=>({op:"var",type:node.fields.find(x=>x.name===f.name).type,name:"row."+f.name}));
      const access=accessFor(node.name,expressions);
      const bucket=JSON.stringify(by.map(f=>encodeNativeValue(value(f.expression,parent))));
      const work=emptyWork();
      let best,visited=0,eligible=0;
      function precedes(rank,id){
        if(!best)return true;
        for(let i=0;i<rank.length;i++){
          if(rank[i]===best.rank[i])continue;
          return step.order[i].direction==="asc"?rank[i]<best.rank[i]:rank[i]>best.rank[i];
        }
        return id<best.id;
      }
      for(const [id,entry] of matching(access,bucket,work,undefined,candidate)){
        visited++;
        const scope=lexicalScope(parent),bindings=new Map(),row=entry.row;
        const key=obj(node.key.map(name=>[name,row[name]]));
        bindRow(step.alias,node,key,id,row,scope,bindings);
        for(const observation of step.observations){
          if(observation.kind==="read")read(observation,scope,bindings,candidate);
          else if(observation.kind==="observe")observe(observation,scope,candidate);
          else scope.set("local."+observation.name,value(observation.expression,scope));
        }
        if(!value(step.where,scope))continue;
        eligible++;
        const rank=step.order.map(item=>value(item.expression,scope));
        if(precedes(rank,id))best={id,rank,scope,bindings};
      }
      addWork({...work,choiceCandidates:visited,choiceEligible:eligible},candidate);
      if(best){
        for(const [name,v] of best.scope.locals)parent.set(name,v);
        for(const [alias,binding] of best.bindings)parentBindings.set(alias,binding);
      }else{
        parent.set("present."+step.alias,false);
        parentBindings.set(step.alias,{node});
        for(const observation of step.observations)if(observation.kind==="read"){
          parent.set("present."+observation.alias,false);
          parentBindings.set(observation.alias,{node:nodeFor(observation.relation)});
        }else if(observation.kind==="observe")parent.set("present."+observation.alias,false);
      }
      if(!candidate)trimIndexes();
    }
    function lexicalScope(parent){
      const locals=new Map();
      return {locals,has:key=>locals.has(key)||parent.has(key),
        get:key=>locals.has(key)?locals.get(key):parent.get(key),
        set:(key,value)=>locals.set(key,value)};
    }
    // Collect a deterministic typed result, with the same point reads
    // and index access as joins. A primary-key ordered bucket can seek
    // directly to either exclusive bound and stop at the visible limit.
    function collect(step,candidate,scope){
      const node=nodeFor(step.relation),partitions=new Map();
      for(const definition of [step.by,...(step.alternatives??[])]){
        const by=definition.filter(f=>!f.when||value(f.when,scope));
        const expressions=by.map(f=>({op:"var",type:node.fields.find(x=>x.name===f.name).type,name:"row."+f.name}));
        const access=accessFor(node.name,expressions);
        const values=by.map(f=>f.many?[...new Set(value(f.expression,scope))].map(encodeNativeValue):[encodeNativeValue(value(f.expression,scope))]);
        function expand(i,key){
          if(i===values.length){
            const bucket=JSON.stringify(key),identity=JSON.stringify([access.id,bucket]);
            if(!partitions.has(identity))partitions.set(identity,{access,bucket});
            return;
          }
          for(const v of values[i]){key.push(v);expand(i+1,key);key.pop();}
        }
        expand(0,[]);
      }
      const parts=[...partitions.values()];
      const work=emptyWork(),descending=step.descending?value(step.descending,scope):false;
      const lower=step.lower?value(step.lower,scope):undefined,upper=step.upper?value(step.upper,scope):undefined;
      const bound=step.limit?value(step.limit,scope):undefined;
      if(bound!==undefined&&(bound<0n||bound>BigInt(Number.MAX_SAFE_INTEGER)))fail("invalid collection limit");
      const limit=bound===undefined?Infinity:Number(bound),out=[];
      let visited=0,eligible=0;
      const matches=(step.matches??[]).map(m=>({sources:m.sources.map(e=>toRowExpression(e,step.alias+"."))
        .map(e=>[hashObject(e),e]).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,e])=>e),
        needle:normalizeMatch(value(m.needle,scope),m.folded),folded:m.folded===true}));
      let lexical,lexicalPosting;
      if(step.search){
        const mode=step.search.mode?value(step.search.mode,scope):"words",raw=value(step.search.query,scope);
        if(mode!=="literal"&&mode!=="words")fail("unknown search mode "+mode);
        const sources=[step.search.body,step.search.names].map(e=>toRowExpression(e,step.alias+"."));
        if(mode==="literal"&&raw){
          const canonical=[...new Map(sources.map(e=>[hashObject(e),e])).entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,e])=>e);
          matches.push({sources:canonical,needle:normalizeMatch(raw,true),folded:true});
        }else if(mode==="words"&&raw.trim()){
          lexical={query:lexicalQuery(raw),sources};
        }
      }
      let posting;
      const partitionsByAccess=new Map();
      for(const {access,bucket} of matches.length||lexical?parts:[]){
        if(!partitionsByAccess.has(access.id))partitionsByAccess.set(access.id,{access,buckets:new Set()});
        partitionsByAccess.get(access.id).buckets.add(bucket);
      }
      // A small resident equality restriction is cheaper than building or
      // scanning a corpus-wide posting. Use an upper bound on its size.
      const rowCount=tables.get(node.name)?.size??Infinity;
      let equalitySize=0;
      for(const {access,bucket} of matches.length||lexical?parts:[]){
        if(access.primary)equalitySize++;
        else if(indexes.has(access.id)){
          const contents=access.buckets.get(bucket);
          equalitySize+=typeof contents==="string"?1:contents?.size??0;
        }else {equalitySize=rowCount;break;}
      }
      // A match is conjunction across clauses and disjunction across
      // each clause's source expressions. One shared union posting
      // index per expression set is sufficient; select its rarest gram.
      // Candidate states may reuse a resident index but never build one.
      if(limit&&parts.length&&tables.has(node.name)&&!(lower!==undefined&&upper!==undefined&&lower>=upper)){
        for(const m of matches){
          if(m.needle.length<3)continue;
          const access=accessFor(node.name,m.sources,m.folded?"folded":"literal"),existing=indexes.has(access.id),keys=gramKeys(m.needle);
          if(candidate&&!existing)continue;
          if(!existing&&equalitySize<=32)continue;
          // A previously selected necessary posting for this conjunction
          // must not be replaced while planning another clause.
          if(posting?.index===access&&access.coveredKey!==undefined&&!keys.has(access.coveredKey))continue;
          const index=candidate?access:ensurePosting(access,keys,work);
          if(!index)continue;
          for(const bucket of keys){
            if(index.coveredKey!==undefined&&index.coveredKey!==bucket)continue;
            const contents=index.buckets.get(bucket),size=typeof contents==="string"?1:contents?.size??0;
            work.bucketLookups++;
            if(!posting||size<posting.size)posting={index,bucket,size};
          }
          if(!candidate&&posting?.size===0)break;
        }
      }
      // Candidate overlays can change the sizes; both routes remain exact.
      if(posting&&posting.size>equalitySize)posting=undefined;
      if(posting&&candidate)candidate.usedIndexes.add(posting.index);
      function partitionAccepts(row){
        for(const {access,buckets} of partitionsByAccess.values())
          if(buckets.has(indexKey(access,row)))return true;
        return false;
      }
      // BM25 is over the relation's complete corpus, including rows
      // outside the requested partition. The current visibility filter
      // is applied before result admission, not to the corpus statistics.
      if(lexical&&limit&&parts.length&&lexical.query.clauses.length&&!(lower!==undefined&&upper!==undefined&&lower>=upper)){
        const {query,sources}=lexical,access=accessFor(node.name,sources,"lexical");
        const documents=new Map(); // bounded scratch for repeated phrase inspections
        const docOf=row=>lexicalDocument(evaluate(sources[0],row),evaluate(sources[1],row));
        lexical.document=docOf;
        let index;
        if(tables.has(node.name)){
          if(candidate){
            if(indexes.has(access.id)&&(!access.lexicalCoverage||[...query.keys].every(k=>access.lexicalCoverage.has(k))))index=access;
          }else index=ensureLexical(access,query.keys,work);
        }
        const dfs=query.phrases.map(()=>0);let stats;
        if(index){
          if(candidate)candidate.usedIndexes.add(index);
          stats=candidate?candidate.lexicalStats(index):index.lexicalStats;
          const size=key=>{
            if(candidate){let n=0;for(const _ of candidate.keys(index,key))n++;return n;}
            const b=index.buckets.get(key);return typeof b==="string"?1:b?.size??0;
          };
          const sizes=new Map();
          for(const key of query.keys){sizes.set(key,size(key));work.bucketLookups++;}
          const keysFor=phrase=>phrase.words.map(w=>lexicalKey(phrase.column,w));
          const keysOf=query.phrases.map(p=>keysFor(p).reduce((a,b)=>sizes.get(a)<=sizes.get(b)?a:b));
          function* keysAt(key){yield* candidate?candidate.keys(index,key):storedKeys(index,key);}
          const get=id=>candidate?candidate.get(node.name,id):tables.get(node.name).get(id);
          for(let i=0;i<query.phrases.length;i++){
            const p=query.phrases[i],key=keysOf[i];
            if(p.words.length===1){dfs[i]=sizes.get(key);continue;}
            for(const id of keysAt(key)){
              const row=get(id)?.row;if(!row)continue;
              let doc=documents.get(id);
              if(!doc){doc=docOf(row);if(documents.size<64)documents.set(id,doc);work.lexicalStatisticRows=(work.lexicalStatisticRows??0)+1;}
              if(lexicalFrequency(doc,p))dfs[i]++;
            }
          }
          let best;
          for(const clause of query.clauses){
            const keys=[...new Set(clause.map(i=>keysOf[i]))],cost=keys.reduce((n,k)=>n+sizes.get(k),0);
            if(!best||cost<best.cost)best={keys,cost};
          }
          if(best.cost<=equalitySize||!tables.has(node.name))lexicalPosting={index,keys:best.keys,cost:best.cost};
        }else {
          stats={count:0,length:0};
          // Exact fallback for unresident/oversize indices. No duplicate
          // document or query result storage is required to compute IDF.
          const all=accessFor(node.name,[]),bucket="[]";
          const corpus=tables.has(node.name)?(candidate?candidate.entries(node.name):tables.get(node.name)):matching(all,bucket,work,undefined,candidate);
          for(const [,entry] of corpus){
            const doc=docOf(entry.row);stats.count++;stats.length+=doc.length;
            const fs=lexicalFrequencies(doc,query);
            for(let i=0;i<fs.length;i++)if(fs[i])dfs[i]++;
            work.lexicalStatisticRows=(work.lexicalStatisticRows??0)+1;
          }
        }
        lexical.weights=lexicalWeights(stats.count,dfs);
        lexical.average=stats.count?stats.length/stats.count:0;
        lexical.cachedDocuments=documents;
      }
      const ranked=!!step.order||!!lexical;
      const ordered=!posting&&!lexicalPosting&&!ranked&&node.kind==="base"&&node.key.length===1&&node.fields.find(f=>f.name===node.key[0]).type==="int"&&
        step.expression.op==="var"&&step.expression.name===step.alias+"."+node.key[0]&&parts.every(({access})=>access.primary||prepareOrderedAccess(access,candidate));
      function* orderedRows({access,bucket}){
        if(access.primary){
          const id=primaryKey(access,bucket),v=scalarId(id);
          if((lower===undefined||v>lower)&&(upper===undefined||v<upper)){
            const entry=point(node.name,id,work,undefined,candidate);
            if(entry)yield [id,entry];
          }
          return;
        }
        const existing=indexes.has(access.id),index=candidate?access:ensureIndex(access);
        if(!existing){work.indexBuilds++;work.indexedRows+=tables.get(node.name).size;}
        work.bucketLookups++;
        const b=candidate?candidate.orderedBucket(index,bucket):index.buckets.get(bucket);
        if(!b)return;
        if(typeof b==="string"){
          const id=scalarId(b);
          if((lower===undefined||id>lower)&&(upper===undefined||id<upper))yield [b,candidate?candidate.get(node.name,b):tables.get(node.name).get(b)];
          return;
        }
        const values=b.values;
        const start=lower===undefined?0:orderedPosition(values,lower,true),end=upper===undefined?values.length:orderedPosition(values,upper);
        for(const value of nativeSequenceValues(values,start,end,descending)){
          const id=scalarKey(value);
          yield [id,candidate?candidate.get(node.name,id):tables.get(node.name).get(id)];
        }
      }
      const better=(a,b)=>descending?a>b:a<b;
      // Merge sorted index ranges lazily. A repeated row key is adjacent
      // across all streams, so union deduplication needs one previous key,
      // not a second result set or global sort.
      function* orderedUnion(){
        if(parts.length===1){yield* orderedRows(parts[0]);return;}
        const heap=[],ahead=(a,b)=>better(a.key,b.key);
        function push(item){
          let i=heap.length;heap.push(item);
          while(i){const p=Math.floor((i-1)/2);if(!ahead(heap[i],heap[p]))break;[heap[i],heap[p]]=[heap[p],heap[i]];i=p;}
        }
        function sink(){
          let i=0;
          for(;;){let j=i*2+1;if(j>=heap.length)break;
            if(j+1<heap.length&&ahead(heap[j+1],heap[j]))j++;
            if(!ahead(heap[j],heap[i]))break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j;}
        }
        for(const part of parts){
          const iter=orderedRows(part),next=iter.next();
          if(!next.done)push({iter,pair:next.value,key:scalarId(next.value[0])});
        }
        let last;
        while(heap.length){
          const current=heap[0],id=current.pair[0];
          if(id!==last){last=id;yield current.pair;}
          const next=current.iter.next();
          if(next.done){const tail=heap.pop();if(heap.length)heap[0]=tail;}
          else {current.pair=next.value;current.key=scalarId(next.value[0]);}
          if(heap.length)sink();
        }
      }
      function* genericUnion(){
        if(lexicalPosting&&(!posting||lexicalPosting.cost<=posting.size)){
          const {index,keys}=lexicalPosting,seen=keys.length>1?new Set():undefined;
          for(const bucket of keys)for(const id of candidate?candidate.keys(index,bucket):storedKeys(index,bucket)){
            if(seen?.has(id))continue;seen?.add(id);
            const entry=candidate?candidate.get(node.name,id):tables.get(node.name).get(id);
            if(!entry)continue;
            work.lexicalCandidates=(work.lexicalCandidates??0)+1;
            if(partitionAccepts(entry.row))yield [id,entry];
          }
          return;
        }
        if(posting){
          const {index,bucket}=posting;
          for(const id of candidate?candidate.keys(index,bucket):storedKeys(index,bucket)){
            const entry=candidate?candidate.get(node.name,id):tables.get(node.name).get(id);
            if(!entry)continue;
            work.postingCandidates=(work.postingCandidates??0)+1;
            for(const {access,buckets} of partitionsByAccess.values()){
              if(buckets.has(indexKey(access,entry.row))){yield [id,entry];break;}
            }
          }
          return;
        }
        // Distinct buckets of one exact access cannot overlap. Only
        // genuinely different access shapes require a visited-key set.
        const seen=new Set(parts.map(p=>p.access.id)).size>1?new Set():undefined;
        for(const {access,bucket} of parts)for(const pair of matching(access,bucket,work,undefined,candidate)){
          if(seen?.has(pair[0]))continue;
          seen?.add(pair[0]);yield pair;
        }
      }
      // Keep only the best K values in the generic path. The heap root
      // is the worst currently selected value, independent of scan order.
      function precedes(a,b){
        if(!ranked)return better(a,b);
        if(lexical&&a.relevance!==b.relevance)return a.relevance>b.relevance;
        if(!step.order&&a.value!==b.value)return better(a.value,b.value);
        for(let i=0;i<a.rank.length;i++){
          if(a.rank[i]===b.rank[i])continue;
          return step.order[i].direction==="asc"?a.rank[i]<b.rank[i]:a.rank[i]>b.rank[i];
        }
        return a.id<b.id;
      }
      function admit(v){
        if(limit===Infinity){out.push(v);return;}
        if(out.length<limit){
          let i=out.length;out.push(v);
          while(i){const p=Math.floor((i-1)/2);if(!precedes(out[p],out[i]))break;[out[p],out[i]]=[out[i],out[p]];i=p;}
        }else if(precedes(v,out[0])){
          out[0]=v;let i=0;
          for(;;){let j=i*2+1;if(j>=out.length)break;
            if(j+1<out.length&&precedes(out[j],out[j+1]))j++;
            if(!precedes(out[i],out[j]))break;[out[i],out[j]]=[out[j],out[i]];i=j;}
        }
      }
      if(limit&&(!lexical||lexical.query.clauses.length)&&!(lower!==undefined&&upper!==undefined&&lower>=upper)){
        for(const [id,entry] of ordered?orderedUnion():genericUnion()){
          if(!entry)continue;
          visited++;
          const row=entry.row;
          if(!matches.every(m=>m.sources.some(e=>normalizeMatch(evaluate(e,row),m.folded).includes(m.needle))))continue;
          let relevance;
          if(lexical){
            const doc=lexical.cachedDocuments.get(id)??lexical.document(row),frequencies=lexicalFrequencies(doc,lexical.query);
            if(!lexicalAccepts(lexical.query,frequencies))continue;
            relevance=lexicalRank(doc,frequencies,lexical.weights,lexical.average);
          }
          const nested=lexicalScope(scope),bindings=new Map();
          bindRow(step.alias,node,obj(node.key.map(name=>[name,row[name]])),id,row,nested,bindings);
          // Bounds are evaluated before correlated reads when the selected
          // expression is the source key; otherwise evaluate after them.
          const direct=step.expression.op==="var"&&step.expression.name.startsWith(step.alias+".");
          let v=direct?value(step.expression,nested):undefined;
          if(direct&&((lower!==undefined&&v<=lower)||(upper!==undefined&&v>=upper)))continue;
          for(const observation of step.observations){
            if(observation.kind==="read")read(observation,nested,bindings,candidate);
            else if(observation.kind==="observe")observe(observation,nested,candidate);
            else nested.set("local."+observation.name,value(observation.expression,nested));
          }
          if(!value(step.where,nested))continue;
          if(!direct)v=value(step.expression,nested);
          if((lower!==undefined&&v<=lower)||(upper!==undefined&&v>=upper))continue;
          eligible++;
          if(ordered){out.push(v);if(out.length===limit)break;}
          else admit(ranked?{value:v,rank:step.order?.map(o=>value(o.expression,nested))??[],id,relevance}:v);
        }
      }
      if(!ordered)out.sort((a,b)=>precedes(a,b)?-1:precedes(b,a)?1:0);
      scope.set("local."+step.name,Object.freeze(ranked?out.map(r=>r.value):out));
      addWork({...work,collectionCandidates:visited,collectionEligible:eligible,collectionPartitions:parts.length,...(ordered?{orderedCollections:1}:{})},candidate);
      if(!candidate)trimIndexes();
    }
    function runSteps(steps,candidate,scope=env,bindings=aliases){
    let fused;
    for(let index=0;index<steps.length;index++){
      const step=steps[index];
      if(!fused||index>=fused.end)fused=physical?.block(steps,index,scope);
      const computed=fused?.result[index-fused.start];
      if(step.kind==="read"){
        read(step,scope,bindings,candidate);
        if(!candidate)trimIndexes();
      }else if(step.kind==="observe"){
        observe(step,scope,candidate);
      }else if(step.kind==="choose"){
        choose(step,candidate,scope,bindings);
      }else if(step.kind==="collect"){
        collect(step,candidate,scope);
      }else if(step.kind==="each"){
        if(step.when&&!value(step.when,scope))continue;
        const sequence=step.input?inputRows.get(step.input):value(step.values,scope),seen=step.distinct?new Set():undefined;
        const excluded=step.excluded?new Set(value(step.excluded,scope)):undefined;
        let position=0n;
        for(const item of sequence){
          if(excluded?.has(item)||seen?.has(item))continue;
          seen?.add(item);
          const nested=lexicalScope(scope),localBindings=lexicalScope(bindings);
          nested.set("local."+step.name,item);
          if(step.indexed)nested.set("local."+step.indexed,position++);
          runSteps(step.steps,undefined,nested,localBindings);
        }
      }else if(step.kind==="let"){
        scope.set("local."+step.name,computed?computed.value:value(step.expression,scope));
      }else if(step.kind==="require"){
        if(!computed&&!value(step.expression,scope))fail("action rejected: "+(own(step,"code")?step.code:value(step.message,scope)));
      }else if(step.kind==="set"||step.kind==="delete"){
        if(computed?!computed.enabled:step.when&&!value(step.when,scope))continue;
        const {node,key,id,row}=bindings.get(step.alias);
        if(id===undefined)fail("action mutation requires selected row");
        const identity=JSON.stringify([node.name,id]);
        if(writes.has(identity))fail("multiple action writes to the same key");
        writes.set(identity,true);
        if(step.kind==="delete")changes.push({relation:node.name,op:"delete",key});
        else changes.push({relation:node.name,op:"upsert",row:{...key,...row,...(computed?computed.fields:fields(step.fields,scope))}});
      }else return computed?computed.fields:fields(step.fields,scope);
    }
    }
    const post=action.steps.findIndex(step=>step.kind==="read"&&step.after);
    const initialResult=runSteps(post<0?action.steps:action.steps.slice(0,post));
    if(post<0)result=encodeRow(initialResult);
    const transaction=transact({expectedRevision:revision,changes,
      ...(own(request,"offset")?{offset:request.offset}:{}),...(own(request,"limit")?{limit:request.limit}:{})},commit,beforeCommit,
      post<0?undefined:candidate=>{result=encodeRow(runSteps(action.steps.slice(post),candidate));});
    return {...transaction,operation:action.name,result,readWork,...(post<0?{}:{postReadWork})};
  }
  function transact(request,commit,beforeCommit,observeCandidate){
    if(committing)fail("reentrant transaction");
    exact(request,["changes"],["expectedRevision","guards","offset","limit"]);
    const guarded=own(request,"guards");
    if(guarded===own(request,"expectedRevision"))fail("choose revision or row guards");
    if(!guarded&&request.expectedRevision!==revision)fail("revision conflict");
    if(!Array.isArray(request.changes))fail("expected change array");
    // A guarded batch is a conditional transformation of named observations,
    // not of the global revision. Guard every written key, including absence,
    // plus the exact derived/base read values used to decide the mutation.
    const guardedKeys=new Map();
    if(guarded){
      if(!Array.isArray(request.guards))fail("expected row guards");
      for(const guard of request.guards){
        exact(guard,["relation","key","row"]);
        const node=nodeFor(guard.relation),id=typedKey(node,guard.key);
        if(!guardedKeys.has(node.name))guardedKeys.set(node.name,new Set());
        const keys=guardedKeys.get(node.name);
        if(keys.has(id))fail("duplicate row guard");
        keys.add(id);
        const expected=guard.row===null?undefined:typedRow(node,guard.row);
        if(expected&&keyOf(expected,node.key)!==id)fail("row guard key mismatch");
        const work={primaryLookups:0,derivedLookups:0,bucketLookups:0,indexBuilds:0,indexedRows:0,groupRows:0,joinPairs:0,materializedFallbacks:0};
        const actual=point(node.name,id,work)?.row;
        if(!sameRow(actual,expected,node.fields))fail("row guard conflict: "+node.name);
      }
    }
    const offset=request.offset??0,limit=request.limit??100;
    if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<0)fail("invalid change page");
    // Sparse overlays make validation, preview and commit atomic without
    // cloning any unaffected table. Repeated writes coalesce by row key.
    const overlays=new Map(),deltas=new Map();
    const overlay=name=>{
      if(!overlays.has(name))overlays.set(name,new Map());
      return overlays.get(name);
    };
    const current=(name,key)=>overlays.get(name)?.has(key)?overlays.get(name).get(key):tables.get(name).get(key);
    function changesOf(node){
      const changes=new Map();
      for(const [key,after] of overlays.get(node.name)??[]){
        const before=tables.get(node.name).get(key);
        if(!sameRow(before?.row,after?.row,node.fields))changes.set(key,{before:before?.row,after:after?.row});
      }
      if(changes.size)deltas.set(node.name,changes);
      return changes;
    }
    for(const change of request.changes){
      if(change?.op==="upsert")exact(change,["relation","op","row"]);
      else if(change?.op==="delete")exact(change,["relation","op","key"]);
      else fail("unknown row mutation");
      const node=nodeFor(change.relation);
      if(node.kind!=="base")fail("derived relation is computed from its source");
      const row=change.op==="upsert"?typedRow(node,change.row):undefined;
      const id=row?keyOf(row,node.key):typedKey(node,change.key);
      if(guarded&&!guardedKeys.get(node.name)?.has(id))fail("missing row guard: "+node.name);
      overlay(node.name).set(id,row?{row}:null);
    }
    for(const name of overlays.keys())changesOf(nodeFor(name));
    const baseChanged=deltas.size>0;
    let evaluated=0,contributions=0,viewsUpdated=0,skipped=0,joinPairs=0,indexUpdates=0;
    const indexPatches=new Map(),orderedPatches=new Map(),lexicalPatches=new Map(),queue=createDataflowQueue(rank);
    function enqueue(source){
      for(const name of consumers.get(source)??[])if(active.has(name))queue.add(name);
    }
    for(const name of deltas.keys())enqueue(name);
    // One canonical shared index per source and key expression. Its delta
    // is staged once, even if multiple joins depend on the same index.
    function stageIndex(index){
      if(index.primary)return undefined;
      if(indexPatches.has(index.id))return indexPatches.get(index.id);
      const patch=new Map(),lexical=index.lexicalStats?{...index.lexicalStats}:undefined;
      function change(bucket,key,present){
        if(!patch.has(bucket))patch.set(bucket,new Map());
        patch.get(bucket).set(key,present);indexUpdates++;
      }
      for(const [key,{before,after}] of deltas.get(index.source)??[]){
        if(sameReadSet(before,after,index.reads))continue;
        if(index.grams){
          let old,next;
          if(lexical){
            const b=before?analyzeLexical(index,before):undefined,a=after?analyzeLexical(index,after):undefined;
            lexical.count+=(a?1:0)-(b?1:0);lexical.length+=(a?.length??0)-(b?.length??0);
            old=b?lexicalKeys(b,index.lexicalCoverage):new Set();next=a?lexicalKeys(a,index.lexicalCoverage):new Set();
          }else {old=before?indexKeys(index,before):new Set();next=after?indexKeys(index,after):new Set();}
          for(const bucket of old)if(!next.has(bucket))change(bucket,key,false);
          for(const bucket of next)if(!old.has(bucket))change(bucket,key,true);
        }else{
          const old=before?indexKey(index,before):undefined,next=after?indexKey(index,after):undefined;
          if(old===next)continue;
          if(old!==undefined)change(old,key,false);
          if(next!==undefined)change(next,key,true);
        }
      }
      indexPatches.set(index.id,patch);
      if(lexical)lexicalPatches.set(index.id,lexical);
      if(index.ordered){
        const next=new Map();
        for(const [bucket,changes] of patch){
          next.set(bucket,orderedChanges(index.buckets.get(bucket),changes));
        }
        orderedPatches.set(index.id,next);
      }
      return patch;
    }
    function candidateBucket(index,bucket){
      stageIndex(index);
      const patch=orderedPatches.get(index.id);
      return patch?.has(bucket)?patch.get(bucket):index.buckets.get(bucket);
    }
    function* lookup(index,bucket,after){
      if(index.primary){
        const key=primaryKey(index,bucket);
        const entry=after?current(index.source,key):tables.get(index.source).get(key);
        if(entry)yield key;
        return;
      }
      if(index.ordered&&after){yield* bucketKeys(candidateBucket(index,bucket));return;}
      const existing=index.buckets.get(bucket),patch=after?stageIndex(index).get(bucket):undefined;
      for(const key of bucketKeys(existing))if(patch?.get(key)!==false)yield key;
      for(const [key,present] of patch??[])if(present&&!bucketHas(existing,key))yield key;
    }
    while(queue.size){
      const node=nodeFor(queue.pop()),out=overlay(node.name);viewsUpdated++;
      if(node.kind==="join"){
        const indexesForJoin=joinIndexes.get(node.name),pairs=new Map();
        indexesForJoin.forEach(stageIndex);
        for(let side=0;side<2;side++){
          const ownIndex=indexesForJoin[side],other=indexesForJoin[1-side];
          for(const [key,{before,after}] of deltas.get(ownIndex.source)??[]){
            if(sameReadSet(before,after,node.sides[side].reads)){skipped++;continue;}
            evaluated++;
            for(const [row,isAfter] of [[before,false],[after,true]])if(row){
              for(const opposite of lookup(other,indexKey(ownIndex,row),isAfter)){
                const pair=side===0?[key,opposite]:[opposite,key];
                pairs.set(joinRowKey(...pair),pair);
              }
            }
          }
        }
        for(const [key,[l,r]] of pairs){
          joinPairs++;
          const left=current(node.left,l)?.row,right=current(node.right,r)?.row;
          const match=left&&right&&indexKey(indexesForJoin[0],left)===indexKey(indexesForJoin[1],right);
          out.set(key,match?joined(node,left,right):null);
        }
      }else{
        for(const [key,{before,after}] of deltas.get(node.source)){
          if(sameReadSet(before,after,node.reads)){skipped++;continue;}
          evaluated++;
          if(node.kind==="select")out.set(key,project(node,after));
          else{
            const get=id=>current(node.name,id),set=(id,value)=>out.set(id,value);
            if(contribute(node,before,-1n,get,set))contributions++;
            if(contribute(node,after,1n,get,set))contributions++;
          }
        }
      }
      if(changesOf(node).size)enqueue(node.name);
    }
    // Validate the net candidate, never the order of writes in a batch.
    // Assertion roots start empty; only changed keys can violate them.
    // Referential checks touch changed children and buckets of deleted
    // parents, including simultaneous repairs, cycles and self references.
    let constraintChecks=0;
    for(const assertion of assertions){
      for(const entry of overlays.get(assertion.relation)?.values()??[]){
        constraintChecks++;
        if(entry)fail("assert empty violated: "+assertion.relation);
      }
    }
    for(const {constraint:c,index} of referencePlans){
      for(const {after} of deltas.get(c.source)?.values()??[]){
        if(!after)continue;
        constraintChecks++;
        if(!current(c.target,indexKey(index,after)))
          fail("reference violated: "+c.source+" -> "+c.target);
      }
      for(const [key,{after}] of deltas.get(c.target)??[]){
        if(after)continue;
        constraintChecks++;
        for(const child of lookup(index,key,true)){
          if(current(c.source,child))fail("reference violated: "+c.source+" -> "+c.target);
        }
      }
    }
    // Demand-built indexes are maintained even when no fully materialized
    // join subscribes to them. Each changed source stages its buckets once.
    for(const name of deltas.keys())for(const index of indexesBySource.get(name)??[])stageIndex(index);
    // Derive invalidations before durable publication. A failed preview or
    // failed publication cannot retire a valid memo. Bucket observers are
    // independent of whether their physical index is currently resident.
    const incrementalDelta=commit&&baseChanged&&memo.hasManaged()?stageResidentDeltas(deltas):undefined;
    const invalidations=new Set();
    if(commit&&baseChanged){
      for(const [name,changes] of deltas){
        const node=nodeFor(name);
        if(memo.watches(node)){
          memo.collect(node,wholeRelation,invalidations);
          for(const key of changes.keys())memo.collect(node,key,invalidations);
        }
        for(const access of accessesBySource.get(name)??[])if(memo.watches(access)){
          for(const {before,after} of changes.values()){
            if(before)for(const key of indexKeys(access,before))memo.collect(access,key,invalidations);
            if(after&&!sameReadSet(before,after,access.reads))
              for(const key of indexKeys(access,after))memo.collect(access,key,invalidations);
          }
        }
      }
    }
    if(observeCandidate){
      // The observation uses the same sparse overlays and staged indexes
      // as constraint validation. It cannot publish rows, populate a
      // committed cache with future values, or allocate a new view.
      // All fallible return expressions and postconditions run before the
      // durable callback, so a failure aborts the complete transaction.
      observeCandidate({candidate:true,tick(){},usedIndexes:new Set(),get:current,
        baseChanges:name=>deltas.get(name)?.values()??[],
        keys:(index,bucket)=>lookup(index,bucket,true),orderedBucket:candidateBucket,
        lexicalStats(index){stageIndex(index);return lexicalPatches.get(index.id)??index.lexicalStats;},
        *entries(name){
          const table=tables.get(name);
          for(const key of table.keys()){
            const entry=current(name,key);if(entry)yield [key,entry];
          }
          for(const [key,entry] of overlays.get(name)??[])if(entry&&!table.has(key))yield [key,entry];
        },
        managed(name,id){
          const prior=memo.managedEntry(name,id);
          if(!prior)return;
          if(!baseChanged)return {value:prior.value};
          if(!incrementalDelta||incrementalDelta.fallbacks.has(prior.key)||incrementalDelta.policy.suspended.has(name))return;
          return {value:incrementalDelta.patches.has(prior.key)?incrementalDelta.patches.get(prior.key):prior.value};
        }
      });
    }
    // Visible deltas are independent of hidden aggregate multiplicities.
    // Apply the latter as well, even when visible row values did not change.
    const details=[];let total=0;
    const counts=new Map();
    for(const [name,changes] of deltas){
      counts.set(name,changes.size);
      if(details.length<limit&&total+changes.size>offset){
        let i=total;
        for(const [key,{before,after}] of changes){
          if(i++<offset)continue;
          details.push({relation:name,key:JSON.parse(key),
            ...(before?{before:encodeRow(before)}:{}),...(after?{after:encodeRow(after)}:{})});
          if(details.length===limit)break;
        }
      }
      total+=changes.size;
    }
    if(commit&&baseChanged){
      if(revision===Number.MAX_SAFE_INTEGER)fail("revision capacity exhausted");
      // Prepare all base page replacements before the durable boundary.
      // The candidate maps above still decide the transaction semantics.
      const primaryPublications=[];
      try{
        for(const [name,changes] of deltas){
          if(nodeFor(name).kind!=="base")continue;
          const candidate=overlays.get(name);
          // The net delta already owns membership and iteration order.
          const entries={has:key=>changes.has(key),get:key=>changes.has(key)?candidate.get(key):undefined,
            *[Symbol.iterator](){for(const key of changes.keys())yield [key,candidate.get(key)];}};
          primaryPublications.push(tables.get(name).prepare(entries));
        }
        let durable;
        if(beforeCommit){
          // Only canonical net changes cross the persistence boundary.
          const mutations=[];
          for(const [name,changes] of deltas){
            const node=nodeFor(name);
            if(node.kind!=="base")continue;
            for(const {before,after} of changes.values()){
              if(after)mutations.push({relation:name,op:"upsert",row:encodeRow(after)});
              else mutations.push({relation:name,op:"delete",key:obj(node.key.map(k=>[k,encodeNativeValue(before[k])]))});
            }
          }
          const payload={expectedRevision:revision,changes:mutations};
          durable=()=>beforeCommit(payload);
        }
        committing=true;
        try{publishNativeRowTables(primaryPublications,durable);}
        finally{committing=false;}
      }finally{for(const publish of primaryPublications)publish.discard();}
      for(const [name,changes] of overlays){
        if(nodeFor(name).kind==="base")continue;
        for(const [key,entry] of changes)
          if(entry)tables.get(name).set(key,entry);else tables.get(name).delete(key);
      }
      for(const [id,patch] of indexPatches){
        const index=indexes.get(id);
        if(lexicalPatches.has(id))index.lexicalStats=lexicalPatches.get(id);
        for(const [key,changes] of patch){
          if(index.ordered){
            const next=orderedPatches.get(id).get(key),bytes=orderedBytes(key,next)-orderedBytes(key,index.buckets.get(key));
            index.bytes+=bytes;if(!index.pinned)demandBytes+=bytes;
            if(next)index.buckets.set(key,next);else index.buckets.delete(key);
          }
          for(const [row,present] of changes){
            if(!index.ordered){
              if(present)addBucket(index.buckets,key,row);
              else removeBucket(index.buckets,key,row);
            }
            const delta=present?1:-1;
            index.entries+=delta;
            const bytes=index.ordered?0:delta*membershipBytes(key,row);index.bytes+=bytes;
            if(!index.pinned){demandEntries+=delta;demandBytes+=bytes;}
          }
        }
      }
      revision++;
      memo.invalidate(invalidations);
      if(incrementalDelta){
        memo.publishManaged(incrementalDelta.patches,incrementalDelta.fallbacks,incrementalDelta.policy);
        for(const index of incrementalDelta.usedIndexes)touchIndex(index);
      }
      advanceResidency();trimIndexes();
    }
    return {schema:"gs-code/native-relation-delta-v1",modelHash:model.modelHash,
      status:commit?"applied":"preview",revision,changed:baseChanged,counts:obj(counts),changes:details,
      total,offset,remaining:Math.max(0,total-offset-details.length),
      work:{evaluated,contributions,viewsUpdated,skipped,joinPairs,indexUpdates,...(model.constraints?{constraintChecks}:{}),materialized:active.size,dormant:ordered.length-active.size,
        incrementalWork:incrementalDelta?.work??0,incrementalContributions:incrementalDelta?.contributions??0,
        incrementalJoinPairs:incrementalDelta?.joinPairs??0,incrementalPatches:incrementalDelta?.patches.size??0,
        incrementalFallbacks:incrementalDelta?.fallbacks.size??0,adaptiveSuspensions:incrementalDelta?.policy.suspended.size??0,adaptiveSkippedRoots:incrementalDelta?.policy.skipped??0}};
  }
  function storageStats(){
      let singletonBuckets=0,multipleBuckets=0,indexEntries=0;
      for(const index of indexes.values())for(const bucket of index.buckets.values()){
        if(typeof bucket==="string"){singletonBuckets++;indexEntries++;}
        else{multipleBuckets++;indexEntries+=bucket.size;}
      }
      let baseRows=0,derivedRows=0;
      for(const [name,table] of tables){
        if(nodeFor(name).kind==="base")baseRows+=table.size;else derivedRows+=table.size;
      }
      return {revision,baseRows,derivedRows,indexes:indexes.size,indexEntries,singletonBuckets,multipleBuckets};
  }
  function primaryStorageStats(){
    const relations=obj(model.relations.map(({name})=>[name,tables.get(name).storage()]));
    const total={objectRows:0,packedRows:0,pages:0,slots:0,packedBytes:0,s32Cells:0,s64Cells:0,booleanBits:0,wideCells:0,textSlots:0,textPayloadBytes:0,widePayloadBytes:0,wideDescriptorBytes:0,
      publishedBatches:0,copiedPages:0,copiedColumns:0,allocatedPages:0,releasedPages:0,promotions:0,slotClaims:0,slotReleases:0,
      compactions:0,compactedRows:0,pageCatalogBytes:0,pageCatalogBlocks:0,pageDescriptorBytes:0,directoryBytes:0,directoryDensePages:0,directoryDenseKeys:0,
      directorySparseKeys:0,directoryWideKeys:0,directoryOrderPages:0,
      densePromotions:0,denseDemotions:0,patchedBlocks:0,patchedOrderBlocks:0,machineBlockPatches:0,
      directoryTupleKeys:0,directoryTuplePartitions:0,directoryTupleBuckets:0,directoryFingerprintCollisions:0,
      tupleRepartitions:0,tuplePatchedPartitions:0,tupleRepartitionRows:0,
      tupleMachineSorts:0,tupleMachineSortRows:0,tupleSortedInputRows:0,tupleMergeRows:0,tupleBranchCopies:0,
      directoryTupleBranches:0,directoryBranchBytes:0,directoryLeafHeaderBytes:0,initialPageMasks:0,claimMachineCalls:0,releaseMachineCalls:0,combinedOwnershipCalls:0,bitMachineCalls:0,bitPatchCells:0,scalarPatchCells:0,discardedPageEdits:0,orderRunPages:0,orderRunSlots:0,orderRuns:0,orderExplicitPages:0,orderBufferBytes:0,orderRunBufferBytes:0,orderRootBytes:0,
      orderAppendRanges:0,orderExpandedPages:0,orderNativeExpansions:0,orderShapeChecks:0,orderNativeShapes:0,orderRecompressedPages:0,orderShapeElisions:0};
    for(const stat of Object.values(relations)){
      total[stat.mode==="packed"?"packedRows":"objectRows"]+=stat.rows;
      for(const key of Object.keys(total))if(own(stat,key))total[key]+=stat[key];
    }
    return {total,relations};
  }
  function residencyStats(){
    return {pointMemo:memo.stats(),primaryStorage:primaryStorageStats(),resourceBytes:resourceBytes(),...(resources===false?{}:{resources:resources.stats()}),incremental:{enabled:incremental,adaptive,deltaWork:deltaBudget},demandIndexes:{indexes:demandIndexes.size,entries:demandEntries,
      maxEntries:maxDemandIndexEntries,idleOperations:indexIdleOperations,evictions:indexEvictions,expired:indexExpirations,
      pinnedIndexes:indexes.size-demandIndexes.size,estimatedBytes:demandBytes,resourceEvictions:resourceIndexEvictions}};
  }
  // A native durable store re-enters this same path on genesis and
  // checkpoint recovery. No invalid model state can be opened or published.
  for(const c of model.constraints??[]){
    if(c.kind==="empty"){
      if(materialize(c.relation).size)fail("assert empty violated: "+c.relation);
    }else{
      const source=nodeFor(c.source);
      const side={source:c.source,expressions:c.fields.map(name=>({
        op:"var",type:source.fields.find(f=>f.name===name).type,name:"row."+name
      }))};
      const index=ensureIndex(side,true);
      for(const {row} of tables.get(c.source).values())
        if(!tables.get(c.target).has(indexKey(index,row)))
          fail("reference violated: "+c.source+" -> "+c.target);
      referencePlans.push({constraint:c,index});
    }
  }
  return Object.freeze({
    model,
    describe({includeModel=true,includeStorage=false}={}){return {modelHash:model.modelHash,...(includeModel?{model}:{}),revision,relations:[...nodes.values()].map(n=>({name:n.name,kind:n.kind,fields:n.fields,key:n.key,
      materialized:tables.has(n.name),...(tables.has(n.name)?{rows:tables.get(n.name).size}:{})})),
      ...(includeStorage?{resident:storageStats(),residency:residencyStats()}:{}),indexes:indexes.size,primaryAccesses:[...accesses.values()].filter(a=>a.primary).length,execution:"keyed demand; primary access reuse; shared secondary indexes; keyed delta propagation; exact integer sum/count/min/max"};},
    storageStats,residencyStats,primaryStorageStats,primaryMemoryStats:()=>primaryMemory.metrics(),
    primaryPlacementStats:()=>primaryMemory.placementMetrics(),
    primaryRootStats:()=>({...nativeRowRootStats(primaryMemory),
      roots:obj(model.relations.map(({name})=>[name,tables.get(name).rootVersion()]))}),
    computationStats:()=>physical?physical.stats():{backend:"exact"},
    query({relation,key,offset=0,limit=100,materialize:activate=false,expectedRevision}){
      return resourceOperation(()=>{
      if(committing)fail("reentrant query during commit");
      if(expectedRevision!==undefined&&expectedRevision!==revision)fail("revision conflict");
      if(typeof activate!=="boolean")fail("invalid materialization mode");
      const node=nodeFor(relation);
      if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<0)fail("invalid query page");
      const id=key===undefined?undefined:typedKey(node,key);
      advanceResidency();
      if(id!==undefined){
        if(activate)materialize(relation);
        const {entry,work}=readPoint(node,id);
        trimIndexes();
        return {revision,relation,row:entry?encodeRow(entry.row):null,work};
      }
      const table=materialize(relation);trimIndexes();
      const rows=[];let i=0;
      if(limit)for(const key of table.keys()){if(i++<offset)continue;rows.push(encodeRow(table.get(key).row));if(rows.length===limit)break;}
      return {revision,relation,rows,total:table.size,offset,remaining:Math.max(0,table.size-offset-rows.length)};
      });
    },
    // Snapshot only base facts, preserving key insertion order for replay.
    exportBase(){return obj(model.relations.map(({name})=>[name,[...tables.get(name).values()].map(e=>encodeRow(e.row))]));},
    preview:request=>resourceOperation(()=>own(request,"operation")?invoke(request,false):transact(request,false)),
    apply:(request,beforeCommit)=>resourceOperation(()=>own(request,"operation")?invoke(request,true,beforeCommit):transact(request,true,beforeCommit))
  });
}

// --- merged from src/native-dataflow.mjs (R8) ---
// Shared topological work queue for incrementally maintained semantic graphs.
// Enqueue only consumers of a changed value; each node runs at most once
// per atomic transaction, after every scheduled predecessor.
export function createDataflowQueue(rank){
  const heap=[],seen=new Set();
  return {
    add(item){
      if(seen.has(item))return;
      seen.add(item);
      let i=heap.length;heap.push(item);
      while(i){
        const parent=(i-1)>>1;
        if(rank.get(heap[parent])<=rank.get(item))break;
        heap[i]=heap[parent];i=parent;
      }
      heap[i]=item;
    },
    pop(){
      const first=heap[0],last=heap.pop();
      if(heap.length){
        let i=0;
        while(i*2+1<heap.length){
          let j=i*2+1;
          if(j+1<heap.length&&rank.get(heap[j+1])<rank.get(heap[j]))j++;
          if(rank.get(last)<=rank.get(heap[j]))break;
          heap[i]=heap[j];i=j;
        }
        heap[i]=last;
      }
      return first;
    },
    get size(){return heap.length;}
  };
}

// --- Merged from src/native-relations.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Morphology is authored in GS and compiled through the existing record
// backend. This adapter contains only the host ABI, not language rules.
const stemModule=new WebAssembly.Module(Buffer.from(kernelHex,"hex"));
const stemMemory=new WebAssembly.Memory({initial:1});
const bind=memory=>new WebAssembly.Instance(stemModule,{env:{memory}}).exports;
const stemRun=bind(stemMemory),header=Number(stemRun.search_header());
function stemRegion(text,wholeText){
    if(!text)return text;
    const extent=text.length+header;
    const memory=extent<=16384?stemMemory:new WebAssembly.Memory({initial:Math.ceil(extent/16384)});
    const run=memory===stemMemory?stemRun:bind(memory);
    const units=new Uint32Array(memory.buffer,0,extent);
    units[0]=wholeText?0:text.length;units[1]=header;units[2]=text.length;units[3]=0;units[4]=0;
    for(let i=0;i<text.length;i++)units[header+i]=text.charCodeAt(i);
    (wholeText?run.search_stem_text:run.search_stem)(extent,0);
    const length=units[wholeText?4:0];
    if(length>text.length||(!wholeText&&length===0))throw Error("Invalid GS stem extent");
    let result="";
    for(let i=header;i<header+length;i+=8192)result+=String.fromCharCode(...units.subarray(i,Math.min(header+length,i+8192)));
    return result;
}
export function stemWord(token){return stemRegion(token,false);}
// Unicode case normalization remains a host primitive; token boundaries,
// morphology, and output compaction all execute in the GS-owned region.
export function stemText(text){return stemRegion(text.toLowerCase(),true);}


// The lexical profile keeps three logical columns over one source row.
// No stemmed document or text snapshot is stored in a second relation.
// This Unicode tokenizer uses the host Unicode database; the RU/EN
// stem profile deliberately preserves the product's ASCII/Cyrillic words.
const foldYo=text=>text.replace(/[ёЁ]/g,ch=>ch==="ё"?"е":"Е");
const wordPattern=/[a-zа-я0-9]+/g;
const latin=/\p{Script=Latin}/u,mark=/\p{M}/u,tokenChar=/[\p{L}\p{N}\p{Co}]/u;
export function lexicalTokens(text){
    const words=[];let word="",lastLatin=false;
    for(const c of text.toLowerCase()){
        if(tokenChar.test(c)){
            lastLatin=latin.test(c);
            word+=lastLatin?c.normalize("NFD").replace(/\p{M}/gu,""):c;
        }else if(mark.test(c)&&lastLatin){
            // Match decomposed Latin accents as the accent-free token.
        }else{
            if(word)words.push(word);
            word="";lastLatin=false;
        }
    }
    if(word)words.push(word);
    return words;
}
export function lexicalDocument(body,name){
    const columns=[lexicalTokens(foldYo(body)),lexicalTokens(stemText(body)),lexicalTokens(name)];
    return {columns,length:columns.reduce((sum,tokens)=>sum+tokens.length,0)};
}
export const lexicalKey=(column,word)=>JSON.stringify([column,word]);
export function lexicalKeys(document,coverage){
    const keys=new Set();
    for(const [column,words] of document.columns.entries())
        for(const word of new Set(words)){
            const key=lexicalKey(column,word);
            if(!coverage||coverage.has(key))keys.add(key);
        }
    return keys;
}
// Query text never becomes executable FTS syntax. Quoted phrases are
// literal surface-word sequences; other words search stem or filename.
// Retain repeated clauses because BM25 counts each query phrase.
export function lexicalQuery(raw){
    const clauses=[],phrases=[],quoted=/"([^"]+)"/g;
    const add=alternatives=>{
        const indexes=alternatives.filter(p=>p.words.length).map(p=>phrases.push(p)-1);
        if(indexes.length)clauses.push(indexes);
    };
    let end=0,unquoted="",match;
    while((match=quoted.exec(raw))){
        unquoted+=" "+raw.slice(end,match.index);end=quoted.lastIndex;
        const words=foldYo(match[1]).toLowerCase().match(wordPattern)??[];
        if(words.length)add([{column:0,words}]);
    }
    unquoted+=" "+raw.slice(end);
    for(const word of foldYo(unquoted).toLowerCase().match(wordPattern)??[])
        add([{column:1,words:[stemWord(word)]},{column:2,words:[word]}]);
    const keys=new Set(phrases.flatMap(p=>p.words.map(word=>lexicalKey(p.column,word))));
    return {clauses,phrases,keys};
}
export function lexicalFrequency(document,phrase){
    const tokens=document.columns[phrase.column],words=phrase.words;
    let count=0;
    for(let i=0;i+words.length<=tokens.length;i++){
        if(tokens[i]!==words[0])continue;
        let j=1;while(j<words.length&&tokens[i+j]===words[j])j++;
        if(j===words.length)count++;
    }
    return count;
}
export function lexicalFrequencies(document,query){
    return query.phrases.map(p=>lexicalFrequency(document,p));
}
export function lexicalAccepts(query,frequencies){
    return query.clauses.every(c=>c.some(i=>frequencies[i]>0));
}
export function lexicalWeights(count,frequencies){
    return frequencies.map(n=>{const idf=Math.log((count-n+0.5)/(n+0.5));return idf>0?idf:1e-6;});
}
export function lexicalRank(document,frequencies,weights,average){
    const scale=1.2*(0.25+0.75*(average>0?document.length/average:0));
    let score=0;
    for(let i=0;i<frequencies.length;i++){
        const f=frequencies[i];
        if(f)score+=weights[i]*((f*2.2)/(f+scale));
    }
    return score; // higher is better; SQLite FTS5 negates the same value
}

// --- Merged from src/native-relations.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Lower the existing canonical group predicate and additive aggregates
// into a bounded physical fold. There is no independent SQL evaluator,
// cached answer or persistent second copy of row values.

const CAPACITY=128,SAFE=9007199254740991n,_r12g1_plans=new WeakMap(),kernels=new Map();
let memory;
function workspace(length){
  const pages=Math.max(1,Math.ceil(length*8/65536));
  memory??=new WebAssembly.Memory({initial:pages});
  const missing=pages-memory.buffer.byteLength/65536;
  if(missing>0)memory.grow(missing);
  return memory;
}
const types=new Set(["int","bool","text"]);
const ops=new Set(["literal","var","if","not","neg","and","or","eq","ne","add","sub","mul","lt","lte","gt","gte",
  "u32","u32_and","u32_or","u32_xor","u32_shl","u32_shr","u32_rotl","u32_rotr","u32_add","u32_sub","u32_mul"]);
const int=n=>({op:"literal",type:"int",value:String(n)});
const variable=(name,type="int")=>({op:"var",type,name});
const term=(op,type,...args)=>({op,type,args});
const s=variable("s","ints"),i=variable("i"),n=variable("n");
const get=at=>term("ints_get","int",s,at,int(0));
const set=(state,at,v)=>term("ints_set","ints",state,int(at),v);
const add=(a,b)=>term("add","int",a,b);
const mul=(a,b)=>term("mul","int",a,b);
const choose=(c,a,b)=>term("if","ints",c,a,b);
function supported(e){
  return types.has(e.type)&&ops.has(e.op)&&
    (!(e.type==="text"||e.args?.some(a=>a.type==="text"))||["literal","var","if","eq","ne"].includes(e.op))&&
    (e.args??[]).every(supported);
}
function build(node){
  if(node.kind!=="group"||node.extrema.length)return;
  const sums=node.aggregates.filter(a=>a.op==="sum");
  const expressions=[node.where,...sums.map(a=>a.expression)];
  if(!expressions.every(supported))return;
  const constants=[],constantSlots=new Map(),fields=[],fieldSlots=new Map();
  // Collect layout before mapping coordinates. Constants are encoded
  // once per batch using the same exact text atom table as input rows.
  for(const expression of expressions)mapNativeExpressionGraph([expression],e=>{
    if(e.op==="var"&&!fieldSlots.has(e.name)){
      fieldSlots.set(e.name,fields.length);fields.push({name:e.name.slice(4),type:e.type});
    }else if(e.op==="literal"&&e.type==="text"&&!constantSlots.has(e.value)){
      constantSlots.set(e.value,constants.length);constants.push(e.value);
    }
  });
  const header=1+sums.length,base=header+constants.length;
  const length=base+CAPACITY*fields.length;
  const rewrite=e=>mapNativeExpressionGraph([e],(node,args)=>{
    if(node.op==="var"){
      const value=get(add(int(base+CAPACITY*fieldSlots.get(node.name)),i));
      return node.type==="bool"?term("ne","bool",value,int(0)):value;
    }
    if(node.op==="literal"&&node.type==="text")return get(int(header+constantSlots.get(node.value)));
    return {...node,type:node.type==="text"?"int":node.type,...(args?{args}:{})};
  })[0];
  const [predicate,...values]=expressions.map(rewrite);
  let body=set(s,0,add(get(int(0)),int(1)));
  for(let j=0;j<values.length;j++)body=set(body,j+1,add(get(int(j+1)),values[j]));
  const step={name:"step",parameters:[{name:"s",type:"ints"},{name:"i",type:"int"}],
    resultType:"ints",requires:[],ensures:[],body:choose(predicate,body,s)};
  const entry={name:"reduce",parameters:[{name:"s",type:"ints"},{name:"n",type:"int"}],resultType:"ints",requires:[],ensures:[],
    body:{op:"iterate",type:"ints",callee:"step",args:[n,s]}};
  const key=hashObject({step,entry,length});
  let kernel=kernels.get(key)?.deref();
  if(!kernel){
    try{
      const program=validateNativeProgram({schema:nativeGraphSchema,functions:[step,entry]});
      const code=compileNativeRecordBuffer(program,{fields:[{base:0,stride:8,offset:0,kind:"safe64"}],
        entries:["reduce"],minimumRecords:length,maximumRecords:length,relocatable:true,multiRegion:true,entryDomains:{reduce:{n:[0,CAPACITY]}}});
      const run=new WebAssembly.Instance(new WebAssembly.Module(code.bytes),{env:{memory:workspace(length)}}).exports.reduce;
      kernel={program,run,length,bytes:code.bytes.length};
      kernels.set(key,new WeakRef(kernel));
      // A bounded disposable lookup. A live plan owns its machine code.
      if(kernels.size>512)kernels.delete(kernels.keys().next().value);
    }catch(error){
      // An unsupported physical expression is still an exact GS group.
      return;
    }
  }
  return {kernel,fields,fieldSlots,constants,header,base,expressions,
    aggregateSlots:node.aggregates.map(a=>a.op==="count"?0:1+sums.indexOf(a))};
}
function planFor(node){
  if(!_r12g1_plans.has(node))_r12g1_plans.set(node,build(node));
  return _r12g1_plans.get(node);
}
export function nativeRelationReduction(node,table,keys,work){
  if(!table.scanPacked)return;
  const plan=planFor(node);if(!plan)return;
  const {kernel,fields,fieldSlots,constants,header,base,expressions,aggregateSlots}=plan,{run,length}=kernel;
  const arena=new BigInt64Array(workspace(length).buffer,0,length),totals=Array(header).fill(0n);
  let batches=0,exactBatches=0,exactRows=0,rows=0,cells=0;
  const scanned=table.scanPacked(fields,keys,CAPACITY,chunk=>{
    const atoms=new Map();
    function atom(value){
      if(!atoms.has(value))atoms.set(value,BigInt(atoms.size+1));
      return atoms.get(value);
    }
    let admitted=false;
    try{
      arena.fill(0n,0,header);
      for(let j=0;j<constants.length;j++)arena[header+j]=atom(constants[j]);
      admitted=chunk.copyTo(arena,base,CAPACITY,atom,SAFE);
      if(admitted){
        try{
          if(run(length,0,BigInt(chunk.length))!==1)throw Error("invalid physical fold receipt");
        }catch(error){
          if(!(error instanceof WebAssembly.RuntimeError))throw error;
          admitted=false;
        }
      }
      if(admitted){
        for(let j=0;j<header;j++)totals[j]+=arena[j];
        batches++;
      }else{
        // The batch owns all of its effects. An out-of-domain coordinate
        // or partial sum discards only this scratch result. Evaluate the
        // same canonical expressions directly against the exact columns;
        // earlier machine partials are already valid mathematical sums.
        let row=0;
        const env={has:name=>fieldSlots.has(name),get:name=>chunk.valueAt(row,fieldSlots.get(name))};
        for(;row<chunk.length;row++){
          if(!evaluateNative(expressions[0],env))continue;
          totals[0]++;
          for(let j=1;j<header;j++)totals[j]+=evaluateNative(expressions[j],env);
        }
        exactBatches++;exactRows+=chunk.length;
      }
      rows+=chunk.length;cells+=chunk.length*fields.length;
      return true;
    }finally{arena.fill(0n);}
  });
  if(!scanned)return;
  work.packedReductionBatches=(work.packedReductionBatches??0)+batches;
  work.packedReductionRows=(work.packedReductionRows??0)+rows;
  work.packedReductionCells=(work.packedReductionCells??0)+cells;
  if(exactBatches){
    work.packedReductionFallbacks=(work.packedReductionFallbacks??0)+exactBatches;
    work.packedReductionExactRows=(work.packedReductionExactRows??0)+exactRows;
  }
  return {members:totals[0],values:aggregateSlots.map(slot=>totals[slot]),rows};
}
// The identical graph can also be linked through the existing standalone
// Linux region compiler. Its packed ABI is a trusted computation input.
export function nativeRelationReductionPlan(node){
  const p=planFor(node);if(!p)return;
  return {program:p.kernel.program,entry:"reduce",fields:p.fields.map(f=>({...f})),constants:p.constants.slice(),
    header:p.header,base:p.base,capacity:CAPACITY,bytes:p.kernel.bytes,aggregateSlots:p.aggregateSlots.slice(),
    regionOptions:{kind:"safe64",recordExtent:p.kernel.length,entryDomains:{n:[0,CAPACITY]}}};
}

// --- Merged from src/native-relations.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Persistent relations use the native revision journal and the exact same
// sparse transaction engine as the in-memory session. Derived data is a
// disposable materialization, not a second durable source of truth.

const envelopeSchema="gs-code/native-relation-baseline-v2";
const upgradeSchema="gs-code/native-relation-model-upgrade-v1";
const encodeDefault=(field,value)=>encodeNativeValue(nativeArguments({parameters:[field]},{[field.name]:value}).get(field.name));
// An additive schema change is a typed transformation, not a second
// copy of the database. Existing keys and fields retain their identity;
// new columns have explicit canonical defaults, new relations are empty.
function evolveBase(previous,next,base,defaults){
  if(!defaults||typeof defaults!=="object"||Array.isArray(defaults))throw new Error("Invalid relation evolution defaults");
  const old=new Map(previous.relations.map(r=>[r.name,r]));
  const normalized=Object.create(null),initial=Object.create(null);
  for(const r of next.relations){
    const prior=old.get(r.name);
    const supplied=Object.hasOwn(defaults,r.name)?defaults[r.name]:{};
    if(!supplied||typeof supplied!=="object"||Array.isArray(supplied))throw new Error("Invalid relation field defaults");
    if(!prior){
      if(Object.keys(supplied).length)throw new Error("Defaults for new empty relation are not required");
      initial[r.name]=[];continue;
    }
    old.delete(r.name);
    if(JSON.stringify(prior.key)!==JSON.stringify(r.key))throw new Error("Relation key transformation requires explicit migration");
    const fields=new Map(r.fields.map(f=>[f.name,f]));
    for(const field of prior.fields){
      if(fields.get(field.name)?.type!==field.type)throw new Error("Relation field transformation requires explicit migration");
      fields.delete(field.name);
    }
    const additions=Object.fromEntries([...fields].map(([name,field])=>{
      if(!Object.hasOwn(supplied,name))throw new Error("Missing relation evolution default "+r.name+"."+name);
      return [name,encodeDefault(field,supplied[name])];
    }));
    if(Object.keys(supplied).some(name=>!fields.has(name)))throw new Error("Unexpected relation evolution default "+r.name);
    if(Object.keys(additions).length)normalized[r.name]=additions;
    initial[r.name]=(base[r.name]??[]).map(row=>({...row,...additions}));
  }
  if(old.size)throw new Error("Relation removal requires explicit migration");
  if(Object.keys(defaults).some(name=>!next.relations.some(r=>r.name===name)))throw new Error("Unknown relation evolution default");
  return {initial,defaults:normalized};
}
export function openNativeRelationsStore(directory,input,{initial,residency,resources,lineage,publisher,computation="exact"}={}){
  const model=compileNativeRelations(input),evolving=lineage!==undefined;
  if(evolving&&(typeof lineage!=="string"||!lineage))throw new Error("Native relation lineage required");
  const identity=evolving?hashObject({schema:envelopeSchema,lineage}):model.modelHash;
  const envelope=(m,base)=>evolving?{schema:envelopeSchema,model:m,base}:base;
  const seed=initial===undefined?undefined:createNativeRelations(model,{initial,residency,resources,computation});
  const journal=openNativeJournal(directory,{kind:"relations",identity,publisher,
    initial:seed?envelope(model,seed.exportBase()):undefined});
  let checkpoint=journal.latestCheckpoint(),genesisPayload=journal.takeGenesisPayload();
  let head=checkpoint?.head??journal.genesis;
  const payload=checkpoint?.payload??genesisPayload;
  if(evolving&&payload?.schema!==envelopeSchema)throw new Error("Invalid relation lineage baseline");
  let activeModel=evolving?compileNativeRelations(payload.model):model;
  let engine=!evolving&&!checkpoint&&seed?seed:createNativeRelations(activeModel,{
    initial:evolving?payload.base:payload,initialRevision:head.revision,residency,resources,computation});
  checkpoint=undefined;genesisPayload=undefined;
  let poisoned=false;
  function refresh(){
    if(poisoned)throw new Error("Native relation store requires reopening");
    let replayed=0;
    try{
      for(let entry=journal.next(head);entry;entry=journal.next(head)){
        if(entry.payload?.expectedRevision!==head.revision)throw new Error("Invalid durable relation transaction");
        if(evolving&&entry.payload.modelUpgrade?.schema===upgradeSchema){
          const upgrade=entry.payload.modelUpgrade;
          if(upgrade.previous!==activeModel.modelHash)throw new Error("Native relation model lineage mismatch");
          const next=compileNativeRelations(upgrade.model);
          const candidate=evolveBase(activeModel,next,engine.exportBase(),upgrade.defaults);
          if(hashObject(candidate.defaults)!==hashObject(upgrade.defaults))
            throw new Error("Noncanonical relation evolution defaults");
          engine=createNativeRelations(next,{initial:candidate.initial,initialRevision:entry.revision,residency,resources,computation});
          activeModel=next;
        }else{
          const result=engine.apply({...entry.payload,limit:0});
          if(!result.changed||result.revision!==entry.revision)throw new Error("Durable relation transaction replay mismatch");
        }
        head=journal.cursor(entry);replayed++;
      }
      // A reader can observe another process's link before its directory
      // fsync. Ensure that observed prefix is durable before returning it.
      if(replayed)journal.sync();
    }catch(error){poisoned=true;throw error;}
    if(activeModel.modelHash!==model.modelHash)
      throw new Error("GS relation executable model changed; reopen with "+activeModel.modelHash);
    return replayed;
  }
  refresh();
  const attach=(result,replayed)=>({...result,headHash:head.recordHash,replayed});
  return Object.freeze({
    model,durable:true,
    describe(options){const replayed=refresh();return {...attach(engine.describe(options),replayed),
      storage:{kind:evolving?"native-journal-v2":"native-journal-v1",genesis:journal.genesis.recordHash,
        ...(evolving?{lineage,identity}:{})}};},
    query(request){const replayed=refresh();return attach(engine.query(request),replayed);},
    storageStats(){const replayed=refresh();return attach(engine.storageStats(),replayed);},
    residencyStats(){const replayed=refresh();return attach(engine.residencyStats(),replayed);},
    primaryStorageStats(){refresh();return engine.primaryStorageStats();},
    primaryMemoryStats(){refresh();return engine.primaryMemoryStats();},
    primaryPlacementStats(){refresh();return engine.primaryPlacementStats();},
    primaryRootStats(){refresh();return engine.primaryRootStats();},
    computationStats(){refresh();return engine.computationStats();},
    preview(request){const replayed=refresh();return attach(engine.preview(request),replayed);},
    apply(request){
      let replayed=refresh(),rebases=0;
      const guarded=(Object.hasOwn(request??{},"guards")||Object.hasOwn(request??{},"operation"))&&!Object.hasOwn(request,"expectedRevision");
      for(;;){
        let published,attempted=false;
        try{
          const result=engine.apply(request,payload=>{
            attempted=true;published=journal.append(head,payload);
          });
          if(published)head=journal.cursor(published);
          return {...attach(result,replayed),...(guarded?{rebases}:{})};
        }catch(error){
          if(error instanceof NativeJournalConflict){
            replayed+=refresh();
            // The failed append did not publish. A guarded transaction can
            // re-evaluate its observations at the new head; a strict global
            // revision request retains its old conflict behavior.
            if(guarded&&rebases<16){rebases++;continue;}
            throw new Error("GS relations revision conflict; current revision "+head.revision,{cause:error});
          }
          // No attempt means normal input validation failed. Once durable
          // publication was attempted an IO error may be ambiguous.
          if(attempted)poisoned=true;
          throw error;
        }
      }
    },
    upgrade(input,{expectedRevision,defaults={}}={}){
      if(!evolving)throw new Error("Relation model upgrade requires a lineage store");
      refresh();
      if(expectedRevision!==head.revision)throw new Error("GS relations revision conflict; current revision "+head.revision);
      const next=compileNativeRelations(input),previous=activeModel.modelHash;
      const transformed=evolveBase(activeModel,next,engine.exportBase(),defaults);
      if(next.modelHash===previous)return {changed:false,revision:head.revision,modelHash:previous,headHash:head.recordHash};
      const candidate=createNativeRelations(next,{initial:transformed.initial,initialRevision:head.revision+1,residency,resources,computation});
      let published;
      try{
        published=journal.append(head,{expectedRevision:head.revision,modelUpgrade:{schema:upgradeSchema,
          previous,model:next,defaults:transformed.defaults}});
      }catch(error){
        if(error instanceof NativeJournalConflict)
          throw new Error("GS relation model upgrade revision conflict",{cause:error});
        poisoned=true;throw error;
      }
      head=journal.cursor(published);engine=candidate;activeModel=next;
      return {changed:true,revision:head.revision,previousModelHash:previous,
        modelHash:next.modelHash,headHash:head.recordHash};
    },
    changes({afterRevision,throughRevision,limit=32,includeChanges=false,relations}){
      if(!Number.isSafeInteger(afterRevision)||afterRevision<0||
        throughRevision!==undefined&&(!Number.isSafeInteger(throughRevision)||throughRevision<afterRevision)||
        !Number.isSafeInteger(limit)||limit<0||typeof includeChanges!=="boolean")
        throw new Error("Invalid native change cursor");
      if(relations!==undefined&&(!Array.isArray(relations)||relations.some(name=>!model.relations.some(r=>r.name===name))))
        throw new Error("Unknown base relation in change filter");
      const replayed=refresh();
      if(afterRevision>head.revision||throughRevision!==undefined&&throughRevision>head.revision)
        throw new Error("Change cursor is ahead of durable revision");
      // A fixed upper bound gives every page of a replay the same
      // immutable journal prefix even when another process commits.
      let target=head;
      if(throughRevision!==undefined&&throughRevision!==head.revision){
        const entry=throughRevision===0?journal.genesis:journal.read(throughRevision);
        if(!entry)throw new Error("Missing durable change boundary");
        target=journal.cursor(entry);
      }
      const selected=relations===undefined?undefined:new Set(relations),transactions=[];
      let cursor=afterRevision;
      if(limit&&cursor<target.revision){
        let previous=cursor===0?journal.genesis:journal.read(cursor);
        if(!previous)throw new Error("Missing durable change cursor");
        for(;cursor<target.revision&&transactions.length<limit;){
          const entry=journal.next(previous);
          if(!entry)throw new Error("Missing durable change entry");
          const rawChanges=entry.payload.changes??[];
          const changes=rawChanges.filter(c=>!selected||selected.has(c.relation));
          const counts=new Map();
          for(const c of changes)counts.set(c.relation,(counts.get(c.relation)??0)+1);
          transactions.push({revision:entry.revision,headHash:entry.recordHash,previousHash:entry.previous,
            totalChanges:rawChanges.length,matchedChanges:changes.length,counts:Object.fromEntries(counts),
            ...(entry.payload.modelUpgrade?{modelTransition:{previous:entry.payload.modelUpgrade.previous,
              next:entry.payload.modelUpgrade.model.modelHash}}:{}),
            ...(includeChanges?{changes}: {})});
          cursor=entry.revision;previous=entry;
        }
      }
      return {schema:"gs-code/native-relation-history-v1",modelHash:model.modelHash,revision:target.revision,
        headHash:target.recordHash,afterRevision,nextAfterRevision:cursor,remaining:target.revision-cursor,
        transactions,replayed};
    },
    checkpoint(){
      const replayed=refresh(),result=journal.checkpoint(head,envelope(activeModel,engine.exportBase()));
      return {schema:"gs-code/native-relations-checkpoint-v1",...result,replayed};
    }
  });
}

// --- Merged from src/native-relations.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// A canonical scalar action/view expression has one physical projection.
// Alias spelling is not part of its computation: alpha-equivalent
// expressions share an entry. The exact interpreter remains available
// outside the admitted machine domain and for unlowered value types.

const projections=new WeakMap();
const scalar=new Set(["int","bool"]);
const operations=new Set(["literal","var","if","not","neg","and","or","eq","ne","add","sub","mul","lt","lte","gt","gte",
  "u32","u32_and","u32_or","u32_xor","u32_shl","u32_shr","u32_rotl","u32_rotr","u32_add","u32_sub","u32_mul"]);
const max=BigInt(Number.MAX_SAFE_INTEGER);
function _r13g1_build(model){
  const all=[],seen=new Set(),queue=[model];
  while(queue.length){
    const node=queue.pop();
    if(!node||typeof node!=="object"||seen.has(node))continue;
    seen.add(node);
    if(scalar.has(node.type)&&operations.has(node.op))all.push(node);
    queue.push(...Object.values(node).filter(v=>v&&typeof v==="object"));
  }
  const eligible=new WeakMap(),records=new Map(),bindings=new WeakMap();
  function admissible(e){
    if(eligible.has(e))return eligible.get(e);
    const ok=scalar.has(e.type)&&operations.has(e.op)&&(e.args??[]).every(admissible);
    eligible.set(e,ok);return ok;
  }
  for(const e of all){
    if(e.op==="var"||e.op==="literal"||!admissible(e))continue;
    const variables=new Map(),parameters=[],names=[];
    const [body]=mapNativeExpressionGraph([e],(node,args)=>{
      if(node.op==="var"){
        if(!variables.has(node.name)){
          const name="p"+parameters.length;
          variables.set(node.name,name);names.push(node.name);parameters.push({name,type:node.type});
        }
        return {...node,name:variables.get(node.name)};
      }
      return args?{...node,args}:node;
    });
    const key=hashObject({parameters,body});
    let record=records.get(key);
    if(!record){
      const fn={name:"p"+records.size,parameters,resultType:e.type,requires:[],ensures:[],body};
      record={fn,run:null};records.set(key,record);
    }
    bindings.set(e,{record,names});
  }
  // The existing physical compiler performs interval and machine-word
  // admission. Partition only if a particular expression cannot be
  // represented exactly. No lossy coercion or approximate result.
  let modules=0,bytes=0,compiled=0,rejected=0;
  function lower(entries){
    if(!entries.length)return;
    let code,instance;
    try{
      const program=validateNativeProgram({schema:nativeGraphSchema,functions:entries.map(r=>r.fn)});
      const entryDomains=Object.fromEntries(entries.map(({fn})=>[fn.name,Object.fromEntries(fn.parameters.filter(p=>p.type==="int").map(p=>[p.name,[-Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER]]))]));
      code=compileNativeRecordBuffer(program,{fields:[{base:0,stride:1,offset:0,kind:"u8"}],
        entries:entries.map(r=>r.fn.name),relocatable:true,multiRegion:true,entryDomains});
      const memory=new WebAssembly.Memory({initial:0});
      instance=new WebAssembly.Instance(new WebAssembly.Module(code.bytes),{env:{memory}});
    }catch(error){
      if(entries.length===1){rejected++;entries[0].reason=error.message;return;}
      const half=entries.length>>>1;lower(entries.slice(0,half));lower(entries.slice(half));return;
    }
    modules++;bytes+=code.bytes.length;
    for(const r of entries){r.run=instance.exports[r.fn.name];compiled++;}
  }
  lower([...records.values()]);
  const blocks=buildActionBlocks(model);
  return {bindings,blocks:blocks.plans,stats:Object.freeze({expressions:all.length,unique:records.size,compiled,rejected,modules,bytes,...blocks.stats})};
}
function projectionFor(model){
  let projection=projections.get(model);
  if(!projection){projection=_r13g1_build(model);projections.set(model,projection);}
  return projection;
}
// Export the same compiler-owned block graph for standalone machine
// deployment. The physical projection is not a second action source.
export function nativeRelationActionBlocks(model,name){
  const operation=model.operations?.find(op=>op.name===name);
  if(!operation)throw Error("Unknown canonical relation action "+name);
  const {blocks}=projectionFor(model),out=[];
  function visit(steps,path=[]){
    for(let i=0;i<steps.length;i++){
      const step=steps[i],plan=blocks.get(step);
      if(plan?.record.run){
        const r=plan.record;
        out.push({path:[...path,i],steps:plan.steps.map(s=>s.kind),
          program:validateNativeProgram({schema:nativeGraphSchema,functions:r.functions}),entry:r.fn.name,
          regionOptions:{kind:"safe64",recordExtent:r.size},
          inputs:plan.inputs.map(x=>({...x})),outputs:plan.outputs.map(x=>structuredClone(x))});
      }
      if(step.kind==="each")visit(step.steps,[...path,i]);
    }
  }
  visit(operation.steps);return out;
}
export function createNativeRelationEvaluator(model){
  const projection=projectionFor(model);
  const {bindings,blocks,stats}=projection,work={machineCalls:0,exactCalls:0,domainFallbacks:0,missingFallbacks:0,
    blockCalls:0,fusedSteps:0,blockMissing:0,blockLazyMissing:0,blockDomain:0,blockTraps:0,blockRejections:0};
  function evaluate(e,env){
    const b=bindings.get(e);
    if(b?.record.run){
      const args=[],{fn}=b.record;
      let admissible=true;
      for(let i=0;i<b.names.length;i++){
        const name=b.names[i];
        // Eager machine arguments must not observe an absent branch.
        // Use the exact lazy expression evaluation when a binding is
        // missing. The original conditional semantics decide whether
        // the absent field is actually read.
        if(!env.has(name)){work.missingFallbacks++;admissible=false;break;}
        const value=env.get(name),type=fn.parameters[i].type;
        if(type==="int"?(typeof value!=="bigint"||value< -max||value>max):typeof value!=="boolean"){
          work.domainFallbacks++;admissible=false;break;
        }
        args.push(type==="bool"?Number(value):value);
      }
      if(admissible){
        const value=b.record.run(...args);work.machineCalls++;
        return e.type==="bool"?value!==0:BigInt(value);
      }
    }
    work.exactCalls++;
    return evaluateNative(e,env,new Map(),new Map(),child=>evaluate(child,env));
  }
  function block(steps,index,scope){
    const plan=blocks.get(steps[index]);
    if(!plan||index+plan.steps.length>steps.length||steps[index+plan.steps.length-1]!==plan.steps.at(-1))return;
    const result=executeBlock(plan,scope,work);
    if(result)return {start:index,end:index+result.length,result};
  }
  return Object.freeze({evaluate,block,stats:()=>({...stats,...work})});
}


// Fuse maximal pure action spans into one owned region. A rejected or
// unrepresentable span has no external effects; the exact interpreter
// replays it in source order, preserving lazy missing-field semantics,
// duplicate write precedence and the original rejection message.
const lit=n=>({op:"literal",type:"int",value:String(n)});
const varS={op:"var",type:"ints",name:"s"};
const _r13g1_term=(op,type,...args)=>({op,type,args});
const getSlot=i=>_r13g1_term("ints_get","int",varS,lit(i),lit(0));
const setSlot=(s,i,v)=>_r13g1_term("ints_set","ints",s,lit(i),v);
const encode=e=>e.type==="bool"?_r13g1_term("if","int",e,lit(1),lit(0)):e;
const select=(c,a,b)=>_r13g1_term("if","ints",c,a,b);
const invoke=(callee,s)=>({op:"call",type:"ints",callee,args:[s]});
const isClear=_r13g1_term("eq","bool",getSlot(0),lit(0));
const getFields=step=>step.fields??[];
function stepExpressions(step){
  if(step.kind==="let"||step.kind==="require")return [step.expression];
  if(step.kind==="set"||step.kind==="delete"||step.kind==="return")
    return [...(step.when?[step.when]:[]),...getFields(step).map(f=>f.expression)];
}
// Text atoms participate only through exact equality and selection.
// Their invocation-local identities are bijective with admitted strings.
const truth={op:"literal",type:"bool",value:true};
const and=(a,b)=>a===truth?b:b===truth?a:_r13g1_term("and","bool",a,b);
const allDefined=items=>items.reduce(and,truth);
const chooseBool=(condition,a,b)=>a===b?a:_r13g1_term("if","bool",condition,a,b);
const unavailable=setSlot(varS,0,lit(2));
function buildActionBlocks(model){
  const plans=new WeakMap(),entries=[],records=new Map(),eligible=new WeakMap();
  function admissible(e){
    if(eligible.has(e))return eligible.get(e);
    const text=e.type==="text"||e.args?.some(a=>a.type==="text");
    const ok=(scalar.has(e.type)||e.type==="text")&&operations.has(e.op)&&
      (!text||["literal","var","if","eq","ne"].includes(e.op))&&(e.args??[]).every(admissible);
    eligible.set(e,ok);return ok;
  }
  let planned=0,coveredSteps=0;
  function spans(steps){
    let i=0;
    while(i<steps.length){
      const start=i;
      while(i<steps.length){
        const expressions=stepExpressions(steps[i]);
        if(!expressions||!expressions.every(admissible))break;
        i++;
      }
      if(i>start){
        const span=steps.slice(start,i);
        // One trivial scalar does not justify marshaling a region.
        const terms=span.flatMap(stepExpressions);
        if(span.length>1||terms.length>1)make(span);
      }else{
        const step=steps[i++];
        if(step.kind==="each")spans(step.steps);
      }
    }
  }
  function make(steps){
    const slots=new Map(),inputs=[],outputs=[],bodies=[];
    let size=1;
    const allocate=()=>size++;
    function rewrite(e){
      return mapNativeExpressionGraph([e],(node,args)=>{
        if(node.op==="var"||node.op==="literal"&&node.type==="text"){
          const literal=node.op==="literal",key=literal?"literal:"+JSON.stringify(node.value):node.name;
          let binding=slots.get(key);
          if(binding===undefined){
            const slot=allocate(),availability=literal||/^(arg|local|present)\./.test(node.name)?undefined:allocate();
            binding={slot,availability};slots.set(key,binding);
            inputs.push({...(literal?{literal:node.value}:{name:node.name}),type:node.type,...binding});
          }
          const v=getSlot(binding.slot);
          return {value:node.type==="bool"?_r13g1_term("ne","bool",v,lit(0)):v,
            defined:binding.availability===undefined?truth:_r13g1_term("ne","bool",getSlot(binding.availability),lit(0))};
        }
        if(!args)return {value:node,defined:truth};
        const values=args.map(a=>a.value),definitions=args.map(a=>a.defined);
        let defined=allDefined(definitions);
        if(node.op==="if")defined=and(definitions[0],chooseBool(values[0],definitions[1],definitions[2]));
        else if(node.op==="and")defined=and(definitions[0],chooseBool(values[0],definitions[1],truth));
        else if(node.op==="or")defined=and(definitions[0],chooseBool(values[0],truth,definitions[1]));
        return {value:{...node,type:node.type==="text"?"int":node.type,args:values},defined};
      })[0];
    }
    const checked=(defined,body)=>defined===truth?body:select(defined,body,unavailable);
    for(const step of steps){
      let body=varS,output={};
      if(step.kind==="let"){
        const expression=rewrite(step.expression),slot=allocate();
        slots.set("local."+step.name,{slot});
        body=checked(expression.defined,setSlot(varS,slot,encode(expression.value)));
        output.value={slot,type:step.expression.type};
      }else if(step.kind==="require"){
        const e=rewrite(step.expression);
        body=checked(e.defined,select(e.value,varS,setSlot(varS,0,lit(1))));
      }else{
        const when=step.when?rewrite(step.when):undefined;
        if(when){output.enabled=allocate();body=setSlot(varS,output.enabled,encode(when.value));}
        const before=body,definitions=[];
        output.fields=getFields(step).map(f=>{
          const e=rewrite(f.expression),slot=allocate();
          definitions.push(e.defined);body=setSlot(body,slot,encode(e.value));return {name:f.name,type:f.expression.type,slot};
        });
        body=checked(allDefined(definitions),body);
        if(when)body=checked(when.defined,select(when.value,body,before));
      }
      outputs.push(output);bodies.push(select(isClear,body,varS));
    }
    // Canonicalized slot identities make equivalent spans share machine
    // code independently of the action's source spelling.
    const key=hashObject({size,bodies});
    let record=records.get(key);
    if(!record){
      const prefix="b"+records.size+"_",helpers=bodies.map((body,i)=>({name:prefix+i,
        parameters:[{name:"s",type:"ints"}],resultType:"ints",requires:[],ensures:[],body}));
      const fn={name:prefix+"run",parameters:[{name:"s",type:"ints"}],resultType:"ints",requires:[],ensures:[],
        body:helpers.reduce((s,h)=>invoke(h.name,s),varS)};
      record={fn,functions:[...helpers,fn],size,run:null};records.set(key,record);entries.push(record);
    }
    plans.set(steps[0],{record,inputs,outputs,steps});planned++;coveredSteps+=steps.length;
  }
  for(const op of model.operations??[])spans(op.steps);
  let modules=0,bytes=0,compiled=0,rejected=0;
  function lower(records){
    if(!records.length)return;
    try{
      const size=Math.max(...records.map(r=>r.size));
      const program=validateNativeProgram({schema:nativeGraphSchema,functions:records.flatMap(r=>r.functions)});
      const code=compileNativeRecordBuffer(program,{fields:[{base:0,stride:8,offset:0,kind:"safe64"}],
        entries:records.map(r=>r.fn.name),minimumRecords:size,maximumRecords:size,relocatable:true,multiRegion:true});
      const memory=new WebAssembly.Memory({initial:Math.max(1,Math.ceil(size*8/65536))});
      const run=new WebAssembly.Instance(new WebAssembly.Module(code.bytes),{env:{memory}}).exports,arena=new BigInt64Array(memory.buffer,0,size);
      for(const r of records){r.run=run[r.fn.name];r.arena=arena;r.regionSize=size;r.program=program;}
      modules++;bytes+=code.bytes.length;compiled+=records.length;
    }catch(error){
      if(records.length===1){rejected++;records[0].reason=error.message;return;}
      const half=records.length>>>1;lower(records.slice(0,half));lower(records.slice(half));
    }
  }
  lower(entries);
  return {plans,stats:{blockSpans:planned,blockSteps:coveredSteps,blockUnique:records.size,blockCompiled:compiled,blockRejected:rejected,blockModules:modules,blockBytes:bytes}};
}
function executeBlock(plan,env,work){
  const {record,inputs,outputs}=plan;
  if(!record.run)return;
  const {arena,run,regionSize}=record;
  arena.fill(0n,0,record.size);
  const atoms=new Map(),texts=[];
  let missing=false;
  try{
    for(const input of inputs){
      const literal=Object.hasOwn(input,"literal");
      if(!literal&&!env.has(input.name)){
        missing=true;
        if(input.availability===undefined){work.blockMissing++;return;}
        continue;
      }
      const v=literal?input.literal:env.get(input.name);
      if(input.type==="int"?(typeof v!=="bigint"||v< -max||v>max):
        input.type==="bool"?typeof v!=="boolean":typeof v!=="string"){
        work.blockDomain++;return;
      }
      if(input.type==="text"){
        if(!atoms.has(v)){texts.push(v);atoms.set(v,BigInt(texts.length));}
        arena[input.slot]=atoms.get(v);
      }else arena[input.slot]=input.type==="bool"?(v?1n:0n):v;
      if(input.availability!==undefined)arena[input.availability]=1n;
    }
    try{run(regionSize,0);}
    catch(error){
      if(!(error instanceof WebAssembly.RuntimeError))throw error;
      work.blockTraps++;return;
    }
    if(arena[0]===2n){work.blockMissing++;return;}
    if(arena[0]!==0n){work.blockRejections++;return;}
    const read=({type,slot})=>{
      const v=arena[slot];
      if(type==="bool")return v!==0n;
      if(type==="text"){
        if(v<=0n||v>BigInt(texts.length))throw Error("Invalid machine text atom");
        return texts[Number(v)-1];
      }
      return v;
    };
    const result=outputs.map(o=>{
      const enabled=o.enabled===undefined||arena[o.enabled]!==0n;
      return {...(o.value?{value:read(o.value)}:{}),enabled,
        ...(enabled&&o.fields?{fields:Object.fromEntries(o.fields.map(f=>[f.name,read(f)]))}:{})};
    });
    work.blockCalls++;work.fusedSteps+=plan.steps.length;if(missing)work.blockLazyMissing++;
    return result;
  }finally{
    // The arena is shared across invocations, not a second state store.
    arena.fill(0n,0,record.size);
  }
}

// --- Merged from src/native-relation-residency.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Bounded two-touch admission of derived point results. Dependencies
// describe observations (including absent rows and empty buckets), not
// a global revision. Reverse subscriptions exist only for resident results.
export const wholeRelation=Symbol("whole relation");

function integer(value,name,minimum=0){
  if(!Number.isSafeInteger(value)||value<minimum)throw new Error("Invalid relation residency "+name);
  return value;
}
export function createRelationMemo(options={}, {adaptive=true}={}){
  const enabled=options!==false;
  if(enabled&&(!options||typeof options!=="object"||Array.isArray(options)))throw new Error("Invalid relation memo options");
  const maxEntries=enabled?integer(options.maxEntries??1024,"maxEntries"):0;
  const maxBytes=enabled?integer(options.maxBytes??4*1024*1024,"maxBytes"):0;
  const idleOperations=enabled?integer(options.idleOperations??4096,"idleOperations",1):1;
  const minWork=enabled?integer(options.minWork??12,"minWork"):0;
  const probationLimit=Math.floor(maxBytes/8);
  const resident=new Map(),probation=new Map(),subscriptions=new Map(),managedGroups=new Map(),managedProjections=new Map(),maintenance=new Map();
  let clock=0,bytes=0,probationBytes=0;
  const counters={hits:0,misses:0,admissions:0,invalidations:0,evictions:0,expired:0,rejected:0,incrementalUpdates:0,incrementalFallbacks:0,adaptiveSuspensions:0,adaptiveSkippedRoots:0,maintenanceWork:0,resourceEvictions:0};
  const chargeKey=key=>typeof key==="string"?2*key.length:0;
  function forget(key,reason){
    const record=resident.get(key);
    if(!record)return;
    resident.delete(key);bytes-=record.bytes;
    if(record.managed){
      const group=managedGroups.get(record.relation);
      group.delete(record.id);managedProjections.delete(record.relation);
      if(!group.size){managedGroups.delete(record.relation);maintenance.delete(record.relation);}
    }
    for(const [owner,keys] of record.dependencies){
      const watched=subscriptions.get(owner);
      for(const id of keys){
        const set=watched.get(id);
        set.delete(key);
        if(!set.size)watched.delete(id);
      }
      if(!watched.size)subscriptions.delete(owner);
    }
    if(reason)counters[reason]++;
    // An invalidation discards the value, not evidence of repeated demand.
    // Keep only a small probation key so its next computation can readmit.
    if(reason==="invalidations")rememberProbation(key);
  }
  function forgetProbation(key){
    const record=probation.get(key);
    if(record){probation.delete(key);probationBytes-=record.bytes;}
  }
  function rememberProbation(key){
    const size=96+chargeKey(key);
    if(size>probationLimit)return;
    forgetProbation(key);probation.set(key,{last:clock,bytes:size});probationBytes+=size;
    while(probation.size>maxEntries||probationBytes>probationLimit)forgetProbation(probation.keys().next().value);
  }
  function expire(map,remove){
    for(const [key,record] of map){
      if(clock-record.last<=idleOperations)break;
      remove(key);
    }
  }
  function advance(){
    if(!maxEntries||!maxBytes)return;
    clock++;
    expire(resident,key=>forget(key,"expired"));
    expire(probation,forgetProbation);
  }
  function trace(){
    const dependencies=new Map();
    let used=0,overflow=false;
    return {
      get dependencies(){return dependencies;},get bytes(){return used;},get overflow(){return overflow;},
      observe(owner,key){
        if(overflow)return;
        let keys=dependencies.get(owner);
        if(keys?.has(key))return;
        used+=128+chargeKey(key);
        if(used>maxBytes){
          overflow=true;dependencies.clear();return;
        }
        if(!keys){keys=new Set();dependencies.set(owner,keys);}
        keys.add(key);
      }
    };
  }
  function admitMaintenance(relation,cost){
    if(!adaptive)return undefined;
    const benefit=Math.max(32,cost);
    let state=maintenance.get(relation);
    if(!state){state={credit:0,scale:benefit,cap:4*benefit};maintenance.set(relation,state);}
    // Refine the cost estimate only on measured computations. A hit
    // uses its already observed cost and needs no estimation or lookup.
    state.scale=Math.max(32,Math.ceil((3*state.scale+benefit)/4));
    state.cap=4*Math.max(state.scale,benefit);
    state.credit=Math.min(state.cap,state.credit+benefit);
    return state;
  }
  function maintenanceCredit(relation){
    return adaptive?(maintenance.get(relation)?.credit??0):Infinity;
  }
  function begin(relation,id,managed=false){
    if(!maxEntries||!maxBytes)return undefined;
    const key=relation+"\0"+id,existing=resident.get(key);
    if(existing){
      counters.hits++;resident.delete(key);existing.last=clock;resident.set(key,existing);
      if(existing.maintenance){
        const state=existing.maintenance;
        state.credit=Math.min(state.cap,state.credit+existing.benefit);
      }
      return {hit:true,value:existing.value};
    }
    counters.misses++;
    const repeated=probation.has(key);
    return {key,relation,id,managed,repeated,trace:repeated&&!managed?trace():undefined};
  }
  function rowBytes(entry){
    if(!entry)return 32;
    let bytes=96;
    for(const [key,value] of Object.entries(entry.row)){
      bytes+=64+chargeKey(key);
      if(typeof value==="string")bytes+=chargeKey(value);
      else if(typeof value==="bigint")bytes+=Math.ceil(value.toString(2).length/8);
    }
    if(typeof entry.members==="bigint")bytes+=Math.ceil(entry.members.toString(2).length/8);
    // Extrema retain ordered multiplicities, not just their visible scalar.
    // Charge their complete logical size even when immutable blocks share.
    return bytes+(entry.extremaBytes??0);
  }
  function finish(ticket,value,work){
    if(!ticket||ticket.hit)return;
    const {key,relation,id,managed,repeated,trace}=ticket;
    // Index construction is not counted as repeatable point evaluation.
    const avoided=work.derivedLookups+work.bucketLookups+2*work.groupRows+3*work.joinPairs;
    if(avoided<minWork){forgetProbation(key);return;}
    if(!repeated){
      rememberProbation(key);return;
    }
    forgetProbation(key);
    const size=192+chargeKey(key)+rowBytes(value)+(managed?128:trace.bytes);
    if(trace?.overflow||size>maxBytes){counters.rejected++;return;}
    while(resident.size>=maxEntries||bytes+size>maxBytes)forget(resident.keys().next().value,"evictions");
    const dependencies=trace?.dependencies??new Map();
    const state=managed?admitMaintenance(relation,avoided):undefined;
    resident.set(key,{relation,id,managed,value,dependencies,last:clock,bytes:size,
      maintenance:state,benefit:Math.max(32,avoided)});bytes+=size;
    if(managed){
      if(!managedGroups.has(relation))managedGroups.set(relation,new Map());
      managedGroups.get(relation).set(id,key);managedProjections.delete(relation);
    }
    for(const [owner,keys] of dependencies){
      if(!subscriptions.has(owner))subscriptions.set(owner,new Map());
      const watched=subscriptions.get(owner);
      for(const id of keys){
        if(!watched.has(id))watched.set(id,new Set());
        watched.get(id).add(key);
      }
    }
    counters.admissions++;
  }
  // A shared equality holds over the entire current demand set. Cache only
  // this compact projection, not a second set of group identities. Dropping
  // or admitting any managed key invalidates the projection immediately.
  function managedProjection(relation){
    if(managedProjections.has(relation))return managedProjections.get(relation);
    let first,positions;
    for(const id of managedGroups.get(relation)?.keys()??[]){
      const values=JSON.parse(id);
      if(!first){first=values;positions=values.map((_,i)=>i);}
      else positions=positions.filter(i=>first[i]===values[i]);
      if(!positions.length)break;
    }
    const result=positions?.length?{positions,values:positions.map(i=>first[i])}:null;
    managedProjections.set(relation,result);return result;
  }
  function managedEntry(relation,id){
    const key=managedGroups.get(relation)?.get(id);
    return key===undefined?undefined:{key,value:resident.get(key).value};
  }
  function stageManagedFallback(relation,out){
    for(const key of managedGroups.get(relation)?.values()??[])out.add(key);
  }
  function publishManaged(patches,fallbacks,policy){
    // Policy is staged together with the exact transaction. Suspended
    // roots retain no outdated result. Keep only their bounded probation
    // keys: the next actual computation can readmit with fresh credit,
    // never with the spent balance of the previous write phase.
    if(policy){
      counters.adaptiveSkippedRoots+=policy.skipped;
      for(const [name,spent] of policy.charges){
        counters.maintenanceWork+=spent;
        const state=maintenance.get(name);
        if(state)state.credit=Math.max(0,state.credit-spent);
      }
      for(const name of policy.suspended){
        counters.adaptiveSuspensions++;
        const keys=[...managedGroups.get(name)?.values()??[]];
        for(const key of keys)forget(key,"invalidations");
      }
    }
    for(const key of fallbacks){
      if(resident.has(key)){forget(key,"invalidations");counters.incrementalFallbacks++;}
    }
    for(const [key,value] of patches){
      const old=resident.get(key);
      if(!old?.managed)continue;
      const size=192+chargeKey(key)+rowBytes(value)+128;
      if(bytes-old.bytes+size>maxBytes){
        forget(key,"invalidations");counters.incrementalFallbacks++;continue;
      }
      bytes+=size-old.bytes;old.bytes=size;old.value=value;
      counters.incrementalUpdates++;
    }
  }
  const estimatedBytes=()=>bytes+probationBytes;
  function reclaim(target){
    while(estimatedBytes()>target&&probation.size)forgetProbation(probation.keys().next().value);
    while(estimatedBytes()>target&&resident.size)forget(resident.keys().next().value,"resourceEvictions");
    return estimatedBytes();
  }
  function collect(owner,id,out){
    for(const key of subscriptions.get(owner)?.get(id)??[])out.add(key);
  }
  function invalidate(keys){for(const key of keys)forget(key,"invalidations");}
  function discardRelation(relation){
    for(const [key,record] of resident)if(record.relation===relation)forget(key);
    const prefix=relation+"\0";
    for(const key of probation.keys())if(key.startsWith(prefix))forgetProbation(key);
  }
  return Object.freeze({advance,begin,finish,collect,invalidate,discardRelation,estimatedBytes,reclaim,
    hasManaged:()=>managedGroups.size>0,managedRelations:()=>managedGroups.keys(),managedProjection,managedEntry,stageManagedFallback,publishManaged,maintenanceCredit,
    watches:owner=>subscriptions.has(owner),
    stats:()=>({enabled:!!(maxEntries&&maxBytes),entries:resident.size,estimatedBytes:bytes,probation:probation.size,
      probationEstimatedBytes:probationBytes,managedGroups:managedGroups.size,managedEntries:[...managedGroups.values()].reduce((n,g)=>n+g.size,0),adaptive,maintenanceCredit:[...maintenance.values()].reduce((n,m)=>n+m.credit,0),maxEntries,maxBytes,idleOperations,minWork,...counters})});
}

// --- Merged from src/native-row-table.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// One primary row table, with a compact physical projection for larger
// relations. The key directory is the primary access, not an extra index.
// No retained row objects coexist with packed pages. Readers obtain
// detached mathematical rows; the durable journal still sees the same
// typed values and key insertion order.


let kernel;
function rowKernel(){
  if(!kernel){
    const memory=new WebAssembly.Memory({initial:1}),module=storageSharedSlotKernelModule(),
      run=new WebAssembly.Instance(storageSlotKernelModule(),{env:{memory}}).exports;
    kernel={module,run};
  }
  return kernel;
}
const S32_MIN=-2147483648n,S32_MAX=2147483647n,S64_MIN=-(1n<<63n),S64_MAX=(1n<<63n)-1n;
const _r14_1_fail=m=>{throw Error("GS row table: "+m);};
const publicationPlans=new WeakMap(),rootCatalogs=new WeakMap();

// The catalog is the only committed generation and root-bank selector
// for all tables sharing a physical memory domain. Host root objects
// remain adapters for page/radix structures, not a second version index.
function rootCatalogFor(domain){
  let catalog=rootCatalogs.get(domain);
  if(catalog)return catalog;
  const memory=new WebAssembly.Memory({initial:1}),
    run=new WebAssembly.Instance(storageSlotKernelModule(),{env:{memory}}).exports;
  let words=new Uint32Array(memory.buffer),busy=false;
  const base=slot=>4+4*slot;
  function ensure(length){
    if(length>words.length){
      memory.grow(Math.ceil((length-words.length)*4/65536));
      words=new Uint32Array(memory.buffer);
    }
  }
  function register(){
    if(busy)_r14_1_fail("reentrant root catalog publication");
    const slot=words[0],length=base(slot+1);
    ensure(length);
    if(run["row_root_register$word"](length,0)!==1||words[1]!==1||words[0]!==slot+1)
      _r14_1_fail("invalid root registration receipt");
    return slot;
  }
  function stamp(slot){
    const at=base(slot);return [words[at],words[at+1],words[at+2]];
  }
  function matches(slot,expected){
    const at=base(slot);
    return words[at]===expected[0]&&words[at+1]===expected[1]&&words[at+2]===expected[2];
  }
  function prepare(plans){
    if(busy)_r14_1_fail("reentrant root catalog publication");
    const ordered=plans.slice().sort((a,b)=>a.slot-b.slot),
      length=base(words[0]),count=ordered.length,patchLength=5*count;
    ensure(length+patchLength);
    const patch=words.subarray(length,length+patchLength);
    busy=true;
    try{
      for(let i=0;i<count;i++){
        const {slot,expected,nextBank}=ordered[i],at=5*i;
        patch[at]=slot;patch[at+1]=expected[0];patch[at+2]=expected[1];
        patch[at+3]=expected[2];patch[at+4]=nextBank;
      }
      if(run["row_root_ready$word"](length,0,patchLength,length*4,count)!==1)
        _r14_1_fail("invalid root publication generation");
    }catch(error){patch.fill(0);busy=false;throw error;}
    let installed=false;
    return {
      publish(){
        if(installed)_r14_1_fail("root catalog publication already consumed");
        if(run["row_root_publish$word"](length,0,patchLength,length*4,count)!==1||words[1]!==1)
          _r14_1_fail("invalid root publication receipt");
        installed=true;
      },
      close(){patch.fill(0);busy=false;}
    };
  }
  catalog=Object.freeze({register,stamp,matches,prepare,
    bank:slot=>words[base(slot)+2],
    stats:()=>({tables:words[0],catalogBytes:base(words[0])*4,reservedBytes:memory.buffer.byteLength})
  });
  rootCatalogs.set(domain,catalog);return catalog;
}
export function nativeRowRootStats(memory){
  return rootCatalogs.get(memory)?.stats()??{tables:0,catalogBytes:0,reservedBytes:0};
}

// A batch is admitted and locked before the durable callback. Every
// installation consumes prepared data only; no old physical extent
// retires until every table's new root has been installed.
export function publishNativeRowTables(publications,beforeInstall){
  const plans=[],tables=new Set(),groups=new Map();
  // Finish consuming the input before checking any source root.
  // A custom iterable cannot invalidate an already checked plan.
  const batch=Array.from(publications);
  for(const publish of batch){
    const plan=publicationPlans.get(publish);
    if(!plan)_r14_1_fail("unknown primary publication");
    if(tables.has(plan.table))_r14_1_fail("duplicate primary table publication");
    plan.check();
    plans.push(plan);tables.add(plan.table);
    let group=groups.get(plan.catalog);
    if(!group){group=[];groups.set(plan.catalog,group);}
    group.push(plan);
  }
  const prepared=[];
  let locked=0,installing=false;
  try{
    for(const plan of plans){plan.lock();locked++;}
    // Admission and workspace growth precede the durable boundary.
    // Each domain publishes all its root generations in one GS call.
    for(const [catalog,group] of groups)prepared.push(catalog.prepare(group));
    beforeInstall?.();
    installing=true;
    for(const plan of plans)plan.install();
    for(const batch of prepared)batch.publish();
    for(const plan of plans)plan.retire();
  }catch(error){
    // A refusal at the durable boundary leaves all committed roots
    // untouched. Reclaim the selected candidates deterministically.
    if(!installing)for(let i=0;i<locked;i++)plans[i].abort();
    throw error;
  }finally{
    for(const batch of prepared)batch.close();
    for(let i=0;i<locked;i++)plans[i].unlock();
  }
}
// The logical page address resolves through an owned resident block
// into its actual segment and header offset. Only one sparse host
// block reference remains per 32 logical pages. Availability is a
// second bitplane of that same record, not a separate hosted set.
function createResidentPageCatalog(memory,capacity,headerWords){
  const blocks=new Map(),width=32;
  const blockOf=id=>Math.floor(id/width),slotOf=id=>id%width;
  function get(id){
    const record=blocks.get(blockOf(id)),slot=slotOf(id),at=2+2*slot;
    if(!record||at>=record.length||!record[at])return undefined;
    return memory.resolve(record[at],record[at+1],Uint32Array,headerWords);
  }
  function has(id){
    const record=blocks.get(blockOf(id)),at=2+2*slotOf(id);
    return !!record&&at<record.length&&record[at]!==0;
  }
  function* coordinates(lane){
    for(const [block,record] of blocks){
      let bits=record[lane];
      while(bits){
        const bit=bits&-bits;
        yield block*width+31-Math.clz32(bit);
        bits=(bits&(bits-1))>>>0;
      }
    }
  }
  function* values(){for(const id of coordinates(0))yield get(id);}
  function prepare(pagePatches,scope){
    const grouped=new Map();
    let released=0;
    for(const [id,{page,live}] of pagePatches){
      const block=blockOf(id),slot=slotOf(id),at=2+2*slot,old=blocks.get(block),
        before=old?.[at]??0,beforeOffset=old?.[at+1]??0,
        partial=live>0&&live<capacity;
      let segment=0,offset=0;
      if(live)[segment,offset]=memory.coordinate(page.mask);
      else if(before)released++;
      if(before===segment&&beforeOffset===offset&&Boolean((old?.[1]??0)&(1<<slot))===partial)continue;
      let patch=grouped.get(block);
      if(!patch){patch=[];grouped.set(block,patch);}
      patch.push(slot,segment,offset,Number(partial));
    }
    const replacements=[];
    for(const [block,patch] of grouped)replacements.push([block,projectStorageCoordinates(scope,blocks.get(block),patch)]);
    return {released,publish(){
      for(const [block,record] of replacements){if(record)blocks.set(block,record);else blocks.delete(block);}
    }};
  }
  function retire(scope){
    for(const record of blocks.values())scope.drop(record);
    return ()=>blocks.clear();
  }
  function storage(){
    let bytes=0;
    for(const record of blocks.values())bytes+=record.byteLength;
    return {pageCatalogBytes:bytes,pageCatalogBlocks:blocks.size};
  }
  return Object.freeze({get,has,values,available:()=>coordinates(1),prepare,retire,storage,
    get size(){let count=0;for(const record of blocks.values()){let bits=record[0];while(bits){count++;bits=(bits&(bits-1))>>>0;}}return count;}});
}

// Compact variable columns share one GS-built sparse offset directory.
// Text uses exact UTF-16 code units; wide integers use the existing
// signed-magnitude base-65536 convention. No retained host strings
// or arbitrary-width integer maps are needed for committed pages.
function popcount(word){
  const a=word-((word>>>1)&0x55555555),b=(a&0x33333333)+((a>>>2)&0x33333333);
  return (Math.imul((b+(b>>>4))&0x0f0f0f0f,0x01010101)>>>24)&63;
}
function variableOrdinal(column,slot){
  if(!column)return -1;
  const word=slot>>>5,bit=1<<(slot&31),mask=column[word];
  if(!(mask&bit))return -1;
  let rank=popcount(mask&(bit-1));
  for(let i=0;i<word;i++)rank+=popcount(column[i]);
  return rank;
}
function variableUnits(column,slot){
  const i=variableOrdinal(column,slot);
  if(i<0)return undefined;
  const start=column[5+i],end=column[6+i],base=column.byteOffset+4*(6+column[4]);
  return new Uint16Array(column.buffer,base+2*start,end-start);
}
function packVariable(scope,values){
  let count=0,total=0;
  for(const value of values)if(value!==undefined){count++;total+=value.length;}
  const column=scope.allocate(Uint32Array,6+count+Math.ceil(total/2)),
    units=new Uint16Array(column.buffer,column.byteOffset+4*(6+count),total);
  let i=0,at=0;
  for(let slot=0;slot<values.length;slot++){
    const value=values[slot];
    if(value===undefined)continue;
    column[slot>>>5]|=1<<(slot&31);column[5+i++]=value.length;
    if(typeof value==="string")for(let j=0;j<value.length;j++)units[at+j]=value.charCodeAt(j);
    else units.set(value,at);
    at+=value.length;
  }
  column[4]=count;
  const binding=scope.bind(column,storageSharedSlotKernelModule());
  if(binding.run["row_variable_build$word"](column.length,binding.base)!==1||column[5+count]!==total)
    _r14_1_fail("invalid variable column offset receipt");
  return column;
}
function textAt(column,slot){
  const units=variableUnits(column,slot);
  if(units===undefined)return undefined;
  let result="";
  for(let i=0;i<units.length;i+=8192)result+=String.fromCharCode(...units.subarray(i,i+8192));
  return result;
}
function textEquals(column,slot,value){
  const units=variableUnits(column,slot);
  if(units===undefined||value===undefined)return units===undefined&&value===undefined;
  if(units.length!==value.length)return false;
  for(let i=0;i<units.length;i++)if(units[i]!==value.charCodeAt(i))return false;
  return true;
}
function packText(scope,column,edits,capacity){
  return packVariable(scope,Array.from({length:capacity},(_,i)=>edits.has(i)?edits.get(i):variableUnits(column,i)));
}
function spillAt(spill,slot){
  if(!spill)return undefined;
  if(spill instanceof Map)return spill.get(slot);
  const units=variableUnits(spill,slot);
  if(!units)return undefined;
  let value=0n;
  for(let i=units.length-1;i>0;i--)value=(value<<16n)|BigInt(units[i]);
  return units[0]?-value:value;
}
function copySpill(spill,capacity){
  if(!spill)return undefined;
  if(spill instanceof Map)return new Map(spill);
  const result=new Map();
  for(let i=0;i<capacity;i++){
    const value=spillAt(spill,i);if(value!==undefined)result.set(i,value);
  }
  return result;
}
function packSpill(scope,spill,capacity){
  const values=Array(capacity);
  for(const [slot,original] of spill){
    let value=original<0n?-original:original;
    const units=[original<0n?1:0];
    while(value){units.push(Number(value&65535n));value>>=16n;}
    values[slot]=units;
  }
  return packVariable(scope,values);
}
function integerColumn(scope,capacity){return {data:scope.allocate(Int32Array,capacity),spill:undefined};}
function integerAt(column,slot){
  return spillAt(column.spill,slot)??(column.data instanceof Int32Array?BigInt(column.data[slot]):column.data[slot]);
}
function integerWrite(scope,column,slot,value){
  if(value<S64_MIN||value>S64_MAX){
    (column.spill??=new Map()).set(slot,value);
    column.data[slot]=column.data instanceof Int32Array?0:0n;
  }else{
    if(column.spill?.delete(slot)&&!column.spill.size)column.spill=undefined;
    if(column.data instanceof Int32Array&&(value<S32_MIN||value>S32_MAX)){
      const old=column.data,next=scope.allocate(BigInt64Array,old.length);
      for(let i=0;i<old.length;i++)next[i]=BigInt(old[i]);
      column.data=next;scope.drop(old);
    }
    column.data[slot]=column.data instanceof Int32Array?Number(value):value;
  }
}
export function createNativeRowTable(fields,entries,{mode="auto",expectedRows=0,name,key,memory=createStorageMemory()}={}){
  if(!["auto","objects","packed"].includes(mode))_r14_1_fail("unknown storage projection");
  const machine=rowKernel(),{run}=machine,capacity=Number(run.row_page_slots()),wordBits=Number(run.row_page_word_bits()),words=capacity/wordBits;
  const layout=fields.map(f=>({name:f.name,type:f.type}));
  if(!layout.every(f=>["int","bool","text"].includes(f.type)))_r14_1_fail("invalid scalar row layout");
  const fieldSlots=new Map(layout.map((f,i)=>[f.name,i])),projections=new WeakMap();
  const makeProjection=indices=>({indices,names:indices.map(i=>layout[i].name),
    template:Object.fromEntries(indices.map(i=>[layout[i].name,undefined]))});
  const fullProjection=makeProjection(layout.map((_,i)=>i));
  function projection(names){
    if(!names)return fullProjection;
    let p=projections.get(names);
    if(!p){
      const indices=names.map(name=>fieldSlots.get(name));
      if(indices.some(i=>i===undefined))_r14_1_fail("unknown projected row field");
      p=makeProjection(indices);projections.set(names,p);
    }
    return p;
  }
  const catalog=rootCatalogFor(memory),banks=[undefined,undefined,undefined],candidates=new Set(),
    headerWords=words+1+3*layout.length;
  const releaseView=memory.release;
  let slot,busy=false;
  const current=()=>banks[catalog.bank(slot)];
  const stamp=()=>catalog.stamp(slot),matches=expected=>catalog.matches(slot,expected);
  // A transaction owns only fresh extents until publication. Retirement
  // belongs to the previous root and is applied only after installation.
  function physicalKey(view){return memory.identity(view);}
  function makeScope(){
    const created=new Map(),retired=new Map(),released=new Set();
    return {get created(){return new Set(created.values());},
      allocate(Type,n,source){const view=memory.allocate(Type,n,source);created.set(physicalKey(view),view);return view;},
      bind:(view,module,workspaceWords)=>memory.bind(view,module,workspaceWords),
      coordinate:memory.coordinate,resolve:memory.resolve,resolveVariable:memory.resolveVariable,resolveNode:memory.resolveNode,
      drop(view){
        const id=physicalKey(view);
        if(released.has(id)||retired.has(id))return;
        const fresh=created.get(id);
        if(fresh){created.delete(id);releaseView(fresh);released.add(id);}
        else retired.set(id,view);
      },
      abort(){for(const [id,view] of created){releaseView(view);released.add(id);}created.clear();retired.clear();},
      commit(){for(const [id,view] of retired){if(!released.has(id)){releaseView(view);released.add(id);}}created.clear();retired.clear();}
    };
  }
  function buffers(page){
    if(!page)return [];
    const result=[],seen=new Set(),add=view=>{
      if(!view)return;
      const id=physicalKey(view);
      if(!seen.has(id)){seen.add(id);result.push(view);}
    };
    add(page instanceof Uint32Array?page:page.mask);
    for(let i=0;i<layout.length;i++){
      const column=columnAt(page,i);
      if(!column)continue;
      if(layout[i].type==="int"){
        add(column.data);
        if(column.spill instanceof Uint32Array)add(column.spill);
        if(column.bundle)add(column.bundle);
      }else add(column);
    }
    return result;
  }
  function retireCandidate(candidate,status){
    candidates.delete(candidate);
    candidate.scope.abort();candidate.publication=undefined;candidate.status=status;
  }
  // The relation engine explicitly discards refused candidates. This
  // fallback also releases abandoned public table capabilities.
  const abandoned=new FinalizationRegistry(candidate=>{
    if(candidate.status==="pending")retireCandidate(candidate,"consumed");
  });
  const keyColumns=key?.map(name=>fieldSlots.get(name)),
    keyColumn=keyColumns?.length===1?keyColumns[0]:undefined,
    integerKey=keyColumn!==undefined&&layout[keyColumn].type==="int";
  const newState=()=>{
    const state={pages:createResidentPageCatalog(memory,capacity,headerWords),nextPage:0};
    state.directory=integerKey?createNativeIntegerDirectory(address=>{
      const column=columnAt(state.pages.get(pageAddress(address)),keyColumn),slot=address%capacity;
      // The exact canonical decimal is identical for the packed number
      // and its mathematical integer; avoid allocating an intermediate
      // BigInt merely to serialize a narrow key.
      return '["'+String(spillAt(column.spill,slot)??column.data[slot])+'"]';
    }):keyColumns?.length?createNativeTupleDirectory(address=>{
      const page=state.pages.get(pageAddress(address)),slot=address%capacity;
      return JSON.stringify(keyColumns.map(i=>{
        const col=columnAt(page,i),type=layout[i].type;
        if(type==="int")return String(spillAt(col.spill,slot)??col.data[slot]);
        return readCell(page,i,slot);
      }));
    },{memory}):new Map();
    return state;
  };
  const stats={publishedBatches:0,copiedPages:0,copiedColumns:0,allocatedPages:0,releasedPages:0,promotions:0,slotClaims:0,slotReleases:0,
    compactions:0,compactedRows:0,initialPageMasks:0,claimMachineCalls:0,releaseMachineCalls:0,combinedOwnershipCalls:0,bitMachineCalls:0,bitPatchCells:0,scalarPatchCells:0,discardedPageEdits:0};
  const slotAddress=(page,slot)=>page*capacity+slot;
  const pageAddress=address=>Math.floor(address/capacity);
  const bitIndex=slot=>slot%wordBits,wordIndex=slot=>Math.floor(slot/wordBits);
  const bitAt=(column,slot)=>!!((column[wordIndex(slot)]>>>bitIndex(slot))&1);
  // Net bit patches are prepared per physical column, not published
  // bit by bit. The machine consumes two disjoint four-word masks.
  function applyBits(column,patch){
    const binding=memory.bind(column,machine.module);
    try{
      binding.patch.set(patch);
      if(binding.run.row_page_bits_project(words,binding.base,8,0)!==1)_r14_1_fail("invalid resident bit patch receipt");
    }finally{binding.patch.fill(0);}
  }
  function prefix(column,n){
    const binding=memory.bind(column,machine.module);
    if(binding.run["row_page_prefix_counted$word"](column.length,binding.base,n)!==1||column[4]!==n)_r14_1_fail("invalid resident prefix");
  }
  function makePage(scope,id){
    return {id,mask:scope.allocate(Uint32Array,headerWords),columns:layout.map(f=>f.type==="int"?integerColumn(scope,capacity):
      f.type==="bool"?scope.allocate(Uint32Array,words):undefined)};
  }
  function columnAt(page,i){
    if(!(page instanceof Uint32Array))return page.columns[i];
    const at=words+1+3*i,tag=page[at],domain=page[at+1],offset=page[at+2];
    if(tag===3)return memory.resolve(domain,offset,Uint32Array,words);
    if(tag===4)return memory.resolveVariable(domain,offset);
    if(tag===5||tag===6){
      const bundle=memory.resolve(domain,offset,Uint32Array,6);
      return {bundle,data:memory.resolve(bundle[2],bundle[3],tag===5?Int32Array:BigInt64Array,capacity),
        spill:memory.resolveVariable(bundle[4],bundle[5])};
    }
    return {data:memory.resolve(domain,offset,tag===1?Int32Array:BigInt64Array,capacity),spill:undefined};
  }
  function describePage(scope,page){
    // Finalize auxiliary extents before borrowing segment scratch.
    for(let i=0;i<layout.length;i++){
      const column=page.columns[i],type=layout[i].type;
      if(type==="text"&&!column)page.columns[i]=packVariable(scope,[]);
      else if(type==="int"&&column.spill instanceof Map){
        column.spill=packSpill(scope,column.spill,capacity);
        const [ds,dp]=scope.coordinate(column.data),[ss,sp]=scope.coordinate(column.spill);
        column.bundle=projectStorageCoordinates(scope,undefined,[0,ds,dp,0,1,ss,sp,0]);
 
      }
    }
    const mask=page.mask,binding=scope.bind(mask,machine.module,128),area=binding.workspace??binding.patch,
      limit=Math.floor(Math.min(area.length,128)/3);
    let first=0,count=0;
    function flush(){
      if(!count)return;
      if(binding.run["row_page_columns_patch$word"](mask.length,binding.base,Math.max(4,3*count),area.byteOffset,first,count)!==1)
        _r14_1_fail("invalid physical column descriptor receipt");
      for(let j=0;j<3*count;j++)if(mask[words+1+3*first+j]!==area[j])_r14_1_fail("inconsistent physical column descriptor");
      first+=count;count=0;
    }
    try{
      for(let i=0;i<layout.length;i++){
        const column=page.columns[i],type=layout[i].type,at=3*count;
        const data=type==="int"?(column.bundle??column.data):column,
          tag=type==="text"?4:type==="bool"?3:(column.bundle?4:0)+(column.data instanceof Int32Array?1:2),
          [segment,offset]=scope.coordinate(data);
        area[at]=tag;area[at+1]=segment;area[at+2]=offset;
        if(++count===limit)flush();
      }
      flush();
    }finally{area.fill(0);}
  }
  function readCell(page,i,slot){
    const column=columnAt(page,i),type=layout[i].type;
    return type==="int"?integerAt(column,slot):type==="bool"?bitAt(column,slot):textAt(column,slot);
  }
  function readPageEntry(page,slot,p=fullProjection){
    const row={...p.template};
    for(let i=0;i<p.indices.length;i++)row[p.names[i]]=readCell(page,p.indices[i],slot);
    return {row};
  }
  function readEntry(state,address,p){
    return readPageEntry(state.pages.get(pageAddress(address)),address%capacity,p);
  }
  function projectedKey(state,address,indices){
    const page=state.pages.get(pageAddress(address)),slot=address%capacity;
    return JSON.stringify(indices.map(i=>{
      const value=readCell(page,i,slot);
      return typeof value==="bigint"?String(value):value;
    }));
  }
  function* physicalRanges(state){
    if(state.directory.ranges){yield* state.directory.ranges();return;}
    let start,count=0,block;
    for(const address of state.directory.values()){
      const nextBlock=pageAddress(address);
      if(count&&address===start+count&&nextBlock===block)count++;
      else{
        if(count)yield [start,count];
        start=address;count=1;block=nextBlock;
      }
    }
    if(count)yield [start,count];
  }
  function packedGet(state,key,p){
    const address=state.directory.get(key);
    return address===undefined?undefined:readEntry(state,address,p);
  }
  function* ownedIterator(source,expected=stamp()){
    const iterator=source[Symbol.iterator]();
    try{
      for(;;){
        if(!matches(expected))_r14_1_fail("expired primary page iterator");
        const next=iterator.next();
        if(next.done)return;
        yield next.value;
      }
    }finally{iterator.return?.();}
  }
  function* packedEntries(state,p){
    for(const [key,address] of ownedIterator(state.directory))yield [key,readEntry(state,address,p)];
  }
  // Stage at page/column granularity, before the durable callback.
  // Directory updates preserve insertion order; a touched page owns
  // only modified columns, retaining all unchanged immutable arrays.
  // The committed state is never mutated during preparation.
  function stage(scope,state,changes,{initial=false,compact=false}={}){
    const pagePatches=new Map(),directoryPatches=new Map(),localAvailable=new Set();
    const available=state.pages.available();
    let nextPage=state.nextPage,initialPage;
    const work={copiedPages:0,copiedColumns:0,allocatedPages:0,releasedPages:0,slotClaims:0,slotReleases:0,initialPageMasks:0,claimMachineCalls:0,releaseMachineCalls:0,combinedOwnershipCalls:0,bitMachineCalls:0,bitPatchCells:0,scalarPatchCells:0,discardedPageEdits:0};
    function touch(id){
      let p=pagePatches.get(id);
      if(p)return p;
      const mask=state.pages.get(id);
      if(!mask)_r14_1_fail("missing primary page");
      p={page:{id,mask,columns:layout.map((_,i)=>columnAt(mask,i))},live:mask[4],maskWritable:false,fresh:false};
      pagePatches.set(id,p);work.copiedPages++;
      return p;
    }
    function ownMask(p){
      if(!p.maskWritable){p.page.mask=scope.allocate(Uint32Array,headerWords,p.page.mask);p.maskWritable=true;}
      return p.page.mask;
    }
    function ownColumn(p,i){
      if(!p.fresh){
        const col=p.page.columns[i];
        p.page.columns[i]=layout[i].type==="int"?{data:scope.allocate(col.data.constructor,capacity,col.data),spill:copySpill(col.spill,capacity)}:
          scope.allocate(Uint32Array,words,col);
        work.copiedColumns++;p.descriptorDirty=true;
      }
      return p.page.columns[i];
    }
    function stageRow(p,slot,row){
      const rows=p.rowEdits??=Array(capacity);
      if(!p.fresh&&rows[slot]===undefined)(p.editedSlots??=[]).push(slot);
      rows[slot]=row;
    }
    // The kernel owns admission and the final occupancy/count receipt.
    // The host's pending count is only a dispatch hint while collecting
    // net edits; it must agree before a candidate page can be published.
    function transition(p,n,consume){
      const count=p.live+n,mask=ownMask(p),binding=memory.bind(mask,machine.module),patch=binding.patch;
      try{
        patch.fill(0,0,words);
        if(p.releasePatch)patch.set(p.releasePatch);
        if(n)for(let w=0;w<words;w++)patch[words+w]=mask[w];
        if(binding.run["row_page_transition_resident$word"](mask.length,binding.base,words,0,n)!==1||
          mask[4]!==count)_r14_1_fail("inconsistent primary page ownership transition");
        p.live=mask[4];
        if(n){
          // The machine selected these slots. Project the exact set
          // difference in canonical ascending order, without another
          // free-slot search or a variable-length receipt buffer.
          let i=0;
          for(let w=0;w<words;w++){
            let bits=(mask[w]&~(patch[words+w]&~patch[w]))>>>0;
            while(bits){
              const bit=bits&-bits;
              consume(w*wordBits+31-Math.clz32(bit),i++);
              bits=(bits&(bits-1))>>>0;
            }
          }
          if(i!==n)_r14_1_fail("inconsistent batch free slots");
        }
        if(p.releasePatch){work.releaseMachineCalls++;if(n)work.combinedOwnershipCalls++;delete p.releasePatch;}
      }finally{patch.fill(0);}
    }
    function flushReleases(p){
      if(!p.releasePatch)return;
      if(p.live)transition(p,0);
      else delete p.releasePatch;
    }
    function allocatePage(){
      const id=nextPage++;
      if(!Number.isSafeInteger(slotAddress(id,capacity-1)))_r14_1_fail("unrepresentable primary page address");
      const p={page:makePage(scope,id),live:0,maskWritable:true,fresh:true};
      pagePatches.set(id,p);work.allocatedPages++;
      return p;
    }
    function freePage(){
      for(const id of localAvailable){
        const p=pagePatches.get(id);
        if(p.live<capacity)return p;
        localAvailable.delete(id);
      }
      for(let next=available.next();!next.done;next=available.next()){
        const id=next.value,p=pagePatches.get(id);
        if((p?.live??state.pages.get(id)[4])<capacity)return p??touch(id);
      }
      return allocatePage();
    }
    function claimInitial(){
      if(!initialPage||initialPage.live===capacity)initialPage=allocatePage();
      const slot=initialPage.live++;work.slotClaims++;
      return {p:initialPage,slot};
    }
    function release(p,slot){
      const w=wordIndex(slot),bit=1<<bitIndex(slot);
      if(!bitAt(p.page.mask,slot)||p.releasePatch&&(p.releasePatch[w]&bit))_r14_1_fail("releasing an absent primary slot");
      (p.releasePatch??=new Uint32Array(4))[w]|=bit;
      stageRow(p,slot,null);
      p.live--;work.slotReleases++;localAvailable.add(p.page.id);
    }
    // Coalesce consecutive insertions without crossing another net
    // edit. A batch selects exactly the slots repeated claims would
    // select, in the same order and on the same candidate page.
    const pending=[];
    let pendingPage;
    function insert(p,slot,key,entry){
      stageRow(p,slot,entry.row);directoryPatches.set(key,slotAddress(p.page.id,slot));
    }
    function flushInsertions(){
      const n=pending.length;
      if(!n)return;
      const p=pendingPage,empty=p.live===0&&!p.releasePatch;
      // A newly empty page uses the contiguous prefix specialization.
      // Otherwise releases and claims are one validated machine
      // transition, not two independently applied ownership changes.
      const consume=(slot,i)=>{
        if(slot>=capacity||i>=n)_r14_1_fail("inconsistent batch free slots");
        const [key,entry]=pending[i];insert(p,slot,key,entry);
      };
      if(empty){
        prefix(ownMask(p),n);p.live=n;
        for(let i=0;i<n;i++)consume(i,i);
      }else transition(p,n,consume);
      work.claimMachineCalls++;
      work.slotClaims+=n;
      if(p.live<capacity)localAvailable.add(p.page.id);else localAvailable.delete(p.page.id);
      pending.length=0;pendingPage=undefined;
    }
    for(const item of changes){
      const [key,entry]=item;
      if(initial){
        if(directoryPatches.has(key))_r14_1_fail("duplicate initial key"+(name?" in "+name:""));
        if(entry){const {p,slot}=claimInitial();insert(p,slot,key,entry);}
        continue;
      }
      const address=state.directory.get(key);
      if(address===undefined&&entry){
        pendingPage??=freePage();
        pending.push(item);
        if(pending.length===capacity-pendingPage.live)flushInsertions();
        continue;
      }
      flushInsertions();
      if(address!==undefined){
        if(!entry){release(touch(pageAddress(address)),address%capacity);directoryPatches.set(key,undefined);}
        else stageRow(touch(pageAddress(address)),address%capacity,entry.row);
      }
    }
    flushInsertions();
    // The private page owns only the final row intent for each edited
    // slot. Discard dead pages without copying their columns. Otherwise
    // project each column once against the committed physical values.
    // No delete/reinsert cycle writes transient cell values.
    const bitPatch=new Uint32Array(8);
    for(const p of pagePatches.values()){
      const rows=p.rowEdits;
      if(!p.live){
        work.discardedPageEdits+=p.editedSlots?.length??0;
      }else if(rows){
        flushReleases(p);
        const n=p.fresh?p.live:p.editedSlots.length,slots=p.editedSlots;
        for(let i=0;i<layout.length;i++){
          const column=p.page.columns[i],{name,type}=layout[i];
          if(type==="bool"){
            // A fresh exclusive column is itself the zero-origin set
            // mask. Build that mask in its final location; applying
            // (0 | set) & ~0 again cannot change the result.
            const patch=p.fresh?column:bitPatch;
            let changed=0;if(!p.fresh)patch.fill(0);
            for(let j=0;j<n;j++){
              const slot=p.fresh?j:slots[j],row=rows[slot],w=wordIndex(slot),bit=bitIndex(slot),
                value=row!==null&&row[name],before=!!((column[w]>>>bit)&1);
              if(value===before)continue;
              patch[value?w:4+w]|=1<<bit;changed++;
            }
            if(changed){
              if(!p.fresh){applyBits(ownColumn(p,i),patch);work.bitMachineCalls++;}
              work.bitPatchCells+=changed;
            }
          }else if(type==="text"){
            const edits=new Map();
            for(let j=0;j<n;j++){
              const slot=p.fresh?j:slots[j],row=rows[slot],value=row===null?undefined:row[name];
              if(textEquals(column,slot,value))continue;
              edits.set(slot,value);work.scalarPatchCells++;
            }
            if(edits.size){
              p.page.columns[i]=packText(scope,column,edits,capacity);
              if(!p.fresh)work.copiedColumns++;
              p.descriptorDirty=true;
            }
          }else{
            let writable;
            for(let j=0;j<n;j++){
              const slot=p.fresh?j:slots[j],row=rows[slot],value=row===null?0n:row[name];
              if(integerAt(column,slot)===value)continue;
              writable??=ownColumn(p,i);integerWrite(scope,writable,slot,value);
              work.scalarPatchCells++;
            }
          }
        }
      }
      delete p.rowEdits;delete p.editedSlots;delete p.releasePatch;
    }
    if(initial)for(const {page,live} of pagePatches.values()){
      // Initialization owns every page exclusively. All occupied slots
      // are a contiguous prefix; per-row free-bit searches are redundant.
      prefix(page.mask,live);work.initialPageMasks++;
    }
    // Only a transient pending count remains in the host patch. The
    // installed page has one authoritative population in its GS header.
    for(const {page,live} of pagePatches.values())
      if(live&&page.mask[4]!==live)_r14_1_fail("inconsistent prepared page population");
    // Fragmentation is decided from actual candidate occupancy, not
    // historical high water. A sparse resident layout can be repacked
    // from its exact candidate rows before the same durable boundary.
    // Never compact small changes merely because a free slot exists.
    if(compact&&state.pages.size>=8){
      let pageCount=state.pages.size,rowCount=state.directory.size;
      for(const [id,{live}] of pagePatches){
        if(state.pages.has(id)){if(!live)pageCount--;}else if(live)pageCount++;
      }
      for(const [key,address] of directoryPatches){
        if(address===undefined)rowCount--;else if(!state.directory.has(key))rowCount++;
      }
      if(pageCount>=8&&rowCount*2<pageCount*capacity&&pageCount-Math.ceil(rowCount/capacity)>=4){
        const replacement=newState(),view={pages:{get:id=>pagePatches.get(id)?.page??state.pages.get(id)}};
        function* candidate(){
          for(const [key,address] of state.directory){
            const next=directoryPatches.has(key)?directoryPatches.get(key):address;
            if(next!==undefined)yield [key,readEntry(view,next)];
          }
          for(const [key,address] of directoryPatches)
            if(address!==undefined&&!state.directory.has(key))yield [key,readEntry(view,address)];
        }
        const temporary=[...scope.created],publish=stage(scope,replacement,candidate(),{initial:true});
        // Compaction replaces the entire root; its intermediate page
        // edits are not retained as a second physical representation.
        for(const view of temporary)scope.drop(view);
        for(const page of state.pages.values())for(const view of buffers(page))scope.drop(view);
        const clearDirectory=state.directory.retire?.(scope)??(()=>state.directory.clear()),clearPages=state.pages.retire(scope);
        pagePatches.clear();directoryPatches.clear();
        const install=()=>{
          publish();stats.compactions++;stats.compactedRows+=rowCount;
          stats.releasedPages+=state.pages.size;
        };
        install.root={packed:replacement};
        // The previous bank remains readable until the machine
        // publishes the new generation and bank.
        install.retire=()=>{clearPages();clearDirectory();};
        return install;
      }
    }
    // Finalize self-describing headers before publishing coordinates.
    // A column-only edit copies the small header, not other columns.
    for(const p of pagePatches.values())if(p.live&&(p.maskWritable||p.descriptorDirty)){
      ownMask(p);describePage(scope,p.page);
    }
    // Each replaced extent retires at publication; untouched columns
    // remain the same physical allocation. Dead fresh extents retire
    // now, before the durability boundary.
    for(const [id,{page,live}] of pagePatches){
      const previous=state.pages.get(id);
      if(!previous&&live)continue;
      const prior=buffers(previous),next=buffers(page);
      if(!live){
        const all=new Map([...prior,...next].map(view=>[physicalKey(view),view]));
        for(const view of all.values())scope.drop(view);
      }else{
        const retained=new Set(next.map(physicalKey));
        for(const view of prior)if(!retained.has(physicalKey(view)))scope.drop(view);
      }
    }
    // Prepare the primary coordinate and stable-order blocks before
    // durable publication, together with the matching row pages.
    const pageCatalog=state.pages.prepare(pagePatches,scope);
    const publishDirectory=state.directory.prepare?.(directoryPatches,scope)??(()=>{
      for(const [key,address] of directoryPatches){
        if(address===undefined)state.directory.delete(key);else state.directory.set(key,address);
      }
    });
    // Publication is only a bounded installation of prepared pages
    // and primary coordinates. No decoding, promotion, or row writes.
    return ()=>{
      pageCatalog.publish();work.releasedPages+=pageCatalog.released;
      publishDirectory();
      state.nextPage=state.pages.size?nextPage:0;
      stats.publishedBatches++;
      for(const key of Object.keys(work))stats[key]+=work[key];
    };
  }
  function objectEntries(source){
    const map=new Map();
    for(const [key,entry] of source){
      if(map.has(key))_r14_1_fail("duplicate initial key"+(name?" in "+name:""));
      map.set(key,entry);
    }
    return map;
  }
  if(mode==="packed"||mode==="auto"&&expectedRows>=capacity){
    const scope=makeScope();
    try{
      const packed=newState();stage(scope,packed,entries,{initial:true})();
      slot=catalog.register();banks[1]={packed};scope.commit();
    }catch(error){scope.abort();throw error;}
  }else{
    const objects=objectEntries(entries);
    slot=catalog.register();banks[1]={objects};
  }
  function prepareCandidate(scope,changes){
    const {packed,objects}=current();
    if(packed)return stage(scope,packed,changes,{compact:true});
    // Consume the caller's iterable once, before the durable boundary.
    // The same immutable net edits drive promotion and installation.
    changes=new Map(changes);
    if(mode==="auto"){
      let size=objects.size;
      for(const [key,entry] of changes){const present=objects.has(key);if(present&&!entry)size--;else if(!present&&entry)size++;}
      if(size>=capacity){
        const next=newState();
        function* candidate(){
          for(const [key,entry] of objects){
            const current=changes.has(key)?changes.get(key):entry;
            if(current)yield [key,current];
          }
          for(const [key,entry] of changes)if(entry&&!objects.has(key))yield [key,entry];
        }
        const publish=stage(scope,next,candidate(),{initial:true});
        const install=()=>{publish();stats.promotions++;};
        install.root={packed:next};return install;
      }
    }
    return ()=>{for(const [key,entry] of changes){if(entry)objects.set(key,entry);else objects.delete(key);}stats.publishedBatches++;};
  }
  // A candidate owns a single publication of the exact source root.
  // Consuming or invalidating the capability also drops its retained
  // page/column references, even if the caller keeps the closure.
  function prepare(changes){
    if(busy)_r14_1_fail("reentrant primary page transaction");
    const candidate={scope:makeScope(),status:"pending",expected:stamp()};
    busy=true;
    try{candidate.publication=prepareCandidate(candidate.scope,changes);}
    catch(error){candidate.scope.abort();throw error;}
    finally{busy=false;}
    candidates.add(candidate);
    const nextBank=candidate.publication.root?3-candidate.expected[2]:candidate.expected[2];
    let retirement;
    const plan={
      table:candidates,catalog,slot,expected:candidate.expected,nextBank,
      check(){
        if(candidate.status==="stale"){candidate.status="consumed";_r14_1_fail("stale primary page transaction");}
        if(candidate.status!=="pending")_r14_1_fail("primary page transaction already consumed");
        if(busy)_r14_1_fail("reentrant primary page transaction");
        if(!matches(candidate.expected)){abandoned.unregister(candidate);retireCandidate(candidate,"consumed");_r14_1_fail("stale primary page transaction");}
      },
      lock(){busy=true;},
      unlock(){busy=false;},
      install(){
        abandoned.unregister(candidate);
        const install=candidate.publication;candidate.publication=undefined;
        candidates.delete(candidate);candidate.status="consumed";
        install();
        if(install.root)banks[nextBank]=install.root;
        retirement=install.retire;
      },
      retire(){
        for(const other of candidates){abandoned.unregister(other);retireCandidate(other,"stale");}
        if(nextBank!==candidate.expected[2])banks[candidate.expected[2]]=undefined;
        retirement?.();retirement=undefined;
        candidate.scope.commit();
      },
      abort(){
        if(candidate.status!=="pending")return false;
        abandoned.unregister(candidate);retireCandidate(candidate,"consumed");return true;
      }
    };
    const publish=()=>publishNativeRowTables([publish]);
    publish.discard=()=>{
      if(candidate.status!=="pending")return false;
      if(busy)_r14_1_fail("reentrant primary page transaction");
      return plan.abort();
    };
    publicationPlans.set(publish,plan);
    abandoned.register(publish,candidate,candidate);
    return publish;
  }
  function* allEntries(){
    const {packed,objects}=current();
    if(packed)yield* packedEntries(packed);else yield* ownedIterator(objects);
  }
  // Borrow a bounded batch of physical slots, not decoded row objects.
  // The caller cannot access or mutate committed column buffers.
  function scanPacked(fields,keys,batchSize,consume){
    const {packed}=current();
    if(!packed)return false;
    const expected=stamp();
    const indices=fields.map(f=>{
      const i=fieldSlots.get(f.name);
      if(i===undefined||layout[i].type!==f.type)_r14_1_fail("invalid physical projection");
      return i;
    });
    if(!Number.isSafeInteger(batchSize)||batchSize<1||batchSize>capacity)_r14_1_fail("invalid physical batch extent");
    // Describe a physical batch by its contiguous spans. Full-page
    // scans need only one page lookup and one span per machine batch.
    // Scattered secondary accesses use the same representation.
    const pages=Array(batchSize),slots=new Uint8Array(batchSize),counts=new Uint8Array(batchSize),origins=new Uint8Array(batchSize);
    let length=0,spans=0;
    function flush(){
      if(!length)return true;
      const count=length,spanCount=spans;
      let active=true,admitted;
      const assertBorrow=()=>{
        if(!active||!matches(expected))_r14_1_fail("expired physical page borrow");
      };
      try{admitted=consume({
        length:count,spanCount,
        valueAt(row,column){
          assertBorrow();
          if(!Number.isInteger(row)||row<0||row>=count||!Number.isInteger(column)||column<0||column>=indices.length)
            _r14_1_fail("invalid fold coordinate");
          let lo=0,hi=spanCount;
          while(lo+1<hi){const mid=(lo+hi)>>>1;if(origins[mid]<=row)lo=mid;else hi=mid;}
          return readCell(pages[lo],indices[column],slots[lo]+row-origins[lo]);
        },
        copyTo(target,base,stride,atom,max){
          assertBorrow();
          if(!(target instanceof BigInt64Array)||!Number.isSafeInteger(base)||base<0||
            stride<count||base+stride*indices.length>target.length)_r14_1_fail("invalid fold workspace");
          for(let j=0;j<indices.length;j++){
            const col=indices[j],type=fields[j].type,offset=base+j*stride;
            for(let k=0;k<spanCount;k++){
              const c=columnAt(pages[k],col),start=slots[k],end=start+counts[k],dest=offset+origins[k]-start;
              if(type==="int"){
                if(c.data instanceof Int32Array&&!c.spill&&max>=2147483648n){
                  for(let i=start;i<end;i++)target[dest+i]=BigInt(c.data[i]);
                }else for(let i=start;i<end;i++){
                  const v=integerAt(c,i);
                  if(v< -max||v>max)return false;
                  target[dest+i]=v;
                }
              }else if(type==="bool"){
                for(let i=start;i<end;i++)target[dest+i]=bitAt(c,i)?1n:0n;
              }else{
                for(let i=start;i<end;i++){const value=atom(textAt(c,i));assertBorrow();target[dest+i]=value;}
              }
            }
          }
          return true;
        }
      });assertBorrow();}finally{
        // Invalidate escaped views even when the consumer throws.
        active=false;pages.fill(undefined,0,spanCount);
        length=spans=0;
      }
      return admitted;
    }
    function accept(address,count){
      if(address===undefined)_r14_1_fail("absent physical member");
      const page=packed.pages.get(pageAddress(address));
      let slot=address%capacity;
      while(count){
        const take=Math.min(count,batchSize-length),last=spans-1;
        if(spans&&pages[last]===page&&slots[last]+counts[last]===slot)counts[last]+=take;
        else{
          pages[spans]=page;slots[spans]=slot;counts[spans]=take;origins[spans]=length;spans++;
        }
        length+=take;slot+=take;count-=take;
        if(length===batchSize&&!flush())return false;
      }
      return true;
    }
    if(keys===undefined){
      for(const [address,count] of physicalRanges(packed))if(!accept(address,count))return false;
    }else{
      for(const key of keys)if(!accept(packed.directory.get(key),1))return false;
    }
    return flush();
  }
  function storage(){
    const {packed,objects}=current();
    const result={mode:packed?"packed":"objects",rows:packed?packed.directory.size:objects.size,pages:0,slots:0,packedBytes:0,
      s32Cells:0,s64Cells:0,booleanBits:0,wideCells:0,textSlots:0,textPayloadBytes:0,widePayloadBytes:0,wideDescriptorBytes:0,
      directoryKind:"canonical-map",directoryBytes:0,directoryDensePages:0,directoryDenseKeys:0,
      directorySparseKeys:0,directoryWideKeys:0,directoryOrderPages:0,pageCatalogBytes:0,pageCatalogBlocks:0,pageDescriptorBytes:0,
      ...stats,...packed?.directory.storage?.(),...packed?.pages.storage()};
    if(!packed)return result;
    result.packedBytes+=result.pageCatalogBytes;
    for(const page of packed.pages.values()){
      result.pages++;result.slots+=capacity;result.packedBytes+=page.byteLength;
      result.pageDescriptorBytes+=page.byteLength-4*(words+1);
      for(let i=0;i<layout.length;i++){
        const col=columnAt(page,i),type=layout[i].type;
        if(type==="int"){
          result.packedBytes+=col.data.byteLength;
          result[col.data instanceof Int32Array?"s32Cells":"s64Cells"]+=capacity;
          if(col.spill){
            result.wideCells+=col.spill[4];result.widePayloadBytes+=col.spill.byteLength;
            result.wideDescriptorBytes+=col.bundle.byteLength;
            result.packedBytes+=col.spill.byteLength+col.bundle.byteLength;
          }
        }else if(type==="bool"){result.packedBytes+=col.byteLength;result.booleanBits+=capacity;}
        else{result.textSlots+=capacity;result.textPayloadBytes+=col.byteLength;result.packedBytes+=col.byteLength;}
      }
    }
    return result;
  }
  return Object.freeze({
    get size(){const {packed,objects}=current();return packed?packed.directory.size:objects.size;},
    get packed(){return !!current().packed;},
    get numericDirectory(){return !!current().packed&&integerKey;},
    scanPacked,
    has(key){const {packed,objects}=current();return packed?packed.directory.has(key):objects.has(key);},
    get(key){const {packed,objects}=current();return packed?packedGet(packed,key):objects.get(key);},
    getProjected(key,names){const {packed,objects}=current();return packed?packedGet(packed,key,projection(names)):objects.get(key);},
    *projectedEntries(names){const {packed,objects}=current();if(packed)yield* packedEntries(packed,projection(names));else yield* ownedIterator(objects);},
    *keyEntries(names){
      const {packed,objects}=current();
      if(packed){
        const {indices}=projection(names);
        for(const [key,address] of ownedIterator(packed.directory))yield [key,projectedKey(packed,address,indices)];
      }else{
        for(const [key,{row}] of ownedIterator(objects))yield [key,JSON.stringify(names.map(name=>{
          const value=row[name];return typeof value==="bigint"?String(value):value;
        }))];
      }
    },
    keys(){const {packed,objects}=current();return ownedIterator(packed?packed.directory.keys():objects.keys(),stamp());},
    entries:allEntries,[Symbol.iterator]:allEntries,
    *values(){
      const {packed,objects}=current();
      if(packed){
        const expected=stamp();
        for(const [address,count] of ownedIterator(physicalRanges(packed),expected)){
          const id=pageAddress(address),slot=address%capacity;
          for(let i=0;i<count;i++){
            if(!matches(expected))_r14_1_fail("expired primary page iterator");
            // Only a coordinate crosses a suspended yield, not a view
            // that could keep an entire retired segment resident.
            yield readPageEntry(packed.pages.get(id),slot+i);
          }
        }
      }else yield* ownedIterator(objects.values());
    },
    prepare,storage,memoryStats:()=>memory.metrics(),
    rootVersion(){const [low,high,bank]=stamp();return {coordinate:slot,generation:String(BigInt(high)*4294967296n+BigInt(low)),bank};},
    rootCatalogStats:catalog.stats
  });
}
