import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,parseNativeStateSource} from "../src/native-language.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {nativePathTopology} from "../src/native-path.mjs";
import {nativeFunctions as k,semanticHash} from "../scripts/legacy-archive/generated/native-path.mjs";
import {createNativeRasterSurface} from "../src/native-raster.mjs";
import {createNativeRasterScene} from "../src/native-raster-scene.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeLocalAppSession} from "../src/native-app-session.mjs";
import {createNativeTerminalSession} from "../src/native-app-terminal.mjs";
import {createNativeRendererProtocol} from "../src/native-app-desktop.mjs";
const source=readFileSync(new URL("../examples/native-path-app.gs",import.meta.url),"utf8");
const initial={bend:"112",alpha:"255",shift:"0"};
const pixel=(s,x,y)=>Array.from(s.readTile({x,y,width:1,height:1}));
function poly(contours,fill="evenodd",extra={}){
  return {kind:"path",segments:contours.flatMap(p=>["move",...Array(p.length/2-1).fill("line"),"close"]),
    coords:contours.flat(),fill,visible:true,color:"#ff6600",...extra};
}
const box=(x,y,r,b)=>[x,y,r,y,r,b,x,b];
test("GS path crossing and reversal identities prove and regenerate",async()=>{
  const p=compileNative(readFileSync(new URL("../src/selfhost/path.gs",import.meta.url),"utf8"));
  assert.equal(p.semanticHash,semanticHash);
  assert.equal(emitNativeModule(p),readFileSync(new URL("../scripts/legacy-archive/generated/native-path.mjs",import.meta.url),"utf8"));
  const v=await createNativeVerifier({solver:"native"});
  try{const r=await v.checkProgram(p);assert.equal(r.status,"proven");assert.equal(r.functions.length,3);}finally{await v.close();}
  for(let a=-4n;a<5n;a++)for(let b=-4n;b<5n;b++)for(let y=-5n;y<6n;y++){
    assert.equal(k.path_crossing_sign(a,b,y),a<=y&&y<b?1n:b<=y&&y<a?-1n:0n);
    assert.equal(k.path_reverse_sign(a,b,y),0n);
  }
});
test("canonical path topology and typed bindings; malformed paths are rejected",()=>{
  const p=compileNativeApplicationModel(source),spec=p.presentation.children[0].children[1];
  assert.equal(p.presentation.pathKernel,semanticHash);
  assert.equal(spec.fill,"evenodd");
  assert.equal(spec.segments.filter(k=>k==="close").length,3);
  assert.deepEqual(p.presentation.bindings.find(b=>b.binding==="state.bend").targets,[{id:"emblem",slot:"p2x"},{id:"emblem",slot:"p3x"}]);
  assert.deepEqual(compileNativeApplicationModel(parseNativeStateSource(source,{withViews:true})).presentation,p.presentation);
  const q=compileNativeApplicationModel(source.replace("fill evenodd","fill nonzero"));
  assert.equal(q.state.modelHash,p.state.modelHash);assert.notEqual(q.presentation.presentationHash,p.presentation.presentationHash);
  assert.deepEqual(compileNativeApplicationModel(source.replace(" fill evenodd","")).presentation,p.presentation);
  for(const bad of [[],["line","close"],["move","close"],["move","line"],["move","line","move","close"],["move",["line"],"close"]])
    assert.throws(()=>nativePathTopology(bad),/Expected|Invalid/);
  for(const bad of [source.replace("fill evenodd","fill invalid"),source.replace("move 40 44;","line 40 44;"),source.replace("state.bend 24","state.absent 24"),source.replace("close;","")])
    assert.throws(()=>compileNativeApplicationModel(bad),/expected|unknown/i);
});
test("compound fill rules, holes, coincident edges and opacity compose as one paint layer",()=>{
  const s=createNativeRasterSurface({width:32,height:32});
  const outer=box(2,2,30,30),inner=box(10,10,22,22),reverse=[10,10,10,22,22,22,22,10];
  s.set("a",poly([outer,inner],"evenodd",{opacity:128}));s.flush();
  assert.deepEqual(pixel(s,5,5),[255,102,0,128]);assert.deepEqual(pixel(s,15,15),[0,0,0,0]);
  s.set("a",poly([outer,inner],"nonzero",{opacity:128}));s.flush();
  assert.deepEqual(pixel(s,15,15),[255,102,0,128]);
  s.set("a",poly([outer,reverse],"nonzero",{opacity:128}));s.flush();
  assert.deepEqual(pixel(s,15,15),[0,0,0,0]);
  s.set("a",poly([outer,outer],"evenodd"));s.flush();assert.ok(s.pixels().every(x=>x===0));
  s.set("a",poly([outer,outer],"nonzero",{opacity:128}));s.flush();assert.equal(pixel(s,15,15)[3],128);
  const reverseOuter=[2,2,2,30,30,30,30,2];
  s.set("a",poly([outer,reverseOuter],"nonzero"));s.flush();assert.ok(s.pixels().every(x=>x===0));
});
function reference(width,height,contours,fill){
  const alpha=new Uint8Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    let count=0;
    for(const dy of [.25,.75])for(const dx of [.25,.75]){
      let winding=0;
      for(const p of contours)for(let i=0;i<p.length;i+=2){
        const j=(i+2)%p.length,ay=p[i+1],by=p[j+1],py=y+dy;
        if((ay<=py&&py<by)||(by<=py&&py<ay)){
          const ix=p[i]+(p[j]-p[i])*(py-ay)/(by-ay);
          if(ix<=x+dx)winding+=by>ay?1:-1;
        }
      }
      if(fill==="nonzero"?winding!==0:Math.abs(winding)%2===1)count++;
    }
    alpha[y*width+x]=Math.round(count*255/4);
  }
  return alpha;
}
test("independent scanline oracle agrees on randomized overlapping, disjoint and self-intersecting contours",()=>{
  let seed=915;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  for(let i=0;i<60;i++){
    const w=19,h=17,contours=[];
    for(let j=0;j<4;j++){
      const points=[];for(let k=0;k<3+rand(5);k++)points.push(rand(48)/2-3,rand(44)/2-3);
      contours.push(points);
    }
    const s=createNativeRasterSurface({width:w,height:h});
    for(const fill of ["evenodd","nonzero"]){
      s.set("p",poly(contours,fill));s.flush();
      const a=s.pixels().filter((_,j)=>j%4===3);
      assert.deepEqual(a,reference(w,h,contours,fill),"case "+i+" "+fill);
    }
  }
});
test("contour-local invalidation preserves whole-frame parity while retaining unchanged segments",()=>{
  const w=256,h=128,s=createNativeRasterSurface({width:w,height:h}),full=createNativeRasterSurface({width:w,height:h});
  const a=box(2,2,20,20),b=box(208,80,240,110),hole=box(6,6,10,10);
  for(const r of [s,full]){r.set("p",poly([a,b,hole]));r.flush();}
  const change=poly([box(4,4,22,22),b,hole]);
  s.set("p",change);full.set("p",change);full.invalidateAll();
  const update=s.flush();full.flush();assert.equal(update.tiles.length,1);assert.deepEqual(s.pixels(),full.pixels());
  assert.equal(s.curveStats("p").builtSegments,4);assert.equal(s.curveStats("p").reusedSegments,8);
  assert.equal(s.set("p",change),false);assert.equal(s.flush().pixels,0);
  const builds=s.stats().geometryBuilds;s.set("p",{...change,opacity:128});s.flush();assert.equal(s.stats().geometryBuilds,builds);
  let seed=991;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  for(let i=0;i<40;i++){
    const x=rand(220),y=rand(100),next=poly([box(x,y,x+30,y+24),b,hole],i%2?"evenodd":"nonzero");
    s.set("p",next);full.set("p",next);s.flush();full.invalidateAll();full.flush();
    assert.deepEqual(s.pixels(),full.pixels(),"step "+i);
  }
});
test("reactive compound cubic path retains unaffected contours, animates through resize and reaches native protocol",async()=>{
  const app=await createNativeApplication({model:source,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    const session=createNativeLocalAppSession(app),scene=app.contract.presentation.children[0];
    const a=createNativeRasterScene(scene,session.value,{width:256,height:128}),b=createNativeRasterScene(scene,session.value,{width:512,height:256});
    a.surface.flush();b.surface.flush();
    const bg=[21,53,74,255];
    assert.deepEqual(pixel(a.surface,56,64),bg);assert.notDeepEqual(pixel(a.surface,220,64),bg);
    assert.deepEqual(pixel(a.surface,160,64),bg);assert.deepEqual(pixel(a.surface,140,64),bg);
    const preview=session.invoke("preview","change_bend",{value:"180"});
    a.update(preview.updates,0);assert.equal(a.surface.flush().tiles.length,0);
    const update=session.invoke("apply","change_bend",{value:"180"}).updates;
    a.update(update,0);b.update(update,0);a.tick(300);b.tick(300);
    const changed=a.surface.flush();b.surface.flush();
    assert.ok(changed.tiles.length>0&&changed.tiles.every(t=>t.x<192));
    assert.equal(a.surface.curveStats("emblem").builtSegments,1);assert.equal(a.surface.curveStats("emblem").reusedSegments,11);
    assert.equal(a.active(),1);a.resize(512,256);a.surface.flush();assert.deepEqual(a.surface.pixels(),b.surface.pixels());
    a.tick(600);b.tick(600);a.surface.flush();b.surface.flush();assert.deepEqual(a.surface.pixels(),b.surface.pixels());
    assert.notDeepEqual(pixel(a.surface,280,128),bg);assert.deepEqual(pixel(a.surface,112,128),bg);
    const protocol=createNativeRendererProtocol(app,{clock:()=>600,reduced:true}),init=protocol.initialize();
    assert.equal(init.presentation.pathKernel,semanticHash);assert.ok(init.raster[0].tiles.length>0);
    const moved=protocol.receive({type:"invoke",id:1,revision:1,mode:"apply",action:"change_shift",arguments:{value:"8"}});
    assert.equal(moved.status,"applied");assert.deepEqual(moved.updates,[{id:"emblem",slot:"tx",value:"8"}]);
    assert.ok(moved.raster[0].tiles.length>0);assert.equal(app.snapshot().revision,2);
    assert.match(createNativeTerminalSession(app).render(),/emblem: path evenodd move line cubic line close/);
  }finally{app.close();}
});

test("compound contour revisions keep exact unaffected sample rows even when the paint changes",()=>{
  const w=160,h=128,retained=createNativeRasterSurface({width:w,height:h}),
    fresh=createNativeRasterSurface({width:w,height:h,memoryBudget:w*h*4+32*32*16});
  const a=box(1,1,60,35),b=box(80,70,150,120),hole=box(100,90,125,110);
  const initial=poly([a,b,hole],"evenodd",{opacity:200});
  for(const s of [retained,fresh]){s.set("p",initial);s.flush();}
  const changed=poly([box(3,3,64,38),b,hole],"evenodd",{opacity:130});
  for(const s of [retained,fresh])s.set("p",changed);
  const result=retained.flush(),full=fresh.flush();
  assert.ok(retained.stats().reusedContourRows>=80);
  assert.ok(result.coverageHits>=80);
  assert.ok(result.scanlines<full.scanlines);
  assert.deepEqual(retained.pixels(),fresh.pixels());
  const flipped={...changed,fill:"nonzero"};
  retained.set("p",flipped);fresh.set("p",flipped);retained.flush();fresh.flush();
  assert.deepEqual(retained.pixels(),fresh.pixels());
});

test("translated compound contours retain exact winding and clipping across scenes and tile boundaries",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=192,h=128,
    a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),b=createNativeRasterSurface({width:w,height:h});
  function component(x,y,fill="evenodd",extra={}){
    return poly([box(x+2,y+2,x+62,y+62),box(x+11,y+14,x+47,y+46),
      box(x+16,y+20,x+29,y+37)],fill,{opacity:190,...extra});
  }
  try{
    for(let j=0;j<6;j++){
      const c=component(j%3*64,Math.floor(j/3)*64);
      a.set("p"+j,c);b.set("p"+j,c);
    }
    const first=a.flush();b.flush();
    assert.equal(first.sharedFrameHits,20);
    assert.deepEqual(a.pixels(),b.pixels());
    const variants=[
      component(0,0,"nonzero"),component(-30,-15,"evenodd"),
      component(128.25,64.5,"evenodd"),
      component(0,0,"nonzero",{transform:["2048","0","0","2048","-4096","0"]}),
      component(0,0,"evenodd")
    ];
    for(const c of variants){
      a.set("p0",c);b.set("p0",c);a.flush();b.flush();
      assert.deepEqual(a.pixels(),b.pixels());
    }
    // Same geometry, different contour multiplicity and paint rule.
    const outer=box(1,1,62,62),inner=box(8,8,56,56);
    for(const c of [poly([outer,inner,inner],"evenodd"),poly([outer,inner],"evenodd"),poly([outer,inner],"nonzero")]){
      a.set("p0",c);b.set("p0",c);a.flush();b.flush();assert.deepEqual(a.pixels(),b.pixels());
    }
  }finally{pool.close();}
});

