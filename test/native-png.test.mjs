import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {inflateSync} from "node:zlib";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {readSelfhostSource,readRegisteredNativeSource} from "../src/selfhost/modules.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {compressionBootstrapTargets,pngModule,pngRegionOptions} from "../src/stdlib/compression-targets.mjs";
import {encodeNativeRasterPNG,rasterPNGKernelHash,rasterPNGWorkspaceBytes} from "../src/native-raster-png.mjs";
import {kernelHex} from "../scripts/legacy-archive/generated/native-png.mjs";
import {manifest} from "../scripts/legacy-archive/generated/native-png-linux.mjs";
const source=readSelfhostSource(pngModule),program=compileNative(source),linux=process.platform==="linux"&&process.arch==="x64";
const nativePath=fileURLToPath(new URL("../src/generated/native-png-linux.elf",import.meta.url));
function crc32(b){let crc=0xffffffff;for(const v of b){crc^=v;for(let i=0;i<8;i++)crc=crc&1?0xedb88320^(crc>>>1):crc>>>1;}return (crc^0xffffffff)>>>0;}
function decodePNG(b,width,height){
  assert.deepEqual(b.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]));
  let at=8;const names=[],idat=[];
  while(at<b.length){
    assert.ok(b.length-at>=12);const n=b.readUInt32BE(at),name=b.toString("ascii",at+4,at+8);
    assert.ok(n<=b.length-at-12);names.push(name);
    assert.equal(b.readUInt32BE(at+8+n),crc32(b.subarray(at+4,at+8+n)),name+" CRC");
    if(name==="IHDR"){
      assert.equal(n,13);assert.equal(b.readUInt32BE(at+8),width);assert.equal(b.readUInt32BE(at+12),height);
      assert.deepEqual(b.subarray(at+16,at+21),Buffer.from([8,6,0,0,0]));
    }
    if(name==="IDAT")idat.push(b.subarray(at+8,at+8+n));
    if(name==="IEND")assert.equal(n,0);at+=n+12;
  }
  assert.deepEqual(names,["IHDR","IDAT","IEND"]);assert.equal(at,b.length);
  const raw=inflateSync(Buffer.concat(idat)),stride=4*width;
  assert.equal(raw.length,(stride+1)*height);
  const rgba=Buffer.alloc(stride*height);
  for(let y=0;y<height;y++){assert.equal(raw[y*(stride+1)],0);raw.copy(rgba,y*stride,y*(stride+1)+1,(y+1)*(stride+1));}
  return rgba;
}
function frame(rgba,width,height,capacity=128+rgba.length*3+height*4){
  const header=Buffer.alloc(32),words=2048+Math.ceil(capacity/4);
  [words,rgba.length/4,width,height].forEach((v,i)=>header.writeBigUInt64LE(BigInt(v),8*i));
  return Buffer.concat([header,rgba]);
}
function image(width,height,kind){
  let seed=0x53504e47;
  return Buffer.from(Array.from({length:width*height*4},(_,i)=>{
    if(kind===0)return [22,93,177,255][i%4];
    if(kind===1)return (i*37+(i>>>6)*23)%256;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24;
  }));
}
test("registered GS compression and PNG sources reproduce every selected bootstrap target",()=>{
  for(const target of compressionBootstrapTargets){
    assert.ok(bootstrapTargets.some(t=>t.output===target.output));
    const p=compileNative(readSelfhostSource(target)),rel=target.target==="linux-receipt"?target.output.replace("generated/","../scripts/legacy-archive/generated/"):target.output,actual=readFileSync(new URL("../src/"+rel,import.meta.url));
    assert.deepEqual(actual,Buffer.from(emitBootstrapTarget(p,target)),target.output);
  }
  assert.equal(readRegisteredNativeSource(fileURLToPath(new URL("../src/stdlib/png.gs",import.meta.url))),source);
  assert.equal(rasterPNGKernelHash,program.semanticHash);
  assert.equal(rasterPNGWorkspaceBytes,4*Number(runNativeProgram(program,"compression_workspace",{})));
  const imports=WebAssembly.Module.imports(new WebAssembly.Module(Buffer.from(kernelHex,"hex")));
  assert.deepEqual(imports,[{module:"env",name:"memory",kind:"memory"}]);
  const actual=readFileSync(nativePath);
  assert.deepEqual(verifyNativeLinuxExecutable(program,"png_encode",actual,{regionOptions:pngRegionOptions,isolate:true}),manifest);
  for(const key of ["interpreter","dynamicLinker","libc"])assert.equal(manifest.runtime[key],false);
});
test("GS-owned PNG round-trips RGBA, row boundaries, alpha and large borrowed input offsets",()=>{
  for(const [w,h] of [[1,1],[2,3],[7,11],[32,32],[33,31],[511,3],[3,1025],[256,128]])for(const kind of [0,1,2]){
    const rgba=image(w,h,kind),prior=Buffer.from(rgba),png=encodeNativeRasterPNG(w,h,rgba);
    assert.deepEqual(decodePNG(png,w,h),rgba);assert.deepEqual(rgba,prior);
  }
});
test("host PNG adapter is byte-identical to a freestanding native GS executable",{skip:!linux},()=>{
  for(const [w,h] of [[1,1],[7,11],[32,32],[33,31],[1024,2],[2,1024],[256,128]])for(const kind of [0,1,2]){
    const rgba=image(w,h,kind),result=spawnSync(nativePath,[],{input:frame(rgba,w,h),env:{PATH:""},timeout:10000,maxBuffer:4*1024*1024});
    assert.equal(result.status,0,result.error?.message??String(result.stderr));
    assert.deepEqual(result.stdout,encodeNativeRasterPNG(w,h,rgba));assert.deepEqual(decodePNG(result.stdout,w,h),rgba);
  }
});
test("semantic GS evaluation and physical PNG agree on a complete one-pixel image",()=>{
  const rgba=Buffer.from([1,22,33,99]),state=runNativeProgram(program,"png_encode",{
    s:Array(2080).fill(0n),rgba:[BigInt(rgba.readUInt32LE())],width:1n,height:1n});
  assert.equal(state[0],1n);const bytes=Buffer.alloc(state.length*4);
  state.forEach((v,i)=>bytes.writeUInt32LE(Number(v),i*4));
  assert.deepEqual(bytes.subarray(Number(state[1]),Number(state[1]+state[2])),encodeNativeRasterPNG(1,1,rgba));
});
test("PNG output survives workspace reuse and packed input subarrays without ownership aliasing",()=>{
  const backing=image(17,9,2),view=backing.subarray(4,4+4*8*8),first=encodeNativeRasterPNG(8,8,view),saved=Buffer.from(first);
  encodeNativeRasterPNG(256,256,image(256,256,1));encodeNativeRasterPNG(1,1,Buffer.from([0,1,2,3]));
  assert.deepEqual(first,saved);assert.deepEqual(decodePNG(first,8,8),view);
});
test("PNG malformed geometry and capacity failures do not publish a partial image",{skip:!linux},()=>{
  const rgba=image(2,2,0);
  for(const args of [[rgba,2,2,0],[rgba,2,2,32],[rgba,3,2,256],[rgba,0,2,256],[rgba,1073741823,1073741823,256]]){
    const r=spawnSync(nativePath,[],{input:frame(...args),timeout:5000,env:{PATH:""}});
    assert.notEqual(r.status,0);assert.equal(r.stdout.length,0);
  }
  for(const [w,h,b] of [[0,1,Buffer.alloc(0)],[1.5,1,Buffer.alloc(4)],[1,NaN,Buffer.alloc(4)],[1,1,Buffer.alloc(3)],[1,1,[0,0,0,0]]])
    assert.throws(()=>encodeNativeRasterPNG(w,h,b),/Invalid PNG framebuffer/);
});


test("PNG chooses fixed coding for repetition and bounded stored blocks for noisy frames",()=>{
  const solid=image(32,32,0),noise=image(256,128,2),a=encodeNativeRasterPNG(32,32,solid),b=encodeNativeRasterPNG(256,128,noise);
  assert.equal((a[43]>>>1)&3,1);assert.equal((b[43]>>>1)&3,0);
  assert.ok(a.length<solid.length/10);assert.ok(b.length<=noise.length+128+128);
  assert.deepEqual(decodePNG(a,32,32),solid);assert.deepEqual(decodePNG(b,256,128),noise);
});
