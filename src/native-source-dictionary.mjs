// Representation adapter for the GS dictionary arena. String interning
// establishes exact equality; priority and collision decisions execute
// in the same native GS kernel on every source-view entry path.
import {kernelHex} from "../scripts/legacy-archive/generated/native-source-dictionary.mjs";
let module,small;
const fail=message=>{throw Error("GS source view: "+message);};
function arena(words){
  const pages=Math.max(1,Math.ceil(words*4/65536));
  module??=new WebAssembly.Module(Buffer.from(kernelHex,"hex"));
  // Keep only a small reusable physical scratch region. Larger profiles
  // borrow a correctly sized arena that can be reclaimed after projection.
  if(pages===1&&small)return small;
  const memory=new WebAssembly.Memory({initial:pages}),run=new WebAssembly.Instance(module,{env:{memory}}).exports.source_dictionary_resolve;
  const result={memory,run};
  if(pages===1)small=result;
  return result;
}
export function resolveNativeSourceDictionary(explicit,authored=[]){
  const atoms=new Map(),rows=[...explicit,...authored],encoded=new Uint32Array(rows.length*2);
  const intern=value=>{
    let id=atoms.get(value);
    if(id===undefined){id=atoms.size+1;atoms.set(value,id);}
    return id;
  };
  for(let i=0;i<rows.length;i++){
    const [key,label]=rows[i];encoded[2*i]=intern(key);encoded[2*i+1]=intern(label);
  }
  const a=atoms.size,e=explicit.length,n=rows.length,base=4+2*a,length=base+encoded.length;
  // This is the capacity of the existing 32-bit physical buffer ABI,
  // not an additional language or locale constraint.
  if(length>0x3fffffff)fail("dictionary exceeds native buffer extent");
  const {memory,run}=arena(length),s=new Uint32Array(memory.buffer,0,length);
  s.set(encoded,base);
  if(run(length,0,BigInt(a),BigInt(e),BigInt(n))!==1)fail("invalid dictionary resolution receipt");
  if(s[0]===1)fail("ambiguous alias "+JSON.stringify(rows[s[1]-1][1]));
  if(s[0]!==0)fail("invalid dictionary coordinates");
  const explicitWords=new Map(),words=new Map(),reverse=new Map();
  // Preserve the original insertion order of canonical keys; the GS
  // forward table identifies the effective row for each key.
  for(let i=0;i<n;i++){
    const key=encoded[2*i],selected=s[2+key];
    if(!selected||words.has(rows[i][0]))continue;
    const [name,label]=rows[selected-1];
    words.set(name,label);reverse.set(label,name);
    if(selected<=e)explicitWords.set(name,label);
  }
  // On success the second header word records order-dependent authored
  // competition. An exact projection may reuse its dictionary only when
  // canonical serialization cannot change that fallback winner.
  return {explicitWords,words,reverse,orderSensitive:s[1]!==0};
}
