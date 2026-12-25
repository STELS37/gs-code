// The hosted adapter serializes canonical GS grammar facts; it does not
// choose precedence, continuations or node order. The same packed buffers
// are accepted by the standalone ELF entries pg_tokens and pg_parse.
import {nativeFunctions as gs} from "../scripts/legacy-archive/generated/native-parser-graph.mjs";
import {lexNative} from "./native-lexer.mjs";
import {nativePrefix,nativeFollowing,nativeConditional} from "./native-syntax.mjs";
import {nativePrimitives,iterationPrimitives,nativeTypes,nativeRecordType,nativeChoiceType,nativeSequenceType} from "./native-values.mjs";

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
    if(s==="let"||s==="in"||s==="="||s==="match")facts[1]=s==="let"?-10:s==="in"?-11:s==="="? -12:-13;
    words.push(...facts,pos,pos+s.length);
  }
  return words;
}
function tokenWindow(tokenBuffer,start=0,end=Number(tokenBuffer[1])){
  const count=Number(tokenBuffer[1]);
  if(Number(tokenBuffer[0])!==1||!Number.isSafeInteger(count)||count<0||
    tokenBuffer.length<8+7*(count+1)||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||
    start<0||end<start||end>count)fail("invalid token geometry");
  return end-start;
}
export function nativeExpressionWorkspace(tokenBuffer,start=0,end=Number(tokenBuffer[1])){
  const n=tokenWindow(tokenBuffer,start,end),size=Number(gs.pg_workspace(BigInt(n)));
  if(!Number.isSafeInteger(size)||size<0)fail("invalid token geometry");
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
// Explicit type operands in a choice constructor use the same
// canonical spelling as typed declaration parsing.
function rawType(node){
  if(node.op==="var"&&nativeTypes.includes(node.name))return node.name;
  if(node.op==="seq"&&node.args.length===1&&node.args[0].type==="text")return nativeSequenceType(node.args[0].value);
  if(node.op==="record"||node.op==="choice-type"){
    const fields=[],seen=new Set();
    for(let i=0;i<node.args.length;i+=2){
      const name=node.args[i].value;
      if(seen.has(name))fail("duplicate structural type member "+name);
      seen.add(name);fields.push({name,type:rawType(node.args[i+1])});
    }
    if(node.op==="choice-type"&&!fields.length)fail("empty choice type");
    return node.op==="record"?nativeRecordType(fields):nativeChoiceType(fields);
  }
  fail("expected structural type operand");
}
function rawCall(name,args){
  if(name==="int"){
    const arg=args[0],negative=arg?.op==="neg",value=negative?arg.args[0]:arg;
    if(args.length!==1||value?.op!=="literal"||typeof value.value!=="string"||!/^\d+$/.test(value.value)||value.type==="text")
      fail("expected explicit integer literal");
    return {op:"literal",value:String(BigInt(value.value)*(negative?-1n:1n))};
  }
  if(name==="true"||name==="false"||name==="fn")fail("unsupported callable "+name);
  if(name==="variant"||name==="seq"){
    if(!args.length)fail("expected explicit type operand");
    return {op:name,args:[{op:"literal",type:"text",value:rawType(args[0])},...args.slice(1)]};
  }
  if(Object.hasOwn(iterationPrimitives,name)){
    if(args[0]?.op!=="var"||!identifier.test(args[0].name))fail("expected named iteration step");
    return {op:name,callee:args[0].name,args:args.slice(1)};
  }
  if(Object.hasOwn(nativePrimitives,name))return {op:name,args};
  return {op:"call",callee:name,args};
}
// Resolve the explicit lexical binding links using an iterative
// continuation stack. A bound value is reused as the same expression
// object; nested scopes restore the previous identity on exit.
function resolveExpressionBindings(root){
  const env=new Map(),memo=new WeakMap(),values=[],pending=[{node:root}];
  let epoch=0;
  while(pending.length){
    const f=pending.pop();
    if(f.finish){
      const args=values.splice(values.length-f.count,f.count),value={...f.node,args};
      memo.set(f.node,{epoch:f.epoch,value});values.push(value);continue;
    }
    if(f.matchSubject){
      const subject=values.at(-1),node=f.node;
      pending.push({finish:true,node,count:node.args.length,epoch:f.epoch});
      for(let i=node.arms.length-1;i>=0;i--)
        pending.push({matchArm:true,...node.arms[i],subject,node:node.args[i+1]});
      continue;
    }
    if(f.matchArm){
      if(f.restore){
        if(f.had)env.set(f.name,f.previous);else env.delete(f.name);
        epoch++;continue;
      }
      const {name}=f,had=env.has(name),previous=env.get(name);
      // A bound payload is a raw demand of this exact subject. It is
      // not a textual variable substitution that can capture a free
      // name in an outer lexical value.
      env.set(name,{op:"match-payload",tag:f.tag,args:[f.subject]});epoch++;
      pending.push({...f,restore:true,had,previous},{node:f.node});continue;
    }
    if(f.scope){
      if(f.body){
        for(let i=f.saved.length-1;i>=0;i--){
          const [name,had,value]=f.saved[i];if(had)env.set(name,value);else env.delete(name);
        }
        epoch++;continue;
      }
      if(f.index>0){
        const name=f.node.bindings[f.index-1].name;
        f.saved.push([name,env.has(name),env.get(name)]);env.set(name,values.pop());epoch++;
      }
      if(f.index<f.node.bindings.length){
        pending.push({...f,index:f.index+1},{node:f.node.bindings[f.index].value});
      }else pending.push({...f,body:true},{node:f.node.body});
      continue;
    }
    const node=f.node;
    if(node.op==="let"){
      pending.push({scope:true,node,index:0,saved:[]});continue;
    }
    if(node.op==="match"){
      pending.push({matchSubject:true,node,epoch},{node:node.args[0]});continue;
    }
    if(node.op==="var"&&env.has(node.name)){values.push(env.get(node.name));continue;}
    const prior=memo.get(node);
    if(prior?.epoch===epoch){values.push(prior.value);continue;}
    if(node.op==="var"&&node.name.includes(".")){
      const parts=node.name.split(".");let count=parts.length-1;
      while(count>0&&!env.has(parts.slice(0,count).join(".")))count--;
      if(count){
        let value=env.get(parts.slice(0,count).join("."));
        for(const field of parts.slice(count))value={op:"field",args:[value,{op:"literal",type:"text",value:field}]};
        memo.set(node,{epoch,value});values.push(value);continue;
      }
    }
    if(!node.args?.length){values.push(node);continue;}
    pending.push({finish:true,node,count:node.args.length,epoch});
    for(let i=node.args.length-1;i>=0;i--)pending.push({node:node.args[i]});
  }
  if(values.length!==1)fail("invalid lexical binding result");
  return values[0];
}

export function decodeNativeExpressionGraph(source,tokenBuffer,workspace,{compact=false,start=0,end=Number(tokenBuffer[1])}={}){
  if(Number(tokenBuffer[0])!==1)fail("lexical projection failed at offset "+tokenBuffer[4]);
  const n=tokenWindow(tokenBuffer,start,end),status=Number(workspace[0]);
  if(status!==1)fail((status===2?"syntax error":status===3?"workspace error":"incomplete parse")+
    " at token "+Number(workspace[6]));
  const count=Number(workspace[3]),root=Number(workspace[4]),depth=Number(workspace[7]);
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(count)||count<1||count>2*n||
    !Number.isSafeInteger(root)||root<1||root>count||Number(workspace[1])!==n||
    !Number.isSafeInteger(depth)||depth<0||depth>n||Number(workspace[2])!==0||
    (compact?workspace.length!==8+5*count:workspace.length<Number(gs.pg_workspace(BigInt(n)))))fail("invalid result geometry");
  const origin=start,nodes=[null],expressions=[null],links=[null],bindings=[null],arms=[null];
  let lexical=false;
  function child(id,before){
    if(!Number.isInteger(id)||id<1||id>=before||!expressions[id])fail("invalid expression reference");
    return expressions[id];
  }
  function span(i){
    if(!Number.isInteger(i)||i<0||i>=n)fail("invalid token reference");
    const row=8+7*(start+i),startOffset=Number(tokenBuffer[row+5]),endOffset=Number(tokenBuffer[row+6]);
    if(!Number.isInteger(startOffset)||!Number.isInteger(endOffset)||startOffset<0||endOffset<=startOffset||endOffset>source.length)
      fail("invalid token span");
    return {start:startOffset,end:endOffset,s:source.slice(startOffset,endOffset)};
  }
  for(let id=1;id<=count;id++){
    const at=compact?8+5*(id-1):Number(gs.pg_address(BigInt(n),BigInt(id)));
    const [kind,token,a,b,c]=Array.from(workspace.slice(at,at+5),Number);
    const {s,start,end}=span(token);
    let value=null,link=null,binding=null,arm=null;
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
      if(!Number.isInteger(c)||c<0||c>n)fail("invalid argument label reference");
      const label=c?span(c-1).s:undefined;
      if(label!==undefined&&(!identifier.test(label)||span(c).s!==":"))fail("invalid named argument");
      link={value:child(a,id),previous:b,label};
    }else if(kind===5){
      if(!identifier.test(s)||!Number.isInteger(b)||b<0||b>count)fail("invalid call record");
      const args=[];let next=a;
      for(let j=0;j<b;j++){
        if(!Number.isInteger(next)||next<1||next>=id||!links[next])fail("invalid call argument");
        args.push(links[next]);next=links[next].previous;
      }
      if(next!==0)fail("invalid argument count");
      args.reverse();
      if(s==="record"||s==="choice"){
        if(args.some(arg=>arg.label===undefined))fail(s+" requires named fields");
        value={op:s==="record"?"record":"choice-type",args:args.flatMap(arg=>[{op:"literal",type:"text",value:arg.label},arg.value])};
      }else{
        if(args.some(arg=>arg.label!==undefined))fail("unexpected named argument");
        value=rawCall(s,args.map(arg=>arg.value));
      }
    }else if(kind===7){
      if(!nativeFollowing[s]?.chain)fail("invalid relation chain token");
      value={op:"and",args:[child(a,id),child(b,id)]};
    }else if(kind===8){
      if(!identifier.test(s)||!Number.isInteger(b)||b<0||b>=id||b&&!bindings[b]||c!==0||
        span(token+1).s!=="=")fail("invalid lexical binding link");
      binding={name:s,value:child(a,id),previous:b};
    }else if(kind===9){
      if(s!=="let"||!Number.isInteger(c)||c<1||c>=id)fail("invalid lexical scope");
      const list=[];let next=a;
      for(let j=0;j<c;j++){
        if(!Number.isInteger(next)||next<1||next>=id||!bindings[next])fail("invalid lexical scope binding");
        const {name,value,previous}=bindings[next];list.push({name,value});next=previous;
      }
      if(next!==0)fail("invalid lexical scope count");
      value={op:"let",bindings:list.reverse(),body:child(b,id)};lexical=true;
    }else if(kind===10){
      const tag=span(b).s;
      if(!identifier.test(s)||!identifier.test(tag)||c!==0||b+2!==token||
        span(b+1).s!=="("||span(token+1).s!==")"||span(token+2).s!==":")fail("invalid match binder");
      binding={name:s,tag,subject:child(a,id)};
    }else if(kind===11){
      const binder=bindings[c];
      if(!binder||binder.tag!==s||c<1||c>=id||b<0||b>=id||b&&!arms[b])fail("invalid match arm");
      arm={name:binder.name,tag:s,subject:binder.subject,body:child(a,id),previous:b};
    }else if(kind===12){
      if(s!=="match"||!Number.isInteger(c)||c<1||c>=id)fail("invalid match expression");
      const subject=child(a,id),list=[],seen=new Set();let next=b;
      for(let j=0;j<c;j++){
        const item=arms[next];
        if(!item||next<1||next>=id||item.subject!==subject||seen.has(item.tag))fail("invalid or duplicate match arm");
        seen.add(item.tag);list.push(item);next=item.previous;
      }
      if(next!==0)fail("invalid match arm count");
      list.reverse();
      value={op:"match",args:[subject,...list.map(x=>x.body)],arms:list.map(({tag,name})=>({tag,name}))};lexical=true;
    }else fail("unknown node kind "+kind);
    nodes.push(Object.freeze({id,kind,token:token+origin,start,end,a,b,c}));
    expressions.push(value);links.push(link);bindings.push(binding);arms.push(arm);
  }
  const expression=child(root,count+1);
  return {expression:lexical?resolveExpressionBindings(expression):expression,root,nodes:nodes.slice(1),tokens:n,maxDepth:depth};
}
export function parseNativeExpressionWindow(source,tokens,start=0,end=Number(tokens[1])){
  const work=nativeExpressionWorkspace(tokens,start,end);
  const result=gs.pg_parse_window(work.map(BigInt),typeof tokens[0]==="bigint"?tokens:tokens.map(BigInt),BigInt(start),BigInt(end));
  return decodeNativeExpressionGraph(source,tokens,result,{start,end});
}
export function parseNativeExpressionGraph(source){
  return parseNativeExpressionWindow(source,nativeExpressionTokenBuffer(source));
}


