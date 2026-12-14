import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {lexNative} from "../src/native-lexer.mjs";

// Independent specification of the existing lexical language. This is a test
// oracle, not a second implementation used by the compiler.
function reference(source){
  const pattern=/\s+|\/\/[^\n]*|"(?:\\[\s\S]|[^"\\])*"|[A-Za-z_][A-Za-z_0-9]*(?:\.[A-Za-z_][A-Za-z_0-9]*)*|[0-9]+|->|=>|==|!=|<=|>=|&&|\|\||[()+*\-!<>,:;=?]/y;
  const tokens=[];
  for(let pos=0;pos<source.length;){
    pattern.lastIndex=pos;
    const m=pattern.exec(source);
    if(!m)return {error:"GS "+(source[pos]==='"'?"unterminated text literal":"unexpected character")+" at offset "+pos};
    const s=m[0],start=pos;pos=pattern.lastIndex;
    if(/^\s/.test(s)||s.startsWith("//"))continue;
    if(s[0]==='"'){
      let value;
      try{value=JSON.parse(s);}catch{return {error:"GS invalid text literal at offset "+start};}
      tokens.push({s,pos:start,value});
    }else tokens.push({s,pos:start});
  }
  tokens.push({s:"",pos:source.length});return {tokens};
}
function outcome(source){
  try{return {tokens:lexNative(source)};}catch(error){return {error:error.message};}
}
function compare(source){
  assert.deepEqual(outcome(source),reference(source),()=>JSON.stringify(source));
}
test("GS lexical transition rules preserve all ASCII pairs in five distinct states",()=>{
  for(let a=0;a<128;a++)for(let b=0;b<128;b++){
    const s=String.fromCharCode(a,b);
    for(const source of [s,"a"+s+"b","1"+s+"2",'"'+s+'"',"//"+s+"\nx"])compare(source);
  }
});
test("UTF-16 domain, escaped literals, line endings and offsets match the lexical specification",()=>{
  for(let c=0;c<65536;c++)compare(String.fromCharCode(c));
  for(const source of [
    "a.b.c 9a foo._2", "a.2", "a..b", "a.\u00a0b",
    '// comment\r\u2028\u2029 still comment\nfn',
    '"a\\\"b" "a\\\\b" "\\uD800" "\\n" "\\/"',
    '"\\q"', '"abc\\', '"abc', '"\u0000"', '"\uD800"',
    "\uFEFFfn\u3000x\u2028", "x\uD83D\uDE00", '"\uD83D\uDE00"'
  ])compare(source);
});
test("bulk scanning preserves comments across every UTF-16 code unit",()=>{
  const units=Array.from({length:65536},(_,i)=>i===10?"":String.fromCharCode(i)).join("");
  compare("//"+units+"\nfn f()->int=1;");
  compare("//"+units);
});
test("real GS sources and deterministic mixed UTF-16 inputs preserve tokens and diagnostics",()=>{
  for(const folder of ["../examples/","../src/selfhost/"]){
    const url=new URL(folder,import.meta.url);
    for(const name of readdirSync(url).filter(n=>n.endsWith(".gs")))compare(readFileSync(new URL(name,url),"utf8"));
  }
  let state=92386591;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state>>>8;};
  for(let i=0;i<10000;i++){
    let source="";const n=random()%40;
    for(let j=0;j<n;j++)source+=String.fromCharCode(random()%12===0?random()%65536:random()%128);
    compare(source);
  }
});
