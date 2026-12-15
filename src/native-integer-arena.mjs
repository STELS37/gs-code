// Wide exact integer ABI: ordinary source expressions, one shared
// packed region, and GS-owned limb transitions. The host plans storage
// and emits a canonical GS program; it never evaluates an arithmetic node.
import {compileNative,validateNativeProgram,nativeFunctionTotal,nativeArguments} from "./native-language.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots} from "./native-expression-graph.mjs";
import {compileNativeRecordBuffer,typedRecordCoordinates,typedRecordCoordinate} from "./native-record-buffer.mjs";
import {nativeRecordFields,nativeChoiceCases,variant} from "./native-values.mjs";
import {machineValueArena} from "./native-machine-storage.mjs";
import {machineDemandSchedule} from "./native-machine-schedule.mjs";
import {readSelfhostSource,integerArenaModule} from "./selfhost/modules.mjs";
import {hashObject} from "./snapshot.mjs";

const fail=message=>{throw Error("GS integer arena: "+message);};
const scalar=t=>t==="int"||t==="bool";
const bitLength=n=>{const v=n<0n?-n:n;return v===0n?0:v.toString(2).length;};
const limbCount=bits=>Math.max(1,Math.ceil(bits/16));
const comparison=Object.freeze({eq:0,ne:1,lt:2,lte:3,gt:4,gte:5});
const logic=Object.freeze({and:0,or:1,not:2});
const kernelSource=()=>readSelfhostSource(integerArenaModule);
// Fixed structured values use the very same canonical physical
// coordinates as packed record regions. Only the representation of an
// integer coordinate differs: a signed, finite limb slot.
const coordinateCache=new Map();
const pathKey=path=>JSON.stringify(path);
function fixedCoordinates(type){
  if(coordinateCache.has(type))return coordinateCache.get(type);
  const rows=typedRecordCoordinates(type),result=rows?.every(c=>scalar(c.type)&&!c.spanRole)?
    {rows,index:new Map(rows.map((c,i)=>[pathKey(c.path),i]))}:undefined;
  if(coordinateCache.size>=256)coordinateCache.delete(coordinateCache.keys().next().value);
  coordinateCache.set(type,result);return result;
}
function coordinates(type){
  const plan=fixedCoordinates(type);if(!plan)fail("no fixed integer coordinates for "+type);
  return plan.rows;
}
const projection=(type,leaves)=>({type,leaves});
const scalarProjection=e=>projection(e.type,[e]);
const term=(op,type,...args)=>({op,type,args});
const int=n=>({op:"literal",type:"int",value:String(n)});
const bool=value=>({op:"literal",type:"bool",value});
const defaultLeaf=type=>type==="int"?int(0):bool(false);
function expression(v){
  if(!scalar(v.type))fail("expected scalar integer projection");
  return v.leaves[0];
}
function coordinate(v,path){
  const i=fixedCoordinates(v.type)?.index.get(pathKey(path));
  if(i===undefined)fail("unknown fixed value coordinate");
  return v.leaves[i];
}
function part(v,prefix,type){
  return projection(type,coordinates(type).map(c=>coordinate(v,[...prefix,...c.path])));
}
function select(c,a,b){
  if(a.type!==b.type)fail("inconsistent fixed value selection");
  return projection(a.type,a.leaves.map((x,i)=>x===b.leaves[i]?x:term("if",x.type,c,x,b.leaves[i])));
}
function tagTest(value,name){
  const ordinal=nativeChoiceCases(value.type)?.findIndex(c=>c.name===name);
  if(ordinal===undefined||ordinal<0)fail("unknown fixed choice tag");
  return term("eq","bool",coordinate(value,["$tag"]),int(ordinal));
}
function equalProjection(a,b){
  if(scalar(a.type))return term("eq","bool",expression(a),expression(b));
  const fields=nativeRecordFields(a.type),and=xs=>xs.reduce((x,y)=>term("and","bool",x,y),bool(true));
  if(fields)return and(fields.map(f=>equalProjection(part(a,[f.name],f.type),part(b,[f.name],f.type))));
  const cases=nativeChoiceCases(a.type);
  return and([term("eq","bool",coordinate(a,["$tag"]),coordinate(b,["$tag"])),...cases.map(c=>
    term("or","bool",term("not","bool",tagTest(a,c.name)),
      equalProjection(part(a,["$case",c.name],c.type),part(b,["$case",c.name],c.type))))]);
}
function sourceFunction(input,name){
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn||!fixedCoordinates(fn.resultType)||fn.parameters.some(p=>!fixedCoordinates(p.type)))
    fail("expected fixed integer/Boolean coordinates");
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
      if(e.op==="literal"){
        if(e.type==="text")return {type:"text",label:e.value};
        if(scalar(e.type))return scalarProjection(e);
        fail("unsupported literal in fixed integer projection");
      }
      if(e.op==="call"){
        const callee=byName.get(e.callee);
        if(!callee||!fixedCoordinates(callee.resultType)||callee.parameters.some(p=>!fixedCoordinates(p.type)))fail("unsupported fixed value call");
        return expand(callee,children);
      }
      if(e.op==="record"){
        const fields=new Map();
        for(let i=0;i<children.length;i+=2)fields.set(children[i].label,children[i+1]);
        return projection(e.type,coordinates(e.type).map(c=>coordinate(fields.get(c.path[0]),c.path.slice(1))));
      }
      if(e.op==="field")return part(children[0],[children[1].label],e.type);
      if(e.op==="variant"){
        const name=children[1].label,payload=children[2],ordinal=nativeChoiceCases(e.type).findIndex(c=>c.name===name);
        return projection(e.type,coordinates(e.type).map(c=>c.path[0]==="$tag"?int(ordinal):
          c.path[1]===name?coordinate(payload,c.path.slice(2)):defaultLeaf(c.type)));
      }
      if(e.op==="is_case")return scalarProjection(tagTest(children[0],children[1].label));
      if(e.op==="case_get"){
        const [v,label,fallback]=children;
        return select(tagTest(v,label.label),part(v,["$case",label.label],e.type),fallback);
      }
      if(e.op==="if")return select(expression(children[0]),children[1],children[2]);
      if((e.op==="eq"||e.op==="ne")&&!scalar(children[0].type)){
        const equal=equalProjection(children[0],children[1]);
        return scalarProjection(e.op==="eq"?equal:term("not","bool",equal));
      }
      if(!scalar(e.type))fail("unsupported value in integer arena");
      return scalarProjection({...e,args:children.map(expression)});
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
function emitMultiplicationPlans(multiplication){
  const out=[],threshold=multiplication.threshold;
  for(const p of multiplication.plans.values()){
    const {name,na,nb,k,ha,hb,low,high,difference,widths,offsets,localWords}=p,
      ref=i=>"w+"+offsets[i],child="w+"+localWords,
      sub=(s,chosen,d,nd,a,ca,b,cb)=>chosen?
        chosen.name+"("+[s,d,nd,a,b,child].join(",")+")":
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
function planIntegerArena(program,fn,capacities,reuse,lazy,threshold,karatsuba){
  const parameters=shareNativeExpressionRoots(capacities.map(p=>({op:"var",type:p.type,name:p.name}))),
    argumentsByName=new Map(fn.parameters.map(p=>[p.name,[]]));
  for(const [i,p] of capacities.entries())argumentsByName.get(p.argument).push(parameters[i]);
  const root=inlineGraph(program,fn,fn.parameters.map(p=>projection(p.type,argumentsByName.get(p.name)))),nodes=[],ids=new Map();
  for(const [i,p] of parameters.entries()){
    const cap=capacities[i],limbs=limbCount(cap.bits);
    ids.set(p,nodes.length);nodes.push({...cap,op:"var",limbs,words:limbs+1,inputs:[],initial:true});
  }
  const result=mapNativeExpressionGraph(root.leaves,(e,inputs=[])=>{
    if(ids.has(e))return ids.get(e);
    const children=inputs.map(i=>nodes[i]);
    let bits;
    if(e.op==="literal")bits=e.type==="bool"?1:bitLength(BigInt(e.value));
    else if(e.op==="add"||e.op==="sub")bits=Math.max(...children.map(v=>v.bits))+1;
    else if(e.op==="mul")bits=children[0].bits+children[1].bits;
    else if(e.op==="neg")bits=children[0].bits;
    else if(e.op==="if")bits=Math.max(children[1].bits,children[2].bits);
    else if(Object.hasOwn(comparison,e.op)||Object.hasOwn(logic,e.op))bits=1;
    else fail("no exact machine projection for "+e.op);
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
function emitArenaSource(plan){
  const {values,guards,multiplication}=plan,steps=[],declarations=emitMultiplicationPlans(multiplication);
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
      local.push(s=>candidate?candidate.name+"_signed("+[s,d,n,a.offset,b.offset,plan.storage.words].join(",")+")":
        "bi_mul("+s+","+d+","+n+","+slot(a)+","+slot(b)+")");
    }
    else if(v.op==="neg")local.push(s=>"bi_neg("+s+","+d+","+n+","+slot(a)+")");
    else if(v.op==="if")local.push(s=>"bi_choose("+s+","+d+","+n+","+a.offset+","+slot(b)+","+slot(c)+")");
    else if(Object.hasOwn(comparison,v.op))local.push(s=>"bi_compare("+s+","+d+","+slot(a)+","+slot(b)+","+comparison[v.op]+")");
    else if(Object.hasOwn(logic,v.op))local.push(s=>"bi_logic("+s+","+d+","+a.offset+","+(b??a).offset+","+logic[v.op]+")");
    if(v.guard===1)steps.push(...local);
    else if(v.guard!==0){
      const name="bi_guarded_"+declarations.length,body=local.reduce((s,step)=>step(s),"s");
      declarations.push("fn "+name+"(s:ints)->ints="+guardSource(v.guard)+"?"+body+":s;");
      steps.push(s=>name+"("+s+")");
    }
  }
  const chunks=[];
  for(let i=0;i<steps.length;i+=32){
    const name="bi_execute_"+chunks.length,body=steps.slice(i,i+32).reduce((s,step)=>step(s),"s");
    declarations.push("fn "+name+"(s:ints)->ints="+body+";");chunks.push(name);
  }
  const valid=values.filter(v=>v.initial).map(v=>{
    const top=v.bits===0?0:2**(v.bits-16*(v.limbs-1))-1,tag=v.maxTag!==undefined;
    let valid="bi_input(s,"+v.offset+","+v.limbs+","+top+","+(v.type==="bool"||tag)+")";
    if(tag){
      const words=encodeWords(BigInt(v.maxTag),v.limbs).slice(1);
      let upper="true";
      for(let i=0;i<words.length;i++){
        const at="bi_limb(s,"+v.offset+","+v.limbs+","+i+")";
        upper="("+at+"<"+words[i]+"||("+at+"=="+words[i]+"&&"+upper+"))";
      }
      valid+="&&"+upper;
    }
    return "("+valid+")";
  }).join("&&")||"true";
  const body=chunks.reduce((s,name)=>name+"("+s+")","s");
  declarations.push("fn bi_execute(s:ints)->ints="+valid+"?ints_set("+body+",0,1):s;");
  return declarations.join("\n");
}
export function compileNativeIntegerArena(input,name,{argumentBits,reuse=true,lazy=true,multiplication="auto",karatsubaThreshold=16,target="x86_64-sysv",registerAllocation=true}={}){
  if(!["auto","schoolbook"].includes(multiplication)||!Number.isSafeInteger(karatsubaThreshold)||karatsubaThreshold<4)
    fail("invalid multiplication plan");
  const {program,fn}=sourceFunction(input,name),capacities=argumentCapacity(fn,argumentBits),
    plan=planIntegerArena(program,fn,capacities,reuse,lazy,karatsubaThreshold,multiplication==="auto"),source=emitArenaSource(plan),
    projected=compileNative(kernelSource()+"\n"+source,{schema:program.schema}),
    machine=compileNativeRecordBuffer(projected,{target,registerAllocation,preciseDomains:true,entries:["bi_execute"],
      fields:[{kind:"u16",base:0,stride:2,offset:0}],minimumRecords:plan.words,maximumRecords:plan.words});
  const arena=Object.freeze({words:plan.words,bytes:plan.words*2,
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
export function packNativeIntegerArena(artifact,args){
  const arena=checkedArena(artifact),signature=arena.arguments??arena.parameters,values=nativeArguments({parameters:signature},args),
    types=new Map(signature.map(p=>[p.name,p.type])),bytes=new Uint8Array(arena.bytes),view=new DataView(bytes.buffer);
  for(const p of arena.parameters){
    const name=p.argument??p.name,n=BigInt(typedRecordCoordinate(values.get(name),types.get(name),p.path??[])??0n);
    if(bitLength(n)>p.bits)fail("argument exceeds physical bit capacity: "+name+"."+((p.path??[]).join(".")));
    for(const [i,w] of encodeWords(n,p.limbs).entries())view.setUint16(2*(p.offset+i),w,true);
  }
  return bytes;
}
export function unpackNativeIntegerArena(artifact,bytes){
  const arena=checkedArena(artifact);
  if(!(bytes instanceof Uint8Array)||bytes.byteLength!==arena.bytes)fail("invalid integer arena extent");
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint16(0,true)!==1)fail("integer arena result was not published");
  function read(r){
    const sign=view.getUint16(2*r.offset,true);
    let n=0n;
    for(let i=r.limbs;i>0;i--)n=(n<<16n)|BigInt(view.getUint16(2*(r.offset+i),true));
    if(bitLength(n)>r.bits||sign>1||sign&&n===0n||r.type==="bool"&&(n>1n||sign))fail("noncanonical integer arena result");
    return r.type==="bool"?n===1n:sign?-n:n;
  }
  const result=arena.result;
  if(scalar(result.type))return read(result);
  const rows=new Map(result.coordinates.map(c=>[pathKey(c.path),c.slot]));
  function construct(type,path){
    if(scalar(type))return read(rows.get(pathKey(path)));
    const fields=nativeRecordFields(type);
    if(fields)return Object.freeze(Object.fromEntries(fields.map(f=>[f.name,construct(f.type,[...path,f.name])])));
    const cases=nativeChoiceCases(type),tag=read(rows.get(pathKey([...path,"$tag"]))),active=cases?.[Number(tag)];
    if(tag<0n||!active)fail("invalid packed choice result tag");
    return variant(type,active.name,construct(active.type,[...path,"$case",active.name]));
  }
  return construct(result.type,[]);
}
// Specialize the physical ABI to actual coordinate magnitudes without
// introducing any mathematical limit in the source declaration.
export function prepareNativeIntegerArena(input,name,args,options={}){
  const {program,fn}=sourceFunction(input,name),values=nativeArguments(fn,args),
    argumentBits=Object.fromEntries(fn.parameters.map(p=>[p.name,scalar(p.type)?
      (p.type==="int"?bitLength(values.get(p.name)):1):
      Object.fromEntries(coordinates(p.type).filter(c=>c.type==="int"&&c.maxTag===undefined).map(c=>
        [c.path.join("."),bitLength(typedRecordCoordinate(values.get(p.name),p.type,c.path)??0n)]))])),
    artifact=compileNativeIntegerArena(program,name,{...options,argumentBits:options.argumentBits??argumentBits});
  return {artifact,bytes:packNativeIntegerArena(artifact,args)};
}
