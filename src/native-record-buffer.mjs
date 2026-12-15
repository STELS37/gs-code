// Exact integer GS over a uniquely owned, packed record region.
// Scalar reads see the original immutable value. For a state-producing
// expression, scalar operands are computed before changing its input;
// only the final collection is observable. This is an explicit physical
// projection, not a change to the unbounded mathematical language.
import {validateNativeProgram,nativeFunctionTotal} from "./native-language.mjs";
import {nativeRecordFields,nativeSequenceElementType,isNativeGenericSequenceType} from "./native-values.mjs";
import {nativeDefaultExpression} from "./native-constructive.mjs";

import {shareNativeExpressionRoots,mapNativeExpressionGraph} from "./native-expression-graph.mjs";

import {compileRecordMachine} from "./native-record-machine.mjs";
import {nativeFunctions as storageLaws} from "./generated/native-storage.mjs";
const fail=m=>{throw new Error("GS record buffer: "+m);};
const SAFE=9007199254740991n,MIN=-(1n<<63n),MAX=(1n<<63n)-1n;
const I32=0x7f,I64=0x7e,VOID=0x40;
const unsigned=n=>{
  if(!Number.isSafeInteger(n)||n<0)fail("invalid unsigned immediate");
  const a=[];do{const b=n%128;n=Math.floor(n/128);a.push(b+(n?128:0));}while(n);return a;
};
const signed=n=>{
  n=BigInt(n);const a=[];
  for(;;){const b=Number(n&127n);n>>=7n;
    const done=(n===0n&&!(b&64))||(n===-1n&&(b&64));a.push(b|(done?0:128));if(done)return a;}
};
const vec=xs=>[...unsigned(xs.length),...xs.flat()];
const str=s=>vec([...Buffer.from(s,"utf8")].map(x=>[x]));
const sec=(id,body)=>[id,...unsigned(body.length),...body];
const get=i=>[0x20,...unsigned(i)],set=i=>[0x21,...unsigned(i)],tee=i=>[0x22,...unsigned(i)];
const call=i=>[{target:i}],i64=n=>[0x42,...signed(n)],i32=n=>[0x41,...signed(BigInt.asIntN(32,BigInt(n)))];
const min=xs=>xs.reduce((a,b)=>a<b?a:b),max=xs=>xs.reduce((a,b)=>a>b?a:b);
const integer=(e)=>e?.op==="literal"&&e.type==="int"?BigInt(e.value):undefined;
const fieldKinds=Object.freeze({
  u8:{bytes:1,min:0n,max:255n},
  u16:{bytes:2,min:0n,max:65535n},
  u32:{bytes:4,min:0n,max:4294967295n},
  s32:{bytes:4,min:-2147483648n,max:2147483647n},
  exact64:{bytes:8,min:0n,max:SAFE},
  safe64:{bytes:8,min:-SAFE,max:SAFE}
});
function checkedLayout(fields){
  if(!Array.isArray(fields)||!fields.length)fail("empty record layout");
  const groups=new Map(),rows=fields.map(f=>{
    const k=Object.hasOwn(fieldKinds,f.kind)?fieldKinds[f.kind]:undefined;
    if(!k||![f.base,f.stride,f.offset].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=4294967295)||
      f.stride<k.bytes||f.offset+k.bytes>f.stride||f.base%k.bytes||f.stride%k.bytes||f.offset%k.bytes)
      fail("invalid field layout");
    const group=groups.get(f.base)??{base:f.base,stride:f.stride,slots:[]};
    if(group.stride!==f.stride||group.slots.some(s=>s.offset<f.offset+k.bytes&&f.offset<s.end))fail("overlapping record fields");
    group.slots.push({offset:f.offset,end:f.offset+k.bytes});groups.set(f.base,group);
    return {...f,...k};
  });
  const ordered=[...groups.values()].sort((a,b)=>a.base-b.base);
  for(let i=1;i<ordered.length;i++)if(ordered[i-1].base+ordered[i-1].stride>ordered[i].base)fail("overlapping field groups");
  const recordBytes=ordered.at(-1).base+ordered.at(-1).stride;
  if(!Number.isSafeInteger(recordBytes)||recordBytes>4294967295)fail("record layout exceeds the physical address domain");
  return {fields:rows,recordBytes};
}
// A constant field ordinal in an affine record address selects the
// physical field at compile time. Other pure GS programs retain their
// ordinary collection representation rather than guessing a field type.
function fieldIndex(e,stride){
  if(stride===1)return {record:e,field:0};
  const n=integer(e);
  if(n!==undefined){
    const f=(n%BigInt(stride)+BigInt(stride))%BigInt(stride);
    return {record:{op:"literal",type:"int",value:String((n-f)/BigInt(stride))},field:Number(f)};
  }
  let term=e,field=0n;
  if(e.op==="add"){
    if(integer(e.args[0])!==undefined){field=integer(e.args[0]);term=e.args[1];}
    else if(integer(e.args[1])!==undefined){field=integer(e.args[1]);term=e.args[0];}
  }
  if(term.op==="mul"&&field>=0n&&field<BigInt(stride)){
    if(integer(term.args[0])===BigInt(stride))return {record:term.args[1],field:Number(field)};
    if(integer(term.args[1])===BigInt(stride))return {record:term.args[0],field:Number(field)};
  }
  fail("record field index is not statically separated");
}
// Machine representations are chosen from proved mathematical intervals.
// The signedness belongs to the value, not to the physical register.
// Finite domain buckets allow sharing specialized callees across call sites.
const U32=4294967295n,S32_MIN=-2147483648n,S32_MAX=2147483647n;
const buckets=[
  [0n,255n],[-128n,127n],[0n,65535n],[-32768n,32767n],
  [0n,S32_MAX],[S32_MIN,S32_MAX],[0n,U32],[-U32,U32],[0n,SAFE],[-SAFE,SAFE],
  // Internal arithmetic is exact i64, even if a temporary is wider
  // than any admitted host coordinate. Field stores still check their
  // own representable domain, and the public exact-number ABI is unchanged.
  ...[54n,56n,60n,63n].flatMap(bits=>[[0n,(1n<<bits)-1n],[-(1n<<bits),(1n<<bits)-1n]])
];
const contains=(range,lo,hi)=>lo>=range[0]&&hi<=range[1];
const signed32=(lo,hi)=>lo>=S32_MIN&&hi<=S32_MAX;
const unsigned32=(lo,hi)=>lo>=0n&&hi<=U32;
function domain(lo,hi){
  const result=buckets.find(r=>contains(r,lo,hi));
  if(!result)fail("scalar invocation exceeds exact argument domain: "+lo+".."+hi);
  return result;
}
// A scalar entry may consume a private sequence version without
// materializing it. Find the unique maximal sequence expression used by
// the scalar graph. The original sequence must not escape that expression,
// and its demand must hold on every lazy alternative. This is a
// deliberately sufficient ownership cut, not a restriction on GS source.
const scalarCuts=new WeakMap();
export function nativeOwnedScalarCut(fn){
  if(!fn||!["int","bool"].includes(fn.resultType)||fn.parameters.filter(p=>p.type==="ints").length!==1)return;
  if(scalarCuts.has(fn))return scalarCuts.get(fn);
  const root=shareNativeExpressionRoots([fn.body])[0],array=fn.parameters.find(p=>p.type==="ints"),
    seen=new Set(),pending=[root];
  let producer,valid=true;
  while(pending.length&&valid){
    const e=pending.pop();
    if(seen.has(e))continue;seen.add(e);
    if(e.type==="ints"){
      if(e.op==="var"||producer&&producer!==e){valid=false;break;}
      producer=e;continue;
    }
    pending.push(...(e.args??[]));
  }
  // Hoisting is justified only if every execution of the scalar
  // expression demands this producer. Both arms of an if can establish
  // the same demand, but an optional short-circuit arm alone cannot.
  const mandatory=valid&&producer&&mapNativeExpressionGraph([root],(node,args)=>{
    if(node===producer)return true;
    if(node.op==="if")return args[0]||args[1]&&args[2];
    if(node.op==="and"||node.op==="or")return args[0];
    return args?.some(Boolean)??false;
  })[0];
  let cut;
  if(mandatory){
    // All consumer reads now refer to the post-transition region.
    // Keep the original typed producer and source semantic identity.
    const variable=Object.freeze({op:"var",type:"ints",name:array.name});
    const consumer=mapNativeExpressionGraph([root],(node,args)=>{
      if(node===producer)return variable;
      return args?Object.freeze({...node,args:Object.freeze(args)}):node;
    })[0];
    // A second execution-only identity names argument positions rather
    // than source names. Distinct component declarations can share a
    // producer exactly when this shape and all actual bindings agree.
    const bindings=[],positions=new Map();
    const shape=shareNativeExpressionRoots(mapNativeExpressionGraph([producer],(node,args)=>{
      if(node.op==="var"){
        if(!positions.has(node.name)){positions.set(node.name,bindings.length);bindings.push(node.name);}
        return {...node,name:"v"+positions.get(node.name)};
      }
      return args?{...node,args}:node;
    }))[0];
    cut=Object.freeze({producer,consumer,shape,bindings:Object.freeze(bindings)});
  }
  if(Object.isFrozen(fn))scalarCuts.set(fn,cut);
  return cut;
}
// Physical coordinates are derived from the canonical named product.
// The existing layout remains the sole authority for storage widths.
function typedRecordCoordinates(type,path=[]){
  if(type==="int"||type==="bool")return [{path,type}];
  const fields=nativeRecordFields(type);
  if(!fields?.length)return;
  const rows=fields.map(f=>typedRecordCoordinates(f.type,[...path,f.name]));
  if(rows.every(Boolean))return rows.flat();
}
function defaultTypedLayout(coordinates){
  let offset=0,alignment=1;
  const fields=coordinates.map(({type})=>{
    const kind=type==="bool"?"u8":"safe64",bytes=fieldKinds[kind].bytes;
    alignment=Math.max(alignment,bytes);offset=Math.ceil(offset/bytes)*bytes;
    const field={kind,base:0,offset};offset+=bytes;return field;
  });
  const stride=Math.ceil(offset/alignment)*alignment;
  return fields.map(f=>({...f,stride}));
}
export function compileNativeRecordBuffer(input,{fields,entries,minimumRecords=0,entryDomains={},specialize=true,wordABI=false,target="wasm",registerAllocation=true,ownedScalarEntries=false,relocatable=false,multiRegion=false}={}){
  if(!["wasm","x86_64-sysv"].includes(target))fail("unknown physical record target");
  if(![false,true,"parts","consume"].includes(ownedScalarEntries))fail("invalid owned scalar projection");
  if(multiRegion&&(!relocatable||ownedScalarEntries))fail("multi-region projection requires explicit independent region bindings");
  const program=validateNativeProgram(input);
  const typedInputs=[...new Set(program.functions.filter(fn=>!entries||entries.includes(fn.name))
    .flatMap(fn=>fn.parameters.map(p=>p.type)).filter(isNativeGenericSequenceType))];
  let typedLayout;
  if(typedInputs.length){
    const type=typedInputs[0],coordinates=typedRecordCoordinates(nativeSequenceElementType(type));
    if(typedInputs.length!==1||!coordinates?.length)fail("physical typed sequences need one fixed numeric/Boolean element layout");
    typedLayout={type,coordinates};
    fields??=defaultTypedLayout(coordinates);
    if(fields.length!==coordinates.length)fail("physical layout differs from the typed element coordinates");
    const selected=entries??program.functions.filter(fn=>fn.parameters.some(p=>p.type===type)).map(fn=>fn.name);
    for(const name of selected)if(!nativeFunctionTotal(program,name))fail("typed physical projection needs total entry "+name);
  }
  const regionType=type=>type==="ints"||type===typedLayout?.type;
  const layout=checkedLayout(fields),stride=layout.fields.length;
  if(!Number.isSafeInteger(minimumRecords)||minimumRecords<0||minimumRecords>4294967295)fail("invalid minimum record count");
  const maxRecords=BigInt(Math.min(4294967295,Math.floor(4294967296/layout.recordBytes)));
  if(BigInt(minimumRecords)>maxRecords)fail("minimum record count exceeds physical address domain");

  // The bootstrap-proved field-slack law applies to every 0 <= index <
  // capacity. Check the concrete layout at the monotone upper end using
  // exact arithmetic; the public wrapper admits that capacity.
  const addressEvidence=Object.freeze({maximumRecords:Number(maxRecords),recordBytes:layout.recordBytes,
    fields:layout.fields.map(f=>{
      const [extent,base,step,offset,bytes]=[layout.recordBytes,f.base,f.stride,f.offset,f.bytes].map(BigInt);
      const end=storageLaws.storage_field_address(maxRecords,maxRecords-1n,base,step,offset)+bytes;
      const slack=storageLaws.storage_field_slack(maxRecords,maxRecords-1n,extent,base,step,offset,bytes);
      if(slack<0n||end+slack!==maxRecords*extent||end>4294967296n)fail("field address proof failed");
      return {end:Number(end),slack:Number(slack)};
    })});
  const machine=(lo,hi)=>!specialize?"i64":unsigned32(lo,hi)?"u32":signed32(lo,hi)?"s32":"i64";
  const wasmType=rep=>rep==="i64"?I64:I32;
  const regionCount=fn=>multiRegion?fn.parameters.filter(p=>regionType(p.type)).length:1;
  const regionWidth=relocatable?2:1;
  const regionParams=fn=>Array(regionWidth*regionCount(fn)).fill(I32);
  const regionRef=i=>({count:i*regionWidth,base:relocatable?i*regionWidth+1:undefined});
  const regionWords=r=>[...get(r.count),...(relocatable?get(r.base):[])];
  function value(code,lo,hi,type="int",rep=type==="bool"?"bool":machine(lo,hi)){
    if(lo<MIN||hi>MAX)fail("integer expression exceeds exact i64 range");
    return {code,lo,hi,type,rep};
  }
  const truth=code=>value(code,0n,1n,"bool");
  function cast(v,rep){
    if(v.rep===rep||v.rep!=="i64"&&rep!=="i64")return v.code;
    return [...v.code,rep==="i64"?(v.rep==="s32"?0xac:0xad):0xa7];
  }
  const constant=(n,rep)=>rep==="i64"?i64(n):i32(n);
  const read=(index,v)=>({...v,code:get(index),local:index});
  // Proof IR retains individual call occurrences. The physical execution
  // view may share these total immutable expressions without transferring
  // path-local proof facts or changing the source semantic fingerprint.
  const functions=program.functions.map(fn=>({...fn,body:shareNativeExpressionRoots([fn.body])[0]})),
    byName=new Map(functions.map(fn=>[fn.name,fn]));
  const compiled=[],cache=new Map(),active=new Set(),codePool=new Map(),typedSteps=new Map(),boundedSteps=new Map();
  const stats={specializations:0,narrowParameters:0,narrowResults:0,narrowArithmetic:0,narrowComparisons:0,
    directFieldAccesses:0,identityLoopExits:0,sharedScalarReads:0,identicalBodies:0};
  function dependsOn(root,name){
    const seen=new Set(),pending=[root];
    while(pending.length){const e=pending.pop();if(seen.has(e))continue;seen.add(e);
      if(e.op==="var"&&e.name===name)return true;for(const a of e.args??[])pending.push(a);}
    return false;
  }
  function inlineLeaf(root){
    let work=0;const pending=[root];
    while(pending.length){const e=pending.pop();
      if(++work>16||e.op==="call"||e.op==="iterate")return false;
      for(const a of e.args??[])pending.push(a);}
    return true;
  }
  function admitted(v){
    if(v.lo<MIN||v.hi>MAX)fail("scalar invocation exceeds exact argument domain: "+v.lo+".."+v.hi);
    return v;
  }
  const argumentDomain=v=>v.type==="bool"?null:domain(v.lo,v.hi);
  const defaultDomain=p=>p.type==="int"?[-SAFE,SAFE]:null;
  function validateFunction(fn){
    if(!fn||fn.requires.length||!["int","bool","ints"].includes(fn.resultType)||
      fn.parameters.some(p=>!["int","bool"].includes(p.type)&&!regionType(p.type))||
      !multiRegion&&fn.parameters.filter(p=>regionType(p.type)).length>1||
      fn.resultType==="ints"&&!fn.parameters.some(p=>p.type==="ints"))
      fail("record projection requires total functions and one collection value");
  }
  function typedStep(e){
    const source=e.args[0],key=e.callee+":"+source.type;
    if(typedSteps.has(key))return typedSteps.get(key);
    const step=byName.get(e.callee);
    if(!step||step.requires.length||!nativeFunctionTotal(program,e.callee))fail("physical fold step is not total");
    const [acc,element,index,...captures]=step.parameters;
    let sourceName="gs_record_source";
    while(step.parameters.some(p=>p.name===sourceName))sourceName+="_";
    const sourceParam={name:sourceName,type:source.type};
    const variable=p=>({op:"var",type:p.type,name:p.name});
    const item={op:"seq_get",type:element.type,args:[variable(sourceParam),variable(index),nativeDefaultExpression(element.type)]};
    const [body]=mapNativeExpressionGraph([step.body],(n,args)=>n.op==="var"&&n.name===element.name?item:
      args===undefined?n:{...n,args});
    let name="gs_physical_fold_"+typedSteps.size;
    while(byName.has(name))name+="_";
    const parameters=[acc,index,sourceParam,...captures],declaration={name,parameters,resultType:step.resultType,body,requires:[],ensures:[]};
    // Revalidate the derived expression and invocation signatures in the
    // canonical language before entering the physical representation.
    const verified=validateNativeProgram({schema:program.schema,functions:[...program.functions,declaration]});
    byName.set(name,verified.functions.at(-1));typedSteps.set(key,name);
    if(step.resultType==="int"){
      const accumulator=n=>n.op==="var"&&n.name===acc.name;
      let delta;
      if(body.op==="add"){
        if(accumulator(body.args[0]))delta=body.args[1];
        else if(accumulator(body.args[1]))delta=body.args[0];
      }else if(body.op==="sub"&&accumulator(body.args[0]))delta={op:"neg",type:"int",args:[body.args[1]]};
      if(delta&&!dependsOn(delta,acc.name)){
        let deltaName=name+"_increment";while(byName.has(deltaName))deltaName+="_";
        const increment=validateNativeProgram({schema:program.schema,functions:[...program.functions,
          {...declaration,name:deltaName,body:delta}]});
        byName.set(deltaName,increment.functions.at(-1));boundedSteps.set(name,deltaName);
      }
    }
    return name;
  }
  function compile(name,domains,ownedScalar=false){
    const key=name+":"+domains.map(r=>r?r.join("/"):"-").join(",")+(ownedScalar?":owned-scalar:"+ownedScalar:"");
    if(cache.has(key))return cache.get(key);
    if(active.has(name))fail("recursive physical projection");
    const fn=byName.get(name);validateFunction(fn);active.add(name);
    let env=new Map(),arrays=new Map();
    const params=regionParams(fn),argumentReps=[];
    let arrayIndex=0,owner;
    const implicit=regionRef(0);
    for(let j=0;j<fn.parameters.length;j++){
      const p=fn.parameters[j];
      if(regionType(p.type)){
        const ref=multiRegion?regionRef(arrayIndex++):implicit;
        if(!owner)owner=ref;
        arrays.set(p.name,ref);argumentReps.push(null);continue;
      }
      const [lo,hi]=p.type==="bool"?[0n,1n]:domains[j];
      const rep=p.type==="bool"?"bool":machine(lo,hi);
      if(p.type==="int"&&rep!=="i64")stats.narrowParameters++;
      env.set(p.name,{index:params.length,type:p.type,lo,hi,rep});
      params.push(wasmType(rep));argumentReps.push(rep);
    }
    const locals=[];
    const temp=rep=>{const i=params.length+locals.length;locals.push(wasmType(rep));return i;};
    const array=e=>{
      const ref=e?.op==="var"&&regionType(e.type)?arrays.get(e.name):undefined;
      if(!ref)fail("old collection version escapes physical projection");
      return ref;
    };
    const owned=e=>{
      if(array(e)!==owner)fail("read-only region cannot be mutated");
      return owner;
    };
    const callRegions=refs=>multiRegion?refs.flatMap(regionWords):regionWords(implicit);
    const captureRegion=(e,mutating)=>{
      const ref=array(e);
      if(mutating&&ref===owner)fail("mutable region aliases a captured old collection");
      return ref;
    };
    function bind(v,before){
      if(v.local!==undefined)return v;
      const local=temp(v.rep);before.push(...v.code,...set(local));return read(local,v);
    }
    // Common scalar subexpressions in one immutable memory version may
    // share a local. Lazy branches only inherit values already evaluated
    // by their dominator; neither sibling publishes speculative values.
    let shared=null;
    function scopeFor(roots,run){
      const outer=shared,seen=new Set(),repeated=new Set(),pending=roots.slice();
      while(pending.length){
        const e=pending.pop();
        if(seen.has(e)){repeated.add(e);continue;}
        seen.add(e);for(const a of e.args??[])pending.push(a);
      }
      shared={repeated,values:new Map()};
      try{return run();}finally{shared=outer;}
    }
    function isolated(run){
      const outer=shared;shared=null;
      try{return run();}finally{shared=outer;}
    }
    function branch(e){
      const outer=shared;
      if(!outer)return scalar(e);
      shared={repeated:outer.repeated,values:new Map(outer.values)};
      try{return scalar(e);}finally{shared=outer;}
    }
    function address(record,f,ref){
      // Memarg offsets carry the constant field displacement. A layout
      // group with base zero or unit stride needs no redundant multiply.
      const code=f.base?[...get(ref.count),...(f.base===1?[]:[...i32(f.base),0x6c])]:[];
      code.push(...cast(record,"u32"),...(f.stride===1?[]:[...i32(f.stride),0x6c]));
      if(f.base)code.push(0x6a);
      if(relocatable)code.push(...get(ref.base),0x6a);
      return code;
    }
    function valid(record,ref){
      if(record.rep!=="i64"&&(record.lo>=0n||maxRecords<=2147483648n))
        return [...record.code,...get(ref.count),0x49];
      return [...cast(record,"i64"),...get(ref.count),0xad,0x54];
    }
    function load(record,f,ref){
      const code=[...address(record,f,ref),f.bytes===1?0x2d:f.bytes===2?0x2f:f.bytes===4?0x28:f.kind==="safe64"?0x29:0x2b,
        f.bytes===1?0:f.bytes===2?1:f.bytes===4?2:3,...unsigned(f.offset)];
      if(f.kind==="exact64")code.push(0xb1);
      else if(f.bytes!==8&&!specialize)code.push(f.kind==="s32"?0xac:0xad);
      return value(code,f.min,f.max,"int",f.bytes===8||!specialize?"i64":f.kind==="s32"?"s32":"u32");
    }
    function store(record,v,f){
      const tests=[];
      if(f.min===0n){
        if(v.lo<0n||v.hi>f.max)tests.push([...cast(v,"i64"),...i64(f.max),0x56]);
      }else{
        if(v.lo<f.min)tests.push([...cast(v,"i64"),...i64(f.min),0x53]);
        if(v.hi>f.max)tests.push([...cast(v,"i64"),...i64(f.max),0x55]);
      }
      const check=tests.length?[...tests.flat(),...(tests.length===2?[0x72]:[]),0x04,VOID,0x00,0x0b]:[];
      const fieldCode=f.kind==="exact64"?
        (v.rep==="i64"?[...v.code,0xba]:[...v.code,0xb8]):cast(v,f.bytes===8?"i64":"u32");
      return [...check,...address(record,f,owner),...fieldCode,f.bytes===1?0x3a:f.bytes===2?0x3b:f.bytes===4?0x36:f.kind==="safe64"?0x37:0x39,
        f.bytes===1?0:f.bytes===2?1:f.bytes===4?2:3,...unsigned(f.offset)];
    }
    function invoke(e,mutating){
      const callee=byName.get(e.callee);validateFunction(callee);
      if(mutating!==(callee.resultType==="ints")||e.args.length!==callee.parameters.length)fail("invalid invocation");
      if(!mutating&&inlineLeaf(callee.body)){
        const bindings=new Map(),before=[],readOnly=new Map();
        for(let i=0;i<e.args.length;i++){
          const p=callee.parameters[i],a=e.args[i];
          if(regionType(p.type)){readOnly.set(p.name,array(a));continue;}
          const v=admitted(scalar(a)),local=temp(v.rep);
          before.push(...v.code,...set(local));bindings.set(p.name,{index:local,type:p.type,lo:v.lo,hi:v.hi,rep:v.rep});
        }
        const outer=env,outerArrays=arrays;
        env=bindings;arrays=readOnly;
        try{
          const v=isolated(()=>scalar(callee.body));
          // The returned code includes eager argument evaluation and
          // must not be treated as a bare local read.
          const {local,...result}=v;return {...result,code:[...before,...v.code]};
        }finally{env=outer;arrays=outerArrays;}
      }
      const before=[],args=[],refs=[];let base=[];
      for(let i=0;i<e.args.length;i++){
        const a=e.args[i],p=callee.parameters[i];
        if(regionType(p.type)){
          if(mutating&&!refs.length){base=state(a);refs.push(owner);}
          else refs.push(captureRegion(a,mutating));
          args.push(null);
        }else{
          const v=admitted(scalar(a));args.push(mutating?bind(v,before):v);
        }
      }
      const plan=compile(e.callee,args.map(v=>v?argumentDomain(v):null));
      const code=[...before,...base,...callRegions(refs),...args.flatMap((v,i)=>v?cast(v,plan.argumentReps[i]):[]),...call(plan.index)];
      // Callee locals are never caller locals, even for a scalar identity.
      return mutating?[...code,0x1a]:value(code,plan.range.lo,plan.range.hi,plan.range.type,plan.range.rep);
    }
    function iteration(e,mutating){
      const spec=byName.get(e.callee),seed=e.args[1];validateFunction(spec);
      const booleanState=seed.type==="bool";
      if((seed.type==="ints")!==mutating||spec.resultType!==seed.type||(!mutating&&seed.type!=="int"&&!booleanState))fail("unsupported recurrence state");
      const n=admitted(scalar(e.args[0])),before=[],limit=bind(n,before);
      const indexRange=[0n,n.hi>0n?n.hi-1n:0n];
      // The loop counter also represents the final count, including the
      // largest positive count in its admitted domain.
      const clockRep=machine(0n,n.hi>0n?n.hi:0n),index=temp(clockRep);
      const clock=value(get(index),indexRange[0],indexRange[1],"int",clockRep);
      const captures=[],captureDomains=[],refs=mutating?[owner]:[];
      let seedCode,seedValue;
      if(mutating)seedCode=state(seed);
      else seedValue=admitted(scalar(seed));
      for(let i=2;i<e.args.length;i++){
        const a=e.args[i],p=spec.parameters[i];
        if(regionType(p.type)){
          if(mutating&&!multiRegion)fail("mutable recurrence captures an old collection version");
          refs.push(captureRegion(a,mutating));captures.push(null);captureDomains.push(null);
        }else{
          const v=admitted(scalar(a));captures.push(bind(v,before));captureDomains.push(argumentDomain(v));
        }
      }
      const indexDomain=argumentDomain(clock);
      let stateDomain=mutating||booleanState?null:argumentDomain(seedValue),step;
      const increment=boundedSteps.get(e.callee);
      if(increment){
        const delta=compile(increment,[[0n,0n],indexDomain,...captureDomains]).range,
          count=max([0n,n.hi]),beforeCount=max([0n,count-1n]);
        const lower=k=>seedValue.lo+min([0n,delta.lo])*k,upper=k=>seedValue.hi+max([0n,delta.hi])*k;
        stateDomain=[lower(count),upper(count)];
        // An additive transition has a finite-horizon invariant, not an
        // unbounded fixed point. Its pre-state range excludes the final
        // iteration. Every actual intermediate/result must fit i64.
        admitted(value([],stateDomain[0],stateDomain[1]));
        step=compile(e.callee,[[lower(beforeCount),upper(beforeCount)],indexDomain,...captureDomains]);
      }
      for(;!step||!increment;){
        step=compile(e.callee,[stateDomain,indexDomain,...captureDomains]);
        if(mutating||booleanState)break;
        const next=admitted(step.range);
        if(contains(stateDomain,next.lo,next.hi))break;
        // Monotone widening over the finite representation lattice. No
        // iteration can leave the state domain after this fixed point.
        stateDomain=domain(min([stateDomain[0],next.lo]),max([stateDomain[1],next.hi]));
      }
      let result;
      if(!mutating){
        const range=booleanState?[0n,1n]:stateDomain,rep=booleanState?"bool":machine(...range),local=temp(rep);
        result=value(get(local),...range,seed.type,rep);
        result.index=local;seedCode=[...cast(seedValue,rep),...set(local)];
      }
      const autonomous=!dependsOn(spec.body,spec.parameters[1].name);
      if(autonomous)stats.identityLoopExits++;
      const body=[...callRegions(refs),...(mutating?[]:cast(result,step.argumentReps[0])),...cast(clock,step.argumentReps[1]),
        ...captures.flatMap((v,i)=>v?cast(v,step.argumentReps[i+2]):[]),...call(step.index)];
      if(mutating)body.push(...(autonomous?[0x45,0x0d,1]:[0x1a]));
      else{
        const output={...step.range,code:[]};
        if(autonomous){
          const previous=temp(result.rep);
          body.unshift(...result.code,...set(previous));
          body.push(...cast(output,result.rep),...set(result.index),...result.code,...get(previous),
            result.rep==="i64"?0x51:0x46,0x0d,1);
        }else body.push(...cast(output,result.rep),...set(result.index));
      }
      // Use a common representation for the comparison: signed if the
      // count can be negative, unsigned otherwise.
      const compareRep=limit.lo>=0n?machine(0n,max([n.hi,0n])):machine(min([n.lo,0n]),max([n.hi,0n]));
      const ge=compareRep==="i64"?0x59:compareRep==="u32"?0x4f:0x4e;
      const code=[...before,...seedCode,...constant(0n,clockRep),...set(index),0x02,VOID,0x03,VOID,
        ...cast(clock,compareRep),...cast(limit,compareRep),ge,0x0d,1,...body,
        ...get(index),...constant(1n,clockRep),clockRep==="i64"?0x7c:0x6a,...set(index),0x0c,0,0x0b,0x0b];
      return mutating?code:{...result,code:[...code,...result.code]};
    }
    function scalar(e){
      if(!shared)return scopeFor([e],()=>scalar(e));
      if(shared.values.has(e)){stats.sharedScalarReads++;return shared.values.get(e);}
      const v=scalarInner(e);
      if(shared.repeated.has(e)&&e.op!=="literal"&&e.op!=="var"){
        if(v.local!==undefined){shared.values.set(e,v);return v;}
        const local=temp(v.rep);
        shared.values.set(e,read(local,v));
        return {...v,code:[...v.code,...tee(local)]};
      }
      return v;
    }
    function projectedField(root,path,type){
      if(!path.length)return scalar(root);
      if(root.op==="record"){
        const at=root.args.findIndex((a,i)=>i%2===0&&a.value===path[0]);
        if(at<0)fail("unknown physical record field");
        return projectedField(root.args[at+1],path.slice(1),type);
      }
      if(root.op==="if"){
        const c=scalar(root.args[0]),
          a=isolated(()=>projectedField(root.args[1],path,type)),b=isolated(()=>projectedField(root.args[2],path,type));
        const lo=min([a.lo,b.lo]),hi=max([a.hi,b.hi]),rep=type==="bool"?"bool":machine(lo,hi);
        return value([...c.code,0x04,wasmType(rep),...cast(a,rep),0x05,...cast(b,rep),0x0b],lo,hi,type,rep);
      }
      if(root.op!=="seq_get"||root.args[0].type!==typedLayout?.type)fail("physical field must project a typed sequence element");
      return typedRead(root,path,type);
    }
    function typedRead(root,path,type){
      const coordinate=typedLayout?.coordinates.findIndex(c=>c.path.length===path.length&&c.path.every((p,i)=>p===path[i])&&c.type===type);
      if(coordinate===undefined||coordinate<0)fail("unknown physical typed coordinate");
      const ref=array(root.args[0]),field=layout.fields[coordinate],before=[],index=bind(scalar(root.args[1]),before),
        fallback=projectedField(root.args[2],path,type),d=bind(fallback,before);
      let item=load(index,field,ref);
      if(type==="bool")item=truth([...item.code,item.rep==="i64"?0x50:0x45,0x45]);
      if(index.lo>=0n&&index.hi<BigInt(minimumRecords)){
        stats.directFieldAccesses++;return {...item,code:[...before,...item.code]};
      }
      const lo=min([item.lo,fallback.lo]),hi=max([item.hi,fallback.hi]),rep=type==="bool"?"bool":machine(lo,hi);
      return value([...before,...valid(index,ref),0x04,wasmType(rep),...cast(item,rep),0x05,...cast(d,rep),0x0b],lo,hi,type,rep);
    }
    function scalarInner(e){
      if(e.op==="literal"){
        if(e.type==="bool")return truth(i32(e.value?1:0));
        const n=integer(e);if(n===undefined)fail("unsupported literal");
        return value(constant(n,machine(n,n)),n,n);
      }
      if(e.op==="var"){
        const p=env.get(e.name);if(!p)fail("non-scalar value in scalar expression");
        return read(p.index,value([],p.lo,p.hi,p.type,p.rep));
      }
      if(e.op==="call")return invoke(e,false);
      if(e.op==="iterate")return isolated(()=>iteration(e,false));
      if(e.op==="seq_fold"){
        array(e.args[0]);
        const source=e.args[0],count={op:"seq_len",type:"int",args:[source]};
        return isolated(()=>iteration({op:"iterate",type:e.type,callee:typedStep(e),args:[count,e.args[1],source,...e.args.slice(2)]},false));
      }
      if(e.op==="seq_len"){
        const ref=array(e.args[0]),rep=machine(0n,maxRecords);
        return value([...get(ref.count),...(rep==="i64"?[0xad]:[])],0n,maxRecords,"int",rep);
      }
      if(e.op==="field"){
        const path=[];let root=e;
        while(root.op==="field"){path.unshift(root.args[1].value);root=root.args[0];}
        return projectedField(root,path,e.type);
      }
      if(e.op==="seq_get"&&e.args[0].type===typedLayout?.type)return typedRead(e,[],e.type);
      if(e.op==="ints_len"){
        const ref=array(e.args[0]),hi=maxRecords*BigInt(stride),rep=machine(0n,hi);
        return value([...get(ref.count),...(rep==="i64"?[0xad]:[]),...constant(BigInt(stride),rep),rep==="i64"?0x7e:0x6c],0n,hi);
      }
      if(e.op==="ints_get"){
        const ref=array(e.args[0]);
        const {record,field}=fieldIndex(e.args[1],stride),f=layout.fields[field],before=[],r=bind(scalar(record),before),
          fallback=scalar(e.args[2]),fixedFallback=integer(e.args[2])!==undefined,d=fixedFallback?fallback:bind(fallback,before);
        const item=load(r,f,ref);
        if(r.lo>=0n&&r.hi<BigInt(minimumRecords)){
          stats.directFieldAccesses++;return {...item,code:[...before,...item.code]};
        }
        const lo=min([f.min,fallback.lo]),hi=max([f.max,fallback.hi]),rep=machine(lo,hi);
        return value([...before,...valid(r,ref),0x04,wasmType(rep),...cast(item,rep),0x05,...cast(d,rep),0x0b],lo,hi,"int",rep);
      }
      if(e.op==="if"){
        const c=scalar(e.args[0]),a=branch(e.args[1]),b=branch(e.args[2]);
        const lo=min([a.lo,b.lo]),hi=max([a.hi,b.hi]),rep=e.type==="bool"?"bool":machine(lo,hi);
        return value([...c.code,0x04,wasmType(rep),...cast(a,rep),0x05,...cast(b,rep),0x0b],lo,hi,e.type,rep);
      }
      const a=scalar(e.args[0]),b=e.args[1]?(e.op==="and"||e.op==="or"?branch(e.args[1]):scalar(e.args[1])):undefined;
      if(e.op==="not")return truth([...a.code,0x45]);
      if(e.op==="and"||e.op==="or")return truth([...a.code,0x04,I32,
        ...(e.op==="and"?b.code:i32(1)),0x05,...(e.op==="and"?i32(0):b.code),0x0b]);
      let lo,hi,op32,op64;
      if(e.op==="neg"){lo=-a.hi;hi=-a.lo;op32=0x6b;op64=0x7d;}
      else if(e.op==="add"){lo=a.lo+b.lo;hi=a.hi+b.hi;op32=0x6a;op64=0x7c;}
      else if(e.op==="sub"){lo=a.lo-b.hi;hi=a.hi-b.lo;op32=0x6b;op64=0x7d;}
      else if(e.op==="mul"){
        const p=[a.lo*b.lo,a.lo*b.hi,a.hi*b.lo,a.hi*b.hi];lo=min(p);hi=max(p);op32=0x6c;op64=0x7e;
      }
      if(op64!==undefined){
        const rep=machine(lo,hi);
        if(rep!=="i64")stats.narrowArithmetic++;
        return value([...(b?cast(a,rep):constant(0n,rep)),...cast(b??a,rep),rep==="i64"?op64:op32],lo,hi,"int",rep);
      }
      const rep=a.type==="bool"?"bool":machine(min([a.lo,b.lo]),max([a.hi,b.hi]));
      const op=rep==="i64"?{eq:0x51,ne:0x52,lt:0x53,gt:0x55,lte:0x57,gte:0x59}[e.op]:
        rep==="u32"?{eq:0x46,ne:0x47,lt:0x49,gt:0x4b,lte:0x4d,gte:0x4f}[e.op]:
        {eq:0x46,ne:0x47,lt:0x48,gt:0x4a,lte:0x4c,gte:0x4e}[e.op];
      if(op!==undefined){
        if(a.type==="int"&&rep!=="i64")stats.narrowComparisons++;
        return truth([...cast(a,rep),...cast(b,rep),op]);
      }
      fail("unsupported scalar operation "+e.op);
    }
    function state(e){
      if(e.op==="var"){owned(e);return [];}
      if(e.op==="if")return [...scalar(e.args[0]).code,0x04,VOID,...state(e.args[1]),0x05,...state(e.args[2]),0x0b];
      if(e.op==="call")return invoke(e,true);
      if(e.op==="iterate")return iteration(e,true);
      if(e.op==="ints_set"){
        // A chain of replacements reads its entire set of operands
        // from the old collection before the first store. Compile these
        // reads together, then perform the writes in inner-to-outer order.
        const updates=[],roots=[],before=[],writes=[];let base=e;
        while(base.op==="ints_set"){
          const {record,field}=fieldIndex(base.args[1],stride),item=base.args[2];
          updates.push({record,field,item});roots.push(record,item);base=base.args[0];
        }
        scopeFor(roots,()=>{
          for(const {record,field,item} of updates){
            const r=bind(scalar(record),before),v=bind(scalar(item),before),write=store(r,v,layout.fields[field]);
            const certain=r.lo>=0n&&r.hi<BigInt(minimumRecords);
            if(certain)stats.directFieldAccesses++;
            writes.push(certain?write:[...valid(r,owner),0x04,VOID,...write,0x0b]);
          }
        });
        return [...before,...state(base),...writes.reverse().flat()];
      }
      fail("collection is not a linear update of the owned region");
    }
    function reported(e){
      if(e.op==="var"){owned(e);return i32(0);}
      if(e.op==="if")return [...scalar(e.args[0]).code,0x04,I32,...reported(e.args[1]),0x05,...reported(e.args[2]),0x0b];
      return [...state(e),...i32(1)];
    }
    let result;
    if(ownedScalar){
      const cut=nativeOwnedScalarCut(fn);
      if(!cut)fail("scalar entry has no exclusive demanded sequence");
      if(ownedScalar==="prepare")result={code:[...state(cut.producer),...i32(1)],rep:"bool"};
      else if(ownedScalar==="consume")result=scalar(cut.consumer);
      else{
        const transition=state(cut.producer),consumer=scalar(cut.consumer);
        result={...consumer,code:[...transition,...consumer.code]};
      }
    }else result=fn.resultType==="ints"?{code:reported(fn.body),rep:"bool"}:scalar(fn.body);
    if(fn.resultType==="int"&&result.rep!=="i64")stats.narrowResults++;
    const body=[...vec(locals.map(t=>[1,t])),...result.code,0x0b];
    const type=[0x60,...vec(params.map(t=>[t])),...vec([[wasmType(result.rep)]])];
    // Distinct mathematical domains may produce exactly the same machine
    // function. Share its bytes, not the domain/range evidence of a caller.
    const codeKey=JSON.stringify([type,body]);
    let index=codePool.get(codeKey);
    if(index===undefined){
      index=compiled.length;codePool.set(codeKey,index);compiled.push({type,body});
    }else stats.identicalBodies++;
    const plan={index,argumentReps,type,body,range:result};
    cache.set(key,plan);active.delete(name);stats.specializations++;return plan;
  }
  const targets=entries??(typedLayout?functions.filter(f=>f.parameters.some(p=>p.type===typedLayout.type)):functions).map(f=>f.name);
  if(new Set(targets).size!==targets.length)fail("duplicate record entry");
  if(ownedScalarEntries==="parts"){
    const shape=nativeOwnedScalarCut(byName.get(targets[0]))?.shape;
    if(!shape||targets.some(name=>nativeOwnedScalarCut(byName.get(name))?.shape!==shape))
      fail("scalar parts do not share one producer");
  }
  const entryPlans=targets.flatMap((name,entryIndex)=>{
    const fn=byName.get(name);validateFunction(fn);
    const specified=entryDomains[name]??{};
    const domains=fn.parameters.map(p=>{
      if(!Object.hasOwn(specified,p.name))return defaultDomain(p);
      const range=specified[p.name];
      if(p.type!=="int"||!Array.isArray(range)||range.length!==2)fail("invalid entry parameter domain");
      const [lo,hi]=range.map(BigInt);
      if(lo>hi||lo< -SAFE||hi>SAFE)fail("invalid entry parameter domain");
      return [lo,hi];
    });
    for(const name of Object.keys(specified))if(!fn.parameters.some(p=>p.name===name))fail("unknown entry parameter domain");
    if(ownedScalarEntries==="parts"){
      if(fn.resultType==="ints")fail("expected scalar demand entry");
      return [...(entryIndex===0?[{name:name+"$prepare",fn:{...fn,resultType:"ints"},domains,
        plan:compile(name,domains,"prepare")}]:[]),
        {name:name+"$consume",fn,domains,plan:compile(name,domains,"consume")}];
    }
    return [{name,fn,domains,plan:compile(name,domains,fn.resultType==="ints"?false:
      ownedScalarEntries==="consume"?"consume":ownedScalarEntries)}];
  });
  // Public arguments retain the exact i64 ABI. Only the independently
  // established entry box is admitted before converting to narrow words.
  const guard=code=>[...code,0x04,VOID,0x00,0x0b];
  const wordSignatures={};
  function wrapper({name,fn,domains,plan},words=false){
    const refs=Array.from({length:regionCount(fn)},(_,i)=>regionRef(i));
    const end=r=>[...get(r.count),0xad,...i64(layout.recordBytes),0x7e,
      ...(relocatable?[...get(r.base),0xad,0x7c]:[])];
    const checks=refs.flatMap(r=>[
      ...guard([...get(r.count),...i32(maxRecords),0x4b]),
      ...guard([...end(r),{regionBytes:true},0x56]),
      ...(relocatable?guard([...end(r),...i64(4294967296n),0x56]):[]),
      ...(minimumRecords?guard([...get(r.count),...i32(minimumRecords),0x49]):[])
    ]);
    // The writable first collection cannot overlap any captured immutable
    // input. Read-only views may alias each other. Check before any store.
    if(multiRegion&&fn.resultType==="ints")for(const r of refs.slice(1)){
      const first=refs[0];
      checks.push(...guard([...get(first.count),0x45,0x45,...get(r.count),0x45,0x45,0x71,
        ...end(first),...get(r.base),0xad,0x56,0x71,
        ...end(r),...get(first.base),0xad,0x56,0x71]));
    }
    const params=regionParams(fn),args=refs.flatMap(regionWords);let param=params.length;
    for(let j=0;j<fn.parameters.length;j++){
      const p=fn.parameters[j],rep=plan.argumentReps[j];
      if(regionType(p.type))continue;
      const abi=p.type==="bool"?"bool":words?rep:"i64";
      params.push(wasmType(abi));
      if(p.type==="bool"){checks.push(...guard([...get(param),...i32(1),0x4b]));args.push(...get(param));}
      else{
        const [lo,hi]=domains[j],arg=value(get(param),lo,hi,"int",abi);
        // An i32 ABI is an explicit raw word, not an unchecked
        // conversion of arbitrary mathematical integers. Bounds are
        // checked on the represented value, with its known signedness.
        const whole=abi==="u32"?[0n,U32]:abi==="s32"?[S32_MIN,S32_MAX]:[MIN,MAX];
        const tests=[];
        if(lo>whole[0])tests.push([...cast(arg,"i64"),...i64(lo),0x53]);
        if(hi<whole[1])tests.push([...cast(arg,"i64"),...i64(hi),0x55]);
        if(tests.length)checks.push(...guard([...tests.flat(),...(tests.length===2?[0x72]:[])]));
        args.push(...cast(arg,rep));
      }
      param++;
    }
    const resultRep=fn.resultType==="int"?(words?plan.range.rep:"i64"):"bool",ret=wasmType(resultRep);
    const body=[0,...checks,...args,...call(plan.index),
      ...(fn.resultType==="int"?cast({...plan.range,code:[]},resultRep):[]),0x0b];
    const index=compiled.length;
    compiled.push({type:[0x60,...vec(params.map(t=>[t])),...vec([[ret]])],body});
    if(words)wordSignatures[name]={parameters:plan.argumentReps.filter(x=>x!==null),result:resultRep,...(multiRegion?{regions:refs.length}:{})};
    return {name:words?name+"$word":name,index};
  }
  const exports=entryPlans.flatMap(entry=>wordABI?[wrapper(entry),wrapper(entry,true)]:[wrapper(entry)]);
  // Widening may have compiled transient recurrence specializations.
  // Emit only the transitive closure of the public entry wrappers.
  const live=new Set(),pending=exports.map(e=>e.index);
  while(pending.length){
    const i=pending.pop();if(live.has(i))continue;live.add(i);
    for(const item of compiled[i].body)if(typeof item==="object"&&item.target!==undefined)pending.push(item.target);
  }
  const ids=[...live].sort((a,b)=>a-b),remap=new Map(ids.map((id,i)=>[id,i]));
  const selected=ids.map(id=>{
    const c=compiled[id];return {type:c.type,body:c.body.map(x=>typeof x==="object"&&x.target!==undefined?{target:remap.get(x.target)}:x)};
  });
  stats.emittedFunctions=selected.length;
  stats.discardedSpecializations=compiled.length-selected.length;
  const entrypoints=exports.map(e=>({name:e.name,index:remap.get(e.index)}));
  const common={semanticHash:program.semanticHash,recordBytes:layout.recordBytes,
    fields:fields.map(f=>({...f})),entries:entryPlans.map(e=>e.name),wordSignatures:Object.freeze(wordSignatures),
    ...(typedLayout?{typedRecordLayout:{type:typedLayout.type,coordinates:typedLayout.coordinates.map((c,i)=>({...c,field:i}))}}:{}),
    optimization:Object.freeze(stats),addressEvidence,...(relocatable?{relocatable:true}:{}),...(multiRegion?{multiRegion:true}:{})};
  if(target==="x86_64-sysv")return {schema:"gs-code/native-record-machine-v1",target,...common,
    ...compileRecordMachine(selected,entrypoints,{registerAllocation})};
  const bodies=selected.map(c=>c.body.flatMap(x=>typeof x!=="object"?[x]:
    x.regionBytes?[0x3f,0,0xad,...i64(65536),0x7e]:[0x10,...unsigned(x.target)]));
  const imports=[...str("env"),...str("memory"),0x02,0,0];
  const bytes=Uint8Array.from([0,97,115,109,1,0,0,0,...sec(1,vec(selected.map(c=>c.type))),
    ...sec(2,vec([imports])),...sec(3,vec(selected.map((_,i)=>unsigned(i)))),
    ...sec(7,vec(entrypoints.map(e=>[...str(e.name),0,...unsigned(e.index)]))),
    ...sec(10,vec(bodies.map(body=>[...unsigned(body.length),...body])))]);
  if(!WebAssembly.validate(bytes))fail("invalid generated record WebAssembly");
  return {schema:"gs-code/native-record-buffer-v1",...common,bytes};
}
