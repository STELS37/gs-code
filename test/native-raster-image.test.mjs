import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {readSelfhostSource,selfhostSourcePaths} from "../src/selfhost/modules.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {rasterImageModule,rasterImageBootstrapTargets,rasterImageExecutableTargets} from "../src/selfhost/modules.mjs";
import {transformNativeRasterImage,compositeNativeRasterImages,rasterImageKernelHash} from "../src/native-raster-image.mjs";
const rasterPNGDecodeElf=fileURLToPath(new URL("../selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode.elf",import.meta.url));
function decodeNativeRasterPNG(input,{outputDepth=8}={}){
  const dir=mkdtempSync(join(tmpdir(),"gs-png-elf-")),file=join(dir,"in.png");
  try{
    writeFileSync(file,input);
    const ri=spawnSync(rasterPNGDecodeElf,["inspect",file],{env:{PATH:""},encoding:"utf8",timeout:20000});
    assert.equal(ri.status,0,ri.stderr);
    const kv=Object.fromEntries(ri.stdout.trim().split(/\s+/).map(part=>part.split("=")));
    const source={width:Number(kv.width),height:Number(kv.height),bitDepth:Number(kv.bitDepth),colorType:Number(kv.colorType),
      interlaced:kv.interlaced==="true",compressedBytes:Number(kv.compressedBytes),bytesRead:Number(kv.bytesRead)};
    const rd=spawnSync(rasterPNGDecodeElf,["decode",file,"--depth",String(outputDepth)],{env:{PATH:""},timeout:20000,maxBuffer:16*1024*1024});
    assert.equal(rd.status,0,rd.stderr.toString());
    const rgba=new Uint8Array(rd.stdout.buffer,rd.stdout.byteOffset,rd.stdout.byteLength).slice();
    return {width:source.width,height:source.height,depth:outputDepth,channels:4,rgba,source};
  }finally{rmSync(dir,{recursive:true,force:true});}
}
import {encodeNativeRasterPNG} from "../src/native-raster-png.mjs";

