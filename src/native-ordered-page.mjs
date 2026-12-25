// Native bound on one borrowed packed leaf. The immutable sequence
// owns its physical data. The reusable workspace is bounded to a single
// page and is never a duplicate index. Both layouts share one GS source.
import {kernelHex as wideHex} from "../scripts/legacy-archive/generated/native-ordered-page.mjs";
import {kernelHex as narrowHex} from "../scripts/legacy-archive/generated/native-ordered-page-s32.mjs";
let memory;
const kernels=new Map();
export function nativeOrderedPageBound(values,needle,start,stride,n,upper){
  if(typeof needle!=="bigint"||needle< -9007199254740991n||needle>9007199254740991n||
    !Number.isInteger(n)||n<0||n>128||!Number.isInteger(start)||start<0||start>1||
    (stride!==1&&stride!==2)||values.length>128||(n>0&&start+stride*(n-1)>=values.length))
    return undefined;
  const narrow=values.kind==="s32";
  let kernel=kernels.get(narrow);
  if(!kernel){
    memory??=new WebAssembly.Memory({initial:1});
    const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(narrow?narrowHex:wideHex,"hex")),{env:{memory}}).exports.ordered_page_bound;
    kernel={run,arena:narrow?new Int32Array(memory.buffer,0,128):new BigInt64Array(memory.buffer,0,128)};
    kernels.set(narrow,kernel);
  }
  const {run,arena}=kernel;
  try{
    values.copyTo(arena);
    const rank=Number(run(values.length,0,needle,BigInt(start),BigInt(stride),BigInt(n),upper?1:0));
    if(!Number.isInteger(rank)||rank<0||rank>n)throw Error("Invalid native ordered page bound");
    return rank;
  }finally{arena.fill(narrow?0:0n,0,values.length);}
}
