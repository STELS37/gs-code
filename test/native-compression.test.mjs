import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import * as zlib from "node:zlib";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";

const source=readFileSync(new URL("../src/stdlib/compression.gs",import.meta.url),"utf8");
const program=compileNative(source),linux=process.platform==="linux"&&process.arch==="x64";
const workspace=2048,start=workspace*4;
const regionOptions={kind:"u32",zeroOwned:true,entryDomains:{n:[0,4294967295],operation:[0,2],format:[0,2]},
  outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}};
const compressors=[zlib.deflateRawSync,zlib.deflateSync,zlib.gzipSync];
const decompressors=[zlib.inflateRawSync,zlib.inflateSync,zlib.gunzipSync];
function pack(input){const b=Buffer.alloc(Math.ceil(input.length/4)*4);Buffer.from(input).copy(b);return b;}
function words(input){const b=pack(input);return Array.from({length:b.length/4},(_,i)=>BigInt(b.readUInt32LE(4*i)));}
function model(input,operation=0,format=0,capacity=4096,fill=0){
  const result=runNativeProgram(program,"compression_transform",{s:Array(workspace+Math.ceil(capacity/4)).fill(BigInt(fill)),
    b:words(input),n:BigInt(input.length),operation:BigInt(operation),format:BigInt(format)});
  const b=Buffer.alloc(result.length*4);result.forEach((v,i)=>b.writeUInt32LE(Number(v),4*i));
  const status=Number(result[0]),count=Number(result[2]);
  return {status,count,consumed:Number(result[22]),members:Number(result[23]),words:result,buffer:b,
    output:status===1?b.subarray(start,start+count):Buffer.alloc(0)};
}
function checksum(name,b,previous){return Number(runNativeProgram(program,name,{b:words(b),start:0n,n:BigInt(b.length),previous:BigInt(previous)}));}
function crc(b,previous=0){let c=(previous^0xffffffff)>>>0;for(const v of b){c^=v;for(let i=0;i<8;i++)c=c&1?0xedb88320^(c>>>1):c>>>1;}return (c^0xffffffff)>>>0;}
function adler(b,previous=1){let lo=previous&65535,hi=previous>>>16;for(const v of b){lo=(lo+v)%65521;hi=(hi+lo)%65521;}return (hi*65536+lo)>>>0;}
function check(input,expected,format=0){const r=model(input,0,format,expected.length);assert.equal(r.status,1,input.toString("hex").slice(0,100));assert.deepEqual(r.output,expected);return r;}
function frame(input,operation=0,format=0,capacity=1024*1024){
  const data=pack(input),head=Buffer.alloc(40);
  [workspace+Math.ceil(capacity/4),data.length/4,input.length,operation,format].forEach((v,i)=>head.writeBigUInt64LE(BigInt(v),8*i));
  return Buffer.concat([head,data]);
}
function temporary(fn){const dir=mkdtempSync(join(tmpdir(),"gs-compression-"));try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}}
function bitStream(){const out=[];let pending=0,count=0;return {
  put(value,n){for(let i=0;i<n;i++){pending|=((value>>>i)&1)<<count;if(++count===8){out.push(pending);pending=0;count=0;}}},
  end(){return Buffer.from(count?[...out,pending]:out);}
};}
function reverse(value,n){let out=0;for(let i=0;i<n;i++)out=(out<<1)|((value>>>i)&1);return out;}
function symbol(bits,value){const length=value<144?8:value<256?9:value<280?7:8,
  code=value<144?48+value:value<256?256+value:value<280?value-256:value-88;bits.put(reverse(code,length),length);}
function dynamicEmpty(){
  const bits=bitStream();bits.put(5,3);bits.put(0,5);bits.put(0,5);bits.put(14,4);
  for(const length of [0,0,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,2])bits.put(length,3);
  bits.put(3,2);bits.put(127,7);bits.put(3,2);bits.put(107,7);
  bits.put(1,2);bits.put(0,1);bits.put(0,1);return bits.end();
}
function malformedDynamic(lengths,emit){const bits=bitStream();bits.put(5,3);bits.put(0,5);bits.put(0,5);bits.put(0,4);
  for(const length of lengths)bits.put(length,3);emit?.(bits);return bits.end();}
