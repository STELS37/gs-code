import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {lexNative} from "../src/native-parser-graph.mjs";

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

test("Unicode source views tokenize original scalars and preserve literal data and UTF-16 positions",()=>{
  const text='функция 𐐀.число_२(e\u0301:целое)->целое=e\u0301; // 中文\nfn f()->text="a\\u0041中文";';
  const tokens=lexNative(text,{unicodeIdentifiers:true});
  assert.equal(tokens[0].s,"функция");
  assert.equal(tokens[1].s,"𐐀.число_२");
  assert.equal(tokens[1].pos,text.indexOf("𐐀"));
  assert.equal(tokens.find(t=>t.value!==undefined).value,"aA中文");
  for(const t of tokens)assert.equal(text.slice(t.pos,t.pos+t.s.length),t.s);
  for(const s of ["\u0301x","२x","x.२","x.\u0301","x.𐐀."])assert.throws(()=>lexNative(s,{unicodeIdentifiers:true}),/GS (?:unexpected character|invalid identifier)/);
  assert.deepEqual(lexNative("a.𐐀2.名", {unicodeIdentifiers:true}),[{s:"a.𐐀2.名",pos:0},{s:"",pos:7}]);
  for(const s of ['fn f(x:int)->int=x+1;','//中文\nfn f()->text="مرحبا";','fn x()->int=1;'])
    assert.deepEqual(lexNative(s,{unicodeIdentifiers:true}),lexNative(s));
});

test("GS scalar identifier predicate agrees with independent XID admission",async()=>{
  const {nativeUnicodeIdentifier,nativeUnicodeIdentifierClass}=await import("../src/native-parser-graph.mjs");
  const {nativeFunctions:kernel}=await import("../scripts/legacy-archive/generated/native-unicode.mjs");
  const reference=value=>{
    let first=true;
    for(const character of value){
      const kind=nativeUnicodeIdentifierClass(character.codePointAt(0));
      if(first?kind!==2:kind===0)return false;
      first=false;
    }
    return !first;
  };
  const names=["","a","a1","_","прибыль","中文","حساب","क्ष","\u{10400}a","a\u0301","\u0301a","\ud800","x\udc00","1a","a b","a.中","a\u202e","😀"];
  let seed=1234567;
  const random=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let i=0;i<2000;i++){
    let name="";
    for(let j=0,n=random()%16;j<n;j++)name+=String.fromCodePoint(random()%0x110000);
    names.push(name);
  }
  for(const name of names){
    const expected=reference(name);
    assert.equal(kernel.unicode_identifier_valid(Array.from(name,c=>BigInt(c.codePointAt(0)))),expected,JSON.stringify(name));
    assert.equal(nativeUnicodeIdentifier(name),expected,JSON.stringify(name));
  }
});

test("GS Unicode canonical key encoder preserves the portable historical ABI",async()=>{
  const {nativeFunctions:kernel}=await import("../scripts/legacy-archive/generated/native-unicode.mjs");
  const {nativeUnicodeIdentifierKey}=await import("../src/native-parser-graph.mjs");
  const points=[0,1,15,16,127,128,255,256,4095,4096,65535,65536,0x10ffff];
  let seed=20261215;
  for(let i=0;i<10000;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;points.push(seed%0x110000);
  }
  for(const cp of points)assert.equal(kernel.unicode_key_hex(BigInt(cp)),cp.toString(16));
  for(const name of ["a","_","прибыль","中文","حساب","क्ष","\u{10400}a","a\u0301"])
    assert.equal(nativeUnicodeIdentifierKey(name),"gs_unicode_"+Array.from(name,c=>c.codePointAt(0).toString(16)).join("_"));
  assert.throws(()=>nativeUnicodeIdentifierKey("1invalid"),/Invalid Unicode identifier/);
});

test("incremental lexical observations preserve exact tokens and first diagnostics across edits",async()=>{
  const {lexNative,lexNativeRevision}=await import("../src/native-parser-graph.mjs");
  const base='// header 😀\nfn f(x:int)->text="hello;𐐀"; fn g(x:int)->int=x+1;\nfn h(x:int)->int=x+2; // tail';
  const samples=["","a","1",";","//","\"","\\","\\\"","\n"," ","𐐀","中","😀","\ud800",".","-","->","=","==","&&","/*"];
  let seed=20261215;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  let accepted=0,rejected=0,fallbacks=0;
  for(const unicodeIdentifiers of [false,true]){
    const options={unicodeIdentifiers},initial=lexNativeRevision(base,undefined,options);
    let previous=initial;
    for(let trial=0;trial<1800;trial++){
      if(trial%20===0)previous=initial;
      const start=random(previous.source.length+1),length=random(Math.min(8,previous.source.length-start)+1);
      const replacement=Array.from({length:random(4)},()=>samples[random(samples.length)]).join("");
      const source=previous.source.slice(0,start)+replacement+previous.source.slice(start+length);
      let expected,error;
      try{expected=lexNative(source,options);}catch(e){error=e.message;}
      if(error){
        assert.throws(()=>lexNativeRevision(source,previous,options),e=>e.message===error,JSON.stringify(source));
        rejected++;
      }else{
        const actual=lexNativeRevision(source,previous,options);
        assert.deepEqual(actual.tokens,expected,JSON.stringify(source));
        previous=actual;accepted++;if(actual.fallback)fallbacks++;
      }
    }
    const swallowed=base.replace("fn g","// fn g");
    const actual=lexNativeRevision(swallowed,initial,options);
    assert.equal(actual.fallback,true);
    assert.deepEqual(actual.tokens,lexNative(swallowed,options));
    assert.equal(lexNativeRevision(base,initial,options).scannedUnits,0);
  }
  assert.equal(accepted+rejected,3600);
  assert.ok(accepted>500&&rejected>500&&fallbacks>0);
});
