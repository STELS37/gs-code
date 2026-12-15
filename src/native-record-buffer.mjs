// Exact integer GS over a uniquely owned, packed record region.
// Scalar reads see the original immutable value. For a state-producing
// expression, scalar operands are computed before changing its input;
// only the final collection is observable. This is an explicit physical
// projection, not a change to the unbounded mathematical language.
import {validateNativeProgram,nativeFunctionTotal,nativeArguments} from "./native-language.mjs";
import {nativeRecordFields,nativeSequenceElementType,isNativeGenericSequenceType,nativeChoiceCases,nativeCollectionStorage,nativeSequenceValue,variant} from "./native-values.mjs";
import {nativeDefaultExpression} from "./native-constructive.mjs";
import {typedRecordCoordinate,typedRecordCoordinates} from "./native-value-coordinates.mjs";
import {nativeSequenceBuilderPlan} from "./native-append.mjs";
import {canonical} from "./snapshot.mjs";

import {shareNativeExpressionRoots,mapNativeExpressionGraph,nativeExpressionObjectHash} from "./native-expression-graph.mjs";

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
// Preserve the record compiler API while all physical projections share the same coordinates.
export {typedRecordCoordinate,typedRecordCoordinates};
function defaultTypedLayout(coordinates){
  let offset=0,alignment=1;
  const fields=coordinates.map(({type,maxTag,codeUnit,spanRole,padding})=>{
    const kind=padding?"u8":spanRole?"u32":codeUnit?"u16":maxTag!==undefined?(maxTag<=255?"u8":maxTag<=65535?"u16":"u32"):type==="bool"?"u8":"safe64",bytes=fieldKinds[kind].bytes;
    alignment=Math.max(alignment,bytes);offset=Math.ceil(offset/bytes)*bytes;
    const field={kind,base:0,offset};offset+=bytes;return field;
  });
  const stride=Math.ceil(offset/alignment)*alignment;
  return fields.map(f=>({...f,stride}));
}
function checkTypedCoordinates(coordinates,layout){
  if(coordinates.length!==layout.fields.length)fail("physical layout differs from the typed element coordinates");
  coordinates.forEach((c,i)=>{
    const f=layout.fields[i];
    if(c.maxTag!==undefined&&(f.min>0n||f.max<BigInt(c.maxTag)))fail("physical field cannot represent all choice tags");
    if(c.codeUnit&&f.max<0n)fail("physical field cannot represent text code units");
    if(c.spanRole&&(f.min!==0n||f.max!==4294967295n||f.kind!=="u32"))fail("physical span coordinates use unsigned 32-bit words");
  });
}
function recordLimit(layout,requested){
  const capacity=Math.min(4294967295,Math.floor(4294967296/layout.recordBytes));
  if(requested===undefined)return BigInt(capacity);
  if(!Number.isSafeInteger(requested)||requested<1||requested>capacity)fail("invalid physical record capacity");
  return BigInt(requested);
}
function recordAddressEvidence(layout,maxRecords){
  return Object.freeze({maximumRecords:Number(maxRecords),recordBytes:layout.recordBytes,
    fields:layout.fields.map(f=>{
      const [extent,base,step,offset,bytes]=[layout.recordBytes,f.base,f.stride,f.offset,f.bytes].map(BigInt);
      const end=storageLaws.storage_field_address(maxRecords,maxRecords-1n,base,step,offset)+bytes;
      const slack=storageLaws.storage_field_slack(maxRecords,maxRecords-1n,extent,base,step,offset,bytes);
      if(slack<0n||end+slack!==maxRecords*extent||end>4294967296n)fail("field address proof failed");
      return {end:Number(end),slack:Number(slack)};
    })});
}
export function compileNativeRecordBuffer(input,{fields,entries,minimumRecords=0,maximumRecords,collectionDomains={},entryDomains={},materialize=false,fuseStreams=true,specialize=true,preciseDomains=false,wordABI=false,target="wasm",registerAllocation=true,ownedScalarEntries=false,relocatable=false,multiRegion=false,growMemory=false}={}){
  if(!["wasm","x86_64-sysv"].includes(target))fail("unknown physical record target");
  const growOutput=growMemory===true&&materialize,
    growWorkspace=growMemory&&typeof growMemory==="object"&&!Array.isArray(growMemory)?
      growMemory.workspacePrefixRecords:undefined,
    growCommit=growWorkspace===undefined?undefined:growMemory.workspaceCommitRecords??minimumRecords,
    lazyTail=growCommit!==undefined&&growCommit<minimumRecords;
  if(growMemory!==false&&(target!=="wasm"||(!growOutput&&
    (!Number.isSafeInteger(growWorkspace)||growWorkspace<1||materialize||relocatable||multiRegion||
     ownedScalarEntries||wordABI||minimumRecords!==maximumRecords||
     !Number.isSafeInteger(growCommit)||growCommit<growWorkspace||growCommit>minimumRecords))))
    fail("invalid growing memory projection");
  if(![false,true,"parts","consume"].includes(ownedScalarEntries))fail("invalid owned scalar projection");
  if(multiRegion&&(!relocatable||ownedScalarEntries))fail("multi-region projection requires explicit independent region bindings");
  const program=validateNativeProgram(input);
  const selectedFunctions=program.functions.filter(fn=>!entries||entries.includes(fn.name)),
    collectionType=t=>t==="text"||nativeSequenceElementType(t)!==undefined;
  if(materialize&&(!entries?.length||ownedScalarEntries||wordABI||selectedFunctions.some(fn=>!collectionType(fn.resultType))))
    fail("materialization entries must return collections");
  const typedInputs=[...new Set(selectedFunctions
    .flatMap(fn=>fn.parameters.map(p=>p.type)).filter(t=>t==="text"||isNativeGenericSequenceType(t)||materialize&&t==="ints"))];
  let typedLayout;
  if(typedInputs.length){
    const type=typedInputs[0],leaves=type==="text"?[{path:[],type:"int",codeUnit:true}]:typedRecordCoordinates(nativeSequenceElementType(type)),
      coordinates=leaves?.length===0?[{path:[],type:"int",padding:true}]:leaves;
    if(typedInputs.length!==1||!coordinates?.length)fail("physical typed sequences need one fixed element layout");
    typedLayout={type,coordinates};
    fields??=defaultTypedLayout(coordinates);
    if(fields.length!==coordinates.length)fail("physical layout differs from the typed element coordinates");
    const selected=entries??program.functions.filter(fn=>fn.parameters.some(p=>p.type===type)).map(fn=>fn.name);
    for(const name of selected)if(!nativeFunctionTotal(program,name))fail("typed physical projection needs total entry "+name);
  }
  if(materialize&&!typedLayout)fail("materialization needs a typed input region");
  const regionType=type=>type===typedLayout?.type||!materialize&&type==="ints";
  const layout=checkedLayout(fields),stride=layout.fields.length;
  if(typedLayout)checkTypedCoordinates(typedLayout.coordinates,layout);
  if(!Number.isSafeInteger(minimumRecords)||minimumRecords<0||minimumRecords>4294967295)fail("invalid minimum record count");
  const maxRecords=recordLimit(layout,maximumRecords);
  if(BigInt(minimumRecords)>maxRecords)fail("minimum record count exceeds physical address domain");
  // Each nested span uses the same checked packed layout. Its offset is
  // relative to the admitted region, not to the host pointer or parent
  // record. Immutable spans may share the same payload.
  const collectionLayouts=new Map();
  if(typedLayout)collectionLayouts.set(typedLayout.type,{...typedLayout,layout,maxRecords});
  function collectionLayout(type){
    if(collectionLayouts.has(type))return collectionLayouts.get(type);
    const coordinates=type==="text"?[{path:[],type:"int",codeUnit:true}]:
      typedRecordCoordinates(nativeSequenceElementType(type));
    if(!coordinates)fail("cannot derive nested collection layout");
    const rows=coordinates.length?coordinates:[{path:[],type:"int",padding:true}];
    const domain=Object.hasOwn(collectionDomains,type)?collectionDomains[type]:{},
      layout=checkedLayout(domain.fields??defaultTypedLayout(rows)),maxRecords=recordLimit(layout,domain.maximumRecords);
    checkTypedCoordinates(rows,layout);
    const descriptor={type,coordinates:rows,layout,maxRecords};
    collectionLayouts.set(type,descriptor);
    return descriptor;
  }
  // Include every reachable layout, even when this entry only demands
  // a subset of the structure's fields.
  if(typedLayout){
    const pending=[collectionLayout(typedLayout.type),...(materialize?selectedFunctions.map(fn=>collectionLayout(fn.resultType)):[])],visited=new Set();
    while(pending.length){
      const current=pending.pop();
      if(visited.has(current.type))continue;visited.add(current.type);
      for(const c of current.coordinates)if(c.spanType)pending.push(collectionLayout(c.spanType));
    }
  }

  for(const type of Object.keys(collectionDomains))
    if(type===typedLayout?.type||!collectionLayouts.has(type))fail("unknown nested physical collection domain "+type);
  // A nested read-only span can reference bytes beyond its root record
  // header. The legacy mutable-region ownership check covers only fixed
  // extents, so it is not evidence of nonaliasing for these spans.
  if(!materialize&&collectionLayouts.size>1&&(ownedScalarEntries||program.functions.some(fn=>
    (!entries||entries.includes(fn.name))&&fn.resultType==="ints"&&fn.parameters.some(p=>p.type===typedLayout.type))))
    fail("no ownership proof for mutable projection alongside nested spans");

  // The bootstrap-proved field-slack law applies to every 0 <= index <
  // capacity. Check the concrete layout at the monotone upper end using
  // exact arithmetic; the public wrapper admits that capacity.
  const addressEvidence=recordAddressEvidence(layout,maxRecords);
  const machine=(lo,hi)=>!specialize?"i64":unsigned32(lo,hi)?"u32":signed32(lo,hi)?"s32":"i64";
  const wasmType=rep=>rep==="i64"?I64:I32;
  const regionCount=fn=>multiRegion?fn.parameters.filter(p=>regionType(p.type)).length:1;
  const regionWidth=relocatable?2:1;
  // In materialization mode every internal call carries the same input
  // boundary. The output arena starts at that boundary; source spans
  // can never read an output written by an earlier stage.
  const boundaryParam=fn=>regionWidth*regionCount(fn);
  const writeParam=fn=>boundaryParam(fn)+1;
  const regionParams=fn=>Array(boundaryParam(fn)+(materialize?2:0)).fill(I32);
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
  // A typed layout and its entry domains are already established bounds.
  // Keep those bounds for captured operands instead of widening a small
  // parameter to a machine bucket that may make a valid product overflow.
  // The legacy packed integer recurrence specialization retains its buckets.
  const argumentDomain=v=>v.type==="bool"?null:typedLayout||preciseDomains?[v.lo,v.hi]:domain(v.lo,v.hi);
  const defaultDomain=p=>p.type==="int"?[-SAFE,SAFE]:null;
  function validateFunction(fn){
    if(!fn||fn.requires.length||!["int","bool","ints"].includes(fn.resultType)&&!(materialize&&collectionType(fn.resultType))||
      fn.parameters.some(p=>!["int","bool"].includes(p.type)&&!regionType(p.type))||
      !multiRegion&&fn.parameters.filter(p=>regionType(p.type)).length>1||
      !materialize&&fn.resultType==="ints"&&!fn.parameters.some(p=>p.type==="ints"))
      fail("record projection requires total functions and one collection value");
  }
  function typedStep(e){
    const source=e.args[0],key=e.callee+":"+nativeExpressionObjectHash(source);
    if(typedSteps.has(key))return typedSteps.get(key);
    const step=byName.get(e.callee);
    if(!step||step.requires.length||!nativeFunctionTotal(program,e.callee))fail("physical fold step is not total");
    const [acc,element,index,...captures]=step.parameters;
    const used=new Set(step.parameters.map(p=>p.name)),sourceBindings=new Map(),sourceOperands=[];
    const variable=p=>({op:"var",type:p.type,name:p.name});
    const [view]=mapNativeExpressionGraph([source],(n,args)=>{
      if(n.op==="var"){
        if(!sourceBindings.has(n.name)){
          let name="gs_record_source_"+sourceBindings.size;
          while(used.has(name))name+="_";
          used.add(name);sourceBindings.set(n.name,{name,type:n.type});sourceOperands.push(n);
        }
        return variable(sourceBindings.get(n.name));
      }
      return args===undefined?n:{...n,args};
    });
    const item=source.type==="text"?{op:"text_at",type:"int",args:[view,variable(index)]}:
      {op:source.type==="ints"?"ints_get":"seq_get",type:element.type,args:[view,variable(index),nativeDefaultExpression(element.type)]};
    const [body]=mapNativeExpressionGraph([step.body],(n,args)=>n.op==="var"&&n.name===element.name?item:
      args===undefined?n:{...n,args});
    let name="gs_physical_fold_"+typedSteps.size;
    while(byName.has(name))name+="_";
    const parameters=[acc,index,...sourceBindings.values(),...captures],declaration={name,parameters,resultType:step.resultType,body,requires:[],ensures:[]};
    // Revalidate the derived expression and invocation signatures in the
    // canonical language before entering the physical representation.
    const verified=validateNativeProgram({schema:program.schema,functions:[...program.functions,declaration]});
    byName.set(name,verified.functions.at(-1));
    const result={name,operands:sourceOperands};typedSteps.set(key,result);
    boundedIncrement(name,byName.get(name));
    return result;
  }
  // Counted loops and collection folds share the same finite-horizon
  // additive range proof, including deltas that read captured regions.
  function boundedIncrement(name,step){
    if(boundedSteps.has(name))return boundedSteps.get(name);
    boundedSteps.set(name,undefined);
    if(step.resultType!=="int"||step.parameters[0]?.type!=="int")return;
    const acc=step.parameters[0],body=step.body,accumulator=n=>n.op==="var"&&n.name===acc.name;
    let delta;
    if(body.op==="add"){
      if(accumulator(body.args[0]))delta=body.args[1];
      else if(accumulator(body.args[1]))delta=body.args[0];
    }else if(body.op==="sub"&&accumulator(body.args[0]))delta={op:"neg",type:"int",args:[body.args[1]]};
    if(!delta||dependsOn(delta,acc.name))return;
    let deltaName=name+"_increment";while(byName.has(deltaName))deltaName+="_";
    const declaration={name:deltaName,parameters:step.parameters,resultType:"int",body:delta,requires:[],ensures:[]},
      increment=validateNativeProgram({schema:program.schema,functions:[...program.functions,declaration]});
    byName.set(deltaName,increment.functions.at(-1));boundedSteps.set(name,deltaName);
    return deltaName;
  }
  // The reservation is performed by the generated WASM entry, not by
  // a host callback. The end is an unsigned i64 byte extent, so 4 GiB
  // and the final partial page do not wrap through an i32 address.
  function reserveMemory(end){
    return [
      ...end,...i64(4294967296n),0x56,0x04,VOID,0x00,0x0b,
      ...end,{regionBytes:true},0x56,0x04,VOID,
      ...end,...i64(65535),0x7c,...i64(16),0x88,0xa7,
      0x3f,0,0x6b,0x40,0,...i32(-1),0x46,0x04,VOID,0x00,0x0b,
      0x0b
    ];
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
    const callRegions=refs=>[...(multiRegion?refs.flatMap(regionWords):regionWords(implicit)),
      ...(materialize?[...get(boundaryParam(fn)),...get(writeParam(fn))]:[])];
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
      if(ref.base!==undefined)code.push(...get(ref.base),0x6a);
      return code;
    }
    function valid(record,ref){
      if(record.rep!=="i64"&&(record.lo>=0n||(ref.maxRecords??maxRecords)<=2147483648n))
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
    function store(record,v,f,ref=owner,enabled){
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
      let location=address(record,f,ref);
      // Only potentially uncommitted output stores need a reservation.
      // The original checked address and store are used unchanged.
      if(lazyTail&&(record.hi*BigInt(f.stride)+maxRecords*BigInt(f.base)+BigInt(f.offset+f.bytes)>
        BigInt(growCommit)*BigInt(layout.recordBytes))){
        const destination=temp("u32");
        location=[...location,...set(destination),
          ...reserveMemory([...get(destination),0xad,...i64(f.offset+f.bytes),0x7c]),...get(destination)];
      }
      const write=[...location,...fieldCode,f.bytes===1?0x3a:f.bytes===2?0x3b:f.bytes===4?0x36:f.kind==="safe64"?0x37:0x39,
        f.bytes===1?0:f.bytes===2?1:f.bytes===4?2:3,...unsigned(f.offset)];
      return [...check,...(enabled===undefined?write:[...get(enabled),0x04,VOID,...write,0x0b])];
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
      let stateDomain=mutating||booleanState?null:argumentDomain(seedValue),step,preState;
      const increment=mutating||booleanState?undefined:preciseDomains?
        boundedIncrement(e.callee,spec):boundedSteps.get(e.callee);
      if(increment){
        const delta=compile(increment,[[0n,0n],indexDomain,...captureDomains]).range,
          count=max([0n,n.hi]),beforeCount=max([0n,count-1n]);
        const lower=k=>seedValue.lo+min([0n,delta.lo])*k,upper=k=>seedValue.hi+max([0n,delta.hi])*k;
        stateDomain=[lower(count),upper(count)];
        // An additive transition has a finite-horizon invariant, not an
        // unbounded fixed point. Its pre-state range excludes the final
        // iteration. Every actual intermediate/result must fit i64.
        admitted(value([],stateDomain[0],stateDomain[1]));
        preState=[lower(beforeCount),upper(beforeCount)];
        step=compile(e.callee,[preState,indexDomain,...captureDomains]);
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
        result.index=local;result.preRange=preState??range;seedCode=[...cast(seedValue,rep),...set(local)];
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
    const literal=n=>({op:"literal",type:"int",value:String(n)}),
      textLabel=value=>({op:"literal",type:"text",value}),
      term=(op,type,...args)=>({op,type,args});
    const choose=(condition,a,b)=>term("if",a.type,condition,a,b);
    function project(root,path,type){
      return isolated(()=>projectedField(root,path,type));
    }
    function selectValue(c,a,b,type){
      const lo=min([a.lo,b.lo]),hi=max([a.hi,b.hi]),rep=type==="bool"?"bool":machine(lo,hi);
      return value([...c.code,0x04,wasmType(rep),...cast(a,rep),0x05,...cast(b,rep),0x0b],lo,hi,type,rep);
    }
    function tagOrdinal(type,tag){
      const index=nativeChoiceCases(type)?.findIndex(f=>f.name===tag);
      if(index===undefined||index<0)fail("unknown physical choice tag");
      return index;
    }
    const lengthDemand=Object.freeze({kind:"length"});
    const elementDemand=(index,fallback)=>({kind:"element",index,fallback});
    function projectedField(root,path,type){
      if(root.op==="call"&&path.length)return projectedField(inlineProjection(byName.get(root.callee),root.args),path,type);
      if(root.op==="field")return projectedField(root.args[0],[root.args[1].value,...path],type);
      if(root.op==="case_get"){
        const [subject,label,fallback]=root.args,tag=label.value,before=[];
        const d=bind(projectedField(fallback,path,type),before);
        const ordinal=tagOrdinal(subject.type,tag),actual=projectedField(subject,["$tag"],"int");
        const condition=truth([...cast(actual,"i64"),...i64(ordinal),0x51]);
        const selected=selectValue(condition,project(subject,["$case",tag,...path],type),d,type);
        return {...selected,code:[...before,...selected.code]};
      }
      if(root.op==="seq_get"||root.op==="ints_get"&&typedLayout&&(typedLayout.type==="ints"||root.args[0].op!=="var")){
        return projectedField(root.args[0],[elementDemand(root.args[1],root.args[2]),...path],type);
      }
      if(!path.length)return scalar(root);
      if(root.op==="variant"){
        const tag=root.args[1].value;
        if(path[0]==="$tag")return scalar(literal(tagOrdinal(root.type,tag)));
        if(path[0]==="$case"){
          const payload=nativeChoiceCases(root.type)?.find(c=>c.name===path[1]);
          if(!payload)fail("unknown physical choice payload");
          return projectedField(tag===path[1]?root.args[2]:nativeDefaultExpression(payload.type),path.slice(2),type);
        }
        fail("invalid physical choice coordinate");
      }
      if(root.op==="record"){
        const at=root.args.findIndex((a,i)=>i%2===0&&a.value===path[0]);
        if(at<0)fail("unknown physical record field");
        return projectedField(root.args[at+1],path.slice(1),type);
      }
      if(root.op==="if"){
        const c=scalar(root.args[0]),a=project(root.args[1],path,type),b=project(root.args[2],path,type);
        return selectValue(c,a,b,type);
      }
      if(typeof path[0]==="object")return collectionDemand(root,path,type);
      fail("physical field must project a typed sequence element");
    }
    function coordinateRead(descriptor,ref,index,path,type){
      const coordinate=descriptor.coordinates.findIndex(c=>c.path.length===path.length&&c.path.every((p,i)=>p===path[i])&&c.type===type);
      if(coordinate<0)fail("unknown physical typed coordinate");
      const field=descriptor.layout.fields[coordinate],coordinateType=descriptor.coordinates[coordinate];
      let item=load(index,field,ref);
      // A packed safe64 lane uses a signed i64 carrier but has a
      // narrower mathematical domain. Establish that domain at demand,
      // just as entry argument wrappers establish scalar domains.
      if(field.kind==="safe64"){
        const checks=[],loaded=bind(item,checks);
        checks.push(...cast(loaded,"i64"),...i64(field.min),0x53,
          ...cast(loaded,"i64"),...i64(field.max),0x55,0x72,0x04,VOID,0x00,0x0b);
        item={...item,code:[...checks,...loaded.code]};
      }
      const upper=coordinateType.maxTag??(coordinateType.codeUnit?65535:undefined);
      if(upper!==undefined&&(item.lo<0n||item.hi>BigInt(upper))){
        const checks=[],loaded=bind(item,checks);
        // Invalid tags and code units have no source value. Admit the
        // demanded coordinate before assigning it a narrower range.
        checks.push(...cast(loaded,"i64"),...i64(upper),0x56,0x04,VOID,0x00,0x0b);
        item=value([...checks,...loaded.code],max([0n,item.lo]),min([BigInt(upper),item.hi]),"int",loaded.rep);
      }
      if(type==="bool")item=truth([...item.code,item.rep==="i64"?0x50:0x45,0x45]);
      return item;
    }
    function spanRef(descriptor,ref,index,prefix){
      const coordinate=descriptor.coordinates.find(c=>c.spanRole==="offset"&&c.path.length===prefix.length+1&&prefix.every((p,i)=>p===c.path[i]));
      if(!coordinate)fail("physical span path is not a collection");
      const child=collectionLayout(coordinate.spanType),before=[],
        offset=bind(coordinateRead(descriptor,ref,index,[...prefix,"$offset"],"int"),before),
        length=bind(coordinateRead(descriptor,ref,index,[...prefix,"$length"],"int"),before),
        base=temp("u32"),count=temp("u32");
      const guard=code=>[...code,0x04,VOID,0x00,0x0b];
      before.push(...guard([...cast(length,"i64"),...i64(child.maxRecords),0x56]));
      // The count check bounds the multiplication to 2^32, so this
      // exact i64 extent computation cannot wrap.
      const extent=[...cast(offset,"i64"),...cast(length,"i64"),...i64(child.layout.recordBytes),0x7e,0x7c];
      before.push(...guard([...extent,...(materialize?[...get(boundaryParam(fn)),0xad]:[{regionBytes:true}]),0x56]),
        ...guard([...extent,...i64(4294967296n),0x56]),
        ...cast(offset,"u32"),...set(base),...cast(length,"u32"),...set(count));
      return {descriptor:child,ref:{base,count,maxRecords:child.maxRecords,nested:true},before};
    }
    function memoryDemand(descriptor,ref,index,path,type){
      const at=path.findIndex(x=>typeof x==="object");
      if(at<0)return coordinateRead(descriptor,ref,index,path,type);
      const span=spanRef(descriptor,ref,index,path.slice(0,at)),demand=path[at],rest=path.slice(at+1),
        item=regionDemand(span.descriptor,span.ref,demand,rest,type);
      return {...item,code:[...span.before,...item.code]};
    }
    function regionDemand(descriptor,ref,demand,path,type){
      if(demand.kind==="length"){
        if(path.length)fail("invalid physical length projection");
        const rep=machine(0n,descriptor.maxRecords);
        return value([...get(ref.count),...(rep==="i64"?[0xad]:[])],0n,descriptor.maxRecords,"int",rep);
      }
      const before=[],index=bind(scalar(demand.index),before),
        fallback=projectedField(demand.fallback,path,type),d=bind(fallback,before);
      const item=isolated(()=>memoryDemand(descriptor,ref,index,path,type));
      if(!ref.nested&&index.lo>=0n&&index.hi<BigInt(minimumRecords)){
        stats.directFieldAccesses++;return {...item,code:[...before,...item.code]};
      }
      const selected=selectValue(truth(valid(index,ref)),item,d,type);
      return {...selected,code:[...before,...selected.code]};
    }
    function collectionLength(source){return term(source.type==="text"?"text_len":source.type==="ints"?"ints_len":"seq_len","int",source);}
    function substituteProjection(expr,bindings){
      return mapNativeExpressionGraph([expr],(n,children)=>n.op==="var"?bindings.get(n.name):
        children===undefined?n:{...n,args:children})[0];
    }
    function inlineProjection(fn,args){
      if(!fn||fn.parameters.length!==args.length||fn.parameters.some((p,i)=>p.type!==args[i].type)||!nativeFunctionTotal(program,fn.name))
        fail("physical projection requires an admitted total declaration");
      const bindings=new Map(fn.parameters.map((p,i)=>[p.name,args[i]]));
      return substituteProjection(fn.body,bindings);
    }
    function collectionStep(source,element,index){
      return inlineProjection(byName.get(source.callee),[element,index,...source.args.slice(1)]);
    }
    // The indexed producer is shared by scalar demand and materialization.
    // A filtering stage advances its own output index only when selected.
    function appendProducer(source){
      if(source.op!=="fold"||source.type!=="ints"||!nativeFunctionTotal(program,source.callee))return;
      const plan=nativeSequenceBuilderPlan(byName.get(source.callee));
      return plan?.kind==="append"&&plan.inline&&plan.independent?plan:undefined;
    }
    const knownElements=new WeakSet();
    function streamSource(source,consume){
      const append=appendProducer(source);
      if(append){
        const upper=collectionUpper(source);
        return withPhysicalIndex(max([0n,upper-1n]),(index,local)=>{
          const forward=item=>[...isolated(()=>consume(item,index)),...get(local),...i64(1),0x7c,...set(local)];
          const seed=streamSource(source.args[1],forward),
            body=streamSource(source.args[0],(item,at)=>{
              const bindings=new Map(append.parameters.map((p,i)=>[p,[source.args[1],item,at,...source.args.slice(2)][i]])),
                values=()=>append.suffix.flatMap(expr=>forward(substituteProjection(expr,bindings)));
              if(!append.guard)return values();
              const condition=isolated(()=>scalar(substituteProjection(append.guard,bindings))),code=isolated(values);
              return [...condition.code,...(append.when?[]:[0x45]),0x04,VOID,...code,0x0b];
            });
          return [...i64(0),...set(local),...seed,...body];
        });
      }
      if(source.op==="call")return streamSource(inlineProjection(byName.get(source.callee),source.args),consume);
      if(source.op==="if"){
        const condition=scalar(source.args[0]),
          yes=isolated(()=>streamSource(source.args[1],consume)),
          no=isolated(()=>streamSource(source.args[2],consume));
        return [...condition.code,0x04,VOID,...yes,0x05,...no,0x0b];
      }
      if(["map","map_ints"].includes(source.op))
        return streamSource(source.args[0],(item,index)=>consume(collectionStep(source,item,index),index));
      if(source.op==="filter"){
        // The output can never exceed the input cardinality. The actual
        // counter uses i64 and retains a conservative exact bound.
        const upper=collectionUpper(source.args[0]);
        return withPhysicalIndex(max([0n,upper-1n]),(selected,local)=>{
          const stream=streamSource(source.args[0],(item,index)=>{
            const predicate=isolated(()=>scalar(collectionStep(source,item,index))),
              body=isolated(()=>consume(item,selected));
            return [...predicate.code,0x04,VOID,...body,
              ...get(local),...i64(1),0x7c,...set(local),0x0b];
          });
          return [...i64(0),...set(local),...stream];
        });
      }
      if(["seq_concat","ints_concat","text_concat"].includes(source.op)){
        const upper=collectionUpper(source);
        return withPhysicalIndex(max([0n,upper-1n]),(index,local)=>{
          const forward=item=>[...isolated(()=>consume(item,index)),...get(local),...i64(1),0x7c,...set(local)];
          return [...i64(0),...set(local),...streamSource(source.args[0],forward),...streamSource(source.args[1],forward)];
        });
      }
      const before=[],length=bind(scalar(collectionLength(source)),before);
      return withPhysicalIndex(max([0n,length.hi-1n]),(index,clock)=>{
        const item=collectionElement(source,index);
        knownElements.add(item);
        const body=isolated(()=>consume(item,index));
        return [...before,...i64(0),...set(clock),0x02,VOID,0x03,VOID,
          ...get(clock),...cast(length,"i64"),0x59,0x0d,1,...body,
          ...get(clock),...i64(1),0x7c,...set(clock),0x0c,0,0x0b,0x0b];
      });
    }
    function collectionUpper(source){
      const append=appendProducer(source);
      if(append)return collectionUpper(source.args[1])+BigInt(append.width)*collectionUpper(source.args[0]);
      if(["map","map_ints","filter"].includes(source.op))return collectionUpper(source.args[0]);
      if(source.op==="call")return collectionUpper(inlineProjection(byName.get(source.callee),source.args));
      if(["seq_concat","ints_concat","text_concat"].includes(source.op))return source.args.map(collectionUpper).reduce((a,b)=>a+b,0n);
      if(source.op==="if")return max(source.args.slice(1).map(collectionUpper));
      return max([0n,isolated(()=>scalar(collectionLength(source))).hi]);
    }
    function streamCount(source){
      const result=temp("i64"),upper=collectionUpper(source),
        code=streamSource(source,()=>[...get(result),...i64(1),0x7c,...set(result)]);
      return value([...i64(0),...set(result),...code,...get(result)],0n,upper,"int","i64");
    }
    function collectionDemand(source,path,type){
      const [demand,...rest]=path;
      if(["map","map_ints"].includes(source.op)){
        const input=source.args[0],length=collectionLength(input);
        if(demand.kind==="length")return scalar(length);
        const condition=scalar(term("and","bool",term("gte","bool",demand.index,literal(0)),term("lt","bool",demand.index,length))),
          item=collectionStep(source,collectionElement(input,demand.index),demand.index),
          before=[],fallback=bind(projectedField(demand.fallback,rest,type),before),
          selected=selectValue(condition,project(item,rest,type),fallback,type);
        return {...selected,code:[...before,...selected.code]};
      }
      const append=appendProducer(source);
      if(source.op==="filter"||append){
        if(demand.kind==="length"){
          if(append&&!append.guard)return scalar(term("add","int",collectionLength(source.args[1]),
            term("mul","int",literal(append.width),collectionLength(source.args[0]))));
          return streamCount(source);
        }
        const before=[],index=bind(scalar(demand.index),before),fallback=bind(projectedField(demand.fallback,rest,type),before),
          rep=type==="bool"?"bool":"i64",result=temp(rep);
        let range=fallback;
        const code=streamSource(source,(item,at)=>{
          const projected=project(item,rest,type);
          range={lo:min([range.lo,projected.lo]),hi:max([range.hi,projected.hi])};
          return [...cast(scalar(at),"i64"),...cast(index,"i64"),0x51,0x04,VOID,
            ...cast(projected,rep),...set(result),0x0b];
        });
        return value([...before,...cast(fallback,rep),...set(result),...code,...get(result)],range.lo,range.hi,type,rep);
      }
      if(source.op==="var"){
        if(source.type==="ints"&&typedLayout?.type!=="ints"){
          if(rest.length)fail("invalid integer element projection");
          return scalar(demand.kind==="length"?term("ints_len","int",source):term("ints_get","int",source,demand.index,demand.fallback));
        }
        const descriptor=collectionLayout(source.type);
        return regionDemand(descriptor,array(source),demand,rest,type);
      }
      if(source.type==="text"){
        if(rest.length)fail("invalid text code-unit projection");
        return demand.kind==="length"?textLengthDemand(source):textReadDemand(source,demand.index);
      }
      if(source.op==="seq"||source.op==="ints"){
        const items=source.op==="seq"?source.args.slice(1):source.args;
        if(demand.kind==="length")return scalar(literal(items.length));
        const before=[],index=bind(scalar(demand.index),before),d=bind(projectedField(demand.fallback,rest,type),before);
        function pick(lo,hi){
          if(hi-lo===1)return project(items[lo],rest,type);
          const mid=lo+Math.floor((hi-lo)/2);
          return selectValue(truth([...cast(index,"i64"),...i64(mid),0x53]),pick(lo,mid),pick(mid,hi),type);
        }
        if(!items.length)return {...d,code:[...before,...d.code]};
        const valid=truth([...cast(index,"i64"),...i64(items.length),0x54]),
          selected=selectValue(valid,pick(0,items.length),d,type);
        return {...selected,code:[...before,...selected.code]};
      }
      if(source.op==="seq_concat"||source.op==="ints_concat"){
        const [a,b]=source.args,length=collectionLength(a);
        if(demand.kind==="length")return scalar(term("add","int",length,collectionLength(b)));
        const condition=scalar(term("lt","bool",demand.index,length)),
          left=project(a,[demand,...rest],type),
          right=project(b,[elementDemand(term("sub","int",demand.index,length),demand.fallback),...rest],type);
        return selectValue(condition,left,right,type);
      }
      if(source.op==="seq_set"||source.op==="ints_set"){
        const [base,at,item]=source.args,length=collectionLength(base);
        if(demand.kind==="length")return scalar(length);
        const condition=scalar(term("and","bool",term("eq","bool",demand.index,at),
          term("and","bool",term("gte","bool",at,literal(0)),term("lt","bool",at,length))));
        return selectValue(condition,project(item,rest,type),project(base,path,type),type);
      }
      fail("physical collection demand requires an admitted view");
    }
    function textLength(source){
      return term("text_len","int",source);
    }
    function clampTextIndex(index,length){
      const zero=literal(0);
      return choose(term("lt","bool",index,zero),zero,
        choose(term("gt","bool",index,length),length,index));
    }
    function sliceBounds(source){
      const [base,from,to]=source.args,length=textLength(base),
        start=clampTextIndex(from,length),end=clampTextIndex(to,length);
      return {base,start,length:choose(term("gt","bool",end,start),term("sub","int",end,start),literal(0))};
    }
    function textLengthUpper(source){
      if(source.op==="var")return maxRecords;
      if(source.op==="literal")return BigInt(source.value.length);
      if(source.op==="text_concat"||source.op==="if"){
        const bounds=(source.op==="if"?source.args.slice(1):source.args).map(textLengthUpper);
        if(bounds.every(x=>x!==undefined))return source.op==="if"?max(bounds):bounds.reduce((a,b)=>a+b,0n);
      }
      if(source.op==="text_slice")return textLengthUpper(source.args[0]);
      return undefined;
    }
    function textLengthDemand(source){
      if(source.op==="var"||["field","case_get","seq_get","ints_get","call"].includes(source.op))
        return projectedField(source,[lengthDemand],"int");
      if(source.op==="literal")return scalar(literal(source.value.length));
      if(source.op==="text_concat")return scalar(term("add","int",...source.args.map(textLength)));
      if(source.op==="text_slice"){
        const result=scalar(sliceBounds(source).length);
        // The exact clamped difference is between zero and its base
        // length, independently of the original signed endpoints.
        const upper=textLengthUpper(source);
        return {...result,lo:0n,hi:upper===undefined?max([0n,result.hi]):min([upper,max([0n,result.hi])])};
      }
      if(source.op==="if")return scalar(choose(source.args[0],...source.args.slice(1).map(textLength)));
      fail("physical text length requires an admitted view");
    }
    function textReadDemand(source,index){
      const at=(s,i)=>term("text_at","int",s,i),zero=literal(0),missing=literal(-1);
      if(source.op==="var"||["field","case_get","seq_get","ints_get"].includes(source.op))
        return projectedField(source,[elementDemand(index,missing)],"int");
      if(source.op==="literal"){
        const text=source.value,n=text.length;
        if(!n)return scalar(missing);
        function pick(lo,hi){
          if(hi-lo===1)return literal(text.charCodeAt(lo));
          const mid=lo+Math.floor((hi-lo)/2);
          return choose(term("lt","bool",index,literal(mid)),pick(lo,mid),pick(mid,hi));
        }
        return scalar(choose(term("and","bool",term("gte","bool",index,zero),term("lt","bool",index,literal(n))),pick(0,n),missing));
      }
      if(source.op==="text_concat"){
        const [left,right]=source.args,length=textLength(left);
        return scalar(choose(term("lt","bool",index,length),at(left,index),at(right,term("sub","int",index,length))));
      }
      if(source.op==="text_slice"){
        const {base,start,length}=sliceBounds(source);
        return scalar(choose(term("and","bool",term("gte","bool",index,zero),term("lt","bool",index,length)),
          at(base,term("add","int",start,index)),missing));
      }
      if(source.op==="if")return scalar(choose(source.args[0],at(source.args[1],index),at(source.args[2],index)));
      fail("physical text index requires an admitted view");
    }
    // A collection equality is a scalar demand with a length check and
    // a short-circuit traversal. The clock is local to the current loop;
    // nested comparisons introduce independent clocks.
    function withPhysicalIndex(hi,run){
      let name="gs_physical_index";
      while(env.has(name)||arrays.has(name))name+="_";
      const local=temp("i64"),binding={index:local,type:"int",lo:0n,hi:max([0n,hi]),rep:"i64"};
      env.set(name,binding);
      try{return run({op:"var",type:"int",name},local);}
      finally{env.delete(name);}
    }
    function collectionElement(source,index){
      if(source.type==="text")return term("text_at","int",source,index);
      const element=nativeSequenceElementType(source.type);
      return term(source.type==="ints"?"ints_get":"seq_get",element,source,index,nativeDefaultExpression(element));
    }
    function collectionEquality(a,b){
      const before=[],left=bind(scalar(collectionLength(a)),before),right=bind(scalar(collectionLength(b)),before),
        result=temp("bool"),hi=max([0n,left.hi]);
      const loop=withPhysicalIndex(max([0n,hi-1n]),(index,clock)=>{
        const av=collectionElement(a,index),bv=collectionElement(b,index),
          item=isolated(()=>scalar(equalityExpression(av,bv,av.type)));
        return [...i64(0),...set(clock),0x02,VOID,0x03,VOID,
          ...get(clock),...cast(left,"i64"),0x59,0x0d,1,
          ...item.code,0x45,0x04,VOID,...i32(0),...set(result),0x0c,2,0x0b,
          ...get(clock),...i64(1),0x7c,...set(clock),0x0c,0,0x0b,0x0b];
      });
      return truth([...before,...cast(left,"i64"),...cast(right,"i64"),0x51,...set(result),
        ...get(result),0x04,VOID,...loop,0x0b,...get(result)]);
    }
    function equalityExpression(a,b,type){
      const eq=(x,y)=>term("eq","bool",x,y),and=xs=>xs.reduce((x,y)=>term("and","bool",x,y),{op:"literal",type:"bool",value:true});
      const fields=nativeRecordFields(type);
      if(fields)return and(fields.map(f=>equalityExpression(term("field",f.type,a,textLabel(f.name)),term("field",f.type,b,textLabel(f.name)),f.type)));
      const cases=nativeChoiceCases(type);
      if(cases)return and(cases.map(f=>{
        const tag=textLabel(f.name),active=term("is_case","bool",a,tag),other=term("is_case","bool",b,tag),fallback=nativeDefaultExpression(f.type);
        return and([eq(active,other),term("or","bool",term("not","bool",active),
          equalityExpression(term("case_get",f.type,a,tag,fallback),term("case_get",f.type,b,tag,fallback),f.type))]);
      }));
      if(type==="text"||nativeSequenceElementType(type))return eq(a,b);
      if(type!=="int"&&type!=="bool")fail("physical equality requires a typed value");
      return eq(a,b);
    }
    function streamFold(e,reference){
      const source=e.args[0],step=byName.get(e.callee);
      // Retain the existing recurrence proof as the range authority.
      // A stream replaces only the indexed traversal, not the proof.
      const before=[],bindings=[],seed=bind(scalar(e.args[1]),before),
        stateLocal=temp(reference.rep);
      function variable(binding){
        let name="gs_stream_value";
        while(env.has(name)||arrays.has(name))name+="_";
        env.set(name,binding);bindings.push(name);
        return {op:"var",type:binding.type,name};
      }
      try{
        const state=variable({index:stateLocal,type:e.type,rep:reference.rep,
          lo:reference.preRange[0],hi:reference.preRange[1]}),
          captures=e.args.slice(2).map(expr=>{
            if(expr.type!=="int"&&expr.type!=="bool")return expr;
            const v=bind(scalar(expr),before);
            return variable({index:v.local,type:v.type,rep:v.rep,lo:v.lo,hi:v.hi});
          });
        const stream=streamSource(source,(item,index)=>{
          const next=isolated(()=>scalar(inlineProjection(step,[state,item,index,...captures])));
          if(!contains([reference.lo,reference.hi],next.lo,next.hi))fail("stream transition differs from admitted recurrence range");
          return [...cast(next,reference.rep),...set(stateLocal)];
        });
        stats.streamedFolds=(stats.streamedFolds??0)+1;
        return value([...before,...cast(seed,reference.rep),...set(stateLocal),...stream,...get(stateLocal)],
          reference.lo,reference.hi,e.type,reference.rep);
      }catch(error){
        if(!String(error.message).startsWith("GS record buffer:"))throw error;
        return reference;
      }finally{for(const name of bindings)env.delete(name);}
    }
    function virtualProducer(source){
      if(["map","map_ints","filter","seq_concat","ints_concat","text_concat"].includes(source.op)||appendProducer(source))return true;
      if(source.op==="if")return source.args.slice(1).some(virtualProducer);
      return false;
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
      if(e.op==="seq_fold"||e.op==="fold"&&(e.args[0].type==="text"||typedLayout&&e.args[0].type==="ints")){
        const source=e.args[0],count=collectionLength(source),step=typedStep(e);
        const reference=isolated(()=>iteration({op:"iterate",type:e.type,callee:step.name,args:[count,e.args[1],...step.operands,...e.args.slice(2)]},false));
        return fuseStreams&&virtualProducer(source)?isolated(()=>streamFold(e,reference)):reference;
      }
      if(e.op==="text_len")return textLengthDemand(e.args[0]);
      if(e.op==="text_at")return textReadDemand(e.args[0],e.args[1]);
      if(e.op==="is_case"){
        const tag=tagOrdinal(e.args[0].type,e.args[1].value),actual=projectedField(e.args[0],["$tag"],"int");
        return truth([...cast(actual,"i64"),...i64(tag),0x51]);
      }
      if(e.op==="case_get")return projectedField(e,[],e.type);
      if((e.op==="eq"||e.op==="ne")&&(e.args[0].type==="text"||nativeSequenceElementType(e.args[0].type))){
        const result=collectionEquality(...e.args);
        return e.op==="eq"?result:truth([...result.code,0x45]);
      }
      if((e.op==="eq"||e.op==="ne")&&(nativeRecordFields(e.args[0].type)||nativeChoiceCases(e.args[0].type))){
        const eq=equalityExpression(...e.args,e.args[0].type);
        return isolated(()=>scalar(e.op==="eq"?eq:term("not","bool",eq)));
      }
      if(e.op==="seq_len"||typedLayout&&e.op==="ints_len"&&(typedLayout.type==="ints"||e.args[0].op!=="var"))
        return projectedField(e.args[0],[lengthDemand],"int");
      if(e.op==="field"){
        const path=[];let root=e;
        while(root.op==="field"){path.unshift(root.args[1].value);root=root.args[0];}
        return projectedField(root,path,e.type);
      }
      if(e.op==="seq_get"||typedLayout&&e.op==="ints_get"&&(typedLayout.type==="ints"||e.args[0].op!=="var"))return projectedField(e,[],e.type);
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
    // A result is written into a separate bump arena in the existing
    // packed address space. Input spans are admitted against its prefix.
    // The root descriptor is published only after every output cell and
    // nested span has been completed.
    function materializeResult(source){
      const cursor=temp("i64"),headerBase=boundaryParam(fn),limit=4294967296n;
      const check=code=>[...code,0x04,VOID,0x00,0x0b];
      const localValue=(local,lo,hi,rep="i64")=>value(get(local),lo,hi,"int",rep);
      function allocate(descriptor,source){
        const before=[],length=bind(scalar(collectionLength(source)),before),
          count=temp("u32"),base=temp("u32"),end=temp("i64"),
          alignment=Math.max(...descriptor.layout.fields.map(f=>f.bytes));
        before.push(...check([...cast(length,"i64"),...i64(descriptor.maxRecords),0x56]),
          ...cast(length,"u32"),...set(count));
        // Round the cursor up in exact arithmetic before narrowing.
        before.push(...get(cursor),...i64(alignment-1),0x7c,...set(end),
          ...check([...get(end),...i64(U32),0x56]),
          ...get(end),0xa7,...i32(-alignment),0x71,...set(base),
          ...get(base),0xad,...get(count),0xad,...i64(descriptor.layout.recordBytes),0x7e,0x7c,...set(end),
          ...check([...get(end),...i64(limit),0x56]),
          ...get(writeParam(fn)),0x04,VOID,...check([...get(end),{regionBytes:true},0x56]),0x0b,
          ...get(end),...set(cursor));
        return {descriptor,ref:{base,count,maxRecords:descriptor.maxRecords,nested:true},before};
      }
      function fieldAt(descriptor,path){
        const at=descriptor.coordinates.findIndex(c=>c.path.length===path.length&&c.path.every((p,i)=>p===path[i]));
        if(at<0)fail("unknown materialized coordinate");
        return descriptor.layout.fields[at];
      }
      function write(descriptor,ref,index,path,source){
        const before=[],v=bind(source,before);
        return [...before,...store(index,v,fieldAt(descriptor,path),ref,writeParam(fn))];
      }
      function emitValue(expr,type,path,descriptor,ref,index){
        if(type==="int"||type==="bool")return write(descriptor,ref,index,path,scalar(expr));
        if(collectionType(type)){
          const child=emitCollection(expr),offset=localValue(child.ref.base,0n,U32,"u32"),
            count=localValue(child.ref.count,0n,child.descriptor.maxRecords,"u32");
          return [...child.code,...write(descriptor,ref,index,[...path,"$offset"],offset),
            ...write(descriptor,ref,index,[...path,"$length"],count)];
        }
        const fields=nativeRecordFields(type);
        if(fields)return fields.flatMap(f=>emitValue(term("field",f.type,expr,textLabel(f.name)),f.type,[...path,f.name],descriptor,ref,index));
        const cases=nativeChoiceCases(type);
        if(!cases)fail("unknown materialized value type");
        const before=[],tag=bind(projectedField(expr,["$tag"],"int"),before);
        before.push(...write(descriptor,ref,index,[...path,"$tag"],tag));
        for(const [ordinal,c] of cases.entries()){
          const prefix=[...path,"$case",c.name],payload=term("case_get",c.type,expr,textLabel(c.name),nativeDefaultExpression(c.type)),
            active=isolated(()=>emitValue(payload,c.type,prefix,descriptor,ref,index)),
            inactive=descriptor.coordinates.filter(f=>prefix.every((p,i)=>p===f.path[i])).flatMap(f=>
              write(descriptor,ref,index,f.path,value(i32(0),0n,0n,"int","u32")));
          before.push(...cast(tag,"i64"),...i64(ordinal),0x51,0x04,VOID,...active,0x05,...inactive,0x0b);
        }
        return before;
      }
      // The only reusable source span is an already admitted immutable
      // region or a field of a proven in-bounds stream element. Its
      // coordinates remain relative to the same region. No output
      // allocation is needed for that payload.
      function reusableSpan(expr,path=[]){
        if(expr.op==="field")return reusableSpan(expr.args[0],[expr.args[1].value,...path]);
        if(expr.op==="var"&&!path.length&&regionType(expr.type)){
          const ref=array(expr),descriptor=collectionLayout(expr.type);
          if(ref.base!==undefined)return {descriptor,ref,code:[]};
          const base=temp("u32");
          return {descriptor,ref:{...ref,base},code:[...i32(0),...set(base)]};
        }
        if(expr.op==="seq_get"&&knownElements.has(expr)&&expr.args[0].op==="var"&&regionType(expr.args[0].type)){
          const descriptor=collectionLayout(expr.args[0].type),ref=array(expr.args[0]),before=[],
            index=bind(scalar(expr.args[1]),before),span=spanRef(descriptor,ref,index,path);
          return {...span,code:[...before,...span.before]};
        }
      }
      function validateReference(descriptor,ref){
        // A reused payload may itself contain spans. Before publishing
        // it, establish the transitive input-prefix boundary, including
        // the active branch of every tagged value. Full-width scalar
        // lanes and ordinary UTF-16 units require no extra validation.
        const clock=temp("i64"),index=localValue(clock,0n,descriptor.maxRecords);
        function visit(type,path){
          if(type==="int"||type==="bool"){
            if(type==="bool")return [];
            const f=fieldAt(descriptor,path),c=descriptor.coordinates.find(c=>c.path.length===path.length&&c.path.every((p,i)=>p===path[i]));
            if(f.kind!=="safe64"&&f.kind!=="exact64"&&!(c.codeUnit&&(f.min<0n||f.max>65535n)))return [];
            return [...coordinateRead(descriptor,ref,index,path,type).code,0x1a];
          }
          if(collectionType(type)){
            const child=spanRef(descriptor,ref,index,path);
            return [...child.before,...validateReference(child.descriptor,child.ref)];
          }
          const fields=nativeRecordFields(type);
          if(fields)return fields.flatMap(f=>visit(f.type,[...path,f.name]));
          const cases=nativeChoiceCases(type),before=[],tag=bind(coordinateRead(descriptor,ref,index,[...path,"$tag"],"int"),before);
          for(const [ordinal,c] of cases.entries()){
            const payload=visit(c.type,[...path,"$case",c.name]);
            if(payload.length)before.push(...cast(tag,"i64"),...i64(ordinal),0x51,0x04,VOID,...payload,0x0b);
          }
          return before;
        }
        const body=visit(descriptor.type==="text"?"int":nativeSequenceElementType(descriptor.type),[]);
        if(!body.length)return [];
        return [...i64(0),...set(clock),0x02,VOID,0x03,VOID,
          ...get(clock),...get(ref.count),0xad,0x59,0x0d,1,...body,
          ...get(clock),...i64(1),0x7c,...set(clock),0x0c,0,0x0b,0x0b];
      }
      function emitCollection(expr){
        const reused=reusableSpan(expr);
        if(reused){
          stats.reusedOutputSpans=(stats.reusedOutputSpans??0)+1;
          const validate=validateReference(reused.descriptor,reused.ref);
          return {...reused,code:[...reused.code,...(validate.length?[...get(writeParam(fn)),0x45,0x04,VOID,...validate,0x0b]:[])]};
        }
        const descriptor=collectionLayout(expr.type),allocated=allocate(descriptor,expr),
          {ref,before}=allocated,written=temp("i64"),element=expr.type==="text"?"int":nativeSequenceElementType(expr.type);
        const stream=streamSource(expr,item=>{
          const index=localValue(written,0n,descriptor.maxRecords);
          const body=isolated(()=>emitValue(item,element,[],descriptor,ref,index));
          return [...check([...get(written),...get(ref.count),0xad,0x5a]),...body,
            ...get(written),...i64(1),0x7c,...set(written)];
        });
        return {...allocated,code:[...before,...i64(0),...set(written),...stream,
          ...check([...get(written),...get(ref.count),0xad,0x52])]};
      }
      const root=emitCollection(source),header={base:headerBase},zero=value(i32(0),0n,0n,"int","u32"),
        headerField=offset=>({kind:"u32",base:0,stride:8,offset,bytes:4,min:0n,max:U32}),
        offset=localValue(root.ref.base,0n,U32,"u32"),count=localValue(root.ref.count,0n,root.descriptor.maxRecords,"u32");
      stats.materializedEntries=(stats.materializedEntries??0)+1;
      return value([...get(headerBase),0xad,...i64(8),0x7c,...set(cursor),
        ...root.code,...store(zero,offset,headerField(0),header,writeParam(fn)),...store(zero,count,headerField(4),header,writeParam(fn)),
        ...get(cursor)],0n,limit,"int","i64");
    }
    const materialized=materialize&&collectionType(fn.resultType);
    let result;
    if(materialized)result=materializeResult(fn.body);
    else if(ownedScalar){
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
    const plan={index,argumentReps,type,body,range:result,materialized};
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
  function wrapper({name,fn,domains,plan},words=false,measure=false){
    const refs=Array.from({length:regionCount(fn)},(_,i)=>regionRef(i));
    const end=r=>[...get(r.count),0xad,...i64(layout.recordBytes),0x7e,
      ...(relocatable?[...get(r.base),0xad,0x7c]:[])];
    const checks=refs.flatMap(r=>[
      ...guard([...get(r.count),...i32(maxRecords),0x4b]),
      ...guard([...(growWorkspace===undefined?end(r):i64(BigInt(growWorkspace)*BigInt(layout.recordBytes))),{regionBytes:true},0x56]),
      ...(relocatable?guard([...end(r),...i64(4294967296n),0x56]):[]),
      ...(minimumRecords?guard([...get(r.count),...i32(minimumRecords),0x49]):[])
    ]);
    // The writable first collection cannot overlap any captured immutable
    // input. Read-only views may alias each other. Check before any store.
    if(!materialize&&multiRegion&&fn.resultType==="ints")for(const r of refs.slice(1)){
      const first=refs[0];
      checks.push(...guard([...get(first.count),0x45,0x45,...get(r.count),0x45,0x45,0x71,
        ...end(first),...get(r.base),0xad,0x56,0x71,
        ...end(r),...get(first.base),0xad,0x56,0x71]));
    }
    const params=materialize?Array(boundaryParam(fn)+1).fill(I32):regionParams(fn),
      args=refs.flatMap(regionWords);let param=params.length,modeAt;
    if(materialize){
      const boundary=boundaryParam(fn);
      for(const r of refs)checks.push(...guard([...end(r),...get(boundary),0xad,0x56]));
      const headerEnd=[...get(boundary),0xad,...i64(8),0x7c];
      checks.push(...guard([...get(boundary),0xad,{regionBytes:true},0x56]),...guard([...headerEnd,...i64(4294967296n),0x56]));
      args.push(...get(boundary));modeAt=args.length;
    }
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
    const resultRep=plan.materialized?"i64":fn.resultType==="int"?(words?plan.range.rep:"i64"):"bool",ret=wasmType(resultRep);
    let body;
    if(plan.materialized){
      const endLocal=params.length,invoke=mode=>[...args.slice(0,modeAt),...i32(mode),...args.slice(modeAt),...call(plan.index)];
      // One shared machine implementation has a validation/measurement
      // phase and a write phase. All input reads, range checks and size
      // arithmetic are identical; no store executes during preflight.
      body=measure?[0,...checks,...invoke(0),0x0b]:
        [1,1,I64,...checks,...invoke(0),...set(endLocal),
          ...(growOutput?reserveMemory(get(endLocal)):guard([...get(endLocal),{regionBytes:true},0x56])),...invoke(1),0x0b];
    }else body=[0,...checks,...(growWorkspace===undefined?[]:reserveMemory(i64(BigInt(growCommit)*BigInt(layout.recordBytes)))),...args,...call(plan.index),
      ...(fn.resultType==="int"?cast({...plan.range,code:[]},resultRep):[]),0x0b];
    const index=compiled.length;
    compiled.push({type:[0x60,...vec(params.map(t=>[t])),...vec([[ret]])],body});
    if(words)wordSignatures[name]={parameters:plan.argumentReps.filter(x=>x!==null),result:resultRep,...(multiRegion?{regions:refs.length}:{})};
    return {name:measure?name+"$measure":words?name+"$word":name,index};
  }
  const exports=entryPlans.flatMap(entry=>materialize?[wrapper(entry),wrapper(entry,false,true)]:
    wordABI?[wrapper(entry),wrapper(entry,true)]:[wrapper(entry)]);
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
    ...(typedLayout?{typedRecordLayout:{type:typedLayout.type,coordinates:typedLayout.coordinates.map((c,i)=>({...c,field:i})),
      ...(collectionLayouts.size>1?{nestedLayouts:[...collectionLayouts.values()].filter(c=>c.type!==typedLayout.type).map(c=>({
        type:c.type,recordBytes:c.layout.recordBytes,maximumRecords:Number(c.maxRecords),addressEvidence:recordAddressEvidence(c.layout,c.maxRecords),fields:c.layout.fields.map(({kind,base,stride,offset})=>({kind,base,stride,offset})),
        coordinates:c.coordinates.map((x,i)=>({...x,field:i}))
      })),spanOffsetBase:"region"}:{})}}:{}),
    ...(materialize?{materialization:{schema:"gs-code/packed-result-v1",headerBytes:8,
      boundaryArgument:"outputBase",result:"endOffset",sharing:"immutable-region-prefix",measureSuffix:"$measure",atomicPreflight:true,entries:Object.fromEntries(entryPlans.map(e=>[e.name,e.fn.resultType]))}}:{}),
    ...(growOutput?{memoryGrowth:{mode:"measured-output",pageBytes:65536,atomicPreflight:true}}:
      growWorkspace===undefined?{}:{memoryGrowth:{mode:lazyTail?"owned-lazy-tail":"owned-workspace",pageBytes:65536,inputRecords:growWorkspace,
        committedRecords:growCommit}}),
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


// Host admission for the physical projection. It is intentionally not a
// second value codec: source values are admitted by the canonical type
// checker and the compiler's own coordinate descriptors drive packing.
function packedDescriptors(artifact){
  const root=artifact?.typedRecordLayout;
  if(!root)fail("expected typed physical record artifact");
  const descriptors=new Map();
  function descriptor(type,fields,maximumRecords,coordinates,recordBytes){
    const coordinatesOfType=type==="text"?[{path:[],type:"int",codeUnit:true}]:typedRecordCoordinates(nativeSequenceElementType(type));
    if(!coordinatesOfType)fail("invalid packed collection type");
    const rows=coordinatesOfType.length?coordinatesOfType:[{path:[],type:"int",padding:true}];
    if(JSON.stringify(canonical(rows.map((c,i)=>({...c,field:i}))))!==JSON.stringify(canonical(coordinates)))fail("packed coordinate identity differs from source type");
    const layout=checkedLayout(fields),limit=recordLimit(layout,maximumRecords);
    checkTypedCoordinates(rows,layout);
    if(layout.recordBytes!==recordBytes)fail("packed record extent differs from layout");
    const d={type,coordinates:rows,layout,maxRecords:limit};
    if(descriptors.has(type))fail("duplicate packed collection descriptor");
    descriptors.set(type,d);return d;
  }
  const first=descriptor(root.type,artifact.fields,artifact.addressEvidence.maximumRecords,root.coordinates,artifact.recordBytes);
  for(const child of root.nestedLayouts??[])descriptor(child.type,child.fields,child.maximumRecords,child.coordinates,child.recordBytes);
  return {first,descriptors};
}
export function packNativeRecordRegion(artifact,input){
  const {first,descriptors}=packedDescriptors(artifact),root=artifact.typedRecordLayout;
  const admitted=nativeArguments({parameters:[{name:"value",type:root.type}]},{value:input}).get("value");
  const blocks=[],shared=new Map();let extent=0,sharedSpans=0;
  function reserve(d,value){
    const storage=d.type==="text"?value:nativeCollectionStorage(value),
      count=storage.length;
    if(!Number.isSafeInteger(count)||count<0||BigInt(count)>d.maxRecords)fail("collection exceeds admitted physical capacity");
    let known=shared.get(d.type);if(!known)shared.set(d.type,known=new Map());
    if(known.has(storage)){sharedSpans++;return known.get(storage);}
    const alignment=Math.max(...d.layout.fields.map(f=>f.bytes)),offset=Math.ceil(extent/alignment)*alignment;
    extent=offset+count*d.layout.recordBytes;
    if(!Number.isSafeInteger(extent)||extent>4294967296||offset>4294967295)fail("packed region exceeds physical address domain");
    const block={d,storage,count,offset,spans:new Map()};
    known.set(storage,block);blocks.push(block);
    return block;
  }
  const base=reserve(first,admitted);
  // Iterate the finite value graph; no recursive host allocation and no
  // temporary full packed snapshots. A tag selects only its active payload.
  for(let bi=0;bi<blocks.length;bi++){
    const block=blocks[bi],{d,storage,count}=block,element=nativeSequenceElementType(d.type);
    if(d.type==="text")continue;
    for(let i=0;i<count;i++){
      const value=storage[i];
      for(let f=0;f<d.coordinates.length;f++){
        const c=d.coordinates[f];if(c.spanRole!=="offset")continue;
        const nested=typedRecordCoordinate(value,element,c.path);
        if(nested===undefined)continue;
        const child=descriptors.get(c.spanType);
        if(!child)fail("missing nested packed layout");
        block.spans.set(i+":"+f,reserve(child,nested));
      }
    }
  }
  const bytes=new Uint8Array(extent),view=new DataView(bytes.buffer);
  function write(f,offset,value){
    const v=BigInt(value);
    if(v<f.min||v>f.max)fail("packed scalar exceeds admitted field domain");
    if(f.kind==="exact64")view.setFloat64(offset,Number(v),true);
    else if(f.bytes===8)view.setBigInt64(offset,v,true);
    else if(f.bytes===4)view.setUint32(offset,Number(BigInt.asUintN(32,v)),true);
    else if(f.bytes===2)view.setUint16(offset,Number(v),true);
    else view.setUint8(offset,Number(v));
  }
  for(const block of blocks){
    const {d,storage,count,offset}=block,element=nativeSequenceElementType(d.type);
    for(let i=0;i<count;i++)for(let j=0;j<d.coordinates.length;j++){
      const c=d.coordinates[j],f=d.layout.fields[j];
      if(c.padding)continue;
      let v;
      if(c.spanRole){
        // Offset/length are adjacent canonical coordinates of one span.
        const child=block.spans.get(i+":"+(c.spanRole==="offset"?j:j-1));
        if(!child)continue;
        v=c.spanRole==="offset"?child.offset:child.count;
      }else v=d.type==="text"?storage.charCodeAt(i):typedRecordCoordinate(storage[i],element,c.path);
      if(v!==undefined)write(f,offset+count*f.base+i*f.stride+f.offset,v);
    }
  }
  return {bytes,count:base.count,layoutType:root.type,blocks:blocks.length,sharedSpans};
}

// Read the very same admitted physical representation. The optional
// result header can reference immutable source blocks as well as the
// newly allocated output suffix. Cache repeated spans by their type and
// extent; return ordinary canonical native values, not physical views.
export function unpackNativeRecordRegion(artifact,bytes,{type=artifact?.typedRecordLayout?.type,base=0,count,outputBase,entry,endOffset}={}){
  if(!(bytes instanceof Uint8Array))fail("expected packed region bytes");
  const {descriptors}=packedDescriptors(artifact),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),
    end=endOffset===undefined?bytes.length:Number(endOffset);
  if(!Number.isSafeInteger(end)||end<0||end>bytes.length)fail("invalid packed region extent");
  if(outputBase!==undefined){
    if(!artifact.materialization||!Object.hasOwn(artifact.materialization.entries,entry))fail("unknown materialized result");
    if(!Number.isSafeInteger(outputBase)||outputBase<0||outputBase+8>end)fail("invalid materialized result header");
    type=artifact.materialization.entries[entry];
    base=view.getUint32(outputBase,true);count=view.getUint32(outputBase+4,true);
  }
  const cache=new Map();
  function readCollection(type,base,count){
    const d=descriptors.get(type);
    if(!d||!Number.isSafeInteger(base)||!Number.isSafeInteger(count)||base<0||count<0||
      base>4294967295||BigInt(count)>d.maxRecords||BigInt(base)+BigInt(count)*BigInt(d.layout.recordBytes)>BigInt(end))
      fail("invalid packed collection span");
    const key=type+"@"+base+":"+count;
    if(cache.has(key))return cache.get(key);
    const fields=new Map(d.coordinates.map((c,i)=>[JSON.stringify(c.path),d.layout.fields[i]]));
    function lane(index,path){
      const f=fields.get(JSON.stringify(path));
      if(!f)fail("missing packed coordinate");
      const at=base+count*f.base+index*f.stride+f.offset;
      let value;
      if(f.kind==="exact64"){
        const n=view.getFloat64(at,true);
        if(!Number.isSafeInteger(n))fail("invalid packed exact word");
        value=BigInt(n);
      }else if(f.bytes===8)value=view.getBigInt64(at,true);
      else if(f.bytes===4)value=BigInt(f.kind==="s32"?view.getInt32(at,true):view.getUint32(at,true));
      else value=BigInt(f.bytes===2?view.getUint16(at,true):view.getUint8(at));
      if(value<f.min||value>f.max)fail("packed scalar exceeds admitted field domain");
      return value;
    }
    function item(index,type,path){
      if(type==="int")return lane(index,path);
      if(type==="bool")return lane(index,path)!==0n;
      if(type==="text"||nativeSequenceElementType(type))
        return readCollection(type,Number(lane(index,[...path,"$offset"])),Number(lane(index,[...path,"$length"])));
      const record=nativeRecordFields(type);
      if(record)return Object.freeze(Object.fromEntries(record.map(f=>[f.name,item(index,f.type,[...path,f.name])])));
      const cases=nativeChoiceCases(type),tag=Number(lane(index,[...path,"$tag"])),active=cases?.[tag];
      if(!active)fail("invalid packed choice tag");
      return variant(type,active.name,item(index,active.type,[...path,"$case",active.name]));
    }
    let result;
    if(type==="text"){
      const chunks=[];
      for(let i=0;i<count;i+=8192){
        const units=[];
        for(let j=i;j<Math.min(i+8192,count);j++){
          const unit=lane(j,[]);
          if(unit<0n||unit>65535n)fail("invalid packed text code unit");
          units.push(Number(unit));
        }
        chunks.push(String.fromCharCode(...units));
      }
      result=chunks.join("");
    }else{
      const element=nativeSequenceElementType(type);
      result=nativeSequenceValue(type,Array.from({length:count},(_,i)=>item(i,element,[])));
    }
    cache.set(key,result);return result;
  }
  return readCollection(type,base,count);
}