function fixedMatch(distance,length=3){
  const bits=bitStream();bits.put(3,3);symbol(bits,length===258?285:257);
  const log=Math.floor(Math.log2(distance-1)),code=distance<=4?distance-1:2*log+(((distance-1)>>>(log-1))&1),
    extra=code<4?0:(code>>>1)-1,base=code<4?code+1:1+((2+(code&1))<<extra);
  bits.put(reverse(code,5),5);bits.put(distance-base,extra);symbol(bits,256);return bits.end();
}
function storedPrefix(data){const head=Buffer.alloc(5);head[0]=0;head.writeUInt16LE(data.length,1);head.writeUInt16LE(65535-data.length,3);return Buffer.concat([head,data]);}
function gzipMember(raw,payload){const trailer=Buffer.alloc(8);trailer.writeUInt32LE(crc(payload));trailer.writeUInt32LE(payload.length,4);
  return Buffer.concat([Buffer.from([31,139,8,0,0,0,0,0,0,255]),raw,trailer]);}

test("GS CRC-32 and Adler-32 agree with known vectors and incremental byte partitions",()=>{
  assert.equal(checksum("compression_crc32",Buffer.from("123456789"),0),0xcbf43926);
  assert.equal(checksum("compression_adler32",Buffer.from("Wikipedia"),1),0x11e60398);
  for(const b of [Buffer.alloc(0),Buffer.from("123456789"),Buffer.from(Array.from({length:256},(_,i)=>i))]){
    assert.equal(checksum("compression_crc32",b,0),crc(b));assert.equal(checksum("compression_adler32",b,1),adler(b));
    const split=Math.floor(b.length/2);
    assert.equal(checksum("compression_crc32",b.subarray(split),checksum("compression_crc32",b.subarray(0,split),0)),crc(b));
    assert.equal(checksum("compression_adler32",b.subarray(split),checksum("compression_adler32",b.subarray(0,split),1)),adler(b));
  }
});
test("GS inflate decodes stored, fixed and dynamic trees in all three containers",()=>{
  const payloads=[Buffer.alloc(0),Buffer.from("a"),Buffer.from("hello hello hello"),
    Buffer.from("the quick brown fox and the lazy dog. ".repeat(2)),Buffer.from(Array.from({length:256},(_,i)=>i))];
  const seen=new Set();
  for(const raw of payloads)for(const options of [{level:0},{strategy:zlib.constants.Z_FIXED},{level:9}])for(let format=0;format<3;format++){
    const input=compressors[format](raw,options);check(input,raw,format);
    if(format===0)seen.add((input[0]>>>1)&3);
  }
  let seed=0x12345678;
  const biased=Buffer.from(Array.from({length:128},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return 65+((seed>>>24)%17);}));
  for(let format=0;format<3;format++){
    const encoded=compressors[format](biased,{level:9});check(encoded,biased,format);
    if(format===0)seen.add((encoded[0]>>>1)&3);
  }
  assert.deepEqual([...seen].sort(),[0,1,2]);
});
test("GS stored-block encoding is independently readable as raw DEFLATE, zlib and gzip",()=>{
  for(const raw of [Buffer.alloc(0),Buffer.from("Native GS payload"),Buffer.from(Array.from({length:256},(_,i)=>i))])for(let format=0;format<3;format++){
    const r=model(raw,1,format,raw.length+32);assert.equal(r.status,1);assert.deepEqual(decompressors[format](r.output),raw);
    check(r.output,raw,format);
  }
});
test("GS gzip preserves all optional fields, header CRC and concatenated member boundaries",()=>{
  const a=Buffer.from("first member first member"),b=Buffer.from("second member");
  const header=Buffer.from([31,139,8,31,0,0,0,0,0,255,3,0,1,2,3,110,97,109,101,0,110,111,116,101,0]);
  const hc=Buffer.alloc(2);hc.writeUInt16LE(crc(header)&65535);
  const ordinary=zlib.gzipSync(a),custom=Buffer.concat([header,hc,ordinary.subarray(10)]);
  assert.deepEqual(zlib.gunzipSync(custom),a);check(custom,a,2);
  const joined=Buffer.concat([custom,zlib.gzipSync(b)]),r=check(joined,Buffer.concat([a,b]),2);
  assert.equal(r.members,2);assert.equal(r.consumed,joined.length);
  const bad=Buffer.from(custom);bad[header.length]^=1;assert.equal(model(bad,0,2).status,2);
});
test("GS rejects malformed blocks, invalid wrappers, checksum damage and every truncated prefix",()=>{
  for(const value of [Buffer.from([7]),Buffer.from([1,1,0,0,0,65]),Buffer.from([3,2,0])]){
    const r=model(value);assert.notEqual(r.status,1);assert.equal(r.count,0);
  }
  for(let format=0;format<3;format++){
    const good=compressors[format](Buffer.from("hello hello hello"));
    for(let end=0;end<good.length;end++){const r=model(good.subarray(0,end),0,format);assert.notEqual(r.status,1,`${format}/${end}`);assert.equal(r.count,0);}
    if(format){for(const at of [0,1,good.length-1,good.length-4]){const bad=Buffer.from(good);bad[at]^=0x40;const r=model(bad,0,format);assert.notEqual(r.status,1);assert.equal(r.count,0);}}
  }
  const dictionary=Buffer.from("hello"),input=zlib.deflateSync(Buffer.from("hello hello hello"),{dictionary});
  assert.equal(model(input,0,1).status,6);
});
test("GS output capacity is caller-owned and failed decompression publishes no prefix",()=>{
  const raw=Buffer.from("aaaaaaaaa"),input=zlib.deflateRawSync(raw);
  for(const capacity of [0,1,4,8]){const r=model(input,0,0,capacity);assert.equal(r.status,3);assert.equal(r.count,0);}
  const r=model(input,0,0,12,0xa5a5a5a5);assert.equal(r.status,1);assert.deepEqual(r.output,raw);
  assert.equal(r.buffer.subarray(start+raw.length).every(v=>v===0xa5),true);
  const withTail=Buffer.concat([input,Buffer.from([91,92,93])]),tail=check(withTail,raw);
  assert.equal(tail.consumed,input.length);
});
test("freestanding GS compression ELF interoperates with host zlib without any runtime dependency",{skip:!linux},()=>temporary(dir=>{
  const artifact=compileNativeLinuxExecutable(program,"compression_transform",{regionOptions,isolate:true});
  assert.deepEqual(verifyNativeLinuxExecutable(program,"compression_transform",artifact.image,{regionOptions,isolate:true}),artifact.manifest);
  for(const key of ["interpreter","dynamicLinker","libc"])assert.equal(artifact.manifest.runtime[key],false);
  const file=join(dir,"compression");writeFileSync(file,artifact.image,{mode:0o700});
  const launch=(input,operation,format,capacity)=>spawnSync(file,[],{input:frame(input,operation,format,capacity),env:{PATH:""},timeout:20000,maxBuffer:4*1024*1024});
  let observations=0;
  for(const length of [0,1,2,3,4,7,31,256,1024,32768,65535,65536,70000]){
    const raw=Buffer.from(Array.from({length},(_,i)=>(i*73+(i>>>8)*29)%256));
    for(let format=0;format<3;format++){
      for(const options of [{level:0},{strategy:zlib.constants.Z_FIXED},{level:9}]){
        const input=compressors[format](raw,options),r=launch(input,0,format,length);
        assert.equal(r.status,0,`${length}/${format}/${JSON.stringify(options)} ${r.stderr}`);assert.deepEqual(r.stdout,raw);observations++;
      }
      for(const operation of [1,2]){
        const encoded=launch(raw,operation,format,length*2+64);assert.equal(encoded.status,0,`${length}/${format}/${operation} ${encoded.stderr}`);
        assert.deepEqual(decompressors[format](encoded.stdout),raw);observations++;
        const restored=launch(encoded.stdout,0,format,length);assert.equal(restored.status,0);assert.deepEqual(restored.stdout,raw);observations++;
      }
    }
  }
  const repeated=Buffer.from("GS-owned compression and application runtime. ".repeat(2000));
  const reduced=launch(repeated,2,1,repeated.length+256);assert.equal(reduced.status,0);
  assert.deepEqual(zlib.inflateSync(reduced.stdout),repeated);assert.ok(reduced.stdout.length<repeated.length/10);
  console.log("GS fixed-Huffman fixture bytes",repeated.length,"->",reduced.stdout.length);
  let seed=0xa5692473;
  for(let trial=0;trial<120;trial++){
    const length=(trial*1297)%12000,alphabet=trial%3===0?256:trial%3===1?17:2;
    const raw=Buffer.from(Array.from({length},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>24)%alphabet;}));
    const format=trial%3,options={level:trial%10,strategy:[zlib.constants.Z_DEFAULT_STRATEGY,zlib.constants.Z_FIXED,zlib.constants.Z_HUFFMAN_ONLY,zlib.constants.Z_RLE][trial%4]};
    const input=compressors[format](raw,options),decoded=launch(input,0,format,length);
    assert.equal(decoded.status,0,"differential "+trial);assert.deepEqual(decoded.stdout,raw);observations++;
    const encoded=launch(raw,2,format,length*2+64);assert.equal(encoded.status,0,"compress "+trial);
    assert.deepEqual(decompressors[format](encoded.stdout),raw);observations++;
  }
  for(const input of [Buffer.from([7]),Buffer.from([3,2,0])]){const r=launch(input,0,0,128);assert.equal(r.status,3);assert.equal(r.stdout.length,0);}
  const short=launch(zlib.deflateRawSync(Buffer.alloc(1000,65)),0,0,32);assert.equal(short.status,3);assert.equal(short.stdout.length,0);
  const minimal=dynamicEmpty();assert.deepEqual(zlib.inflateRawSync(minimal),Buffer.alloc(0));
  const minimum=launch(minimal,0,0,0);assert.equal(minimum.status,0);assert.equal(minimum.stdout.length,0);observations++;
  const malformed=[malformedDynamic([1,1,1,0]),malformedDynamic([0,0,0,1]),
    malformedDynamic([1,0,0,1],b=>{b.put(1,1);b.put(0,2);}),
    malformedDynamic([0,0,1,1],b=>{b.put(1,1);b.put(127,7);b.put(1,1);b.put(127,7);}),
    malformedDynamic([0,0,1,1],b=>{b.put(1,1);b.put(127,7);b.put(1,1);b.put(107,7);b.put(0,1);b.put(0,1);})];
  for(const reserved of [286,287]){const bits=bitStream();bits.put(3,3);symbol(bits,reserved);malformed.push(bits.end());}
  for(const reserved of [30,31]){const bits=bitStream();bits.put(3,3);symbol(bits,257);bits.put(reverse(reserved,5),5);malformed.push(bits.end());}
  for(const input of malformed){assert.throws(()=>zlib.inflateRawSync(input));const r=launch(input,0,0,128);assert.equal(r.status,3);assert.equal(r.stdout.length,0);observations++;}
  for(const distance of [1,2,3,4,5,6,7,8,9,16,17,31,32,33,255,256,257,1024,16384,32767,32768]){
    const prefix=Buffer.from(Array.from({length:distance},(_,i)=>(i*53)%256)),length=distance<8?258:3;
    const input=Buffer.concat([storedPrefix(prefix),fixedMatch(distance,length)]),expected=zlib.inflateRawSync(input),r=launch(input,0,0,expected.length);
    assert.equal(r.status,0,"distance "+distance);assert.deepEqual(r.stdout,expected);observations++;
  }
  const member=Buffer.from("ABC"),foreign=Buffer.concat([zlib.gzipSync(member),gzipMember(fixedMatch(3),member)]);
  assert.throws(()=>zlib.gunzipSync(foreign));const isolated=launch(foreign,0,2,100);assert.equal(isolated.status,3);assert.equal(isolated.stdout.length,0);observations++;
  for(let format=0;format<3;format++){
    const input=compressors[format](Buffer.from("truncation boundary"));
    for(let end=0;end<input.length;end++){const r=launch(input.subarray(0,end),0,format,128);assert.equal(r.status,3);assert.equal(r.stdout.length,0);observations++;}
  }
  const changed=Buffer.from(artifact.image);changed[changed.length-1]^=1;
  assert.throws(()=>verifyNativeLinuxExecutable(program,"compression_transform",changed,{regionOptions,isolate:true}));
  console.log("freestanding compression observations",observations,"ELF bytes",artifact.image.length);
}));
test("compression public region contracts preserve the caller's arena extent",async()=>{
  const verifier=await createNativeVerifier({solver:"native"});
  try{const proof=await verifier.checkProgram(program);for(const f of program.functions.filter(f=>f.ensures.length))
    assert.equal(proof.functions.find(p=>p.name===f.name)?.status,"proven",f.name);
  }finally{await verifier.close();}
});


test("application compression example composes with the canonical library and verifies its contracts",async()=>{
  const example=readFileSync(new URL("../examples/native-compression.gs",import.meta.url),"utf8"),combined=compileNative(source+"\n"+example),verifier=await createNativeVerifier({solver:"native"});
  try{const proof=await verifier.checkProgram(combined);for(const name of ["gzip_compress","gzip_expand","zlib_uncompressed"])
    assert.equal(proof.functions.find(f=>f.name===name)?.status,"proven",name);
  }finally{await verifier.close();}
});
