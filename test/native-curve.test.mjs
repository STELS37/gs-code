import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,parseNativeStateSource} from "../src/native-language.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {curveKernelHash,flattenNativeCubic,projectNativeCurve} from "../src/native-curve.mjs";
import {createNativeRasterSurface} from "../src/native-raster.mjs";
import {createNativeRasterScene,needsNativeRasterScene} from "../src/native-raster-bridge.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeLocalAppSession} from "../src/native-app-session.mjs";
import {createNativeRendererProtocol} from "../src/native-app-desktop.mjs";
const source=readFileSync(new URL("../examples/native-curve-app.gs",import.meta.url),"utf8");
const gs=readFileSync(new URL("../src/selfhost/curve.gs",import.meta.url),"utf8");
const initial={reach:"128",pose:"0",alpha:"255"};
const read=b=>initial[b.slice(6)];
test("self-hosted subdivision and chord error identities are proved and reproducibly generated",async()=>{
  const p=compileNative(gs);assert.equal(p.semanticHash,curveKernelHash);
  assert.equal(emitNativeModule(p),readFileSync(new URL("../scripts/legacy-archive/generated/native-curve.mjs",import.meta.url),"utf8"));
  const v=await createNativeVerifier({solver:"native"});
  try{const proof=await v.checkProgram(p);assert.equal(proof.status,"proven");assert.equal(proof.functions.length,4);}finally{await v.close();}
});
test("cubic declarations retain ordered controls, exact typed slots, and state identity",()=>{
  const p=compileNativeApplicationModel(source),scene=p.presentation.children[0],curve=scene.children[1];
  assert.equal(p.presentation.curveKernel,curveKernelHash);assert.ok(needsNativeRasterScene(scene));
  assert.ok(needsNativeRasterScene({children:[{kind:"bezier"}]}));
  assert.deepEqual(Object.keys(curve.coordinates),["x1","y1","cx1","cy1","cx2","cy2","x2","y2"]);
  assert.deepEqual(curve.coordinates.cx2,{binding:"state.reach"});
  assert.deepEqual(p.presentation.bindings.find(x=>x.binding==="state.reach").targets,[{id:"ribbon",slot:"cx2"}]);
  assert.deepEqual(compileNativeApplicationModel(parseNativeStateSource(source,{withViews:true})).presentation,p.presentation);
  const q=compileNativeApplicationModel(source.replace("35 4 state.reach","48 4 state.reach"));
  assert.equal(p.state.modelHash,q.state.modelHash);assert.notEqual(p.presentation.presentationHash,q.presentation.presentationHash);
  for(const bad of [source.replace("state.reach 4 192","state.missing 4 192"),source.replace("192 100 gradient","192 gradient")])
    assert.throws(()=>compileNativeApplicationModel(bad),/unknown|expected/i);
});
function distance(point,poly,closed=false){
  let best=Infinity;
  for(let i=0;i<poly.length-(closed?0:1);i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
    const t=d?Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/d)):0;
    best=Math.min(best,Math.hypot(point[0]-a[0]-t*dx,point[1]-a[1]-t*dy));
  }
  return best;
}
const px=points=>points.map(p=>p.map(v=>Number(v)/256));
const limit=Math.SQRT2/8+1e-9;
test("adaptive cubic error agrees with independently evaluated curves, including loops and straight paths",()=>{
  const straight=[[0n,0n],[1n,0n],[2n,0n],[25600n,0n]];
  assert.equal(flattenNativeCubic(straight,25600n,25600n).metrics.leaves,1);
  const huge=10n**5000n;
  const off=[[-huge,0n],[-huge,256n],[-huge,512n],[-huge,768n]];
  const hidden=flattenNativeCubic(off,25600n,25600n);
  assert.equal(hidden.metrics.leaves,1);assert.equal(hidden.metrics.culled,1);
  let seed=19;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  for(let i=0;i<50;i++){
    const p=Array.from({length:4},()=>[rand(300)+1,rand(180)+1]);
    if(i%5===0)p[3]=p[0];
    const scale=[.25,1,2,8][i%4],controls=p.map(v=>v.map(x=>BigInt(x*scale*256)));
    const result=flattenNativeCubic(controls,BigInt(400*scale*256),BigInt(240*scale*256));
    const poly=px(result.points);
    assert.deepEqual(poly[0],p[0].map(x=>x*scale));assert.deepEqual(poly.at(-1),p[3].map(x=>x*scale));
    for(let j=0;j<=256;j++){
      const t=j/256,u=1-t,exact=[0,1].map(k=>(p[0][k]*u**3+3*p[1][k]*u*u*t+3*p[2][k]*u*t*t+p[3][k]*t**3)*scale);
      assert.ok(distance(exact,poly)<=limit,"cubic "+i+" t="+t);
    }
  }
});
test("rational affine ellipses adapt to device resolution and stay within the tested geometric error",()=>{
  const command={kind:"ellipse",coords:[30,25,130,105],transform:["1024","256","-128","1024","0","20"]};
  let prior=0;
  for(const scale of [.25,1,4,16]){
    const w=240*scale,h=160*scale;
    const result=projectNativeCurve(command,{logicalWidth:240,logicalHeight:160},w,h),poly=px(result.points);
    assert.ok(poly.length>prior);prior=poly.length;
    for(let i=0;i<2048;i++){
      const t=i*2*Math.PI/2048,x=80+50*Math.cos(t),y=65+40*Math.sin(t);
      const exact=[(x+y/4)*scale,(-x/8+y+20)*scale];
      assert.ok(distance(exact,poly,true)<=limit,"ellipse scale "+scale);
    }
  }
  const off=projectNativeCurve({...command,transform:["1024","0","0","1024","9".repeat(5001),"0"]},{logicalWidth:240,logicalHeight:160},240,160);
  assert.equal(off.metrics.culled,4);assert.equal(off.metrics.subdivisions,0);
  assert.equal(projectNativeCurve({...command,transform:["1024","0","0","0","0","0"]},{logicalWidth:240,logicalHeight:160},240,160).points.length,0);
});
test("curve raster clips to the logical viewport, supports translucent fill, and retains geometry under paint updates",()=>{
  const s=createNativeRasterSurface({width:120,height:240,logicalWidth:120,logicalHeight:120});
  const command={kind:"bezier",coords:[0,30,0,0,120,0,120,30],transform:["1024","0","0","1024","0","-10"],visible:true,color:"#ff8800",opacity:128};
  s.set("arc",command);s.flush();const stats=s.curveStats("arc"),builds=s.stats().geometryBuilds;assert.ok(stats.vertices>3);
  const pixel=(x,y)=>Array.from(s.pixels().subarray((y*s.width+x)*4,(y*s.width+x)*4+4));
  assert.equal(pixel(60,55)[3],0);assert.equal(pixel(60,67)[3],128);
  s.set("arc",{...command,opacity:255});assert.deepEqual(s.curveStats("arc"),stats);assert.equal(s.stats().geometryBuilds,builds);
  assert.ok(s.flush().tiles.length<s.stats().totalTiles);assert.equal(pixel(60,67)[3],255);
  s.set("arc",{...command,transform:["1024","0","0","1024","0","-1000"]});s.flush();assert.equal(s.curveStats("arc"),null);
  assert.ok(s.pixels().every(x=>x===0));
});
test("real curve application preserves motion and paint across adaptive resize and desktop tile transport",async()=>{
  const app=await createNativeApplication({model:source,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    const session=createNativeLocalAppSession(app),scene=app.contract.presentation.children[0];
    const a=createNativeRasterScene(scene,read,{width:240,height:128}),b=createNativeRasterScene(scene,read,{width:480,height:256});
    a.surface.flush();b.surface.flush();
    assert.ok(b.surface.curveStats("ribbon").vertices>a.surface.curveStats("ribbon").vertices);
    const result=session.invoke("preview","change_reach",{value:"180"});a.update(result.updates,0);
    assert.equal(a.surface.flush().tiles.length,0);
    const update=session.invoke("apply","change_reach",{value:"180"}).updates;
    a.update(update,0);b.update(update,0);a.tick(300);b.tick(300);
    assert.equal(a.active(),1);a.resize(480,256);a.surface.flush();b.surface.flush();
    assert.deepEqual(a.surface.pixels(),b.surface.pixels());
    const paint=session.invoke("apply","change_alpha",{value:"128"}).updates;
    a.update(paint,300);b.update(paint,300);a.surface.flush();b.surface.flush();
    assert.deepEqual(a.surface.pixels(),b.surface.pixels());
    a.tick(600);b.tick(600);a.surface.flush();b.surface.flush();assert.deepEqual(a.surface.pixels(),b.surface.pixels());
    assert.equal(a.active(),0);
    const protocol=createNativeRendererProtocol(app,{clock:()=>600,reduced:true}),init=protocol.initialize();
    assert.equal(init.presentation.curveKernel,curveKernelHash);assert.ok(init.raster[0].tiles.length>0);
    const moved=protocol.receive({type:"invoke",id:1,revision:2,mode:"apply",action:"change_pose",arguments:{value:"20"}});
    assert.equal(moved.status,"applied");assert.deepEqual(moved.updates,[{id:"ribbon",slot:"tx",value:"20"}]);
    assert.ok(moved.raster[0].tiles.length>0);assert.equal(app.snapshot().revision,3);
  }finally{app.close();}
});
