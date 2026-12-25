import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inflateSync} from "node:zlib";
import {compileNative,parseNativeStateSource} from "../src/native-language.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {createNativeMaterial,createNativeGradientRamp,createNativeGradientAxis,materialKernelHash,
  nativeTransferRange,createNativePhaseTransfer} from "../src/native-material.mjs";
import {createNativeRasterSurface} from "../src/native-raster.mjs";
import {createNativeRasterPresentation} from "../src/native-raster-scene.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeLocalAppSession} from "../src/native-app-session.mjs";
import {createNativeRendererProtocol} from "../src/native-app-desktop.mjs";
import {createNativeTerminalSession} from "../src/native-app-terminal.mjs";
const source=readFileSync(new URL("../examples/native-material-app.gs",import.meta.url),"utf8");
const initial={alpha:"128",endpoint:"180",reach:"112"};
const gs=readFileSync(new URL("../src/selfhost/material.gs",import.meta.url),"utf8");

test("GS gradient projection and phase contracts are proved and reproducible",async()=>{
  const p=compileNative(gs);
  assert.equal(p.semanticHash,materialKernelHash);
  assert.equal(emitNativeModule(p),readFileSync(new URL("../scripts/legacy-archive/generated/native-material.mjs",import.meta.url),"utf8"));
  const v=await createNativeVerifier({solver:"native"});
  try{const proof=await v.checkProgram(p);assert.equal(proof.status,"proven");assert.equal(proof.functions.length,2);}finally{await v.close();}
  const ramp=createNativeGradientRamp("#102030","#fedcba");
  for(let t=0;t<256;t++)for(let c=0;c<3;c++)
    assert.equal(ramp[t*3+c],Math.round(([16,32,48][c]*(255-t)+[254,220,186][c]*t)/255));
});

test("canonical typed materials preserve state identity and index only dependent paint slots",()=>{
  const p=compileNativeApplicationModel(source),shape=p.presentation.children[0].children[1];
  assert.equal(p.presentation.materialKernel,materialKernelHash);
  assert.deepEqual(shape.opacity,{binding:"state.alpha"});
  assert.deepEqual(shape.gradient.gx2,{binding:"state.endpoint"});
  assert.ok(Object.isFrozen(shape.gradient));assert.equal(shape.color,undefined);
  assert.deepEqual(p.presentation.bindings.find(b=>b.binding==="state.alpha").targets,[{id:"fill",slot:"opacity"}]);
  assert.deepEqual(p.presentation.bindings.find(b=>b.binding==="state.endpoint").targets,[{id:"fill",slot:"gx2"}]);
  assert.deepEqual(compileNativeApplicationModel(parseNativeStateSource(source,{withViews:true})).presentation,p.presentation);
  const edited=compileNativeApplicationModel(source.replace("#ffd083","#220033"));
  assert.equal(edited.state.modelHash,p.state.modelHash);
  assert.notEqual(edited.presentation.presentationHash,p.presentation.presentationHash);
  for(const bad of [
    source.replace("opacity state.alpha","opacity state.missing"),
    source.replace("opacity state.alpha","opacity 1 opacity 2"),
    source.replace("#ffd083","#xyz"),
    source.replace('gradient 16 16 state.endpoint 54 "#ffd083" "#e97a56"','gradient 16 16 state.endpoint "#ffd083" "#e97a56"')
  ])assert.throws(()=>compileNativeApplicationModel(bad),/invalid|expected|unknown|duplicate/i);
  const spec=p.presentation.children[0],m=createNativeMaterial(spec,shape,b=>({"state.alpha":"128","state.endpoint":"180"})[b]);
  assert.equal(m.current().opacity,128);const before=m.current();
  assert.equal(m.set("opacity","128"),false);assert.equal(m.current(),before);
  assert.equal(m.set("opacity","9".repeat(5001)),true);assert.equal(m.current().opacity,255);
  assert.equal(m.set("opacity","999"),false);assert.equal(m.set("gx2","-999"),true);
  assert.equal(m.current().gradient.coords[2],0);
});

