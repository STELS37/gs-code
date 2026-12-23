// A canonical scalar action/view expression has one physical projection.
// Alias spelling is not part of its computation: alpha-equivalent
// expressions share an entry. The exact interpreter remains available
// outside the admitted machine domain and for unlowered value types.
import {validateNativeProgram,evaluateNative} from "./native-language.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {compileNativeRecordBuffer} from "./native-record-buffer.mjs";
import {hashObject} from "./snapshot.mjs";

const projections=new WeakMap();
const scalar=new Set(["int","bool"]);
const operations=new Set(["literal","var","if","not","neg","and","or","eq","ne","add","sub","mul","lt","lte","gt","gte",
  "u32","u32_and","u32_or","u32_xor","u32_shl","u32_shr","u32_rotl","u32_rotr","u32_add","u32_sub","u32_mul"]);
const max=BigInt(Number.MAX_SAFE_INTEGER);
function build(model){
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
  if(!projection){projection=build(model);projections.set(model,projection);}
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
const term=(op,type,...args)=>({op,type,args});
const getSlot=i=>term("ints_get","int",varS,lit(i),lit(0));
const setSlot=(s,i,v)=>term("ints_set","ints",s,lit(i),v);
const encode=e=>e.type==="bool"?term("if","int",e,lit(1),lit(0)):e;
const select=(c,a,b)=>term("if","ints",c,a,b);
const invoke=(callee,s)=>({op:"call",type:"ints",callee,args:[s]});
const isClear=term("eq","bool",getSlot(0),lit(0));
const getFields=step=>step.fields??[];
function stepExpressions(step){
  if(step.kind==="let"||step.kind==="require")return [step.expression];
  if(step.kind==="set"||step.kind==="delete"||step.kind==="return")
    return [...(step.when?[step.when]:[]),...getFields(step).map(f=>f.expression)];
}
// Text atoms participate only through exact equality and selection.
// Their invocation-local identities are bijective with admitted strings.
const truth={op:"literal",type:"bool",value:true};
const and=(a,b)=>a===truth?b:b===truth?a:term("and","bool",a,b);
const allDefined=items=>items.reduce(and,truth);
const chooseBool=(condition,a,b)=>a===b?a:term("if","bool",condition,a,b);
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
          return {value:node.type==="bool"?term("ne","bool",v,lit(0)):v,
            defined:binding.availability===undefined?truth:term("ne","bool",getSlot(binding.availability),lit(0))};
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
