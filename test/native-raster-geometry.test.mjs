import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {compileNative} from "../src/native-language.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {readSelfhostSource} from "../src/selfhost/modules.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {scanNativePolygonBand,decodeNativePolygonBandRow} from "../src/native-raster-geometry.mjs";
import {kernelHex,semanticHash} from "../scripts/legacy-archive/generated/native-raster-geometry.mjs";
import {manifest} from "../scripts/legacy-archive/generated/native-raster-geometry-linux.mjs";

const source=readFileSync(new URL("../src/selfhost/raster-geometry.gs",import.meta.url),"utf8");
const ceilDiv=(a,b)=>{if(b<0n){a=-a;b=-b;}return a>=0n?(a+b-1n)/b:a/b;};
function reference(contours,sy,tileX,sw,fill,clip){
  const y=BigInt(sy)*128n+64n;
  if(clip&&(y<clip[1]||y>=clip[3]))return null;
  let minX=tileX,maxX=tileX+sw;
  if(clip){minX=Math.max(minX,Number(ceilDiv(clip[0]-64n,128n)));
    maxX=Math.min(maxX,Number(ceilDiv(clip[2]-64n,128n)));}
  if(minX>=maxX)return null;
  const crossings=[];
  for(const points of contours)for(let i=0;i<points.length;i+=2){
    const j=(i+2)%points.length,x0=points[i],y0=points[i+1],x1=points[j],y1=points[j+1];
    if((y0<=y&&y<y1)||(y1<=y&&y<y0)){
      const den=y1-y0,n=x0*den+(y-y0)*(x1-x0);
      crossings.push({x:ceilDiv(n-64n*den,128n*den),delta:y0<=y&&y<y1?1:-1});
    }
  }
  crossings.sort((a,b)=>a.x<b.x?-1:a.x>b.x?1:0);
  let winding=0,inside=false,start=0n;const spans=[];
  for(let i=0;i<crossings.length;){
    const x=crossings[i].x,was=inside;
    do{if(fill==="nonzero")winding+=crossings[i].delta;else inside=!inside;i++;}
    while(i<crossings.length&&crossings[i].x===x);
    if(fill==="nonzero")inside=winding!==0;
    if(!was&&inside)start=x;
    else if(was&&!inside){
      const a=Math.max(minX,Number(start)),b=Math.min(maxX,Number(x));
      if(a<b)spans.push([a,b]);
    }
  }
  return spans.length?spans:null;
}
function encodeEdges(contours){
  const data=new Uint16Array(4096);let count=0;
  for(const points of contours)for(let i=0;i<points.length;i+=2){
    const j=(i+2)%points.length,at=count++*8;
    for(const [offset,value] of [[0,points[i]],[2,points[i+1]],[4,points[j]],[6,points[j+1]]]){
      const n=Number(value+8388608n);data[at+offset]=n&65535;data[at+offset+1]=n>>>16;
    }
  }
  return {data,count};
}

test("GS geometry source reproduces WebAssembly and standalone Linux tile executables",()=>{
  const targets=bootstrapTargets.filter(t=>t.source==="selfhost/raster-geometry.gs");
  assert.equal(targets.length,3);
  const program=compileNative(readSelfhostSource(targets[0]));
  assert.equal(program.semanticHash,semanticHash);
  for(const target of targets){
    const expected=emitBootstrapTarget(program,target),actual=readFileSync(new URL("../src/"+target.output,import.meta.url));
    assert.deepEqual(actual,Buffer.from(expected));
  }
  const linux=targets.find(t=>t.target==="linux-image"),image=readFileSync(new URL("../src/"+linux.output,import.meta.url));
  assert.deepEqual(verifyNativeLinuxExecutable(program,"rg_mask_band",image,{isolate:true,regionOptions:linux.linuxOptions}),manifest);
  assert.equal(manifest.runtime.interpreter,false);
  assert.equal(manifest.runtime.dynamicLinker,false);
  assert.equal(manifest.runtime.libc,false);
});

test("single-segment GS bands exactly reproduce BigInt even-odd and nonzero compound contour spans",()=>{
  let seed=918273;const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let t=0;t<80;t++){
    const make=()=>{const p=[];for(let i=0,n=3+rnd(11);i<n;i++)
      p.push(BigInt((rnd(30000)-15000)*16),BigInt((rnd(24000)-12000)*16));return p;};
    const outer=make(),contours=t%4===0?[outer,make()]:[outer],
      fill=t%2?"nonzero":"evenodd",
      clip=t%3===0?[-100000n,-90000n,100000n,90000n]:undefined,
      g=contours.length===1?{points:outer,fill,clip}:{contours:contours.map(points=>({points})),fill,clip},
      tileX=64,tileY=0,sw=64,sh=64,actual=scanNativePolygonBand(g,tileX,tileY,1,sh);
    assert.ok(actual,"coordinates fit the exact packed geometry domain");
    for(let row=0;row<sh;row++)
      assert.deepEqual(decodeNativePolygonBandRow(actual,row,tileX),reference(contours,tileY+row,tileX,sw,fill,clip),
        "case "+t+" row "+row+" fill "+fill);
  }
});

