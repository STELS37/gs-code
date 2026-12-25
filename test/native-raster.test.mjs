import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inflateSync} from "node:zlib";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {nativeFunctions as k} from "../scripts/legacy-archive/generated/native-raster.mjs";
import {createNativeRasterSurface,rasterKernelHash} from "../src/native-raster.mjs";
import {createNativeRasterScene,createNativeRasterPresentation} from "../src/native-raster-scene.mjs";
import {encodeNativeRasterPNG} from "../src/native-raster-bridge.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeLocalAppSession} from "../src/native-app-session.mjs";

const pixel=(surface,x,y)=>Array.from(surface.pixels().subarray((y*surface.width+x)*4,(y*surface.width+x)*4+4));
const rect=(coords,color,extra={})=>({kind:"rect",coords,color,visible:true,...extra});
const src=readFileSync(new URL("../src/selfhost/raster.gs",import.meta.url),"utf8");

test("native raster algebra is proved and reproducibly compiled",async()=>{
  const p=compileNative(src);
  assert.equal(p.semanticHash,rasterKernelHash);
  assert.equal(emitNativeModule(p),readFileSync(new URL("../scripts/legacy-archive/generated/native-raster.mjs",import.meta.url),"utf8"));
  const v=await createNativeVerifier({solver:"native"});
  try{const r=await v.checkProgram(p);assert.equal(r.status,"proven");assert.equal(r.functions.length,4);}finally{await v.close();}
  for(let a=0n;a<=255n;a++)for(const s of [0n,1n,127n,255n])for(const d of [0n,64n,255n]){
    const n=k.raster_over(s,d,a);
    assert.equal(n,s*a+d*(255n-a));assert.ok(n>=0n&&n<=65025n);
  }
});

test("known coverage, alpha composition, paint order and line butt caps",()=>{
  const s=createNativeRasterSurface({width:5,height:5});
  s.set("a",rect([.5,.5,2,2],"#ff0000"));
  s.flush();
  assert.deepEqual(pixel(s,0,0),[255,0,0,64]);
  assert.deepEqual(pixel(s,1,0),[255,0,0,128]);
  assert.deepEqual(pixel(s,1,1),[255,0,0,255]);
  assert.deepEqual(pixel(s,2,2),[0,0,0,0]);
  s.set("a",rect([0,0,2,2],"#ff000080"));
  s.set("b",rect([1,0,3,2],"#0000ff80"));
  s.flush();assert.deepEqual(pixel(s,1,1),[85,0,170,192]);
  s.set("a",rect([0,0,3,2],"#ff000080"));s.flush();
  assert.deepEqual(pixel(s,1,1),[85,0,170,192]);
  s.delete("a");s.delete("b");
  s.set("line",{kind:"line",coords:[1,2,4,2],visible:true,color:"#00ff00",stroke:2});
  s.flush();
  assert.deepEqual(pixel(s,1,1),[0,255,0,255]);
  assert.deepEqual(pixel(s,3,2),[0,255,0,255]);
  assert.deepEqual(pixel(s,0,2),[0,0,0,0]);
  assert.deepEqual(pixel(s,4,2),[0,0,0,0]);
  s.set("line",{kind:"line",coords:[],visible:false,color:"#00ff00",stroke:2});
  s.flush();assert.deepEqual(pixel(s,1,1),[0,0,0,0]);
});

function reference(width,height,commands){
  const out=new Uint8Array(width*height*4);
  const covered=(c,x,y)=>{
    if(!c.visible)return false;
    const [a,b,d,e]=c.coords;
    if(c.kind==="rect")return a<=x&&x<d&&b<=y&&y<e;
    if(c.kind==="ellipse"){
      const w=d-a,h=e-b;
      return w>0&&h>0&&((2*x-a-d)*h)**2+((2*y-b-e)*w)**2<=w*w*h*h;
    }
    let inside=false;
    for(let i=0,j=c.coords.length-2;i<c.coords.length;j=i,i+=2){
      const x0=c.coords[i],y0=c.coords[i+1],x1=c.coords[j],y1=c.coords[j+1];
      if((y0>y)!==(y1>y)&&x<x0+(x1-x0)*(y-y0)/(y1-y0))inside=!inside;
    }
    return inside;
  };
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const sums=[0,0,0,0];
    for(const dySample of [.25,.75])for(const dxSample of [.25,.75]){
      let p=[0,0,0,0];
      for(const c of commands)if(covered(c,x+dxSample,y+dySample)){
        const rgba=c.gradient?(()=>{
          const [x0,y0,x1,y1]=c.gradient.coords.map(v=>BigInt(Math.round(v*256))),
            dx=x1-x0,dy=y1-y0,d=dx*dx+dy*dy,
            n=(BigInt(Math.round((x+dxSample)*256))-x0)*dx+(BigInt(Math.round((y+dySample)*256))-y0)*dy;
          const t=d===0n||n<=0n?0:n>=d?255:Number((n*255n+d/2n)/d);
          return [...[1,3,5].map(i=>Math.round((parseInt(c.gradient.from.slice(i,i+2),16)*(255-t)+parseInt(c.gradient.to.slice(i,i+2),16)*t)/255)),255];
        })():[1,3,5,7].map(i=>i===7&&c.color.length===7?255:parseInt(c.color.slice(i,i+2),16));
        const a=Math.round(rgba[3]*(c.opacity??255)/255);
        p=[...rgba.slice(0,3),255].map((v,i)=>Math.round((v*a+p[i]*(255-a))/255));
      }
      for(let i=0;i<4;i++)sums[i]+=p[i];
    }
    const alpha=Math.round(sums[3]/4),offset=(y*width+x)*4;
    out[offset+3]=alpha;
    for(let i=0;i<3;i++)out[offset+i]=alpha?Math.min(255,Math.round(sums[i]*255/sums[3])):0;
  }
  return out;
}
test("independent per-sample reference matches exact ellipse and concave polygon coverage and compositing",()=>{
  let seed=231;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  for(let round=0;round<35;round++){
    const w=13,h=11,s=createNativeRasterSurface({width:w,height:h});
    const commands=[];
    for(let i=0;i<8;i++){
      const a=rand(20)/2-2,b=rand(20)/2-2,c=a+(1+rand(20))/2,d=b+(1+rand(20))/2;
      const color="#"+[rand(256),rand(256),rand(256),rand(256)].map(v=>v.toString(16).padStart(2,"0")).join("");
      const kind=["rect","ellipse","polygon"][i%3];
      const coords=kind==="polygon"?[a,b,c,b,c,(b+d)/2,(a+c)/2,(b+d)/2,(a+c)/2,d,a,d]:[a,b,c,d];
      commands.push({kind,coords,color,visible:rand(5)!==0,opacity:rand(256)});
      s.set(String(i),commands.at(-1));
    }
    s.flush();assert.deepEqual(s.pixels(),reference(w,h,commands),"case "+round);
  }
});

test("dirty tile union preserves unchanged pixels, source order, deletion and re-entry",()=>{
  const w=131,h=99,s=createNativeRasterSurface({width:w,height:h}),full=createNativeRasterSurface({width:w,height:h});
  const bg=rect([0,0,w,h],"#224466"),a=rect([2,2,10,10],"#ffaa88");
  for(const x of [s,full]){x.set("bg",bg);x.set("a",a);x.flush();}
  assert.equal(s.flush().tiles.length,0);assert.equal(s.set("a",a),false);
  const next=rect([73,4,84,14],"#00ccdd80");
  s.set("a",next);full.set("a",next);full.invalidateAll();
  const update=s.flush(),all=full.flush();
  assert.equal(update.tiles.length,2);assert.equal(update.pixels,2048);assert.equal(all.pixels,w*h);
  assert.deepEqual(s.pixels(),full.pixels());assert.deepEqual(pixel(s,3,3),[34,68,102,255]);
  for(const tile of update.tiles){
    const bytes=s.readTile(tile),frame=s.pixels();
    for(let y=0;y<tile.height;y++)assert.deepEqual(bytes.subarray(y*tile.width*4,(y+1)*tile.width*4),frame.subarray(((tile.y+y)*w+tile.x)*4,((tile.y+y)*w+tile.x+tile.width)*4));
  }
  let seed=43;const rand=n=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return seed%n;};
  for(let i=0;i<100;i++){
    const id="n"+rand(11);
    if(i%7===0){s.delete(id);full.delete(id);}
    else{
      const x=rand(w),y=rand(h),c=rect([x,y,x+3+rand(21),y+2+rand(19)],i%2?"#238f9f":"#b1529180",{visible:i%5!==0});
      s.set(id,c);full.set(id,c);
    }
    s.flush();full.invalidateAll();full.flush();assert.deepEqual(s.pixels(),full.pixels());
  }
  assert.throws(()=>createNativeRasterSurface({width:10000,height:10000,memoryBudget:100000}),/budget/);
});

test("real application sparse slots drive motion and affine raster paths; preview cannot paint",async()=>{
  const model=readFileSync(new URL("../examples/native-affine-app.gs",import.meta.url),"utf8");
  const app=await createNativeApplication({model,storePath:":memory:",initialState:{shift:"80",reach:"100",reflected:false},solver:"native"});
  try{
    const session=createNativeLocalAppSession(app),presentation=app.contract.presentation;
    const {renderer}=createNativeRasterPresentation(presentation,"drawing",session.value);
    const s=renderer.surface;s.flush();const initial=s.pixels();
    const preview=session.invoke("preview","move_arm",{value:"30"});
    renderer.update(preview.updates,0);assert.equal(s.flush().tiles.length,0);assert.deepEqual(s.pixels(),initial);
    const applied=session.invoke("apply","move_arm",{value:"30"});
    assert.equal(renderer.update(applied.updates,0),2);assert.ok(s.flush().tiles.length>0);
    const fresh=()=>{const r=createNativeRasterPresentation(presentation,"drawing",session.value).renderer.surface;r.flush();return r.pixels();};
    assert.deepEqual(s.pixels(),fresh());
    const resize=session.invoke("apply","resize_arm",{value:"120"});
    renderer.update(resize.updates,10);assert.equal(renderer.active(),1);assert.equal(s.flush().tiles.length,0);
    renderer.tick(310);assert.ok(s.flush().tiles.length>0);assert.notDeepEqual(s.pixels(),fresh());
    renderer.setReducedMotion(true,320);s.flush();assert.equal(renderer.active(),0);assert.deepEqual(s.pixels(),fresh());
    const hidden=session.invoke("apply","move_arm",{value:"-999"});
    renderer.update(hidden.updates,400);s.flush();assert.deepEqual(s.pixels(),fresh());
    assert.equal(s.flush().tiles.length,0);
  }finally{app.close();}
});