// Decode the compact wire form without reconstructing parser frames or
// reserved node slots. All lengths are checked against the actual image
// output and original UTF-16 extent before reading any node.
export function readNativeFrontendOutput(source,bytes,{mode="expression"}={}){
  if(!["expression","module"].includes(mode)||typeof source!=="string"||!(bytes instanceof Uint8Array))fail("invalid frontend output");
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
  const graphLength=graphStatus===1?8+5*count:8,graphEnd=graphStart+4*graphLength;
  const workspace=words(graphStart,graphLength);
  if(mode==="module"&&graphStatus===1){
    const symbolLength=9+n,lookupStart=graphEnd+4*symbolLength;
    if(lookupStart+32!==b.length)fail("invalid compact module extent");
    const symbolHeader=words(graphEnd,8),[symbolStatus,symbolTokens,symbolNodes]=symbolHeader;
    if(symbolStatus!==1||symbolTokens!==n||symbolNodes<1||symbolNodes>source.length+1)fail("invalid symbol header");
    const symbols=words(graphEnd+32,n+1),lookup=words(lookupStart,8);
    if(symbols.some(id=>id<0||id>symbolNodes||id===1)||symbols[n]!==0||
      ![1,2].includes(lookup[0])||lookup[2]<0||lookup[2]>workspace[5])fail("invalid symbol output");
    return {tokenBuffer,workspace,symbols,symbolNodes,lookup};
  }
  if(graphEnd!==b.length)fail("invalid compact graph extent");
  return {tokenBuffer,workspace};
}
export function decodeNativeFrontendOutput(source,bytes){
  const {tokenBuffer,workspace}=readNativeFrontendOutput(source,bytes);
  return decodeNativeExpressionGraph(source,tokenBuffer,workspace,{compact:true});
}
