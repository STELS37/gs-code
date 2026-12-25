import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {deflateSync,inflateSync,constants} from "node:zlib";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {readSelfhostSource,selfhostSourcePaths} from "../src/selfhost/modules.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {pngDecodeModule,pngDecodeBootstrapTargets,pngDecodeExecutableTargets} from "../src/selfhost/modules.mjs";
const rasterPNGDecodeElf=fileURLToPath(new URL("../selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode.elf",import.meta.url));
class NativePNGDecodeError extends Error {
  constructor(stage,status){super(`GS PNG  rejected the image: `);this.name="NativePNGDecodeError";this.stage=stage;this.status=status;}
}
function withPngTempFile(input,fn){
  if(!(input instanceof Uint8Array))throw new TypeError("PNG input must be a Uint8Array");
  if(input.byteLength>0xffffffff)throw new RangeError("PNG input exceeds its packed-region ABI");
  const dir=mkdtempSync(join(tmpdir(),"gs-png-elf-"));
  const file=join(dir,"in.png");
  try{writeFileSync(file,input);return fn(file);}finally{rmSync(dir,{recursive:true,force:true});}
}
function inspectNativeRasterPNG(input){
  return withPngTempFile(input,file=>{
    const r=spawnSync(rasterPNGDecodeElf,["inspect",file],{env:{PATH:""},encoding:"utf8",timeout:20000});
    if(r.status!==0)throw new NativePNGDecodeError("inspect",2);
    const kv=Object.fromEntries(r.stdout.trim().split(/\s+/).map(part=>part.split("=")));
    return {width:Number(kv.width),height:Number(kv.height),bitDepth:Number(kv.bitDepth),colorType:Number(kv.colorType),
      interlaced:kv.interlaced==="true",compressedBytes:Number(kv.compressedBytes),bytesRead:Number(kv.bytesRead)};
  });
}
function decodeNativeRasterPNG(input,{outputDepth=8,maximumMemoryBytes=64*1024*1024}={}){
  if(!(input instanceof Uint8Array))throw new TypeError("PNG input must be a Uint8Array");
  if(outputDepth!==8&&outputDepth!==16)throw new RangeError("Invalid PNG output depth");
  if(!Number.isSafeInteger(maximumMemoryBytes)||maximumMemoryBytes<65536||maximumMemoryBytes>0x100000000)
    throw new RangeError("Invalid PNG memory capacity");
  return withPngTempFile(input,file=>{
    const ri=spawnSync(rasterPNGDecodeElf,["inspect",file],{env:{PATH:""},encoding:"utf8",timeout:20000});
    if(ri.status!==0)throw new NativePNGDecodeError("inspect",2);
    const kv=Object.fromEntries(ri.stdout.trim().split(/\s+/).map(part=>part.split("=")));
    const source={width:Number(kv.width),height:Number(kv.height),bitDepth:Number(kv.bitDepth),colorType:Number(kv.colorType),
      interlaced:kv.interlaced==="true",compressedBytes:Number(kv.compressedBytes),bytesRead:Number(kv.bytesRead)};
    const needed=source.width*source.height*(outputDepth===16?8:4)+1280;
    if(needed>maximumMemoryBytes)throw new RangeError("PNG regions exceed caller memory capacity");
    const rd=spawnSync(rasterPNGDecodeElf,["decode",file,"--depth",String(outputDepth)],{env:{PATH:""},timeout:20000,maxBuffer:16*1024*1024});
    if(rd.status!==0)throw new NativePNGDecodeError("decode",2);
    const rgba=new Uint8Array(rd.stdout.buffer,rd.stdout.byteOffset,rd.stdout.byteLength).slice();
    return {width:source.width,height:source.height,depth:outputDepth,channels:4,rgba,source};
  });
}
import {encodeNativeRasterPNG} from "../src/native-raster-png.mjs";