test("PNG encoder round-trips RGBA scanlines with correct dimensions and CRCs",()=>{
  const s=createNativeRasterSurface({width:9,height:7,background:"#00224480"});
  s.set("shape",rect([2,1,7,5],"#c84154aa"));s.flush();
  const png=encodeNativeRasterPNG(s.width,s.height,s.pixels());
  assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  const names=[],idat=[];
  for(let p=8;p<png.length;){
    const len=png.readUInt32BE(p),name=png.toString("ascii",p+4,p+8),data=png.subarray(p+8,p+8+len);
    let crc=0xffffffff;
    for(const byte of png.subarray(p+4,p+8+len)){
      crc^=byte;for(let i=0;i<8;i++)crc=(crc&1)?(crc>>>1)^0xedb88320:crc>>>1;
    }
    assert.equal(png.readUInt32BE(p+8+len),(crc^0xffffffff)>>>0);
    names.push(name);
    if(name==="IHDR"){assert.equal(data.readUInt32BE(0),9);assert.equal(data.readUInt32BE(4),7);assert.equal(data[8],8);assert.equal(data[9],6);}
    if(name==="IDAT")idat.push(data);p+=len+12;
  }
  assert.deepEqual(names,["IHDR","IDAT","IEND"]);
  const raw=inflateSync(Buffer.concat(idat)),pixels=s.pixels();
  for(let y=0;y<7;y++){assert.equal(raw[y*37],0);assert.deepEqual(new Uint8Array(raw.subarray(y*37+1,(y+1)*37)),pixels.subarray(y*36,(y+1)*36));}
});

test("complete sample coverage eliminates hidden layers, not just conservative bounds",()=>{
  const w=67,h=65,s=createNativeRasterSurface({width:w,height:h});
  let lower=rect([0,0,w,h],"#ff0000"),cover=rect([-1,-1,w+1,h+1],"#124578");
  s.set("lower",lower);s.set("cover",cover);
  const initial=s.flush();
  assert.equal(initial.tiles.length,s.stats().totalTiles);
  assert.equal(initial.occludedShapes,s.stats().totalTiles);
  assert.equal(initial.constantTiles,s.stats().totalTiles);
  lower={...lower,color:"#abcdef"};
  s.set("lower",lower);
  assert.equal(s.stats().dirtyTiles,0);
  assert.equal(s.flush().pixels,0);
  assert.ok(s.stats().coveredUpdates>0);
  s.delete("cover");
  s.flush();assert.deepEqual(s.pixels(),reference(w,h,[lower]));
  // A nonrectangular contour can prove complete sample coverage too.
  cover={kind:"ellipse",coords:[-w,-h,2*w,2*h],visible:true,color:"#115599"};
  s.set("cover",cover);s.flush();
  const before=s.stats().coveredUpdates;
  lower={...lower,color:"#deb078"};s.set("lower",lower);
  assert.equal(s.flush().tiles.length,0);
  assert.ok(s.stats().coveredUpdates>before);
  cover={...cover,opacity:128};s.set("cover",cover);s.flush();
  assert.deepEqual(s.pixels(),reference(w,h,[lower,cover]));
  // A partial sample boundary is not an opaque witness, even when
  // the conservative pixel rectangle contains the whole edge tile.
  cover=rect([.5,0,w,h],"#223344");
  s.set("cover",cover);s.flush();
  lower={...lower,color:"#9020f0"};s.set("lower",lower);
  const edge=s.flush();assert.ok(edge.tiles.length>0);
  assert.deepEqual(s.pixels(),reference(w,h,[lower,cover]));
  // A semantic edit can quantize to precisely the old pixels.
  s.set("cover",rect([.50001,0,w,h],"#223344"));
  const same=s.flush();assert.equal(same.tiles.length,0);assert.ok(same.unchangedTiles>0);
  s.invalidateAll();assert.equal(s.flush().tiles.length,s.stats().totalTiles);
});

test("coverage facts survive paint changes and remain optional under the exact frame budget",async()=>{
  const {rasterFrameBytes}=await import("../src/native-raster-resolution.mjs");
  const w=97,h=81,frame=Number(rasterFrameBytes(w,h)),
    cached=createNativeRasterSurface({width:w,height:h}),
    bare=createNativeRasterSurface({width:w,height:h,memoryBudget:frame}),
    small=createNativeRasterSurface({width:w,height:h,memoryBudget:frame+640});
  const coords=Array.from({length:80},(_,i)=>{
    const a=i*Math.PI/40,r=i%2?24:37;
    return [Math.round((48+r*Math.cos(a))*256)/256,Math.round((40+r*Math.sin(a))*256)/256];
  }).flat();
  const shape={kind:"polygon",coords,visible:true,color:"#ff3300a0"};
  for(const s of [cached,bare,small]){
    s.set("p",shape);const first=s.flush();assert.ok(first.scanlines>0);
  }
  assert.equal(bare.stats().coverageEntries,0);
  assert.ok(cached.stats().coverageEntries>0);
  assert.ok(small.stats().coverageEstimatedBytes<=640);
  for(const color of ["#0088ff70","#009900e0","#111111ff"]){
    const next={...shape,color};
    for(const s of [cached,bare,small])s.set("p",next);
    const retained=cached.flush(),uncached=bare.flush();small.flush();
    assert.equal(retained.scanlines,0);
    assert.ok(retained.coverageHits>0);
    assert.ok(uncached.scanlines>0);
    assert.deepEqual(cached.pixels(),bare.pixels());
    assert.deepEqual(small.pixels(),bare.pixels());
    assert.ok(small.stats().coverageEstimatedBytes<=640);
  }
  cached.delete("p");cached.flush();
  assert.equal(cached.stats().coverageEntries,0);
  assert.equal(cached.stats().coverageEstimatedBytes,0);
});

test("opaque witnesses remain correct through arbitrary ordered edits and transparent backgrounds",()=>{
  const w=35,h=33,s=createNativeRasterSurface({width:w,height:h}),commands=new Map();
  let seed=631;const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let i=0;i<60;i++){
    const id=String(rand(6));
    if(i%7===0){commands.delete(id);s.delete(id);}
    else{
      const x=rand(45)/2-4,y=rand(45)/2-4,r=x+rand(40)/2+2,b=y+rand(40)/2+2,
        c=i%4===0?rect([-2,-2,w+2,h+2],"#57a3f0"):
          i%4===1?{kind:"ellipse",coords:[-15,-12,w+15,h+12],visible:true,color:"#ab1266",opacity:i%3?255:192}:
          rect([x,y,r,b],i%2?"#006644":"#99aa77af",{visible:i%5!==0});
      commands.set(id,c);s.set(id,c);
    }
    s.flush();assert.deepEqual(s.pixels(),reference(w,h,[...commands.values()]),"step "+i);
  }
  const bg=createNativeRasterSurface({width:35,height:33,background:"#75432137"});
  bg.flush();const first=pixel(bg,0,0);
  assert.ok(bg.pixels().every((v,i)=>v===first[i%4]));
  bg.set("translucent",rect([0,0,35,33],"#abcdef00"));assert.equal(bg.flush().tiles.length,0);
  bg.invalidateAll();assert.equal(bg.flush().tiles.length,bg.stats().totalTiles);
});

test("ordered compositing prefixes reuse exact premultiplied samples across translucent layer edits",async()=>{
  const {rasterFrameBytes}=await import("../src/native-raster-resolution.mjs");
  const w=96,h=65,frame=Number(rasterFrameBytes(w,h)),cached=createNativeRasterSurface({width:w,height:h}),
    bare=createNativeRasterSurface({width:w,height:h,memoryBudget:frame}),
    bounded=createNativeRasterSurface({width:w,height:h,memoryBudget:frame+22000});
  const surfaces=[cached,bare,bounded],layers=new Map();
  function set(id,c){layers.set(id,c);for(const s of surfaces)s.set(id,c);}
  function remove(id){layers.delete(id);for(const s of surfaces)s.delete(id);}
  function check(){
    const [a,b]=surfaces.map(s=>s.flush());
    assert.deepEqual(cached.pixels(),bare.pixels());assert.deepEqual(bounded.pixels(),bare.pixels());
    assert.ok(bounded.stats().retainedEstimatedBytes<=bounded.stats().coverageBudget);
    assert.equal(bare.stats().retainedEstimatedBytes,0);
    return [a,b];
  }
  for(let i=0;i<7;i++)set("layer"+i,rect([-2,-2,w+2,h+2],i%2?"#aabbcc80":"#51347140",{opacity:230-i*11}));
  set("top",{kind:"rect",coords:[0,0,w,h],visible:true,gradient:{coords:[0,0,w,h],from:"#123456",to:"#f1d3a5"},opacity:129});
  check();
  assert.ok(cached.stats().prefixEntries>0);
  assert.ok(cached.stats().retainedEstimatedBytes<=cached.stats().coverageBudget);
  for(let i=0;i<5;i++){
    set("top",{...layers.get("top"),opacity:131+i});
    const [a,b]=check();
    assert.equal(a.prefixHits,cached.stats().totalTiles);
    assert.equal(a.shapeVisits,cached.stats().totalTiles);
    assert.ok(a.prefixElidedLayers>=cached.stats().totalTiles*7);
    assert.ok(b.shapeVisits>a.shapeVisits*5);
  }
  // Change a lower layer, then return to a high-layer edit. A prefix
  // must be invalidated before its earlier samples become observable.
  set("layer2",{...layers.get("layer2"),color:"#ee903384"});
  const [lower]=check();assert.equal(lower.prefixHits,0);
  set("top",{...layers.get("top"),opacity:200});check();
  set("top",{...layers.get("top"),opacity:199});
  const [recovered]=check();assert.ok(recovered.prefixHits>0);
  set("cover",rect([0,0,w,h],"#102030"));check();
  set("layer0",{...layers.get("layer0"),color:"#ffff0067"});
  const [hidden]=check();assert.equal(hidden.pixels,0);
  remove("cover");check();
  remove("top");check();
  set("top",rect([33,32,67,64],"#ff883380"));check();
  for(const s of surfaces)s.invalidateAll();
  const [forced]=check();assert.equal(forced.tiles.length,cached.stats().totalTiles);
});

