import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inflateSync} from "node:zlib";
import {planNativeRasterResolution,rasterFrameBytes,rasterScratchBytes} from "../src/native-raster-resolution.mjs";
import {createNativeRasterScene,createNativeRasterPresentation} from "../src/native-raster-scene.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeRendererProtocol} from "../src/native-app-desktop.mjs";
import {createNativeLocalAppSession} from "../src/native-app-session.mjs";
const source=readFileSync(new URL("../examples/native-material-app.gs",import.meta.url),"utf8");
const initial={alpha:"128",endpoint:"180",reach:"112"};
test("exact resolution planner chooses largest aspect-preserving frame under byte budget",()=>{
  assert.equal(rasterScratchBytes,16384);
  assert.equal(rasterFrameBytes(1920,1080),8310784n);
  assert.deepEqual(planNativeRasterResolution({width:1920,height:1080}),{width:1920,height:1080});
  assert.deepEqual(planNativeRasterResolution({width:3840,height:2160,memoryBudget:16384+1920*1080*4}),{width:1920,height:1080});
  assert.deepEqual(planNativeRasterResolution({width:2160,height:3840,memoryBudget:16384+1920*1080*4}),{width:1080,height:1920});
  assert.deepEqual(planNativeRasterResolution({width:Number.MAX_SAFE_INTEGER,height:Number.MAX_SAFE_INTEGER,memoryBudget:16388}),{width:1,height:1});
  for(const dims of [[10000,1],[1,10000],[303,701],[8000,5000]]){
    for(const budget of [16388,16400,17100,100000,1048576]){
      const [width,height]=dims,actual=planNativeRasterResolution({width,height,memoryBudget:budget});
      assert.ok(rasterFrameBytes(actual.width,actual.height)<=BigInt(budget));
      const transpose=height>width,major=transpose?height:width,minor=transpose?width:height;
      const m=transpose?actual.height:actual.width,n=transpose?actual.width:actual.height;
      assert.equal(n,Math.max(1,Math.round(m*minor/major)));
      if(m<major)assert.ok(rasterFrameBytes(m+1,Math.max(1,Math.round((m+1)*minor/major)))>BigInt(budget));
    }
  }
  for(const input of [{width:0,height:1},{width:1.5,height:2},{width:1,height:2,memoryBudget:16384}])
    assert.throws(()=>planNativeRasterResolution(input),/Invalid/);
});
test("resize retains committed geometry and in-flight motion and rejects impossible allocations atomically",async()=>{
  const app=await createNativeApplication({model:source,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    const session=createNativeLocalAppSession(app),p=app.contract.presentation,scene=p.children[0];
    const opts={width:240,height:112,memoryBudget:4*1024*1024};
    const r=createNativeRasterScene(scene,session.value,opts),reference=createNativeRasterScene(scene,session.value,{...opts,width:480,height:224});
    r.surface.flush();reference.surface.flush();
    const initialSurface=r.surface;
    assert.equal(r.resize(240,112),false);
    assert.equal(r.surface,initialSurface);assert.equal(r.surface.flush().tiles.length,0);
    const updates=session.invoke("apply","change_reach",{value:"160"}).updates;
    r.update(updates,0);reference.update(updates,0);
    r.tick(300);reference.tick(300);
    assert.equal(r.active(),1);assert.equal(r.resize(480,224),true);assert.equal(r.active(),1);
    r.surface.flush();reference.surface.flush();assert.deepEqual(r.surface.pixels(),reference.surface.pixels());
    r.tick(600);reference.tick(600);
    assert.equal(r.active(),0);r.surface.flush();reference.surface.flush();assert.deepEqual(r.surface.pixels(),reference.surface.pixels());
    const surface=r.surface,frame=surface.pixels();
    assert.throws(()=>r.resize(100000,100000),/budget/);assert.equal(r.surface,surface);assert.deepEqual(surface.pixels(),frame);
    const alpha=session.invoke("apply","change_alpha",{value:"255"}).updates;
    r.update(alpha,610);reference.update(alpha,610);
    const delta=r.surface.flush();reference.surface.flush();
    assert.ok(delta.tiles.length>0&&delta.tiles.length<r.surface.stats().totalTiles);
    assert.deepEqual(r.surface.pixels(),reference.surface.pixels());
    assert.equal(r.resize(120,56),true);r.surface.flush();
    const fresh=createNativeRasterPresentation(p,"material",session.value,{width:120,height:56}).renderer;
    fresh.surface.flush();assert.deepEqual(r.surface.pixels(),fresh.surface.pixels());
    assert.equal(app.snapshot().revision,2);
  }finally{app.close();}
});
function decode(tile){
  const b=Buffer.from(tile.png,"base64"),chunks=[];
  for(let i=8;i<b.length;){const n=b.readUInt32BE(i);if(b.toString("ascii",i+4,i+8)==="IDAT")chunks.push(b.subarray(i+8,i+8+n));i+=n+12;}
  const raw=inflateSync(Buffer.concat(chunks)),out=new Uint8Array(tile.width*tile.height*4);
  for(let y=0;y<tile.height;y++)out.set(raw.subarray(y*(tile.width*4+1)+1,(y+1)*(tile.width*4+1)),y*tile.width*4);
  return out;
}
test("desktop resolution IPC replaces complete frame, preserves revision, and coalesces identical requests",async()=>{
  const app=await createNativeApplication({model:source,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    let now=0;const p=createNativeRendererProtocol(app,{clock:()=>now,reduced:false});p.initialize();
    const req=(id,width,height)=>p.receive({type:"raster-frame",id,reduced:false,sizes:[{id:"material",width,height}]});
    const frame=req(1,360,168);assert.equal(frame.revision,0);assert.equal(frame.error,undefined);
    const f=frame.raster[0];assert.deepEqual([f.width,f.height],[360,168]);assert.equal(f.tiles.length,Math.ceil(360/32)*Math.ceil(168/32));
    const out=new Uint8Array(f.width*f.height*4);
    for(const t of f.tiles){
      const bytes=decode(t);
      for(let y=0;y<t.height;y++)out.set(bytes.subarray(y*t.width*4,(y+1)*t.width*4),((t.y+y)*f.width+t.x)*4);
    }
    const session=createNativeLocalAppSession(app),r=createNativeRasterPresentation(app.contract.presentation,"material",session.value,{width:360,height:168}).renderer;
    r.surface.flush();assert.deepEqual(out,r.surface.pixels());
    assert.deepEqual(req(2,360,168).raster,[]);
    const invalid=p.receive({type:"raster-frame",id:3,reduced:false,sizes:[{id:"material",width:500,height:250},{id:"missing",width:10,height:10}]});
    assert.match(invalid.error,/identity/);
    assert.deepEqual(req(4,360,168).raster,[]);
    const applied=p.receive({type:"invoke",id:5,revision:0,mode:"apply",action:"change_reach",arguments:{value:"160"}});
    assert.equal(applied.status,"applied");assert.equal(applied.raster[0].active,true);
    now=300;const mid=req(6,180,84);assert.equal(mid.revision,1);assert.equal(mid.raster[0].active,true);
    assert.equal(mid.raster[0].width,180);
    now=600;const end=p.receive({type:"raster-frame",id:7,reduced:false});
    assert.equal(end.raster[0].active,false);assert.equal(end.revision,1);
    assert.deepEqual(req(8,180,84).raster,[]);
    assert.equal(app.snapshot().revision,1);
  }finally{app.close();}
});
