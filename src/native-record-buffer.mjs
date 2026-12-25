import { validateNativeProgram, nativeFunctionTotal, nativeArguments, evaluateNative, nativeDependencies } from './native-language.mjs';
import { nativeRecordFields, nativeSequenceElementType, isNativeGenericSequenceType, nativeWordPrimitives, nativeChoiceCases, nativeCollectionStorage, nativeSequenceValue, variant } from './native-values.mjs';
import { nativeDefaultExpression } from './native-constructive.mjs';
import { nativeSequenceBuilderPlan } from './native-owned-sequence.mjs';
import { canonical } from './snapshot.mjs';
import { shareNativeExpressionRoots, mapNativeExpressionGraph, nativeExpressionObjectHash } from './native-expression-graph.mjs';
import { nativeLazyOperators } from './native-semantics.mjs';
import { projectNativeRecordInternalVector, nativeVectorContextProbe } from './native-record-vector-machine.mjs';
import { nativeFunctions as storageLaws } from '../scripts/legacy-archive/generated/native-storage.mjs';
import { createHash } from 'node:crypto';
import { nativeFunctions as gs, semanticHash as templateHash } from '../scripts/legacy-archive/generated/native-x86-crypto.mjs';
import { createLinuxTemplateLinker } from './native-machine-linux.mjs';
import { hasFixedCoordinates, coordinates, pathKey } from './native-machine-domain.mjs';
import { x86Immediate as imm, machineControlStorage, machineParallelMoves } from './native-machine.mjs';

