// Declarative, demand-driven relations over the canonical GS expression IR.
// Relations are keyed finite maps. Views denote pure functions of relations;
// the runtime maintains their exact deltas rather than rerunning queries.
import {validateNativeExpression,nativeArguments,evaluateNative,parseNativeRelationsSource} from "./native-language.mjs";
import {nativeScalarTypes,encodeNativeValue} from "./native-values.mjs";
import {hashObject} from "./snapshot.mjs";
import {createDataflowQueue} from "./native-dataflow.mjs";
import {createRelationMemo,wholeRelation} from "./native-relation-residency.mjs";
import {nativeResourceClient,nativeResources} from "./native-resources.mjs";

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
function fieldsOf(fields){
  if(!Array.isArray(fields))fail("expected fields");
  const seen=new Set();
  return fields.map(f=>{
    exact(f,["name","type"]);
    if(!validName(f.name)||!nativeScalarTypes.includes(f.type)||seen.has(f.name))fail("invalid or duplicate field "+f.name);
    seen.add(f.name);return {name:f.name,type:f.type};
  });
}
function keyOf(row,key){return JSON.stringify(key.map(k=>encodeNativeValue(row[k])));}
const encodeRow=row=>obj(Object.entries(row).map(([k,v])=>[k,encodeNativeValue(v)]));
const sameRow=(a,b,fields)=>a===b||!!a&&!!b&&fields.every(f=>a[f.name]===b[f.name]);
const rowEnv=row=>({get:name=>row[name.slice(4)]});
const evaluate=(expression,row)=>evaluateNative(expression,rowEnv(row));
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
  exact(input,["relations","views"],["schema","modelHash"]);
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
        if(a.op!=="sum")fail("unknown aggregate "+a.op);
        return {name:a.name,op:a.op,expression:validateNativeExpression(a.expression,env,"int")};
      });
      const fields=fieldsOf([...by.map(({name,type})=>({name,type})),...aggregates.map(a=>({name:a.name,type:"int"}))]);
      node={kind:view.kind,name,source:left.name,key:by.map(f=>f.name),fields,where,by,aggregates};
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
  const modelHash=hashObject(body);
  if(input.modelHash!==undefined&&input.modelHash!==modelHash)fail("model fingerprint mismatch");
  const model=freeze({...body,modelHash});
  const consumers=new Map(),rank=new Map(ordered.map((n,i)=>[n.name,i]));
  for(const node of ordered)for(const source of new Set(node.kind==="join"?[node.left,node.right]:[node.source])){
    if(!consumers.has(source))consumers.set(source,[]);
    consumers.get(source).push(node.name);
  }
  for(const node of nodes.values())freeze(node);
  plans.set(model,{nodes,ordered,consumers,rank});return model;
}

