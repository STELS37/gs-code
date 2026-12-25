// Wide exact integer ABI: ordinary source expressions, one shared
// packed region, and GS-owned limb transitions. The host plans storage
// and emits a canonical GS program; it never evaluates an arithmetic node.
import {compileNative,validateNativeProgram,nativeFunctionTotal,nativeArguments} from "./native-language.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots} from "./native-expression-graph.mjs";
import {compileNativeRecordBuffer} from "./native-record-buffer.mjs";
import {compileNativeLinuxRegions} from "./native-machine-linux-regions.mjs";
import {verifyNativeLinuxRegions} from "./native-machine-linux-regions-verify.mjs";
import {typedRecordCoordinate} from "./native-exact-layout.mjs";
import {hasFixedCoordinates as fixedCoordinates,coordinates,projection,pathKey,projectFixedNativeNode,NativeFixedProjectionUnsupported} from "./native-fixed-projection.mjs";
import {nativeRecordFields,nativeChoiceCases,nativeRecordType} from "./native-values.mjs";
import {nativeSequenceBuilderPlan,nativeConcatBuilderPlan} from "./native-owned-sequence.mjs";
import {exactValueType as collectionValue,exactSequenceElement as sequenceElement,fixedExactShape,magnitudeBits as bitLength,exactLimbCount as limbCount,exactArgumentShape,exactSequenceShape,exactRecordShape,exactChoiceShape,emptyExactShape,mergeExactShapes,exactValueCapacities,exactCompactPlan,compactExactInputType,compactAggregateCount,packExactValue,unpackExactValue,physicalExtent,own,ExactArenaCapacityError} from "./native-exact-layout.mjs";
import {machineValueArena} from "./native-machine-storage.mjs";
import {machineDemandSchedule} from "./native-machine-schedule.mjs";
import {readSelfhostSource,integerArenaModule} from "./selfhost/modules.mjs";
import {hashObject} from "./snapshot.mjs";

const fail=message=>{throw Error("GS integer arena: "+message);};
const scalar=t=>t==="int"||t==="bool";

const comparison=Object.freeze({eq:0,ne:1,lt:2,lte:3,gt:4,gte:5});
const logic=Object.freeze({and:0,or:1,not:2});
const collectionTerm=(op,type,...args)=>({op,type,args});
const collectionInt=n=>({op:"literal",type:"int",value:String(n)});
const collectionBool=value=>({op:"literal",type:"bool",value});
const kernelSource=()=>readSelfhostSource(integerArenaModule);
function sourceFunction(input,name){
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn||!collectionValue(fn.resultType)||fn.parameters.some(p=>!collectionValue(p.type)))
    fail("expected exact integer, Boolean, text or recursively structured value");
  return {program,fn};
}
function argumentCapacity(fn,argumentBits){
  if(argumentBits!==undefined&&typeof argumentBits!=="number"&&(!argumentBits||typeof argumentBits!=="object"||Array.isArray(argumentBits)))
    fail("invalid argument capacity");
  if(typeof argumentBits==="object"&&Object.keys(argumentBits).some(name=>!fn.parameters.some(p=>p.name===name)))fail("unknown argument capacity");
  const used=new Set(fn.parameters.map(p=>p.name));let serial=0;
  return fn.parameters.flatMap(p=>{
    const rows=coordinates(p.type),specified=typeof argumentBits==="number"?argumentBits:
      argumentBits&&Object.hasOwn(argumentBits,p.name)?argumentBits[p.name]:undefined;
    if(specified!==undefined&&typeof specified!=="number"&&(!specified||typeof specified!=="object"||Array.isArray(specified)))
      fail("invalid bit capacity for "+p.name);
    if(typeof specified==="object"&&Object.keys(specified).some(k=>!rows.some(c=>c.path.join(".")===k)))
      fail("unknown fixed coordinate capacity for "+p.name);
    return rows.map(c=>{
      const {path,type,maxTag}=c,tag=maxTag!==undefined;
      const bits=tag?bitLength(BigInt(maxTag)):type==="bool"?1:
        (typeof specified==="number"?specified:
          specified&&Object.hasOwn(specified,path.join("."))?specified[path.join(".")]:undefined)??64;
      if(!Number.isSafeInteger(bits)||bits<0)fail("invalid bit capacity for "+p.name);
      let name=p.name;
      if(path.length){do{name="gs_arena_arg_"+serial++;}while(used.has(name));used.add(name);}
      return {name,type,bits,argument:p.name,path,...(tag?{maxTag}:{})};
    });
  });
}
function inlineGraph(program,fn,parameters){
  const byName=new Map(program.functions.map(f=>[f.name,f])),memo=new Map();
  const identities=new WeakMap();let serial=0;
  const identity=e=>{if(!identities.has(e))identities.set(e,++serial);return identities.get(e);};
  function expand(f,args){
    if(!nativeFunctionTotal(program,f.name))fail("call does not establish totality: "+f.name);
    const key=f.name+":"+args.map(identity).join(",");
    if(memo.has(key))return memo.get(key);
    const bindings=new Map(f.parameters.map((p,i)=>[p.name,args[i]]));
    const root=mapNativeExpressionGraph([f.body],(e,children)=>{
      if(e.op==="var")return bindings.get(e.name);
      if(e.op==="call"){
        const callee=byName.get(e.callee);
        if(!callee||!fixedCoordinates(callee.resultType)||callee.parameters.some(p=>!fixedCoordinates(p.type)))fail("unsupported fixed value call");
        return expand(callee,children);
      }
      return projectFixedNativeNode(e,children);
    })[0];
    const shared=projection(root.type,shareNativeExpressionRoots(root.leaves));
    memo.set(key,shared);return shared;
  }
  return expand(fn,parameters);
}
// Plan a finite, source-owned Karatsuba family. Splits are keyed by
// physical capacities rather than source occurrences. Operand halves
// are views into the same arena, and each child reuses one workspace.
function multiplicationPlans(values,threshold,enabled){
  const plans=new Map();
  function plan(na,nb){
    const key=na+":"+nb;
    if(plans.has(key))return plans.get(key);
    const k=Math.ceil(Math.max(na,nb)/2);
    if(!enabled||Math.min(na,nb)<threshold||Math.min(na,nb)<=k)return;
    const ha=na-k,hb=nb-k,
      low=plan(k,k),high=plan(ha,hb),difference=plan(k,k);
    // z0, z2, x, y, signed difference product, z0+z2, middle.
    const widths=[2*k,ha+hb,k,k,2*k,2*k+1,2*k+1],
      operands=[[],[],[],[],[2,3],[0,1],[5,4],[0,1,6]],
      layout=machineValueArena([...widths,0].map((n,i)=>({words:n+1,inputs:operands[i]})),7),
      localWords=layout.words,childWords=Math.max(low?.words??0,high?.words??0,difference?.words??0),
      name="bk_"+na+"_"+nb;
    const result={name,na,nb,k,ha,hb,low,high,difference,widths,offsets:layout.offsets,
      localWords,words:localWords+childWords};
    plans.set(key,result);
    return result;
  }
  const selected=new Map();let scratchWords=0;
  for(const [i,v] of values.entries())if(v.op==="mul"){
    const a=values[v.inputs[0]].limbs,b=values[v.inputs[1]].limbs,
      candidate=Math.min(a,b)>=2*threshold?plan(a,b):undefined;
    if(candidate){selected.set(i,candidate);scratchWords=Math.max(scratchWords,candidate.words);}
  }
  return {plans,selected,scratchWords,threshold};
}
function emitMultiplicationPlans(multiplication,prefix=""){
  const out=[],threshold=multiplication.threshold;
  for(const p of multiplication.plans.values()){
    const {na,nb,k,ha,hb,low,high,difference,widths,offsets,localWords}=p,name=prefix+p.name,
      ref=i=>"w+"+offsets[i],child="w+"+localWords,
      sub=(s,chosen,d,nd,a,ca,b,cb)=>chosen?
        prefix+chosen.name+"("+[s,d,nd,a,b,child].join(",")+")":
        "bi_mul_magnitude("+[s,d,nd,a,ca,b,cb].join(",")+")",
      slot=i=>ref(i)+","+widths[i],steps=[
        sub("s",low,ref(0),widths[0],"a",k,"b",k),
        sub("s0",high,ref(1),widths[1],"a+"+k,ha,"b+"+k,hb),
        "bi_difference(s1,"+slot(2)+",a+"+k+","+ha+",a,"+k+")",
        "bi_difference(s2,"+slot(3)+",b,"+k+",b+"+k+","+hb+")",
        sub("s3",difference,ref(4),widths[4],ref(2),k,ref(3),k),
        "bi_product_sign(s4,"+slot(4)+","+slot(2)+","+slot(3)+")",
        "bi_add(s5,"+slot(5)+","+slot(0)+","+slot(1)+",false)",
        "bi_add(s6,"+slot(6)+","+slot(5)+","+slot(4)+",false)"
      ];
    const merge="bi_merge(s7,d,nd,"+slot(0)+","+slot(6)+","+slot(1)+","+k+")";
    out.push("fn "+name+"_split(s:ints,d:int,nd:int,a:int,b:int,w:int)->ints=let "+
      steps.map((expr,i)=>"s"+i+"="+expr).join(",")+" in "+merge+";");
    out.push("fn "+name+"(s:ints,d:int,nd:int,a:int,b:int,w:int)->ints=let ua=bi_used(s,a,"+na+
      "),ub=bi_used(s,b,"+nb+") in bi_split_worth(s,a,ua,b,ub,"+threshold+","+na+","+nb+")?"+
      name+"_split(s,d,nd,a,b,w):bi_school(s,d,nd,a,ua,b,ub);");
    out.push("fn "+name+"_root(s:ints,d:int,nd:int,a:int,b:int,w:int)->ints=let ua=bi_used(s,a,"+na+
      "),ub=bi_used(s,b,"+nb+") in bi_split_worth(s,a,ua,b,ub,"+(2*threshold)+","+na+","+nb+")?"+
      name+"_split(s,d,nd,a,b,w):bi_school(s,d,nd,a,ua,b,ub);");
    out.push("fn "+name+"_signed(s:ints,d:int,nd:int,a:int,b:int,w:int)->ints=bi_finish("+
      name+"_root(s,d,nd,a,b,w),d,nd,bi_negative(s,a,"+na+")!=bi_negative(s,b,"+nb+"));");
  }
  return out;
}
function fixedGraph(program,fn,capacities){
  const parameters=shareNativeExpressionRoots(capacities.map(p=>({op:"var",type:p.type,name:p.name}))),
    argumentsByName=new Map(fn.parameters.map(p=>[p.name,[]]));
  for(const [i,p] of capacities.entries())argumentsByName.get(p.argument).push(parameters[i]);
  const root=inlineGraph(program,fn,fn.parameters.map(p=>projection(p.type,argumentsByName.get(p.name))));
  return {parameters,root};
}
function integerNodeBits(e,children){
  if(e.op==="literal")return e.type==="bool"?1:bitLength(BigInt(e.value));
  if(e.op==="add"||e.op==="sub")return Math.max(...children)+1;
  if(e.op==="mul")return children[0]+children[1];
  if(e.op==="neg")return children[0];
  if(e.op==="if")return Math.max(children[1],children[2]);
  if(Object.hasOwn(comparison,e.op)||Object.hasOwn(logic,e.op))return 1;
  fail("no exact machine projection for "+e.op);
}
function planIntegerArena(program,fn,capacities,reuse,lazy,threshold,karatsuba){
  const {parameters,root}=fixedGraph(program,fn,capacities),nodes=[],ids=new Map();
  for(const [i,p] of parameters.entries()){
    const cap=capacities[i],limbs=limbCount(cap.bits);
    ids.set(p,nodes.length);nodes.push({...cap,op:"var",limbs,words:limbs+1,inputs:[],initial:true});
  }
  const result=mapNativeExpressionGraph(root.leaves,(e,inputs=[])=>{
    if(ids.has(e))return ids.get(e);
    const bits=integerNodeBits(e,inputs.map(i=>nodes[i].bits));
    if(!Number.isSafeInteger(bits))fail("physical bit extent overflow");
    const limbs=limbCount(bits),id=nodes.length;
    nodes.push({op:e.op,type:e.type,bits,limbs,words:limbs+1,inputs,...(e.op==="literal"?{value:e.value}:{})});
    ids.set(e,id);return id;
  });
  const schedule=machineDemandSchedule(nodes,result,{lazy}),
    remap=new Map(schedule.order.map((old,i)=>[old,i])),
    ordered=schedule.order.map(i=>({...nodes[i],inputs:nodes[i].inputs.map(j=>remap.get(j)),
      guard:nodes[i].initial?1:schedule.demand[i]})),
    lifetimes=ordered.map((n,i)=>({...n,inputs:[...new Set([...n.inputs,...schedule.extra[schedule.order[i]].map(j=>remap.get(j))])]})),
    output=result.map(i=>remap.get(i)),storage=machineValueArena(lifetimes,output,{prefix:1,reuse});
  const values=ordered.map((n,i)=>Object.freeze({...n,offset:storage.offsets[i]})),
    guards=schedule.guards.map(g=>g.kind==="ref"?{...g,a:remap.get(g.a)}:g),
    multiplication=multiplicationPlans(values,threshold,karatsuba),
    words=storage.words+multiplication.scratchWords;
  if(!Number.isSafeInteger(words)||words>2147483648)fail("integer arena exceeds the 32-bit byte address domain");
  return {values,result:output,storage,guards,promoted:schedule.promoted,multiplication,words};
}
function encodeWords(n,limbs){
  n=BigInt(n);const words=[n<0n?1:0];if(n<0n)n=-n;
  for(let i=0;i<limbs;i++){words.push(Number(n&65535n));n>>=16n;}
  if(n!==0n)fail("integer exceeds physical limb capacity");
  return words;
}
function slotAdmission(v,offset){
  if(v.codeUnit)return "true";
  const top=v.bits===0?0:2**(v.bits-16*(v.limbs-1))-1,tag=v.maxTag!==undefined;
  let valid="bi_input(s,"+offset+","+v.limbs+","+top+","+(v.type==="bool"||tag||v.codeUnit===true)+")";
  if(tag){
    const words=encodeWords(BigInt(v.maxTag),v.limbs).slice(1);
    let upper="true";
    for(let i=0;i<words.length;i++){
      const at="bi_limb(s,"+offset+","+v.limbs+","+i+")";
      upper="("+at+"<"+words[i]+"||("+at+"=="+words[i]+"&&"+upper+"))";
    }
    valid+="&&"+upper;
  }
  return "("+valid+")";
}
function emitArenaSource(plan,{base=0,prefix="",entry="bi_execute",internal=false}={}){
  const {guards,multiplication}=plan,values=base?plan.values.map(v=>({...v,offset:v.offset+base})):plan.values,
    steps=[],declarations=emitMultiplicationPlans(multiplication,prefix);
  function guardSource(root){
    if(root<2)return root===1?"true":"false";
    const seen=new Set(),pending=[root];
    while(pending.length){
      const id=pending.pop();if(id<2||seen.has(id))continue;seen.add(id);
      const g=guards[id];if(g.kind!=="ref")pending.push(g.a,...(g.b===undefined?[]:[g.b]));
    }
    const name=id=>id===0?"false":id===1?"true":"g"+id;
    const definitions=[...seen].sort((a,b)=>a-b).map(id=>{
      const g=guards[id],expr=g.kind==="ref"?"bi_truth(s,"+values[g.a].offset+")":
        g.kind==="not"?"!"+name(g.a):name(g.a)+(g.kind==="and"?"&&":"||")+name(g.b);
      return name(id)+"="+expr;
    });
    return "(let "+definitions.join(",")+" in "+name(root)+")";
  }
  // A bounded declaration chain prevents a large source DAG from
  // becoming a single deeply nested mutable call expression.
  for(const [id,v] of values.entries()){
    if(v.initial)continue;
    const d=v.offset,n=v.limbs,args=v.inputs.map(i=>values[i]),
      [a,b,c]=args,slot=x=>x.offset+","+x.limbs,local=[];
    if(v.op==="literal"){
      const words=encodeWords(v.type==="bool"?BigInt(v.value):v.value,n);
      for(const [i,w] of words.entries())local.push(s=>"ints_set("+s+","+(d+i)+","+w+")");
    }else if(v.op==="add"||v.op==="sub")local.push(s=>"bi_add("+s+","+d+","+n+","+slot(a)+","+slot(b)+","+(v.op==="sub")+")");
    else if(v.op==="mul"){
      const candidate=multiplication.selected.get(id);
      local.push(s=>candidate?prefix+candidate.name+"_signed("+[s,d,n,a.offset,b.offset,base+plan.storage.words].join(",")+")":
        "bi_mul("+s+","+d+","+n+","+slot(a)+","+slot(b)+")");
    }
    else if(v.op==="neg")local.push(s=>"bi_neg("+s+","+d+","+n+","+slot(a)+")");
    else if(v.op==="if")local.push(s=>"bi_choose("+s+","+d+","+n+","+a.offset+","+slot(b)+","+slot(c)+")");
    else if(Object.hasOwn(comparison,v.op))local.push(s=>"bi_compare("+s+","+d+","+slot(a)+","+slot(b)+","+comparison[v.op]+")");
    else if(Object.hasOwn(logic,v.op))local.push(s=>"bi_logic("+s+","+d+","+a.offset+","+(b??a).offset+","+logic[v.op]+")");
    if(v.guard===1)steps.push(...local);
    else if(v.guard!==0){
      const name=prefix+"bi_guarded_"+declarations.length,body=local.reduce((s,step)=>step(s),"s");
      declarations.push("fn "+name+"(s:ints)->ints="+guardSource(v.guard)+"?"+body+":s;");
      steps.push(s=>name+"("+s+")");
    }
  }
  const chunks=[];
  for(let i=0;i<steps.length;i+=32){
    const name=prefix+"bi_execute_"+chunks.length,body=steps.slice(i,i+32).reduce((s,step)=>step(s),"s");
    declarations.push("fn "+name+"(s:ints)->ints="+body+";");chunks.push(name);
  }
  const valid=values.filter(v=>v.initial).map(v=>slotAdmission(v,String(v.offset))).join("&&")||"true";
  const body=chunks.reduce((s,name)=>name+"("+s+")","s");
  declarations.push("fn "+entry+"(s:ints)->ints="+(internal?body:valid+"?ints_set("+body+",0,1):s")+";");
  return declarations.join("\n");
}
// Sequence rows and scalar kernels are projections of the same native
// coordinates. A sequence reserves a count header and a homogeneous
// array of rows; only the admitted actual count is traversed.