// Exact integer GS over a uniquely owned, packed record region.
// Scalar reads see the original immutable value. For a state-producing
// expression, scalar operands are computed before changing its input;
// only the final collection is observable. This is an explicit physical
// projection, not a change to the unbounded mathematical language.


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
const scalarCuts=new WeakMap(),stateCuts=new WeakMap();
// Alpha-normalized expression identity and exact argument bindings are
// shared by producer grouping and old-version observation grouping.
function ownedExpressionIdentity(expression){
  const bindings=[],positions=new Map();
  const shape=shareNativeExpressionRoots(mapNativeExpressionGraph([expression],(node,args)=>{
    if(node.op==="var"){
      if(!positions.has(node.name)){positions.set(node.name,bindings.length);bindings.push(node.name);}
      return {...node,name:"v"+positions.get(node.name)};
    }
    return args?{...node,args}:node;
  }))[0];
  return {shape,bindings:Object.freeze(bindings)};
}
// Find the one maximal private version observed through scalar helpers. A
// state consumer can be a write chain as well as a conditional. Traverse the
// canonical DAG at most twice per node (outside/inside a candidate); avoid
// pairwise ancestor walks or copying any collection to discover ownership.
function stateVersionProducer(root){
  const candidates=new Set(),seen=new Set(),pending=[root];
  while(pending.length){
    const node=pending.pop();if(seen.has(node))continue;seen.add(node);
    if(node.op==="call"&&["int","bool"].includes(node.type))
      for(const arg of node.args)if(arg.type==="ints"&&arg.op!=="var")candidates.add(arg);
    pending.push(...(node.args??[]));
  }
  if(!candidates.size)return;
  const shadowed=new Set(),visited=[new Set(),new Set()],work=[[root,false]];
  while(work.length){
    const [node,inside]=work.pop(),index=inside?1:0;
    if(visited[index].has(node))continue;visited[index].add(node);
    const candidate=candidates.has(node);
    if(inside&&candidate)shadowed.add(node);
    for(const arg of node.args??[])work.push([arg,inside||candidate]);
  }
  const maximal=[...candidates].filter(node=>!shadowed.has(node));
  return maximal.length===1?maximal[0]:undefined;
}
function nativeOwnedVersionCut(fn,stateResult=false){
  if(!fn||(stateResult?fn.resultType!=="ints"||fn.parameters[0]?.type!=="ints":
    !["int","bool"].includes(fn.resultType)||fn.parameters.filter(p=>p.type==="ints").length!==1))return;
  const cache=stateResult?stateCuts:scalarCuts;
  if(cache.has(fn))return cache.get(fn);
  const root=shareNativeExpressionRoots([fn.body])[0],array=fn.parameters.find(p=>p.type==="ints"),
    seen=new Set(),pending=stateResult?[]:[root];
  let producer=stateResult?stateVersionProducer(root):undefined,valid=true;
  while(pending.length&&valid){
    const e=pending.pop();
    if(seen.has(e))continue;seen.add(e);
    if(e.type==="ints"){
      if(e.op==="var"){
        if(e.name!==array.name)valid=false;
      }else if(producer&&producer!==e)valid=false;
      else producer=e;
      continue;
    }
    pending.push(...(e.args??[]));
  }
  // Preserve all previously admitted projections. The new state cut repairs
  // helper calls that previously required a named physical region; it does
  // not rewrite already-supported direct element observations.
  if(stateResult&&!producer)return;
  // An immutable input can die as a collection even when its scalar
  // observations remain live. Cut maximal old-only scalar subgraphs
  // into machine locals; no copy of the old collection is required.
  const captures=[],captured=new Map(),flags=new Map();
  if(valid&&producer){
    mapNativeExpressionGraph([root],(node,args)=>{
      const flag=node===producer?2:node.type==="ints"&&node.op==="var"&&node.name===array.name?1:
        (args??[]).reduce((n,v)=>n|v,0);
      flags.set(node,flag);return flag;
    });
    const names=new Set(fn.parameters.map(p=>p.name));
    for(const node of flags.keys())if(node.op==="var")names.add(node.name);
    const visited=new Set(),work=[root];
    while(work.length&&valid){
      const node=work.pop();
      if(visited.has(node)||node===producer)continue;
      visited.add(node);
      if(flags.get(node)===1&&["int","bool"].includes(node.type)){
        let name="gs_old_"+captures.length;
        while(names.has(name))name+="_";
        names.add(name);
        const variable=Object.freeze({op:"var",type:node.type,name});
        captured.set(node,variable);captures.push(Object.freeze({expression:node,variable,...ownedExpressionIdentity(node)}));
        continue;
      }
      if(node.type==="ints"&&(!stateResult||node.op==="var"&&node.name===array.name)){valid=false;break;}
      const args=node.args??[];
      for(let i=args.length-1;i>=0;i--)work.push(args[i]);
    }
  }
  // The producer itself must be demanded. Old observations may be
  // mandatory or have an exact demand guard over the old state.
  // Demand bits follow the canonical lazy operator selection laws.
  const required=new Map([[producer,1n],...captures.map(({expression},i)=>[expression,1n<<BigInt(i+1)])]);
  const mandatory=valid&&producer?mapNativeExpressionGraph([root],(node,args)=>{
    // A producer is an opaque version boundary. A captured scalar is not:
    // evaluating it also demands its eager descendants. Retain those demand
    // bits so overlapping old observations already forced by another capture
    // are not mistaken for optional post-transition reads. Lazy alternatives
    // still intersect, rather than hoisting a read from an unselected branch.
    if(node===producer)return 1n;
    const own=required.get(node)??0n;
    if(!args?.length)return own;
    const selection=nativeLazyOperators[node.op];
    if(selection)return own|args[0]|(args[selection[0]]&args[selection[1]]);
    return args.reduce((n,v)=>n|v,own);
  })[0]:0n;
  let demandIndex;
  if(mandatory&1n)for(let i=0;i<captures.length;i++){
    if(mandatory&(1n<<BigInt(i+1)))continue;
    demandIndex??=ownedCaptureDemandIndex(root,producer,captured,flags);
    const {expression,variable}=captures[i],
      guard=ownedCaptureGuard(root,expression,demandIndex,flags);
    if(!guard){valid=false;break;}
    const guarded=shareNativeExpressionRoots([{op:"if",type:expression.type,args:[
      guard,expression,{op:"literal",type:expression.type,value:expression.type==="bool"?false:"0"}]}])[0];
    captures[i]=Object.freeze({expression:guarded,variable,...ownedExpressionIdentity(guarded),guarded:true});
  }
  let cut;
  if(valid&&(mandatory&1n)){
    // All consumer reads now refer to the post-transition region.
    // Keep the original typed producer and source semantic identity.
    const variable=Object.freeze({op:"var",type:"ints",name:array.name});
    const consumer=mapNativeExpressionGraph([root],(node,args)=>{
      if(node===producer)return variable;
      if(captured.has(node))return captured.get(node);
      return args?Object.freeze({...node,args:Object.freeze(args)}):node;
    })[0];
    // A second execution-only identity names argument positions rather
    // than source names. Distinct component declarations can share a
    // producer exactly when this shape and all actual bindings agree.
    cut=Object.freeze({producer,consumer,...ownedExpressionIdentity(producer),captures:Object.freeze(captures)});
  }
  if(Object.isFrozen(fn))cache.set(fn,cut);
  return cut;
}
export function nativeOwnedScalarCut(fn){return nativeOwnedVersionCut(fn);}
// A state consumer may observe a private produced version through ordinary
// scalar helpers and then return or advance it. The producer must be demanded
// on every lazy path. Old collections cannot escape; surviving old scalar
// observations use the same exact guarded captures as scalar consumers.
export function nativeOwnedStateCut(fn){return nativeOwnedVersionCut(fn,true);}
// Preserve the record compiler API while all physical projections share the same coordinates.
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
export function compileNativeRecordBuffer(input,options={}){
  try{return compileRecordBufferProjection(input,options);}
  catch(error){
    if(!String(error.message).startsWith("GS record buffer: old collection version escapes physical projection"))throw error;
    const projection=specializeNativeRecordContinuations(validateNativeProgram(input));
    if(!projection.cuts.length)throw error;
    return compileRecordBufferProjection(input,options,projection.program);
  }
}
function compileRecordBufferProjection(input,{fields,entries,minimumRecords=0,maximumRecords,collectionDomains={},entryDomains={},materialize=false,fuseStreams=true,specialize=true,preciseDomains=false,wordABI=false,target="wasm",registerAllocation=true,ownedScalarEntries=false,relocatable=false,multiRegion=false,growMemory=false,cryptoAcceleration="auto",memoryChecks="checked",vectorization="scalar",loopFusion=true}={},executionProgram){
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
  if(!["auto","scalar"].includes(cryptoAcceleration))fail("invalid crypto acceleration selection");
  if(![false,true,"parts","consume"].includes(ownedScalarEntries))fail("invalid owned scalar projection");
  if(multiRegion&&(!relocatable||ownedScalarEntries))fail("multi-region projection requires explicit independent region bindings");
  const sourceProgram=validateNativeProgram(input),constantRegions=specializeNativeRecordConstants(executionProgram??sourceProgram),
    program=constantRegions.program;
  const originalFunctionNames=executionProgram?new Set(sourceProgram.functions.map(fn=>fn.name)):undefined,
    selectedFunctions=program.functions.filter(fn=>(!originalFunctionNames||originalFunctionNames.has(fn.name))&&(!entries||entries.includes(fn.name))),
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
  const internalWordMap=target==="x86_64-sysv"&&
    relocatable&&multiRegion&&!materialize&&!typedLayout&&!ownedScalarEntries&&
    layout.recordBytes===4&&stride===1&&layout.fields[0].kind==="u32"&&
    layout.fields[0].base===0&&layout.fields[0].offset===0&&layout.fields[0].stride===4;
  const internalCrypto=internalWordMap&&cryptoAcceleration==="auto",
    internalVector=internalWordMap&&vectorization!=="scalar";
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
  if(!["checked","admitted"].includes(memoryChecks))fail("invalid physical memory check selection");
  if(!["scalar","avx2","auto"].includes(vectorization)||typeof loopFusion!=="boolean")
    fail("invalid vectorization selection");
  // Flat collection indices have a logical admission (or a proved
  // minimum extent). All coordinates are then bounded by the public
  // region wrapper and field-slack law, including relocation.
  // Nested spans and materialized output retain physical checks.
  const admittedFields=target==="x86_64-sysv"&&memoryChecks==="admitted"&&!typedLayout&&!materialize;
  const admittedAccess=f=>admittedFields?[{admittedField:{offset:f.offset,bytes:f.bytes}}]:[];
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
  const truth=(code,lo=0n,hi=1n)=>value(code,lo,hi,"bool");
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
  let pathRefinements=0,foldedComparisons=0,deadBranchesEliminated=0;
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
    const flipRelation={eq:"ne",ne:"eq",lt:"gte",lte:"gt",gt:"lte",gte:"lt"};
    const swapRelation={eq:"eq",ne:"ne",lt:"gt",lte:"gte",gt:"lt",gte:"lte"};
    function pathBoundOf(node,refined){
      if(node.op==="literal"&&node.type==="int"){const n=integer(node);return n===undefined?null:[n,n];}
      if(node.op==="var"){
        const cur=refined.get(node.name);if(cur)return cur;
        const p=env.get(node.name);return p&&p.type==="int"?[p.lo,p.hi]:null;
      }
      if(shared?.values.has(node)){
        const cur=refined.get(node);if(cur)return cur;
        const v=shared.values.get(node);return v.type==="int"?[v.lo,v.hi]:null;
      }
      return null;
    }
    function resolvePathNode(node,subst){
      if(!node)return null;
      if(subst===null)return node;
      if(node.op==="var")return subst.get(node.name)??null;
      if(node.op==="literal")return node;
      return null;
    }
    function collectPathBounds(cond,truthValue,refined,subst=null,depth=0){
      if(!cond||depth>6)return;
      if(subst!==null&&cond.op==="var"){
        const actual=subst.get(cond.name);
        if(actual)collectPathBounds(actual,truthValue,refined,null,depth+1);
        return;
      }
      const bv=truthValue?1n:0n;
      if(subst===null){
        if(cond.op==="var"&&env.get(cond.name)?.type==="bool")refined.set(cond.name,[bv,bv]);
        else if(shared?.values.has(cond)&&shared.values.get(cond).type==="bool")refined.set(cond,[bv,bv]);
      }
      if(cond.op==="not"){collectPathBounds(cond.args[0],!truthValue,refined,subst,depth);return;}
      if(cond.op==="and"&&truthValue){collectPathBounds(cond.args[0],true,refined,subst,depth);collectPathBounds(cond.args[1],true,refined,subst,depth);return;}
      if(cond.op==="or"&&!truthValue){collectPathBounds(cond.args[0],false,refined,subst,depth);collectPathBounds(cond.args[1],false,refined,subst,depth);return;}
      if((cond.op==="or"&&truthValue)||(cond.op==="and"&&!truthValue)){
        const leftMap=new Map(refined),rightMap=new Map(refined);
        collectPathBounds(cond.args[0],truthValue,leftMap,subst,depth);
        collectPathBounds(cond.args[1],truthValue,rightMap,subst,depth);
        for(const [key,[llo,lhi]] of leftMap){
          const rb=rightMap.get(key);
          if(!rb)continue;
          const jlo=llo<rb[0]?llo:rb[0],jhi=lhi>rb[1]?lhi:rb[1];
          const base=refined.get(key)??(typeof key==="string"?[env.get(key).lo,env.get(key).hi]:[shared.values.get(key).lo,shared.values.get(key).hi]);
          const lo=jlo>base[0]?jlo:base[0],hi=jhi<base[1]?jhi:base[1];
          if(lo<=hi&&(lo>base[0]||hi<base[1]))refined.set(key,[lo,hi]);
        }
        return;
      }
      if(cond.op==="if"&&cond.args?.length===3){
        const tArm=resolvePathNode(cond.args[1],subst),eArm=resolvePathNode(cond.args[2],subst);
        if(eArm?.op==="literal"&&eArm.type==="bool"&&eArm.value===!truthValue){
          collectPathBounds(cond.args[0],true,refined,subst,depth);
          collectPathBounds(cond.args[1],truthValue,refined,subst,depth);
          return;
        }
        if(tArm?.op==="literal"&&tArm.type==="bool"&&tArm.value===!truthValue){
          collectPathBounds(cond.args[0],false,refined,subst,depth);
          collectPathBounds(cond.args[2],truthValue,refined,subst,depth);
          return;
        }
      }
      if(cond.op==="call"&&depth<6){
        const callee=byName.get(cond.callee);
        if(callee&&callee.resultType==="bool"&&callee.parameters.length===cond.args.length){
          const nextSubst=new Map();
          for(let i=0;i<callee.parameters.length;i++){
            const actual=resolvePathNode(cond.args[i],subst);
            if(actual)nextSubst.set(callee.parameters[i].name,actual);
          }
          collectPathBounds(callee.body,truthValue,refined,nextSubst,depth+1);
        }
        return;
      }
      const rel=truthValue?cond.op:flipRelation[cond.op];
      if(!rel||!swapRelation[rel]||cond.args?.length!==2)return;
      const lhs=resolvePathNode(cond.args[0],subst),rhs=resolvePathNode(cond.args[1],subst);
      if(!lhs||!rhs||lhs.type!=="int"||rhs.type!=="int")return;
      const lb=pathBoundOf(lhs,refined),rb=pathBoundOf(rhs,refined);
      const apply=(node,op,other)=>{
        if(!other)return;
        const [olo,ohi]=other;
        if(node.op==="add"&&node.args?.length===2){
          const a0=resolvePathNode(node.args[0],subst),a1=resolvePathNode(node.args[1],subst);
          if(a0?.op==="literal"&&a0.type==="int"&&a1){const c=BigInt(a0.value);apply(a1,op,[olo-c,ohi-c]);}
          else if(a1?.op==="literal"&&a1.type==="int"&&a0){const c=BigInt(a1.value);apply(a0,op,[olo-c,ohi-c]);}
        }else if(node.op==="sub"&&node.args?.length===2){
          const a0=resolvePathNode(node.args[0],subst),a1=resolvePathNode(node.args[1],subst);
          if(a1?.op==="literal"&&a1.type==="int"&&a0){const c=BigInt(a1.value);apply(a0,op,[olo+c,ohi+c]);}
          else if(a0?.op==="literal"&&a0.type==="int"&&a1){const c=BigInt(a0.value);apply(a1,swapRelation[op],[c-ohi,c-olo]);}
        }
        const key=node.op==="var"&&env.get(node.name)?.type==="int"?node.name:
          shared?.values.has(node)&&shared.values.get(node).type==="int"?node:null;
        if(!key)return;
        const base=refined.get(key)??(typeof key==="string"?[env.get(key).lo,env.get(key).hi]:[shared.values.get(key).lo,shared.values.get(key).hi]);
        let [lo,hi]=base;
        if(op==="eq"){if(olo>lo)lo=olo;if(ohi<hi)hi=ohi;}
        else if(op==="lt"){if(ohi-1n<hi)hi=ohi-1n;}
        else if(op==="lte"){if(ohi<hi)hi=ohi;}
        else if(op==="gt"){if(olo+1n>lo)lo=olo+1n;}
        else if(op==="gte"){if(olo>lo)lo=olo;}
        else if(op==="ne"&&olo===ohi){if(lo===olo)lo=olo+1n;else if(hi===ohi)hi=ohi-1n;}
        if(lo<=hi&&(lo>base[0]||hi<base[1]))refined.set(key,[lo,hi]);
      };
      apply(lhs,rel,rb);
      apply(rhs,swapRelation[rel],lb);
    }
    function branch(e,condition,truthValue,unconditional=false){
      const outer=shared;
      const refined=condition?new Map():null;
      if(refined)collectPathBounds(condition,truthValue,refined);
      const savedEnv=[],savedShared=[];
      if(outer&&!unconditional)shared={repeated:outer.repeated,values:new Map(outer.values)};
      if(refined&&refined.size){
        for(const [key,[lo,hi]] of refined){
          if(typeof key==="string"){
            const prev=env.get(key);
            if(prev&&(lo>prev.lo||hi<prev.hi)){
              savedEnv.push([key,prev]);
              env.set(key,{...prev,lo,hi});
              pathRefinements++;
            }
          }else if(shared?.values.has(key)){
            const prev=shared.values.get(key);
            if(prev&&(lo>prev.lo||hi<prev.hi)){
              if(unconditional)savedShared.push([key,prev]);
              shared.values.set(key,{...prev,lo,hi});
              pathRefinements++;
            }
          }
        }
      }
      try{return scalar(e);}
      finally{
        for(const [key,prev] of savedEnv)env.set(key,prev);
        for(const [key,prev] of savedShared)shared.values.set(key,prev);
        if(outer&&!unconditional)shared=outer;
      }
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
      const code=[...address(record,f,ref),...admittedAccess(f),f.bytes===1?0x2d:f.bytes===2?0x2f:f.bytes===4?0x28:f.kind==="safe64"?0x29:0x2b,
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
      const write=[...location,...fieldCode,...admittedAccess(f),f.bytes===1?0x3a:f.bytes===2?0x3b:f.bytes===4?0x36:f.kind==="safe64"?0x37:0x39,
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
    function rollbackShared(mark){
      if(!shared||shared.values.size<=mark)return;
      let i=0;
      for(const key of [...shared.values.keys()]){
        if(i++>=mark)shared.values.delete(key);
      }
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
    function textLiteralMatchChecks(src,text,baseOffset=0){
      const checks=[];
      const direct=src.op==="var"?{descriptor:collectionLayout("text"),ref:array(src)}:undefined;
      for(let i=0;i<text.length;i++){
        const k=BigInt(baseOffset+i);
        const ch=direct
          ? (stats.directFieldAccesses++,memoryDemand(direct.descriptor,direct.ref,value(constant(k,"u32"),k,k,"int","u32"),[],"int"))
          : isolated(()=>scalar(term("text_at","int",src,literal(baseOffset+i))));
        const c=BigInt(text.charCodeAt(i)),rep=machine(min([ch.lo,c]),max([ch.hi,c]));
        checks.push(...cast(ch,rep),...constant(c,rep),rep==="i64"?0x52:0x47,0x0d,0);
      }
      return checks;
    }
    function textLiteralEquality(src,lit){
      const text=lit.value,n=text.length;
      if(src.op==="text_slice"){
        const from=integer(src.args[1]),to=integer(src.args[2]);
        if(from!==undefined&&to!==undefined&&from>=0n&&to>=from){
          const span=to-from;
          if(span<BigInt(n))return truth(i32(0),0n,0n);
          if(span===BigInt(n)){
            if(n===0)return truth(i32(1),1n,1n);
            const before=[],baseLen=bind(textLengthDemand(src.args[0]),before),result=temp("bool");
            const checks=textLiteralMatchChecks(src.args[0],text,Number(from));
            return truth([...before,...i32(0),...set(result),
              ...cast(baseLen,"i64"),...i64(to),0x59,0x04,VOID,
              0x02,VOID,...checks,...i32(1),...set(result),0x0b,
              0x0b,...get(result)]);
          }
        }
      }
      const before=[],len=bind(textLengthDemand(src),before);
      if(n===0)return truth([...before,...cast(len,"i64"),...i64(0),0x51]);
      if(src.op==="var"&&n<=10){
        const result=temp("bool"),checks=textLiteralMatchChecks(src,text,0);
        return truth([...before,...i32(0),...set(result),
          ...cast(len,"i64"),...i64(n),0x51,0x04,VOID,
          0x02,VOID,...checks,...i32(1),...set(result),0x0b,
          0x0b,...get(result)]);
      }
      return undefined;
    }
    function collectTextLiteralDisjunction(e){
      const leaves=[],stack=[e];
      while(stack.length){
        const cur=stack.pop();
        if(cur.op==="or"){stack.push(cur.args[1],cur.args[0]);continue;}
        if(cur.op!=="eq"||cur.args[0].type!=="text")return undefined;
        const [a,b]=cur.args;
        if(a.op==="var"&&b.op==="literal")leaves.push({target:a,value:b.value});
        else if(b.op==="var"&&a.op==="literal")leaves.push({target:b,value:a.value});
        else return undefined;
      }
      if(leaves.length<3)return undefined;
      const target=leaves[0].target;
      if(leaves.some(x=>x.target.name!==target.name))return undefined;
      return {target,values:[...new Set(leaves.map(x=>x.value))]};
    }
    function textLiteralDisjunction(target,values){
      const buckets=new Map();
      for(const v of values){
        let list=buckets.get(v.length);
        if(!list){list=[];buckets.set(v.length,list);}
        list.push(v);
      }
      const before=[],len=bind(textLengthDemand(target),before),result=temp("bool"),code=[];
      for(const [L,list] of buckets){
        code.push(...cast(len,"i64"),...i64(L),0x51,0x04,VOID);
        if(L===0){
          code.push(...i32(1),...set(result),0x0c,1);
        }else if(L<=10){
          for(const s of list){
            const checks=textLiteralMatchChecks(target,s,0);
            code.push(0x02,VOID,...checks,...i32(1),...set(result),0x0c,2,0x0b);
          }
          code.push(0x0c,1);
        }else{
          for(const s of list){
            const eq=isolated(()=>collectionEquality(target,{op:"literal",type:"text",value:s}));
            code.push(...eq.code,0x04,VOID,...i32(1),...set(result),0x0c,2,0x0b);
          }
          code.push(0x0c,1);
        }
        code.push(0x0b);
      }
      return truth([...before,...i32(0),...set(result),0x02,VOID,...code,0x0b,...get(result)]);
    }
    function collectionEquality(a,b){
      if(a.type==="text"&&b.type==="text"){
        if(a.op==="literal"&&b.op==="literal"){
          const v=a.value===b.value?1n:0n;return truth(i32(v?1:0),v,v);
        }
        if(b.op==="literal"){const fast=textLiteralEquality(a,b);if(fast)return fast;}
        if(a.op==="literal"){const fast=textLiteralEquality(b,a);if(fast)return fast;}
      }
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
        if(e.type==="bool"){const v=e.value?1n:0n;return truth(i32(e.value?1:0),v,v);}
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
      // A constructed integer sequence is a semantic value, not an old
      // physical region. Reuse the existing indexed demand projection for
      // its observable length and elements, including source-owned tables.
      if(stride===1&&e.args[0]?.op!=="var"){
        if(e.op==="ints_len")return projectedField(e.args[0],[lengthDemand],"int");
        if(e.op==="ints_get")return projectedField(e.args[0],[elementDemand(e.args[1],e.args[2])],"int");
      }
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
        const mark=shared.values.size,c=scalar(e.args[0]);
        if(c.lo===1n){rollbackShared(mark);deadBranchesEliminated++;return branch(e.args[1],e.args[0],true,true);}
        if(c.hi===0n){rollbackShared(mark);deadBranchesEliminated++;return branch(e.args[2],e.args[0],false,true);}
        const a=branch(e.args[1],e.args[0],true),b=branch(e.args[2],e.args[0],false);
        const lo=min([a.lo,b.lo]),hi=max([a.hi,b.hi]),rep=e.type==="bool"?"bool":machine(lo,hi);
        return value([...c.code,0x04,wasmType(rep),...cast(a,rep),0x05,...cast(b,rep),0x0b],lo,hi,e.type,rep);
      }
      if(e.op==="and"||e.op==="or"){
        if(e.op==="or"){
          const disj=collectTextLiteralDisjunction(e);
          if(disj)return textLiteralDisjunction(disj.target,disj.values);
        }
        const mark=shared.values.size,a=scalar(e.args[0]);
        if(e.op==="and"){
          if(a.hi===0n){rollbackShared(mark);deadBranchesEliminated++;return truth(i32(0),0n,0n);}
          if(a.lo===1n){rollbackShared(mark);deadBranchesEliminated++;return branch(e.args[1],e.args[0],true,true);}
          const b=branch(e.args[1],e.args[0],true);
          if(b.hi===0n){rollbackShared(mark);deadBranchesEliminated++;return truth(i32(0),0n,0n);}
          if(b.lo===1n){deadBranchesEliminated++;return a;}
          return truth([...a.code,0x04,I32,...b.code,0x05,...i32(0),0x0b]);
        }
        if(a.lo===1n){rollbackShared(mark);deadBranchesEliminated++;return truth(i32(1),1n,1n);}
        if(a.hi===0n){rollbackShared(mark);deadBranchesEliminated++;return branch(e.args[1],e.args[0],false,true);}
        const b=branch(e.args[1],e.args[0],false);
        if(b.lo===1n){rollbackShared(mark);deadBranchesEliminated++;return truth(i32(1),1n,1n);}
        if(b.hi===0n){deadBranchesEliminated++;return a;}
        return truth([...a.code,0x04,I32,...i32(1),0x05,...b.code,0x0b]);
      }
      if((e.op==="add"||e.op==="sub")&&e.args[0]?.op==="mul"&&e.args[1]?.op==="mul"&&target==="x86_64-sysv"){
        const a0=scalar(e.args[0].args[0]),a1=scalar(e.args[0].args[1]);
        const b0=scalar(e.args[1].args[0]),b1=scalar(e.args[1].args[1]);
        const p0=[a0.lo*a1.lo,a0.lo*a1.hi,a0.hi*a1.lo,a0.hi*a1.hi],lo0=min(p0),hi0=max(p0);
        const p1=[b0.lo*b1.lo,b0.lo*b1.hi,b0.hi*b1.lo,b0.hi*b1.hi],lo1=min(p1),hi1=max(p1);
        const lo=e.op==="add"?lo0+lo1:lo0-hi1,hi=e.op==="add"?hi0+hi1:hi0-lo1;
        const MIN128=-(1n<<127n),MAX128=(1n<<127n)-1n;
        if((lo<MIN||hi>MAX)&&lo>=MIN128&&hi<=MAX128){
          return value([...cast(a0,"i64"),...cast(a1,"i64"),...cast(b0,"i64"),...cast(b1,"i64"),e.op==="add"?0xc2:0xc3],MIN,MAX,"int","i64");
        }
        const r0=machine(lo0,hi0),r1=machine(lo1,hi1),rep=machine(lo,hi);
        const v0=value([...cast(a0,r0),...cast(a1,r0),r0==="i64"?0x7e:0x6c],lo0,hi0,"int",r0);
        const v1=value([...cast(b0,r1),...cast(b1,r1),r1==="i64"?0x7e:0x6c],lo1,hi1,"int",r1);
        if(rep!=="i64")stats.narrowArithmetic++;
        return value([...cast(v0,rep),...cast(v1,rep),e.op==="add"?(rep==="i64"?0x7c:0x6a):(rep==="i64"?0x7d:0x6b)],lo,hi,"int",rep);
      }
      if(e.op==="int_div"&&target==="x86_64-sysv"){
        const num=e.args[0];
        let ma0,ma1,addExpr;
        if(num?.op==="mul"){ma0=num.args[0];ma1=num.args[1];addExpr=null;}
        else if(num?.op==="add"&&num.args[0]?.op==="mul"){ma0=num.args[0].args[0];ma1=num.args[0].args[1];addExpr=num.args[1];}
        else if(num?.op==="add"&&num.args[1]?.op==="mul"){ma0=num.args[1].args[0];ma1=num.args[1].args[1];addExpr=num.args[0];}
        else if(num?.op==="sub"&&num.args[0]?.op==="add"&&num.args[0].args[0]?.op==="mul"){
          ma0=num.args[0].args[0].args[0];ma1=num.args[0].args[0].args[1];
          addExpr={op:"sub",type:"int",args:[num.args[0].args[1],num.args[1]]};
        }else if(num?.op==="sub"&&num.args[0]?.op==="add"&&num.args[0].args[1]?.op==="mul"){
          ma0=num.args[0].args[1].args[0];ma1=num.args[0].args[1].args[1];
          addExpr={op:"sub",type:"int",args:[num.args[0].args[0],num.args[1]]};
        }else if(num?.op==="sub"&&num.args[0]?.op==="mul"){
          ma0=num.args[0].args[0];ma1=num.args[0].args[1];
          addExpr={op:"neg",type:"int",args:[num.args[1]]};
        }
        if(ma0&&ma1){
          const fusedMark=shared.values.size;
          const a0=scalar(ma0),a1=scalar(ma1),c=addExpr?scalar(addExpr):null,d=scalar(e.args[1]);
          const p=[a0.lo*a1.lo,a0.lo*a1.hi,a0.hi*a1.lo,a0.hi*a1.hi];
          const plo=min(p)+(c?c.lo:0n),phi=max(p)+(c?c.hi:0n);
          const MIN128=-(1n<<127n),MAX128=(1n<<127n)-1n;
          if((plo<MIN||phi>MAX)&&plo>=MIN128&&phi<=MAX128){
            let qlo,qhi;
            if(d.lo===0n&&d.hi===0n){qlo=0n;qhi=0n;}
            else if(d.lo>=1n||d.hi<=-1n){
              const q=[plo/d.lo,plo/d.hi,phi/d.lo,phi/d.hi];
              qlo=max([min(q),MIN]);qhi=min([max(q),MAX]);
            }else{qlo=MIN;qhi=MAX;}
            if(c)return value([...cast(a0,"i64"),...cast(a1,"i64"),...cast(c,"i64"),...cast(d,"i64"),0xc5],qlo,qhi,"int","i64");
            return value([...cast(a0,"i64"),...cast(a1,"i64"),...cast(d,"i64"),0xc4],qlo,qhi,"int","i64");
          }
          rollbackShared(fusedMark);
        }
      }
      const mark=shared.values.size,a=scalar(e.args[0]),b=e.args[1]?scalar(e.args[1]):undefined;
      if(e.op==="not"){
        if(a.lo===1n){rollbackShared(mark);foldedComparisons++;return truth(i32(0),0n,0n);}
        if(a.hi===0n){rollbackShared(mark);foldedComparisons++;return truth(i32(1),1n,1n);}
        return truth([...a.code,0x45]);
      }
      if(e.op==="int_div"||e.op==="int_rem"){
        if(b.lo===0n&&b.hi===0n){rollbackShared(mark);return value(i32(0),0n,0n,"int","u32");}
        if(b.lo===1n&&b.hi===1n){
          if(e.op==="int_div"){return a;}
          rollbackShared(mark);return value(i32(0),0n,0n,"int","u32");
        }
        if(a.lo===a.hi&&b.lo===b.hi){
          const v=e.op==="int_div"?a.lo/b.lo:a.lo%b.lo,rep=machine(v,v);
          rollbackShared(mark);return value(constant(v,rep),v,v,"int",rep);
        }
        const nonZero=b.lo>=1n||b.hi<=-1n;
        let lo,hi;
        if(e.op==="int_div"){
          if(nonZero){
            const q=[a.lo/b.lo,a.lo/b.hi,a.hi/b.lo,a.hi/b.hi];
            lo=min(q);hi=max(q);
          }else if(b.lo===0n){
            lo=min([0n,a.lo]);hi=max([0n,a.hi]);
          }else if(b.hi===0n){
            lo=min([0n,-a.hi]);hi=max([0n,-a.lo]);
          }else{
            const m=max([a.lo<0n?-a.lo:a.lo,a.hi<0n?-a.hi:a.hi]);
            lo=-m;hi=m;
          }
        }else{
          const mb=max([b.lo<0n?-b.lo:b.lo,b.hi<0n?-b.hi:b.hi]),lim=mb>0n?mb-1n:0n;
          lo=a.lo>=0n?0n:max([a.lo,-lim]);
          hi=a.hi<=0n?0n:min([a.hi,lim]);
        }
        const opRep=(a.lo>-2147483648n&&a.hi<=2147483647n&&b.lo>=-2147483648n&&b.hi<=2147483647n)?"s32":"i64";
        const valType=opRep==="i64"?I64:I32;
        const divOp=opRep==="i64"?(e.op==="int_div"?0x7f:0x81):(e.op==="int_div"?0x6d:0x6f);
        let code;
        if(a.lo>=0n&&b.lo===b.hi&&b.lo>1n&&(b.lo&(b.lo-1n))===0n){
          if(e.op==="int_div"){
            let k=0n,p=b.lo;while(p>1n){p>>=1n;k++;}
            code=[...cast(a,opRep),...constant(k,opRep),opRep==="i64"?0x88:0x76];
          }else{
            code=[...cast(a,opRep),...constant(b.lo-1n,opRep),opRep==="i64"?0x83:0x71];
          }
        }else if(nonZero){
          code=[...cast(a,opRep),...cast(b,opRep),divOp];
        }else{
          const at=temp(opRep),dt=temp(opRep);
          code=[...cast(a,opRep),...set(at),...cast(b,opRep),...tee(dt),
            ...(opRep==="i64"?[0x50]:[0x45]),0x04,valType,...constant(0n,opRep),
            0x05,...get(at),...get(dt),divOp,0x0b];
        }
        const rep=machine(lo,hi);
        if(opRep==="i64"&&rep!=="i64")code=[...code,0xa7];
        else if(opRep!=="i64"&&rep==="i64")code=[...code,lo>=0n?0xad:0xac];
        if(rep!=="i64")stats.narrowArithmetic++;
        return value(code,lo,hi,"int",rep);
      }
      if(e.op==="int_min"||e.op==="int_max"||e.op==="int_clamp"){
        const emitMinMax=(x,y,isMin)=>{
          if(x.lo===x.hi&&y.lo===y.hi){
            const v=isMin?(x.lo<=y.lo?x.lo:y.lo):(x.lo>=y.lo?x.lo:y.lo),rep=machine(v,v);
            return value(constant(v,rep),v,v,"int",rep);
          }
          if(isMin){if(x.hi<=y.lo)return x;if(y.hi<=x.lo)return y;}
          else{if(x.lo>=y.hi)return x;if(y.lo>=x.hi)return y;}
          const lo=isMin?min([x.lo,y.lo]):max([x.lo,y.lo]),hi=isMin?min([x.hi,y.hi]):max([x.hi,y.hi]);
          const opRep=machine(min([x.lo,y.lo]),max([x.hi,y.hi]));
          const cmpOp=isMin?(opRep==="i64"?0x57:opRep==="s32"?0x4c:0x4d):(opRep==="i64"?0x59:opRep==="s32"?0x4e:0x4f);
          const xt=temp(opRep),yt=temp(opRep);
          let code=[...cast(x,opRep),...tee(xt),...cast(y,opRep),...tee(yt),...get(xt),...get(yt),cmpOp,0x1b];
          const rep=machine(lo,hi);
          if(opRep==="i64"&&rep!=="i64")code=[...code,0xa7];
          else if(opRep!=="i64"&&rep==="i64")code=[...code,lo>=0n?0xad:0xac];
          if(rep!=="i64")stats.narrowArithmetic++;
          return value(code,lo,hi,"int",rep);
        };
        if(e.op==="int_clamp"){
          const c=scalar(e.args[2]);
          return emitMinMax(b,emitMinMax(a,c,true),false);
        }
        return emitMinMax(a,b,e.op==="int_min");
      }
      if(e.op==="int_abs"){
        if(a.lo>=0n)return a;
        if(a.lo===a.hi){
          const v=-a.lo,rep=machine(v,v);
          rollbackShared(mark);return value(constant(v,rep),v,v,"int",rep);
        }
        const lo=a.hi<=0n?-a.hi:0n,hi=max([a.lo<0n?-a.lo:a.lo,a.hi<0n?-a.hi:a.hi]);
        const opRep=machine(min([a.lo,-a.hi]),max([a.hi,-a.lo]));
        const subOp=opRep==="i64"?0x7d:0x6b;
        let code;
        if(a.hi<=0n){
          code=[...constant(0n,opRep),...cast(a,opRep),subOp];
        }else{
          const at=temp(opRep);
          const geOp=opRep==="i64"?0x59:0x4e;
          code=[...cast(a,opRep),...tee(at),...constant(0n,opRep),...get(at),subOp,...get(at),...constant(0n,opRep),geOp,0x1b];
        }
        const rep=machine(lo,hi);
        if(opRep==="i64"&&rep!=="i64")code=[...code,0xa7];
        else if(opRep!=="i64"&&rep==="i64")code=[...code,0xad];
        if(rep!=="i64")stats.narrowArithmetic++;
        return value(code,lo,hi,"int",rep);
      }
      if(Object.hasOwn(nativeWordPrimitives,e.op)){
        // Explicit modular projection, unlike ordinary exact arithmetic:
        // truncating to i32 preserves the specified low word for any i64.
        const op={u32_add:0x6a,u32_sub:0x6b,u32_mul:0x6c,u32_and:0x71,u32_or:0x72,u32_xor:0x73,u32_shl:0x74,u32_shr:0x76,u32_rotl:0x77,u32_rotr:0x78}[e.op],
          code=e.op==="u32"?cast(a,"u32"):e.op==="u32_mul_hi"?
            [...cast(a,"u32"),0xad,...cast(b,"u32"),0xad,0x7e,...i64(32),0x88,0xa7]:
            e.op==="u32_rotl_pair"?
              [...cast(a,"u32"),0xad,...cast(b,"u32"),0xad,...i64(32),0x86,0x84,
                ...cast(scalar(e.args[2]),"u32"),0xad,0x89,0xa7]:
            [...cast(a,"u32"),...cast(b,"u32"),op];
        let lo=0n,hi=U32;
        if(e.op==="u32"&&unsigned32(a.lo,a.hi)){lo=a.lo;hi=a.hi;}
        if(e.op==="u32_mul_hi"){
          const x=unsigned32(a.lo,a.hi)?a.hi:U32,y=unsigned32(b.lo,b.hi)?b.hi:U32;
          hi=x*y>>32n;
        }
        if(e.op==="u32_and"){
          if(unsigned32(a.lo,a.hi))hi=min([hi,a.hi]);
          if(unsigned32(b.lo,b.hi))hi=min([hi,b.hi]);
          if(a.lo===a.hi)hi=min([hi,BigInt.asUintN(32,a.lo)]);
          if(b.lo===b.hi)hi=min([hi,BigInt.asUintN(32,b.lo)]);
        }
        if(e.op==="u32_shr"){
          const upper=unsigned32(a.lo,a.hi)?a.hi:U32;
          // A logical right shift cannot increase its unsigned operand,
          // even when the mathematical count is outside a machine word.
          hi=upper>>(b.lo===b.hi?b.lo&31n:b.lo>=0n&&b.hi<=31n?b.lo:0n);
        }
        if(e.op==="u32_shl"&&unsigned32(a.lo,a.hi)){
          const count=b.lo===b.hi?b.lo&31n:b.lo>=0n&&b.hi<=31n?b.hi:31n;
          const upper=a.hi<<count;if(upper<=U32)hi=upper;
        }
        const rep=machine(lo,hi);
        return value([...code,...(rep==="i64"?[0xad]:[])],lo,hi,"int",rep);
      }
      let lo,hi,op32,op64;
      if(e.op==="neg"){lo=-a.hi;hi=-a.lo;op32=0x6b;op64=0x7d;}
      else if(e.op==="add"){lo=a.lo+b.lo;hi=a.hi+b.hi;op32=0x6a;op64=0x7c;}
      else if(e.op==="sub"){lo=a.lo-b.hi;hi=a.hi-b.lo;op32=0x6b;op64=0x7d;}
      else if(e.op==="mul"){
        const p=[a.lo*b.lo,a.lo*b.hi,a.hi*b.lo,a.hi*b.hi];lo=min(p);hi=max(p);op32=0x6c;op64=0x7e;
        if(lo<MIN||hi>MAX){
          const sameNode=(x,y)=>x&&y&&x.op===y.op&&(x.op==="var"?x.name===y.name:x.op==="literal"?x.value===y.value:false);
          const divNumerator=(divNode,other)=>{
            if(divNode?.op==="int_div"&&sameNode(divNode.args[1],other))return divNode.args[0];
            if(divNode?.op==="call"){
              const callee=byName.get(divNode.callee);
              if(callee?.body?.op==="int_div"&&callee.parameters?.length===divNode.args?.length){
                const dIdx=callee.parameters.findIndex(p=>p.name===callee.body.args[1]?.name);
                if(dIdx>=0&&sameNode(divNode.args[dIdx],other)){
                  const subst=n=>{
                    if(!n)return n;
                    if(n.op==="var"){const i=callee.parameters.findIndex(p=>p.name===n.name);return i>=0?divNode.args[i]:n;}
                    if(!n.args)return n;
                    return {...n,args:n.args.map(subst)};
                  };
                  return subst(callee.body.args[0]);
                }
              }
            }
            return null;
          };
          const divArg=divNumerator(e.args[0],e.args[1])??divNumerator(e.args[1],e.args[0]);
          if(divArg){
            const num=scalar(divArg),mag=max([num.lo<0n?-num.lo:num.lo,num.hi<0n?-num.hi:num.hi]);
            const tlo=num.lo>=0n?0n:-mag,thi=num.hi<=0n?0n:mag;
            if(tlo>=MIN&&thi<=MAX){lo=tlo;hi=thi;}
          }
        }
      }
      if(op64!==undefined){
        if((e.op==="add"||e.op==="sub")&&target==="x86_64-sysv"&&(lo<MIN||hi>MAX)&&
          a.lo>=MIN&&a.hi<=MAX&&b.lo>=MIN&&b.hi<=MAX){
          return value([...cast(a,"i64"),...cast(b,"i64"),e.op==="add"?0xc6:0xc7],max([lo,MIN]),min([hi,MAX]),"int","i64");
        }
        const rep=machine(lo,hi);
        if(rep!=="i64")stats.narrowArithmetic++;
        return value([...(b?cast(a,rep):constant(0n,rep)),...cast(b??a,rep),rep==="i64"?op64:op32],lo,hi,"int",rep);
      }
      const known=e.op==="lt"?(a.hi<b.lo?true:a.lo>=b.hi?false:undefined):
        e.op==="lte"?(a.hi<=b.lo?true:a.lo>b.hi?false:undefined):
        e.op==="gt"?(a.lo>b.hi?true:a.hi<=b.lo?false:undefined):
        e.op==="gte"?(a.lo>=b.hi?true:a.hi<b.lo?false:undefined):
        e.op==="eq"?(a.lo===a.hi&&b.lo===b.hi&&a.lo===b.lo?true:(a.hi<b.lo||b.hi<a.lo)?false:undefined):
        e.op==="ne"?(a.lo===a.hi&&b.lo===b.hi&&a.lo===b.lo?false:(a.hi<b.lo||b.hi<a.lo)?true:undefined):undefined;
      if(known!==undefined){
        rollbackShared(mark);
        foldedComparisons++;
        const v=known?1n:0n;
        return truth(i32(known?1:0),v,v);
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
    function reported(e,prior=i32(0)){
      if(e.op==="var"){owned(e);return prior;}
      if(e.op==="if")return [...scalar(e.args[0]).code,0x04,I32,...reported(e.args[1],prior),0x05,...reported(e.args[2],prior),0x0b];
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
    function captureVersion(cut){
      const before=[];
      scopeFor(cut.captures.map(c=>c.expression),()=>{
        for(const {expression,variable} of cut.captures){
          const v=bind(scalar(expression),before);
          env.set(variable.name,{index:v.local,lo:v.lo,hi:v.hi,type:v.type,rep:v.rep});
        }
      });
      return before;
    }
    const materialized=materialize&&collectionType(fn.resultType);
    let result;
    if(materialized)result=materializeResult(fn.body);
    else if(ownedScalar){
      const cut=nativeOwnedScalarCut(fn);
      if(!cut)fail("scalar entry has no exclusive demanded sequence");
      if(cut.captures.length&&ownedScalar==="consume")
        fail("split scalar projection requires pre-transition captures");
      if(ownedScalar==="prepare")result={code:[...state(cut.producer),...i32(1)],rep:"bool"};
      else if(ownedScalar==="consume")result=scalar(cut.consumer);
      else{
        const before=captureVersion(cut);
        if(cut.captures.length)stats.ownedScalarCaptures=(stats.ownedScalarCaptures??0)+cut.captures.length;
        const transition=state(cut.producer),consumer=scalar(cut.consumer);
        result={...consumer,code:[...before,...transition,...consumer.code]};
      }
    }else if(fn.resultType==="ints"){
      const cut=nativeOwnedStateCut(fn);
      if(cut){
        const before=captureVersion(cut),changed=temp("bool"),transition=reported(cut.producer),
          consumer=reported(cut.consumer,get(changed));
        result={code:[...before,...transition,...set(changed),...consumer],rep:"bool"};
        stats.ownedStateTransitions=(stats.ownedStateTransitions??0)+1;
        if(cut.captures.length)stats.ownedStateCaptures=(stats.ownedStateCaptures??0)+cut.captures.length;
      }else result={code:reported(fn.body),rep:"bool"};
    }else result=scalar(fn.body);
    if(fn.resultType==="int"&&result.rep!=="i64")stats.narrowResults++;
    const body=[...vec(locals.map(t=>[1,t])),...result.code,0x0b];
    const type=[0x60,...vec(params.map(t=>[t])),...vec([[wasmType(result.rep)]])];
    // Distinct mathematical domains may produce exactly the same machine
    // function. Share its bytes, not the domain/range evidence of a caller.
    const projection=(internalCrypto?projectNativeRecordInternalCrypto(program,fn,argumentReps):undefined)??
      (internalVector?projectNativeRecordInternalVector(program,fn,argumentReps,vectorization,loopFusion,domains):undefined);
    const codeKey=JSON.stringify([type,body,...(projection?[projection.identity,Buffer.from(projection.bytes).toString("hex")]:[])]);
    let index=codePool.get(codeKey);
    if(index===undefined){
      index=compiled.length;codePool.set(codeKey,index);compiled.push({type,body,...(projection?{projection}:{})});
    }else stats.identicalBodies++;
    const plan={index,argumentReps,type,body,range:result,materialized};
    cache.set(key,plan);active.delete(name);stats.specializations++;return plan;
  }
  const targets=entries??(typedLayout?functions.filter(f=>f.parameters.some(p=>p.type===typedLayout.type)):functions).filter(f=>!originalFunctionNames||originalFunctionNames.has(f.name)).map(f=>f.name);
  if(new Set(targets).size!==targets.length)fail("duplicate record entry");
  if(ownedScalarEntries==="parts"){
    const shape=nativeOwnedScalarCut(byName.get(targets[0]))?.shape;
    if(!shape||targets.some(name=>nativeOwnedScalarCut(byName.get(name))?.shape!==shape))
      fail("scalar parts do not share one producer");
  }
  // Split projections keep old-only scalar observations in the normal
  // scalar ABI across calls. These execution views are validated once
  // with the original program and have no independent source identity.
  const splitViews=new Map(),declarations=[],names=new Set(byName.keys());
  if(ownedScalarEntries==="parts"||ownedScalarEntries==="consume"){
    function view(fn,suffix,body,parameters){
      let name=fn.name+"_gs_owned_"+suffix;
      while(names.has(name))name+="_";
      names.add(name);
      declarations.push({name,parameters,resultType:body.type,requires:[],ensures:[],body});
      return name;
    }
    for(const name of targets){
      const fn=byName.get(name),cut=nativeOwnedScalarCut(fn);
      if(!cut?.captures.length)continue;
      const captureNames=cut.captures.map(({expression},i)=>view(fn,"capture_"+i,expression,fn.parameters));
      const parameters=[...fn.parameters,...cut.captures.map(({variable})=>({name:variable.name,type:variable.type}))];
      splitViews.set(name,{captureNames,consumerName:view(fn,"consume",cut.consumer,parameters)});
    }
    if(declarations.length){
      const validated=validateNativeProgram({schema:program.schema,functions:[...program.functions,...declarations]});
      for(const fn of validated.functions)if(!byName.has(fn.name))byName.set(fn.name,fn);
    }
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
    const views=splitViews.get(name);
    if(views){
      const captures=views.captureNames.map((internal,i)=>{
        const plan=compile(internal,domains);
        admitted(plan.range);
        return {name:name+"$capture$"+i,fn:byName.get(internal),domains,plan};
      });
      const consumerDomains=[...domains,...captures.map(({fn,plan})=>fn.resultType==="bool"?null:[plan.range.lo,plan.range.hi])];
      const consume={name:ownedScalarEntries==="parts"?name+"$consume":name,
        fn:byName.get(views.consumerName),domains:consumerDomains,plan:compile(views.consumerName,consumerDomains)};
      return [...captures,...(ownedScalarEntries==="parts"&&entryIndex===0?
        [{name:name+"$prepare",fn:{...fn,resultType:"ints"},domains,plan:compile(name,domains,"prepare")}]:[]),consume];
    }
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
    const c=compiled[id];return {type:c.type,body:c.body.map(x=>typeof x==="object"&&x.target!==undefined?{target:remap.get(x.target)}:x),
      ...(c.projection?{projection:c.projection}:{})};
  });
  if(constantRegions.specializations)stats.constantRegionSpecializations=constantRegions.specializations;
  stats.emittedFunctions=selected.length;
  stats.discardedSpecializations=compiled.length-selected.length;
  const entrypoints=exports.map(e=>({name:e.name,index:remap.get(e.index)}));
  const common={semanticHash:sourceProgram.semanticHash,recordBytes:layout.recordBytes,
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
    optimization:Object.freeze(stats),pathRefinements,foldedComparisons,deadBranchesEliminated,addressEvidence,...(relocatable?{relocatable:true}:{}),...(multiRegion?{multiRegion:true}:{})};
  if(target==="x86_64-sysv")return {schema:"gs-code/native-record-machine-v1",target,...common,
    ...compileRecordMachine(selected,entrypoints,{registerAllocation,admittedFields:admittedFields?layout.fields.map(({offset,bytes})=>({offset,bytes})):undefined})};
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

// --- merged from src/native-record-demand.mjs (R9) ---
// Shared old-state demand analysis, extracted without semantic changes from
// the existing owned-state projection. Both direct cuts and continuation
// extraction use the same lazy-demand rules; no independent guard policy.
// Recover the exact pre-transition demand of one otherwise optional
// old observation. An unresolved post-transition selector is unknown,
// not permission to evaluate either arm early. Mandatory observations
// use the bitset analysis directly and never construct a guard.
export function ownedCaptureDemandIndex(root,producer,captured,flags){
  const parents=new Map(),order=new Map(),seen=new Set(),pending=[root];
  while(pending.length){
    const node=pending.pop();
    if(seen.has(node)||node===producer||captured.has(node))continue;
    seen.add(node);
    for(const child of node.args??[]){
      let users=parents.get(child);if(!users){users=new Set();parents.set(child,users);}
      users.add(node);pending.push(child);
    }
  }
  // flags was built in postorder. Only the consumer cut needs ranks;
  // the potentially enormous producer and captured subgraphs do not.
  for(const node of flags.keys())if(seen.has(node)||captured.has(node))order.set(node,order.size);
  return {parents,order};
}
export function ownedCaptureGuard(root,target,index,flags){
  const [yes,no]=shareNativeExpressionRoots([
    {op:"literal",type:"bool",value:true},{op:"literal",type:"bool",value:false}]);
  const term=(op,...args)=>shareNativeExpressionRoots([{op,type:"bool",args}])[0];
  function either(a,b){
    if(a===yes||b===yes)return yes;
    if(a===no)return b;if(b===no||a===b)return a;
    if(!a||!b)return;
    return term("or",a,b);
  }
  function select(condition,a,b){
    if(a===b)return a;
    if(condition.op==="literal")return condition.value?a:b;
    if(!a||!b||(flags.get(condition)&2))return;
    if(a===yes&&b===no)return condition;
    if(a===no&&b===yes)return term("not",condition);
    return term("if",condition,a,b);
  }
  // Visit only the observation's actual ancestor slice, not every
  // expression for every optional capture. A shared node has one guard
  // per observation regardless of its expanded occurrence count.
  const ancestors=new Set([target]),pending=[target];
  while(pending.length)for(const parent of index.parents.get(pending.pop())??[]){
    if(!ancestors.has(parent)){ancestors.add(parent);pending.push(parent);}
  }
  const guards=new Map([[target,yes]]);
  for(const node of [...ancestors].sort((a,b)=>index.order.get(a)-index.order.get(b))){
    if(node===target)continue;
    const args=node.args.map(child=>guards.has(child)?guards.get(child):no),selection=nativeLazyOperators[node.op];
    guards.set(node,selection?either(args[0],select(node.args[0],args[selection[1]],args[selection[0]])):
      args.reduce(either,no));
  }
  return guards.get(root);
}

// --- merged from src/native-record-constants.mjs (R9) ---
// Specialize immutable collection constants before assigning physical regions.
// This is an execution projection: source identity and public ABI are retained.
// Constants have no runtime pointer or mutable owner.

const cached=new WeakMap(),arrays=new WeakMap();
function constantArray(e){
  if(e?.op!=="ints")return;
  if(arrays.has(e))return arrays.get(e);
  // Use the language's own arithmetic, not a second JS interpretation of
  // signed integers or word operators. Only closed scalar intrinsic nodes
  // are folded; user calls and counted recurrences are left to compilation.
  const args=mapNativeExpressionGraph(e.args,(node,children)=>{
    if(node.op==="literal")return node;
    if(!node.callee&&["int","bool"].includes(node.type)&&children?.length&&
      children.every(c=>c.op==="literal"&&["int","bool"].includes(c.type))){
      try{
        const value=evaluateNative({...node,args:children},{});
        if(typeof value==="bigint"||typeof value==="boolean")
          return {op:"literal",type:node.type,value:typeof value==="bigint"?String(value):value};
      }catch{/* A non-foldable intrinsic remains an ordinary expression. */}
    }
    return children===undefined?node:{...node,args:children};
  });
  const result=args.every(a=>a.op==="literal"&&a.type==="int")?{...e,args}:undefined;
  arrays.set(e,result);return result;
}
export function specializeNativeRecordConstants(input){
  if(cached.has(input))return cached.get(input);
  const declarations=[...input.functions],byName=new Map(declarations.map(f=>[f.name,f])),
    names=new Set(byName.keys()),specialized=new Map();
  let serial=0,changed=false;
  function rewrite(e,args){
    const node=args===undefined||args.every((a,i)=>a===e.args[i])?e:{...e,args};
    if(node.op!=="call"&&node.op!=="iterate")return node;
    const fn=byName.get(node.callee);
    if(!fn)return node;
    // The mutable seed is an actual region, never a captured constant.
    // Iterate's first two operands are count and seed, not call arguments.
    const owner=fn.resultType==="ints"?fn.parameters.findIndex(p=>p.type==="ints"):-1;
    const constants=new Map();
    for(let i=node.op==="iterate"?2:0;i<node.args.length;i++){
      if(i===owner||fn.parameters[i]?.type!=="ints")continue;
      const value=constantArray(node.args[i]);if(value)constants.set(i,value);
    }
    const selected=[...constants.keys()];
    if(!selected.length)return node;
    const key=JSON.stringify([fn.name,selected.map(i=>[i,constants.get(i).args.map(a=>a.value)])]);
    let name=specialized.get(key);
    if(name===undefined){
      do{name="gs_record_constant_"+serial++;}while(names.has(name));
      names.add(name);specialized.set(key,name);
      const replacements=new Map(selected.map(i=>[fn.parameters[i].name,constants.get(i)]));
      const roots=mapNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures],(n,children)=>
        n.op==="var"&&replacements.has(n.name)?replacements.get(n.name):
          children===undefined?n:{...n,args:children});
      const declaration={name,resultType:fn.resultType,parameters:fn.parameters.filter((_,i)=>!constants.has(i)),
        body:roots[0],requires:roots.slice(1,1+fn.requires.length),ensures:roots.slice(1+fn.requires.length)};
      byName.set(name,declaration);declarations.push(declaration);
    }
    changed=true;
    return {...node,callee:name,args:node.args.filter((_,i)=>!constants.has(i))};
  }
  // Appending to this queue also specializes constants captured by another
  // helper or counted recurrence. Exact value keys share one declaration.
  const projected=[];
  for(let i=0;i<declarations.length;i++){
    const fn=declarations[i],roots=mapNativeExpressionGraph([fn.body,...fn.requires,...fn.ensures],rewrite);
    projected.push({name:fn.name,resultType:fn.resultType,parameters:fn.parameters,body:roots[0],requires:roots.slice(1,1+fn.requires.length),ensures:roots.slice(1+fn.requires.length)});
  }
  const result={program:changed?validateNativeProgram({schema:input.schema,functions:projected}):input,
    specializations:specialized.size};
  cached.set(input,result);return result;
}

// --- Merged from src/native-record-buffer.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Execution-only continuation extraction for an observed private sequence.
// The source graph, contracts, semantic identity and public entry ABI remain
// unchanged. This is a conservative fallback for an otherwise rejected owned
// record projection, not permission to retain two physical array versions.
const cache=new WeakMap();
const variable=p=>({op:'var',type:p.type,name:p.name});

// Captures and their old-state guards must be bounded and total. A capture
// is admitted only when demanded, or under its exact pre-transition guard.
// A post-state-dependent optional observation cannot be evaluated eagerly.
const cheapOps=new Set(['var','literal','call','if','and','or','not','ints_get','ints_len',
  'add','sub','mul','neg','eq','ne','lt','lte','gt','gte',
  'u32','u32_add','u32_sub','u32_mul','u32_and','u32_or','u32_xor','u32_not','u32_shl','u32_shr','u32_rotl','u32_rotr']);
function cheapScalar(root,byName){
  let budget=64;const pending=[root];
  while(pending.length){
    const node=pending.pop();if(--budget<0||!cheapOps.has(node.op))return false;
    if(node.type==='ints'&&node.op!=='var')return false;
    if(node.op==='call'){
      const fn=byName.get(node.callee);
      if(!fn||fn.requires.length||!['int','bool'].includes(fn.resultType))return false;
      pending.push(fn.body);
    }
    pending.push(...(node.args??[]));
  }
  return true;
}
function cutOf(fn,byName){
  if(fn.resultType!=='ints'||fn.requires.length)return;
  const owner=fn.parameters.find(p=>p.type==='ints');
  if(!owner)return;
  const root=shareNativeExpressionRoots([fn.body])[0],seen=new Set(),pending=[root],candidates=[];
  while(pending.length){
    const node=pending.pop();if(seen.has(node))continue;seen.add(node);
    // Intrinsic read-over-write is already handled by the existing backend.
    // Only ordinary helper observations need this additional ownership cut.
    if(node.op==='call'&&(node.type==='int'||node.type==='bool'))
      for(const arg of node.args)if(arg.type==='ints'&&arg.op!=='var'&&arg!==root)candidates.push(arg);
    for(const arg of node.args??[])pending.push(arg);
  }
  for(const producer of new Set(candidates)){
    let usesOwner=false;
    mapNativeExpressionGraph([producer],node=>{if(node.op==='var'&&node.name===owner.name)usesOwner=true;return node;});
    if(!usesOwner)continue;
    const flags=new Map();
    mapNativeExpressionGraph([root],(node,args)=>{
      const value=node===producer?2:node.op==='var'&&node.name===owner.name?1:(args??[]).reduce((v,n)=>v|n,0);
      flags.set(node,value);return value;
    });
    const captures=[],captured=new Map(),walked=new Set(),work=[root],used=new Set(fn.parameters.map(p=>p.name));
    let valid=true;
    while(work.length){
      const node=work.pop();if(node===producer||walked.has(node))continue;walked.add(node);
      if(flags.get(node)===1&&['int','bool'].includes(node.type)&&(node.args??[]).some(a=>a.type==='ints')){
        if(!cheapScalar(node,byName)){valid=false;break;}
        let name='gs_before_'+captures.length;while(used.has(name))name+='_';used.add(name);
        const parameter={name,type:node.type};captures.push({parameter,expression:node});captured.set(node,variable(parameter));continue;
      }
      if(node.op==='var'&&node.name===owner.name){valid=false;break;}
      work.push(...(node.args??[]));
    }
    if(!valid)continue;
    // A producer must be demanded on every lazy alternative. In particular,
    // observing a version in just one optional branch never hoists its work.
    const required=new Map([[producer,1n],...captures.map((c,i)=>[c.expression,1n<<BigInt(i+1)])]);
    const mandatory=mapNativeExpressionGraph([root],(node,args)=>{
      const own=required.get(node)??0n;
      if(!args?.length)return own;
      const select=nativeLazyOperators[node.op];
      return select?own|args[0]|(args[select[0]]&args[select[1]]):args.reduce((a,b)=>a|b,own);
    })[0];
    if(!(mandatory&1n))continue;
    let demandIndex;
    for(let i=0;i<captures.length;i++){
      if(mandatory&(1n<<BigInt(i+1)))continue;
      demandIndex??=ownedCaptureDemandIndex(root,producer,captured,flags);
      const capture=captures[i],guard=ownedCaptureGuard(root,capture.expression,demandIndex,flags);
      if(!guard||!cheapScalar(guard,byName)){valid=false;break;}
      captures[i]={...capture,guarded:true,expression:{op:'if',type:capture.parameter.type,args:[guard,capture.expression,
        {op:'literal',type:capture.parameter.type,value:capture.parameter.type==='bool'?false:'0'}]}};
    }
    if(!valid)continue;
    const body=mapNativeExpressionGraph([root],(node,args)=>node===producer?variable(owner):captured.has(node)?captured.get(node):args?{...node,args}:node)[0];
    return {owner,producer,body,captures};
  }
}

export function specializeNativeRecordContinuations(input){
  if(cache.has(input))return cache.get(input);
  const declarations=[...input.functions],names=new Set(declarations.map(f=>f.name)),projected=[],cuts=[],byName=new Map(declarations.map(f=>[f.name,f]));
  const total=new Set(input.functions.filter(fn=>fn.resultType==='ints'&&!fn.requires.length&&nativeFunctionTotal(input,fn.name)).map(fn=>fn.name));
  // Work inside individual collection branches; never lift a producer out of
  // a guard that rejects malformed input before the producer is evaluated.
  // Each cut removes an observed producer from its own consumer subtree.
  for(let i=0;i<declarations.length;i++){
    const fn=declarations[i];
    if(!total.has(fn.name)){projected.push(fn);continue;}
    let changed=false;
    const body=mapNativeExpressionGraph(shareNativeExpressionRoots([fn.body]),(node,args)=>{
      const current=args?{...node,args}:node;
      if(current.type!=='ints'||current.op==='var')return current;
      const cut=cutOf({...fn,body:current},byName);
      if(!cut)return current;
      let name='gs_record_continue_'+cuts.length;while(names.has(name))name+='_';names.add(name);
      const helper={name,parameters:[...fn.parameters,...cut.captures.map(c=>c.parameter)],resultType:'ints',requires:[],ensures:[],body:cut.body};
      declarations.push(helper);byName.set(name,helper);
      total.add(name);changed=true;
      const operands=[...fn.parameters.map(p=>p.name===cut.owner.name?cut.producer:variable(p)),...cut.captures.map(c=>c.expression)];
      cuts.push(Object.freeze({functionName:fn.name,continuation:name,owner:cut.owner.name,scalarCaptures:cut.captures.length}));
      return {op:'call',type:'ints',callee:name,args:operands};
    })[0];
    projected.push(changed?{name:fn.name,parameters:fn.parameters,resultType:fn.resultType,requires:fn.requires,ensures:fn.ensures,body}:fn);
  }
  const result=Object.freeze({program:cuts.length?validateNativeProgram({schema:input.schema,functions:projected}):input,cuts:Object.freeze(cuts)});
  cache.set(input,result);return result;
}

// --- Merged from src/native-record-buffer.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Optional x86-64 hardware projection of an exact, source-owned closure.
// The regular GS record machine remains the feature-independent fallback.

function closureIdentity(program,name){
  const byName=new Map(program.functions.map(fn=>[fn.name,fn])),seen=new Set(),pending=[name];
  while(pending.length){
    const id=pending.pop();
    if(seen.has(id))continue;
    const fn=byName.get(id);
    if(!fn||typeof fn.semanticHash!=="string")return undefined;
    seen.add(id);pending.push(...nativeDependencies(fn));
  }
  return createHash("sha256").update(JSON.stringify([...seen].sort().map(id=>[id,byName.get(id).semanticHash]))).digest("hex");
}
const projections=Object.freeze({
  sha256_chain:Object.freeze({algorithm:"sha256",header:96,blockWords:16,identity:gs.crypto_sha_identity(),
    features:Object.freeze(["ssse3","sha"]),probe:gs.crypto_sha_probe,probeBranches:3,
    setup:gs.crypto_sha_setup,loop:gs.crypto_sha_loop,finish:gs.crypto_sha_finish}),
  aes256_ctr_expanded:Object.freeze({algorithm:"aes256-ctr",header:104,blockWords:4,identity:gs.crypto_aes_identity(),
    features:Object.freeze(["ssse3","aes"]),probe:gs.crypto_aes_probe,probeBranches:1,
    setup:gs.crypto_aes_setup,loop:gs.crypto_aes_loop,finish:gs.crypto_aes_finish})
});
// The same existing record ABI admits a variable number of complete
// blocks and partial tails for the authenticated entry. Domain checks
// precede CPUID and every write. Outside the accelerated box, the
// original scalar wrapper retains its exact admission and result.
const gcmProjections=Object.freeze({
  aes256_gcm_seal:gs.crypto_gcm_seal_identity(),
  aes256_gcm_open:gs.crypto_gcm_open_identity(),
  aes256_gcm_record:gs.crypto_gcm_record_identity()
});
function projectGcm(program,fn,kernel,{domains,recordExtent}){
  const identity=gcmProjections[fn.name],combined=fn.name==="aes256_gcm_record";
  if(!identity||closureIdentity(program,fn.name)!==identity||
     fn.parameters.map(p=>p.type).join(",")!==(combined?"ints,int,int,int,int,bool":"ints,int,int,int,int"))return kernel;
  const names=["ab","db","an","dn"],maximum=[4096n,4096n,65536n,65536n],bounds=[];
  for(let i=0;i<4;i++){
    const [a,b]=domains[names[i]].map(BigInt),lo=a<0n?0n:a,hi=b>maximum[i]?maximum[i]:b;
    if(lo>hi)return kernel;
    bounds.push([Number(lo),Number(hi)]);
  }
  const decrypt=fn.name==="aes256_gcm_open",link=createLinuxTemplateLinker(),{emit,mark}=link,
    fallback="scalar",restore="restore",aes="aes",reflect="reflect",multiply="multiply",endian="endian",
    finish="finish",reject="authReject";
  emit(gs.crypto_gcm_guard(),fallback,fallback,fallback);
  for(let i=0;i<4;i++)emit(gs.crypto_gcm_argument(),16+8*i,bounds[i][0],fallback,16+8*i,bounds[i][1],fallback);
  emit(gs.crypto_gcm_geometry(),fallback,fallback,fallback);
  if(combined)emit(gs.crypto_gcm_mode_guard(),fallback);
  emit(gs.crypto_gcm_probe(),restore);
  emit(gs.crypto_gcm_setup(),endian,"nibbleMask","nibbleReverse","polynomial","tailMasks");
  emit(gs.crypto_gcm_pad_aad(),"aadPadded");mark("aadPadded");
  emit(gs.crypto_gcm_pad_data(),"dataPadded");mark("dataPadded");
  emit(gs.crypto_gcm_expand());emit(gs.crypto_gcm_init(),aes,reflect,aes);
  emit(gs.crypto_gcm_aad_head(),"aadDone");
  mark("aadLoop");emit(gs.crypto_gcm_hash_aad(),reflect,multiply,"aadLoop");mark("aadDone");
  function ctr(hash){
    const loop=Symbol(),store=Symbol(),done=Symbol();
    emit(gs.crypto_gcm_data_head(),done);mark(loop);
    emit(gs.crypto_gcm_ctr(),aes,store);mark(store);emit(gs.crypto_gcm_ctr_store());
    if(hash)emit(gs.crypto_gcm_hash_cipher(),reflect,multiply);
    emit(gs.crypto_gcm_data_next(),loop);mark(done);
  }
  if(combined)emit(gs.crypto_gcm_mode(),"open");
  if(!decrypt){
    ctr(true);emit(gs.crypto_gcm_tag(),reflect,multiply,reflect);emit(gs.crypto_gcm_tag_store());
    emit(gs.crypto_gcm_success(),finish);
  }
  if(combined||decrypt){
    if(combined)mark("open");
    emit(gs.crypto_gcm_data_head(),"hashDone");mark("hashLoop");
    emit(gs.crypto_gcm_hash_data(),reflect,multiply,"hashLoop");mark("hashDone");
    emit(gs.crypto_gcm_tag(),reflect,multiply,reflect);
    emit(gs.crypto_gcm_tag_check(),reject);emit(gs.crypto_gcm_rewind());ctr(false);
    emit(gs.crypto_gcm_success(),finish);mark(reject);emit(gs.crypto_gcm_reject());
  }
  mark(finish);emit(gs.crypto_gcm_finish());
  mark(aes);emit(gs.crypto_gcm_aes_block());mark(reflect);emit(gs.crypto_gcm_reflect());
  mark(multiply);emit(gs.crypto_gcm_multiply());
  mark(restore);emit(gs.crypto_probe_restore(),fallback);
  for(const [name,words] of [[endian,gs.crypto_word_endian()],["nibbleMask",gs.crypto_gcm_nibble_mask()],
    ["nibbleReverse",gs.crypto_gcm_reverse_nibbles()],["polynomial",gs.crypto_gcm_polynomial()],["tailMasks",gs.crypto_gcm_tail_masks()]]){
    mark(name);emit(words);
  }
  return attachCrypto(kernel,fn,link,fallback,{algorithm:"aes256-gcm",operation:combined?"record":decrypt?"open":"seal",
    features:["ssse3","aes","pclmulqdq"],closureHash:identity,...(recordExtent===undefined?{}:{recordExtent}),
    admission:Object.fromEntries(names.map((n,i)=>[n,bounds[i]])),authentication:combined?"selected-seal-or-authenticate-before-decryption":decrypt?"before-decryption":"encrypt-then-authenticate"});
}
function attachCrypto(kernel,fn,link,fallback,hardware){
  const scalarOffset=link.offset();
  link.mark(fallback,kernel.entrypoints[fn.name]);link.append(kernel.bytes);
  const bytes=link.finish(),entrypoints=Object.fromEntries(Object.entries(kernel.entrypoints).map(([name,offset])=>[name,offset+scalarOffset]));
  entrypoints[fn.name]=0;
  return {...kernel,bytes,entrypoints,hardware:{...hardware,
    dispatch:"cpuid-with-canonical-scalar-fallback",templateHash,
    hardwareBytes:scalarOffset,scalarEntry:scalarOffset+kernel.entrypoints[fn.name],
    verification:"exact-template-replay-and-region-admission"}};
}
export function projectNativeRecordCrypto(program,fn,kernel,{kind,recordExtent,cryptoAcceleration,domains}){
  if(cryptoAcceleration!=="auto"||kind!=="u32"||fn.resultType!=="ints")return kernel;
  if(Object.hasOwn(gcmProjections,fn.name))return projectGcm(program,fn,kernel,{domains,recordExtent});
  if(recordExtent===undefined||fn.parameters.length!==1||fn.parameters[0].type!=="ints")return kernel;
  const projection=Object.hasOwn(projections,fn.name)?projections[fn.name]:undefined;
  if(!projection||recordExtent<projection.header+projection.blockWords||
    (recordExtent-projection.header)%projection.blockWords!==0||
    closureIdentity(program,fn.name)!==projection.identity)return kernel;
  const blocks=(recordExtent-projection.header)/projection.blockWords,link=createLinuxTemplateLinker(),
    fallback="scalar",restore="restore",loop="loop",endian="endian";
  link.emit(gs.crypto_region_guard(),4*recordExtent,fallback,recordExtent,fallback,fallback);
  link.emit(projection.probe(),...Array(projection.probeBranches).fill(restore));
  link.emit(projection.setup(),endian,blocks);
  link.mark(loop);link.emit(projection.loop(),loop);
  link.emit(projection.finish());
  link.mark(restore);link.emit(gs.crypto_probe_restore(),fallback);
  link.mark(endian);link.emit(gs.crypto_word_endian());
  return attachCrypto(kernel,fn,link,fallback,{algorithm:projection.algorithm,features:projection.features,
    closureHash:projection.identity,blocks,recordExtent});
}

// Source-owned substitution at a closed internal record-call boundary.
// The caller still owns its region and supplies the same typed vector.
// The emitted subroutine is self-contained and can be interned across
// specializations. On fallback it returns the original argument vector,
// allowing the caller to execute its own canonical scalar body.
export function projectNativeRecordInternalCrypto(program,fn,argumentReps){
  if(fn.name!=="sha256_chain_range"||fn.resultType!=="ints"||
     fn.parameters.map(p=>p.type).join(",")!=="ints,int,int"||
     fn.requires.length||closureIdentity(program,fn.name)!==gs.crypto_sha_range_identity())return undefined;
  const reps=argumentReps.slice(1);
  if(reps.length!==2||reps.some(r=>!["s32","u32","i64"].includes(r)))return undefined;
  const link=createLinuxTemplateLinker(),fallback="scalar",restore="restore",loop="loop",endian="endian";
  link.emit(gs.crypto_sha_range_guard(reps[0]==="i64",reps[1]==="i64"),...Array(7).fill(fallback));
  link.emit(gs.crypto_sha_probe(),restore,restore,restore);
  link.emit(gs.crypto_sha_range_setup(),endian);
  link.mark(loop);link.emit(gs.crypto_sha_loop(),loop);
  link.emit(gs.crypto_sha_range_finish());
  link.mark(restore);link.emit(gs.crypto_probe_restore(),fallback);
  link.mark(endian);link.emit(gs.crypto_word_endian());
  // Return the original vector in RDX on fallback. Successful hardware
  // execution returns RDX=0. The caller chooses its own scalar body.
  link.mark(fallback);link.emit(gs.crypto_internal_return());
  const bytes=link.finish();
  return {bytes,stackBytes:8,parameterTypes:[0x7f,0x7f,...reps.map(r=>r==="i64"?0x7e:0x7f)],resultType:0x7f,
    identity:{function:fn.name,algorithm:"sha256",
    closureHash:gs.crypto_sha_range_identity(),features:["ssse3","sha"],argumentReps:reps,
    dispatch:"cpuid-with-canonical-scalar-fallback",bytes:bytes.length}};
}

// --- Merged from src/native-record-buffer.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// One recursive physical layout for exact native values. Fixed products
// retain the canonical coordinate ABI; variable children add counted
// regions, not a second language type or an encoded text representation.

const _r13g1_fail=m=>{throw Error("GS exact layout: "+m);};
// A physical capacity miss is not a mathematical admission failure.
// The resident executor may safely choose another admitted layout.
export class ExactArenaCapacityError extends RangeError {
  constructor(message){super(message);this.name="ExactArenaCapacityError";}
}
const scalar=t=>t==="int"||t==="bool";
export const magnitudeBits=n=>{n=BigInt(n??0);return n===0n?0:(n<0n?-n:n).toString(2).length;};
export const exactLimbCount=bits=>Math.max(1,Math.ceil(bits/16));
export const own=(v,k)=>v&&Object.hasOwn(v,k)?v[k]:undefined;
export function physicalExtent(n){
  if(!Number.isSafeInteger(n)||n<0||n>2147483648)_r13g1_fail("collection exceeds the packed byte address domain");
  return n;
}
export function exactValueType(type){
  if(hasFixedCoordinates(type)||type==="text")return true;
  const element=nativeSequenceElementType(type);
  if(element)return exactValueType(element);
  const fields=nativeRecordFields(type)??nativeChoiceCases(type);
  return !!fields&&fields.every(f=>exactValueType(f.type));
}
export function exactSequenceElement(type){
  const e=type==="text"?"int":nativeSequenceElementType(type);
  return e&&exactValueType(e)?e:undefined;
}
export function fixedExactShape(type,widths){
  let words=0;
  const rows=coordinates(type).map((c,i)=>{
    const bits=c.maxTag!==undefined?magnitudeBits(c.maxTag):c.type==="bool"?1:widths[i];
    if(!Number.isSafeInteger(bits)||bits<0)_r13g1_fail("invalid coordinate bit capacity");
    const limbs=exactLimbCount(bits),v={...c,bits,limbs,words:limbs+1,offset:words};
    words=physicalExtent(words+v.words);return v;
  });
  return {type,coordinates:rows,words:Math.max(1,words)};
}
// A relative directory composes recursively with all existing value
// layouts. Fixed coordinates still use their original inline ABI.
export function compactExactInputType(type){
  const row=nativeSequenceElementType(type);
  return !!row&&exactValueType(row)&&!hasFixedCoordinates(row);
}
export function exactSequenceShape(type,element,maxCount,payloadWords,variableHeader=false){
  if(type==="text"){
    // UTF-16 is already a canonical unsigned 16-bit coordinate. Do
    // not allocate a sign lane for every character in a text span.
    element={type:"int",coordinates:[{path:[],type:"int",bits:16,limbs:1,words:1,offset:0,codeUnit:true}],words:1};
  }
  physicalExtent(maxCount);
  if(payloadWords!==undefined){
    if(!compactExactInputType(type))_r13g1_fail("compact input requires variable-coordinate elements");
    const directoryWords=physicalExtent(2+2*(maxCount+1));
    return {type,kind:"sequence",element,maxCount,
      compact:{directoryWords,payloadWords:physicalExtent(payloadWords),...(variableHeader?{variableHeader:true}:{})},
      words:physicalExtent(directoryWords+payloadWords)};
  }
  return {type,kind:"sequence",element,maxCount,words:physicalExtent(2+maxCount*element.words)};
}
// Tight upper bound on the aggregate number of elements in a
// compact directory: every occupied row needs a two-word count.
// Binary search solves the monotone integer capacity inequality
// without multiplying independent maxima into a rectangular area.
export function compactAggregateCount(shape){
  if(!shape.compact||shape.element.kind!=="sequence"||!shape.element.element.coordinates)return;
  const width=BigInt(shape.element.element.words),length=BigInt(shape.element.maxCount),
    rows=BigInt(shape.maxCount),budget=BigInt(shape.compact.payloadWords);
  if(!length||!rows)return 0;
  let lo=0n,hi=rows*length;
  if(hi>budget/width)hi=budget/width;
  while(lo<hi){
    const mid=(lo+hi+1n)/2n,headers=(mid+length-1n)/length;
    if(mid*width+2n*headers<=budget)lo=mid;
    else hi=mid-1n;
  }
  return Number(lo);
}
export function exactRecordShape(type,children){
  let words=0;
  const fields=nativeRecordFields(type).map((f,i)=>{
    const shape=children[i],field={name:f.name,shape,offset:words};words=physicalExtent(words+shape.words);return field;
  });
  return {type,kind:"record",fields,words:Math.max(1,words)};
}
export function exactChoiceShape(type,children){
  const cases=nativeChoiceCases(type),tag=fixedExactShape("int",[magnitudeBits(cases.length-1)]).coordinates[0],
    tagSlot={...tag,maxTag:cases.length-1};
  // Inactive alternatives have no mathematical storage lifetime. All
  // alternatives borrow the same payload extent behind the exact tag.
  return {type,kind:"choice",tag:tagSlot,cases:cases.map((c,i)=>({name:c.name,shape:children[i],offset:tag.words})),
    words:physicalExtent(tag.words+children.reduce((n,s)=>Math.max(n,s.words),0))};
}
function checkSpec(spec,label){
  if(spec!==undefined&&typeof spec!=="number"&&(!spec||typeof spec!=="object"||Array.isArray(spec)))_r13g1_fail("invalid "+label+" capacity");
  if(typeof spec==="number"&&(!Number.isSafeInteger(spec)||spec<0))_r13g1_fail("invalid "+label+" capacity");
}
function shapeBuilder(type,bitSpec,countSpec,{defaultBits=64,defaultCount=64,rootSequenceBits=true,payloadWords,observed,selected}={}){
  checkSpec(bitSpec,"bit");checkSpec(countSpec,"length");checkSpec(payloadWords,"compact payload");
  const usedBits=new Set(),usedCounts=new Set(),usedPayloads=new Set(),
    pathMap=payloadWords&&typeof payloadWords==="object";
  const observeItems=(t,v)=>v===undefined?[]:t==="text"?v:nativeCollectionStorage(v);
  function setting(spec,path,used,otherwise){
    const key=path.join(".");used.add(key);
    return (typeof spec==="number"?spec:own(spec,key))??otherwise;
  }
  function walk(t,bp,cp,root=false,values){
    if(hasFixedCoordinates(t)){
      return fixedExactShape(t,coordinates(t).map(c=>setting(bitSpec,[...bp,...c.path],usedBits,defaultBits)));
    }
    const element=exactSequenceElement(t);
    if(element){
      const n=setting(countSpec,cp,usedCounts,defaultCount);
      const children=values&&function*(){for(const v of values())yield* observeItems(t,v);},
        child=t==="text"?fixedExactShape("int",[16]):walk(element,root&&rootSequenceBits?bp:[...bp,"$item"],[...cp,"$item"],false,children),
        key=cp.join(".");
      let budget=pathMap?own(payloadWords,key):root?payloadWords:undefined,variableHeader=!!pathMap;
      if(budget!==undefined)usedPayloads.add(key);
      if(values&&compactExactInputType(t)){
        let maxPayload=0;
        for(const v of values()){
          let sum=0;
          for(const item of observeItems(t,v))sum=physicalExtent(sum+exactValueExtent(child,item));
          maxPayload=Math.max(maxPayload,sum);
        }
        const directory=4+2*n,padded=2n+BigInt(n)*BigInt(child.words);
        // Charge the full directory maximum when comparing shapes.
        // A compact nested row uses only its actual directory words.
        if(directory+maxPayload<=2147483648&&(padded>2147483648n||
          4n*BigInt(directory+maxPayload)<=3n*padded)){
          budget=maxPayload;variableHeader=true;selected[key]=budget;
        }
      }
      return exactSequenceShape(t,child,n,budget,variableHeader);
    }
    const fields=nativeRecordFields(t);
    if(fields)return exactRecordShape(t,fields.map(f=>walk(f.type,[...bp,f.name],[...cp,f.name],false,
      values&&function*(){for(const v of values())yield v?.[f.name];})));
    const cases=nativeChoiceCases(t);
    if(cases){usedBits.add([...bp,"$tag"].join("."));return exactChoiceShape(t,cases.map(c=>walk(c.type,[...bp,"$case",c.name],[...cp,"$case",c.name],false,
      values&&function*(){for(const v of values())yield v?.tag===c.name?v.value:undefined;})));}
    _r13g1_fail("unsupported exact value "+t);
  }
  const result=walk(type,[],[],true,observed);
  for(const [spec,used,label] of [[bitSpec,usedBits,"bit"],[countSpec,usedCounts,"length"],[payloadWords,usedPayloads,"compact payload"]])
    if(spec&&typeof spec==="object"&&Object.keys(spec).some(k=>!used.has(k)))_r13g1_fail("unknown "+label+" capacity coordinate");
  return result;
}
export const exactArgumentShape=(type,bits,lengths,payloadWords)=>{
  if(typeof payloadWords==="number"&&!compactExactInputType(type))_r13g1_fail("unsupported compact input type");
  return shapeBuilder(type,bits,lengths,{payloadWords});
};
// Observe the complete hierarchy bottom-up. At each sequence path the
// maximum applies to that value, while the parent charges actual extents.
export function exactCompactPlan(type,bits,lengths,value){
  const selected=Object.create(null);
  const shape=shapeBuilder(type,bits,lengths,{observed:()=>[value],selected});
  const keys=Object.keys(selected);
  // Preserve the published v3 descriptor for simple one-level inputs.
  const legacy=keys.length===1&&keys[0]===""&&shape.element.kind==="sequence"&&shape.element.element.coordinates;
  return {shape,capacity:keys.length?(legacy?selected[""]:selected):undefined};
}
export function exactDirectoryWords(shape,count){
  return shape.compact.variableHeader?4+2*count:shape.compact.directoryWords;
}
export function exactValueExtent(shape,value){
  if(shape.kind!=="sequence")return shape.words;
  const items=value===undefined?[]:shape.type==="text"?value:nativeCollectionStorage(value);
  if(!shape.compact)return physicalExtent(2+items.length*shape.element.words);
  let words=exactDirectoryWords(shape,items.length);
  for(const item of items)words=physicalExtent(words+exactValueExtent(shape.element,item));
  return words;
}
// Observe aggregate actual payload independently of the rectangular
// upper bound. This also works when the padded product cannot fit
// the physical address domain at all.
export function exactCompactPayload(type,bits,lengths,value){
  if(!compactExactInputType(type))return;
  const shape=exactArgumentShape(type,bits,lengths,0),row=shape.element;
  let words=0;
  for(const item of nativeCollectionStorage(value)){
    words=physicalExtent(words+exactValueExtent(row,item));
  }
  return {words,directoryWords:shape.compact.directoryWords,
    paddedWords:2n+BigInt(shape.maxCount)*BigInt(row.words)};
}
export const emptyExactShape=type=>shapeBuilder(type,0,0,{defaultBits:0,defaultCount:0});
export function mergeExactShapes(type,shapes){
  if(!shapes.length)return emptyExactShape(type);
  if(shapes.some(s=>s.type!==type))_r13g1_fail("incompatible exact value shapes");
  const first=JSON.stringify(shapes[0]);
  if(shapes.every(s=>JSON.stringify(s)===first))return shapes[0];
  if(hasFixedCoordinates(type))return fixedExactShape(type,coordinates(type).map((c,i)=>shapes.reduce((b,s)=>Math.max(b,s.coordinates[i].bits),0)));
  if(exactSequenceElement(type))return exactSequenceShape(type,mergeExactShapes(exactSequenceElement(type),shapes.map(s=>s.element)),shapes.reduce((n,s)=>Math.max(n,s.maxCount),0));
  if(nativeRecordFields(type))return exactRecordShape(type,nativeRecordFields(type).map((f,i)=>mergeExactShapes(f.type,shapes.map(s=>s.fields[i].shape))));
  return exactChoiceShape(type,nativeChoiceCases(type).map((c,i)=>mergeExactShapes(c.type,shapes.map(s=>s.cases[i].shape))));
}
export function exactValueCapacities(type,value){
  const bits=Object.create(null),lengths=Object.create(null),max=(map,path,n)=>{
    const k=path.join(".");map[k]=Math.max(map[k]??0,n);
  };
  function visit(t,v,bp,cp,root=false){
    if(hasFixedCoordinates(t)){
      for(const c of coordinates(t))if(c.type==="int"&&c.maxTag===undefined)
        max(bits,[...bp,...c.path],magnitudeBits(v===undefined?0:typedRecordCoordinate(v,t,c.path)));
      return;
    }
    const element=exactSequenceElement(t);
    if(element){
      const n=v===undefined?0:t==="text"?v.length:nativeCollectionStorage(v).length;
      max(lengths,cp,n);
      if(t!=="text"){
        const b=root?bp:[...bp,"$item"],c=[...cp,"$item"];
        // Observe the empty type once so unselected shapes have zero
        // capacities rather than inheriting arbitrary defaults.
        if(!n)visit(element,undefined,b,c);
        else for(const x of nativeCollectionStorage(v))visit(element,x,b,c);
      }
      return;
    }
    const fields=nativeRecordFields(t);
    if(fields){for(const f of fields)visit(f.type,v?.[f.name],[...bp,f.name],[...cp,f.name]);return;}
    for(const c of nativeChoiceCases(t))visit(c.type,v?.tag===c.name?v.value:undefined,[...bp,"$case",c.name],[...cp,"$case",c.name]);
  }
  visit(type,value,[],[],true);
  return {bits:scalar(type)?bits[""]??0:bits,lengths};
}
export function packExactValue(shape,value,offset,writeSlot,writeCount,name){
  if(shape.coordinates){
    for(const c of shape.coordinates)writeSlot(c,offset+c.offset,typedRecordCoordinate(value,shape.type,c.path),name+"."+c.path.join("."));
  }else if(shape.kind==="sequence"){
    const items=shape.type==="text"?value:nativeCollectionStorage(value);
    if(items.length>shape.maxCount)throw new ExactArenaCapacityError("GS exact layout: argument exceeds physical collection capacity: "+name);
    writeCount(offset,items.length);
    if(shape.compact){
      const directoryWords=exactDirectoryWords(shape,items.length),{payloadWords}=shape.compact,row=shape.element;
      let used=0,i=0;
      writeCount(offset+2,0);
      for(const item of items){
        const extent=exactValueExtent(row,item);
        if(used+extent>payloadWords)throw new ExactArenaCapacityError("GS exact layout: argument exceeds compact payload capacity: "+name);
        packExactValue(row,item,offset+directoryWords+used,writeSlot,writeCount,name);
        used+=extent;writeCount(offset+2+2*++i,used);
      }
      return;
    }
    if(shape.type==="text"){
      for(let i=0;i<items.length;i++)packExactValue(shape.element,BigInt(items.charCodeAt(i)),offset+2+i*shape.element.words,writeSlot,writeCount,name);
    }else{
      let i=0;for(const item of items)packExactValue(shape.element,item,offset+2+i++*shape.element.words,writeSlot,writeCount,name);
    }
  }else if(shape.kind==="record"){
    for(const f of shape.fields)packExactValue(f.shape,value[f.name],offset+f.offset,writeSlot,writeCount,name+"."+f.name);
  }else{
    const i=shape.cases.findIndex(c=>c.name===value.tag),c=shape.cases[i];
    if(!c)_r13g1_fail("invalid choice value");
    writeSlot(shape.tag,offset,BigInt(i),name+".$tag");
    packExactValue(c.shape,value.value,offset+c.offset,writeSlot,writeCount,name+"."+c.name);
  }
}
export function unpackExactValue(shape,offset,readSlot,readCount,available=shape.words,exact=false){
  function span(words){
    if(words>available||exact&&words!==available)_r13g1_fail("invalid compact result row extent");
  }
  if(shape.coordinates){
    if(available!==undefined)span(shape.words);
    const rows=new Map(shape.coordinates.map(c=>[pathKey(c.path),c]));
    const read=path=>{const c=rows.get(pathKey(path));return readSlot({...c,offset:offset+c.offset});};
    function construct(type,path){
      if(scalar(type))return read(path);
      const fields=nativeRecordFields(type);
      if(fields)return Object.freeze(Object.fromEntries(fields.map(f=>[f.name,construct(f.type,[...path,f.name])])));
      const tag=read([...path,"$tag"]),c=nativeChoiceCases(type)?.[Number(tag)];
      if(tag<0n||!c)_r13g1_fail("invalid packed choice result tag");
      return variant(type,c.name,construct(c.type,[...path,"$case",c.name]));
    }
    return construct(shape.type,[]);
  }
  if(shape.kind==="sequence"){
    if(available<2)_r13g1_fail("invalid compact result row extent");
    const n=readCount(offset);
    if(n>shape.maxCount)_r13g1_fail("invalid packed result count");
    let values;
    if(shape.compact){
      const directoryWords=exactDirectoryWords(shape,n),{payloadWords}=shape.compact,row=shape.element;
      if(directoryWords>available)_r13g1_fail("invalid compact result directory");
      let start=readCount(offset+2);if(start!==0)_r13g1_fail("invalid compact result directory");
      const final=readCount(offset+2+2*n);
      if(final>payloadWords)_r13g1_fail("invalid compact result span");
      span(directoryWords+final);
      values=[];
      for(let i=0;i<n;i++){
        const end=readCount(offset+2+2*(i+1)),a=offset+directoryWords+start;
        if(end<start||end>final)_r13g1_fail("invalid compact result span");
        values.push(unpackExactValue(row,a,readSlot,readCount,end-start,true));start=end;
      }
    }else{
      span(2+n*shape.element.words);
      values=Array.from({length:n},(_,i)=>unpackExactValue(shape.element,offset+2+i*shape.element.words,readSlot,readCount));
    }
    if(shape.type==="text"){
      const chunks=[];for(let i=0;i<n;i+=4096)chunks.push(String.fromCharCode(...values.slice(i,i+4096).map(Number)));
      return chunks.join("");
    }
    return nativeSequenceValue(shape.type,values);
  }
  span(shape.words);
  if(shape.kind==="record")return Object.freeze(Object.fromEntries(shape.fields.map(f=>[f.name,unpackExactValue(f.shape,offset+f.offset,readSlot,readCount)])));
  const tag=readSlot({...shape.tag,offset}),c=shape.cases[Number(tag)];
  if(tag<0n||!c)_r13g1_fail("invalid packed choice result tag");
  return variant(shape.type,c.name,unpackExactValue(c.shape,offset+c.offset,readSlot,readCount));
}

// --- merged from src/native-value-coordinates.mjs (R10) ---
const _vcFail=m=>{throw new Error("GS record buffer: "+m);};

// Physical coordinates are derived from the canonical named product.
// The existing layout remains the sole authority for storage widths.
export function typedRecordCoordinate(value,type,path){
  let at=0;
  while(at<path.length){
    const key=path[at++];
    if(key==="$tag")return BigInt(nativeChoiceCases(type).findIndex(f=>f.name===value.tag));
    if(key==="$case"){
      const tag=path[at++],payload=nativeChoiceCases(type).find(f=>f.name===tag);
      if(value.tag!==tag)return undefined;
      type=payload.type;value=value.value;continue;
    }
    if(key==="$offset"||key==="$length")return value;
    const field=nativeRecordFields(type)?.find(f=>f.name===key);
    if(!field)_vcFail("invalid packed field path");
    value=value[key];type=field.type;
  }
  return value;
}
export function typedRecordCoordinates(type,path=[]){
  if(type==="int"||type==="bool")return [{path,type}];
  if(type==="text"||nativeSequenceElementType(type))return [
    {path:[...path,"$offset"],type:"int",spanType:type,spanRole:"offset"},
    {path:[...path,"$length"],type:"int",spanType:type,spanRole:"length"}
  ];
  const cases=nativeChoiceCases(type);
  if(cases){
    const rows=cases.map(f=>typedRecordCoordinates(f.type,[...path,"$case",f.name]));
    if(rows.every(Boolean))return [{path:[...path,"$tag"],type:"int",maxTag:cases.length-1},...rows.flat()];
    return;
  }
  const fields=nativeRecordFields(type);
  if(!fields)return;
  const rows=fields.map(f=>typedRecordCoordinates(f.type,[...path,f.name]));
  if(rows.every(Boolean))return rows.flat();
}

// --- Merged from src/native-record-buffer.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Direct SysV x86-64 projection of the typed record instruction plan.
// No WASM module or external compiler is involved in instruction selection.
// The private ABI is (region pointer, byte length, uint64 argument vector)
// -> {uint64 value, uint64 status}, returned in RAX/RDX.
const _r13g2_I32=0x7f,_r13g2_I64=0x7e,F64=0x7c,_r13g2_VOID=0x40,_r13g2_SAFE=9007199254740991n;
const _r13g2_fail=m=>{throw Error("GS record machine: "+m);};
function reader(bytes){
  let at=0;
  const take=()=>{if(at>=bytes.length)_r13g2_fail("truncated instruction plan");return bytes[at++];};
  function number(signed=false,bits=32){
    let value=0n,shift=0n,b;
    do{
      b=take();if(!Number.isInteger(b)||b<0||b>255||shift>=BigInt(bits+7))_r13g2_fail("invalid immediate");
      value|=BigInt(b&127)<<shift;shift+=7n;
    }while(b&128);
    if(signed&&(b&64))value-=1n<<shift;
    if(signed)return BigInt.asIntN(bits,value);
    if(value>0xffffffffn)_r13g2_fail("unsigned immediate overflow");return Number(value);
  }
  return {take,u:()=>number(),s:bits=>number(true,bits),done:()=>at===bytes.length};
}
function signature(bytes){
  const r=reader(bytes);
  if(r.take()!==0x60)_r13g2_fail("invalid function type");
  const args=Array.from({length:r.u()},()=>r.take()),count=r.u(),result=r.take();
  if(count!==1||!r.done()||![...args,result].every(t=>t===_r13g2_I32||t===_r13g2_I64))_r13g2_fail("unsupported function type");
  return {args,result};
}
function assembler(){
  const bytes=[],labels=new Map(),fixups=[];
  const emit=(...xs)=>bytes.push(...xs);
  const label=()=>Symbol();
  function mark(id){if(labels.has(id))_r13g2_fail("duplicate machine label");labels.set(id,bytes.length);}
  function relative(prefix,id){emit(...prefix);fixups.push({at:bytes.length,id});emit(0,0,0,0);}
  function patch32(at,n){
    if(!Number.isSafeInteger(n)||n< -2147483648||n>2147483647)_r13g2_fail("machine displacement overflow");
    bytes.splice(at,4,...imm(n,4));
  }
  function finish(){
    for(const f of fixups){if(!labels.has(f.id))_r13g2_fail("unresolved machine label");patch32(f.at,labels.get(f.id)-f.at-4);}
    return Uint8Array.from(bytes);
  }
  return {bytes,emit,label,mark,patch32,relative,finish,offset:id=>labels.get(id)};
}
// RAX/RCX/RDX are scratch; RDI and RSI keep the caller-owned region.
// All frame slots are eight-byte words, including normalized i32 values.
function memoryOperand(reg,base,displacement,index){
  if(displacement<0||displacement>2147483647)_r13g2_fail("invalid frame displacement");
  const sib=base===4||index!==undefined,mode=displacement===0&&base!==5?0:displacement<=127?1:2;
  return [(mode<<6)|((reg&7)<<3)|(sib?4:base),...(sib?[(index===undefined?4:index)<<3|base]:[]),
    ...imm(displacement,mode===0?0:mode===1?1:4)];
}
const compareCodes=[0x94,0x95,0x9c,0x92,0x9f,0x97,0x9e,0x96,0x9d,0x93];

export function compileRecordMachine(functions,entrypoints,{registerAllocation=true,admittedFields}={}){
  const sig=functions.map(f=>signature(f.type)),a=assembler(),
    {emit:output,label,mark:bindLabel,relative:link}=a;
  const starts=functions.map(()=>label()),frames=[],calls=functions.map(()=>new Set()),
    exported=new Set(entrypoints.map(e=>e.index)),argumentRegisters=[2,1,8,9,10,11],
    sharedProjections=new Map(),vectorContext=functions.some(f=>f.projection?.context==="vector-lanes-v1"),
    vectorProbe=vectorContext?nativeVectorContextProbe():undefined;
  // The external vector ABI stays stable. Closed internal calls use
  // machine registers when their entire argument tuple fits.
  const registerABI=sig.map((s,i)=>registerAllocation&&!exported.has(i)&&!functions[i].projection&&s.args.length<=argumentRegisters.length);
  let checkedAccesses=0,admittedAccesses=0,branches=0;
  const traffic={logicalSlots:0,registerSlots:0,spilledSlots:0,peakRegisters:0,
    stackReads:0,stackWrites:0,registerMoves:0,elidedStores:0,forwardedReads:0,argumentCopies:0,
    registerCalls:0,vectorCalls:0,parallelCycles:0};
  function move(dst,src){
    if(dst===src)return;
    output(0x48|(src>=8?4:0)|(dst>=8?1:0),0x89,0xc0|((src&7)<<3)|(dst&7));
    traffic.registerMoves++;
  }
  const physicalRead=(reg,slot)=>{output(0x48|(reg>=8?4:0),0x8b,...memoryOperand(reg,4,slot*8));traffic.stackReads++;};
  const physicalWrite=(reg,slot)=>{output(0x48|(reg>=8?4:0),0x89,...memoryOperand(reg,4,slot*8));traffic.stackWrites++;};
  const physicalLea=(reg,slot)=>output(0x48|(reg>=8?4:0),0x8d,...memoryOperand(reg,4,slot*8));
  for(let fi=0;fi<functions.length;fi++){
    const r=reader(functions[fi].body),s=sig[fi],locals=s.args.slice(),stack=[],control=[],actions=[];
    for(let count=r.u();count;count--){
      const n=r.u(),type=r.take();
      if(type!==_r13g2_I32&&type!==_r13g2_I64||n>1000000)_r13g2_fail("invalid local declaration");
      for(let i=0;i<n;i++)locals.push(type);
    }
    // Record the target's control-flow and logical storage effects
    // before deciding physical locations. The same actions preserve the
    // baseline stack-only projection when allocation is disabled.
    const weight=()=>Math.min(64,8**control.filter(f=>f.kind==="loop").length);
    const emit=(...bytes)=>actions.push({kind:"raw",bytes});
    const mark=id=>actions.push({kind:"label",id});
    const jmp=id=>{actions.push({kind:"jump",id,prefix:[0xe9]});branches++;};
    const jcc=(cc,id)=>{actions.push({kind:"jump",id,prefix:[0x0f,cc],conditional:true});branches++;};
    const mov=(dst,src)=>emit(0x48,0x89,0xc0|(src<<3)|dst);
    const constant=(n,w=64,reg=0)=>emit(...(w===64?[0x48]:[]),0xb8+reg,...imm(n,w/8));
    const readSlot=(reg,slot)=>actions.push({kind:"read",reg,slot,reads:[slot],weight:weight()});
    const writeSlot=(reg,slot)=>actions.push({kind:"write",reg,slot,writes:[slot],weight:weight()});
    const test=()=>emit(0x85,0xc0);
    const setcc=cc=>emit(0x0f,cc,0xc0,0x0f,0xb6,0xc0);
    const trap=label(),exit=label();let high=0,finished=false;
    // All incoming arguments are simultaneous definitions. Their
    // physical transfer is generated after the interference analysis.
    actions.push({kind:"arguments",writes:s.args.map((_,i)=>i)});
    if(locals.length>s.args.length){emit(0x31,0xc0);for(let i=s.args.length;i<locals.length;i++)writeSlot(0,i);}
    const slot=i=>locals.length+i;
    function push(type){writeSlot(0,slot(stack.length));stack.push(type);high=Math.max(high,stack.length);}
    function pop(type,reg=0){
      const got=stack.pop();
      if(got===undefined||type!==undefined&&type!==got)_r13g2_fail("typed operand stack mismatch");
      readSlot(reg,slot(stack.length));return got;
    }
    function expect(frame){
      const wanted=frame.result===_r13g2_VOID?frame.input:[...frame.input,frame.result];
      if(stack.length!==wanted.length||stack.some((t,i)=>t!==wanted[i]))_r13g2_fail("control result stack mismatch");
    }
    function destination(depth){
      const f=control[control.length-1-depth];
      if(!f||f.result!==_r13g2_VOID||stack.length!==f.input.length||stack.some((t,i)=>t!==f.input[i]))
        _r13g2_fail("invalid typed branch target");
      return f.kind==="loop"?f.start:f.end;
    }
    function boundAddress(offset,bytes,admitted){
      // Even the direct machine projection checks the effective byte
      // extent against the supplied region. The shared layout proof
      // ensures this is redundant for admitted mathematical values.
      if(offset){constant(offset,32,2);emit(0x48,0x01,0xd0);}
      if(admitted){admittedAccesses++;return;}
      mov(2,0);emit(0x48,0x83,0xc2,bytes,0x48,0x39,0xf2);jcc(0x87,trap);checkedAccesses++;
    }
    while(!r.done()){
      let op=r.take(),admitted;
      if(op&&typeof op==="object"&&op.admittedField){
        admitted=op.admittedField;
        if(!admittedFields?.some(f=>f.offset===admitted.offset&&f.bytes===admitted.bytes))
          _r13g2_fail("missing field address evidence");
        op=r.take();
        if(![0x2d,0x2f,0x28,0x29,0x2b,0x3a,0x3b,0x36,0x37,0x39].includes(op))
          _r13g2_fail("field admission does not precede a memory operation");
      }
      if(op&&typeof op==="object"){
        if(op.regionBytes===true){mov(0,6);push(_r13g2_I64);continue;}
        const target=op.target,callee=sig[target],n=callee?.args.length;
        if(!callee||target>=fi||stack.length<n||callee.args.some((t,i)=>t!==stack[stack.length-n+i]))
          _r13g2_fail("invalid call dependency or signature");
        calls[fi].add(target);stack.length-=n;
        actions.push({kind:"call",target,reads:Array.from({length:n},(_,i)=>slot(stack.length+i)),
          call:true,weight:weight()});
        emit(0x48,0x85,0xd2);jcc(0x85,trap);push(callee.result);continue;
      }
      if(op===0x20||op===0x21||op===0x22){
        const i=r.u(),t=locals[i];if(t===undefined)_r13g2_fail("invalid local");
        if(op===0x20){readSlot(0,i);push(t);}
        else{pop(t);writeSlot(0,i);if(op===0x22)push(t);}
        continue;
      }
      if(op===0x41||op===0x42){constant(r.s(op===0x41?32:64),op===0x41?32:64);push(op===0x41?I32:_r13g2_I64);continue;}
      if(op===0x1a){pop();continue;}
      if(op===0x02||op===0x03||op===0x04){
        const result=r.take();if(![_r13g2_VOID,_r13g2_I32,_r13g2_I64].includes(result)||op!==0x04&&result!==_r13g2_VOID)_r13g2_fail("unsupported control type");
        const kind=op===0x02?"block":op===0x03?"loop":"if",f={kind,result,end:label(),start:label()};
        if(kind==="if"){pop(_r13g2_I32);test();jcc(0x84,f.start);}
        f.input=stack.slice();control.push(f);if(kind==="loop")mark(f.start);continue;
      }
      if(op===0x05){
        const f=control.at(-1);if(!f||f.kind!=="if"||f.elseSeen)_r13g2_fail("unexpected else");
        expect(f);jmp(f.end);mark(f.start);stack.splice(0,stack.length,...f.input);f.elseSeen=true;continue;
      }
      if(op===0x0b){
        if(control.length){
          const f=control.pop();expect(f);
          if(f.kind==="if"&&!f.elseSeen){if(f.result!==_r13g2_VOID)_r13g2_fail("missing result branch");mark(f.start);}
          mark(f.end);continue;
        }
        if(stack.length!==1||stack[0]!==s.result||!r.done())_r13g2_fail("invalid function result");
        pop(s.result);emit(0x31,0xd2);jmp(exit);finished=true;break;
      }
      if(op===0x0c||op===0x0d){
        const depth=r.u();
        if(op===0x0d){pop(_r13g2_I32);test();jcc(0x85,destination(depth));}
        else jmp(destination(depth));continue;
      }
      if(op===0x00){jmp(trap);continue;}
      if([0x2d,0x2f,0x28,0x29,0x2b,0x3a,0x3b,0x36,0x37,0x39].includes(op)){
        const alignment=r.u(),offset=r.u(),store=op>=0x36,
          width=op===0x2d||op===0x3a?1:op===0x2f||op===0x3b?2:op===0x28||op===0x36?4:8,
          type=op===0x29||op===0x37?I64:width===8?F64:_r13g2_I32;
        if(alignment>Math.log2(width))_r13g2_fail("invalid physical alignment");
        if(store)pop(type,1);
        if(admitted&&(admitted.offset!==offset||admitted.bytes!==width))_r13g2_fail("field admission extent mismatch");
        pop(_r13g2_I32);boundAddress(offset,width,admitted);
        const mem=memoryOperand(store?1:0,7,0,0);
        if(store)emit(...(width===8?[0x48]:width===2?[0x66]:[]),width===1?0x88:0x89,...mem);
        else{emit(...(width===8?[0x48]:width<=2?[0x0f]:[]),width===1?0xb6:width===2?0xb7:0x8b,...mem);push(type);}
        continue;
      }
      if(op===0x45){pop(_r13g2_I32);test();setcc(0x94);push(_r13g2_I32);continue;}
      if(op===0x50){pop(_r13g2_I64);emit(0x48,0x85,0xc0);setcc(0x94);push(_r13g2_I32);continue;}
      if(op>=0x46&&op<=0x4f||op>=0x51&&op<=0x5a){
        const wide=op>=0x51,t=wide?I64:_r13g2_I32;pop(t,1);pop(t);
        emit(...(wide?[0x48]:[]),0x39,0xc8);setcc(compareCodes[op-(wide?0x51:0x46)]);push(_r13g2_I32);continue;
      }
      if([0x73,0x74,0x76,0x77,0x78].includes(op)){
        pop(_r13g2_I32,1);pop(_r13g2_I32);
        // EAX is the word, CL the count (x86 masks it to five bits).
        if(op===0x73)emit(0x31,0xc8);
        else emit(0xd3,{0x74:0xe0,0x76:0xe8,0x77:0xc0,0x78:0xc8}[op]);
        push(_r13g2_I32);continue;
      }
      if([0x73,0x74,0x76,0x77,0x78].includes(op)){
        pop(_r13g2_I32,1);pop(_r13g2_I32);
        // EAX is the word, CL the count (x86 masks it to five bits).
        if(op===0x73)emit(0x31,0xc8);
        else emit(0xd3,{0x74:0xe0,0x76:0xe8,0x77:0xc0,0x78:0xc8}[op]);
        push(_r13g2_I32);continue;
      }
      if([0x6a,0x6b,0x6c,0x71,0x72,0x7c,0x7d,0x7e].includes(op)){
        const wide=op>=0x7c,t=wide?I64:_r13g2_I32;pop(t,1);pop(t);
        emit(...(wide?[0x48]:[]),...([0x6c,0x7e].includes(op)?[0x0f,0xaf,0xc1]:
          [[0x6a,0x7c].includes(op)?0x01:[0x6b,0x7d].includes(op)?0x29:op===0x71?0x21:0x09,0xc8]));
        push(t);continue;
      }
      if([0x6d,0x6f,0x7f,0x81].includes(op)){
        const wide=op>=0x7f,t=wide?I64:_r13g2_I32;pop(t,1);pop(t);
        emit(...(wide?[0x48]:[]),0x85,0xc9);jcc(0x84,trap);
        emit(...(wide?[0x48]:[]),0x99,...(wide?[0x48]:[]),0xf7,0xf9);
        if(op===0x6f||op===0x81)emit(...(wide?[0x48]:[]),0x89,0xd0);
        push(t);continue;
      }
      if(op===0x1b){
        pop(_r13g2_I32,1);const t=stack[stack.length-1];
        if(t!==_r13g2_I32&&t!==_r13g2_I64)_r13g2_fail("unsupported select type "+t);
        pop(t,2);pop(t,0);
        emit(0x85,0xc9,...(t===_r13g2_I64?[0x48]:[]),0x0f,0x44,0xc2);
        push(t);continue;
      }
      if([0x83,0x84,0x86,0x88,0x89].includes(op)){
        pop(_r13g2_I64,1);pop(_r13g2_I64);
        if(op===0x83)emit(0x48,0x21,0xc8);
        else if(op===0x84)emit(0x48,0x09,0xc8);
        else emit(0x48,0xd3,{0x86:0xe0,0x88:0xe8,0x89:0xc0}[op]);
        push(_r13g2_I64);continue;
      }
      if(op===0xa7||op===0xac||op===0xad){
        pop(op===0xa7?I64:_r13g2_I32);
        emit(...(op===0xac?[0x48,0x63,0xc0]:[0x89,0xc0]));push(op===0xa7?I32:_r13g2_I64);continue;
      }
      if(op===0xb1){
        pop(F64);
        // Exact nonnegative binary64 field values are part of the
        // admitted representation; reject negative/overflowing words.
        emit(0x66,0x48,0x0f,0x6e,0xc0,0xf2,0x48,0x0f,0x2c,0xc0);
        constant(_r13g2_SAFE,64,1);emit(0x48,0x39,0xc8);jcc(0x87,trap);push(_r13g2_I64);continue;
      }
      if(op===0xb8||op===0xba){
        pop(op===0xb8?I32:_r13g2_I64);
        emit(0xf2,0x48,0x0f,0x2a,0xc0,0x66,0x48,0x0f,0x7e,0xc0);push(F64);continue;
      }
      if(op===0xc2||op===0xc3){
        // Exact signed i128 fused multiply-add/sub with checked i64 narrowing.
        // Inputs on stack: a, b, c, d (d on top).
        const sD=slot(stack.length-1),tD=stack.pop();if(tD!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        const sC=slot(stack.length-1),tC=stack.pop();if(tC!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        const sB=slot(stack.length-1),tB=stack.pop();if(tB!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        const sA=slot(stack.length-1),tA=stack.pop();if(tA!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        actions.push({kind:"mul128_pair",mode:op===0xc2?"add":"sub",reads:[sA,sB,sC,sD],trap});
        push(_r13g2_I64);continue;
      }
      if(op===0xc4){
        // Exact signed i128 (a*b) / c with zero-divisor->0 and checked i64 narrowing.
        // Inputs on stack: a, b, c (c on top).
        const sC=slot(stack.length-1),tC=stack.pop();if(tC!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        const sB=slot(stack.length-1),tB=stack.pop();if(tB!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        const sA=slot(stack.length-1),tA=stack.pop();if(tA!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        actions.push({kind:"mul128_div",reads:[sA,sB,sC],trap});
        push(_r13g2_I64);continue;
      }
      if(op===0xc5){
        // Exact signed i128 (a*b + c) / d with zero-divisor->0 and checked i64 narrowing.
        // Inputs on stack: a, b, c, d (d on top).
        const sD=slot(stack.length-1),tD=stack.pop();if(tD!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        const sC=slot(stack.length-1),tC=stack.pop();if(tC!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        const sB=slot(stack.length-1),tB=stack.pop();if(tB!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        const sA=slot(stack.length-1),tA=stack.pop();if(tA!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        actions.push({kind:"mul128_add_div",reads:[sA,sB,sC,sD],trap});
        push(_r13g2_I64);continue;
      }
      if(op===0xc6||op===0xc7){
        // Checked signed i64 add/sub trapping cleanly on overflow.
        const sB=slot(stack.length-1),tB=stack.pop();if(tB!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        const sA=slot(stack.length-1),tA=stack.pop();if(tA!==_r13g2_I64)_r13g2_fail("typed operand stack mismatch");
        actions.push({kind:op===0xc6?"checked_add_i64":"checked_sub_i64",reads:[sA,sB],trap});
        push(_r13g2_I64);continue;
      }
      _r13g2_fail("unsupported typed instruction "+op);
    }
    if(!finished||control.length)_r13g2_fail("unterminated function");
    mark(trap);emit(0x31,0xc0,0xba,1,0,0,0);mark(exit);
    const labels=new Map(actions.flatMap((e,i)=>e.kind==="label"?[[e.id,i]]:[]));
    for(let i=0;i<actions.length;i++){
      const e=actions[i];
      if(e.kind==="jump")e.successors=e.conditional?[labels.get(e.id),i+1]:[labels.get(e.id)];
    }
    const slots=locals.length+high,allocation=machineControlStorage(actions,slots,{
      volatile:[8,9,10,11],preserved:vectorContext?[3,12,13,14]:[3,12,13,14,15],optimize:registerAllocation
    }),{locations,liveOut,bit,memorySlots,deadWrites}=allocation,
      entryContext=vectorContext&&exported.has(fi),saved=entryContext?[...allocation.saved,15]:allocation.saved;
    traffic.logicalSlots+=slots;traffic.registerSlots+=allocation.registerSlots;
    traffic.spilledSlots+=allocation.spilledSlots;
    traffic.peakRegisters=Math.max(traffic.peakRegisters,allocation.usedRegisters);
    let outgoing=0;
    for(const e of actions){
      if(e.kind==="mul128_pair")outgoing=Math.max(outgoing,2);
      if(e.kind==="mul128_div")outgoing=Math.max(outgoing,3);
      if(e.kind==="mul128_add_div")outgoing=Math.max(outgoing,3);
      if(e.kind==="call"&&!registerABI[e.target]){
        const args=e.reads.map(i=>locations[i]),first=args[0]?.slot;
        if(first!==undefined&&args.every((loc,i)=>loc.slot===first+i))e.vector=first;
        else outgoing=Math.max(outgoing,args.length);
      }
    }
    const saveBase=memorySlots,outBase=saveBase+saved.length;
    const frame=Math.ceil((8*(outBase+outgoing)+8)/16)*16-8;
    if(frame>2147483647)_r13g2_fail("machine frame overflow");
    const projection=functions[fi].projection;
    frames.push(Math.max(frame+(entryContext?16:0),projection?8+projection.stackBytes:0));
    bindLabel(starts[fi]);
    if(projection){
      if(s.args.length!==projection.parameterTypes.length||
        s.args.some((t,i)=>t!==projection.parameterTypes[i])||s.result!==projection.resultType||registerABI[fi]||
        projection.context==="vector-lanes-v1"&&exported.has(fi))
        _r13g2_fail("internal machine projection signature mismatch");
      const key=Buffer.from(projection.bytes).toString("hex");
      let shared=sharedProjections.get(key);
      if(!shared){shared={label:label(),bytes:projection.bytes,identity:projection.identity,uses:0,signatures:new Map()};sharedProjections.set(key,shared);}
      shared.uses++;shared.signatures.set(JSON.stringify(projection.identity.argumentReps),projection.identity.argumentReps);
      const scalar=label();
      link([0xe8],shared.label);output(0x48,0x85,0xd2);
      link([0x0f,0x85],scalar);output(0xc3);bindLabel(scalar);
    }
    output(0x48,0x81,0xec,...imm(frame,4));
    saved.forEach((reg,i)=>physicalWrite(reg,saveBase+i));
    if(entryContext)output(...vectorProbe);
    function fromLocation(reg,loc){
      if(!loc)_r13g2_fail("missing live location");
      if(loc.register!==undefined)move(reg,loc.register);else physicalRead(reg,loc.slot);
    }
    function load(reg,slot){fromLocation(reg,locations[slot]);}
    function transfer(pairs){
      traffic.parallelCycles+=machineParallelMoves(pairs,0,fromLocation);
    }
    function store(reg,slot){
      const loc=locations[slot];if(!loc)_r13g2_fail("missing written location");
      if(loc.register!==undefined)move(loc.register,reg);else physicalWrite(reg,loc.slot);
    }
    for(let i=0;i<actions.length;i++){
      const e=actions[i],next=actions[i+1];
      if(e.kind==="raw"){output(...e.bytes);continue;}
      if(e.kind==="label"){bindLabel(e.id);continue;}
      if(e.kind==="jump"){link(e.prefix,e.id);continue;}
      if(e.kind==="arguments"){
        const pairs=[];
        for(let j=0;j<s.args.length;j++){
          if(deadWrites[i]&bit(j)){traffic.elidedStores++;continue;}
          const loc=locations[j];
          if(registerABI[fi]){
            const src=argumentRegisters[j];
            // Spill destinations before touching any incoming register.
            if(loc.register===undefined)physicalWrite(src,loc.slot);
            else pairs.push({dst:loc.register,src:{register:src}});
          }else{
            const dst=loc.register??0,wide=s.args[j]===_r13g2_I64,
              prefix=(wide?8:0)|(dst>=8?4:0);
            output(...(prefix?[0x40|prefix]:[]),0x8b,...memoryOperand(dst,2,8*j));
            if(loc.register===undefined)physicalWrite(dst,loc.slot);
          }
        }
        transfer(pairs);continue;
      }
      if(e.kind==="read"){load(e.reg,e.slot);continue;}
      if(e.kind==="mul128_pair"){
        const [sA,sB,sC,sD]=e.reads;
        load(0,sA);load(1,sB);output(0x48,0xf7,0xe9);
        physicalWrite(0,outBase);physicalWrite(2,outBase+1);
        load(0,sC);load(1,sD);output(0x48,0xf7,0xe9);
        if(e.mode==="add"){
          output(0x48,0x03,...memoryOperand(0,4,outBase*8));
          output(0x48,0x13,...memoryOperand(2,4,(outBase+1)*8));
        }else{
          output(0x48,0x29,...memoryOperand(0,4,outBase*8));
          output(0x48,0x19,...memoryOperand(2,4,(outBase+1)*8));
          physicalRead(0,outBase);physicalRead(2,outBase+1);
        }
        output(0x48,0x89,0xc1,0x48,0xc1,0xf9,0x3f,0x48,0x39,0xca);
        link([0x0f,0x85],e.trap);
        continue;
      }
      if(e.kind==="mul128_div"||e.kind==="mul128_add_div"){
        const isAdd=e.kind==="mul128_add_div";
        const sA=e.reads[0],sB=e.reads[1],sC=isAdd?e.reads[2]:undefined,sD=isAdd?e.reads[3]:e.reads[2];
        const zeroDone=label(),nonzero=label();
        load(1,sD);
        output(0x48,0x85,0xc9);
        link([0x0f,0x85],nonzero);
        output(0x31,0xc0);
        link([0xe9],zeroDone);
        bindLabel(nonzero);
        physicalWrite(1,outBase+2);
        load(0,sA);load(1,sB);output(0x48,0xf7,0xe9);
        physicalWrite(0,outBase);physicalWrite(2,outBase+1);
        if(isAdd){
          load(0,sC);
          output(0x48,0x99);
          output(0x48,0x03,...memoryOperand(0,4,outBase*8));
          output(0x48,0x13,...memoryOperand(2,4,(outBase+1)*8));
          physicalWrite(0,outBase);physicalWrite(2,outBase+1);
        }
        output(0x48,0x85,0xd2,0x79,0x0a,0x48,0xf7,0xd8,0x48,0x83,0xd2,0x00,0x48,0xf7,0xda);
        output(0x48,0x0f,0xac,0xd0,0x3f,0x48,0xc1,0xea,0x3e,0x48,0x85,0xd2);
        link([0x0f,0x85],e.trap);
        physicalRead(1,outBase+2);
        output(0x48,0x85,0xc9,0x79,0x03,0x48,0xf7,0xd9,0x48,0x39,0xc8);
        link([0x0f,0x83],e.trap);
        physicalRead(0,outBase);physicalRead(2,outBase+1);physicalRead(1,outBase+2);
        output(0x48,0xf7,0xf9);
        bindLabel(zeroDone);
        continue;
      }
      if(e.kind==="checked_add_i64"||e.kind==="checked_sub_i64"){
        const [sA,sB]=e.reads;
        load(0,sA);load(1,sB);
        output(0x48,e.kind==="checked_add_i64"?0x01:0x29,0xc8);
        link([0x0f,0x80],e.trap);
        continue;
      }
      if(e.kind==="write"){
        if(registerAllocation&&next?.kind==="read"&&next.slot===e.slot){
          // The producer register still holds exactly the written value.
          // No intervening branch or effect can observe the virtual slot.
          if(liveOut[i+1]&bit(e.slot))store(e.reg,e.slot);else traffic.elidedStores++;
          move(next.reg,e.reg);traffic.forwardedReads++;i++;continue;
        }
        if(deadWrites[i]&bit(e.slot)){traffic.elidedStores++;continue;}
        store(e.reg,e.slot);continue;
      }
      if(e.kind==="call"){
        if(registerABI[e.target]){
          transfer(e.reads.map((slot,j)=>({dst:argumentRegisters[j],src:locations[slot]})));
          traffic.registerCalls++;
        }else{
          // A contiguous resident vector needs no copies. Otherwise use
          // a separate outgoing area so copying cannot clobber an arg.
          if(e.vector===undefined)for(let j=0;j<e.reads.length;j++){
            load(0,e.reads[j]);physicalWrite(0,outBase+j);traffic.argumentCopies++;
          }
          physicalLea(2,e.vector??outBase);traffic.vectorCalls++;
        }
        link([0xe8],starts[e.target]);continue;
      }
      _r13g2_fail("unknown machine storage action");
    }
    saved.forEach((reg,i)=>physicalRead(reg,saveBase+i));
    output(0x48,0x81,0xc4,...imm(frame,4),0xc3);
  }
  for(const projection of sharedProjections.values()){
    bindLabel(projection.label);output(...projection.bytes);
  }
  const bytes=a.finish(),stack=[];
  for(let i=0;i<functions.length;i++)stack.push(frames[i]+8+Math.max(0,...[...calls[i]].map(n=>stack[n])));
  return {bytes,entrypoints:Object.fromEntries(entrypoints.map(e=>[e.name,a.offset(starts[e.index])])),
    abi:"sysv-amd64-record-vector-v1",machine:{functions:functions.length,frameBytes:Math.max(0,...frames),
      stackBytes:Math.max(0,...entrypoints.map(e=>stack[e.index])),checkedAccesses,branches,
      registerAllocation,...traffic,
      ...(admittedFields?{admittedAccesses,memoryChecks:"admitted-flat-region"}:{}),
      ...(vectorContext?{vectorContext:"entry-probe-r15",vectorProbeBytes:vectorProbe.length}:{}),
      ...(sharedProjections.size?{internalProjections:[...sharedProjections.values()].map(p=>({...p.identity,uses:p.uses,
        specializations:[...p.signatures.values()]})),
        internalProjectionBytes:[...sharedProjections.values()].reduce((n,p)=>n+p.bytes.length,0)}:{})}};
}