const source=readSelfhostSource(rasterImageModule),program=compileNative(source),linux=process.platform==="linux"&&process.arch==="x64";
function bytes(words){const b=Buffer.alloc(4*words.length);words.forEach((v,i)=>b.writeUInt32LE(Number(v),4*i));return b;}
function words(b){return Array.from({length:b.length/4},(_,i)=>Buffer.from(b.buffer,b.byteOffset,b.byteLength).readUInt32LE(4*i));}
const model=(name,args)=>runNativeProgram(program,name,args).map(Number);
const span=s=>bytes(s).subarray(s[1],s[1]+s[2]);
const pixel=(b,i)=>Array.from(b.subarray(4*i,4*i+4));
function descriptor(image,{crop={x:0,y:0,width:image.width,height:image.height},orientation=1,width,height,filter="bilinear"}={},base=0){
  width??=orientation>=5?crop.height:crop.width;height??=orientation>=5?crop.width:crop.height;
  return [image.width,image.height,base,crop.x,crop.y,crop.width,crop.height,orientation,width,height,filter==="nearest"?0:1];
}
function oriented(image,options){
  const {crop={x:0,y:0,width:image.width,height:image.height},orientation=1}=options,
    rows=Array.from({length:crop.height},(_,y)=>Array.from({length:crop.width},(_,x)=>pixel(image.rgba,(crop.y+y)*image.width+crop.x+x)));
  const transpose=a=>a[0].map((_,x)=>a.map(row=>row[x])),reverseRows=a=>a.slice().reverse(),reverseColumns=a=>a.map(row=>row.slice().reverse());
  return [null,()=>rows,()=>reverseColumns(rows),()=>reverseColumns(reverseRows(rows)),()=>reverseRows(rows),
    ()=>transpose(rows),()=>reverseColumns(transpose(rows)),()=>reverseColumns(reverseRows(transpose(rows))),()=>reverseRows(transpose(rows))][orientation]();
}
function axis(x,source,target){
  const n=BigInt(2*x+1)*BigInt(source)-BigInt(target),d=BigInt(2*target);
  if(n<=0n)return [0,0n];if(n>=BigInt(source-1)*d)return [source-1,0n];
  return [Number(n/d),((n%d)*65536n)/d];
}
const round=(n,d)=>Number((2n*n+d)/(2n*d));
function referenceTransform(image,options={}){
  const rows=oriented(image,options),sh=rows.length,sw=rows[0].length,w=options.width??sw,h=options.height??sh,
    out=Buffer.alloc(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let rgba;
    if(options.filter==="nearest")rgba=rows[Math.floor((2*y+1)*sh/(2*h))][Math.floor((2*x+1)*sw/(2*w))];
    else {
      const [x0,fx]=axis(x,sw,w),[y0,fy]=axis(y,sh,h),x1=Math.min(sw-1,x0+1),y1=Math.min(sh-1,y0+1),
        samples=[rows[y0][x0],rows[y0][x1],rows[y1][x0],rows[y1][x1]],
        weights=[(65536n-fx)*(65536n-fy),fx*(65536n-fy),(65536n-fx)*fy,fx*fy],
        alpha=samples.reduce((sum,p,i)=>sum+BigInt(p[3])*weights[i],0n),a=round(alpha,4294967296n);
      rgba=a===0?[0,0,0,0]:[0,1,2].map(c=>round(samples.reduce((sum,p,i)=>sum+BigInt(p[c]*p[3])*weights[i],0n),alpha)).concat(a);
    }
    out.set(rgba,4*(y*w+x));
  }
  return out;
}
function referenceComposite(background,foreground,{left=0,top=0,opacity=255}={}){
  const out=Buffer.from(background.rgba);
  for(let y=0;y<background.height;y++)for(let x=0;x<background.width;x++){
    const sx=x-left,sy=y-top;if(sx<0||sy<0||sx>=foreground.width||sy>=foreground.height)continue;
    const src=pixel(foreground.rgba,sy*foreground.width+sx),dst=pixel(background.rgba,y*background.width+x),
      coverage=BigInt(src[3]*opacity);
    if(coverage===0n)continue;
    const total=coverage*255n+BigInt(dst[3])*(65025n-coverage),a=round(total,65025n),
      result=a===0?[0,0,0,0]:[0,1,2].map(c=>round(BigInt(src[c])*coverage*255n+BigInt(dst[c]*dst[3])*(65025n-coverage),total)).concat(a);
    out.set(result,4*(y*background.width+x));
  }
  return out;
}
let seed=0x494d4147;
function random(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;}
function image(w,h){return {width:w,height:h,rgba:Uint8Array.from({length:4*w*h},()=>random(256))};}
function checkModelTransform(input,options,base=0){
  const c=descriptor(input,options,base),packed=[...Array(base).fill(0xdeadbeef),...words(input.rgba)],capacity=32+c[8]*c[9]+7,
    result=model("image_transform",{s:Array(capacity).fill(0xa5a5a5a5),pixels:packed,c});
  assert.equal(result[0],1);assert.deepEqual(result.slice(1,7),[128,4*c[8]*c[9],c[8],c[9],8,6]);
  assert.deepEqual(span(result),referenceTransform(input,options));assert.deepEqual(result.slice(-7),Array(7).fill(0xa5a5a5a5));
  return result;
}