const rowShape=fixedExactShape;
function shapeSpec(shape){
  return scalar(shape.type)?shape.coordinates[0].bits:
    Object.fromEntries(shape.coordinates.filter(c=>c.type==="int"&&c.maxTag===undefined).map(c=>[c.path.join("."),c.bits]));
}
function shapeFromSpec(type,spec){
  const p=argumentCapacity({parameters:[{name:"row",type}]},spec===undefined?undefined:{row:spec});
  return rowShape(type,p.map(c=>c.bits));
}
const mergeShapes=mergeExactShapes;
function fullShape(v){
  return v.maxCount===undefined?v.shape:exactSequenceShape(v.type,v.shape,v.maxCount,v.compact?.payloadWords,v.compact?.variableHeader);
}
function shapedNode(type,shape,fields){
  return shape.kind==="sequence"?{type,shape:shape.element,maxCount:shape.maxCount,
    ...(shape.compact?{compact:shape.compact,aggregateCount:compactAggregateCount(shape)}:{}),...fields}:{type,shape,...fields};
}
function kernelCapacities(fn,shapes){
  return argumentCapacity(fn,Object.fromEntries(fn.parameters.map((p,i)=>[p.name,shapeSpec(shapes[i])])));
}
function resultShape(fn,plan){
  return rowShape(fn.resultType,plan.result.map(i=>plan.values[i].bits));
}
// Finite horizon over the existing exact scalar graph. For an additive
// or selecting coordinate prove |next| <= max(|old|,B)+D, then charge D
// only once per iteration. Other recurrences use a saturated affine
// majorant of magnitude bit length, exponentiated in O(log count).
function foldCapacity(program,step,seed,others,count){
  if(!count)return seed;
  const caps=kernelCapacities(step,[seed,...others]),{parameters,root}=fixedGraph(program,step,caps),
    inputs=new Map(parameters.map((p,i)=>[p.name,caps[i]])),
    accumulator=new Set(caps.filter(c=>c.argument===step.parameters[0].name&&c.type==="int"&&c.maxTag===undefined).map(c=>c.name)),
    cap=34359738369n,clamp=n=>n>cap?cap:n,
    plus=(a,b)=>!a||!b?Math.max(a,b):Math.max(a,b)+1;
  const stats=new Map();
  mapNativeExpressionGraph(root.leaves,(e,children=[])=>{
    let pair;
    if(e.op==="var"){
      const p=inputs.get(e.name);pair=accumulator.has(e.name)?{a:1n,b:0n}:{a:0n,b:BigInt(p.bits)};
    }else if(e.op==="literal")pair={a:0n,b:BigInt(integerNodeBits(e,[]))};
    else if(e.op==="if")pair={a:children[1].a>children[2].a?children[1].a:children[2].a,b:children[1].b>children[2].b?children[1].b:children[2].b};
    else if(e.op==="neg")pair=children[0];
    else if(e.op==="mul")pair={a:clamp(children[0].a+children[1].a),b:clamp(children[0].b+children[1].b)};
    else if(e.op==="add"||e.op==="sub")pair={a:children[0].a>children[1].a?children[0].a:children[1].a,
      b:clamp((children[0].b>children[1].b?children[0].b:children[1].b)+1n)};
    else if(Object.hasOwn(comparison,e.op)||Object.hasOwn(logic,e.op))pair={a:0n,b:1n};
    else fail("unsupported exact recurrence "+e.op);
    stats.set(e,pair);return pair;
  });
  const accCaps=caps.filter(c=>c.argument===step.parameters[0].name),widths=[],unresolved=[];
  for(const [i,leaf] of root.leaves.entries()){
    const c=accCaps[i];
    if(c.type==="bool"||c.maxTag!==undefined){widths[i]=c.bits;continue;}
    const form=mapNativeExpressionGraph([leaf],(e,children=[])=>{
      const p=stats.get(e);
      if(p.a===0n)return {base:Number(p.b),delta:0,dependent:false};
      if(e.op==="var"&&e.name===c.name)return {base:0,delta:0,dependent:true};
      if(e.op==="neg")return children[0];
      if(e.op==="if"){
        const a=children[1],b=children[2];if(!a||!b)return;
        return {base:Math.max(a.base,b.base),delta:Math.max(a.delta,b.delta),dependent:a.dependent||b.dependent};
      }
      if(e.op==="add"||e.op==="sub"){
        const [a,b]=children;if(!a||!b||a.dependent===b.dependent)return;
        const x=a.dependent?a:b,y=a.dependent?b:a;
        return {...x,delta:plus(x.delta,y.base)};
      }
    })[0];
    if(!form){unresolved.push(i);continue;}
    const base=Math.max(c.bits,form.base);
    widths[i]=form.delta?plus(base,form.delta+bitLength(BigInt(count-1))):base;
  }
  if(unresolved.length){
    let a=0n,b=0n;
    for(const [i,leaf] of root.leaves.entries())if(accCaps[i].type==="int"&&accCaps[i].maxTag===undefined){
      const p=stats.get(leaf);if(p.a>a)a=p.a;if(p.b>b)b=p.b;
    }
    let n=BigInt(count),m=BigInt(Math.max(0,...seed.coordinates.map(c=>c.bits))),initial=m;
    while(n){
      if(n&1n)m=clamp(a*m+b);
      n>>=1n;if(n){b=clamp(a*b+b);a=clamp(a*a);}
    }
    const bound=Number(m>initial?m:initial);
    if(bound>=Number(cap))fail("recurrence exceeds physical address domain");
    // Cross-coordinate reads can depend on any accumulator coordinate.
    // A global bound therefore applies to every integer accumulator.
    for(const [i,c] of accCaps.entries())if(c.type==="int"&&c.maxTag===undefined)widths[i]=bound;
  }
  return rowShape(seed.type,widths);
}