const source=readSelfhostSource(pngDecodeModule);
const program=compileNative(source),rasterPNGDecodeKernelHash=program.semanticHash,linux=process.platform==="linux"&&process.arch==="x64";
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const formats=[[0,1],[0,2],[0,4],[0,8],[0,16],[2,8],[2,16],[3,1],[3,2],[3,4],[3,8],[4,8],[4,16],[6,8],[6,16]];
const channels=color=>({0:1,2:3,3:1,4:2,6:4})[color];
const passes=[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]];
function words(input){
  const b=Buffer.alloc(Math.ceil(input.length/4)*4);Buffer.from(input).copy(b);
  return Array.from({length:b.length/4},(_,i)=>b.readUInt32LE(4*i));
}
function buffer(values){const b=Buffer.alloc(4*values.length);values.forEach((v,i)=>b.writeUInt32LE(Number(v),4*i));return b;}
function crc(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(kind,bytes=Buffer.alloc(0)){
  const data=Buffer.from(bytes),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);out.write(kind,4,"ascii");data.copy(out,8);
  out.writeUInt32BE(crc(out.subarray(4,-4)),out.length-4);return out;
}
function header(w,h,depth,color,interlace){const b=Buffer.alloc(13);b.writeUInt32BE(w);b.writeUInt32BE(h,4);b[8]=depth;b[9]=color;b[12]=interlace;return chunk("IHDR",b);}
function paeth(a,b,c){const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);return da<=db&&da<=dc?a:db<=dc?b:c;}
function prediction(filter,a,b,c){return [0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter];}
function fixture({w=5,h=6,color=6,depth=8,interlace=0,filter=(y,p)=>(y+p)%5,palette,transparency,sample,zlib={level:6},rawOverride}={}){
  const count=channels(color),max=2**depth-1;
  palette??=Array.from({length:Math.min(2**depth,4)},(_,i)=>[i*61,255-i*47,i*79]);
  sample??=(x,y,c)=>color===3?(x+y)%palette.length:(x*37+y*53+c*83+x*y*11)&max;
  const rows=[];
  for(const [pass,[x0,y0,dx,dy]] of (interlace?passes:[[0,0,1,1]]).entries()){
    if(w<=x0||h<=y0)continue;
    let previous;
    for(let y=y0,row=0;y<h;y+=dy,row++){
      const samples=[];for(let x=x0;x<w;x+=dx)for(let c=0;c<count;c++)samples.push(sample(x,y,c));
      const plain=Buffer.alloc(Math.ceil(samples.length*depth/8));
      samples.forEach((v,i)=>{if(depth===16)plain.writeUInt16BE(v,2*i);else if(depth===8)plain[i]=v;else plain[(i*depth)>>>3]|=v<<(8-depth-((i*depth)&7));});
      const f=typeof filter==="function"?filter(row,pass):filter,bpp=Math.max(1,Math.ceil(count*depth/8)),encoded=Buffer.alloc(plain.length+1);encoded[0]=f;
      for(let i=0;i<plain.length;i++)encoded[i+1]=(plain[i]-prediction(f,i>=bpp?plain[i-bpp]:0,previous?.[i]??0,i>=bpp?(previous?.[i-bpp]??0):0))&255;
      rows.push(encoded);previous=plain;
    }
  }
  const raw=rawOverride??Buffer.concat(rows),idat=deflateSync(raw,zlib),before=[header(w,h,depth,color,interlace)];
  if(color===3)before.push(chunk("PLTE",Buffer.from(palette.flatMap(p=>p.slice(0,3)))));
  if(transparency!==undefined){
    const b=Buffer.alloc(color===3?transparency.length:color===0?2:6);
    transparency.forEach((v,i)=>color===3?b[i]=v:b.writeUInt16BE(v,2*i));before.push(chunk("tRNS",b));
  }
  const assemble=parts=>Buffer.concat([signature,...before,...parts,chunk("IEND")]);
  const png=assemble([chunk("IDAT",idat)]);
  function expected(outputDepth=8){
    const result=Buffer.alloc(w*h*4*(outputDepth/8));let offset=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      let rgba,sourceDepth=depth;
      const values=Array.from({length:count},(_,c)=>sample(x,y,c));
      if(color===3){rgba=[...palette[values[0]].slice(0,3),transparency?.[values[0]]??255];sourceDepth=8;}
      else {
        const [r]=values,g=color===0||color===4?r:values[1],b=color===0||color===4?r:values[2];
        const transparent=transparency!==undefined&&values[0]===(transparency[0]&max)&&(color===0||values[1]===(transparency[1]&max)&&values[2]===(transparency[2]&max));
        const a=color===4?values[1]:color===6?values[3]:transparent?0:max;rgba=[r,g,b,a];
      }
      for(const value of rgba){const v=Math.round(value*(2**outputDepth-1)/(2**sourceDepth-1));if(outputDepth===8)result[offset++]=v;else{result.writeUInt16LE(v,offset);offset+=2;}}
    }
    return result;
  }
  return {w,h,color,depth,interlace,raw,idat,before,png,assemble,expected};
}
const model=(name,args)=>runNativeProgram(program,name,args).map(Number);
const span=s=>buffer(s).subarray(s[1],s[1]+s[2]);
function extract(input,{capacity=320+Math.ceil(input.length/4),n=input.length,fill=0}={}){
  return model("pngd_extract",{s:Array(capacity).fill(fill),b:words(input),n});
}
function expand(meta,raw,outputDepth=8,{capacity,n=raw.length,fill=0}={}){
  const rowbytes=Math.ceil(meta[3]*meta[5]*channels(meta[6])/8);
  capacity??=320+meta[3]*meta[4]*(outputDepth/8)+Math.ceil(2*rowbytes/4);
  return model("pngd_expand",{s:Array(capacity).fill(fill),meta,scan:words(raw),n,outputDepth});
}
function decodeModel(f,outputDepth=8){
  const meta=extract(f.png);assert.equal(meta[0],1,`extract ${f.color}/${f.depth}/${f.interlace}`);
  assert.deepEqual(span(meta),f.idat);assert.deepEqual(meta.slice(3,8),[f.w,f.h,f.depth,f.color,f.interlace]);
  const raw=inflateSync(span(meta));assert.deepEqual(raw,f.raw);
  const out=expand(meta,raw,outputDepth);assert.equal(out[0],1,`expand ${f.color}/${f.depth}/${f.interlace}/${outputDepth}`);
  assert.deepEqual(span(out),f.expected(outputDepth));return {meta,out};
}

