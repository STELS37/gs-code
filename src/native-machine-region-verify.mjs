// Independent refinement for the native read-only region calling convention.
// Pointer words are never mathematical scalar variables. Each decoded
// bounded read is an observation of an immutable source parameter.
import {createHash} from "node:crypto";
import {validateNativeProgram} from "./native-language.mjs";
import {composeNativeAdmittedCalls} from "./native-call-admission.mjs";
import {projectFixedNativeExpressions,projection} from "./native-fixed-projection.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
import {createNativeCertificate,verifyNativeCertificate} from "./native-proof.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {isNativeArithmeticRegion} from "./native-polynomial.mjs";
import {machineDomain,machinePolynomial,polynomialIdentity,machineResultRange,machineResultFits,MachineLoweringUnsupported} from "./native-machine-domain.mjs";
import {machineControlPlan,machineConditionalInterval} from "./native-machine-control.mjs";
import {decodeNativeMachine,verifyScalarControlRefinement} from "./native-machine-verify.mjs";

const fail=reason=>{throw new Error("GS native region refinement: "+reason);};
const target="x86_64-sysv",lo64=-(1n<<63n),hi64=(1n<<63n)-1n;
const literal=n=>({op:"literal",type:"int",value:String(n)});
const variable=name=>({op:"var",type:"int",name});
const bool=value=>({op:"literal",type:"bool",value});
const op=(name,args,type="int")=>({op:name,type,args});
const predicate=(name,a,b)=>op(name,[a,b],"bool");
const select=(condition,a,b)=>op("if",[condition,a,b],a.type);
const word=condition=>select(condition,literal(1),literal(0));
const bounded=(name,lo,hi)=>[predicate("gte",variable(name),literal(lo)),predicate("lte",variable(name),literal(hi))];

export function nativeRegionInputLayout(fn,{allowScalar=false}={}){
  const lanes=[],regions=[];
  for(const p of fn.parameters){
    if(p.type==="int"||p.type==="bool"){
      lanes.push({parameter:p.name,kind:p.type,name:"gs_lane_"+lanes.length});continue;
    }
    const kind=p.type==="ints"?"i64":p.type==="text"?"u16":undefined;
    if(!kind)fail("input needs a fixed scalar or top-level read-only region: "+p.type);
    const bytes=kind==="i64"?8:2,pointer="gs_lane_"+lanes.length,count="gs_lane_"+(lanes.length+1),
      maximumCount=Math.floor(0xffffffff/bytes);
    lanes.push({parameter:p.name,kind:"pointer",name:pointer},{parameter:p.name,kind:"count",name:count});
    regions.push({parameter:p.name,kind,bytes,pointer,count,maximumCount});
  }
  if(!allowScalar&&!regions.length||lanes.length>6)fail("read-only register ABI requires a region and at most six physical lanes");
  return {lanes,regions};
}

// Read identities are exact keys, not hash equality: polynomial indices
// use their complete canonical coefficient vector in a named basis.
// Other index expressions retain the canonical expression identity.
function indexKey(value){
  if(isNativeArithmeticRegion(value)){
    const names=new Set();
    mapNativeExpressionGraph([value],e=>{if(e.op==="var")names.add(e.name);return e;});
    const parameters=[...names].sort().map(name=>({name,type:"int"}));
    return JSON.stringify([parameters.map(p=>p.name),polynomialIdentity(machinePolynomial({parameters},[value])[0])]);
  }
  // Use a topological exact representation for non-polynomial indices.
  const rows=[],intern=new Map();
  const [root]=mapNativeExpressionGraph([value],(e,args)=>{
    const key=JSON.stringify([e.op,e.type,e.name??null,e.value??null,args??null]);
    if(!intern.has(key)){intern.set(key,rows.length);rows.push(key);}
    return intern.get(key);
  });
  return JSON.stringify([root,rows]);
}