function planIntegerCollections(program,fn,options,parameterShapes){
  if(!parameterShapes)for(const [label,value,allowed] of [
    ["argumentBits",options.argumentBits,fn.parameters.map(p=>p.name)],
    ["collectionLengths",options.collectionLengths,fn.parameters.filter(p=>!fixedCoordinates(p.type)).map(p=>p.name)],
    ["compactInputs",options.compactInputs,fn.parameters.map(p=>p.name)]
  ]){
    if(value!==undefined&&typeof value!=="number"&&(!value||typeof value!=="object"||Array.isArray(value)))
      fail("invalid "+label);
    if(value&&typeof value==="object"&&Object.keys(value).some(k=>!allowed.includes(k)))fail("unknown "+label+" coordinate");
  }
  const byName=new Map(program.functions.map(f=>[f.name,f])),names=new Set(byName.keys()),
    nodes=[],kernels=[],cache=new Map(),fixedCache=new WeakMap(),memo=new Map(),refs=new Map();
  const {reuse=true,lazy=true,karatsubaThreshold:threshold=16,multiplication="auto"}=options;
  let serial=0;
  function fresh(){
    let name;do{name="gs_collection_expr_"+serial++;}while(names.has(name));names.add(name);return name;
  }
  // A directory output is an owned append-only construction during
  // evaluation. Its immutable published value never aliases a source.
  function rowPayloadBound(v,shape){
    if(hashObject(v.shape)===hashObject(shape)&&v.compact)return BigInt(v.compact.payloadWords);
    if(v.aggregateCount!==undefined&&shape.kind==="sequence"&&shape.element.coordinates)
      return 2n*BigInt(v.maxCount)+BigInt(v.aggregateCount)*BigInt(shape.element.words);
    return BigInt(v.maxCount)*BigInt(shape.words);
  }
  function ownedDirectory(node){
    if(node.initial||node.compact||node.maxCount===undefined||!compactExactInputType(node.type))return node;
    let budget;
    const src=nodes[node.source];
    if(node.kind==="filter")budget=rowPayloadBound(src,node.shape);
    else if(node.kind==="map"&&node.aggregateCount!==undefined&&node.shape.kind==="sequence"&&node.shape.element.coordinates)
      budget=2n*BigInt(node.maxCount)+BigInt(node.aggregateCount)*BigInt(node.shape.element.words);
    else if(node.kind==="concat"||node.kind==="select"){
      const operands=(node.kind==="select"?node.inputs.slice(1):node.inputs).map(i=>rowPayloadBound(nodes[i],node.shape));
      budget=node.kind==="concat"?operands.reduce((a,b)=>a+b,0n):operands.reduce((a,b)=>a>b?a:b,0n);
    }else if(node.kind==="set"&&src.compact)budget=rowPayloadBound(src,node.shape)+BigInt(node.shape.words);
    if(budget===undefined)return node;
    const directory=4n+2n*BigInt(node.maxCount),padded=2n+BigInt(node.maxCount)*BigInt(node.shape.words);
    if(directory+budget>2147483648n||padded<=2147483648n&&4n*(directory+budget)>3n*padded)return node;
    const shape=exactSequenceShape(node.type,node.shape,node.maxCount,Number(budget)),
      aggregate=compactAggregateCount(shape);
    return {...node,compact:shape.compact,...(aggregate===undefined?{}:{
      aggregateCount:Math.min(node.aggregateCount??aggregate,aggregate)})};
  }
  function add(node){
    node=ownedDirectory(node);
    if(node.type==="text"&&node.maxCount!==undefined)node={...node,shape:exactSequenceShape("text",node.shape,node.maxCount).element};
    const id=nodes.length,extent=node.compact?BigInt(node.compact.directoryWords+node.compact.payloadWords):
      node.maxCount===undefined?BigInt(node.shape.words):2n+BigInt(node.maxCount)*BigInt(node.shape.words);
    // A producer that will be eliminated by demand fusion has no
    // physical rectangular extent. Defer the address-domain check
    // until dead stages and virtual rows have been resolved.
    nodes.push({...node,id,words:Number(extent>2147483648n?2147483649n:extent)});
    return id;
  }
  function ref(id){
    const n=nodes[id];if(!fixedCoordinates(n.type))return {type:n.type,id};
    let e=refs.get(id);if(!e){e={op:"var",type:n.type,name:fresh()};refs.set(id,e);}
    return {type:n.type,expr:e,id};
  }
  const scalarInputs=new Map();
  function register(id){
    const v=ref(id);if(v.expr)scalarInputs.set(v.expr.name,id);return v;
  }
  function derived(parameters,resultType,body){
    const name=fresh(),p=validateNativeProgram({schema:program.schema,functions:[...program.functions,
      {name,parameters,resultType,body,requires:[],ensures:[]}]});
    return {program:p,fn:p.functions.find(f=>f.name===name)};
  }
  function kernel(p,f,shapes){
    const key=hashObject([f.semanticHash,shapes]);
    if(cache.has(key))return cache.get(key);
    let plan,nested=false;
    if(fixedCoordinates(f.resultType)&&shapes.every(s=>s.coordinates)){
      try{plan=planIntegerArena(p,f,kernelCapacities(f,shapes),reuse,lazy,threshold,multiplication==="auto");}
      catch(e){
        const unsupported=e instanceof NativeFixedProjectionUnsupported||
          String(e.message).startsWith("GS integer arena: unsupported fixed value call")||
          String(e.message).startsWith("GS integer arena: no exact machine projection");
        if(!unsupported||!needsCollectionProjection(p,f))throw e;
      }
    }
    if(!plan){nested=true;plan=planIntegerCollections(p,f,options,shapes);}
    const k={id:kernels.length,fn:f,program:p,plan,nested,shape:nested?fullShape(plan.values[plan.result]):resultShape(f,plan),inputs:shapes};
    kernels.push(k);cache.set(key,k);return k;
  }
  // Does the sequence returned by a transition contain no more
  // items than its row parameter? This is a property of its lowered
  // demand DAG, not of the source name or the maximum row width.
  function rowLengthNonIncreasing(k){
    if(!k.nested||!sequenceElement(k.fn.resultType))return false;
    const rows=k.plan.values,source=rows.find(v=>v.initial&&v.name===k.fn.parameters[0].name)?.id;
    if(source===undefined||rows[source].maxCount===undefined)return false;
    const bounded=rows.map(()=>false);
    for(const v of rows){
      bounded[v.id]=v.id===source||v.maxCount===0||
        (["map","filter","set","slice"].includes(v.kind)&&bounded[v.source])||
        (["select","value-select"].includes(v.kind)&&v.inputs.slice(1).every(i=>bounded[i]))||
        (v.kind==="concat"&&v.inputs.some(i=>bounded[i])&&v.inputs.some(i=>rows[i].maxCount===0));
    }
    return !!bounded[k.plan.result];
  }
  function fixed(v){
    if(v.id!==undefined)return v.id;
    if(v.type==="text"&&v.expr?.op==="literal"){
      const text=v.expr.value,shape=exactArgumentShape("text",undefined,text.length);
      return add(shapedNode("text",shape,{kind:"text-literal",text,inputs:[]}));
    }
    if(!fixedCoordinates(v.type)||!v.expr)fail("expected fixed collection operand");
    const expr=shareNativeExpressionRoots([v.expr])[0];
    if(fixedCache.has(expr))return fixedCache.get(expr);
    const ids=new Set(),parameters=[];
    mapNativeExpressionGraph([expr],e=>{
      if(e.op==="var"&&!ids.has(e.name)){
        if(!scalarInputs.has(e.name))fail("unknown exact collection dependency");
        ids.add(e.name);parameters.push({name:e.name,type:e.type});
      }
    });
    const inputs=parameters.map(p=>scalarInputs.get(p.name)),d=derived(parameters,v.type,expr),
      k=kernel(d.program,d.fn,inputs.map(i=>fullShape(nodes[i]))),
      id=add({kind:"fixed",type:v.type,shape:k.shape,kernel:k,inputs});
    fixedCache.set(expr,id);return id;
  }
  // A nested reduction is often an accumulator-independent contribution
  // to a scalar recurrence. Extract its physical bound once, then reuse
  // the existing finite-horizon proof over the remaining scalar DAG.
  function collectionFoldCapacity(step,seed,others,count){
    if(!count)return seed;
    if(seed.coordinates&&others.every(s=>s.coordinates)){
      try{return foldCapacity(program,step,seed,others,count);}
      catch(error){if(!(error instanceof NativeFixedProjectionUnsupported)&&!needsCollectionProjection(program,step))throw error;}
    }
    const probe=planIntegerCollections(program,step,{...options,fuseCollections:false},[seed,...others]),
      rows=probe.values,acc=rows.find(v=>v.initial&&v.name===step.parameters[0].name).id,
      dependent=rows.map(()=>false);
    for(const v of rows)dependent[v.id]=v.id===acc||v.inputs.some(i=>dependent[i]);
    if(!dependent[probe.result])return mergeShapes(step.resultType,[seed,fullShape(rows[probe.result])]);
    if(!seed.coordinates){
      const bound=mergeShapes(step.resultType,[seed,fullShape(rows[probe.result])]),
        invariant=planIntegerCollections(program,step,{...options,fuseCollections:false},[bound,...others]);
      if(hashObject(mergeShapes(step.resultType,[bound,fullShape(invariant.values[invariant.result])]))===hashObject(bound))return bound;
      fail("no finite recurrence capacity for variable structured accumulator "+step.name);
    }
    // Probe-local declarations share the native function namespace with
    // the abstract recurrence parameters. Reserve their names before
    // introducing any new symbolic parameter or declaration.
    for(const k of probe.kernels)for(const f of k.program.functions)names.add(f.name);
    const parameters=[{name:fresh(),type:seed.type}],shapes=[],expressions=new Map([[acc,{op:"var",...parameters[0]}]]),
      declarations=new Map(program.functions.map(f=>[f.name,f]));
    function expression(id){
      if(expressions.has(id))return expressions.get(id);
      const v=rows[id];
      if(!fixedCoordinates(v.type))fail("dependent recurrence has a variable coordinate");
      let e;
      if(!dependent[id]){
        const p={name:fresh(),type:v.type};parameters.push(p);shapes.push(fullShape(v));e={op:"var",...p};
      }else if(v.kind==="fixed"&&!v.kernel.nested){
        const k=v.kernel;
        for(const f of k.program.functions)if(!declarations.has(f.name))declarations.set(f.name,f);
        e={op:"call",callee:k.fn.name,type:v.type,args:v.inputs.map(expression)};
      }else fail("no finite recurrence capacity for state-dependent collection observation "+step.name);
      expressions.set(id,e);return e;
    }
    const body=expression(probe.result);
    let name=fresh();while(declarations.has(name))name=fresh();
    const abstract=validateNativeProgram({schema:program.schema,functions:[...declarations.values(),{name,parameters,resultType:step.resultType,body,requires:[],ensures:[]}]});
    return foldCapacity(abstract,abstract.functions.find(f=>f.name===name),seed,shapes,count);
  }
  function sequence(v){
    const id=fixed(v);
    if(nodes[id].maxCount===undefined)fail("expected exact sequence operand");
    return id;
  }
  function fixedRef(id){return register(id);}
  const args=fn.parameters.map((p,i)=>{
    if(!collectionValue(p.type))fail("unsupported exact collection argument "+p.type);
    const spec=typeof options.argumentBits==="number"?options.argumentBits:own(options.argumentBits,p.name),
      countSpec=typeof options.collectionLengths==="number"?options.collectionLengths:own(options.collectionLengths,p.name),
      shape=parameterShapes?.[i]??exactArgumentShape(p.type,spec,countSpec,own(options.compactInputs,p.name));
    return register(add(shapedNode(p.type,shape,{kind:"argument",name:p.name,initial:true,inputs:[]})));
  });
  const identities=new WeakMap();let identitySerial=0;
  const identity=v=>{const key=v.expr??v;if(!identities.has(key))identities.set(key,++identitySerial);return identities.get(key);};
  function expand(f,args){
    if(!nativeFunctionTotal(program,f.name))fail("call does not establish totality: "+f.name);
    const key=f.name+":"+args.map(identity).join(",");
    if(memo.has(key))return memo.get(key);
    const bindings=new Map(f.parameters.map((p,i)=>[p.name,args[i]]));
    const root=mapNativeExpressionGraph([f.body],(e,children=[])=>{
      if(e.op==="var")return bindings.get(e.name);
      if(e.op==="literal")return {type:e.type,expr:e};
      if(e.op==="call")return expand(byName.get(e.callee),children);
      if(["map","seq_map","map_ints","filter","seq_filter","fold","seq_fold"].includes(e.op)){
        const source=sequence(children[0]),src=nodes[source],step=byName.get(e.callee),
          isFold=e.op==="fold"||e.op==="seq_fold",captures=children.slice(isFold?2:1).map(fixed),
          index=shapeFromSpec("int",32),other=[src.shape,index,...captures.map(i=>fullShape(nodes[i]))];
        if(!nativeFunctionTotal(program,step.name))fail("collection transition must establish totality");
        if(isFold&&sequenceElement(e.type)){
          const append=nativeSequenceBuilderPlan(step,{totalCall:name=>nativeFunctionTotal(program,name)});
          if(!append||append.kind!=="append"||!append.independent){
            const builder=nativeConcatBuilderPlan(step);
            if(!builder)fail("no finite append projection for "+step.name);
            const seed=sequence(children[1]),empty=e.type==="text"?{op:"literal",type:"text",value:""}:
              e.type==="ints"?collectionTerm("ints","ints"):collectionTerm("seq",e.type,{op:"literal",type:"text",value:sequenceElement(e.type)}),
              take=builder.guard?(builder.when?builder.guard:collectionTerm("not","bool",builder.guard)):collectionBool(true),
              d=derived(step.parameters.slice(1),e.type,collectionTerm("if",e.type,take,builder.suffix,empty)),
              k=kernel(d.program,d.fn,other),shape=mergeShapes(sequenceElement(e.type),[nodes[seed].shape,k.shape.element]);
            const bound=src.aggregateCount!==undefined&&rowLengthNonIncreasing(k)?
              Math.min(src.aggregateCount,src.maxCount*k.shape.maxCount):src.maxCount*k.shape.maxCount;
            return ref(add({kind:"concat-fold",type:e.type,shape,maxCount:physicalExtent(nodes[seed].maxCount+bound),
              source,seed,captures,kernel:k,inputs:[source,seed,...captures]}));
          }
          const seed=sequence(children[1]),take=append.guard?(append.when?append.guard:collectionTerm("not","bool",append.guard)):collectionBool(true);
          if(nodes[seed].maxCount===0&&src.shape.type==="int"&&append.width===1&&
            append.suffix[0].op==="var"&&append.suffix[0].name===step.parameters[1].name){
            const d=derived(step.parameters.slice(1),"bool",take),k=kernel(d.program,d.fn,other);
            return ref(add({kind:"filter",type:"ints",shape:src.shape,maxCount:src.maxCount,source,captures,kernel:k,inputs:[source,...captures]}));
          }
          const fields=[{name:"take",type:"bool"},...append.suffix.map((_,i)=>({name:"v"+i,type:"int"}))],
            type=nativeRecordType(fields),body=collectionTerm("record",type,
              {op:"literal",type:"text",value:"take"},take,...append.suffix.flatMap((v,i)=>
                [{op:"literal",type:"text",value:"v"+i},collectionTerm("if","int",take,v,collectionInt(0))])),
            d=derived(step.parameters.slice(1),type,body),k=kernel(d.program,d.fn,other),
            shape=shapeFromSpec("int",Math.max(nodes[seed].shape.coordinates[0].bits,
              ...k.shape.coordinates.filter(c=>c.path[0]!=="take").map(c=>c.bits)));
          return ref(add({kind:"append",type:e.type,shape,maxCount:physicalExtent(nodes[seed].maxCount+src.maxCount*append.width),
            source,seed,captures,kernel:k,width:append.width,inputs:[source,seed,...captures]}));
        }
        if(isFold){
          const seed=fixed(children[1]),shape=collectionFoldCapacity(step,fullShape(nodes[seed]),other,src.maxCount),
            k=kernel(program,step,[shape,...other]);
          return fixedRef(add(shapedNode(e.type,shape,{kind:"fold",source,seed,captures,kernel:k,inputs:[source,seed,...captures]})));
        }
        const k=kernel(program,step,other),filter=e.op==="filter"||e.op==="seq_filter",shape=filter?src.shape:k.shape;
        const aggregateCount=src.aggregateCount!==undefined&&(filter||rowLengthNonIncreasing(k))?src.aggregateCount:undefined;
        return ref(add({kind:filter?"filter":"map",type:e.type,shape,maxCount:src.maxCount,
          ...(aggregateCount===undefined?{}:{aggregateCount}),source,captures,kernel:k,inputs:[source,...captures]}));
      }
      if(e.op==="ints"||e.op==="seq"){
        const items=children.slice(e.op==="seq"?1:0).map(fixed),shape=mergeShapes(sequenceElement(e.type),items.map(i=>fullShape(nodes[i])));
        return ref(add({kind:"items",type:e.type,shape,maxCount:items.length,items,inputs:items}));
      }
      if(["seq_concat","ints_concat","text_concat"].includes(e.op)){
        const a=sequence(children[0]),b=sequence(children[1]),shape=mergeShapes(sequenceElement(e.type),[nodes[a].shape,nodes[b].shape]);
        return ref(add({kind:"concat",type:e.type,shape,maxCount:physicalExtent(nodes[a].maxCount+nodes[b].maxCount),inputs:[a,b]}));
      }
      if((e.op==="eq"||e.op==="ne")&&!fixedCoordinates(children[0].type)){
        const a=fixed(children[0]),b=fixed(children[1]);
        return fixedRef(add({kind:"equal-value",type:"bool",shape:shapeFromSpec("bool",1),negate:e.op==="ne",inputs:[a,b]}));
      }
      if(["seq_len","ints_len","text_len"].includes(e.op)){
        const source=sequence(children[0]),shape=shapeFromSpec("int",32);
        return fixedRef(add({kind:"length",type:"int",shape,source,inputs:[source]}));
      }
      if(["seq_get","ints_get","text_at"].includes(e.op)){
        const source=sequence(children[0]),index=fixed(children[1]),fallback=fixed(e.op==="text_at"?{type:"int",expr:collectionInt(-1)}:children[2]),
          shape=mergeShapes(e.type,[nodes[source].shape,fullShape(nodes[fallback])]);
        return fixedRef(add(shapedNode(e.type,shape,{kind:"get",source,index,fallback,inputs:[source,index,fallback]})));
      }
      if(e.op==="seq_set"||e.op==="ints_set"){
        const source=sequence(children[0]),index=fixed(children[1]),item=fixed(children[2]),
          shape=mergeShapes(sequenceElement(e.type),[nodes[source].shape,fullShape(nodes[item])]);
        return ref(add({kind:"set",type:e.type,shape,maxCount:nodes[source].maxCount,source,index,item,inputs:[source,index,item]}));
      }
      if(e.op==="if"&&sequenceElement(e.type)){
        const condition=fixed(children[0]),a=sequence(children[1]),b=sequence(children[2]),
          shape=mergeShapes(sequenceElement(e.type),[nodes[a].shape,nodes[b].shape]);
        return ref(add({kind:"select",type:e.type,shape,maxCount:Math.max(nodes[a].maxCount,nodes[b].maxCount),inputs:[condition,a,b]}));
      }
      if(e.op==="text_slice"){
        const source=sequence(children[0]),start=fixed(children[1]),end=fixed(children[2]),src=nodes[source];
        return ref(add({kind:"slice",type:"text",shape:src.shape,maxCount:src.maxCount,source,start,end,inputs:[source,start,end]}));
      }
      if(e.op==="record"&&!fixedCoordinates(e.type)){
        const named=new Map();
        for(let i=0;i<children.length;i+=2)named.set(children[i].expr.value,fixed(children[i+1]));
        const items=nativeRecordFields(e.type).map(f=>named.get(f.name)),shape=exactRecordShape(e.type,items.map(i=>fullShape(nodes[i])));
        return ref(add({kind:"record",type:e.type,shape,items,inputs:items}));
      }
      if(e.op==="field"&&!fixedCoordinates(children[0].type)){
        const source=fixed(children[0]),field=nodes[source].shape.fields.find(f=>f.name===children[1].expr.value);
        return fixedRef(add(shapedNode(e.type,field.shape,{kind:"field",source,fieldOffset:field.offset,inputs:[source]})));
      }
      if(e.op==="variant"&&!fixedCoordinates(e.type)){
        const cases=nativeChoiceCases(e.type),caseIndex=cases.findIndex(c=>c.name===children[1].expr.value),
          item=fixed(children[2]),shape=exactChoiceShape(e.type,cases.map((c,i)=>i===caseIndex?fullShape(nodes[item]):emptyExactShape(c.type)));
        return ref(add({kind:"variant",type:e.type,shape,item,caseIndex,inputs:[item]}));
      }
      if((e.op==="is_case"||e.op==="case_get")&&!fixedCoordinates(children[0].type)){
        const source=fixed(children[0]),src=nodes[source].shape,caseIndex=src.cases.findIndex(c=>c.name===children[1].expr.value);
        if(e.op==="is_case")return fixedRef(add({kind:"case-test",type:"bool",shape:shapeFromSpec("bool",1),source,caseIndex,inputs:[source]}));
        const fallback=fixed(children[2]),shape=mergeShapes(e.type,[src.cases[caseIndex].shape,fullShape(nodes[fallback])]);
        return fixedRef(add(shapedNode(e.type,shape,{kind:"case-get",source,caseIndex,fallback,inputs:[source,fallback]})));
      }
      if(e.op==="if"&&!fixedCoordinates(e.type)){
        const condition=fixed(children[0]),a=fixed(children[1]),b=fixed(children[2]),shape=mergeShapes(e.type,[fullShape(nodes[a]),fullShape(nodes[b])]);
        return ref(add(shapedNode(e.type,shape,{kind:"value-select",inputs:[condition,a,b]})));
      }
      if(!fixedCoordinates(e.type)||children.some(c=>!c.expr))fail("no exact collection projection for "+e.op);
      return {type:e.type,expr:{...e,args:children.map(c=>c.expr)}};
    })[0];
    memo.set(key,root);return root;
  }
  const output=expand(fn,args);
  let result=fixed(output);
  // Discard construction stages with no semantic consumer. Retain all
  // public argument extents, which are admitted together at entry.
  const needed=new Set(),pending=[result];
  while(pending.length){
    const i=pending.pop();if(needed.has(i))continue;needed.add(i);pending.push(...nodes[i].inputs);
  }
  for(const v of nodes)if(v.initial)needed.add(v.id);
  const retained=nodes.filter(v=>needed.has(v.id)),remap=new Map(retained.map((v,i)=>[v.id,i]));
  for(const [i,v] of retained.entries()){
    v.id=i;v.inputs=v.inputs.map(j=>remap.get(j));
    for(const key of ["source","seed","index","item","fallback","start","end"])if(v[key]!==undefined)v[key]=remap.get(v[key]);
    for(const key of ["captures","items"])if(v[key])v[key]=v[key].map(j=>remap.get(j));
  }
  nodes.length=0;for(const v of retained)nodes.push(v);
  result=remap.get(result);
  const usedKernels=new Set(nodes.map(v=>v.kernel).filter(Boolean));
  for(let i=kernels.length-1;i>=0;i--)if(!usedKernels.has(kernels[i]))kernels.splice(i,1);
  if(options.fuseCollections!==false)fuseIntegerCollectionStages(nodes,result);
  for(const node of nodes)physicalExtent(node.words);
  // Only a terminal owned collection can be moved to a lazy tail:
  // no earlier stage or nested kernel has a live reference to it.
  const tail=!!options.growMemory&&!parameterShapes&&!nodes[result].initial&&
      nodes[result].maxCount!==undefined&&nodes[result].words>32768,
    storage=machineValueArena(tail?nodes.map((v,i)=>i===result?{...v,words:1}:v):nodes,result,{prefix:1,reuse}),
    scratchWords=Math.max(0,...kernels.map(k=>k.plan.words)),workspaceWords=physicalExtent(storage.words+scratchWords),
    words=physicalExtent(workspaceWords+(tail?nodes[result].words:0)),
    values=nodes.map((n,i)=>({...n,offset:tail&&i===result?workspaceWords:storage.offsets[i]}));
  return {values,kernels,result,storage,words,scratchWords,...(tail?{workspaceWords}:{})};
}
// A private single-consumer producer can be traversed directly by its
// downstream stage. Preserve its own logical index, but retain only
// one row and a count instead of its maximum materialized extent.
function fuseIntegerCollectionStages(nodes,result){
  const uses=nodes.map(()=>0);uses[result]++;
  for(const v of nodes)for(const i of v.inputs)uses[i]++;
  const streamable=v=>["map","filter","fold","append","concat-fold"].includes(v.kind),
    producer=v=>v.kind==="map"||v.kind==="filter"||v.kind==="append"&&v.width===1&&nodes[v.seed].maxCount===0;
  for(let i=nodes.length-1;i>=0;i--){
    const sink=nodes[i];
    if(sink.virtual||!streamable(sink))continue;
    const chain=[];let source=sink.source;
    while(source!==undefined&&uses[source]===1&&!nodes[source].virtual&&producer(nodes[source])){
      const p=nodes[source];chain.unshift(source);p.virtual=true;p.words=p.kind==="filter"?2:2+p.shape.words;source=p.source;
    }
    if(chain.length){
      sink.stream=chain;sink.leafSource=source;
      sink.inputs=[...new Set([...sink.inputs,...chain.flatMap(j=>[j,...nodes[j].inputs])])];
    }
  }
}
function emitIntegerCollections(plan,{base:region=0,prefix="",entry="bi_execute",internal=false}={}){
  const {kernels,storage}=plan,base=region+storage.words,
    values=region?plan.values.map(v=>({...v,offset:v.offset+region})):plan.values,
    decls=[],stages=[],copies=new Map(),equalities=new Map(),admissions=new Map();
  const call=(name,s,...args)=>name+"("+[s,...args].join(",")+")",
    at=(base,offset)=>offset?"("+base+"+"+offset+")":String(base),
    rowAt=(a,i,shape)=>"("+a+"+2+("+i+")*"+shape.words+")",
    directory=(shape,a)=>shape.compact.variableHeader?"(4+2*"+size(a)+")":String(shape.compact.directoryWords),
    directoryOffset=(a,i)=>call("bi_directory_offset","s",a,i),
    sourceRow=(a,i,shape)=>shape.compact?call("bi_directory_row","s",a,i,directory(shape,a)):rowAt(a,i,shape.element),
    row=(v,i)=>v.compact&&!v.virtual?sourceRow(v.offset,i,fullShape(v)):rowAt(v.offset,v.virtual?"0":i,v.shape),
    size=a=>"bi_size(s,"+a+")",length=v=>size(v.offset),
    tagAt=(s,a,shape)=>call("bi_index",s,a,shape.tag.limbs);
  function fn(name,params,type,body){decls.push("fn "+name+"("+params+")->"+type+"="+body+";");return name;}
  const mutable=(name,params,body)=>fn(name,"s:ints"+(params?","+params:""),"ints",body);
  const sameFixed=(a,b)=>a.coordinates&&b.coordinates&&a.words===b.words&&a.coordinates.every((c,i)=>c.limbs===b.coordinates[i].limbs);
  function assign(s,d,a,nd,na){
    return nd===na?call("bi_move",s,d,a,nd+1):call("bi_assign",s,d,nd,a,na);
  }
  function assignCoordinate(s,d,dc,a,ac){
    if(dc.codeUnit&&ac.codeUnit)return call("bi_move",s,d,a,1);
    if(ac.codeUnit){
      // Promote the raw unsigned unit into an ordinary signed slot.
      const clear=call("ints_set",s,d,0),low=call("bi_move",clear,at(d,1),a,1);
      if(dc.limbs===1)return low;
      return call("bi_zero_extend",low,d,dc.limbs);
    }
    if(dc.codeUnit)fail("text coordinates require canonical code-unit producers");
    return assign(s,d,a,dc.limbs,ac.limbs);
  }
  function writeLiteral(s,d,limbs,n){
    return encodeWords(n,limbs).reduce((state,w,i)=>call("ints_set",state,at(d,i),w),s);
  }
  // Physical extent is a demand on a value, not its maximum shape.
  function extent(shape,a){
    if(shape.kind!=="sequence")return String(shape.words);
    return shape.compact?"("+directory(shape,a)+"+"+directoryOffset(a,size(a))+")":
      "(2+"+size(a)+"*"+shape.element.words+")";
  }
  function copy(s,d,ds,a,as){
    if(ds.type!==as.type)fail("inconsistent collection coordinates");
    if(ds.coordinates){
      if(!as.coordinates||ds.coordinates.length!==as.coordinates.length)fail("inconsistent collection coordinates");
      if(sameFixed(ds,as))return call("bi_move",s,d,a,ds.words);
      return ds.coordinates.reduce((state,c,i)=>assignCoordinate(state,at(d,c.offset),c,at(a,as.coordinates[i].offset),as.coordinates[i]),s);
    }
    if(ds.compact){
      // A copied directory retains its relative offsets even at a
      // different region address. Copy only its active table and
      // actual payload; inactive reserved words have no meaning.
      if(!as.compact||hashObject(ds)!==hashObject(as))fail("incompatible compact value copy");
      if(ds.compact.variableHeader)return call("bi_move",s,d,a,extent(as,a));
      // Commit the fixed directory even for an empty terminal result.
      // Copying its last word is safe whether that offset is active
      // or dormant, including a full directory.
      const last=ds.compact.directoryWords-1,
        table=call("bi_move",call("bi_move",s,at(d,last),at(a,last),1),d,a,"4+2*"+size(a)),
        used=directoryOffset(a,size(a));
      return call("bi_move",table,at(d,ds.compact.directoryWords),at(a,as.compact.directoryWords),used);
    }
    const key=hashObject([ds,as]);
    let name=copies.get(key);
    if(!name){
      name=prefix+"bi_value_copy_"+copies.size;copies.set(key,name);
      let body;
      if(ds.kind==="sequence"){
        let contents;
        if(!as.compact&&sameFixed(ds.element,as.element))contents=call("bi_move","s","d+2","a+2",size("a")+"*"+as.element.words);
        else{
          const step=mutable(name+"_row","i:int,d:int,a:int",copy("s",rowAt("d","i",ds.element),ds.element,sourceRow("a","i",as),as.element));
          contents="iterate("+step+","+size("a")+",s,d,a)";
        }
        body=call("bi_store_size",contents,"d",size("a"));
      }else if(ds.kind==="record"){
        body=ds.fields.reduce((s,f,i)=>copy(s,at("d",f.offset),f.shape,at("a",as.fields[i].offset),as.fields[i].shape),"s");
      }else{
        const tag=tagAt("s","a",as);
        let payload="s";
        for(let i=ds.cases.length-1;i>=0;i--){
          const c=ds.cases[i],src=as.cases[i];
          payload=tag+"=="+i+"?"+copy("s",at("d",c.offset),c.shape,at("a",src.offset),src.shape)+":"+payload;
        }
        body=assign("("+payload+")","d","a",ds.tag.limbs,as.tag.limbs);
      }
      mutable(name,"d:int,a:int",body);
    }
    return call(name,s,d,a);
  }
  const ownsDirectory=v=>!!v.compact&&!v.virtual;
  function initDirectory(s,v){
    return ownsDirectory(v)?call("bi_store_size",call("ints_set",s,v.offset+v.compact.directoryWords-1,0),v.offset+2,0):s;
  }
  function appendExtent(name,v){
    if(!ownsDirectory(v))return undefined;
    const d=String(v.offset),address=row(v,"j");
    return mutable(name,"j:int",call("bi_store_size","s",d+"+4+2*j",
      directoryOffset(d,"j")+"+"+extent(v.shape,address)));
  }
  function writeRow(name,v,s,j,a,shape){
    const append=appendExtent(name,v),copied=copy(s,row(v,j),v.shape,a,shape);
    return append?call(append,copied,j):copied;
  }
  function copySequence(name,d,a){
    if(!ownsDirectory(d)&&!a.compact&&sameFixed(d.shape,a.shape))
      return mutable(name,"start:int",call("bi_move","s",row(d,"start"),row(a,"0"),length(a)+"*"+a.shape.words));
    const step=mutable(name+"_row","i:int,start:int",writeRow(name+"_advance",d,"s","start+i",row(a,"i"),a.shape));
    return mutable(name,"start:int","iterate("+step+","+length(a)+",s,start)");
  }
  function fixedEqual(as,bs,a,b){
    const ac=new Map(as.coordinates.map(c=>[pathKey(c.path),c])),bc=new Map(bs.coordinates.map(c=>[pathKey(c.path),c]));
    const compare=path=>{
      const x=ac.get(pathKey(path)),y=bc.get(pathKey(path));
      if(x.codeUnit&&y.codeUnit)return call("ints_get","s",at(a,x.offset),0)+"=="+call("ints_get","s",at(b,y.offset),0);
      if(x.codeUnit||y.codeUnit){
        const raw=x.codeUnit?x:y,wide=x.codeUnit?y:x,ra=at(x.codeUnit?a:b,raw.offset),wa=at(x.codeUnit?b:a,wide.offset);
        return "("+call("ints_get","s",wa,0)+"==0&&"+call("bi_used","s",wa,wide.limbs)+"<=1&&"+
          call("ints_get","s",ra,0)+"=="+call("bi_limb","s",wa,wide.limbs,0)+")";
      }
      return call("bi_order","s",at(a,x.offset),x.limbs,at(b,y.offset),y.limbs)+"==0";
    };
    function walk(type,path){
      if(scalar(type))return compare(path);
      const fields=nativeRecordFields(type);
      if(fields)return fields.map(f=>"("+walk(f.type,[...path,f.name])+")").join("&&")||"true";
      const p=[...path,"$tag"],tag=ac.get(pathKey(p)),ordinal=call("bi_index","s",at(a,tag.offset),tag.limbs);
      return [compare(p),...nativeChoiceCases(type).map((c,i)=>"("+ordinal+"!="+i+"||("+walk(c.type,[...path,"$case",c.name])+"))")].join("&&");
    }
    return walk(as.type,[]);
  }
  function equal(as,bs,a,b){
    if(as.coordinates)return fixedEqual(as,bs,a,b);
    const key=hashObject([as,bs]);let name=equalities.get(key);
    if(!name){
      name=prefix+"bi_value_equal_"+equalities.size;equalities.set(key,name);
      let body;
      if(as.kind==="sequence"){
        const step=fn(name+"_row","ok:bool,i:int,s:ints,a:int,b:int","bool","ok&&("+equal(as.element,bs.element,sourceRow("a","i",as),sourceRow("b","i",bs))+")");
        body=size("a")+"=="+size("b")+"&&iterate("+step+","+size("a")+",true,s,a,b)";
      }else if(as.kind==="record"){
        body=as.fields.map((f,i)=>"("+equal(f.shape,bs.fields[i].shape,at("a",f.offset),at("b",bs.fields[i].offset))+")").join("&&")||"true";
      }else{
        const tag=tagAt("s","a",as);
        body=[tag+"=="+tagAt("s","b",bs),...as.cases.map((c,i)=>"("+tag+"!="+i+"||("+equal(c.shape,bs.cases[i].shape,at("a",c.offset),at("b",bs.cases[i].offset))+"))")].join("&&");
      }
      fn(name,"s:ints,a:int,b:int","bool",body);
    }
    return call(name,"s",a,b);
  }
  function admit(shape,a,available=String(shape.words)){
    if(shape.coordinates){
      const checks=shape.coordinates.map(c=>slotAdmission(c,at(a,c.offset))).filter(c=>c!=="true");
      if(available!==String(shape.words))checks.unshift("("+available+")>="+shape.words);
      return checks.join("&&")||"true";
    }
    const key=hashObject(shape);let name=admissions.get(key);
    if(!name){
      name=prefix+"bi_value_admit_"+admissions.size;admissions.set(key,name);
      let body;
      if(shape.kind==="sequence"){
        body="z>=2&&"+size("a")+"<="+shape.maxCount;
        if(shape.compact){
          const header=directory(shape,"a"),off=i=>directoryOffset("a",i),
            start=off("i"),end=off("i+1"),final=off(size("a")),address="(a+"+header+"+p)",
            check=admit(shape.element,address,"(q-p)"),
            span="let p="+start+",q="+end+" in p<=q&&q<="+final+
              "&&("+check+")&&"+extent(shape.element,address)+"==q-p",
            step=fn(name+"_row","ok:bool,i:int,s:ints,a:int","bool","ok&&("+span+")");
          body+="&&"+header+"<=z&&"+off("0")+"==0&&"+final+"<="+shape.compact.payloadWords+
            "&&"+header+"+"+final+"<=z&&iterate("+step+","+size("a")+",true,s,a)";
        }else{
          const check=admit(shape.element,sourceRow("a","i",shape));
          body+="&&"+extent(shape,"a")+"<=z";
          if(check!=="true"){
            const step=fn(name+"_row","ok:bool,i:int,s:ints,a:int","bool","ok&&("+check+")");
            body+="&&iterate("+step+","+size("a")+",true,s,a)";
          }
        }
      }else if(shape.kind==="record")body=["z>="+shape.words,...shape.fields.map(f=>"("+admit(f.shape,at("a",f.offset))+")")].join("&&");
      else{
        const tag=tagAt("s","a",shape);
        body=["z>="+shape.words,slotAdmission(shape.tag,"a"),...shape.cases.map((c,i)=>"("+tag+"!="+i+"||("+admit(c.shape,at("a",c.offset))+"))")].join("&&");
      }
      fn(name,"s:ints,a:int,z:int","bool",body);
    }
    return call(name,"s",a,available);
  }
  function kernelName(k){return prefix+"bi_collection_kernel_"+k.id;}
  for(const k of kernels){
    const options={base,prefix:kernelName(k)+"_",entry:kernelName(k),internal:true};
    decls.push(k.nested?emitIntegerCollections(k.plan,options):emitArenaSource(k.plan,options));
  }
  function invokeKernel(k,s,args){
    const params=k.plan.values.filter(v=>v.initial);
    for(const [i,p] of k.fn.parameters.entries()){
      const a=args[i];
      if(k.nested){
        const v=params.find(v=>v.name===p.name),shape=fullShape(v);
        s=a.index!==undefined?call("bi_index_slot",s,base+v.offset,a.index):copy(s,base+v.offset,shape,a.base,a.shape);
        continue;
      }
      const slots=params.filter(v=>v.argument===p.name);
      if(a.index!==undefined){
        if(slots.length!==1||slots[0].limbs!==2)fail("invalid physical loop index");
        s=call("bi_index_slot",s,base+slots[0].offset,a.index);continue;
      }
      for(const [j,v] of slots.entries()){
        const c=a.shape.coordinates[j];
        s=assignCoordinate(s,base+v.offset,v,at(a.base,c.offset),c);
      }
    }
    return call(kernelName(k),s);
  }
  function kernelResult(k){
    const v=k.plan.values[k.plan.result];
    return {...v,offset:base+v.offset};
  }
  function outputSlots(k){
    if(k.nested){
      const v=kernelResult(k);
      return v.shape.coordinates.map(c=>({...c,offset:v.offset+c.offset}));
    }
    return k.plan.result.map(i=>({...k.plan.values[i],offset:base+k.plan.values[i].offset}));
  }
  function storeKernel(k,s,d,shape){
    if(k.nested){const v=kernelResult(k);return copy(s,d,shape,v.offset,fullShape(v));}
    const slots=outputSlots(k);
    return shape.coordinates.reduce((state,c,i)=>assign(state,at(d,c.offset),slots[i].offset,c.limbs,slots[i].limbs),s);
  }
  const fixedOperand=v=>({base:v.offset,shape:fullShape(v)});
  for(const v of values){
    if(v.initial||v.virtual)continue;
    const name=prefix+"bi_collection_stage_"+v.id,d=String(v.offset),src=v.source===undefined?undefined:values[v.source],k=v.kernel;
    let body;
    if(v.kind==="fixed"){
      const store=mutable(name+"_store","",storeKernel(k,"s",d,fullShape(v)));
      body=call(store,invokeKernel(k,"s",v.inputs.map(i=>fixedOperand(values[i]))));
    }else if(v.kind==="length")body=call("bi_index_slot","s",d,length(src));
    else if(v.kind==="items"){
      const contents=v.items.reduce((state,id,i)=>copy(state,row(v,String(i)),v.shape,String(values[id].offset),fullShape(values[id])),"s");
      body=call("bi_store_size",contents,d,v.items.length);
    }else if(v.kind==="concat"){
      const a=values[v.inputs[0]],b=values[v.inputs[1]],left=copySequence(name+"_left",v,a),right=copySequence(name+"_right",v,b);
      body=call("bi_store_size",call(right,call(left,initDirectory("s",v),0),length(a)),d,length(a)+"+"+length(b));
    }else if(v.kind==="select"){
      const [c,a,b]=v.inputs.map(i=>values[i]),left=copySequence(name+"_left",v,a),right=copySequence(name+"_right",v,b);
      body="bi_truth(s,"+c.offset+")?"+call("bi_store_size",call(left,initDirectory("s",v),0),d,length(a))+":"+
        call("bi_store_size",call(right,initDirectory("s",v),0),d,length(b));
    }else if(v.kind==="text-literal"){
      body="s";
      for(let i=0;i<v.text.length;i+=24){
        let chunk="s";
        for(let j=i;j<Math.min(i+24,v.text.length);j++)chunk=call("ints_set",chunk,row(v,String(j)),v.text.charCodeAt(j));
        body=call(mutable(name+"_text_"+i,"",chunk),body);
      }
      body=call("bi_store_size",body,d,v.text.length);
    }else if(v.kind==="record"){
      body=v.shape.fields.reduce((s,f,i)=>{
        const item=values[v.items[i]];return copy(s,at(d,f.offset),f.shape,item.offset,fullShape(item));
      },"s");
    }else if(v.kind==="field"){
      body=copy("s",d,fullShape(v),at(src.offset,v.fieldOffset),fullShape(v));
    }else if(v.kind==="variant"){
      const item=values[v.item],c=v.shape.cases[v.caseIndex];
      body=writeLiteral(copy("s",at(d,c.offset),c.shape,item.offset,fullShape(item)),d,v.shape.tag.limbs,BigInt(v.caseIndex));
    }else if(v.kind==="case-test"){
      body=call("bi_bool","s",d,tagAt("s",src.offset,src.shape)+"=="+v.caseIndex);
    }else if(v.kind==="case-get"){
      const c=src.shape.cases[v.caseIndex],fallback=values[v.fallback];
      body=tagAt("s",src.offset,src.shape)+"=="+v.caseIndex+"?"+
        copy("s",d,fullShape(v),at(src.offset,c.offset),c.shape)+":"+copy("s",d,fullShape(v),fallback.offset,fullShape(fallback));
    }else if(v.kind==="value-select"){
      const [c,a,b]=v.inputs.map(i=>values[i]);
      body="bi_truth(s,"+c.offset+")?"+copy("s",d,fullShape(v),a.offset,fullShape(a))+":"+copy("s",d,fullShape(v),b.offset,fullShape(b));
    }else if(v.kind==="equal-value"){
      const [a,b]=v.inputs.map(i=>values[i]),expr=equal(fullShape(a),fullShape(b),a.offset,b.offset);
      body=call("bi_bool","s",d,v.negate?"!("+expr+")":expr);
    }else if(v.kind==="slice"){
      const a=values[v.start],b=values[v.end],
        clamp=x=>call("bi_clamped_index","s",x.offset,x.shape.coordinates[0].limbs,length(src)),
        take=mutable(name+"_take","a:int,b:int",call("bi_store_size",call("bi_move","s",row(v,"0"),row(src,"a"),"b*"+v.shape.words),d,"b")),
        range=mutable(name+"_range","a:int,b:int",call(take,"s","a","b>a?b-a:0"));
      body=call(range,"s",clamp(a),clamp(b));
    }else if(v.kind==="get"||v.kind==="set"){
      const index=values[v.index],read="bi_index(s,"+index.offset+","+index.shape.coordinates[0].limbs+")";
      if(v.kind==="get"){
        const fallback=values[v.fallback],get=mutable(name+"_get","i:int","0<=i&&i<"+length(src)+"?"+
          copy("s",d,fullShape(v),row(src,"i"),src.shape)+":"+copy("s",d,fullShape(v),String(fallback.offset),fullShape(fallback)));
        body=call(get,"s",read);
      }else{
        const item=values[v.item];
        if(ownsDirectory(v)){
          const old=writeRow(name+"_old_advance",v,"s","j",row(src,"j"),src.shape),
            changed=writeRow(name+"_new_advance",v,"s","j",String(item.offset),fullShape(item)),
            update=mutable(name+"_update","j:int,i:int","j==i?"+changed+":"+old),
            build=mutable(name+"_build","i:int",call("bi_store_size",
              "iterate("+update+","+length(src)+","+initDirectory("s",v)+",i)",d,length(src)));
          body=call(build,"s",read);
        }else{
          const all=copySequence(name+"_copy",v,src),
            update=mutable(name+"_update","i:int","0<=i&&i<"+length(v)+"?"+
              copy("s",row(v,"i"),v.shape,String(item.offset),fullShape(item))+":s");
          body=call(update,call("bi_store_size",call(all,"s",0),d,length(src)),read);
        }
      }
    }else{
      function logicalLength(v){
        while(v.virtual&&v.kind==="map")v=values[v.source];
        return length(v);
      }
      function iterationStage(v,name,next){
        const d=String(v.offset),src=values[v.source],k=v.kernel,
          index={index:"i"},captures=v.captures.map(i=>fixedOperand(values[i])),
          operands=[{base:"a",shape:src.shape},index,...captures];
        const forward=(s,j,address,width=1)=>call("bi_store_size",next?call(next,s,j,address):s,d,j+"+"+width);
        let step,initial=s=>s;
        if(v.kind==="fold"){
          const seed=values[v.seed],write=mutable(name+"_store","",storeKernel(k,"s",d,fullShape(v)));
          step=mutable(name+"_step","i:int,a:int",call(write,invokeKernel(k,"s",[fixedOperand(v),...operands])));
          initial=s=>copy(s,d,fullShape(v),String(seed.offset),fullShape(seed));
        }else if(v.kind==="map"){
          const address=row(v,"i"),stored=storeKernel(k,"s",address,v.shape),
            append=appendExtent(name+"_advance",v),
            write=mutable(name+"_store","i:int",next?call(next,stored,"i",address):append?call(append,stored,"i"):stored);
          step=mutable(name+"_step","i:int,a:int",call(write,invokeKernel(k,"s",operands),"i"));
          initial=s=>initDirectory(s,v);
        }else if(v.kind==="filter"){
          const slot=outputSlots(k)[0],
            selected=next?"s":writeRow(name+"_advance",v,"s","j","a",src.shape),
            append=mutable(name+"_append","a:int,j:int",forward(selected,"j","a")),
            take=mutable(name+"_take","a:int","bi_truth(s,"+slot.offset+")?"+call(append,"s","a",length(v))+":s");
          step=mutable(name+"_step","i:int,a:int",call(take,invokeKernel(k,"s",operands),"a"));
          initial=s=>call("bi_store_size",initDirectory(s,v),d,0);
        }else if(v.kind==="concat-fold"){
          const seed=values[v.seed],suffix=kernelResult(k),all=copySequence(name+"_seed",v,seed),
            append=copySequence(name+"_suffix",v,suffix),
            finish=mutable(name+"_finish","",call("bi_store_size",call(append,"s",length(v)),d,length(v)+"+"+length(suffix)));
          step=mutable(name+"_step","i:int,a:int",call(finish,invokeKernel(k,"s",operands)));
          initial=s=>call("bi_store_size",call(all,s,0),d,length(seed));
        }else if(v.kind==="append"){
          const seed=values[v.seed],all=v.virtual?undefined:copySequence(name+"_seed",v,seed),slots=outputSlots(k),
            byPath=new Map(k.shape.coordinates.map((c,i)=>[c.path[0],slots[i]])),target=v.shape.coordinates[0],
            contents=Array.from({length:v.width},(_,i)=>i).reduce((s,i)=>{
              const x=byPath.get("v"+i);return assign(s,row(v,"j+"+i),x.offset,target.limbs,x.limbs);
            },"s"),
            append=mutable(name+"_append","j:int",forward(contents,"j",row(v,"j"),v.width)),
            take=mutable(name+"_take","","bi_truth(s,"+byPath.get("take").offset+")?"+call(append,"s",length(v))+":s");
          step=mutable(name+"_step","i:int,a:int",call(take,invokeKernel(k,"s",operands)));
          initial=s=>v.virtual?call("bi_store_size",s,d,0):call("bi_store_size",call(all,s,0),d,length(seed));
        }else fail("unknown exact collection stage "+v.kind);
        return {step,initial};
      }
      const sink=iterationStage(v,name),initializers=[sink.initial];
      let next=sink.step;
      for(const id of [...(v.stream??[])].reverse()){
        const producer=iterationStage(values[id],name+"_stream_"+id,next);
        next=producer.step;initializers.push(producer.initial);
      }
      const leaf=values[v.leafSource??v.source],initial=initializers.reduce((s,init)=>init(s),"s"),
        drive=mutable(name+"_drive","i:int",call(next,"s","i",row(leaf,"i")));
      body="iterate("+drive+","+length(leaf)+","+initial+")";
      if(v.kind==="map"){
        const finish=mutable(name+"_finish","",call("bi_store_size","s",d,logicalLength(src)));
        body=call(finish,body);
      }
    }
    stages.push(mutable(name,"",body));
  }
  const valid=internal?[]:values.filter(v=>v.initial).map(v=>"("+admit(fullShape(v),String(v.offset))+")");
  const chunks=[];
  for(let i=0;i<stages.length;i+=24)chunks.push(mutable(prefix+"bi_collection_batch_"+chunks.length,"",
    stages.slice(i,i+24).reduce((s,name)=>call(name,s),"s")));
  const body=chunks.reduce((s,name)=>call(name,s),"s");
  mutable(entry,"",internal?body:(valid.join("&&")||"true")+"?ints_set("+body+",0,1):s");
  return decls.join("\n");
}
function needsCollectionProjection(program,fn){
  const byName=new Map(program.functions.map(f=>[f.name,f])),seen=new Set(),pending=[fn];
  while(pending.length){
    const f=pending.pop();if(!f||seen.has(f.name))continue;seen.add(f.name);
    if(!fixedCoordinates(f.resultType)||f.parameters.some(p=>!fixedCoordinates(p.type)))return true;
    let found=false;
    mapNativeExpressionGraph([f.body],e=>{
      if(e.type!=="text"&&!fixedCoordinates(e.type)||e.op.startsWith("text_")||
        (e.op==="eq"||e.op==="ne")&&e.args[0].type==="text")found=true;
      if(e.callee)pending.push(byName.get(e.callee));
    });
    if(found)return true;
  }
  return false;
}
// The shared lifetime allocator places all admitted arguments first.
function inputExtent(plan){
  return plan.values.reduce((end,v)=>v.initial?Math.max(end,v.offset+v.words):end,1);
}
function growingWorkspace(plan,growMemory){
  return growMemory?{workspacePrefixRecords:inputExtent(plan),
    ...(plan.workspaceWords===undefined?{}:{workspaceCommitRecords:plan.workspaceWords})}:false;
}
// The Linux executable is a transport projection of the same GS limb
// program and owned arena, not a second arithmetic implementation.
// Independent region decoding checks the actual executable against that
// projected program; the outer arena identity binds its logical ABI.
function emitIntegerTarget(projected,plan,{target,registerAllocation,growMemory,isolate=true},image){
  if(target==="linux-x86_64-elf"){
    const options={kind:"u16",recordExtent:plan.words,registerAllocation,isolate,preciseDomains:true};
    const result=image===undefined?compileNativeLinuxRegions(projected,"bi_execute",options):
      {image:Buffer.from(image),manifest:verifyNativeLinuxRegions(projected,"bi_execute",image,options)};
    return {target,...result};
  }
  if(image!==undefined)fail("ELF verification needs the Linux executable target");
  return compileNativeRecordBuffer(projected,{target,registerAllocation,preciseDomains:true,entries:["bi_execute"],
    fields:[{kind:"u16",base:0,stride:2,offset:0}],minimumRecords:plan.words,maximumRecords:plan.words,
    growMemory:growingWorkspace(plan,growMemory)});
}
function compileIntegerCollections(program,fn,options,image){
  const {growMemory=false}=options,plan=planIntegerCollections(program,fn,options),
    projected=compileNative(kernelSource()+"\n"+emitIntegerCollections(plan),{schema:program.schema}),
    machine=emitIntegerTarget(projected,plan,options,image);
  function recursiveDirectory(shape){
    if(shape.compact?.variableHeader)return true;
    if(shape.kind==="sequence")return recursiveDirectory(shape.element);
    if(shape.kind==="record")return shape.fields.some(f=>recursiveDirectory(f.shape));
    if(shape.kind==="choice")return shape.cases.some(c=>recursiveDirectory(c.shape));
    return false;
  }
  const descriptor=v=>Object.freeze({type:v.type,offset:v.offset,shape:v.shape,...(v.compact?{compact:v.compact}:{}),
      ...(v.aggregateCount===undefined?{}:{aggregateCount:v.aggregateCount}),
      ...(v.maxCount===undefined?{}:{maxCount:v.maxCount})}),
    arena=Object.freeze({words:plan.words,bytes:plan.words*2,
      ...(growMemory?{inputBytes:inputExtent(plan)*2}:{}),
      ...(plan.workspaceWords===undefined?{}:{workspaceBytes:plan.workspaceWords*2}),
      collectionLayout:plan.values.some(v=>v.compact?.variableHeader||recursiveDirectory(v.shape))?"gs-code/packed-exact-sequences-v4":
        plan.values.some(v=>v.compact)?"gs-code/packed-exact-sequences-v3":
        plan.values.some(v=>v.shape.kind||v.type==="text")?"gs-code/packed-exact-sequences-v2":"gs-code/packed-exact-sequences-v1",
      fusedProducers:plan.values.filter(v=>v.virtual).length,
      arguments:Object.freeze(fn.parameters.map(p=>Object.freeze({name:p.name,type:p.type}))),
      parameters:Object.freeze(plan.values.filter(v=>v.initial).map(v=>Object.freeze({name:v.name,...descriptor(v)}))),
      result:descriptor(plan.values[plan.result]),
      stages:Object.freeze(plan.values.map(v=>Object.freeze({kind:v.kind,inputs:v.inputs,...descriptor(v),...(v.virtual?{virtual:true}:{})}))),
      kernels:plan.kernels.length,scratchWords:plan.scratchWords,
      peakLiveWords:plan.storage.peakLiveWords+(plan.workspaceWords===undefined?0:plan.values[plan.result].words-1),
      reusedWords:plan.storage.reusedWords,operationCount:plan.values.filter(v=>!v.initial).length});
  return {...machine,schema:"gs-code/native-integer-arena-v1",semanticHash:program.semanticHash,
    functionName:fn.name,functionSemanticHash:fn.semanticHash,projectionHash:projected.semanticHash,
    arena,arenaHash:hashObject(arena),entry:"bi_execute"};
}
export function compileNativeIntegerArena(input,name,options={}){
  return buildNativeIntegerArena(input,name,options);
}
export function verifyNativeLinuxIntegerArena(input,name,image,options={}){
  if(!(image instanceof Uint8Array))fail("expected Linux executable bytes");
  return buildNativeIntegerArena(input,name,{...options,target:"linux-x86_64-elf"},image);
}
function buildNativeIntegerArena(input,name,{argumentBits,collectionLengths,compactInputs,fuseCollections=true,reuse=true,lazy=true,multiplication="auto",karatsubaThreshold=16,target="x86_64-sysv",registerAllocation=true,growMemory=false,isolate=true}={},image){
  if(typeof growMemory!=="boolean"||growMemory&&target!=="wasm")fail("invalid growing workspace target");
  if(typeof isolate!=="boolean")fail("invalid Linux isolation selection");
  if(!["auto","schoolbook"].includes(multiplication)||!Number.isSafeInteger(karatsubaThreshold)||karatsubaThreshold<4)
    fail("invalid multiplication plan");
  const {program,fn}=sourceFunction(input,name),
    collectionOptions={argumentBits,collectionLengths,compactInputs,fuseCollections,reuse,lazy,multiplication,karatsubaThreshold,target,registerAllocation,growMemory,isolate},
    dynamicSignature=!fixedCoordinates(fn.resultType)||fn.parameters.some(p=>!fixedCoordinates(p.type));
  if(compactInputs!==undefined&&(!compactInputs||typeof compactInputs!=="object"||Array.isArray(compactInputs)))
    fail("invalid compactInputs capacity map");
  if(dynamicSignature)return compileIntegerCollections(program,fn,collectionOptions,image);
  if(compactInputs&&Object.keys(compactInputs).length)fail("compactInputs requires a sequence argument");
  const capacities=argumentCapacity(fn,argumentBits);
  let plan;
  try{
    // Local finite sequence demand can already disappear in the shared
    // fixed-coordinate projection. Keep that cheaper route.
    plan=planIntegerArena(program,fn,capacities,reuse,lazy,karatsubaThreshold,multiplication==="auto");
  }catch(error){
    const unsupported=error instanceof NativeFixedProjectionUnsupported||
      String(error.message).startsWith("GS integer arena: unsupported fixed value call")||
      String(error.message).startsWith("GS integer arena: no exact machine projection");
    if(!unsupported||!needsCollectionProjection(program,fn))throw error;
    return compileIntegerCollections(program,fn,collectionOptions,image);
  }
  const source=emitArenaSource(plan),
    projected=compileNative(kernelSource()+"\n"+source,{schema:program.schema}),
    machine=emitIntegerTarget(projected,plan,{target,registerAllocation,growMemory,isolate},image);
  const arena=Object.freeze({words:plan.words,bytes:plan.words*2,
      ...(growMemory?{inputBytes:inputExtent(plan)*2}:{}),
    multiplication:Object.freeze({mode:multiplication,threshold:karatsubaThreshold,entryThreshold:2*karatsubaThreshold,
      specializedProducts:plan.multiplication.selected.size,splitKernels:plan.multiplication.plans.size,
      scratchWords:plan.multiplication.scratchWords}),
    arguments:Object.freeze(fn.parameters.map(p=>Object.freeze({name:p.name,type:p.type}))),
    parameters:Object.freeze(plan.values.filter(v=>v.initial)),
    result:scalar(fn.resultType)?plan.values[plan.result[0]]:
      Object.freeze({type:fn.resultType,coordinates:Object.freeze(coordinates(fn.resultType).map((c,i)=>
        Object.freeze({...c,slot:plan.values[plan.result[i]]})))}),
    values:Object.freeze(plan.values),guards:Object.freeze(plan.guards),promotedDemands:plan.promoted,
    guardedOperations:plan.values.filter(v=>!v.initial&&v.guard!==1).length,
    peakLiveWords:plan.storage.peakLiveWords,reusedWords:plan.storage.reusedWords,
    operationCount:plan.values.filter(v=>!v.initial&&v.op!=="literal").length});
  return {...machine,schema:"gs-code/native-integer-arena-v1",semanticHash:program.semanticHash,
    functionName:name,functionSemanticHash:fn.semanticHash,projectionHash:projected.semanticHash,
    arena,arenaHash:hashObject(arena),entry:"bi_execute"};
}
function checkedArena(artifact){
  if(artifact?.schema!=="gs-code/native-integer-arena-v1"||hashObject(artifact.arena)!==artifact.arenaHash)
    fail("invalid machine integer arena descriptor");
  return artifact.arena;
}
// The public packer still owns a fresh region. Resident execution uses
// the same admission/encoding path directly in its private machine
// memory, without allocating or copying a second complete arena.
export function packNativeIntegerArena(artifact,args,{inputOnly=false}={}){
  const arena=checkedArena(artifact),signature=arena.arguments??arena.parameters;
  if(inputOnly&&!arena.inputBytes)fail("artifact has no growing workspace");
  return packAdmittedArena(arena,nativeArguments({parameters:signature},args),new Uint8Array(inputOnly?arena.inputBytes:arena.bytes));
}
function packAdmittedArena(arena,values,bytes){
  if(!(bytes instanceof Uint8Array)||(bytes.byteLength!==arena.bytes&&bytes.byteLength!==arena.inputBytes))
    fail("invalid integer arena extent");
  const signature=arena.arguments??arena.parameters,types=new Map(signature.map(p=>[p.name,p.type])),
    view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  // Invalidate the old publication before writing any input. Every
  // active input lane is rewritten; dormant scratch is private and
  // every generated transition initializes the destinations it reads.
  view.setUint16(0,0,true);
  function write(p,offset,value,name){
    const n=BigInt(value??0n),negative=n<0n;
    let magnitude=negative?-n:n;
    if(magnitude>>BigInt(p.bits))throw new ExactArenaCapacityError("GS integer arena: argument exceeds physical bit capacity: "+name);
    if(p.codeUnit){if(negative)fail("noncanonical text code unit");view.setUint16(2*offset,Number(n),true);return;}
    view.setUint16(2*offset,negative?1:0,true);
    for(let i=1;i<=p.limbs;i++){
      view.setUint16(2*(offset+i),Number(magnitude&65535n),true);
      magnitude>>=16n;
    }
  }
  if(arena.collectionLayout){
    for(const p of arena.parameters)packExactValue(fullShape(p),values.get(p.name),p.offset,write,
      (offset,n)=>view.setUint32(2*offset,n,true),p.name);
  }else for(const p of arena.parameters){
    const name=p.argument??p.name;
    write(p,p.offset,typedRecordCoordinate(values.get(name),types.get(name),p.path??[]),name+"."+((p.path??[]).join(".")));
  }
  return bytes;
}
export function unpackNativeIntegerArena(artifact,bytes){
  return unpackAdmittedArena(checkedArena(artifact),bytes);
}
function unpackAdmittedArena(arena,bytes){
  if(!(bytes instanceof Uint8Array)||(bytes.byteLength!==arena.bytes&&
    (arena.workspaceBytes===undefined||bytes.byteLength<arena.workspaceBytes+4||bytes.byteLength>arena.bytes)))
    fail("invalid integer arena extent");
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint16(0,true)!==1)fail("integer arena result was not published");
  function read(r){
    if(r.codeUnit)return BigInt(view.getUint16(2*r.offset,true));
    const sign=view.getUint16(2*r.offset,true);
    let n=0n;
    for(let i=r.limbs;i>0;i--)n=(n<<16n)|BigInt(view.getUint16(2*(r.offset+i),true));
    if(bitLength(n)>r.bits||sign>1||sign&&n===0n||r.type==="bool"&&(n>1n||sign))fail("noncanonical integer arena result");
    return r.type==="bool"?n===1n:sign?-n:n;
  }
  const result=arena.result;
  if(arena.collectionLayout){
    const shape=fullShape(result);
    return unpackExactValue(shape,result.offset,read,offset=>view.getUint32(2*offset,true),
      Math.min(shape.words,bytes.byteLength/2-result.offset));
  }
  if(scalar(result.type))return read(result);
  return unpackExactValue({type:result.type,coordinates:result.coordinates.map(c=>({...c.slot,path:c.path}))},0,read);
}
// Specialize the physical ABI to actual coordinate magnitudes without
// introducing any mathematical limit in the source declaration.
function compactCapacities(fn,values,capacity,previous){
  const result=Object.create(null);
  for(const p of fn.parameters){
    if(fixedCoordinates(p.type))continue;
    const {capacity:observed,shape}=exactCompactPlan(p.type,capacity.argumentBits[p.name],capacity.collectionLengths[p.name],values.get(p.name));
    if(observed===undefined)continue;
    const prior=own(previous,p.name),slack=growCapacity(observed,prior);
    // Cap speculative growth by the complete recursive extent, rather
    // than allowing independent directory maxima to multiply.
    try{
      const expanded=exactArgumentShape(p.type,capacity.argumentBits[p.name],capacity.collectionLengths[p.name],slack);
      result[p.name]=expanded.words<=2*shape.words?slack:observed;
    }catch{result[p.name]=observed;}
  }
  return result;
}
function admittedCapacities(fn,values){
  const argumentBits=Object.create(null),collectionLengths=Object.create(null);
  for(const p of fn.parameters){
    const {bits,lengths}=exactValueCapacities(p.type,values.get(p.name));
    argumentBits[p.name]=bits;
    if(!fixedCoordinates(p.type)){
      // Preserve the established scalar count option for flat sequences.
      const keys=Object.keys(lengths);collectionLengths[p.name]=keys.length===1&&keys[0]===""?lengths[""]:lengths;
    }
  }
  const capacity={argumentBits,collectionLengths};
  return {...capacity,compactInputs:compactCapacities(fn,values,capacity)};
}
export function prepareNativeIntegerArena(input,name,args,options={}){
  const {program,fn}=sourceFunction(input,name),values=nativeArguments(fn,args),capacity=admittedCapacities(fn,values),
    artifact=compileNativeIntegerArena(program,name,{...options,argumentBits:options.argumentBits??capacity.argumentBits,
      collectionLengths:options.collectionLengths??capacity.collectionLengths,
      compactInputs:options.compactInputs??(options.argumentBits===undefined&&options.collectionLengths===undefined?capacity.compactInputs:undefined)});
  if(options.inputOnly&&!artifact.arena.inputBytes)fail("artifact has no growing workspace");
  return {artifact,bytes:packAdmittedArena(artifact.arena,values,new Uint8Array(
    options.inputOnly?artifact.arena.inputBytes:artifact.arena.bytes))};
}

