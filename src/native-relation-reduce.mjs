// Lower the existing canonical group predicate and additive aggregates
// into a bounded physical fold. There is no independent SQL evaluator,
// cached answer or persistent second copy of row values.
import {validateNativeProgram,evaluateNative} from "./native-language.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {compileNativeRecordBuffer} from "./native-record-buffer.mjs";
import {hashObject} from "./snapshot.mjs";

const CAPACITY=128,SAFE=9007199254740991n,plans=new WeakMap(),kernels=new Map();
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
  if(!plans.has(node))plans.set(node,build(node));
  return plans.get(node);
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