function reference(width,height,axis,from,to,opacity){
  const a=[1,3,5].map(i=>parseInt(from.slice(i,i+2),16)),b=[1,3,5].map(i=>parseInt(to.slice(i,i+2),16));
  const [x0,y0,x1,y1]=axis,dx=x1-x0,dy=y1-y0,d=dx*dx+dy*dy;
  const pixels=new Uint8Array(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const sums=[0,0,0];
    for(const oy of [.25,.75])for(const ox of [.25,.75]){
      const t=d?Math.round(Math.max(0,Math.min(1,((x+ox-x0)*dx+(y+oy-y0)*dy)/d))*255):0;
      for(let c=0;c<3;c++){
        const s=Math.round((a[c]*(255-t)+b[c]*t)/255);
        sums[c]+=Math.round((s*opacity+[34,51,68][c]*(255-opacity))/255);
      }
    }
    const off=(y*width+x)*4;
    for(let c=0;c<3;c++)pixels[off+c]=Math.round(sums[c]/4);
    pixels[off+3]=255;
  }
  return pixels;
}
test("gradient coverage and source-over match independent per-sample reference",()=>{
  let seed=19;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  for(let i=0;i<50;i++){
    const width=17,height=13,from="#c0147f",to="#40efab",opacity=rand(256);
    const axis=[rand(width+1),rand(height+1),rand(width+1),rand(height+1)];
    if(i%4===0)axis[3]=axis[1];
    if(i%4===1)axis[2]=axis[0];
    if(i%4===2){axis[2]=axis[0];axis[3]=axis[1];}
    const surface=createNativeRasterSurface({width,height,background:"#223344"});
    surface.set("g",{kind:"rect",visible:true,coords:[0,0,width,height],opacity,gradient:{coords:axis,from,to}});
    surface.flush();assert.deepEqual(surface.pixels(),reference(width,height,axis,from,to,opacity),"axis "+axis);
  }
});

test("palette sharing survives axis and opacity changes; only changed tiles replay",()=>{
  const surface=createNativeRasterSurface({width:128,height:64,background:"#223344"});
  const g=(coords,opacity,axis=[0,0,128,64])=>({kind:"rect",coords,visible:true,opacity,gradient:{coords:axis,from:"#123456",to:"#fedcba"}});
  surface.set("a",g([0,0,20,20],128));
  surface.set("b",g([80,0,100,20],200));
  surface.flush();assert.equal(surface.stats().paletteEntries,1);
  surface.set("a",g([0,0,20,20],201,[10,2,120,44]));
  assert.equal(surface.stats().paletteEntries,1);
  const result=surface.flush();assert.equal(result.tiles.length,1);
  const before=surface.pixels();surface.invalidateAll();surface.flush();assert.deepEqual(surface.pixels(),before);
  assert.equal(surface.set("a",g([0,0,20,20],201,[10,2,120,44])),false);assert.equal(surface.flush().tiles.length,0);
  surface.delete("a");surface.delete("b");surface.flush();assert.equal(surface.stats().paletteEntries,0);
});