test("GS PNG reconstructs every legal color/depth pair, both output depths and Adam7",()=>{
  for(const [color,depth] of formats)for(const interlace of [0,1]){
    const transparency=color===3?[0,129]:color===0?[0]:color===2?[0,83,166]:undefined;
    const f=fixture({color,depth,interlace,transparency});
    decodeModel(f,8);decodeModel(f,16);
  }
});
test("GS PNG reverses all five filters including first-row and sub-byte boundaries",()=>{
  for(let filter=0;filter<5;filter++)for(const [color,depth] of [[0,1],[0,2],[0,4],[2,16],[3,2],[4,8],[6,8]])
    decodeModel(fixture({w:7,h:3,color,depth,filter}));
  for(const [w,h] of [[1,1],[1,8],[8,1],[2,2],[2,3],[3,2],[3,5],[5,3],[7,7],[8,8],[9,9]])
    decodeModel(fixture({w,h,color:0,depth:2,interlace:1}));
});
test("GS PNG preserves sixteen-bit transparency precision and masks unused tRNS bits",()=>{
  for(const color of [0,2]){
    const key=color===0?[0x1234]:[0x1234,0x2345,0x3456];
    const f=fixture({w:2,h:1,color,depth:16,transparency:key,sample:(x,y,c)=>key[c]+x});
    for(const outputDepth of [8,16]){const {out}=decodeModel(f,outputDepth),b=span(out);assert.equal(outputDepth===8?b[3]:b.readUInt16LE(6),0);assert.equal(outputDepth===8?b[7]:b.readUInt16LE(14),outputDepth===8?255:65535);}
  }
  decodeModel(fixture({w:3,h:1,color:0,depth:2,transparency:[0xfffe],sample:x=>x}));
  decodeModel(fixture({w:2,h:1,color:2,depth:8,transparency:[0xff12,0xff34,0xff56],sample:(x,y,c)=>[0x12,0x34,0x56][c]+x}));
});
test("GS PNG joins IDAT at every byte boundary including empty chunks and split trailers",()=>{
  const f=fixture({w:3,h:2});
  for(let split=0;split<=f.idat.length;split++){
    const input=f.assemble([chunk("IDAT",f.idat.subarray(0,split)),chunk("IDAT"),chunk("IDAT",f.idat.subarray(split))]);
    const meta=extract(input);assert.equal(meta[0],1);assert.deepEqual(span(meta),f.idat);assert.equal(meta[21],input.length);
  }
  const input=f.assemble([...f.idat].map(v=>chunk("IDAT",Buffer.from([v]))));
  assert.deepEqual(span(extract(input)),f.idat);
});
test("GS PNG validates signatures, CRCs, lengths, critical chunks and structural ordering",()=>{
  const f=fixture({w:2,h:1}),reject=input=>{const r=extract(input);assert.notEqual(r[0],1,input.toString("hex"));assert.equal(r[2],0);};
  for(let length=0;length<f.png.length;length++)reject(f.png.subarray(0,length));
  for(let i=0;i<f.png.length;i++){const bad=Buffer.from(f.png);bad[i]^=1;reject(bad);}
  const joinChunks=(...chunks)=>Buffer.concat([signature,...chunks]);
  const H=f.before[0],D=chunk("IDAT",f.idat),E=chunk("IEND");
  for(const input of [joinChunks(D,H,E),joinChunks(H,H,D,E),joinChunks(H,E),joinChunks(H,D,chunk("IEND",Buffer.from([1]))),
    joinChunks(H,D,chunk("tEXt",Buffer.from("x\0y")),D,E),joinChunks(H,D,E,E),Buffer.concat([f.png,Buffer.from([0])]),
    joinChunks(H,chunk("PLTE",Buffer.from([1,2])),D,E),joinChunks(H,D,chunk("PLTE",Buffer.from([1,2,3])),E),
    joinChunks(H,chunk("tRNS",Buffer.from([0,0,0,0,0,0])),D,E),joinChunks(H,chunk("ab1d"),D,E)])reject(input);
  const critical=extract(joinChunks(H,chunk("ABCD"),D,E));assert.equal(critical[0],6);
  // A lowercase reserved letter in an unknown ancillary chunk is ignored
  // by a decoder, as required for forward-compatible PNG chunk handling.
  assert.equal(extract(joinChunks(H,chunk("abca",Buffer.from([1,2,3])),D,E))[0],1);
  const invalidHeader=Buffer.from(H);invalidHeader.writeUInt32BE(0,8);invalidHeader.writeUInt32BE(crc(invalidHeader.subarray(4,-4)),invalidHeader.length-4);
  reject(joinChunks(invalidHeader,D,E));
  const indexed=fixture({color:3,depth:1,w:1,h:1});
  reject(joinChunks(indexed.before[0],chunk("IDAT",indexed.idat),E));
  reject(joinChunks(indexed.before[0],chunk("PLTE",Buffer.alloc(9)),chunk("IDAT",indexed.idat),E));
  reject(joinChunks(indexed.before[0],chunk("tRNS",Buffer.from([0])),indexed.before[1],chunk("IDAT",indexed.idat),E));
  reject(joinChunks(indexed.before[0],indexed.before[1],chunk("tRNS",Buffer.from([0,1,2])),chunk("IDAT",indexed.idat),E));
});
test("GS PNG reports caller-owned capacity, exact scanline extent and malformed samples without a prefix",()=>{
  const f=fixture({w:3,h:2}),meta=extract(f.png);
  for(const capacity of [0,1,319,320]){const r=extract(f.png,{capacity});if(capacity)assert.equal(r[0],3);if(capacity>2)assert.equal(r[2],0);assert.equal(r.length,capacity);}
  for(const n of [-1,f.png.length+5,4294967296])assert.equal(extract(f.png,{n})[0],4);
  for(const capacity of [0,1,319,320,325]){const r=expand(meta,f.raw,8,{capacity});if(capacity)assert.equal(r[0],3);if(capacity>2)assert.equal(r[2],0);}
  for(const raw of [f.raw.subarray(0,-1),Buffer.concat([f.raw,Buffer.from([0])]),Buffer.from([5,...f.raw.subarray(1)])]){const r=expand(meta,raw);assert.notEqual(r[0],1);assert.equal(r[2],0);}
  const badMeta=meta.slice();badMeta[31]=0;assert.equal(expand(badMeta,f.raw)[0],4);
  const huge=meta.slice();huge[3]=2147483647;huge[4]=2147483647;assert.equal(expand(huge,f.raw,16,{capacity:400})[0],3);
  const palette=fixture({w:1,h:1,color:3,depth:2,palette:[[1,2,3]],sample:()=>3}),pm=extract(palette.png);
  const rejected=expand(pm,palette.raw);assert.equal(rejected[0],2);assert.equal(rejected[2],0);
  const clean=expand(meta,f.raw,8,{capacity:400,fill:0xa5a5a5a5});assert.equal(clean[0],1);assert.deepEqual(span(clean),f.expected());
  const scratchEnd=1280+4*f.w*f.h+2*Math.ceil(f.w*f.depth*channels(f.color)/8);
  assert.equal(buffer(clean).subarray(scratchEnd).every(v=>v===0xa5),true);
});

