// Exact integer GS over a uniquely owned, packed record region.
// Scalar reads see the original immutable value. For a state-producing
// expression, scalar operands are computed before changing its input;
// only the final collection is observable. This is an explicit physical
// projection, not a change to the unbounded mathematical language.
import {validateNativeProgram} from "./native-language.mjs";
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
const get=i=>[0x20,...unsigned(i)],set=i=>[0x21,...unsigned(i)];
const call=i=>[0x10,...unsigned(i)],i64=n=>[0x42,...signed(n)],i32=n=>[0x41,...signed(BigInt.asIntN(32,BigInt(n)))];
const min=xs=>xs.reduce((a,b)=>a<b?a:b),max=xs=>xs.reduce((a,b)=>a>b?a:b);
const interval=(code,lo,hi,type="int")=>{
  if(lo<MIN||hi>MAX)fail("integer expression exceeds exact i64 range");
  return {code,lo,hi,type};
};
const integer=(e)=>e?.op==="literal"&&e.type==="int"?BigInt(e.value):undefined;
const bool=code=>interval(code,0n,1n,"bool");
const fieldKinds=Object.freeze({
  u8:{bytes:1,load:[0x2d,0,0,0xad],store:[0x3a,0,0],convert:[0xa7],max:255n},
  u32:{bytes:4,load:[0x28,2,0,0xad],store:[0x36,2,0],convert:[0xa7],max:4294967295n},
  exact64:{bytes:8,load:[0x2b,3,0,0xb1],store:[0x39,3,0],convert:[0xba],max:SAFE}
});
function checkedLayout(fields){
  if(!Array.isArray(fields)||!fields.length)fail("empty record layout");
  const groups=new Map(),rows=fields.map(f=>{
    const k=fieldKinds[f.kind];
    if(!k||![f.base,f.stride,f.offset].every(n=>Number.isSafeInteger(n)&&n>=0)||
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
export function compileNativeRecordBuffer(input,{fields,entries,minimumRecords=0}={}){
  const program=validateNativeProgram(input),layout=checkedLayout(fields),stride=layout.fields.length;

  if(!Number.isSafeInteger(minimumRecords)||minimumRecords<0||minimumRecords>4294967295)fail("invalid minimum record count");
  // A step which ignores its index is an autonomous transition. Once an
  // identity branch is selected, all remaining iterations are identical.
  function dependsOn(root,name){
    const seen=new Set(),pending=[root];
    while(pending.length){const e=pending.pop();if(seen.has(e))continue;seen.add(e);
      if(e.op==="var"&&e.name===name)return true;for(const a of e.args??[])pending.push(a);}
    return false;
  }
  function inlineLeaf(root){
    // Inline small scalar accessors and leaf expressions, not a whole
    // dependency graph. This bounds expansion and preserves call sharing.
    let work=0;const pending=[root];
    while(pending.length){const e=pending.pop();
      if(++work>16||e.op==="call"||e.op==="iterate")return false;
      for(const a of e.args??[])pending.push(a);}
    return true;
  }
  const functions=program.functions,byName=new Map(functions.map((fn,i)=>[fn.name,{fn,index:i}]));
  const cache=new Map(),active=new Set();
  function compile(name){
    if(cache.has(name))return cache.get(name);
    if(active.has(name))fail("recursive physical projection");
    const target=byName.get(name);if(!target)fail("unknown record function "+name);
    const fn=target.fn;
    if(fn.requires.length||!["int","bool","ints"].includes(fn.resultType)||
      fn.parameters.some(p=>!["int","bool","ints"].includes(p.type))||
      fn.parameters.filter(p=>p.type==="ints").length>1||
      fn.resultType==="ints"&&!fn.parameters.some(p=>p.type==="ints"))
      fail("record projection requires total functions and one collection value");
    active.add(name);
    let env=new Map(),arrayName;
    const params=[I32];
    for(const p of fn.parameters){
      if(p.type==="ints"){arrayName=p.name;continue;}
      env.set(p.name,{index:params.length,type:p.type});params.push(p.type==="bool"?I32:I64);
    }
    const locals=[];
    const temp=type=>{const i=params.length+locals.length;locals.push(type);return i;};
    const array=e=>{
      if(e?.op!=="var"||e.name!==arrayName||e.type!=="ints")fail("old collection version escapes physical projection");
    };
    const address=(record,f)=>[
      ...get(0),...i32(f.base),0x6c,
      ...get(record),0xa7,...i32(f.stride),0x6c,0x6a,...i32(f.offset),0x6a
    ];
    // Unsigned comparison rejects negative record indices as well.
    const valid=record=>[...get(record),...get(0),0xad,0x54];
    function admitted(v){
      if(v.lo< -SAFE||v.hi>SAFE)fail("scalar invocation exceeds exact argument domain in "+name+": "+v.lo+".."+v.hi);
      return v;
    }
    function invoke(e,mutating){
      const callee=compile(e.callee),fn=byName.get(e.callee).fn;
      if(mutating!==(fn.resultType==="ints"))fail("invalid state invocation");
      if(e.args.length!==fn.parameters.length)fail("invalid invocation arity");
      if(!mutating&&inlineLeaf(fn.body)){
        const bindings=new Map(),before=[];let owned;
        for(let i=0;i<e.args.length;i++){
          const p=fn.parameters[i],a=e.args[i];
          if(p.type==="ints"){array(a);owned=p.name;continue;}
          const v=admitted(scalar(a)),local=temp(p.type==="bool"?I32:I64);
          before.push(...v.code,...set(local));bindings.set(p.name,{index:local,type:p.type,lo:v.lo,hi:v.hi});
        }
        const outer=env,outerArray=arrayName;
        env=bindings;arrayName=owned;
        try{const v=scalar(fn.body);return {...v,code:[...before,...v.code]};}
        finally{env=outer;arrayName=outerArray;}
      }
      const before=[],argumentsCode=[...get(0)];let base=[];
      for(let i=0;i<e.args.length;i++){
        const arg=e.args[i],p=fn.parameters[i];
        if(p.type==="ints"){
          if(mutating)base=state(arg);
          else array(arg);
        }else{
          const v=admitted(scalar(arg));
          if(mutating){
            const local=temp(p.type==="bool"?I32:I64);before.push(...v.code,...set(local));argumentsCode.push(...get(local));
          }else argumentsCode.push(...v.code);
        }
      }
      const code=[...before,...base,...argumentsCode,...call(byName.get(e.callee).index)];
      return mutating?[...code,0x1a]:interval(code,callee.range.lo,callee.range.hi,fn.resultType);
    }
    function iteration(e,mutating){
      const step=compile(e.callee),spec=byName.get(e.callee).fn,seed=e.args[1];
      if((seed.type==="ints")!==mutating||spec.resultType!==seed.type||(!mutating&&seed.type!=="int"))fail("unsupported recurrence state");
      const n=admitted(scalar(e.args[0])),limit=temp(I64),index=temp(I64),result=mutating?undefined:temp(I64);
      const before=[...n.code,...set(limit)],captures=[];
      let seedCode;
      if(mutating)seedCode=state(seed);
      else{const v=admitted(scalar(seed));seedCode=[...v.code,...set(result)];admitted(step.range);}
      for(let i=2;i<e.args.length;i++){
        const arg=e.args[i],p=spec.parameters[i];
        if(p.type==="ints"){
          if(mutating)fail("mutable recurrence captures an old collection version");
          array(arg);
        }else{
          const v=admitted(scalar(arg)),local=temp(p.type==="bool"?I32:I64);
          before.push(...v.code,...set(local));captures.push(...get(local));
        }
      }
      const autonomous=!dependsOn(spec.body,spec.parameters[1].name);
      const body=[...get(0),...(mutating?[]:get(result)),...get(index),...captures,...call(byName.get(e.callee).index)];
      if(mutating)body.push(...(autonomous?[0x45,0x0d,1]:[0x1a]));
      else if(autonomous){
        const previous=temp(I64);
        body.unshift(...get(result),...set(previous));
        body.push(...set(result),...get(result),...get(previous),0x51,0x0d,1);
      }else body.push(...set(result));
      const code=[...before,...seedCode,...i64(0),...set(index),0x02,VOID,0x03,VOID,
        ...get(index),...get(limit),0x59,0x0d,1,...body,
        ...get(index),...i64(1),0x7c,...set(index),0x0c,0,0x0b,0x0b];
      return mutating?code:interval([...code,...get(result)],-SAFE,SAFE);
    }
    function scalar(e){
      if(e.op==="literal"){
        if(e.type==="bool")return bool(i32(e.value?1:0));
        const n=integer(e);if(n===undefined)fail("unsupported literal");
        return interval(i64(n),n,n);
      }
      if(e.op==="var"){
        const p=env.get(e.name);if(!p)fail("non-scalar value in scalar expression");
        return p.type==="bool"?bool(get(p.index)):interval(get(p.index),p.lo??-SAFE,p.hi??SAFE);
      }
      if(e.op==="call")return invoke(e,false);
      if(e.op==="iterate")return iteration(e,false);
      if(e.op==="ints_len"){
        array(e.args[0]);
        return interval([...get(0),0xad,...i64(stride),0x7e],0n,4294967295n*BigInt(stride));
      }
      if(e.op==="ints_get"){
        array(e.args[0]);
        const {record,field}=fieldIndex(e.args[1],stride),v=scalar(record),f=layout.fields[field],fallback=scalar(e.args[2]),
          r=temp(I64);
        const fixedFallback=integer(e.args[2])!==undefined,d=fixedFallback?undefined:temp(I64);
        const before=[...v.code,...set(r),...(fixedFallback?[]:[...fallback.code,...set(d)])];
        if(v.lo>=0n&&v.hi<BigInt(minimumRecords))
          return interval([...before,...address(r,f),...f.load],0n,f.max);
        return interval([...before,...valid(r),0x04,I64,...address(r,f),...f.load,0x05,
          ...(fixedFallback?fallback.code:get(d)),0x0b],min([0n,fallback.lo]),max([f.max,fallback.hi]));
      }
      if(e.op==="if"){
        const c=scalar(e.args[0]),a=scalar(e.args[1]),b=scalar(e.args[2]);
        return interval([...c.code,0x04,e.type==="bool"?I32:I64,...a.code,0x05,...b.code,0x0b],
          min([a.lo,b.lo]),max([a.hi,b.hi]),e.type);
      }
      const a=scalar(e.args[0]),b=e.args[1]?scalar(e.args[1]):undefined;
      if(e.op==="neg")return interval([...i64(0),...a.code,0x7d],-a.hi,-a.lo);
      if(e.op==="not")return bool([...a.code,0x45]);
      if(e.op==="and"||e.op==="or")return bool([...a.code,0x04,I32,
        ...(e.op==="and"?b.code:i32(1)),0x05,...(e.op==="and"?i32(0):b.code),0x0b]);
      const code=[...a.code,...b.code];
      if(e.op==="add")return interval([...code,0x7c],a.lo+b.lo,a.hi+b.hi);
      if(e.op==="sub")return interval([...code,0x7d],a.lo-b.hi,a.hi-b.lo);
      if(e.op==="mul"){
        const p=[a.lo*b.lo,a.lo*b.hi,a.hi*b.lo,a.hi*b.hi];
        return interval([...code,0x7e],min(p),max(p));
      }
      const op=a.type==="bool"?{eq:0x46,ne:0x47}[e.op]:
        {eq:0x51,ne:0x52,lt:0x53,gt:0x55,lte:0x57,gte:0x59}[e.op];
      if(op!==undefined)return bool([...code,op]);
      fail("unsupported scalar operation "+e.op);
    }
    function state(e){
      if(e.op==="var"){array(e);return [];}
      if(e.op==="if")return [...scalar(e.args[0]).code,0x04,VOID,...state(e.args[1]),0x05,...state(e.args[2]),0x0b];
      if(e.op==="call")return invoke(e,true);
      if(e.op==="iterate")return iteration(e,true);
      if(e.op==="ints_set"){
        const {record,field}=fieldIndex(e.args[1],stride),f=layout.fields[field],r=temp(I64),v=temp(I64),value=scalar(e.args[2]);
        const check=value.lo>=0n&&value.hi<=f.max?[]:[...get(v),...i64(f.max),0x56,0x04,VOID,0x00,0x0b];
        // In the mathematical expression, base, index and value all
        // refer to the same original bindings, not a partly updated base.
        const index=scalar(record),certain=index.lo>=0n&&index.hi<BigInt(minimumRecords),
          store=[...check,...address(r,f),...get(v),...f.convert,...f.store];
        return [...index.code,...set(r),...value.code,...set(v),...state(e.args[0]),
          ...(certain?store:[...valid(r),0x04,VOID,...store,0x0b])];
      }
      fail("collection is not a linear update of the owned region");
    }
    // The internal state ABI returns zero only for a syntactically
    // selected identity path. One is conservative (possibly unchanged).
    function reported(e){
      if(e.op==="var"){array(e);return i32(0);}
      if(e.op==="if")return [...scalar(e.args[0]).code,0x04,I32,...reported(e.args[1]),0x05,...reported(e.args[2]),0x0b];
      return [...state(e),...i32(1)];
    }
    const result=fn.resultType==="ints"?{code:reported(fn.body)}:scalar(fn.body);
    const returns=[fn.resultType==="int"?I64:I32];
    // One declaration per local is canonical and handles mixed types.
    const body=[...vec(locals.map(t=>[1,t])),...result.code,0x0b];
    const compiled={type:[0x60,...vec(params.map(t=>[t])),...vec(returns.map(t=>[t]))],body,range:result};
    cache.set(name,compiled);active.delete(name);return compiled;
  }
  const targets=entries??functions.map(f=>f.name);
  for(const fn of functions)compile(fn.name);
  const compiled=functions.map(f=>cache.get(f.name));
  // Public numeric ABI checks precede any mutation. Internal calls are
  // range-checked at compile time, so the check is paid once per operation.
  const guard=code=>[...code,0x04,VOID,0x00,0x0b];
  const exports=targets.map((name,i)=>{
    const target=byName.get(name);if(!target)fail("unknown entry "+name);
    const fn=target.fn,original=cache.get(name),checks=[
      ...guard([...get(0),0xad,...i64(layout.recordBytes),0x7e,0x3f,0,0xad,...i64(65536),0x7e,0x56]),
      ...(minimumRecords?guard([...get(0),...i32(minimumRecords),0x49]):[])
    ];
    let param=1;
    for(const p of fn.parameters){
      if(p.type==="ints")continue;
      if(p.type==="bool")checks.push(...guard([...get(param),...i32(1),0x4b]));
      else checks.push(...guard([...get(param),...i64(-SAFE),0x53,...get(param),...i64(SAFE),0x55,0x72]));
      param++;
    }
    const body=[0,...checks,...Array.from({length:param},(_,j)=>get(j)).flat(),...call(target.index),0x0b];
    compiled.push({type:original.type,body});
    return [...str(name),0,...unsigned(functions.length+i)];
  });
  const imports=[...str("env"),...str("memory"),0x02,0,0];
  const bytes=Uint8Array.from([0,97,115,109,1,0,0,0,...sec(1,vec(compiled.map(c=>c.type))),
    ...sec(2,vec([imports])),...sec(3,vec(compiled.map((_,i)=>unsigned(i)))),...sec(7,vec(exports)),
    ...sec(10,vec(compiled.map(c=>[...unsigned(c.body.length),...c.body])))]);
  if(!WebAssembly.validate(bytes))fail("invalid generated record WebAssembly");
  return {schema:"gs-code/native-record-buffer-v1",semanticHash:program.semanticHash,recordBytes:layout.recordBytes,
    fields:fields.map(f=>({...f})),entries:targets.slice(),bytes};
}