test("compositing prefixes are independent of the history of edits, layer removal and memory pressure",async()=>{
  const {rasterFrameBytes}=await import("../src/native-raster-resolution.mjs");
  const w=39,h=35,frame=Number(rasterFrameBytes(w,h)),s=createNativeRasterSurface({width:w,height:h,memoryBudget:frame+38000}),commands=new Map();
  let seed=7721;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  for(let i=0;i<90;i++){
    const id=String(rand(9)),x=rand(15)/2,y=rand(13)/2,
      next=rect(i%3?[x,y,w-x,h-y]:[-1,-1,w+1,h+1],
        i%7?"#3366aabb":"#aabbcc",{opacity:i%7?40+rand(210):255,visible:i%13!==0});
    if(i%6===0){s.delete(id);commands.delete(id);}
    else{s.set(id,next);commands.set(id,next);}
    if(i%11===0){
      // More than one changed layer before a flush.
      const second=String(rand(9)),other=rect([0,0,w,h],"#83ccde70");
      s.set(second,other);commands.set(second,other);
    }
    s.flush();
    assert.deepEqual(s.pixels(),reference(w,h,[...commands.values()]),"step "+i);
    assert.ok(s.stats().retainedEstimatedBytes<=38000);
  }
});

test("lossless prefix sample encodings retain uniform and axis-aligned backgrounds under small budgets",async()=>{
  const {rasterFrameBytes}=await import("../src/native-raster-resolution.mjs");
  const w=96,h=65,frame=Number(rasterFrameBytes(w,h));
  for(const axis of [null,[0,0,w,0],[0,0,0,h]]){
    const cached=createNativeRasterSurface({width:w,height:h,memoryBudget:frame+5000}),
      bare=createNativeRasterSurface({width:w,height:h,memoryBudget:frame});
    const bottom=axis?{kind:"rect",coords:[0,0,w,h],visible:true,gradient:{coords:axis,from:"#123456",to:"#d3a115"},opacity:170}:rect([0,0,w,h],"#9a310d90");
    const top=rect([0,0,w,h],"#327f50a0");
    for(const s of [cached,bare]){s.set("bottom",bottom);s.set("middle",rect([0,0,w,h],"#55991740"));s.set("top",top);}
    const first=cached.flush();bare.flush();
    assert.equal(first.compactPrefixStores,cached.stats().totalTiles);
    assert.equal(cached.stats().prefixEntries,cached.stats().totalTiles);
    assert.ok(cached.stats().prefixEstimatedBytes<=5000);
    assert.deepEqual(cached.pixels(),bare.pixels());
    for(let i=0;i<3;i++){
      for(const s of [cached,bare])s.set("top",{...top,opacity:130+i*10});
      const update=cached.flush();bare.flush();
      assert.equal(update.prefixHits,cached.stats().totalTiles);
      assert.deepEqual(cached.pixels(),bare.pixels());
    }
  }
});

test("shared raster facts reuse geometry, paint, frames and ordered prefixes across independent surfaces",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const {createNativeResourcePool}=await import("../src/native-resources.mjs");
  const resources=createNativeResourcePool({maxBytes:8*1024*1024,policy:"lru"}),
    pool=createNativeRasterFactPool({maxBytes:6*1024*1024,resources}),w=96,h=65;
  const bare=createNativeRasterSurface({width:w,height:h}),
    a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
    b=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
    c=createNativeRasterSurface({width:w,height:h,sharedFacts:pool});
  const bottom={kind:"ellipse",coords:[-30,-20,w+30,h+20],visible:true,color:"#339944",opacity:170},
    mid={kind:"polygon",coords:[0,0,w,0,w,h,0,h],visible:true,gradient:{coords:[0,0,w,h],from:"#252529",to:"#aa8822"},opacity:120},
    top=rect([0,0,w,h],"#894326a0");
  try{
    for(const [i,s] of [bare,a,b].entries()){
      s.set("bottom"+i,bottom);s.set("mid"+i,mid);s.set("top"+i,top);
    }
    bare.flush();
    const first=a.flush(),second=b.flush();
    assert.equal(second.sharedFrameHits,a.stats().totalTiles);
    assert.equal(second.shapeVisits,0);assert.equal(second.scanlines,0);
    assert.equal(b.stats().geometryBuilds,0);assert.equal(b.stats().sharedGeometryHits,3);
    assert.ok(b.stats().sharedPaintHits>=4);
    assert.deepEqual(a.pixels(),bare.pixels());assert.deepEqual(b.pixels(),bare.pixels());
    assert.ok(first.shapeVisits>0);
    // A different top layer cannot use a complete frame, but its exact
    // lower ordered composition and geometry are still the same facts.
    const changed={...top,color:"#a15a6980"};
    c.set("otherBottom",bottom);c.set("otherMid",mid);c.set("otherTop",changed);
    bare.set("top0",changed);bare.flush();
    const partial=c.flush();
    assert.equal(partial.sharedFrameHits,0);
    assert.equal(partial.sharedPrefixHits,c.stats().totalTiles);
    assert.equal(partial.shapeVisits,c.stats().totalTiles);
    assert.deepEqual(c.pixels(),bare.pixels());
    assert.notDeepEqual(c.pixels(),b.pixels());
    // No alias from a mutable frame, and a later independent edit must
    // not alter another scene even when their initial facts were shared.
    const original=b.pixels(),copy=b.pixels();copy.fill(0);
    assert.deepEqual(b.pixels(),original);
    a.delete("mid1");a.flush();assert.deepEqual(b.pixels(),original);
    assert.ok(resources.stats().kinds["raster-facts"].estimatedBytes>0);
    resources.setBudget(0);
    assert.equal(pool.stats().estimatedBytes,0);
    c.set("otherTop",top);c.flush();
    bare.set("top0",top);bare.flush();assert.deepEqual(c.pixels(),bare.pixels());
    assert.equal(pool.stats().estimatedBytes,0);
  }finally{pool.close();}
  assert.equal(resources.stats().estimatedBytes,0);
});

test("shared raster identities include resolution, background, fill multiplicity and source order",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({maxBytes:40000,resources:false});
  const w=49,h=35,one=rect([0,0,40,29],"#88002270"),two=rect([5,4,45,33],"#2255aa99");
  try{
    for(let i=0;i<35;i++){
      const options={width:w+i%2,height:h,logicalWidth:i%3===0?100:w,logicalHeight:h,background:i%4===0?"#22881155":"#00000000"},
        a=createNativeRasterSurface({...options,sharedFacts:pool}),b=createNativeRasterSurface(options);
      const commands=i%2?[two,one,one]:[one,two];
      for(const [j,c] of commands.entries()){a.set("a"+j,c);b.set("b"+j,c);}
      a.flush();b.flush();assert.deepEqual(a.pixels(),b.pixels());
      pool.setBudget(i%5===0?0:40000);
      a.set("a0",{...commands[0],opacity:255});b.set("b0",{...commands[0],opacity:255});
      a.flush();b.flush();assert.deepEqual(a.pixels(),b.pixels());
      assert.ok(pool.stats().estimatedBytes<=pool.stats().maxBytes);
    }
  }finally{pool.close();}
});

test("cross-scene coverage and opaque witnesses remain independent under removal and contour revisions",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=67,h=65,
    lower=rect([0,0,w,h],"#aa2200"),cover={kind:"ellipse",coords:[-w,-h,2*w,2*h],visible:true,color:"#115599"};
  const a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
    b=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
    bare=createNativeRasterSurface({width:w,height:h});
  try{
    a.set("lower",lower);a.set("cover",cover);a.flush();
    // Absolute ranks and IDs differ, but the semantic paint sequence does not.
    b.set("irrelevant",rect([0,0,0,0],"#00ff00"));b.delete("irrelevant");
    b.set("B",lower);b.set("C",cover);
    assert.equal(b.flush().sharedFrameHits,b.stats().totalTiles);
    b.set("B",{...lower,color:"#0055aa"});assert.equal(b.flush().pixels,0);
    b.delete("C");b.flush();
    bare.set("B",{...lower,color:"#0055aa"});bare.flush();assert.deepEqual(b.pixels(),bare.pixels());
    assert.notDeepEqual(a.pixels(),b.pixels());
    // Make a different paint for the same complex coverage. There is no
    // complete-frame identity, but exact sample spans can be reused.
    const translucent={...cover,color:"#f00fdd90"};
    b.set("C",translucent);bare.set("C",translucent);
    const result=b.flush();bare.flush();
    assert.ok(result.sharedRowHits>0);assert.equal(result.scanlines,0);
    assert.deepEqual(b.pixels(),bare.pixels());
  }finally{pool.close();}
});

