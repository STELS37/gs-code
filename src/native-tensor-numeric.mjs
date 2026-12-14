// Shared numerical primitives for materialized, streaming and resident KV
// attention. All arithmetic follows the original ordered f32 contract.
const f=Math.fround;
const special=Object.freeze({"NaN":NaN,"Infinity":Infinity,"+Infinity":Infinity,"-Infinity":-Infinity,"-0":-0});
// Compare visible typed-array elements by their representation, not by
// JS numeric equality (which conflates signed zero and NaN payloads).
// Buffer views borrow the existing storage; no tensor payload is copied.
export function equalNativeTensorBits(a,b,aStart=0,bStart=0,count){
  if(!ArrayBuffer.isView(a)||!ArrayBuffer.isView(b)||!a.BYTES_PER_ELEMENT||
    a.BYTES_PER_ELEMENT!==b.BYTES_PER_ELEMENT)return false;
  if(count===undefined){if(a.length-aStart!==b.length-bStart)return false;count=a.length-aStart;}
  if(![aStart,bStart,count].every(Number.isSafeInteger)||aStart<0||bStart<0||count<0||
    aStart+count>a.length||bStart+count>b.length)return false;
  if(a===b&&aStart===bStart)return true;
  const width=a.BYTES_PER_ELEMENT,bytes=count*width;
  return Buffer.from(a.buffer,a.byteOffset+aStart*width,bytes).equals(
    Buffer.from(b.buffer,b.byteOffset+bStart*width,bytes));
}
export function decodeTensorNumber(x){
  if(typeof x==="number")return x;
  if(typeof x==="string"&&Object.hasOwn(special,x))return special[x];
  throw new Error("GS tensor: tensor elements must be numbers or explicit non-finite/signed-zero tags");
}
export function encodeTensorNumber(x){
  return Object.is(x,-0)?"-0":Number.isNaN(x)?"NaN":x===Infinity?"Infinity":x===-Infinity?"-Infinity":x;
}
export function softmaxTensorRow(a,start,out,dest,width){
  let max=-Infinity,total=0;
  for(let j=0;j<width;j++)max=Math.max(max,a[start+j]);
  for(let j=0;j<width;j++){
    const value=f(Math.exp(f(a[start+j]-max)));
    out[dest+j]=value;total=f(total+value);
  }
  for(let j=0;j<width;j++)out[dest+j]=f(out[dest+j]/total);
}
export function orderedTensorScores(q,k,row,d,n,count,scale){
  for(let j=0;j<n;j++){
    if(j>=count){row[j]=-Infinity;continue;}
    let sum=0;
    for(let t=0;t<d;t++)sum=f(sum+f(q[t]*k[j*d+t]));
    row[j]=f(sum*scale);
  }
}
// Accumulate into an existing output row, not a rounded sum of page sums.
// Thus splitting a sequence into pages never changes reduction order.
export function accumulateTensorWeightedRows(weights,v,out){
  const width=out.length;
  for(let t=0;t<weights.length;t++){
    const x=weights[t];
    for(let j=0;j<width;j++)out[j]=f(out[j]+f(x*v[t*width+j]));
  }
}

// Join physical row batches without copying adjacent views of the same
// allocation. The caller still owns each sequence boundary.
export function joinNativeTensorRows(parts){
  if(parts.length===1)return parts[0];
  const first=parts[0],length=parts.reduce((n,p)=>n+p.length,0);
  if(first instanceof Float32Array){
    let offset=first.byteOffset;
    if(parts.every(p=>{
      const adjacent=p instanceof Float32Array&&p.buffer===first.buffer&&p.byteOffset===offset;
      offset+=p.byteLength??0;return adjacent;
    }))return new Float32Array(first.buffer,first.byteOffset,length);
  }
  const out=new Float32Array(length);let at=0;
  for(const p of parts){out.set(p,at);at+=p.length;}return out;
}
