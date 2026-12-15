// Execute the GS-owned lexical transducer using compact derived tables.
// The host handles UTF-16 access, token allocation and JSON decoding only.
import {nativeFunctions as kernel} from "./generated/native-lexical.mjs";
// Two four-bit memo fields per UTF-16 unit: symbol and initial mode.
const units=new Uint8Array(65536);
const starts=new Uint8Array(128*129);
for(let c=0;c<128;c++){
  units[c]=(Number(kernel.lexical_symbol(BigInt(c)))+1)|((Number(kernel.lexical_prefix(BigInt(c)))+1)<<4);
}
const eof=Number(kernel.lexical_symbol(-1n)),symbolCount=eof+1;
const width=new Uint8Array(8),output=new Uint8Array(8),span=Array(8);
const follow=Uint8Array.from({length:symbolCount},(_,k)=>Number(kernel.lexical_follow(BigInt(k))));
for(let mode=1;mode<width.length;mode++){
  const m=BigInt(mode);
  width[mode]=Number(kernel.lexical_width(m));output[mode]=Number(kernel.lexical_output(m));
  const rules=Uint8Array.from({length:symbolCount},(_,k)=>Number(kernel.lexical_span(m,BigInt(k))));
  if(rules.some(Boolean)){
    // Specialize a row that consumes every code unit except one singleton
    // and EOF. Its semantics come entirely from the native transition table.
    const stop=rules.findIndex((a,k)=>k!==eof&&a===0);
    const bulk=stop>=0&&rules.every((a,k)=>a===(k===stop||k===eof?0:1))
      ?Number(kernel.lexical_singleton(BigInt(stop))):-1;
    span[mode]={
      rules,ascii:Uint8Array.from({length:128},(_,c)=>rules[(units[c]&15)-1]),
      simple:rules.every(a=>a<=1),delimiter:bulk<0?null:String.fromCharCode(bulk)
    };
  }
}
function symbol(c){
  if(Number.isNaN(c))return eof;
  let k=units[c]&15;
  if(!k){k=Number(kernel.lexical_symbol(BigInt(c)))+1;units[c]|=k;}
  return k-1;
}
function prefix(c){
  const k=Number(kernel.lexical_prefix(BigInt(c)))+1;
  units[c]|=k<<4;return k-1;
}
function startMode(a,b){
  if(a<128&&(b<128||Number.isNaN(b))){
    const key=a*129+(Number.isNaN(b)?128:b);
    if(!starts[key])starts[key]=Number(kernel.lexical_start(BigInt(a),Number.isNaN(b)?-1n:BigInt(b)))+1;
    return starts[key]-1;
  }
  return Number(kernel.lexical_start(BigInt(a),Number.isNaN(b)?-1n:BigInt(b)));
}
const fail=(message,i)=>{throw new Error("GS "+message+" at offset "+i);};
function emitToken(tokens,source,start,end,mode){
  const emit=output[mode];
  if(!emit)return;
  const s=source.slice(start,end);
  if(emit===2){
    let value;try{value=JSON.parse(s);}catch{fail("invalid text literal",start);}
    tokens.push({s,pos:start,value});
  }else tokens.push({s,pos:start});
}
export function lexNative(source){
  const tokens=[],n=source.length;
  for(let i=0;i<n;){
    const start=i,c=source.charCodeAt(i);
    let mode=(units[c]>>4)-1;
    if(mode<0)mode=prefix(c);
    if(mode===8)mode=startMode(c,source.charCodeAt(i+1));
    if(!mode)fail("unexpected character",i);
    i+=width[mode];
    const row=span[mode];
    if(row){
      const {rules,ascii,simple,delimiter}=row;
      if(delimiter!==null){
        const end=source.indexOf(delimiter,i);i=end<0?n:end;
      }else if(simple){
        for(let c=source.charCodeAt(i);ascii[c]??rules[symbol(c)];c=source.charCodeAt(++i));
      }else for(;;){
        const c=source.charCodeAt(i);
        let action=ascii[c]??rules[symbol(c)];
        if(action===1){i++;continue;}
        if(action===4)action=follow[symbol(source.charCodeAt(i+1))];
        if(action===0)break;
        if(action===5)fail("unterminated text literal",start);
        if(action===3){i++;break;}
        i+=action;
      }
    }
    emitToken(tokens,source,start,i,mode);
  }
  tokens.push({s:"",pos:n});return tokens;
}

// Materialize tokens from the source-owned linear trace (including a
// standalone GS machine execution). Only token allocation and quoted
// JSON value decoding remain host operations.
export function decodeNativeLexicalTrace(source,marks){
  const tokens=[],n=source.length;
  if(marks.length!==n+1)throw new Error("Incomplete GS lexical trace");
  let start=-1,mode=0;
  const flush=end=>{if(start>=0)emitToken(tokens,source,start,end,mode);};
  for(let i=0;i<=n;i++){
    const mark=Number(marks[i]);
    if(!Number.isInteger(mark))throw new Error("Invalid GS lexical trace mark");
    if(mark>=101&&mark<=107){
      if(i===n)throw new Error("Invalid GS lexical trace sentinel");
      flush(i);start=i;mode=mark-100;continue;
    }
    if(mark===200){flush(i);fail("unexpected character",i);}
    if(mark===201)fail("unterminated text literal",start);
    if(i===n){
      if(mark!==0)throw new Error("Invalid GS lexical trace sentinel");
      flush(i);break;
    }
    if(start<0||!(mark>=0&&mark<=5||mark>=10&&mark<=15))
      throw new Error("Invalid GS lexical trace mark");
  }
  tokens.push({s:"",pos:n});return tokens;
}