test("committed raster tiles share immutable payloads and exact PNG text across independent frames",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=97,h=65,
    a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
    b=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
    c=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
    solid=rect([0,0,w,h],"#1266ac");
  let encodes=0;
  const encode=(w,h,rgba)=>{encodes++;return encodeNativeRasterPNG(w,h,rgba).toString("base64");};
  try{
    assert.ok(a.pixels().every(v=>v===0));
    a.set("solid",solid);const first=a.flush();
    assert.equal(a.stats().uniqueFrameFacts,1);
    assert.equal(a.stats().uniqueFramePayloadBytes,4);
    assert.equal(a.stats().frameFactBuilds,1);
    assert.equal(a.stats().contentFrameAdoptions+a.stats().sharedFrameAdoptions,first.tiles.length-1);
    assert.equal(first.sharedFrameHits,first.tiles.length-4);
    b.set("another",solid);const second=b.flush();
    assert.equal(second.sharedFrameHits,first.tiles.length);
    assert.equal(b.stats().frameFactBuilds,0);
    assert.equal(b.stats().sharedFrameAdoptions,first.tiles.length);
    assert.deepEqual(a.pixels(),b.pixels());
    // A different ordered paint program has exactly the same output.
    c.set("covered",rect([0,0,w,h],"#ab1100"));c.set("new",solid);
    const third=c.flush();
    assert.equal(third.sharedFrameHits,first.tiles.length);
    assert.equal(third.shapeVisits,0);
    assert.equal(c.stats().frameFactBuilds,0);
    assert.equal(c.stats().uniqueFrameFacts,1);
    assert.deepEqual(c.pixels(),a.pixels());
    const texts=first.tiles.map(t=>a.tileText(t,encode));
    assert.equal(encodes,4,"only distinct edge tile dimensions need encoding");
    assert.deepEqual(second.tiles.map(t=>b.tileText(t,encode)),texts);
    assert.deepEqual(third.tiles.map(t=>c.tileText(t,encode)),texts);
    assert.equal(encodes,4);
    assert.equal(b.stats().tileTextBuilds,0);
    assert.equal(b.stats().tileTextHits,second.tiles.length);
    const old=b.pixels();
    const region={x:27,y:29,width:52,height:34},part=b.readTile(region);
    for(let y=0;y<region.height;y++)
      assert.deepEqual(part.subarray(y*region.width*4,(y+1)*region.width*4),
        old.subarray(((region.y+y)*w+region.x)*4,((region.y+y)*w+region.x+region.width)*4));
    part.fill(0);
    assert.deepEqual(b.pixels(),old);
    const facts=pool.stats();
    assert.ok(facts.sharedPayloads>=1);
    assert.ok(facts.sharedPayloadEstimatedBytes<=facts.estimatedBytes);
    pool.setBudget(0);
    assert.equal(pool.stats().estimatedBytes,0);assert.equal(pool.stats().sharedPayloads,0);
    assert.deepEqual(b.pixels(),old);assert.deepEqual(c.pixels(),old);
    a.set("solid",{...solid,color:"#a2b3c4"});a.flush();
    assert.deepEqual(b.pixels(),old);assert.notDeepEqual(a.pixels(),old);
    a.delete("solid");a.flush();assert.ok(a.pixels().every(v=>v===0));
    assert.equal(a.stats().residentFrameTiles,0);
    const again=b.tileText(first.tiles[0],encode);
    assert.equal(again,texts[0]);assert.equal(encodes,5);
  }finally{pool.close();}
});

test("compact tile directory reads arbitrary regions and preserves gradient and dense sample parity",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=73,h=69,
    s=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),b=createNativeRasterSurface({width:w,height:h});
  try{
    const colors=["#155a97","#f6e8b1"];
    for(const axis of [[0,0,w,0],[0,0,0,h],[0,0,w,h]]){
      for(const r of [s,b])r.set("g",{kind:"rect",coords:[0,0,w,h],visible:true,
        gradient:{coords:axis,from:colors[0],to:colors[1]},opacity:177});
      s.flush();b.flush();assert.deepEqual(s.pixels(),b.pixels());
      if(axis[1]===axis[3]||axis[0]===axis[2])assert.ok(s.stats().framePayloadBytes<w*h*4/8);
      const full=s.pixels();
      for(const region of [{x:0,y:0,width:w,height:h},{x:17,y:23,width:47,height:42},{x:w-2,y:h-2,width:2,height:2}]){
        const actual=s.readTile(region);
        for(let y=0;y<region.height;y++)assert.deepEqual(actual.subarray(y*region.width*4,(y+1)*region.width*4),
          full.subarray(((region.y+y)*w+region.x)*4,((region.y+y)*w+region.x+region.width)*4));
      }
      const copy=s.pixels();copy.fill(9);assert.deepEqual(s.pixels(),full);
      pool.clear();assert.deepEqual(s.pixels(),full);
    }
    s.delete("g");s.flush();assert.ok(s.pixels().every(v=>v===0));
    assert.equal(s.stats().framePayloadBytes,0);
  }finally{pool.close();}
});

test("translated GS components share exact local tile effects, not absolute positions or source names",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=256,h=128,
    a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),b=createNativeRasterSurface({width:w,height:h});
  const shapes=[
    rect([1,1,63,63],"#517f9b"),
    {kind:"polygon",coords:[3,6,55,4,61,29,36,28,59,58,4,59,20,30],visible:true,
      gradient:{coords:[2,3,60,57],from:"#ae7630",to:"#26518a"},opacity:190},
    {kind:"ellipse",coords:[9,7,56,57],visible:true,color:"#a438aa80"}
  ];
  const translate=(c,x,y,scale=1)=>({...c,coords:c.coords.map((v,i)=>(v+(i%2?y:x))*scale),
    ...(c.gradient?{gradient:{...c.gradient,coords:c.gradient.coords.map((v,i)=>(v+(i%2?y:x))*scale)}}:{})});
  try{
    for(let j=0;j<8;j++)for(const [i,c] of shapes.entries()){
      const next=translate(c,j%4*64,Math.floor(j/4)*64);
      a.set(j+":"+i,next);b.set(j+":"+i,next);
    }
    const f=a.flush();b.flush();
    assert.equal(f.sharedFrameHits,28);
    assert.equal(f.pixels,4096);
    assert.deepEqual(a.pixels(),b.pixels());
    const cropped=a.readTile({x:64,y:64,width:64,height:64});
    assert.deepEqual(cropped,a.readTile({x:0,y:0,width:64,height:64}));
    const changed=translate(shapes[1],128.25,64);
    a.set("6:1",changed);b.set("6:1",changed);a.flush();b.flush();
    assert.deepEqual(a.pixels(),b.pixels());
    const shifted=translate(shapes[1],128,64);
    a.set("6:1",shifted);b.set("6:1",shifted);
    const reverted=a.flush();b.flush();
    assert.ok(reverted.sharedFrameHits>0);assert.deepEqual(a.pixels(),b.pixels());
    const c=createNativeRasterSurface({width:64,height:64,logicalWidth:128,logicalHeight:128,sharedFacts:pool}),
      d=createNativeRasterSurface({width:64,height:64});
    for(const [i,s] of shapes.entries()){
      c.set("rescaled"+i,translate(s,0,0,2));d.set("original"+i,s);
    }
    const exact=c.flush();d.flush();
    assert.equal(exact.sharedFrameHits,4);
    assert.deepEqual(c.pixels(),d.pixels());
  }finally{pool.close();}
});

test("complete opaque sample overwrite canonicalizes independent backgrounds, covered layers and witness geometry",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=73,h=65;
  const make=background=>createNativeRasterSurface({width:w,height:h,background,sharedFacts:pool});
  const a=make("#123456"),b=make("#aabbcc80"),bare=createNativeRasterSurface({width:w,height:h,background:"#aabbcc80"});
  const cover={kind:"rect",coords:[0,0,w,h],visible:true,
    gradient:{coords:[0,0,w,h],from:"#175cdd",to:"#e8ab31"}},
    ellipse={...cover,kind:"ellipse",coords:[-w,-h,2*w,2*h]},
    top=rect([2,3,w-1,h-2],"#29582ca0");
  try{
    a.set("hidden",rect([0,0,w,h],"#11aa44"));a.set("cover",cover);a.set("top",top);
    a.flush();
    for(const s of [b,bare]){
      s.set("unused",rect([0,0,0,0],"#112233"));s.delete("unused");
      for(let i=0;i<5;i++)s.set("under"+i,rect([i,i,w-i,h-i],"#aa11bb80"));
      s.set("differentCover",ellipse);s.set("differentTop",top);
    }
    const hit=b.flush();bare.flush();
    assert.equal(hit.sharedOpaqueFrameHits,b.stats().totalTiles);
    assert.equal(hit.shapeVisits,0);assert.equal(hit.pixels,0);assert.ok(hit.keyElidedLayers>0);
    assert.deepEqual(b.pixels(),a.pixels());assert.deepEqual(b.pixels(),bare.pixels());
    // Same exact coverage fact and canonical prefix, different overlay.
    const next={...top,color:"#3177dda0"};
    for(const s of [b,bare])s.set("differentTop",next);
    const partial=b.flush();bare.flush();
    assert.ok(partial.sharedCoverHits>0);
    assert.ok(partial.sharedPrefixHits>0);
    assert.deepEqual(b.pixels(),bare.pixels());
    for(const s of [b,bare])s.set("under4",rect([0,0,w,h],"#ff1200"));
    assert.equal(b.flush().pixels,0);bare.flush();
    assert.deepEqual(b.pixels(),bare.pixels());
    // Losing opacity or coverage makes the previously elided facts
    // observable again; a false complete-coverage result is reusable
    // only for the same exact sample support.
    for(const c of [{...ellipse,opacity:254},{...cover,coords:[0,0,w-.5,h]},ellipse]){
      for(const s of [b,bare])s.set("differentCover",c);
      b.flush();bare.flush();assert.deepEqual(b.pixels(),bare.pixels());
    }
    pool.setBudget(0);
    assert.equal(pool.stats().estimatedBytes,0);
    for(const s of [b,bare])s.delete("differentCover");
    b.flush();bare.flush();assert.deepEqual(b.pixels(),bare.pixels());
    assert.notDeepEqual(b.pixels(),a.pixels());
    pool.setBudget(1024*1024);
    for(const s of [b,bare])s.set("differentCover",ellipse);
    b.flush();bare.flush();assert.deepEqual(b.pixels(),bare.pixels());
    // The restored cover was appended above the old overlay. Rank is
    // reconstructed from the current witness, never a cached scene ID.
    for(const s of [b,bare])s.set("differentTop",{...top,color:"#ffffff"});
    assert.equal(b.flush().pixels,0);bare.flush();
    assert.deepEqual(b.pixels(),bare.pixels());
  }finally{pool.close();}
});

test("rectangle support excludes zero-sample adjacent tiles and retains fractional edge samples",()=>{
  const w=64,h=64,s=createNativeRasterSurface({width:w,height:h});
  s.set("r",rect([0,0,32,32],"#194aa0"));s.flush();
  const next=rect([0,0,32,32],"#a45510");
  s.set("r",next);assert.equal(s.stats().dirtyTiles,1);
  assert.equal(s.flush().tiles.length,1);assert.deepEqual(s.pixels(),reference(w,h,[next]));
  const noSample={...next,coords:[0,0,32.24,32.24]};
  s.set("r",noSample);assert.equal(s.stats().dirtyTiles,1);
  assert.equal(s.flush().tiles.length,0);
  const newSample={...next,coords:[0,0,32.26,32.26]};
  s.set("r",newSample);assert.equal(s.stats().dirtyTiles,4);
  assert.equal(s.flush().tiles.length,3);assert.deepEqual(s.pixels(),reference(w,h,[newSample]));
  s.delete("r");assert.equal(s.stats().dirtyTiles,4);s.flush();
  assert.ok(s.pixels().every(v=>v===0));
});