test("GS image crop and all eight orientations preserve nearest-neighbor bytes and source offsets",()=>{
  const input={width:4,height:3,rgba:Uint8Array.from(Array.from({length:12},(_,i)=>[i,20+i,90+i,100+i]).flat())};
  for(let orientation=1;orientation<=8;orientation++)for(const crop of [undefined,{x:1,y:0,width:3,height:2}]){
    const options={orientation,filter:"nearest",...(crop?{crop}:{})};
    checkModelTransform(input,options,3);
    const result=transformNativeRasterImage(input,options);
    assert.deepEqual(Buffer.from(result.rgba),referenceTransform(input,options));
    const c=descriptor(input,options);assert.equal(result.width,c[8]);assert.equal(result.height,c[9]);
  }
  for(const [width,height] of [[1,1],[2,1],[1,7],[3,5],[9,2]])checkModelTransform(input,{width,height,filter:"nearest"});
});
test("GS bilinear interpolation uses exact alpha-weighted color and once-rounded channels",()=>{
  const invisibleRed={width:2,height:1,rgba:Uint8Array.from([255,0,0,0,0,0,255,255])};
  const result=transformNativeRasterImage(invisibleRed,{width:3,height:1});
  assert.deepEqual([...result.rgba],[0,0,0,0,0,0,255,128,0,0,255,255]);
  const veryFaint={width:2,height:2,rgba:Uint8Array.from([255,0,0,1,0,255,0,1,0,0,255,1,255,255,255,1])};
  for(const input of [invisibleRed,veryFaint,image(3,5),image(1,1)])
    for(const [width,height] of [[1,1],[2,3],[5,7],[11,2]]){
      const options={width,height,filter:"bilinear"};checkModelTransform(input,options);
      assert.deepEqual(Buffer.from(transformNativeRasterImage(input,options).rgba),referenceTransform(input,options));
    }
  // Equal size is byte-exact for opaque pixels; invisible RGB is
  // canonically zeroed by interpolation, while nearest preserves it.
  const opaque=image(7,3);for(let i=3;i<opaque.rgba.length;i+=4)opaque.rgba[i]=255;
  assert.deepEqual(transformNativeRasterImage(opaque).rgba,opaque.rgba);
});
test("GS source-over composition matches rational arithmetic, coverage extremes and clipping",()=>{
  for(const sa of [0,1,127,128,254,255])for(const da of [0,1,128,255])for(const opacity of [0,1,127,128,254,255]){
    const front={width:1,height:1,rgba:Uint8Array.from([251,13,91,sa])},back={width:1,height:1,rgba:Uint8Array.from([7,219,181,da])},
      expected=referenceComposite(back,front,{opacity}),result=compositeNativeRasterImages(back,front,{opacity});
    assert.deepEqual(Buffer.from(result.rgba),expected);
    const logical=model("image_composite",{s:Array(33).fill(0),front:words(front.rgba),back:words(back.rgba),sw:1,sh:1,dw:1,dh:1,left:0,top:0,opacity});
    assert.equal(logical[0],1);assert.deepEqual(span(logical),expected);
  }
  const front=image(3,5),back=image(7,4);
  for(const left of [-2147483648,-9,-1,0,3,7,2147483647])for(const top of [-7,-1,0,2,4]){
    const options={left,top,opacity:128};assert.deepEqual(Buffer.from(compositeNativeRasterImages(back,front,options).rgba),referenceComposite(back,front,options));
  }
});
test("GS image geometry failures preserve arena extent and publish no pixel prefix",()=>{
  const input=image(2,2),good=descriptor(input),pixels=words(input.rgba);
  for(const capacity of [0,1,2,31,32,35]){
    const out=model("image_transform",{s:Array(capacity).fill(0),pixels,c:good});assert.equal(out.length,capacity);if(capacity)assert.equal(out[0],3);if(capacity>2)assert.equal(out[2],0);
  }
  for(const [word,value] of [[0,0],[1,0],[2,1],[3,-1],[4,2],[5,0],[5,3],[6,0],[7,0],[7,9],[8,0],[9,0],[10,2],[0,4294967295],[8,1073741824]]){
    const c=good.slice();c[word]=value;const out=model("image_transform",{s:Array(40).fill(123),pixels,c});assert.equal(out[0],4);assert.equal(out[2],0);
  }
  const huge=good.slice();huge[8]=huge[9]=1073741823;
  assert.equal(model("image_transform",{s:Array(40).fill(0),pixels,c:huge})[0],3);
  for(const c of [[],good.slice(0,-1)])assert.equal(model("image_transform",{s:Array(40).fill(0),pixels,c})[0],4);
  const args={s:Array(40).fill(17),front:pixels,back:pixels,sw:2,sh:2,dw:2,dh:2,left:0,top:0,opacity:255};
  for(const patch of [{opacity:-1},{opacity:256},{sw:0},{dh:3},{left:2147483648},{top:-2147483649},{front:[]}]){
    const out=model("image_composite",{...args,...patch});assert.equal(out[0],4);assert.equal(out[2],0);
  }
});
test("image adapters retain independent RGBA storage, typed array offsets and explicit caller memory budgets",()=>{
  const raw=image(3,2),padding=new Uint8Array(raw.rgba.length+8);padding.set(raw.rgba,3);
  const input={...raw,rgba:new Uint8ClampedArray(padding.buffer,3,raw.rgba.length)},a=transformNativeRasterImage(input,{filter:"nearest"}),b=transformNativeRasterImage(input,{filter:"nearest"});
  assert.deepEqual(a.rgba,raw.rgba);b.rgba.fill(0);assert.deepEqual(a.rgba,raw.rgba);assert.notEqual(a.rgba.buffer,input.rgba.buffer);
  for(const bad of [null,{}, {...raw,depth:16},{...raw,channels:3},{...raw,width:1.5},{...raw,rgba:[]},{...raw,rgba:raw.rgba.subarray(1)}])assert.throws(()=>transformNativeRasterImage(bad));
  for(const options of [{orientation:0},{orientation:9},{width:0},{filter:"unknown"},{crop:{x:3,y:0,width:1,height:1}},
    {crop:{x:0,y:-1,width:1,height:1}},{maximumMemoryBytes:0},{maximumMemoryBytes:65535},{maximumMemoryBytes:Infinity},
    {width:4096,height:4096,maximumMemoryBytes:65536}])assert.throws(()=>transformNativeRasterImage(raw,options));
  assert.deepEqual(transformNativeRasterImage(raw,{filter:"nearest",maximumMemoryBytes:65536}).rgba,raw.rgba);
  const moduleURL=new URL("../src/native-raster-image.mjs",import.meta.url).href;
  const child=spawnSync(process.execPath,["--input-type=module","-e",`
    delete globalThis.Buffer;const {transformNativeRasterImage}=await import(${JSON.stringify(moduleURL)});
    console.log([...transformNativeRasterImage({width:1,height:1,rgba:Uint8Array.from([1,2,3,255])}).rgba].join(','));
  `],{encoding:"utf8",timeout:10000});assert.equal(child.status,0,child.stderr);assert.equal(child.stdout.trim(),"1,2,3,255");
});
test("128 differential image transforms and composites match an independent BigInt reference",()=>{
  for(let i=0;i<128;i++){
    const input=image(1+random(11),1+random(9)),x=random(input.width),y=random(input.height),
      options={crop:{x,y,width:1+random(input.width-x),height:1+random(input.height-y)},orientation:1+random(8),width:1+random(13),height:1+random(11),filter:random(2)?"nearest":"bilinear"},
      result=transformNativeRasterImage(input,options);
    assert.deepEqual(Buffer.from(result.rgba),referenceTransform(input,options),`transform ${i}`);
    const back=image(1+random(13),1+random(11)),where={left:random(21)-10,top:random(21)-10,opacity:random(256)};
    assert.deepEqual(Buffer.from(compositeNativeRasterImages(back,result,where).rgba),referenceComposite(back,result,where),`compose ${i}`);
  }
});
test("GS-owned PNG decoding, thumbnail transform, composition and encoding form one interoperable image pipeline",()=>{
  const original=image(61,47),png=encodeNativeRasterPNG(original.width,original.height,original.rgba),decoded=decodeNativeRasterPNG(png),
    options={crop:{x:5,y:3,width:53,height:41},orientation:6,width:17,height:23,filter:"bilinear"},
    thumb=transformNativeRasterImage(decoded,options),back=image(31,29),where={left:7,top:2,opacity:203},
    composed=compositeNativeRasterImages(back,thumb,where),encoded=encodeNativeRasterPNG(composed.width,composed.height,composed.rgba),roundtrip=decodeNativeRasterPNG(encoded);
  const expectedThumb={width:17,height:23,rgba:referenceTransform(original,options)};
  assert.deepEqual(Buffer.from(thumb.rgba),Buffer.from(expectedThumb.rgba));
  assert.deepEqual(Buffer.from(roundtrip.rgba),referenceComposite(back,expectedThumb,where));
});
function frame(capacity,inputs,scalars=[]){
  const head=Buffer.alloc(8*(1+inputs.length+scalars.length));[capacity,...inputs.map(b=>b.length/4),...scalars].forEach((v,i)=>head.writeBigInt64LE(BigInt(v),8*i));
  return Buffer.concat([head,...inputs.map(b=>Buffer.from(b))]);
}
test("standalone GS image binaries reproduce WebAssembly and BigInt while emitting only the owned pixel span",{skip:!linux},()=>{
  const targets=new Map(rasterImageExecutableTargets.map(t=>[t.linuxEntry,t]));let calls=0;
  const launch=(entry,capacity,inputs,scalars=[])=>{
    const target=targets.get(entry),file=fileURLToPath(new URL("../src/generated/"+target.name+".elf",import.meta.url));
    calls++;return spawnSync(file,[],{input:frame(capacity,inputs,scalars),env:{PATH:""},timeout:10000,maxBuffer:4*1024*1024});
  };
  for(let i=0;i<48;i++){
    const input=image(1+random(7),1+random(5)),options={orientation:1+i%8,width:1+random(11),height:1+random(9),filter:i%2?"nearest":"bilinear"},c=descriptor(input,options),
      r=launch("image_transform",32+c[8]*c[9],[input.rgba,bytes(c)]);
    assert.equal(r.status,0,r.error?.message??r.stderr.toString());assert.deepEqual(r.stdout,referenceTransform(input,options));
    const resized=launch("image_resize",32+c[8]*c[9],[input.rgba],[input.width,input.height,c[8],c[9],c[7],c[10]]);
    assert.equal(resized.status,0,resized.stderr.toString());assert.deepEqual(resized.stdout,r.stdout);
    const logical=model("image_resize",{s:Array(32+c[8]*c[9]).fill(0),pixels:words(input.rgba),sw:input.width,sh:input.height,
      tw:c[8],th:c[9],orientation:c[7],filter:c[10]});assert.equal(logical[0],1);assert.deepEqual(span(logical),r.stdout);
    const back=image(7,5),where={left:random(11)-5,top:random(11)-5,opacity:random(256)},
      composed=launch("image_composite",32+35,[input.rgba,back.rgba],[input.width,input.height,7,5,where.left,where.top,where.opacity]);
    assert.equal(composed.status,0,composed.stderr.toString());assert.deepEqual(composed.stdout,referenceComposite(back,input,where));
  }
  const input=image(2,2),c=descriptor(input);c[7]=9;
  for(const request of [[36,bytes(c)],[32,bytes(descriptor(input))]]){
    const bad=launch("image_transform",request[0],[input.rgba,request[1]]);assert.equal(bad.status,3);assert.equal(bad.stdout.length,0);
  }
  for(const target of targets.values()){
    const imageBytes=readFileSync(new URL("../src/generated/"+target.name+".elf",import.meta.url)),
      manifest=verifyNativeLinuxExecutable(program,target.linuxEntry,imageBytes,{isolate:true,regionOptions:target.linuxOptions});
    for(const k of ["interpreter","dynamicLinker","libc"])assert.equal(manifest.runtime[k],false);
    const corrupt=Buffer.from(imageBytes);corrupt[corrupt.length-1]^=1;
    assert.throws(()=>verifyNativeLinuxExecutable(program,target.linuxEntry,corrupt,{isolate:true,regionOptions:target.linuxOptions}));
  }
  console.log("native image observations",calls);
});
test("a GS-owned avatar application builds through the canonical CLI and executes without a host image implementation",{skip:!linux},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-avatar-"));
  try{
    const application=readSelfhostSource({source:"../examples/native-image/avatar.gs",dependencies:[rasterImageModule.source]}),
      app=compileNative(application),sourceFile=join(dir,"avatar.gs"),optionsFile=join(dir,"region.json"),file=join(dir,"avatar.elf"),
      regionOptions={kind:"u32",zeroOwned:true,preciseDomains:true,
        entryDomains:{width:[0,1073741823],height:[0,1073741823],size:[0,1073741823],orientation:[0,8]},
        outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}};
    writeFileSync(sourceFile,application);writeFileSync(optionsFile,JSON.stringify(regionOptions));
    const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),
      build=spawnSync(process.execPath,[cli,"native-linux",sourceFile,"avatar",file,"--region-options",optionsFile,"--isolate"],{encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024});
    assert.equal(build.status,0,build.stderr);
    verifyNativeLinuxExecutable(app,"avatar",readFileSync(file),{regionOptions,isolate:true});
    for(let orientation=1;orientation<=8;orientation++){
      const input=image(13,9),size=7,side=Math.min(input.width,input.height),
        expected=referenceTransform(input,{crop:{x:Math.floor((input.width-side)/2),y:Math.floor((input.height-side)/2),width:side,height:side},orientation,width:size,height:size}),
        result=spawnSync(file,[],{input:frame(32+size*size,[input.rgba],[input.width,input.height,size,orientation]),env:{PATH:""},timeout:10000});
      assert.equal(result.status,0,result.error?.message??result.stderr.toString());assert.deepEqual(result.stdout,expected);
    }
    const check=spawnSync(process.execPath,[cli,"native-linux-check",sourceFile,"avatar",file,"--region-options",optionsFile,"--isolate"],{encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024});
    assert.equal(check.status,0,check.stderr);
    console.log("native GS avatar observations",8,"ELF bytes",readFileSync(file).length);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("GS image reference and physical kernels preserve length contracts and reproduce every checked-in artifact",async()=>{
  assert.deepEqual(selfhostSourcePaths(rasterImageModule),["selfhost/raster-pixels.gs","stdlib/raster-image.gs"]);
  assert.equal(program.semanticHash,rasterImageKernelHash);
  const verifier=await createNativeVerifier({solver:"native"});
  try{const proof=await verifier.checkProgram(program);for(const name of ["image_transform","image_transform_values","image_resize","image_composite"])
    assert.equal(proof.functions.find(f=>f.name===name)?.status,"proven",name);
  }finally{await verifier.close();}
  for(const target of rasterImageBootstrapTargets){
    assert.equal(bootstrapTargets.filter(t=>t.output===target.output).length,1,target.output);
    const rel=target.output.startsWith("../../scripts/")?target.output.slice(3):(target.target==="linux-receipt"?target.output.replace("generated/","../scripts/legacy-archive/generated/"):target.output);
    const expected=emitBootstrapTarget(program,target,{source}),actual=readFileSync(new URL("../src/"+rel,import.meta.url),target.binary?undefined:"utf8");
    assert.deepEqual(actual,expected,target.output);
  }
});