export function createNativeRelations(input,{initial={},initialRevision=0,residency={},resources=nativeResources}={}){
  const model=compileNativeRelations(input),{nodes,ordered,consumers,rank}=plans.get(model);
  if(!initial||typeof initial!=="object"||Array.isArray(initial))fail("expected initial relation data");
  // Each entry is {row, members?}. Group multiplicity is internal even
  // when a count is not selected. It must survive zero-sum changes.
  const tables=new Map(),active=new Set(),indexes=new Map(),indexesBySource=new Map(),accesses=new Map(),joinIndexes=new Map(),groupAccesses=new WeakMap(),sideAccesses=new WeakMap();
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
      finally{pointResource.update(memo.estimatedBytes());indexResource.update(demandBytes);}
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
    const node=nodeFor(name),table=new Map(),rows=own(initial,name)?initial[name]:[];
    if(!Array.isArray(rows))fail("expected initial rows for "+name);
    for(const raw of rows){
      const row=typedRow(node,raw),key=keyOf(row,node.key);
      if(table.has(key))fail("duplicate initial key in "+name);
      table.set(key,{row});
    }
    tables.set(name,table);
  }
  for(const name of Object.keys(initial))if(nodeFor(name).kind!=="base")fail("initial data must target base relations");
  const project=(node,row)=>row&&evaluate(node.where,row)?{row:obj([
    ...node.key.map(k=>[k,row[k]]),...node.selected.map(f=>[f.name,evaluate(f.expression,row)])])}:null;
  const groupKey=(node,row)=>obj(node.by.map(f=>[f.name,evaluate(f.expression,row)]));
  function zeroGroup(node,key){return {row:obj([...Object.entries(key),...node.aggregates.map(a=>[a.name,0n])]),members:0n};}
  function contribute(node,row,sign,get,set){
    if(!row||!evaluate(node.where,row))return false;
    const key=groupKey(node,row),id=keyOf(key,node.key),old=get(id)??zeroGroup(node,key);
    const members=old.members+sign;
    if(members<0n)throw new Error("Negative relation multiplicity");
    if(members===0n&&node.key.length){set(id,null);return true;}
    const fields=node.aggregates.map(a=>[a.name,old.row[a.name]+sign*(a.op==="count"?1n:evaluate(a.expression,row))]);
    set(id,{row:obj([...Object.entries(key),...fields]),members});return true;
  }
  const expressionKey=(expressions,row)=>JSON.stringify(expressions.map(e=>encodeNativeValue(evaluate(e,row))));
  const indexKey=(index,row)=>index.columns?keyOf(row,index.columns):expressionKey(index.expressions,row);
  // A singleton bucket is its row key, not a separately allocated Set.
  // Promote only when actual multiplicity requires it, and demote again
  // after deletions. Both states implement exactly the same membership.
  const bucketHas=(bucket,key)=>typeof bucket==="string"?bucket===key:bucket?.has(key)??false;
  function* bucketKeys(bucket){
    if(typeof bucket==="string")yield bucket;
    else if(bucket)yield* bucket;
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
  function accessFor(source,expressions){
    const id=hashObject([source,expressions]);
    if(accesses.has(id))return accesses.get(id);
    const node=nodeFor(source),columns=expressions.map(e=>e.op==="var"?e.name.slice(4):undefined);
    const primary=columns.length===node.key.length&&node.key.every(k=>columns.includes(k));
    const permutation=primary?node.key.map(k=>columns.indexOf(k)):undefined;
    const access={id,source,expressions,primary,permutation,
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
  function ensureIndex(side,pin=false){
    const index=accessForSide(side);
    if(index.primary)return index;
    if(indexes.has(index.id)){touchIndex(index,pin);return index;}
    const table=materialize(index.source),buckets=new Map();let bytes=0;
    for(const [key,entry] of table){
      const bucket=indexKey(index,entry.row);
      addBucket(buckets,bucket,key);bytes+=membershipBytes(bucket,key);
    }
    index.buckets=buckets;index.entries=table.size;index.bytes=bytes;indexes.set(index.id,index);touchIndex(index,pin);
    if(!indexesBySource.has(index.source))indexesBySource.set(index.source,new Set());
    indexesBySource.get(index.source).add(index);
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
    const env={get:name=>name.startsWith("left.")?left[name.slice(5)]:right[name.slice(6)]};
    if(!evaluateNative(node.where,env))return null;
    return {row:obj([
      ...node.sides[0].key.map(k=>["left_"+k,left[k]]),
      ...node.sides[1].key.map(k=>["right_"+k,right[k]]),
      ...node.selected.map(f=>[f.name,evaluateNative(f.expression,env)])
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
      for(const [key,entry] of left)for(const other of storedKeys(r,indexKey(l,entry.row))){
        const result=joined(node,entry.row,right.get(other).row);
        if(result)table.set(joinRowKey(key,other),result);
      }
      joinIndexes.set(name,[l,r]);
    }else if(node.kind==="select"){
      const source=materialize(node.source);
      for(const [key,entry] of source){const next=project(node,entry.row);if(next)table.set(key,next);}
    }else{
      const source=materialize(node.source);
      if(!node.key.length)table.set("[]",zeroGroup(node,{}));
      const set=(key,entry)=>entry?table.set(key,entry):table.delete(key);
      for(const entry of source.values())contribute(node,entry.row,1n,key=>table.get(key),set);
    }
    tables.set(name,table);active.add(name);memo.discardRelation(name);return table;
  }
  // Compile key restrictions through pure projections. In a join a
  // restriction that depends on one input can be pushed to that input.
  // A mixed-side expression falls back to an ordinary materialization.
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
    }else if(node.kind==="join"&&access.expressions.length){
      const candidates=[];
      for(let side=0;side<2;side++){
        const prefix=side===0?"left":"right",source=nodeFor(node.sides[side].source);
        const bindings=new Map(source.key.map(k=>[prefix+"_"+k,
          {op:"var",type:source.fields.find(f=>f.name===k).type,name:"row."+k}]));
        for(const f of node.selected){
          const other=side===0?"right.":"left.";
          if(!references(f.expression,new Set(),other).size)bindings.set(f.name,toRowExpression(f.expression,prefix+"."));
        }
        const expressions=access.expressions.map(e=>substitute(e,bindings));
        if(expressions.every(Boolean))candidates.push({kind:"join",side,source:accessFor(source.name,expressions)});
      }
      // Prefer an exact primary lookup to a bucket lookup. Either valid
      // restriction gives the same finite relation; result order is not
      // observable in a single grouped row.
      candidates.sort((a,b)=>Number(b.source.primary)-Number(a.source.primary));
      result=candidates[0];
    }
    matchPlans.set(access.id,result);return result;
  }
  function point(name,id,work,trace,readOnly){
    readOnly?.tick();
    const node=nodeFor(name);
    if(tables.has(name)){trace?.observe(node,id);work.primaryLookups++;return tables.get(name).get(id);}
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
    let entry=node.key.length?undefined:zeroGroup(node,{});
    const access=accessForGroup(node);
    for(const [,source] of matching(access,id,work,trace,readOnly)){
      work.groupRows++;
      contribute(node,source.row,1n,()=>entry,(_,next)=>{entry=next;});
    }
    return entry;
  }
  function* matching(access,bucket,work,trace,readOnly){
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
      if(plan?.kind==="join"){
        const side=plan.side,other=node.sides[1-side],ownSide=node.sides[side];
        const opposite=accessForSide(other),ownAccess=accessForSide(ownSide);
        for(const [id,entry] of matching(plan.source,bucket,work,trace,readOnly)){
          const joinKey=indexKey(ownAccess,entry.row);
          for(const [otherId,otherEntry] of matching(opposite,joinKey,work,trace,readOnly)){
            const pair=side===0?[entry,otherEntry]:[otherEntry,entry];
            const keys=side===0?[id,otherId]:[otherId,id];
            work.joinPairs++;
            const row=joined(node,pair[0].row,pair[1].row);
            if(row)yield [joinRowKey(...keys),row];
          }
        }
        return;
      }
      if(readOnly)throw new DeltaBudget("dormant unrestricted source");
      work.materializedFallbacks++;materialize(access.source);
    }
    // The empty restriction is a full scan; it needs no extra index.
    if(!access.expressions.length){
      trace?.observe(node,wholeRelation);
      for(const pair of tables.get(access.source)){readOnly?.tick();yield pair;}
      return;
    }
    // Watch the entire bucket contents, including non-key fields and
    // missing matches. These observations remain valid even if the
    // physical secondary index is later reclaimed.
    trace?.observe(access,bucket);
    const existing=indexes.has(access.id);
    if(readOnly&&!existing){
      // Never create or activate a view inside a transaction. A small
      // unindexed source can still be scanned within the same work budget.
      for(const [id,entry] of tables.get(access.source)){
        readOnly.tick();
        if(indexKey(access,entry.row)===bucket)yield [id,entry];
      }
      return;
    }
    const index=readOnly?access:ensureIndex(access);
    if(readOnly)readOnly.usedIndexes.add(index);
    if(!existing){work.indexBuilds++;work.indexedRows+=tables.get(access.source).size;}
    work.bucketLookups++;
    for(const id of storedKeys(index,bucket)){
      readOnly?.tick();yield [id,tables.get(access.source).get(id)];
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
      if(changedBuckets.has(access.id))return changedBuckets.get(access.id);
      const buckets=new Map();
      for(const [id,{after}] of changes){
        tick();
        if(after)addBucket(buckets,indexKey(access,after),id);
      }
      changedBuckets.set(access.id,buckets);return buckets;
    }
    function sourceDelta(name){
      if(tables.has(name))return deltas.get(name)??empty;
      if(evaluated.has(name))return evaluated.get(name);
      tick();
      const node=nodeFor(name),out=new Map();
      if(node.kind==="join"){
        const accesses=node.sides.map(accessForSide);
        const changes=accesses.map(a=>sourceDelta(a.source));
        const pairs=new Map();
        for(let side=0;side<2;side++){
          if(!changes[side].size)continue;
          const own=accesses[side],opposite=accesses[1-side];
          const additions=indexedChanges(opposite,changes[1-side]);
          for(const [id,{before,after}] of changes[side]){
            tick();
            if(sameReadSet(before,after,node.sides[side].reads))continue;
            const keys=new Set([before,after].filter(Boolean).map(row=>indexKey(own,row)));
            for(const bucket of keys){
              const add=other=>{
                tick();
                const pair=side===0?[id,other]:[other,id];
                pairs.set(joinRowKey(...pair),pair);
              };
              // The union of old neighbors and changed new neighbors
              // covers both removals and additions, including self-joins.
              for(const [other] of matching(opposite,bucket,queryWork,undefined,readOnly))add(other);
              for(const other of bucketKeys(additions.get(bucket)))add(other);
            }
          }
        }
        for(const [id,pair] of pairs){
          tick();joinPairs++;
          const before=pair.map((key,i)=>changes[i].has(key)?changes[i].get(key).before:oldEntry(accesses[i].source,key)?.row);
          const after=pair.map((key,i)=>changes[i].has(key)?changes[i].get(key).after:before[i]);
          const result=rows=>rows.every(Boolean)&&indexKey(accesses[0],rows[0])===indexKey(accesses[1],rows[1])?
            joined(node,...rows)?.row:undefined;
          addDelta(out,node,id,result(before),result(after));
        }
      }else{
        const changes=sourceDelta(node.source);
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
      evaluated.set(name,out);return out;
    }
    for(const name of memo.managedRelations()){
      const node=nodeFor(name);
      let relevant=false;
      for(const source of baseSources(name))if(deltas.get(source)?.size){relevant=true;break;}
      if(!relevant){policy.skipped++;continue;}
      rootStart=work;rootCredit=memo.maintenanceCredit(name);
      try{
        if(rootCredit<=0)throw new AdaptiveBudget("no recent reuse credit");
        const changes=sourceDelta(node.source);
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
  function transact(request,commit,beforeCommit){
    if(committing)fail("reentrant transaction");
    exact(request,["expectedRevision","changes"],["offset","limit"]);
    if(request.expectedRevision!==revision)fail("revision conflict");
    if(!Array.isArray(request.changes))fail("expected change array");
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
      if(change.op==="upsert"){
        const row=typedRow(node,change.row);overlay(node.name).set(keyOf(row,node.key),{row});
      }else overlay(node.name).set(typedKey(node,change.key),null);
    }
    for(const name of overlays.keys())changesOf(nodeFor(name));
    const baseChanged=deltas.size>0;
    let evaluated=0,contributions=0,viewsUpdated=0,skipped=0,joinPairs=0,indexUpdates=0;
    const indexPatches=new Map(),queue=createDataflowQueue(rank);
    function enqueue(source){
      for(const name of consumers.get(source)??[])if(active.has(name))queue.add(name);
    }
    for(const name of deltas.keys())enqueue(name);
    // One canonical shared index per source and key expression. Its delta
    // is staged once, even if multiple joins depend on the same index.
    function stageIndex(index){
      if(index.primary)return undefined;
      if(indexPatches.has(index.id))return indexPatches.get(index.id);
      const patch=new Map();
      function change(bucket,key,present){
        if(!patch.has(bucket))patch.set(bucket,new Map());
        patch.get(bucket).set(key,present);indexUpdates++;
      }
      for(const [key,{before,after}] of deltas.get(index.source)??[]){
        if(sameReadSet(before,after,index.reads))continue;
        const old=before?indexKey(index,before):undefined,next=after?indexKey(index,after):undefined;
        if(old===next)continue;
        if(old!==undefined)change(old,key,false);
        if(next!==undefined)change(next,key,true);
      }
      indexPatches.set(index.id,patch);return patch;
    }
    function* lookup(index,bucket,after){
      if(index.primary){
        const key=primaryKey(index,bucket);
        const entry=after?current(index.source,key):tables.get(index.source).get(key);
        if(entry)yield key;
        return;
      }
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
            if(before)memo.collect(access,indexKey(access,before),invalidations);
            if(after&&!sameReadSet(before,after,access.reads))
              memo.collect(access,indexKey(access,after),invalidations);
          }
        }
      }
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
      if(beforeCommit){
        // The persistence boundary receives only net canonical base changes,
        // never derived rows, repeated writes, or transport page arguments.
        const mutations=[];
        for(const [name,changes] of deltas){
          const node=nodeFor(name);
          if(node.kind!=="base")continue;
          for(const {before,after} of changes.values()){
            if(after)mutations.push({relation:name,op:"upsert",row:encodeRow(after)});
            else mutations.push({relation:name,op:"delete",key:obj(node.key.map(k=>[k,encodeNativeValue(before[k])]))});
          }
        }
        committing=true;
        try{beforeCommit({expectedRevision:revision,changes:mutations});}
        finally{committing=false;}
      }
      for(const [name,changes] of overlays)for(const [key,entry] of changes)
        if(entry)tables.get(name).set(key,entry);else tables.get(name).delete(key);
      for(const [id,patch] of indexPatches){
        const index=indexes.get(id);
        for(const [key,changes] of patch){
          for(const [row,present] of changes){
            if(present)addBucket(index.buckets,key,row);
            else removeBucket(index.buckets,key,row);
            const delta=present?1:-1;
            index.entries+=delta;
            const bytes=delta*membershipBytes(key,row);index.bytes+=bytes;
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
      work:{evaluated,contributions,viewsUpdated,skipped,joinPairs,indexUpdates,materialized:active.size,dormant:ordered.length-active.size,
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
  function residencyStats(){
    return {pointMemo:memo.stats(),resourceBytes:resourceBytes(),...(resources===false?{}:{resources:resources.stats()}),incremental:{enabled:incremental,adaptive,deltaWork:deltaBudget},demandIndexes:{indexes:demandIndexes.size,entries:demandEntries,
      maxEntries:maxDemandIndexEntries,idleOperations:indexIdleOperations,evictions:indexEvictions,expired:indexExpirations,
      pinnedIndexes:indexes.size-demandIndexes.size,estimatedBytes:demandBytes,resourceEvictions:resourceIndexEvictions}};
  }
  return Object.freeze({
    model,
    describe({includeModel=true,includeStorage=false}={}){return {modelHash:model.modelHash,...(includeModel?{model}:{}),revision,relations:[...nodes.values()].map(n=>({name:n.name,kind:n.kind,fields:n.fields,key:n.key,
      materialized:tables.has(n.name),...(tables.has(n.name)?{rows:tables.get(n.name).size}:{})})),
      ...(includeStorage?{resident:storageStats(),residency:residencyStats()}:{}),indexes:indexes.size,primaryAccesses:[...accesses.values()].filter(a=>a.primary).length,execution:"keyed demand; primary access reuse; shared secondary indexes; keyed delta propagation; exact signed integer sum/count"};},
    storageStats,residencyStats,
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
        const work={primaryLookups:0,derivedLookups:0,bucketLookups:0,indexBuilds:0,indexedRows:0,groupRows:0,joinPairs:0,materializedFallbacks:0,memoHits:0};
        const ticket=tables.has(relation)?undefined:memo.begin(relation,id,incremental&&node.kind==="group");
        let entry;
        if(ticket?.hit){work.memoHits=1;entry=ticket.value;}
        else{
          entry=point(relation,id,work,ticket?.trace);
          memo.finish(ticket,entry,work);
        }
        trimIndexes();
        return {revision,relation,row:entry?encodeRow(entry.row):null,work};
      }
      const table=materialize(relation);trimIndexes();
      const rows=[];let i=0;
      if(limit)for(const entry of table.values()){if(i++<offset)continue;rows.push(encodeRow(entry.row));if(rows.length===limit)break;}
      return {revision,relation,rows,total:table.size,offset,remaining:Math.max(0,table.size-offset-rows.length)};
      });
    },
    // Snapshot only base facts, preserving key insertion order for replay.
    exportBase(){return obj(model.relations.map(({name})=>[name,[...tables.get(name).values()].map(e=>encodeRow(e.row))]));},
    preview:request=>resourceOperation(()=>transact(request,false)),
    apply:(request,beforeCommit)=>resourceOperation(()=>transact(request,true,beforeCommit))
  });
}