function decodeTile(png,width,height){
  const data=Buffer.from(png,"base64"),chunks=[];
  assert.deepEqual([...data.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  for(let p=8;p<data.length;){
    const n=data.readUInt32BE(p),kind=data.toString("ascii",p+4,p+8);
    if(kind==="IHDR"){assert.equal(data.readUInt32BE(p+8),width);assert.equal(data.readUInt32BE(p+12),height);}
    if(kind==="IDAT")chunks.push(data.subarray(p+8,p+8+n));p+=12+n;
  }
  const raw=inflateSync(Buffer.concat(chunks)),pixels=new Uint8Array(width*height*4);
  for(let y=0;y<height;y++){assert.equal(raw[y*(width*4+1)],0);pixels.set(raw.subarray(y*(width*4+1)+1,(y+1)*(width*4+1)),y*width*4);}
  return pixels;
}
test("one material renderer produces headless and desktop framebuffer deltas, preview and motion without business-state drift",async()=>{
  const app=await createNativeApplication({model:source,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    let now=0;
    const protocol=createNativeRendererProtocol(app,{clock:()=>now,reduced:false}),init=protocol.initialize();
    const session=createNativeLocalAppSession(app);
    const {renderer}=createNativeRasterPresentation(app.contract.presentation,"material",session.value);
    const surface=renderer.surface,frame=new Uint8Array(surface.width*surface.height*4);
    function receive(frames){
      for(const f of frames??[])for(const tile of f.tiles){
        const pixels=decodeTile(tile.png,tile.width,tile.height);
        for(let y=0;y<tile.height;y++)frame.set(pixels.subarray(y*tile.width*4,(y+1)*tile.width*4),((tile.y+y)*f.width+tile.x)*4);
      }
    }
    function parity(){surface.flush();assert.deepEqual(frame,surface.pixels());}
    receive(init.raster);parity();assert.equal(init.raster[0].tiles.length,32);
    const invoke=(id,revision,action,value,mode="apply")=>protocol.receive({type:"invoke",id,revision,action,mode,arguments:{value}});
    const pre=invoke(1,0,"change_alpha","255","preview");
    assert.equal(pre.status,"preview");assert.equal(pre.raster,undefined);assert.equal(app.snapshot().revision,0);parity();
    function apply(id,revision,action,value){
      const r=invoke(id,revision,action,value);
      assert.equal(r.status,"applied");
      renderer.update(r.updates,now);receive(r.raster);parity();return r;
    }
    const op=apply(2,0,"change_alpha","255");
    assert.deepEqual(op.updates,[{id:"fill",slot:"opacity",value:"255"}]);
    assert.equal(op.raster[0].tiles.length,8);
    assert.equal(apply(3,1,"change_alpha","999").raster[0].tiles.length,0);
    assert.ok(apply(4,2,"change_axis","200").raster[0].tiles.length>0);
    const a=apply(5,3,"change_reach","160");assert.equal(a.raster[0].active,true);
    now=300;renderer.tick(now);let response=protocol.receive({type:"raster-frame",id:6,reduced:false});
    assert.equal(response.raster[0].active,true);receive(response.raster);parity();
    now=320;renderer.setReducedMotion(true,now);response=protocol.receive({type:"raster-frame",id:7,reduced:true});
    assert.equal(response.raster[0].active,false);receive(response.raster);parity();
    assert.deepEqual(protocol.receive({type:"raster-frame",id:8,reduced:true}).raster,[]);
    assert.equal(app.snapshot().revision,4);
    assert.match(createNativeTerminalSession(app).render(),/fill: rect .* gradient .* opacity 255/);
  }finally{app.close();}
});

test("bounded machine gradient phase is exact across rounding boundaries and wide projection fallback",()=>{
  const fit={scale:1,x:0,y:0},axes=[
    [0,0,0,0],[0,0,127.5,0],[127.5,0,-3,0],[0,0,0,117],
    [-50.25,100,92.125,-53.5],[0,0,4194304,4194304],
    [0,0,2**27,2**26],[2**37,2**37,2**37+127,2**37-151],
    [0,0,1/256,1/256],[3.125,4.75,3.25,4.625]];
  let seed=123456789;
  const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  for(let i=0;i<200;i++)axes.push(Array.from({length:4},()=> (rand(100000)-50000)/256));
  for(const axis of axes){
    const a=createNativeGradientAxis(axis,fit),[x0,y0,x1,y1]=axis.map(v=>BigInt(Math.round(v*256))),
      dx=x1-x0,dy=y1-y0,den=dx*dx+dy*dy;
    for(const [sx,sy] of [[-1024,0],[0,0],[33,17],[-17,40],[2**28,2**26],[2**46,0],
      [Number((x0-64n)/128n),Number((y0-64n)/128n)]]){
      const row=a.row(sx,sy);
      for(let i=0;i<129;i++){
        const n=(BigInt(sx+i)*128n+64n-x0)*dx+(BigInt(sy)*128n+64n-y0)*dy,
          expected=den===0n||n<=0n?0:n>=den?255:Number((n*255n+den/2n)/den);
        assert.equal(row(),expected,axis.join(",")+" at "+sx+","+sy+"+"+i);
      }
    }
  }
  const a=createNativeGradientAxis([0,0,32,0],fit),b=createNativeGradientAxis([0,7,32,7],fit);
  assert.equal(a.phaseKey,b.phaseKey);
  assert.notEqual(a.phaseKey,createNativeGradientAxis([1,0,33,0],fit).phaseKey);
});

test("compact monotone gradient transfers preserve every byte input and phase including integer ties",()=>{
  const rampA=createNativeGradientRamp("#002155","#fedcba"),
    rampB=createNativeGradientRamp("#ef4310","#1043ed");
  const programs=[
    [{a:180,ramp:rampA},{a:205,rgb:[19,145,244]},{a:193,ramp:rampB},{a:222,ramp:rampA}],
    [{a:128,ramp:rampA},{a:200,ramp:rampB},{a:190,rgb:[254,0,125]},{a:182,ramp:rampB},{a:212,ramp:rampA}],
    [{a:255,ramp:rampA},{a:117,ramp:rampB}],
    [{a:0,ramp:rampA},{a:240,ramp:rampB},{a:245,rgb:[0,255,127]}]
  ];
  for(const materials of programs){
    const range=nativeTransferRange(materials.map(p=>p.a));
    const {stride,table}=createNativePhaseTransfer(materials,range);
    assert.equal(stride,range+1);
    for(let t=0;t<256;t++)for(let c=0;c<4;c++){
      const offset=(t*4+c)*stride;
      let last=0;
      for(let d=0;d<256;d++){
        let expected=d;
        for(const p of materials){
          const src=c===3?255:p.ramp?p.ramp[t*3+c]:p.rgb[c];
          expected=Math.floor((src*p.a+expected*(255-p.a)+127)/255);
        }
        let k=1;
        while(k<stride&&d>=table[offset+k])k++;
        const actual=table[offset]+k-1;
        if(actual!==expected)assert.equal(actual,expected,"phase "+t+" channel "+c+" destination "+d);
        if(d)assert.ok(actual===last||actual===last+1);
        last=actual;
      }
    }
  }
});

test("GS machine RGBA blending is exact over every source, destination and opacity byte",async()=>{
  const {kernelHex}=await import("../scripts/legacy-archive/generated/native-raster-pixels.mjs"),
    memory=new WebAssembly.Memory({initial:1,maximum:1}),
    run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports,
    samples=new Uint32Array(memory.buffer,0,4096),bytes=new Uint8Array(memory.buffer,0,16384),
    palette=new Uint8Array(memory.buffer,16384,1024),phases=new Uint32Array(memory.buffer,32768,4096);
  for(let t=0;t<256;t++){
    palette[t*4]=t;palette[t*4+1]=255-t;palette[t*4+2]=(73*t+31)&255;palette[t*4+3]=255;
  }
  for(let a=0;a<256;a++)for(let base=0;base<256;base+=16){
    for(let i=0;i<4096;i++){
      const d=i&255;
      phases[i]=base+(i>>>8);
      bytes[i*4]=d;bytes[i*4+1]=255-d;bytes[i*4+2]=(37*d+19)&255;bytes[i*4+3]=(79*d+11)&255;
    }
    assert.equal(run["rp_gradient$word"](4096,0,256,16384,4096,32768,0,4096,a),1);
    for(let i=0;i<4096;i++){
      const d=i&255,t=phases[i],v=[d,255-d,(37*d+19)&255,(79*d+11)&255];
      for(let c=0;c<4;c++){
        const expected=Math.floor((palette[t*4+c]*a+v[c]*(255-a)+127)/255);
        if(bytes[i*4+c]!==expected)assert.equal(bytes[i*4+c],expected,"phase "+t+" destination "+d+" channel "+c+" opacity "+a);
      }
    }
  }
});