test("collective opaque overwrite preserves order, fractional gaps, edits and prefix boundaries",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const {rasterFrameBytes}=await import("../src/native-raster-resolution.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=32,h=32;
  const a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
    b=createNativeRasterSurface({width:w,height:h,memoryBudget:Number(rasterFrameBytes(w,h))});
  const commands=new Map(),surfaces=[a,b];
  const set=(id,c)=>{commands.set(id,c);for(const s of surfaces)s.set(id,c);};
  const remove=id=>{commands.delete(id);for(const s of surfaces)s.delete(id);};
  function check(){
    const r=surfaces.map(s=>s.flush()),expected=reference(w,h,[...commands.values()]);
    for(const s of surfaces)assert.deepEqual(s.pixels(),expected);
    return r[0];
  }
  try{
    set("hidden",rect([0,0,w,h],"#ab1244"));
    const left=rect([0,0,16.5,h],"#11aa44"),right=rect([16.5,0,w,h],"#5577aa");
    set("left",left);set("between",rect([0,0,w,h],"#dd551080"));set("right",right);
    const first=check();
    assert.equal(first.jointOpaqueTiles,1);assert.equal(first.jointOccludedShapes,1);
    assert.equal(first.shapeVisits,3);assert.equal(a.stats().prefixEntries,0,"incomplete overwrite cannot be retained");
    set("hidden",rect([0,0,w,h],"#d3c25a"));
    assert.equal(check().pixels,0);
    set("overlay",rect([0,0,w,h],"#dcfe0050"));check();
    assert.equal(a.stats().prefixEntries,1);
    set("overlay",rect([0,0,w,h],"#ae15ff50"));
    assert.equal(check().prefixHits,1);
    for(const c of [{...right,coords:[17,0,w,h]},{...right,opacity:254},right]){
      set("right",c);check();
    }
    // Invalidate a witness and edit a covered layer before a single flush.
    remove("left");set("hidden",rect([0,0,w,h],"#446699"));check();
    set("left",left);check();
    pool.setBudget(0);
    set("overlay",rect([0,0,w,h],"#2c810094"));check();
    assert.equal(pool.stats().estimatedBytes,0);
    pool.setBudget(1024*1024);
    remove("right");check();
  }finally{pool.close();}
});

test("arbitrary polygon unions use exact sample rows across word and tile boundaries",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false});
  try{
    for(const w of [1,15,16,17,31,32,33,65])for(const h of [3,31,35]){
      const a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),commands=new Map();
      function set(id,c){commands.set(id,c);a.set(id,c);}
      const check=()=>{const r=a.flush();assert.deepEqual(a.pixels(),reference(w,h,[...commands.values()]),w+"x"+h);return r;};
      set("base",rect([0,0,w,h],"#925a16"));
      const upper={kind:"polygon",coords:[0,0,w,0,w,h],color:"#25ad44",visible:true},
        lower={kind:"polygon",coords:[0,0,w,h,0,h],color:"#283acc",visible:true};
      set("upper",upper);set("lower",lower);
      const first=check();assert.ok(first.jointOpaqueTiles>0);
      set("base",rect([0,0,w,h],"#9966ab"));assert.equal(check().pixels,0);
      set("lower",{...lower,coords:[0,.5,w,h+.5,0,h+.5]});check();
      set("upper",{...upper,opacity:254});check();
      set("upper",upper);set("lower",lower);check();
      set("base",rect([0,0,w,h],"#ae237a"));assert.equal(check().pixels,0);
      a.delete("upper");commands.delete("upper");check();
    }
  }finally{pool.close();}
});

test("uniform collective covers canonicalize different subdivisions and gradients into a single effect",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=64,h=64;
  const make=background=>createNativeRasterSurface({width:w,height:h,background,sharedFacts:pool});
  try{
    for(const paint of [{color:"#337ac2"},{gradient:{coords:[0,0,w,h],from:"#123456",to:"#cf8d12"}}]){
      pool.clear();
      const a=make("#ffffff"),b=make("#140f0a"),c=make("#e5ea11"),cold=make("#e5ea11");
      const shape=coords=>({kind:"rect",coords,visible:true,...paint});
      a.set("full",shape([0,0,w,h]));a.flush();
      for(const [s,vertical] of [[b,true],[c,false]]){
        s.set("hidden",rect([0,0,w,h],"#c92a44"));
        for(let i=0;i<4;i++){
          const t=i*16;
          s.set("part"+i,shape(vertical?[t,0,t+16,h]:[0,t,w,t+16]));
        }
        const r=s.flush();assert.equal(r.sharedOpaqueFrameHits,4);
        assert.equal(r.shapeVisits,0);assert.equal(r.pixels,0);
        assert.deepEqual(s.pixels(),a.pixels());
        s.set("hidden",rect([0,0,w,h],"#3873c4"));assert.equal(s.flush().pixels,0);
      }
      // Cold union collapse must also work without any shared frame.
      pool.clear();
      for(let i=0;i<4;i++)cold.set("p"+i,shape([0,i*16,w,i*16+16]));
      const r=cold.flush();assert.ok(r.collapsedOpaqueLayers>0);
      assert.deepEqual(cold.pixels(),a.pixels());
      // Adding a nonopaque overlay makes the collapsed group a reusable
      // prefix; changing a witness restores the ordinary ordered effects.
      const top=rect([0,0,w,h],"#cc351580");
      for(const s of [a,b,c,cold])s.set("top",top);
      a.flush();for(const s of [b,c,cold]){s.flush();assert.deepEqual(s.pixels(),a.pixels());}
      b.set("part0",{...shape([0,0,16,h]),opacity:200});b.flush();
      assert.notDeepEqual(b.pixels(),a.pixels());
      b.set("part0",shape([0,0,16,h]));b.flush();assert.deepEqual(b.pixels(),a.pixels());
    }
  }finally{pool.close();}
});

test("known conservative frame defers a stronger collective proof without suppressing visible edits",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=32,h=32,
    make=()=>createNativeRasterSurface({width:w,height:h,sharedFacts:pool});
  const commands=[rect([0,0,w,h],"#5171ae"),
    {kind:"ellipse",coords:[0,0,32,32],color:"#125599",visible:true},
    {kind:"ellipse",coords:[1,1,31,31],color:"#193341",visible:true}];
  try{
    const a=make(),b=make();
    for(const [i,c] of commands.entries()){a.set(String(i),c);b.set(String(i),c);}
    const first=a.flush(),second=b.flush();
    assert.ok(first.jointCoverageAttempts>0);assert.equal(first.jointOpaqueTiles,0);
    assert.equal(second.jointProofElisions,1);assert.equal(second.jointCoverageAttempts,0);
    assert.equal(second.sharedFrameHits,1);
    assert.deepEqual(b.pixels(),reference(w,h,commands));
    commands[0]=rect([0,0,w,h],"#cc4510");b.set("0",commands[0]);b.flush();
    assert.deepEqual(b.pixels(),reference(w,h,commands));assert.notDeepEqual(b.pixels(),a.pixels());
  }finally{pool.close();}
});

test("partial sample liveness eliminates only hidden contributions and preserves exact prefix observations",()=>{
  const w=32,h=32,s=createNativeRasterSurface({width:w,height:h}),commands=new Map();
  const set=(id,c)=>{commands.set(id,c);s.set(id,c);};
  const check=()=>{const r=s.flush();assert.deepEqual(s.pixels(),reference(w,h,[...commands.values()]));return r;};
  for(let i=0;i<12;i++)set("layer"+i,rect([0,0,w,h],"#2277b480",{opacity:160+i*3}));
  set("cover",rect([0,0,24,h],"#507799"));
  const first=check();
  assert.equal(first.partialRanges,1);assert.equal(first.partialPrefixDeferrals,1);
  assert.equal(first.sampleWrites,32*32*4);
  assert.equal(first.composedSampleElisions,11*8*32*4);
  assert.ok(first.partialClippedSpans>0);
  set("cover",rect([8.5,0,29.5,h],"#df9922"));
  check();assert.ok(s.stats().prefixEntries>0,"actual cover edits retain their exact lower observation");
  set("cover",rect([3.5,3.5,27.5,29.5],"#4067aa"));assert.ok(check().prefixHits>0);
  set("layer0",rect([0,0,w,h],"#ee5580aa"));check();
  set("cover",rect([0,0,24,h],"#7095b0",{opacity:254}));check();
  s.delete("cover");commands.delete("cover");check();
});

test("partial coverage uses exact disjoint runs across both mask words, with gradients and fractional edges",()=>{
  for(const w of [15,16,17,31,32,33,47,65]){
    const h=23,s=createNativeRasterSurface({width:w,height:h}),commands=new Map();
    const set=(id,c)=>{commands.set(id,c);s.set(id,c);};
    const check=()=>{const r=s.flush();assert.deepEqual(s.pixels(),reference(w,h,[...commands.values()]),"width "+w);return r;};
    for(let i=0;i<5;i++)set("g"+i,{kind:"rect",coords:[0,0,w,h],visible:true,opacity:120+i*20,
      gradient:{coords:i%3===0?[w,h,0,0]:i%3===1?[0,0,w,0]:[0,0,0,h],from:"#123456",to:"#dcae39"}});
    set("island",{kind:"polygon",coords:[1,1,w-1,1,w-1,8,Math.floor(w/2)+.5,8,
      Math.floor(w/2)+.5,15,w-1,15,w-1,22,1,22],color:"#a061d9",visible:true});
    set("stripe",rect([2.5,4.5,Math.floor(w/2)+.5,20.5],"#77aabb"));
    const a=check();assert.ok(a.partialRanges>0);assert.ok(a.partialClippedSpans>0);
    set("stripe",rect([w/2-.5,4.5,w-1.5,20.5],"#3777aa"));check();
    set("island",{...commands.get("island"),opacity:254});check();
    set("island",{...commands.get("island"),opacity:255});check();
    s.delete("stripe");commands.delete("stripe");check();
  }
});

