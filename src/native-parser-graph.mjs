// The hosted adapter serializes canonical GS grammar facts; it does not
// choose precedence, continuations or node order. The same packed buffers
// are accepted by the standalone ELF entries pg_tokens and pg_parse.
import {nativeFunctions as gs} from "./generated/native-parser-graph.mjs";
import {lexNative} from "./native-lexer.mjs";
import {nativePrefix,nativeFollowing,nativeConditional} from "./native-syntax.mjs";
import {nativePrimitives,iterationPrimitives} from "./native-values.mjs";

const identifier=/^[A-Za-z_][A-Za-z_0-9]*$/;
const delimiters=Object.freeze(Object.assign(Object.create(null),{"(":2,")":3,",":4,[nativeConditional.delimiter]:5}));
const fail=m=>{throw new Error("GS expression graph: "+m);};
const punctuationFacts=s=>{
  const prefix=nativePrefix[s],follow=nativeFollowing[s];
  return [delimiters[s]??(follow?.kind==="conditional"?7:prefix||follow?6:8),
    prefix?.right??0,follow?.left??-1,follow?.right??0,follow?.chain?1:0];
};
export function nativeExpressionGrammarTable(punctuation=gs.pg_punctuation){
  const table=Array.from({length:3200},(_,i)=>[8,0,-1,0,0][i%5]),occupied=new Set();
  for(const s of new Set([...Object.keys(delimiters),...Object.keys(nativePrefix),...Object.keys(nativeFollowing)])){
    const slot=Number(punctuation(BigInt(s.charCodeAt(0)),s.length===1?-1n:BigInt(s.charCodeAt(1))));
    if(!Number.isInteger(slot)||slot<0||slot>=640||occupied.has(slot))fail("operator cannot be encoded uniquely "+s);
    occupied.add(slot);table.splice(5*slot,5,...punctuationFacts(s));
  }
  return table;
}
export function nativeExpressionTokenBuffer(source,tokens=lexNative(source)){
  const n=tokens.length-1;
  if(n<0||tokens[n].s!==""||tokens[n].pos!==source.length)fail("missing EOF token");
  const words=[1,n,0,0,0,0,0,0];
  for(const [i,{s,pos}] of tokens.entries()){
    let facts;
    if(i===n)facts=[0,0,-1,0,0];
    else if(identifier.test(s))facts=[9,0,-1,0,0];
    else if(/^[A-Za-z_][A-Za-z_0-9]*(?:\.[A-Za-z_][A-Za-z_0-9]*)+$/.test(s)||/^\d+$/.test(s)||s.startsWith('"'))
      facts=[1,0,-1,0,0];
    else facts=punctuationFacts(s);
    words.push(...facts,pos,pos+s.length);
  }
  return words;
}
export function nativeExpressionWorkspace(tokenBuffer){
  const n=Number(tokenBuffer[1]),size=Number(gs.pg_workspace(BigInt(n)));
  if(Number(tokenBuffer[0])!==1||!Number.isSafeInteger(n)||n<0||
    tokenBuffer.length<8+7*(n+1)||!Number.isSafeInteger(size)||size<0)fail("invalid token geometry");
  return Array(size).fill(0);
}
function rawAtom(s){
  if(s==="true"||s==="false")return {op:"literal",value:s==="true"};
  if(/^\d+$/.test(s))return {op:"literal",value:String(BigInt(s))};
  if(s.startsWith('"')){
    let value;try{value=JSON.parse(s);}catch{fail("invalid text literal");}
    if(typeof value!=="string")fail("invalid text literal");
    return {op:"literal",type:"text",value};
  }
  if(!/^[A-Za-z_][A-Za-z_0-9]*(?:\.[A-Za-z_][A-Za-z_0-9]*)*$/.test(s))fail("invalid atom "+s);
  return {op:"var",name:s};
}
function rawCall(name,args){
  if(name==="int"){
    const arg=args[0],negative=arg?.op==="neg",value=negative?arg.args[0]:arg;
    if(args.length!==1||value?.op!=="literal"||typeof value.value!=="string"||!/^\d+$/.test(value.value)||value.type==="text")
      fail("expected explicit integer literal");
    return {op:"literal",value:String(BigInt(value.value)*(negative?-1n:1n))};
  }
  if(name==="true"||name==="false"||name==="fn")fail("unsupported callable "+name);
  if(Object.hasOwn(iterationPrimitives,name)){
    if(args[0]?.op!=="var"||!identifier.test(args[0].name))fail("expected named iteration step");
    return {op:name,callee:args[0].name,args:args.slice(1)};
  }
  if(Object.hasOwn(nativePrimitives,name))return {op:name,args};
  return {op:"call",callee:name,args};
}
export function decodeNativeExpressionGraph(source,tokenBuffer,workspace,{compact=false}={}){
  const n=Number(tokenBuffer[1]),status=Number(workspace[0]);
  if(Number(tokenBuffer[0])!==1)fail("lexical projection failed at offset "+tokenBuffer[4]);
  if(status!==1)fail((status===2?"syntax error":status===3?"workspace error":"incomplete parse")+
    " at token "+Number(workspace[6]));
  const count=Number(workspace[3]),root=Number(workspace[4]),depth=Number(workspace[7]);
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(count)||count<1||count>2*n||
    !Number.isSafeInteger(root)||root<1||root>count||Number(workspace[1])!==n||
    !Number.isSafeInteger(depth)||depth<0||depth>n||Number(workspace[2])!==0||
    (compact?workspace.length!==8+5*count:workspace.length<Number(gs.pg_workspace(BigInt(n)))))fail("invalid result geometry");
  const nodes=[null],expressions=[null],links=[null];
  function child(id,before){
    if(!Number.isInteger(id)||id<1||id>=before||!expressions[id])fail("invalid expression reference");
    return expressions[id];
  }
  function span(i){
    if(!Number.isInteger(i)||i<0||i>=n)fail("invalid token reference");
    const row=8+7*i,start=Number(tokenBuffer[row+5]),end=Number(tokenBuffer[row+6]);
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>source.length)
      fail("invalid token span");
    return {start,end,s:source.slice(start,end)};
  }
  for(let id=1;id<=count;id++){
    const at=compact?8+5*(id-1):Number(gs.pg_address(BigInt(n),BigInt(id)));
    const [kind,token,a,b,c]=Array.from(workspace.slice(at,at+5),Number);
    const {s,start,end}=span(token);
    let value=null,link=null;
    if(kind===1)value=rawAtom(s);
    else if(kind===2){
      const op=nativePrefix[s]?.op;if(!op)fail("invalid prefix token");
      value={op,args:[child(a,id)]};
    }else if(kind===3){
      const rule=nativeFollowing[s];if(rule?.kind!=="infix")fail("invalid infix token");
      value={op:rule.op,args:[child(a,id),child(b,id)]};
    }else if(kind===4){
      if(s!==nativeConditional.token)fail("invalid conditional token");
      value={op:nativeConditional.op,args:[child(a,id),child(b,id),child(c,id)]};
    }else if(kind===6){
      if(!Number.isInteger(b)||b<0||b>=id||b&&!links[b])fail("invalid argument link");
      link={value:child(a,id),previous:b};
    }else if(kind===5){
      if(!identifier.test(s)||!Number.isInteger(b)||b<0||b>count)fail("invalid call record");
      const args=[];let next=a;
      for(let j=0;j<b;j++){
        if(!Number.isInteger(next)||next<1||next>=id||!links[next])fail("invalid call argument");
        args.push(links[next].value);next=links[next].previous;
      }
      if(next!==0)fail("invalid argument count");
      value=rawCall(s,args.reverse());
    }else if(kind===7){
      if(!nativeFollowing[s]?.chain)fail("invalid relation chain token");
      value={op:"and",args:[child(a,id),child(b,id)]};
    }else fail("unknown node kind "+kind);
    nodes.push(Object.freeze({id,kind,token,start,end,a,b,c}));
    expressions.push(value);links.push(link);
  }
  return {expression:child(root,count+1),root,nodes:nodes.slice(1),tokens:n,maxDepth:depth};
}
export function parseNativeExpressionGraph(source){
  const tokens=nativeExpressionTokenBuffer(source),work=nativeExpressionWorkspace(tokens);
  const result=gs.pg_parse(work.map(BigInt),tokens.map(BigInt));
  return decodeNativeExpressionGraph(source,tokens,result);
}


