// A counted application call is an ordinary pure GS recurrence. The
// iteration carries the written product and, when necessary, an absorbing
// admission coordinate. No intermediate durable transaction is created.
import {nativeRecordType} from "./native-values.mjs";
import {nativeLazyOperators} from "./native-semantics.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots,encodeNativeExpressionGraph,nativeExpressionGraphStats} from "./native-expression-graph.mjs";

const variable=(name,type)=>({op:"var",type,name});
const integer=n=>({op:"literal",type:"int",value:String(n)});
const bool=value=>({op:"literal",type:"bool",value});
const label=value=>({op:"literal",type:"text",value});
const node=(op,type,...args)=>({op,type,args});
const select=(condition,yes,no)=>node("if",yes.type,condition,yes,no);
const call=(callee,type,args)=>({op:"call",callee,type,args});
const declaration=(parameters,resultType,body)=>({parameters,resultType,requires:[],ensures:[],body});
function rewrite(roots,substitute){
  return shareNativeExpressionRoots(mapNativeExpressionGraph(roots,(e,args)=>{
    if(e.op==="var")return substitute(e)??e;
    return args===undefined?e:{...e,args};
  }));
}
function conjunction(roots){
  let level=roots.length?roots:[bool(true)];
  while(level.length>1){
    const next=[];
    for(let i=0;i<level.length;i+=2)next.push(i+1<level.length?node("and","bool",level[i],level[i+1]):level[i]);
    level=next;
  }
  return level[0];
}
const refs=roots=>{
  const bindings=new Map();
  mapNativeExpressionGraph(roots,e=>{if(e.op==="var")bindings.set(e.name,e.type);});
  return bindings;
};
const localName=l=>"local."+l.name;
function localDependencies(locals){
  const direct=new Map(),external=new Map();
  for(const local of locals){
    const name=localName(local),all=refs([local.expression]),inputs=new Map();
    for(const [ref,type] of all){
      if(external.has(ref))for(const [key,t] of external.get(ref))inputs.set(key,t);
      else inputs.set(ref,type);
    }
    direct.set(name,all);external.set(name,inputs);
  }
  return {direct,external,inputs(roots){
    const result=new Map();
    for(const [ref,type] of refs(roots)){
      if(external.has(ref))for(const [key,t] of external.get(ref))result.set(key,t);
      else result.set(ref,type);
    }
    return result;
  }};
}
function economicallyInline(roots){
  const s=nativeExpressionGraphStats(encodeNativeExpressionGraph(roots));
  return s.depth<=80&&s.expandedBytes<=65536;
}
// A local graph can be strict even when individual operators are lazy:
// the same coordinate may be demanded by every branch. Only those
// established demand sets can be evaluated ahead of an observation.
function mustRead(roots,names){
  const result=new Set();
  for(const set of mapNativeExpressionGraph(roots,(e,children)=>{
    if(e.op==="var")return names.has(e.name)?new Set([e.name]):new Set();
    const required=new Set(),selection=nativeLazyOperators[e.op];
    if(selection){
      for(const name of children[0])required.add(name);
      for(const name of children[selection[0]])if(children[selection[1]].has(name))required.add(name);
    }else for(const child of children??[])for(const name of child)required.add(name);
    return required;
  }))for(const name of set)result.add(name);
  return result;
}
// Lower a strict topological region into ordinary pure GS functions.
// Live locals cross each boundary as a typed product. Balanced function
// composition bounds call depth independently of the number of regions.
function strictProjection(roots,locals,direct,environment,parameters,define){
  const types=new Map(locals.map(l=>[localName(l),l.type])),lastUse=new Map();
  locals.forEach((l,i)=>{for(const name of direct.get(localName(l)).keys())if(types.has(name))lastUse.set(name,i);});
  for(const name of refs(roots).keys())if(types.has(name))lastUse.set(name,locals.length);
  // Frame identity is the ordered typed product, not the source-local
  // names or their ordinal position in the whole workflow. Repeated
  // equal regions therefore intern the same pure function.
  const field=i=>"v"+i,members=names=>names.map((name,i)=>({name:field(i),type:types.get(name)})),
    frameType=names=>names.length?nativeRecordType(members(names)):"bool",
    frameValue=(names,read)=>names.length?node("record",frameType(names),...names.flatMap((name,i)=>[label(field(i)),read(name)])):bool(true),
    projection=(frame,name,i)=>node("field",types.get(name),frame,label(field(i))),
    captures=parameters.map(p=>variable(p.name,p.type));
  let start=0,live=[],blocks=[];
  while(start<locals.length){
    const inputType=frameType(live),frame=variable("frame",inputType),
      values=new Map(live.map((name,i)=>[name,projection(frame,name,i)]));
    let end=start;
    while(end<locals.length){
      const local=locals[end],value=rewrite([local.expression],e=>values.get(e.name)??environment.get(e.name))[0];
      if(end>start&&(end-start>=32||!economicallyInline([value])))break;
      values.set(localName(local),value);end++;
    }
    const next=[...values.keys()].filter(name=>lastUse.get(name)>=end),resultType=frameType(next),
      body=frameValue(next,name=>values.get(name));
    const name=define(declaration([{name:"frame",type:inputType},...parameters],resultType,body));
    blocks.push({name,inputType,resultType});live=next;start=end;
  }
  function balanced(lo,hi){
    if(hi-lo===1)return blocks[lo];
    const mid=lo+Math.floor((hi-lo)/2),a=balanced(lo,mid),b=balanced(mid,hi);
    const frame=variable("frame",a.inputType),body=call(b.name,b.resultType,[call(a.name,a.resultType,[frame,...captures]),...captures]);
    return {name:define(declaration([{name:"frame",type:a.inputType},...parameters],b.resultType,body)),inputType:a.inputType,resultType:b.resultType};
  }
  const plan=balanced(0,blocks.length),frame=call(plan.name,plan.resultType,[bool(true),...captures]),names=new Map(live.map((name,i)=>[name,i]));
  return rewrite(roots,e=>names.has(e.name)?projection(frame,e.name,names.get(e.name)):environment.get(e.name));
}
function localProjection(roots,locals,dependencies,environment,parameters,define){
  const live=new Set(refs(roots).keys());
  for(let i=locals.length-1;i>=0;i--){
    const name=localName(locals[i]);
    if(live.has(name))for(const ref of dependencies.direct.get(name).keys())live.add(ref);
  }
  const needed=locals.filter(l=>live.has(localName(l)));
  if(!needed.length)return rewrite(roots,e=>environment.get(e.name));
  // Small units remain the original exact expression, which lets the
  // counted polynomial/event kernels see the recurrence directly.
  let values=new Map(),inline=true;
  for(const local of needed){
    const value=rewrite([local.expression],e=>values.get(e.name)??environment.get(e.name))[0];
    if(!economicallyInline([value])){inline=false;break;}
    values.set(localName(local),value);
  }
  if(inline){
    const result=rewrite(roots,e=>values.get(e.name)??environment.get(e.name));
    if(economicallyInline(result))return result;
  }
  const names=new Set(needed.map(localName)),must=mustRead(roots,names);
  for(let i=needed.length-1;i>=0;i--)if(must.has(localName(needed[i])))
    for(const name of mustRead([needed[i].expression],names))must.add(name);
  if(must.size===needed.length)return strictProjection(roots,needed,dependencies.direct,environment,parameters,define);
  // A conditional dependency is not forced by a region boundary. Pure
  // callable projections retain the ordinary evaluator's lazy branches.
  values=new Map();
  for(const local of needed){
    const body=rewrite([local.expression],e=>values.get(e.name)??environment.get(e.name))[0],read=refs([body]),
      captured=parameters.filter(p=>read.has(p.name)),name=define(declaration(captured,local.type,body));
    values.set(localName(local),call(name,local.type,captured.map(p=>variable(p.name,p.type))));
  }
  return rewrite(roots,e=>values.get(e.name)??environment.get(e.name));
}
export function lowerNativeRepeatedFlow(relation,locals,count,{define,bind,current}){
  const written=[...relation.patch.keys()],dynamic=new Set(written.map(f=>"before."+f)),
    dependencies=localDependencies(locals),guards=relation.guards,updates=[...relation.patch.values()],stable=[],changing=[];
  for(const guard of guards){
    if([...dependencies.inputs([guard]).keys()].some(name=>dynamic.has(name)))changing.push(guard);
    else stable.push(guard);
  }
  // All invariant and postcondition guards remain in the repeated unit.
  // Predicates over unchanged coordinates need only be observed once.
  const guarded=changing.length>0,offset=guarded?1:0,
    fields=written.map((field,i)=>({field,name:"v"+i,type:updates[i].type}));
  const scalar=fields.length===1&&!guarded,vector=fields.every(f=>f.type==="int"),
    members=[...(guarded?[{name:"admitted",type:"bool"}]:[]),...fields.map(({name,type})=>({name,type}))],
    type=scalar?fields[0].type:vector?"ints":nativeRecordType(members),seed=variable("state",type);
  const product=values=>scalar?values[0]:vector?node("ints","ints",...values):node("record",type,...members.flatMap((f,i)=>[label(f.name),values[i]]));
  const readField=(value,i)=>scalar?value:vector?node("ints_get","int",value,integer(i),integer(0)):
    node("field",members[i].type,value,label(members[i].name));
  const accepted=value=>vector?node("eq","bool",readField(value,0),integer(1)):readField(value,0);
  const status=value=>vector?integer(value?1:0):bool(value);
  const captured=[...dependencies.inputs([...guards,...updates])].filter(([name])=>!dynamic.has(name))
    .sort(([a],[b])=>a<b?-1:a>b?1:0);
  const parameters=[{name:"state",type},...captured.map(([,type],i)=>({name:"capture"+i,type}))],
    environment=new Map(fields.map((f,i)=>["before."+f.field,readField(seed,i+offset)]));
  captured.forEach(([name,type],i)=>environment.set(name,variable("capture"+i,type)));
  const read=e=>e.name.startsWith("before.")?current.get(e.name.slice(7)):e,
    initial=product([...(guarded?[status(true)]:[]),...fields.map(f=>current.get(f.field))]),
    args=captured.map(([name,type])=>read(variable(name,type))),
    entry=new Map(parameters.map((p,i)=>[p.name,i===0?initial:args[i-1]]));
  const admission=[node("gte","bool",count,integer(0))];
  if(stable.length){
    const [condition]=localProjection([conjunction(stable)],locals,dependencies,environment,parameters,define);
    const value=bind(rewrite([condition],e=>entry.get(e.name))[0]);
    admission.push(node("or","bool",node("eq","bool",count,integer(0)),value));
  }
  if(!fields.length)return {guards:[conjunction(admission)],patch:new Map(),method:"stable-admission"};
  const [test]=localProjection([conjunction(changing)],locals,dependencies,environment,parameters,define),
    next=localProjection(updates,locals,dependencies,environment,parameters,define);
  const success=product([...(guarded?[status(true)]:[]),...next]);
  // Returning the seed after rejection is a genuine absorbing state.
  // The ordinary index-independent iteration evaluator can stop at it.
  const failure=guarded?product([status(false),...fields.map((_,i)=>readField(seed,i+offset))]):undefined;
  const body=guarded?select(accepted(seed),select(test,success,failure),seed):success;
  const used=refs([body]),stepCaptures=parameters.slice(1).flatMap((p,i)=>used.has(p.name)?[{parameter:p,value:args[i]}]:[]);
  const callee=define(declaration([parameters[0],{name:"index",type:"int"},...stepCaptures.map(c=>c.parameter)],type,body));
  const result=bind({op:"iterate",callee,type,args:[count,initial,...stepCaptures.map(c=>c.value)]});
  if(guarded)admission.push(accepted(result));
  return {guards:[conjunction(admission)],patch:new Map(fields.map((f,i)=>[f.field,bind(readField(result,i+offset))])),
    method:"native-recurrence",stateType:type,guarded,captureCount:stepCaptures.length};
}