export function verifyNativeRegionMachine(input,name,bytes,{allowScalar=false}={}){
  const program=validateNativeProgram(input),source=program.functions.find(f=>f.name===name);
  if(!source||source.resultType!=="int")fail("expected an integer result");
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>65536)fail("invalid byte stream");
  bytes=Buffer.from(bytes);
  const layout=nativeRegionInputLayout(source,{allowScalar}),parameters=[],requires=[],bindings=new Map(),
    regionByPointer=new Map(layout.regions.map(r=>[r.pointer,r])),byName=new Map(),
    reads=new Map(),equalities=new Map(),exactOperands=[],sourceReads=new Set(),decodedReads=new Set(),
    sourceEqualities=new Set(),decodedEqualities=new Set();
  let decoding=false;
  function add(name,lo,hi){
    if(byName.has(name))fail("duplicate coordinate");
    const p={name,type:"int"};byName.set(name,p);parameters.push(p);
    if(lo!==lo64||hi!==hi64)requires.push(...bounded(name,lo,hi));
    return variable(name);
  }
  for(const lane of layout.lanes){
    if(lane.kind==="pointer")continue;
    const region=layout.regions.find(r=>r.count===lane.name);
    const v=add(lane.name,lane.kind==="count"||lane.kind==="bool"?0n:lo64,
      region?BigInt(region.maximumCount):lane.kind==="bool"?1n:hi64);
    if(lane.kind==="int"||lane.kind==="bool")
      bindings.set(lane.parameter,projection(lane.kind,[lane.kind==="bool"?predicate("ne",v,literal(0)):v]));
  }
  function read(region,index,fallback){
    exactOperands.push(index);
    // A statically out-of-range index is never an external observation.
    if(index.op==="literal"&&index.type==="int"&&
      (BigInt(index.value)<0n||BigInt(index.value)>=BigInt(region.maximumCount)))return fallback;
    const key=JSON.stringify([region.pointer,indexKey(index)]);
    let value=reads.get(key);
    if(!value){
      value=add("gs_region_value_"+reads.size,region.kind==="u16"?0n:lo64,region.kind==="u16"?65535n:hi64);
      reads.set(key,value);
    }
    (decoding?decodedReads:sourceReads).add(key);
    const valid=op("and",[predicate("gte",index,literal(0)),predicate("lt",index,variable(region.count))],"bool");
    return select(valid,value,fallback);
  }
  // Exact immutable-region pair identity, not a hash or unchecked hint.
  // The free Boolean overapproximates cell contents; length/empty laws
  // are explicit. Correlations with separate cell reads are not assumed.
  function equality(a,b){
    if(a.kind!==b.kind)fail("inconsistent equality element width");
    if(a.pointer===b.pointer)return bool(true);
    const [x,y]=a.pointer<b.pointer?[a,b]:[b,a],key=JSON.stringify([x.pointer,y.pointer]);
    let value=equalities.get(key);
    if(!value){value=add("gs_region_equal_"+equalities.size,0n,1n);equalities.set(key,value);}
    (decoding?decodedEqualities:sourceEqualities).add(key);
    return op("and",[predicate("eq",variable(x.count),variable(y.count)),
      op("or",[predicate("eq",variable(x.count),literal(0)),predicate("ne",value,literal(0))],"bool")],"bool");
  }
  const equalExternal=(a,b)=>equality(a.sequence.region,b.sequence.region);
  for(const region of layout.regions){
    const length=variable(region.count),observe=(index,fallback)=>read(region,index,fallback);
    bindings.set(region.parameter,region.kind==="i64"?
      {type:"ints",sequence:{kind:"external",read:observe,equal:equalExternal,region},length,bound:BigInt(region.maximumCount)}:
      {type:"text",sequence:{kind:"external",read:observe,equal:equalExternal,region},length,bound:BigInt(region.maximumCount)});
  }
  const composed=composeNativeAdmittedCalls(program,name);
  if(composed.status!=="equivalent")fail("source call admission: "+composed.reason);
  const [result,...sourceRequires]=projectFixedNativeExpressions([composed.body,...composed.requires],bindings).map(v=>v.leaves[0]);
  requires.push(...sourceRequires);
  const typed=new WeakMap(),predicates=new WeakMap();
  function integer(v){
    if(v.type==="int")return v;
    if(typed.has(v))return typed.get(v);
    const out=v.op==="literal"?literal(BigInt.asIntN(64,BigInt(v.value))):
      v.op==="var"?variable(v.name):op(v.op,v.args.map(integer));
    typed.set(v,out);return out;
  }
  function boolean(v){
    if(predicates.has(v))return predicates.get(v);
    const x=integer(v);let out;
    if(x.op==="literal"&&["0","1"].includes(String(x.value)))out=bool(String(x.value)==="1");
    else if(x.op==="if"){
      const [c,a,b]=x.args;
      if(a.op==="literal"&&String(a.value)==="1"&&b.op==="literal"&&String(b.value)==="0")out=c;
      else out=op("if",[c,boolean(a),boolean(b)],"bool");
    }else fail("conditional consumer is not a normalized Boolean");
    predicates.set(v,out);return out;
  }
  function flagPredicate(flags,cc){
    if(flags.predicate){
      if(cc===0x94)return op("not",[flags.predicate],"bool");
      if(cc===0x95)return flags.predicate;
      fail("unsupported Boolean condition");
    }
    const kind=({148:"eq",149:"ne",156:"lt",157:"gte",158:"lte",159:"gt"})[cc];
    if(!kind)fail("unsupported comparison");
    const a=integer(flags.left),b=integer(flags.right);exactOperands.push(a,b);
    return predicate(kind,a,b);
  }
  decoding=true;
  const regionAccess={read({pointer,count,index,fallback,kind}){
    const region=pointer.op==="var"&&regionByPointer.get(pointer.name);
    if(!region||region.kind!==kind||count.op!=="var"||count.name!==region.count)
      fail("pointer and actual count are not the declared region pair");
    return read(region,integer(index),integer(fallback));
  },equal({left,leftCount,right,rightCount,kind}){
    const a=left.op==="var"&&regionByPointer.get(left.name),b=right.op==="var"&&regionByPointer.get(right.name);
    if(!a||!b||a.kind!==kind||b.kind!==kind||leftCount.op!=="var"||leftCount.name!==a.count||
       rightCount.op!=="var"||rightCount.name!==b.count)
      fail("equality pointers, counts and element widths are not declared region pairs");
    return word(equality(a,b));
  }};
  const decoded=decodeNativeMachine(bytes,{parameters:layout.lanes.map(l=>({name:l.name,type:"int"}))},64,"signed",{
    scalarControl:{integer,predicate:boolean,flagPredicate,word},regionAccess
  }),root=integer(decoded.root),fn={name:"gs_region_refinement",parameters,resultType:"int",requires,ensures:[],body:result};
  // No numerical use of an address is admitted: pointer coordinates
  // are excluded from the mathematical input space and cannot appear
  // even in an unused comparison or a memory index.
  mapNativeExpressionGraph([root,...exactOperands,...requires],e=>{
    if(e.op==="var"&&!byName.has(e.name))fail("non-value pointer used as scalar");
    return e;
  });
  const domain=machineDomain(fn,target),rangeCertificates=[];
  function exactRange(operand){
    const interval=machineConditionalInterval(operand,domain);
    if(interval&&machineResultFits(interval,64,"signed"))return interval;
    let range;
    try{range=isNativeArithmeticRegion(operand)?machineResultRange(fn,domain,machinePolynomial(fn,[operand])[0]):
      machineControlPlan({...fn,body:operand},target).range;}
    catch(e){if(!(e instanceof MachineLoweringUnsupported))throw e;}
    if(range&&machineResultFits(range,64,"signed"))return range;
    // A control-plan range is conservative. When an inactive arithmetic
    // branch widens its box, use the same portable exact certificate
    // checker as scalar refinement, not a truncated machine comparison.
    const name="gs_region_range",bounds=parameters.flatMap(p=>bounded(p.name,...domain.box.get(p.name))),
      obligation={schema:nativeGraphSchema,functions:[{name,parameters,resultType:"int",
        requires:[...requires,...bounds],body:operand,ensures:bounded("result",lo64,hi64)}]};
    const proof=createNativeCertificate(obligation,name,{timeoutMs:Infinity,maxWork:1000000});
    if(proof.status!=="proven")fail("index, comparison or result is not proved exact in signed 64 bits ("+proof.status+")");
    const receipt=verifyNativeCertificate(obligation,name,proof.certificate,{timeoutMs:Infinity,maxWork:200000});
    if(receipt.status!=="verified"||receipt.claim!=="proven")fail("range certificate is not established ("+receipt.status+": "+(receipt.reason??receipt.message??"unknown")+")");
    rangeCertificates.push(receipt.obligationHash);
    return [lo64,hi64];
  }
  for(const operand of new Set(exactOperands))exactRange(operand);
  // Prove the result range through the same interval-first admission
  // already used for indices and comparisons. Enumerating all source
  // decision paths is unnecessary when this conservative bound fits;
  // exactRange retains control-plan/certificate fallback when it does not.
  const sourcePlan={range:exactRange(result),decisions:[],leaves:[]};
  const checked=verifyScalarControlRefinement(fn,decoded,root,domain,target,sourcePlan);
  return {status:"verified",target,function:name,semanticHash:program.semanticHash,functionHash:source.semanticHash,
    codeHash:createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length,
    abi:{kind:"read-only-region-register-v1",...layout,wordResult:"signed-i64",
      premise:"Each region points to an immutable readable extent of actual count times element bytes; source requirements and scalar domains hold."},
    evidence:{method:"checked-bounded-region-observation-refinement-v1",sourceObservations:sourceReads.size,
      machineObservations:decodedReads.size,sourceEqualities:sourceEqualities.size,machineEqualities:decodedEqualities.size,
      instructions:checked.instructions,stackBytes:checked.stackBytes,
      range:checked.range.map(String),...(rangeCertificates.length?{rangeCertificates}:{}),...(checked.semanticRefutation?{semanticRefutation:checked.semanticRefutation}:{})}};
}
