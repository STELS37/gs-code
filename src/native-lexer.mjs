// Execute the GS-owned lexical transducer using compact derived tables.
// The host handles UTF-16 access, token allocation and JSON decoding only.
import {nativeFunctions as kernel} from "../scripts/legacy-archive/generated/native-lexical.mjs";
import {nativeFunctions as unicodeKernel} from "../scripts/legacy-archive/generated/native-unicode.mjs";
import {nativeFunctions as sourceViewKernel} from "../scripts/legacy-archive/generated/native-source-view.mjs";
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
// Source views use the same lexical transducer over Unicode scalars. XID
// continuation-only scalars occupy the existing identifier-continuation
// column, but are never admitted as numeric literals or identifier starts.
const unicodeAscii=Uint8Array.from({length:128},(_,c)=>Number(unicodeKernel.unicode_xid_class(BigInt(c))));
// Lazily materialize only observed Unicode pages of the immutable GS
// predicate. Zero is the unknown sentinel, not a lexical class.
const unicodePages=new Map();
export function nativeUnicodeIdentifierClass(codePoint){
  if(!Number.isInteger(codePoint)||codePoint<0||codePoint>0x10ffff)return 0;
  if(codePoint<128)return unicodeAscii[codePoint];
  const key=codePoint>>>8,slot=codePoint&255;
  let page=unicodePages.get(key);
  if(!page){page=new Uint8Array(256);unicodePages.set(key,page);}
  let value=page[slot];
  if(!value){value=Number(unicodeKernel.unicode_xid_class(BigInt(codePoint)))+1;page[slot]=value;}
  return value-1;
}
// The fast ASCII specialization has the same pinned XID predicate.
// All non-ASCII admission is evaluated by the GS-owned scalar kernel.
export function nativeUnicodeIdentifier(value){
  if(typeof value!=="string"||!value.length)return false;
  if(/^[A-Za-z_][A-Za-z_0-9]*$/.test(value))return true;
  return unicodeKernel.unicode_identifier_valid(Array.from(value,c=>BigInt(c.codePointAt(0))));
}
// The scalar encoder is the same in every source view and preserves
// the existing canonical identifier ABI across host implementations.
export function nativeUnicodeIdentifierKey(value){
  if(!nativeUnicodeIdentifier(value))throw Error("Invalid Unicode identifier");
  return unicodeKernel.unicode_identifier_key(Array.from(value,c=>BigInt(c.codePointAt(0))));
}
function scalarSymbol(source,position){
  const c=source.codePointAt(position);
  if(c===undefined)return eof;
  if(c<128)return (units[c]&15)-1;
  const kind=nativeUnicodeIdentifierClass(c);
  return kind===2?2:kind===1?3:c>65535?0:symbol(c);
}
function scalarWidth(source,position){return source.codePointAt(position)>65535?2:1;}
function unicodeNameEnd(source,position){
  const rules=span[2].rules;
  let i=position;
  for(;;){
    let action=rules[scalarSymbol(source,i)];
    if(action===4){
      action=follow[scalarSymbol(source,i+1)];
      if(action===2){i+=1+scalarWidth(source,i+1);continue;}
    }
    if(action!==1)return i;
    i+=scalarWidth(source,i);
  }
}
export function lexNative(source,{unicodeIdentifiers=false,firstTokenOnly=false}={}){
  const tokens=[],n=source.length;
  for(let i=0;i<n;){
    const start=i,c=source.charCodeAt(i);
    let mode=(units[c]>>4)-1;
    if(unicodeIdentifiers&&c>=128){
      const kind=nativeUnicodeIdentifierClass(source.codePointAt(i));
      if(kind===2)mode=2;
      else if(kind===1)fail("invalid identifier",i);
    }
    if(mode<0)mode=prefix(c);
    if(mode===8)mode=startMode(c,source.charCodeAt(i+1));
    if(!mode)fail("unexpected character",i);
    if(unicodeIdentifiers&&mode===2){
      i=unicodeNameEnd(source,i+scalarWidth(source,i));
      emitToken(tokens,source,start,i,mode);continue;
    }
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
    if(firstTokenOnly&&tokens.length)return tokens;
  }
  tokens.push({s:"",pos:n});return tokens;
}

// Incremental lexical observation uses exact GS common extents and
// independently emitted semicolon tokens as restart points. The caller
// owns the previous observation; no partial tokens enter the parser.
// A comment or string that consumes the expected right anchor causes
// an ordinary full scan, preserving the first lexical diagnostic.
function tokenLowerBound(tokens,position){
  let low=0,high=tokens.length-1;
  while(low<high){
    const middle=(low+high)>>>1;
    if(tokens[middle].pos<position)low=middle+1;else high=middle;
  }
  return low;
}
export function lexNativeRevision(source,prior,{unicodeIdentifiers=false}={}){
  const options={unicodeIdentifiers};
  let attempted=0;
  const full=(fallback=false)=>({source,unicodeIdentifiers,tokens:lexNative(source,options),
    scannedUnits:source.length+attempted,reusedTokens:0,fallback});
  if(!prior||prior.unicodeIdentifiers!==unicodeIdentifiers)return full();
  if(prior.source===source)return {...prior,scannedUnits:0,reusedTokens:prior.tokens.length-1,fallback:false};
  const old=prior.tokens,last=old.length-1,delta=source.length-prior.source.length;
  const [prefix,suffix]=sourceViewKernel.source_view_unchanged(prior.source,source).map(Number);
  // The preceding semicolon must be entirely in the common prefix.
  let left=tokenLowerBound(old,prefix)-1;
  while(left>=0&&old[left].s!==";")left--;
  const begin=left<0?0:old[left].pos+1;
  // Include one unchanged semicolon of the suffix in the new scan, so
  // its actual emission establishes the initial state for reused tokens.
  let right=tokenLowerBound(old,prior.source.length-suffix);
  while(right<last&&old[right].s!==";")right++;
  const end=right===last?source.length:old[right].pos+delta+1;
  if(begin>end)return full(true);
  let middle;
  attempted=end-begin;
  try{middle=lexNative(source.slice(begin,end),options);}
  catch{return full(true);}
  if(right<last){
    const anchor=middle.at(-2);
    if(anchor?.s!==";"||anchor.pos!==end-begin-1)return full(true);
  }
  const tokens=old.slice(0,left+1);
  for(let i=0;i<middle.length-1;i++){
    const token=middle[i];
    tokens.push(begin?{...token,pos:token.pos+begin}:token);
  }
  for(let i=right+1;i<last;i++){
    const token=old[i];
    tokens.push(delta?{...token,pos:token.pos+delta}:token);
  }
  tokens.push({s:"",pos:source.length});
  return {source,unicodeIdentifiers,tokens,scannedUnits:attempted,
    reusedTokens:left+1+Math.max(0,last-right-1),fallback:false};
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