test("standalone Linux and WebAssembly execute identical clipped compound geometry masks",()=>{
  const contours=[
    [0n,0n,8192n,0n,8192n,8192n,0n,8192n],
    [2048n,2048n,6144n,2048n,6144n,6144n,2048n,6144n]
  ],{data:edges,count}=encodeEdges(contours),mem=new WebAssembly.Memory({initial:1,maximum:1}),
    run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory:mem}}).exports,
    memoryOut=new Uint16Array(mem.buffer,0,5121),memoryEdges=new Uint16Array(mem.buffer,10242,4096);
  memoryEdges.set(edges);
  for(const fill of [0,1]){
    memoryOut.fill(0xffff);
    const args=[count,0,0,64,6,512,7680,512,7680,1,fill],frame=Buffer.alloc(104+18434);
    frame.writeBigUInt64LE(5121n,0);frame.writeBigUInt64LE(4096n,8);
    args.forEach((v,i)=>frame.writeBigInt64LE(BigInt(v),16+i*8));
    for(let i=0;i<5121;i++)frame.writeUInt16LE(65535,104+i*2);
    for(let i=0;i<4096;i++)frame.writeUInt16LE(edges[i],104+10242+i*2);
    assert.equal(run["rg_mask_band$word"](5121,0,4096,10242,...args),1);
    assert.deepEqual(memoryEdges,edges,"borrowed contours remain unchanged");
    const file=fileURLToPath(new URL("../src/generated/native-raster-geometry-linux.elf",import.meta.url)),
      result=spawnSync(file,[],{input:frame,env:{PATH:""},timeout:5000});
    assert.equal(result.status,0,result.error?.message??result.stderr.toString());
    assert.equal(result.stdout.length,10242);
    assert.deepEqual(result.stdout,Buffer.from(memoryOut.buffer,memoryOut.byteOffset,memoryOut.byteLength));
  }
});

test("renderer selects GS for measured large nonzero polygons and retains exact paths elsewhere",async()=>{
  const {createNativeRasterSurface}=await import("../src/native-raster.mjs");
  const coords=Array.from({length:200},(_,i)=>{
    const a=2*Math.PI*i/200;
    return [256+70*Math.cos(a),256+70*Math.sin(a)];
  }).flat();
  const compact=createNativeRasterSurface({width:512,height:512}),
    fallback=createNativeRasterSurface({width:512,height:512}),
    unsupported=createNativeRasterSurface({width:512,height:512}),
    nativeShape={kind:"polygon",coords,visible:true,color:"#4b91c8a7",fill:"nonzero"},
    referenceShape={...nativeShape,fill:"evenodd"},
    excessiveCoords=Array.from({length:520},(_,i)=>{
      const a=2*Math.PI*i/520;
      return [256+70*Math.cos(a),256+70*Math.sin(a)];
    }).flat();
  compact.set("shape",nativeShape);fallback.set("shape",referenceShape);
  unsupported.set("shape",{...nativeShape,coords:excessiveCoords});
  const a=compact.flush(),b=fallback.flush(),c=unsupported.flush();
  assert.ok(a.nativeGeometryBands>0);
  assert.ok(a.nativeGeometryTiles>0);
  assert.equal(b.nativeGeometryBands,0);
  assert.ok(b.scanlines>0);
  assert.equal(c.nativeGeometryBands,0);
  assert.ok(c.scanlines>0);
  assert.deepEqual(compact.pixels(),fallback.pixels());
});

test("GS geometry bands reuse each edge crossing across neighboring tiles",()=>{
  let seed=12781;const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let t=0;t<24;t++){
    const points=[];for(let i=0,n=4+rnd(12);i<n;i++)
      points.push(BigInt((rnd(30000)-15000)*16),BigInt((rnd(24000)-12000)*16));
    const fill=t%2?"nonzero":"evenodd",clip=t%3===0?[-100000n,-90000n,100000n,90000n]:undefined,
      g={points,fill,clip},segments=6,band=scanNativePolygonBand(g,0,0,segments,64);
    assert.ok(band);
    assert.equal(band.segments,segments);
    for(let row=0;row<64;row++)
      assert.deepEqual(decodeNativePolygonBandRow(band,row,0),reference([points],row,0,segments*64,fill,clip),
        "band "+t+" row "+row);
  }
});


test("owned geometry workspace preserves maximum-edge winding and clears reused masks",()=>{
  const box=[0n,0n,8192n,0n,8192n,8192n,0n,8192n],contours=Array.from({length:128},()=>box);
  for(const fill of ["nonzero","evenodd"]){
    const g={contours:contours.map(points=>({points})),fill},band=scanNativePolygonBand(g,0,0,16,64);
    assert.equal(band.edges,512);
    for(let row=0;row<64;row++)assert.deepEqual(decodeNativePolygonBandRow(band,row,0),reference(contours,row,0,1024,fill));
  }
  const empty=scanNativePolygonBand({points:[0n,0n,0n,8192n,0n,0n],fill:"nonzero"},0,0,16,64);
  assert.equal(empty.words.every(v=>v===0),true);
});