test("collective overwrite uses the filled support of compound paths rather than their bounds",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=32,h=32,
    a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
    b=createNativeRasterSurface({width:w,height:h});
  const outer=box(0,0,w,h),hole=box(7,9,25,23),
    rect=(coords,color,opacity=255)=>({kind:"rect",coords,color,opacity,visible:true}),
    shape=poly([outer,hole],"evenodd",{color:"#476caa"});
  try{
    a.set("base",rect([0,0,w,h],"#aabbcc"));
    a.set("ring",shape);a.set("hole",rect([7,9,25,23],"#476caa"));
    const r=a.flush();assert.equal(r.jointOpaqueTiles,1);
    b.set("full",rect([0,0,w,h],"#476caa"));b.flush();
    assert.deepEqual(a.pixels(),b.pixels());
    a.set("base",rect([0,0,w,h],"#36bc24"));assert.equal(a.flush().pixels,0);
    a.set("hole",rect([7.5,9,25,23],"#476caa"));a.flush();
    assert.deepEqual(pixel(a,7,10),[63,148,103,255]);
    assert.deepEqual(pixel(a,10,10),[71,108,170,255]);
    a.set("hole",rect([7,9,25,23],"#476caa",254));a.flush();
    assert.deepEqual(pixel(a,10,10),[71,108,169,255]);
    a.set("hole",rect([7,9,25,23],"#476caa"));a.flush();
    assert.deepEqual(a.pixels(),b.pixels());
    // The hole changes its support; prior opaque facts must not hide
    // newly exposed samples or confuse even-odd and winding semantics.
    a.set("ring",poly([outer,box(6,9,25,23)],"evenodd",{color:"#476caa"}));a.flush();
    assert.deepEqual(pixel(a,6,10),[54,188,36,255]);
    a.set("ring",poly([outer,box(6,9,25,23)],"nonzero",{color:"#476caa"}));a.flush();
    assert.deepEqual(a.pixels(),b.pixels());
  }finally{pool.close();}
});