test("edits wholly inside a partial opaque rectangle need no raster work; exposure restores them",()=>{
  const w=32,h=32,s=createNativeRasterSurface({width:w,height:h}),commands=new Map();
  const set=(id,c)=>{commands.set(id,c);s.set(id,c);};
  const del=id=>{commands.delete(id);s.delete(id);};
  const check=()=>{const r=s.flush();assert.deepEqual(s.pixels(),reference(w,h,[...commands.values()]));return r;};
  set("hidden",rect([2,2,8,8],"#f124cc"));
  set("overlay",rect([1,1,19,19],"#abc33380"));
  set("cover",rect([0,0,20,20],"#4177aa"));
  check();
  for(let i=0;i<6;i++){
    set("hidden",rect([2+i*.5,2,8+i*.5,8],"#bb6a34"));
    const r=check();assert.equal(r.pixels,0);assert.equal(r.sampleWrites,0);
  }
  assert.ok(s.stats().partialCoveredUpdates>0);
  set("hidden",rect([17,17,25,25],"#55aaff"));assert.ok(check().pixels>0);
  set("hidden",rect([2,2,8,8],"#cc1122"));assert.ok(check().pixels>0);
  set("hidden",rect([3,3,9,9],"#cd8832"));set("cover",rect([10,10,20,20],"#4177aa"));assert.ok(check().pixels>0);
  set("cover",rect([0,0,20,20],"#4177aa"));check();
  del("hidden");assert.equal(check().pixels,0);
  del("cover");assert.ok(check().pixels>0);
});

test("visible composition identifies different hidden programs, subdivisions and disjoint order",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=32,h=32,
    make=()=>createNativeRasterSurface({width:w,height:h,sharedFacts:pool});
  const gradient={kind:"rect",coords:[0,0,w,h],visible:true,opacity:190,
    gradient:{coords:[0,0,w,h],from:"#173a91",to:"#d3a142"}},
    base=rect([0,0,w,h],"#15283b"),
    cover=rect([4,3,28,29],"#437a91"),
    top1=rect([0,0,16,7],"#db7351a0"),top2=rect([16,0,32,7],"#2975bb90"),
    hidden=rect([6,5,26,25],"#d22988");
  function populate(surface,commands){
    for(const [i,c] of commands.entries())surface.set("shape"+i,c);
    const r=surface.flush();
    assert.deepEqual(surface.pixels(),reference(w,h,commands));
    return r;
  }
  try{
    const a=make(),first=[base,gradient,hidden,cover,top1,top2];
    assert.equal(populate(a,first).visibleIdentityBuilds,1);
    const b=make(),parts=[base,gradient,
      {kind:"ellipse",coords:[8,6,25,26],visible:true,color:"#11223380"},
      rect([6,7,20,27],"#ffc0019a"),
      rect([4,3,16,29],"#437a91"),rect([16,3,28,29],"#437a91"),top2,top1];
    const hit=populate(b,parts);
    assert.equal(hit.sharedVisibleFrameHits,1);assert.equal(hit.pixels,0);
    assert.equal(hit.sampleWrites,0);assert.deepEqual(b.pixels(),a.pixels());
    // A different geometric description of the same exact support.
    const c=make(),polygonParts=[base,gradient,
      rect([7,8,23,24],"#fe8133"),{kind:"polygon",coords:[4,3,28,3,28,29,4,29],
        visible:true,color:"#437a91"},top1,top2];
    assert.equal(populate(c,polygonParts).sharedVisibleFrameHits,1);
    assert.deepEqual(c.pixels(),a.pixels());
    // Canonical adoption must not create a fictitious opaque barrier.
    const changed={...parts[4],coords:[4,3,12.5,29]};
    b.set("shape4",changed);parts[4]=changed;
    assert.ok(b.flush().pixels>0);assert.deepEqual(b.pixels(),reference(w,h,parts));
    assert.notDeepEqual(b.pixels(),a.pixels());
    pool.clear();b.invalidateAll();b.flush();
    assert.deepEqual(b.pixels(),reference(w,h,parts));
    pool.setBudget(0);b.delete("shape5");parts.splice(5,1);b.flush();
    assert.deepEqual(b.pixels(),reference(w,h,parts));
    assert.equal(pool.stats().estimatedBytes,0);
  }finally{pool.close();}
});

test("visible programs distinguish translucent order, multiplicity, background and exact gradient phase",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=32,h=32;
  const opaque=rect([5,5,27,27],"#427a93"),lower=rect([0,0,w,h],"#dd442280"),
    upper=rect([2,0,w,15],"#145ad180"),
    gradient={kind:"rect",coords:[0,0,w,h],visible:true,opacity:150,
      gradient:{coords:[0,0,w,h],from:"#121929",to:"#d7a362"}};
  function render(commands,background){
    const s=createNativeRasterSurface({width:w,height:h,sharedFacts:pool,...(background?{background}:{})}),
      bare=createNativeRasterSurface({width:w,height:h,...(background?{background}:{})});
    for(const [i,c] of commands.entries()){s.set("s"+i,c);bare.set("s"+i,c);}
    const r=s.flush();bare.flush();
    assert.deepEqual(s.pixels(),bare.pixels());
    if(!background)assert.deepEqual(s.pixels(),reference(w,h,commands));
    return {s,r};
  }
  try{
    const seed=render([gradient,lower,upper,opaque]);
    const variants=[
      [gradient,upper,lower,opaque],
      [gradient,lower,lower,upper,opaque],
      [{...gradient,gradient:{...gradient.gradient,coords:[1,0,w+1,h]}},lower,upper,opaque],
      [gradient,lower,upper,{...opaque,opacity:220}],
      [gradient,lower,upper,rect([5.5,5,27,27],"#427a93")]
    ];
    for(const commands of variants){
      const {s,r}=render(commands);
      assert.equal(r.sharedVisibleFrameHits,0);
      assert.notDeepEqual(s.pixels(),seed.s.pixels());
    }
    // A one-unit opacity change may round to identical RGBA8 pixels.
    // Require exact rendering, not an artificial output difference.
    const nearlyOpaque=render([gradient,lower,upper,{...opaque,opacity:254}]);
    assert.equal(nearlyOpaque.r.sharedVisibleFrameHits,0);
    const colored=render([gradient,lower,upper,opaque],"#21335570");
    assert.equal(colored.r.sharedVisibleFrameHits,0);
    assert.notDeepEqual(colored.s.pixels(),seed.s.pixels());
    const repeat=render([gradient,lower,upper,rect([5,5,16,27],"#427a93"),
      rect([16,5,27,27],"#427a93")]);
    assert.equal(repeat.r.sharedVisibleFrameHits,1);
    assert.deepEqual(repeat.s.pixels(),seed.s.pixels());
  }finally{pool.close();}
});

test("visible composition admission remains optional under budget pressure",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false,maxBytes:800});
  const commands=[rect([0,0,32,32],"#ddaa9960"),rect([3,4,25,26],"#ab1234")],
    s=createNativeRasterSurface({width:32,height:32,sharedFacts:pool});
  try{
    for(const [i,c] of commands.entries())s.set("s"+i,c);
    const r=s.flush();assert.equal(r.visibleIdentityDeferrals,1);
    assert.deepEqual(s.pixels(),reference(32,32,commands));
    assert.ok(pool.stats().estimatedBytes<=800);
    pool.setBudget(0);s.invalidateAll();s.flush();
    assert.deepEqual(s.pixels(),reference(32,32,commands));
    assert.equal(pool.stats().estimatedBytes,0);
  }finally{pool.close();}
});

test("ordered solid transfers reuse exact RGBA8 compositions across changing geometry and destinations",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false});
  const paints=[["#c3412a80",231],["#1597ce",93],["#231983a0",187],["#ebbb43",142],["#64a17e",67]];
  function populate(surface,kind,coords,width,height,variant){
    const base={kind:"rect",coords:[0,0,width,height],visible:true,opacity:165,
      gradient:{coords:[0,0,width,height],from:variant?"#43261b":"#1362b4",to:variant?"#a0d1ef":"#e7bd36"}};
    const commands=[base,...paints.map(([color,opacity])=>({kind,coords,color,opacity,visible:true})),
      rect([0,0,width,height],"#3e91ac80")];
    commands.forEach((c,i)=>surface.set("layer"+i,c));
    const r=surface.flush();
    assert.deepEqual(surface.pixels(),reference(width,height,commands));
    return {r,commands};
  }
  try{
    const a=createNativeRasterSurface({width:32,height:32,sharedFacts:pool});
    // The varying lower gradient deliberately has different support:
    // this isolates a destination-independent solid transfer.
    const first=populate(a,"rect",[1,1,31,31],32,32,false);
    assert.ok(first.r.transferBuilds>0);assert.ok(first.r.composedSampleElisions>0);
    assert.equal(first.r.transferTableEvaluations,4*1024);
    const b=createNativeRasterSurface({width:47,height:35,sharedFacts:pool});
    const second=populate(b,"ellipse",[3,1,43,34],47,35,true);
    assert.ok(second.r.sharedTransferHits>0);assert.ok(second.r.composedSampleElisions>0);
    assert.equal(second.r.transferBuilds,0,"same transfer does not depend on shape or dimensions");
    assert.equal(second.r.sharedFrameHits,0,"must reuse algebra, not the entire frame");
    const moved=[8,2,44,31];
    for(let i=1;i<=paints.length;i++){
      second.commands[i]={...second.commands[i],coords:moved};
      b.set("layer"+i,second.commands[i]);
    }
    const update=b.flush();
    assert.ok(update.sharedTransferHits>0);
    assert.deepEqual(b.pixels(),reference(47,35,second.commands));
    const changed={...second.commands[3],opacity:201};
    second.commands[3]=changed;b.set("layer3",changed);b.flush();
    assert.deepEqual(b.pixels(),reference(47,35,second.commands));
    pool.clear();b.invalidateAll();b.flush();
    assert.deepEqual(b.pixels(),reference(47,35,second.commands));
    pool.setBudget(0);b.invalidateAll();b.flush();
    assert.deepEqual(b.pixels(),reference(47,35,second.commands));
    assert.equal(pool.stats().estimatedBytes,0);
  }finally{pool.close();}
});

