import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {kernelHex as stemHex} from "../scripts/legacy-archive/generated/native-search-kernel.mjs";
import {kernelHex as binaryHex} from "../scripts/legacy-archive/generated/native-binary-geometry.mjs";
import {stemWord,stemText} from "../src/native-relations.mjs";

const read=file=>readFileSync(new URL("../src/"+file,import.meta.url),"utf8");
const linux=process.platform==="linux"&&process.arch==="x64";
const fixtures=[
  ["дача","дач"],["даче","дач"],["дачу","дач"],["поставками","поставк"],
  ["отчётами","отчет"],["ёлки","елк"],["машинами","машин"],["срочные","срочн"],
  ["проверка","проверк"],["работающий","работа"],["любовь","любов"],
  ["ё","е"],["б","б"],["123","123"],["running","run"],["relational","relat"],
  ["caresses","caress"],["ties","ti"],["happy","happi"],["hopping","hop"],
  ["sky","sky"],["feed","feed"],["yaying","yai"],["café","café"],["bаб","bаб"],
  ["😀дача","😀дач"],["", ""],["a","a"],["ёABC","еABC"]
];

test("GS machine seeds reproduce from canonical lexical and binary source",()=>{
  for(const target of bootstrapTargets.filter(t=>t.source==="selfhost/search.gs"||t.source==="selfhost/binary.gs")){
    const p=compileNative(read(target.source));
    assert.equal(emitBootstrapTarget(p,target),read(target.output));
  }
});

const stemRegion=(word,whole=false)=>[whole?0:word.length,5,word.length,0,0,...Array.from({length:word.length},(_,i)=>word.charCodeAt(i))];
const decodedStem=(units,whole=false)=>String.fromCharCode(...Array.from(units.slice(5,5+Number(units[whole?4:0])),Number));
const textFixtures=[
  ["", ""],["   ", ""],["running дача","run дач"],["  yaying 123, café!","yai 123 caf"],
  ["abcё  👋  отчётами","abcе отчет"],["a b c","a b c"],["relational--hopping","relat hop"],
  ["ёлки\u0000caresses","елк caress"],["a 😀 b","a b"],["abc123 123abc","abc123 123abc"],
];
test("unified native stemming uses the GS machine kernel in the existing search",()=>{
  const p=compileNative(read("selfhost/search.gs")),memory=new WebAssembly.Memory({initial:1});
  const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(stemHex,"hex")),{env:{memory}}).exports.search_stem;
  for(const [word,expected] of fixtures){
    assert.equal(stemWord(word),expected,word);
    const source=stemRegion(word),units=new Uint32Array(memory.buffer,0,source.length);
    units.set(source);run(source.length,0);
    const interpreted=runNativeProgram(p,"search_stem",{s:source});
    assert.deepEqual(Array.from(units,BigInt),Array.from(interpreted,BigInt));
    assert.equal(decodedStem(units),expected);
  }
  const invalid=new Uint32Array(memory.buffer,0,5);invalid.set([99,5,0,0,0]);run(5,0);
  assert.deepEqual(Array.from(invalid),[99,5,0,0,0]);
  assert.equal(stemText("Дача, ДАЧЕ; отчётами running"),"дач дач отчет run");
  const long="б".repeat(33000)+"а";
  assert.equal(stemWord(long),long);
});

