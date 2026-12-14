// Relocatable lowering of a canonical exclusive word-array kernel.
// The physical compiler establishes the affine address domains. The two
// projections below execute the same ordered SSA effects, with uint32
// arithmetic and caller-owned memory; they are not independent algorithms.
import {compileNativePhysical} from "./native-physical.mjs";
import {physicalAddressCell} from "./native-physical-address.mjs";

const fail=reason=>{throw new Error("GS physical buffer: "+reason);};
function uleb(n){
  if(!Number.isSafeInteger(n)||n<0)fail("invalid unsigned immediate");
  const bytes=[];do{const b=n%128;n=Math.floor(n/128);bytes.push(b+(n?128:0));}while(n);
  return bytes;
}
function sleb(n){
  n=Number(BigInt.asIntN(32,BigInt(n)));const bytes=[];
  for(;;){const b=n&127;n>>=7;const done=(n===0&&!(b&64))||(n===-1&&(b&64));
    bytes.push(b|(done?0:128));if(done)return bytes;}
}
const vec=xs=>[...uleb(xs.length),...xs.flat()];
const str=s=>vec([...Buffer.from(s,"utf8")].map(x=>[x]));
const section=(id,body)=>[id,...uleb(body.length),...body];
const constant=n=>[0x41,...sleb(n)];
const get=i=>[0x20,...uleb(i)],set=i=>[0x21,...uleb(i)];
const add=(a,b)=>[...a,...b,0x6a],mul=(a,b)=>[...a,...b,0x6c];

export function compileNativePhysicalBuffer(input){
  const model=compileNativePhysical(input);
  // This is a target projection for a single relocatable RAM region.
  // Other physical models retain the existing machine and interpreter targets.
  if(model.allocation||model.cells.length!==1||model.cells[0].mode!=="exclusive"||
    model.cells[0].kind!=="ram")fail("expected one exclusive RAM word region");
  const cell=model.cells[0],wordCount=cell.count??1,parameters=model.parameters,
    localBase=parameters.length+1,locals=new Map(parameters.map((name,i)=>[name,i]));
  const instructions=[],statements=[];
  let localCount=0;
  function bind(name){const i=localBase+localCount++;locals.set(name,i);return i;}
  function expression(e){
    if(e.op==="literal"){const n=BigInt.asUintN(32,BigInt(e.value));return {code:constant(n),source:String(n)};}
    if(e.op==="var"){if(!locals.has(e.name))fail("unknown binding");return {code:get(locals.get(e.name)),source:e.name};}
    const args=e.args.map(expression),[a,b]=args;
    if(e.op==="neg")return {code:[...constant(0),...a.code,0x6b],source:"(-"+a.source+")>>>0"};
    if(e.op==="mul")return {code:mul(a.code,b.code),source:"Math.imul("+a.source+","+b.source+")>>>0"};
    if(e.op==="add"||e.op==="sub")return {code:[...a.code,...b.code,e.op==="add"?0x6a:0x6b],
      source:"(("+a.source+")"+(e.op==="add"?"+":"-")+"("+b.source+"))>>>0"};
    fail("unsupported word expression "+e.op);
  }
  function address(a){
    if(physicalAddressCell(model,a)!==cell)fail("address outside selected region");
    const offset=BigInt(typeof a==="number"?a:a.constant)-BigInt(cell.address),
      coefficients=typeof a==="number"?parameters.map(()=>0n):a.coefficients.map(BigInt);
    if(offset%4n||coefficients.some(c=>c%4n))fail("unaligned affine word address");
    let code=get(parameters.length);
    if(offset)code=add(code,constant(offset));
    const terms=[String(offset/4n)];
    for(let i=0;i<coefficients.length;i++)if(coefficients[i]){
      code=add(code,mul(get(i),constant(coefficients[i])));
      terms.push("("+coefficients[i]/4n+")*"+parameters[i]);
    }
    return {code,source:terms.join("+")};
  }
  for(const s of model.steps){
    if(s.op==="let"){
      const v=expression(s.value);instructions.push(...v.code,...set(bind(s.bind)));
      statements.push("const "+s.bind+"="+v.source+";");
    }else if(s.op==="load"){
      const a=address(s.address);instructions.push(...a.code,0x28,2,0,...set(bind(s.bind)));
      statements.push("const "+s.bind+"=words["+a.source+"];");
    }else if(s.op==="store"){
      const a=address(s.address),v=expression(s.value);instructions.push(...a.code,...v.code,0x36,2,0);
      statements.push("words["+a.source+"]="+v.source+";");
    }else fail("unsupported physical effect "+s.op);
  }
  const result=expression(model.result);
  instructions.push(...result.code,0x0b);statements.push("return ("+result.source+")>>>0;");
  const type=[0x60,...vec(Array.from({length:parameters.length+1},()=>[0x7f])),...vec([[0x7f]])];
  const imports=[...str("env"),...str("memory"),0x02,0,0];
  const localDecl=localCount?vec([[...uleb(localCount),0x7f]]):[0];
  const body=[...localDecl,...instructions],bytes=Uint8Array.from([0,97,115,109,1,0,0,0,
    ...section(1,vec([type])),...section(2,vec([imports])),...section(3,vec([[0]])),
    ...section(7,vec([[...str("run"),0,0]])),...section(10,vec([[...uleb(body.length),...body]]))]);
  if(!WebAssembly.validate(bytes))fail("invalid generated WebAssembly");
  const source=[
    "// Generated from canonical GS physical IR. Regenerate from the GS source.",
    "export const semanticHash="+JSON.stringify(model.semanticHash)+";",
    "export const parameterLimits=Object.freeze("+JSON.stringify(model.parameterLimits??parameters.map(()=>2**32))+");",
    "export const wordCount="+wordCount+";",
    "export const wasmHex="+JSON.stringify(Buffer.from(bytes).toString("hex"))+";",
    "export function executeBuffer(words,"+parameters.join(",")+"){",
    ...statements.map(s=>"  "+s),"}",""
  ].join("\n");
  return {schema:"gs-code/native-physical-buffer-v1",semanticHash:model.semanticHash,wordCount,
    parameterLimits:model.parameterLimits,bytes,source};
}
export function emitNativePhysicalBufferModule(input){return compileNativePhysicalBuffer(input).source;}