test("solid transfer composition preserves rounding, translucent order, and prefix boundaries",()=>{
  const w=32,h=32,s=createNativeRasterSurface({width:w,height:h}),commands=new Map();
  const set=(id,c)=>{commands.set(id,c);s.set(id,c);};
  const check=()=>{const r=s.flush();assert.deepEqual(s.pixels(),reference(w,h,[...commands.values()]));return r;};
  const colors=["#bd2174","#b9e93a","#1425d0","#62a98c","#efb156"];
  for(let i=0;i<colors.length;i++)set("s"+i,rect([0,0,w,h],colors[i],{opacity:61+i*35}));
  set("top",rect([0,0,5,7],"#2060ae80"));
  const first=check();assert.equal(first.transferBuilds,1);assert.equal(first.composedLayers,4);
  set("top",rect([1,2,7,9],"#348cb9a0"));assert.ok(check().prefixHits>0);
  const prev=s.pixels();
  set("s1",rect([0,0,w,h],colors[3],{opacity:166}));
  set("s3",rect([0,0,w,h],colors[1],{opacity:96}));
  check();assert.notDeepEqual(s.pixels(),prev);
  set("s2",rect([.5,0,w,h],colors[2],{opacity:131}));check();
  s.delete("s3");commands.delete("s3");check();
  // A known opaque input followed by several rounded operators
  // produces one destination-independent packed word.
  const opaque=createNativeRasterSurface({width:w,height:h}),list=[
    rect([0,0,w,h],"#b32375"),...colors.map((c,i)=>rect([0,0,w,h],c,{opacity:61+i*35})),
    rect([1,1,2,2],"#aa113380")];
  list.forEach((c,i)=>opaque.set("s"+i,c));
  const r=opaque.flush();assert.ok(r.constantTransferBuilds>0);
  assert.deepEqual(opaque.pixels(),reference(w,h,list));
});

test("common gradient phase composes exact rounded ramps across geometry and axis motion",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false});
  const colors=[["#e82764","#34a9dd",168],["#5132be","#dda126",127],
    ["#1572af","#b16833",94],["#df9c28","#2aee88",203]];
  function commands(w,h,coords,axis,kind="rect",opaque=false){
    return [...colors.map(([from,to,opacity],i)=>({kind,coords,visible:true,
      opacity:i===0&&opaque?255:opacity,gradient:{coords:axis,from,to}})),
      {kind,coords,color:"#754293",opacity:137,visible:true},
      rect([0,0,w,h],"#6c42a890")];
  }
  function render(surface,cs){
    cs.forEach((c,i)=>surface.set("s"+i,c));
    const r=surface.flush();
    assert.deepEqual(surface.pixels(),reference(surface.width,surface.height,cs));
    return r;
  }
  try{
    for(const opaque of [false,true]){
      pool.clear();
      const a=createNativeRasterSurface({width:32,height:32,sharedFacts:pool}),
        ca=commands(32,32,[0,0,32,32],[0,0,32,32],"rect",opaque);
      const first=render(a,ca);
      assert.ok(first.rampTransferBuilds>0);
      assert.ok(first.composedRampTransfers>0);
      assert.equal(first.rampTransferEvaluations,5*256);
      const b=createNativeRasterSurface({width:47,height:35,sharedFacts:pool}),
        cb=commands(47,35,[2,1,44,34],[47,2,-3,35],"ellipse",opaque);
      const second=render(b,cb);
      assert.ok(second.sharedRampTransferHits>0);
      assert.equal(second.rampTransferBuilds,0);
      assert.equal(second.sharedFrameHits,0);
      for(let frame=0;frame<5;frame++){
        for(let i=0;i<5;i++){
          const c=cb[i],coords=[3+frame*.5,1,44-frame*.5,34];
          cb[i]={...c,coords,...(c.gradient?{gradient:{...c.gradient,coords:[frame,3,47-frame,35]}}:{})};
          b.set("s"+i,cb[i]);
        }
        const r=b.flush();assert.ok(r.sharedRampTransferHits>0);
        assert.deepEqual(b.pixels(),reference(47,35,cb));
      }
      // An independently changed phase cannot be folded into the common ramp.
      cb[2]={...cb[2],gradient:{...cb[2].gradient,coords:[0,35,47,0]}};
      b.set("s2",cb[2]);b.flush();
      assert.deepEqual(b.pixels(),reference(47,35,cb));
      pool.setBudget(0);b.invalidateAll();b.flush();
      assert.deepEqual(b.pixels(),reference(47,35,cb));assert.equal(pool.stats().estimatedBytes,0);
      pool.setBudget(8*1024*1024);
    }
  }finally{pool.close();}
});

test("gradient ramp composition preserves distinct backdrops and exact prefix observations",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=32,h=32;
  const commands=[
    {kind:"rect",coords:[0,0,w,h],visible:true,opacity:157,gradient:{coords:[0,0,w,0],from:"#dc1624",to:"#2398b2"}},
    {kind:"rect",coords:[0,0,w,h],visible:true,opacity:192,gradient:{coords:[0,9,w,9],from:"#2467dd",to:"#d8be43"}},
    rect([0,0,w,h],"#a841d170"),
    rect([4,4,23,24],"#18b574a0")
  ];
  try{
    for(const background of ["#00000000","#1e437996","#eabe11"]){
      const a=createNativeRasterSurface({width:w,height:h,background,sharedFacts:pool}),
        b=createNativeRasterSurface({width:w,height:h,background});
      commands.forEach((c,i)=>{a.set("s"+i,c);b.set("s"+i,c);});
      const r=a.flush();b.flush();
      assert.ok(r.rampTransferBuilds>0);
      assert.deepEqual(a.pixels(),b.pixels());
      for(const opacity of [80,187,255]){
        const c={...commands[3],opacity};
        a.set("s3",c);b.set("s3",c);a.flush();b.flush();
        assert.deepEqual(a.pixels(),b.pixels());
      }
      a.delete("s2");b.delete("s2");a.flush();b.flush();
      assert.deepEqual(a.pixels(),b.pixels());
    }
  }finally{pool.close();}
});

test("narrow gradient transfers survive changing arbitrary destinations and independent phase groups",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false});
  const palette=[
    ["#c12b89","#2477dc"],["#3fa1bd","#d8b442"],["#cc791a","#427319"],
    ["#419bd1","#8e2765"],["#aa2992","#dca4a1"],["#37a16b","#cddd37"]];
  const w=32,h=32;
  function make(width,height,kind,coords,axis,baseAxis,variant){
    const base={kind:"rect",coords:[0,0,width,height],visible:true,opacity:175,
      gradient:{coords:baseAxis,from:variant?"#9bc114":"#372d88",to:"#e35c3a"}};
    return [base,...palette.map(([from,to],i)=>({kind,coords,visible:true,opacity:187+i*4,
      gradient:{coords:axis,from,to}})),rect([0,0,width,height],"#182a4b60")];
  }
  function populate(surface,commands){
    commands.forEach((c,i)=>surface.set("s"+i,c));
    const r=surface.flush();
    assert.deepEqual(surface.pixels(),reference(surface.width,surface.height,commands));
    return r;
  }
  try{
    const a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
      first=make(w,h,"rect",[0,0,w,h],[0,0,w,h],[w,0,0,h],false);
    const r=populate(a,first);
    assert.equal(r.phaseTransferBuilds,1);
    assert.ok(r.composedPhaseTransfers>0);
    assert.ok(r.phaseTransferEntries<=256*4*5);
    const b=createNativeRasterSurface({width:47,height:37,sharedFacts:pool}),
      second=make(47,37,"ellipse",[1,1,46,36],[47,0,0,37],[0,0,47,37],true);
    const reused=populate(b,second);
    assert.ok(reused.sharedPhaseTransferHits>0);
    assert.equal(reused.phaseTransferBuilds,0);
    assert.equal(reused.sharedFrameHits,0);
    // Change a lower independently phased material and the group's
    // projection. The transfer must remain a function of its input.
    for(let i=0;i<4;i++){
      second[0]={...second[0],gradient:{...second[0].gradient,coords:[i,2,47,37-i]}};
      for(let j=1;j<=palette.length;j++)second[j]={...second[j],gradient:{
        ...second[j].gradient,coords:[47-i,2,0,37-i]}};
      second.forEach((c,j)=>b.set("s"+j,c));
      const update=b.flush();assert.ok(update.sharedPhaseTransferHits>0);
      assert.deepEqual(b.pixels(),reference(47,37,second));
    }
    second[3]={...second[3],gradient:{...second[3].gradient,coords:[0,0,47,37]}};
    b.set("s3",second[3]);b.flush();
    assert.deepEqual(b.pixels(),reference(47,37,second));
    pool.setBudget(0);b.invalidateAll();b.flush();
    assert.deepEqual(b.pixels(),reference(47,37,second));
    assert.equal(pool.stats().estimatedBytes,0);
  }finally{pool.close();}
});

test("recurrent diagonal phase fields are shared independently of material edits and clipped supports",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=64,h=32,
    a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool});
  const commands=[{kind:"rect",coords:[0,0,w,h],visible:true,opacity:150,
      gradient:{coords:[0,0,w,h],from:"#175a8b",to:"#d4ab32"}},
    {kind:"ellipse",coords:[0,0,w,h],visible:true,opacity:176,
      gradient:{coords:[w,1,0,h],from:"#34a2bb",to:"#ce4931"}},
    rect([0,0,w,h],"#c25a8180")];
  const check=()=>{const r=a.flush();assert.deepEqual(a.pixels(),reference(w,h,commands));return r;};
  try{
    commands.forEach((c,i)=>a.set("s"+i,c));assert.equal(check().phaseFieldBuilds,0);
    for(let i=0;i<3;i++){
      commands[0]={...commands[0],gradient:{...commands[0].gradient,
        from:["#ab1347","#226db4","#15a76c"][i]}};
      a.set("s0",commands[0]);
      const r=check();
      if(i===0)assert.ok(r.phaseFieldBuilds>0);
      else{assert.ok(r.sharedPhaseFieldHits>0);assert.ok(r.phaseFieldReads>0);}
    }
    commands[1]={...commands[1],coords:[3.5,2,61,30]};
    a.set("s1",commands[1]);assert.ok(check().sharedPhaseFieldHits>0);
    pool.clear();a.invalidateAll();check();
    pool.setBudget(0);a.invalidateAll();const r=check();
    assert.equal(r.phaseFieldReads,0);assert.equal(pool.stats().estimatedBytes,0);
  }finally{pool.close();}
});