// Decode the compact wire form without reconstructing parser frames or
// reserved node slots. All lengths are checked against the actual image
// output and original UTF-16 extent before reading any node.
export function readNativeFrontendOutput(source,bytes){
  if(typeof source!=="string"||!(bytes instanceof Uint8Array))fail("invalid frontend output");
  const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(b.length<32||b.length%4)fail("truncated frontend output");
  function words(start,count){
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(count)||start<0||count<0||start+4*count>b.length)
      fail("invalid frontend output extent");
    return Array.from({length:count},(_,i)=>b.readInt32LE(start+4*i));
  }
  const header=words(0,8),[status,n]=header;
  if(status!==1){
    if(b.length!==32||![2,3].includes(status))fail("invalid lexical diagnostic");
    return {tokenBuffer:header,workspace:[]};
  }
  if(!Number.isInteger(n)||n<0||n>source.length)fail("invalid token count");
  const tokenLength=8+7*(n+1),graphStart=4*tokenLength;
  const tokenBuffer=words(0,tokenLength),graph=words(graphStart,8),[graphStatus,,,count]=graph;
  if(![0,1,2,3].includes(graphStatus)||count<0||count>2*n)fail("invalid graph header");
  const graphLength=graphStatus===1?8+5*count:8;
  if(graphStart+4*graphLength!==b.length)fail("invalid compact graph extent");
  return {tokenBuffer,workspace:words(graphStart,graphLength)};
}
export function decodeNativeFrontendOutput(source,bytes){
  const {tokenBuffer,workspace}=readNativeFrontendOutput(source,bytes);
  return decodeNativeExpressionGraph(source,tokenBuffer,workspace,{compact:true});
}