test("native whole-text morphology compacts the owned region and agrees with the interpreter",()=>{
  const p=compileNative(read("selfhost/search.gs")),memory=new WebAssembly.Memory({initial:1});
  const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(stemHex,"hex")),{env:{memory}}).exports;
  assert.equal(run.search_header(),5n);
  for(const [text,expected] of textFixtures){
    assert.equal(stemText(text),expected,text);
    const source=stemRegion(text,true),units=new Uint32Array(memory.buffer,0,source.length);
    units.set(source);run.search_stem_text(source.length,0);
    assert.deepEqual(Array.from(units,BigInt),Array.from(runNativeProgram(p,"search_stem_text",{s:source}),BigInt));
    assert.equal(decodedStem(units,true),expected);
  }
  const long="running дача  ".repeat(7000);
  assert.equal(stemText(long),"run дач ".repeat(7000).trim());
  const invalid=new Uint32Array(memory.buffer,0,5);invalid.set([0,5,100,0,0]);
  run.search_stem_text(5,0);assert.deepEqual(Array.from(invalid),[0,5,100,0,0]);
});
test("authenticated record geometry is exact across the complete safe coordinate domain",()=>{
  const memory=new WebAssembly.Memory({initial:0}),g=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(binaryHex,"hex")),{env:{memory}}).exports;
  const max=9007199254740991n,B=65536n,T=16n,H=120n;
  assert.equal(g.binary_block_bytes(),B);assert.equal(g.binary_tag_bytes(),T);assert.equal(g.binary_header_bytes(),H);
  const values=new Set([0n,1n,B-1n,B,B+1n,max]);
  for(let i=0n;i<37n;i++){
    const n=B*(1n<<i);
    for(const d of [-1n,0n,1n])if(n+d<=max)values.add(n+d);
  }
  let seed=7919n;
  for(let i=0;i<10000;i++){seed=(seed*6364136223846793005n+1n)&max;values.add(seed);}
  for(const n of values){
    const q=n/B,count=(n+B-1n)/B;
    assert.equal(g.binary_floor_blocks(n),q);assert.equal(g.binary_blocks(n),count);
    assert.equal(g.binary_physical_bytes(n),n+count*T+H);
    for(const index of [0n,q,q>0n?q-1n:0n]){
      assert.equal(g.binary_record_offset(index),H+index*(B+T));
      const rem=n-index*B;assert.equal(g.binary_record_length(n,index),rem<B?rem:B);
    }
  }
  assert.throws(()=>g.binary_floor_blocks(-1n),WebAssembly.RuntimeError);
  assert.throws(()=>g.binary_floor_blocks(max+1n),WebAssembly.RuntimeError);
});

test("unified GS lexical kernel runs as standalone Linux machine code",{skip:!linux},()=>{
  const p=compileNative(read("selfhost/search.gs")),regionOptions={kind:"u32"};
  const {image,manifest}=compileNativeLinuxExecutable(p,"search_stem",{regionOptions});
  assert.equal(manifest.status,"reproduced");
  assert.deepEqual(verifyNativeLinuxExecutable(p,"search_stem",image,{regionOptions}),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-native-stem-"));
  try{
    const file=join(dir,"stem");writeFileSync(file,image,{mode:0o700});
    for(const [word,expected] of fixtures){
      const source=stemRegion(word),header=Buffer.alloc(8),payload=Buffer.alloc(source.length*4);
      header.writeBigUInt64LE(BigInt(source.length));source.forEach((n,i)=>payload.writeUInt32LE(n,i*4));
      const output=spawnSync(file,[],{input:Buffer.concat([header,payload]),env:{PATH:""},timeout:10000});
      assert.equal(output.status,0,output.error?.message??output.stderr.toString());
      assert.equal(output.stdout.length,payload.length);
      const units=Array.from({length:source.length},(_,i)=>output.stdout.readUInt32LE(i*4));
      assert.equal(decodedStem(units),expected);
    }
    // The file has a static entry, no interpreter segment; its kernel is
    // directly executable even when no host-language PATH is available.
    const phoff=Number(image.readBigUInt64LE(32)),phsize=image.readUInt16LE(54),phnum=image.readUInt16LE(56);
    for(let i=0;i<phnum;i++)assert.notEqual(image.readUInt32LE(phoff+i*phsize),3);
    const batch=compileNativeLinuxExecutable(p,"search_stem_text",{regionOptions});
    assert.equal(batch.manifest.status,"reproduced");
    assert.deepEqual(verifyNativeLinuxExecutable(p,"search_stem_text",batch.image,{regionOptions}),batch.manifest);
    writeFileSync(file,batch.image,{mode:0o700});
    for(const [input,expected] of textFixtures){
      const source=stemRegion(input,true),header=Buffer.alloc(8),payload=Buffer.alloc(source.length*4);
      header.writeBigUInt64LE(BigInt(source.length));source.forEach((n,i)=>payload.writeUInt32LE(n,i*4));
      const output=spawnSync(file,[],{input:Buffer.concat([header,payload]),env:{PATH:""},timeout:10000});
      assert.equal(output.status,0,output.error?.message??output.stderr.toString());
      assert.equal(output.stdout.length,payload.length);
      assert.equal(decodedStem(Array.from({length:source.length},(_,i)=>output.stdout.readUInt32LE(i*4)),true),expected);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