test("packed recurrent phase fields preserve positive and negative deltas, saturated rows and dense fallback",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const pool=createNativeRasterFactPool({resources:false});
  try{
    for(const [w,h,axis,compact] of [
      [64,32,[0,0,512,400],true],
      [63,32,[512,0,0,400],true],
      [32,32,[512,512,600,600],true],
      [32,32,[1,1,7,4],false]
    ]){
      pool.clear();
      const s=createNativeRasterSurface({width:w,height:h,sharedFacts:pool});
      const commands=[{kind:"rect",coords:[0,0,w,h],visible:true,opacity:177,
        gradient:{coords:axis,from:"#c7157b",to:"#2c88b7"}}];
      let builds=0,packed=0,expanded=0;
      for(const from of ["#c7157b","#27a4e1","#a1cd35"]){
        commands[0]={...commands[0],gradient:{...commands[0].gradient,from}};
        s.set("g",commands[0]);const r=s.flush();
        builds+=r.phaseFieldBuilds;packed+=r.compactPhaseFieldBuilds;expanded+=r.phaseFieldExpandedSamples;
        assert.deepEqual(s.pixels(),reference(w,h,commands));
      }
      assert.ok(builds>0);
      assert.equal(packed>0,compact);
      assert.equal(expanded>0,compact);
    }
  }finally{pool.close();}
});

test("GS pixel machine executes with and without optional raster fact budgets",async()=>{
  const {createNativeRasterFactPool}=await import("../src/native-raster.mjs");
  const {rasterFrameBytes}=await import("../src/native-raster-resolution.mjs");
  const pool=createNativeRasterFactPool({resources:false}),w=64,h=32;
  try{
    const a=createNativeRasterSurface({width:w,height:h,sharedFacts:pool}),
      b=createNativeRasterSurface({width:w,height:h,memoryBudget:Number(rasterFrameBytes(w,h))});
    const commands=[
      {kind:"rect",coords:[0,0,w,h],visible:true,opacity:131,
        gradient:{coords:[0,0,w,h],from:"#c2573e",to:"#3279d1"}},
      {kind:"rect",coords:[0,0,w,h],visible:true,opacity:131,
        gradient:{coords:[w,0,0,h],from:"#c2573e",to:"#3279d1"}},
      {kind:"rect",coords:[0,0,w,h],visible:true,opacity:207,
        gradient:{coords:[0,1,w,1],from:"#c2573e",to:"#3279d1"}}
    ];
    const check=()=>{
      commands.forEach((c,i)=>{a.set("s"+i,c);b.set("s"+i,c);});
      const r=a.flush(),minimal=b.flush(),expected=reference(w,h,commands);
      assert.deepEqual(a.pixels(),expected);assert.deepEqual(b.pixels(),expected);
      assert.ok(minimal.nativeGradientSamples>0);
      assert.equal(minimal.nativePixelSamples,minimal.sampleWrites);
      assert.ok(r.nativeGradientSamples>0);
      assert.equal(r.nativePixelSamples,r.sampleWrites);
      assert.ok(r.nativeResolvedPixels>0);
      assert.ok(r.nativePhaseSamples>0);
      assert.equal(r.widePhaseSamples,0);
      assert.ok(r.nativePixelBatches>0&&r.nativePixelBatches<r.nativePixelSpans);
      assert.equal(a.stats().sharedPixelWorkspaceBytes,65536);
      assert.equal(pool.stats().kinds["gradient-operator"],undefined);
      return r;
    };
    check();
    for(const opacity of [51,190,244]){
      commands[0]={...commands[0],opacity};
      commands[1]={...commands[1],opacity};
      check();
    }
    pool.clear();a.invalidateAll();b.invalidateAll();check();
    pool.setBudget(0);a.invalidateAll();b.invalidateAll();check();
    assert.equal(pool.stats().estimatedBytes,0);
  }finally{pool.close();}
});

test("GS pixel program executes all operations in the same standalone Linux and WebAssembly kernel",async()=>{
  const {kernelHex,semanticHash}=await import("../scripts/legacy-archive/generated/native-raster-pixels.mjs"),
    {manifest}=await import("../scripts/legacy-archive/generated/native-raster-pixels-linux.mjs"),
    {bootstrapTargets,emitBootstrapTarget}=await import("../src/selfhost/bootstrap-targets.mjs"),
    {readSelfhostSource}=await import("../src/selfhost/modules.mjs"),
    {verifyNativeLinuxExecutable}=await import("../src/native-machine-linux-verify.mjs"),
    {spawnSync}=await import("node:child_process"),
    {fileURLToPath}=await import("node:url");
  const targets=bootstrapTargets.filter(t=>t.source==="selfhost/raster-pixels.gs");
  assert.equal(targets.length,3);
  const p=compileNative(readSelfhostSource(targets[0]));
  assert.equal(p.semanticHash,semanticHash);
  for(const t of targets){
    const path=new URL("../src/"+t.output,import.meta.url),actual=readFileSync(path,t.binary?undefined:"utf8");
    assert.deepEqual(emitBootstrapTarget(p,t),actual);
  }
  const linuxOptions=targets.find(t=>t.target==="linux-image").linuxOptions,
    file=new URL("../src/generated/native-raster-pixels-linux.elf",import.meta.url);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"rp_tile",readFileSync(file),{isolate:true,regionOptions:linuxOptions}),manifest);
  assert.equal(manifest.runtime.interpreter,false);
  assert.equal(manifest.runtime.dynamicLinker,false);
  assert.equal(manifest.runtime.libc,false);
  const memory=new WebAssembly.Memory({initial:1,maximum:1}),words=new Uint32Array(memory.buffer),
    run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const pack=rgba=>rgba.reduce((a,v,c)=>(a|(v<<(8*c)))>>>0,0),
    byte=(v,c)=>(v>>>(8*c))&255,round=(n,d)=>Math.floor((n+d/2)/d),
    w=17,h=11,count=4*w*h,initial=Uint32Array.from({length:count},(_,i)=>pack([i%99,i%87,i%75,155+i%90]));
  const n=6,header=n*7,solid=header,palette=solid+1024,threshold=palette+256,phase=threshold+3072,
    program=new Uint32Array(phase+count);
  for(let c=0;c<4;c++)for(let d=0;d<256;d++)program[solid+c*256+d]=round([145,203,87,255][c]*123+d*132,255);
  for(let t=0;t<256;t++){
    program[palette+t]=pack([t,255-t,(t*37)&255,255]);
    for(let c=0;c<4;c++){
      const i=threshold+(t*4+c)*3;
      program[i]=c===3?253:((t*3+c*71)%235);
      program[i+1]=t;program[i+2]=Math.min(256,t+73);
    }
  }
  for(let i=0;i<count;i++)program[phase+i]=(i*43+29)&255;
  const commands=[[0,0,81,pack([25,40,67,150]),0,0,0],
    [1,13,390,solid,0,0,0],[2,5,count-5,palette,phase,149,0],
    [3,67,500,threshold,phase+33,0,3],[2,2,63,palette,phase+20,255,0],
    [0,count-3,3,pack([0,0,0,0]),0,0,0]];
  commands.forEach((v,i)=>program.set(v,i*7));
  const expected=initial.slice();
  for(const [op,start,len,src,ph,a,stride] of commands)for(let i=0;i<len;i++){
    const dst=expected[start+i],t=program[ph+i];
    expected[start+i]=op===0?src:pack(Array.from({length:4},(_,c)=>{
      const d=byte(dst,c);
      if(op===1)return program[src+c*256+d];
      if(op===2)return round(byte(program[src+t],c)*a+d*(255-a),255);
      const j=src+(4*t+c)*stride;
      return program[j]+Number(d>=program[j+1])+Number(d>=program[j+2]);
    }));
  }
  const beforeResolve=expected.slice();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*w*y+2*x,indices=[i,i+1,i+2*w,i+2*w+1],sum=c=>indices.reduce((v,j)=>v+byte(beforeResolve[j],c),0),
      alpha=sum(3),a=round(alpha,4);
    expected[y*w+x]=pack([0,1,2].map(c=>a?Math.min(255,round(sum(c)*255,alpha)):0).concat(a));
  }
  function execute(program,expected,accepted=true){
    words.set(initial,0);words.set(program,4096);
    assert.equal(run["rp_tile$word"](initial.length,0,program.length,16384,n,w,h),accepted?1:0);
    assert.deepEqual(words.slice(0,initial.length),expected);
    if(process.platform==="linux"&&process.arch==="x64"){
      const input=Buffer.alloc(40+4*(initial.length+program.length));
      [initial.length,program.length,n,w,h].forEach((v,i)=>input.writeBigUInt64LE(BigInt(v),8*i));
      for(const [i,v] of [...initial,...program].entries())input.writeUInt32LE(v,40+4*i);
      const result=spawnSync(fileURLToPath(file),[],{input,env:{PATH:""},timeout:5000});
      assert.equal(result.status,0,result.error?.message??result.stderr.toString());
      assert.equal(result.stdout.length,expected.byteLength);
      assert.deepEqual(result.stdout,Buffer.from(expected.buffer,expected.byteOffset,expected.byteLength));
    }
  }
  execute(program,expected);
  // A malformed later operation must not commit an earlier valid one.
  for(const [at,value] of [[5*7,4],[5*7+1,count],[4*7+4,program.length],[3*7+6,6]]){
    const invalid=program.slice();invalid[at]=value;execute(invalid,initial,false);
  }
  // Exact physical phase rows, including half-way rounding, saturation,
  // negative slopes and the upper end of the admitted denominator.
  let seed=127991;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
  for(let i=0;i<256;i++){
    const den=[0n,1n,128n,35184372088831n,BigInt(rand())][i%5],
      projection=i%3===0?-BigInt(rand()):i%3===1?den/2n:BigInt(rand())+den,
      delta=BigInt((rand()%1520000001)-760000000);
    assert.equal(run.rp_phase_row(4096,0,0n,64n,projection,delta,den),1);
    for(let j=0;j<64;j++){
      const v=projection+BigInt(j)*delta,
        exact=den===0n||v<=0n?0:v>=den?255:Number((v*255n+den/2n)/den);
      assert.equal(words[j],exact,"projection "+i+" sample "+j);
    }
  }
});