function request(capacity,inputs,scalars){
  const arrays=inputs.map(input=>Array.isArray(input)?buffer(input):buffer(words(input))),head=Buffer.alloc(8*(1+arrays.length+scalars.length));
  [capacity,...arrays.map(b=>b.length/4),...scalars].forEach((v,i)=>head.writeBigInt64LE(BigInt(v),8*i));return Buffer.concat([head,...arrays]);
}
test("freestanding GS PNG stages and native DEFLATE reconstruct independent fixtures without Node at runtime",{skip:!linux},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-png-decode-")),artifacts={};let calls=0;
  try{
    for(const name of ["pngd_extract","pngd_expand","compression_inflate"]){
      const entryDomains={n:[0,4294967295],...(name==="pngd_expand"?{outputDepth:[8,16]}:name==="compression_inflate"?{format:[0,2]}:{})};
      const regionOptions={kind:"u32",zeroOwned:true,entryDomains};
      const a=compileNativeLinuxExecutable(program,name,{regionOptions,isolate:true});
      assert.deepEqual(verifyNativeLinuxExecutable(program,name,a.image,{regionOptions,isolate:true}),a.manifest);
      for(const key of ["interpreter","dynamicLinker","libc"])assert.equal(a.manifest.runtime[key],false);
      const file=join(dir,name);writeFileSync(file,a.image,{mode:0o700});artifacts[name]={...a,file,regionOptions};
    }
    const launch=(name,capacity,inputs,scalars)=>{
      const r=spawnSync(artifacts[name].file,[],{input:request(capacity,inputs,scalars),env:{PATH:""},timeout:20000,maxBuffer:16*1024*1024});
      assert.equal(r.status,0,`${name}: ${r.error?.message??r.stderr} ${r.signal}`);assert.equal(r.stdout.length,capacity*4);calls++;
      return Array.from({length:capacity},(_,i)=>r.stdout.readUInt32LE(4*i));
    };
    const run=f=>{
      const meta=launch("pngd_extract",320+Math.ceil(f.png.length/4),[f.png],[f.png.length]);assert.equal(meta[0],1);assert.deepEqual(span(meta),f.idat);
      const raw=launch("compression_inflate",2048+Math.ceil(f.raw.length/4),[span(meta)],[f.idat.length,1]);assert.equal(raw[0],1);assert.deepEqual(span(raw),f.raw);assert.equal(raw[22],f.idat.length);
      for(const outputDepth of [8,16]){
        const capacity=320+f.w*f.h*(outputDepth/8)+Math.ceil(2*Math.ceil(f.w*f.depth*channels(f.color)/8)/4);
        const out=launch("pngd_expand",capacity,[meta.slice(0,320),span(raw)],[f.raw.length,outputDepth]);assert.equal(out[0],1);assert.deepEqual(span(out),f.expected(outputDepth));
      }
    };
    for(const [color,depth] of formats)for(const interlace of [0,1])run(fixture({w:9,h:9,color,depth,interlace,transparency:color===3?[0,128]:undefined}));
    for(const zlib of [{level:0},{strategy:constants.Z_FIXED},{level:9}])run(fixture({w:128,h:96,color:6,depth:16,interlace:1,zlib}));
    const f=fixture({w:3,h:2});
    const meta=launch("pngd_extract",400,[f.png],[f.png.length]);assert.deepEqual(meta,extract(f.png,{capacity:400}));
    const cap=400,native=launch("pngd_expand",cap,[meta,f.raw],[f.raw.length,8]);assert.deepEqual(native,expand(meta,f.raw,8,{capacity:cap}));
    for(const input of [f.png.subarray(0,-1),Buffer.concat([f.png,Buffer.from([0])])]){const r=launch("pngd_extract",400,[input],[input.length]);assert.notEqual(r[0],1);assert.equal(r[2],0);}
    const bad=Buffer.from(f.raw);bad[0]=5;const r=launch("pngd_expand",400,[meta,bad],[bad.length,8]);assert.equal(r[0],2);assert.equal(r[2],0);
    const corrupt=Buffer.from(artifacts.pngd_expand.image);corrupt[corrupt.length-1]^=1;
    assert.throws(()=>verifyNativeLinuxExecutable(program,"pngd_expand",corrupt,{regionOptions:artifacts.pngd_expand.regionOptions,isolate:true}));
    console.log("native PNG observations",calls,"ELF bytes",Object.fromEntries(Object.entries(artifacts).map(([k,a])=>[k,a.image.length])));
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("GS PNG public region contracts preserve caller arena extent",async()=>{
  const verifier=await createNativeVerifier({solver:"native"});
  try{const proof=await verifier.checkProgram(program);for(const name of ["pngd_inspect","pngd_extract","pngd_plan","pngd_expand","pngd_expand_at","pngd_finish"])
    assert.equal(proof.functions.find(f=>f.name===name)?.status,"proven",name);
  }finally{await verifier.close();}
});

test("GS PNG inspection and resource plans share framing semantics without retaining compressed data",()=>{
  for(const [color,depth] of formats)for(const interlace of [0,1]){
    const f=fixture({w:7,h:9,color,depth,interlace}),meta=extract(f.png),
      inspected=model("pngd_inspect",{s:Array(320).fill(0xa5a5a5a5),b:words(f.png),n:f.png.length});
    assert.equal(inspected[0],1);assert.equal(inspected[2],0);assert.equal(inspected[28],f.idat.length);
    assert.deepEqual(inspected.slice(3,8),meta.slice(3,8));assert.equal(inspected[21],f.png.length);
    if(color===3)assert.deepEqual(inspected.slice(64,64+meta[10]),meta.slice(64,64+meta[10]));
    for(const outputDepth of [8,16]){
      const plan=model("pngd_plan",{s:Array(320).fill(0),meta:inspected,outputDepth});
      const rowbytes=Math.ceil(f.w*depth*channels(color)/8),outputBytes=f.w*f.h*4*(outputDepth/8);
      assert.equal(plan[0],1);assert.deepEqual(plan.slice(32,40),[f.idat.length,f.raw.length,outputBytes,
        2048+Math.ceil(f.raw.length/4),320+outputBytes/4+Math.ceil(2*rowbytes/4),rowbytes,depth,color]);
      const prefixed=Buffer.concat([Buffer.from([1,2,3,4,5,6,7]),f.raw,Buffer.from([9,8])]),
        out=model("pngd_expand_at",{s:Array(plan[36]).fill(0),meta,scan:words(prefixed),start:7,n:f.raw.length,outputDepth});
      assert.equal(out[0],1);assert.deepEqual(span(out),f.expected(outputDepth));
    }
  }
  const f=fixture(),meta=extract(f.png),huge=meta.slice();huge[3]=huge[4]=2147483647;
  assert.equal(model("pngd_plan",{s:Array(320).fill(0),meta:huge,outputDepth:16})[0],3);
  for(const outputDepth of [0,7,9,32])assert.equal(model("pngd_plan",{s:Array(320).fill(0),meta,outputDepth})[0],4);
  const rgb=fixture({color:2,depth:8}),bad=Buffer.concat([signature,rgb.before[0],chunk("tRNS",Buffer.alloc(6)),chunk("PLTE",Buffer.from([1,2,3])),chunk("IDAT",rgb.idat),chunk("IEND")]);
  assert.equal(extract(bad)[0],2);
});
test("GS PNG consumes the inflater arena directly and rejects zlib prefixes, checksums and size mismatches",()=>{
  const f=fixture({w:7,h:5,color:6,depth:16,interlace:1}),meta=extract(f.png),
    plan=model("pngd_plan",{s:Array(320).fill(0),meta,outputDepth:16}),
    inflated=model("compression_inflate",{s:Array(plan[35]).fill(0),b:words(f.idat),n:f.idat.length,format:1});
  const finish=input=>model("pngd_finish",{s:Array(plan[36]).fill(0),meta,inflated:input,outputDepth:16});
  const out=finish(inflated);assert.equal(out[0],1);assert.deepEqual(span(out),f.expected(16));
  for(const [word,value,status] of [[0,2,2],[0,3,3],[0,5,5],[0,6,2],[1,0,4],[2,f.raw.length-1,5],[5,0,4],[22,f.idat.length-1,2]]){
    const bad=inflated.slice();bad[word]=value;const r=finish(bad);assert.equal(r[0],status);assert.equal(r[2],0);
  }
  for(const tail of [Buffer.from([0]),deflateSync(Buffer.alloc(0)),Buffer.from([1,2,3,4])]){
    const input=f.assemble([chunk("IDAT",Buffer.concat([f.idat,tail]))]);
    assert.equal(inspectNativeRasterPNG(input).compressedBytes,f.idat.length+tail.length);
    assert.throws(()=>decodeNativeRasterPNG(input),e=>e instanceof NativePNGDecodeError&&e.status===2);
  }
  const wrongAdler=Buffer.from(f.idat);wrongAdler[wrongAdler.length-1]^=1;
  assert.throws(()=>decodeNativeRasterPNG(f.assemble([chunk("IDAT",wrongAdler)])),NativePNGDecodeError);
  for(const raw of [f.raw.subarray(0,-1),Buffer.concat([f.raw,Buffer.from([0])])])
    assert.throws(()=>decodeNativeRasterPNG(f.assemble([chunk("IDAT",deflateSync(raw))])),NativePNGDecodeError);
});
test("GS PNG application adapter uses the same source for all formats and owns each returned image",()=>{
  for(const [color,depth] of formats)for(const interlace of [0,1]){
    const f=fixture({w:7,h:5,color,depth,interlace,transparency:color===3?[0,127]:undefined}),
      padded=Buffer.concat([Buffer.alloc(3,0xab),f.png,Buffer.alloc(5,0xcd)]),input=padded.subarray(3,-5);
    assert.deepEqual(inspectNativeRasterPNG(input),{width:f.w,height:f.h,bitDepth:depth,colorType:color,
      interlaced:interlace===1,compressedBytes:f.idat.length,bytesRead:f.png.length});
    for(const outputDepth of [8,16]){
      const image=decodeNativeRasterPNG(input,{outputDepth});assert.equal(image.width,f.w);assert.equal(image.height,f.h);
      assert.equal(image.depth,outputDepth);assert.equal(image.channels,4);assert.deepEqual(Buffer.from(image.rgba),f.expected(outputDepth));
    }
  }
  const f=fixture(),a=decodeNativeRasterPNG(f.png),saved=a.rgba.slice(),b=decodeNativeRasterPNG(f.png);
  b.rgba.fill(0);assert.deepEqual(a.rgba,saved);assert.notEqual(a.rgba.buffer,b.rgba.buffer);
  for(const input of [null,"png",[],new ArrayBuffer(0)])assert.throws(()=>decodeNativeRasterPNG(input),TypeError);
  for(const outputDepth of [0,7,9,17,NaN])assert.throws(()=>decodeNativeRasterPNG(f.png,{outputDepth}),RangeError);
  for(const maximumMemoryBytes of [0,65535,Infinity,0x100000001])assert.throws(()=>decodeNativeRasterPNG(f.png,{maximumMemoryBytes}),RangeError);
  const large=fixture({w:128,h:128});assert.throws(()=>decodeNativeRasterPNG(large.png,{maximumMemoryBytes:65536}),RangeError);
  assert.deepEqual(Buffer.from(decodeNativeRasterPNG(f.png,{maximumMemoryBytes:65536}).rgba),f.expected());
  withPngTempFile(f.png,file=>{
    const child=spawnSync(rasterPNGDecodeElf,["decode",file,"--depth","8"],{env:{PATH:""},timeout:20000,maxBuffer:16*1024*1024});
    assert.equal(child.status,0,child.stderr.toString());assert.equal(child.stdout.length,f.w*f.h*4);
  });
});
test("GS PNG encoder and decoder interoperate on realistic RGBA frames without a host codec",()=>{
  for(const [w,h] of [[1,1],[31,17],[128,129],[257,65]]){
    const rgba=Uint8Array.from({length:4*w*h},(_,i)=>(i*73+(i>>>8)*29+(i>>>13)*43)&255),png=encodeNativeRasterPNG(w,h,rgba),
      result=decodeNativeRasterPNG(png);
    assert.equal(result.width,w);assert.equal(result.height,h);assert.deepEqual(result.rgba,rgba);
  }
});
test("GS PNG matches Pillow as an independent PNG implementation",t=>{
  const fixtures=formats.filter(([,depth])=>depth<=8).flatMap(([color,depth])=>[0,1].map(interlace=>fixture({color,depth,interlace,transparency:color===3?[0,127]:undefined}))),
    external=Array.from({length:8},(_,i)=>{const w=3+i*3,h=2+i,rgba=Buffer.from(Array.from({length:4*w*h},(_,j)=>(j*59+i*17)&255));return {w,h,rgba:rgba.toString("hex")};}),
    payload={decode:fixtures.map(f=>f.png.toString("base64")),encode:external};
  const python=spawnSync("python3",["-c",`
import sys, json, base64, io
try:
    from PIL import Image
except ImportError:
    sys.exit(77)
data=json.load(sys.stdin)
result={"decode":[],"encode":[]}
for source in data["decode"]:
    image=Image.open(io.BytesIO(base64.b64decode(source)))
    image.load()
    result["decode"].append(image.convert("RGBA").tobytes().hex())
for item in data["encode"]:
    image=Image.frombytes("RGBA",(item["w"],item["h"]),bytes.fromhex(item["rgba"]))
    stream=io.BytesIO();image.save(stream,format="PNG",compress_level=9)
    result["encode"].append(base64.b64encode(stream.getvalue()).decode("ascii"))
json.dump(result,sys.stdout)
  `],{input:JSON.stringify(payload),encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024});
  if(python.error?.code==="ENOENT"||python.status===77){t.skip("Pillow is an optional independent development oracle");return;}
  assert.equal(python.status,0,python.stderr);const result=JSON.parse(python.stdout);
  result.decode.forEach((rgba,i)=>assert.equal(rgba,fixtures[i].expected().toString("hex")));
  result.encode.forEach((png,i)=>assert.equal(Buffer.from(decodeNativeRasterPNG(Buffer.from(png,"base64")).rgba).toString("hex"),external[i].rgba));
});
test("GS PNG deterministic differential cases include nonzero padding, palettes and malformed byte streams",()=>{
  let seed=0x4753504e;const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let i=0;i<128;i++){
    const [color,depth]=formats[random(formats.length)],w=1+random(19),h=1+random(17),max=2**depth-1,
      palette=Array.from({length:Math.min(2**depth,1+random(16))},()=>[random(256),random(256),random(256)]),
      values=Array.from({length:w*h*channels(color)},()=>random(color===3?palette.length:max+1)),
      f=fixture({w,h,color,depth,interlace:random(2),filter:random(5),palette,
        transparency:color===3?palette.map(()=>random(256)):undefined,
        sample:(x,y,c)=>values[(y*w+x)*channels(color)+c],zlib:{level:[0,1,6,9][random(4)]}});
    for(const outputDepth of [8,16])assert.deepEqual(Buffer.from(decodeNativeRasterPNG(f.png,{outputDepth}).rgba),f.expected(outputDepth));
    const bad=Buffer.from(f.png),index=8+random(bad.length-8);bad[index]^=1<<random(8);
    assert.throws(()=>decodeNativeRasterPNG(bad),NativePNGDecodeError);
  }
  for(let i=0;i<64;i++){
    const randomBytes=Buffer.from(Array.from({length:random(128)},()=>random(256)));
    assert.throws(()=>decodeNativeRasterPNG(randomBytes),NativePNGDecodeError);
  }
});
test("PNG decoding source closure and all checked-in bootstrap outputs are reproducible",()=>{
  assert.deepEqual(selfhostSourcePaths(pngDecodeModule),["stdlib/compression.gs","stdlib/png-decode.gs"]);
  assert.equal(rasterPNGDecodeKernelHash,program.semanticHash);
  for(const target of pngDecodeBootstrapTargets){
    assert.equal(bootstrapTargets.filter(t=>t.output===target.output).length,1,target.output);
    const rel=target.output.startsWith("../../scripts/")?target.output.slice(3):(target.target==="linux-receipt"?target.output.replace("generated/","../scripts/legacy-archive/generated/"):target.output);
    const expected=emitBootstrapTarget(program,target,{source}),actual=readFileSync(new URL("../src/"+rel,import.meta.url),target.binary?undefined:"utf8");
    assert.deepEqual(actual,expected,target.output);
  }
});
test("checked-in PNG inspection, planning and finishing ELF artifacts perform the direct-arena pipeline",{skip:!linux},()=>{
  const outputs=new Map(pngDecodeExecutableTargets.map(t=>[t.linuxEntry,t])),dir=mkdtempSync(join(tmpdir(),"gs-png-pipeline-"));let calls=0;
  try{
    // Exercise the actual native inflater instead of paying for repeated
    // logical interpretation; the small model-oracle tests remain above.
    const regionOptions={kind:"u32",zeroOwned:true,entryDomains:{n:[0,4294967295],format:[0,2]}},
      inflater=compileNativeLinuxExecutable(program,"compression_inflate",{regionOptions,isolate:true}),inflateFile=join(dir,"inflate.elf");
    assert.deepEqual(verifyNativeLinuxExecutable(program,"compression_inflate",inflater.image,{regionOptions,isolate:true}),inflater.manifest);
    writeFileSync(inflateFile,inflater.image,{mode:0o700});
    const launch=(entry,capacity,inputs,scalars,raw=false)=>{
      const target=outputs.get(entry),file=entry==="compression_inflate"?inflateFile:
        fileURLToPath(new URL("../src/generated/"+target.name+".elf",import.meta.url)),
        r=spawnSync(file,[],{input:request(capacity,inputs,scalars),env:{PATH:""},timeout:20000,maxBuffer:8*1024*1024});
      calls++;if(raw)return r;
      assert.equal(r.status,0,`${entry}: ${r.error?.message??r.stderr}`);assert.equal(r.stdout.length,4*capacity);return words(r.stdout);
    };
    for(const [color,depth] of formats){
      const f=fixture({w:7,h:9,color,depth,interlace:1}),meta=launch("pngd_extract",320+Math.ceil(f.png.length/4),[f.png],[f.png.length]),
        inspect=launch("pngd_inspect",320,[f.png],[f.png.length]);
      assert.equal(inspect[0],1);assert.equal(inspect[2],0);assert.equal(inspect[28],f.idat.length);
      for(const outputDepth of [8,16]){
        const plan=launch("pngd_plan",320,[meta],[outputDepth]);assert.equal(plan[0],1);
        const inflated=launch("compression_inflate",plan[35],[f.idat],[f.idat.length,1]),
          result=launch("pngd_finish",plan[36],[meta,inflated],[outputDepth],true);
        assert.equal(result.status,0,result.stderr.toString());assert.deepEqual(result.stdout,f.expected(outputDepth));
        inflated[22]--;
        const rejected=launch("pngd_finish",plan[36],[meta,inflated],[outputDepth],true);
        assert.equal(rejected.status,3);assert.equal(rejected.stdout.length,0);
      }
    }
    console.log("checked-in PNG native observations",calls);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