// Physical specializations are immutable; only their admission envelope
// and the shared resident memory evolve between invocations. Growth is
// optional slack, never a source-level restriction on an exact value.
function growCapacity(current,previous){
  if(typeof current==="number"){
    if(typeof previous!=="number")return current;
    // On a new specialization retain headroom only for axes that
    // actually overflowed. The previous module already serves its old
    // shape. Unioning unrelated ragged maxima can multiply storage.
    if(current<=previous)return current;
    return Math.max(current,Math.min(Number.MAX_SAFE_INTEGER,Math.ceil(previous*1.5)));
  }
  const result=Object.create(null);
  for(const key of Object.keys(current))result[key]=growCapacity(current[key],
    typeof previous==="number"?previous:own(previous,key));
  return result;
}
const wasmPageBytes=65536;
export function createNativeIntegerExecutor(input,name,{argumentBits,collectionLengths,compactInputs,cacheEntries=2,target="wasm",growMemory=true,...options}={}){
  if(target!=="wasm")fail("resident executor requires the WASM target");
  if(!Number.isSafeInteger(cacheEntries)||cacheEntries<1)fail("invalid resident specialization cache size");
  const {program,fn}=sourceFunction(input,name);
  let memory,cache=[],lastCapacity,activeBytes=0,smallRuns=0,
    initialHint=argumentBits!==undefined||collectionLengths!==undefined||compactInputs!==undefined;
  const counters={calls:0,executions:0,compilations:0,instances:0,cacheHits:0,capacityMisses:0,
    memoryGrowths:0,machineGrowths:0,memoryTrims:0,exactFallbacks:0};
  function region(bytes){
    memory??=new WebAssembly.Memory({initial:0});
    const pages=Math.ceil(bytes/wasmPageBytes),present=memory.buffer.byteLength/wasmPageBytes;
    if(pages>present){
      memory.grow(pages-present);counters.memoryGrowths++;
    }
    // memory.grow detaches the old view. No view survives an invocation
    // or a growth boundary.
    return new Uint8Array(memory.buffer,0,bytes);
  }
  function compile(capacity){
    const artifact=compileNativeIntegerArena(program,name,{...options,...capacity,target,growMemory}),
      arena=checkedArena(artifact),module=new WebAssembly.Module(artifact.bytes);
    counters.compilations++;
    return {arena,module,entry:artifact.entry,capacity,codeBytes:artifact.bytes.length};
  }
  function bind(candidate){
    if(!candidate.execute){
      candidate.execute=new WebAssembly.Instance(candidate.module,{env:{memory}}).exports[candidate.entry];
      if(typeof candidate.execute!=="function")fail("missing resident machine entry");
      counters.instances++;
    }
    return candidate.execute;
  }
  function reclaim(){
    const usedPages=Math.ceil(activeBytes/wasmPageBytes),allocatedPages=memory.buffer.byteLength/wasmPageBytes;
    // Hysteresis avoids replacing the memory on occasional small calls.
    // At an invocation boundary no live packed value must be preserved.
    if(allocatedPages<4*Math.max(1,usedPages)){smallRuns=0;return;}
    if(++smallRuns<8)return;
    let replacement;
    try{replacement=new WebAssembly.Memory({initial:usedPages});}
    catch(error){if(!(error instanceof RangeError))throw error;smallRuns=0;return;}
    for(const c of cache)c.execute=undefined;
    memory=replacement;smallRuns=0;counters.memoryTrims++;
  }
  function publish(candidate){
    const {arena}=candidate,execute=bind(candidate),before=memory.buffer.byteLength;
    // The generated entry may grow the imported memory, detaching the
    // input view. Reacquire it before observing the published result.
    let status;
    try{status=execute(arena.words);}
    finally{if(memory.buffer.byteLength>before){counters.memoryGrowths++;counters.machineGrowths++;}}
    if(status!==1)fail("resident machine rejected admitted arguments");
    const bytes=new Uint8Array(memory.buffer,0,Math.min(memory.buffer.byteLength,arena.bytes)),
      result=unpackAdmittedArena(arena,bytes);
    activeBytes=arena.bytes;
    if(arena.workspaceBytes!==undefined){
      const resultShape=fullShape(arena.result),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),
        count=view.getUint32(2*arena.result.offset,true),
        words=resultShape.compact?(resultShape.compact.variableHeader?4+2*count:resultShape.compact.directoryWords)+
          view.getUint32(2*(arena.result.offset+2+2*count),true):2+count*resultShape.element.words;
      activeBytes=arena.workspaceBytes+2*words;
    }
    counters.executions++;
    cache=[candidate,...cache.filter(c=>c!==candidate)].slice(0,cacheEntries);
    lastCapacity=candidate.capacity;
    reclaim();
    return result;
  }
  function run(args){
    counters.calls++;
    const values=nativeArguments(fn,args);
    // Favor the smallest fitting resident arena, not necessarily the
    // most recently used (which may be a large exceptional workload).
    for(const candidate of [...cache].sort((a,b)=>a.arena.bytes-b.arena.bytes)){
      const bytes=region(candidate.arena.inputBytes??candidate.arena.bytes);
      try{packAdmittedArena(candidate.arena,values,bytes);}
      catch(error){
        if(!(error instanceof ExactArenaCapacityError))throw error;
        counters.capacityMisses++;continue;
      }
      counters.cacheHits++;
      return publish(candidate);
    }
    const exact=admittedCapacities(fn,values);
    let desired=lastCapacity?{
      argumentBits:growCapacity(exact.argumentBits,lastCapacity.argumentBits),
      collectionLengths:growCapacity(exact.collectionLengths,lastCapacity.collectionLengths)
    }:exact;
    const hinted=initialHint;
    if(hinted){
      desired={argumentBits:argumentBits??exact.argumentBits,collectionLengths:collectionLengths??exact.collectionLengths,
        compactInputs:compactInputs??Object.create(null)};
    }else if(lastCapacity){
      // Bound the aggregate cost of optional headroom in the canonical
      // recursive layout, including compact actual payloads.
      const words=capacity=>fn.parameters.reduce((sum,p)=>sum+exactArgumentShape(p.type,
        capacity.argumentBits[p.name],capacity.collectionLengths[p.name],own(capacity.compactInputs,p.name)).words,0);
      try{
        desired.compactInputs=compactCapacities(fn,values,desired,lastCapacity.compactInputs);
        if(words(desired)>2*words(exact))desired=exact;
      }catch{desired=exact;}
    }
    const hasSlack=hashObject(desired)!==hashObject(exact);
    let candidate,bytes;
    // Explicit malformed hints are configuration errors. A valid but
    // too small hint is only a physical miss and can still grow.
    if(hinted){candidate=compile(desired);initialHint=false;}
    try{
      candidate??=compile(desired);bytes=region(candidate.arena.inputBytes??candidate.arena.bytes);
      packAdmittedArena(candidate.arena,values,bytes);
    }catch(error){
      // A larger envelope can exceed a physical/compiler resource
      // domain even though the actual invocation fits. Retry the exact
      // observed shape, but never retry a failed machine execution.
      if(!hasSlack)throw error;
      counters.exactFallbacks++;
      candidate=compile(exact);bytes=region(candidate.arena.inputBytes??candidate.arena.bytes);
      packAdmittedArena(candidate.arena,values,bytes);
    }
    return publish(candidate);
  }
  return Object.freeze({
    run,
    // Drop all references to the physical region and compiled instances.
    // The next invocation can acquire a smaller region again.
    release(){cache=[];memory=undefined;lastCapacity=undefined;activeBytes=0;smallRuns=0;},
    get stats(){return Object.freeze({...counters,arenaBytes:activeBytes,
      memoryBytes:memory?.buffer.byteLength??0,cachedSpecializations:cache.length,
      cachedCodeBytes:cache.reduce((n,c)=>n+c.codeBytes,0)});}
  });
}
