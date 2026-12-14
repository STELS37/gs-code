// The generated GS lexical policy is the source of character classification
// and maximal-munch two-unit operators. Cache the finite character domain;
// the host driver only manages offsets, token boundaries and JSON escapes.
import {nativeFunctions as kernel} from "./generated/native-lexical.mjs";
const classes=new Uint8Array(65536),pairs=new Uint8Array(128*128);
for(let c=0;c<128;c++)classes[c]=Number(kernel.lexical_class(BigInt(c)))+1;
function kind(c){
  if(!Number.isInteger(c))return 0;
  if(!classes[c])classes[c]=Number(kernel.lexical_class(BigInt(c)))+1;
  return classes[c]-1;
}
function pair(a,b){
  if(!(a>=0&&a<128&&b>=0&&b<128))return false;
  const key=a*128+b;
  if(!pairs[key])pairs[key]=kernel.lexical_pair(BigInt(a),BigInt(b))?2:1;
  return pairs[key]===2;
}
export function lexNative(source){
  const tokens=[],n=source.length;
  const code=i=>source.charCodeAt(i);
  const fail=(message,i)=>{throw new Error("GS "+message+" at offset "+i);};
  for(let i=0;i<n;){
    const start=i,c=code(i),k=kind(c);
    if(k===1){while(kind(code(++i))===1);continue;}
    if(c===47&&code(i+1)===47){
      const end=source.indexOf("\n",i+2);i=end<0?n:end;continue;
    }
    if(c===34){
      i++;let closed=false;
      while(i<n){
        const x=code(i++);
        if(x===34){closed=true;break;}
        if(x===92)i++;
      }
      if(!closed)fail("unterminated text literal",start);
      const s=source.slice(start,i);let value;
      try{value=JSON.parse(s);}catch{fail("invalid text literal",start);}
      tokens.push({s,pos:start,value});continue;
    }
    if(k===2){
      i++;
      for(;;){
        const next=kind(code(i));
        if(next===2||next===3){i++;continue;}
        if(code(i)===46&&kind(code(i+1))===2){i+=2;continue;}
        break;
      }
    }else if(k===3){while(kind(code(++i))===3);}
    else if(pair(c,code(i+1)))i+=2;
    else if(k===4)i++;
    else fail("unexpected character",i);
    tokens.push({s:source.slice(start,i),pos:start});
  }
  tokens.push({s:"",pos:n});return tokens;
}
