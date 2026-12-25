import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {compileNative,parseNativeStateSource} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {emitNativePythonScalarModule} from "../src/native-python-codegen.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeRendererProtocol} from "../src/native-app-desktop.mjs";
import {createNativeTerminalSession} from "../src/native-app-terminal.mjs";
import {createNativeMotion} from "../src/native-motion.mjs";
import {createNativeAffineShape,affineSlots,affineKernelHash} from "../src/native-affine.mjs";
import {nativeFunctions as k} from "../scripts/legacy-archive/generated/native-affine.mjs";

const source=readFileSync(new URL("../examples/native-affine-app.gs",import.meta.url),"utf8");
const gs=readFileSync(new URL("../src/selfhost/affine.gs",import.meta.url),"utf8");
const scene={width:200,height:140};
const shape=(kind,values)=>({id:"shape",kind,transform:Object.fromEntries(affineSlots.map((key,i)=>[key,{literal:String(values[i])}]))});
const local=(coords,visible=true)=>({coords,visible});
const render=(kind,matrix,coords,viewport=scene)=>createNativeAffineShape(viewport,shape(kind,matrix),()=>{}).resolve(local(coords));

test("self-hosted affine arithmetic and rational circle identities are proved and reproducible",async()=>{
  const p=compileNative(gs);
  assert.equal(p.semanticHash,affineKernelHash);
  assert.equal(emitNativeModule(p),readFileSync(new URL("../scripts/legacy-archive/generated/native-affine.mjs",import.meta.url),"utf8"));
  assert.equal(emitNativePythonScalarModule(p),readFileSync(new URL("../src/generated/native_affine.py",import.meta.url),"utf8"));
  const v=await createNativeVerifier({solver:"native"});
  try{const proof=await v.checkProgram(p);assert.equal(proof.status,"proven");assert.equal(proof.functions.length,6);}finally{await v.close();}
  for(let i=0n;i<=32n;i++){
    const a=k.circle_x(i,32n),b=k.circle_y(i,32n),d=k.circle_den(i,32n);
    assert.equal(a*a+b*b,d*d);
    assert.equal(k.circle_radius(i,32n),d*d);
  }
});

test("affine declarations are canonical typed presentation-only changes",()=>{
  const p=compileNativeApplicationModel(source),spec=p.presentation.children[0].children[1];
  assert.equal(p.presentation.affineKernel,affineKernelHash);
  assert.deepEqual(spec.transform.tx,{binding:"state.shift"});
  assert.deepEqual(spec.transform.m12,{literal:"-1024"});
  assert.ok(Object.isFrozen(spec.transform));
  assert.deepEqual(compileNativeApplicationModel(parseNativeStateSource(source,{withViews:true})).presentation,p.presentation);
  assert.deepEqual(p.presentation.bindings.find(b=>b.binding==="state.shift").targets,[{id:"arm",slot:"tx"},{id:"beam",slot:"tx"}]);
  const edited=compileNativeApplicationModel(source.replace("transform 0 -1024 1024 0 state.shift 0","transform 1024 0 0 1024 state.shift 0"));
  assert.equal(edited.state.modelHash,p.state.modelHash);
  assert.notEqual(edited.presentation.presentationHash,p.presentation.presentationHash);
  for(const bad of ["transform 0 -1024 1024 0 state.reflected 0","transform 0 -1024 1024 0 state.shift","transform 0 -1024 1024 0 state.shift 0 transform 1 2 3 4 5 6","transform 0 -1024 1024 0 view.missing 0"])
    assert.throws(()=>compileNativeApplicationModel(source.replace("transform 0 -1024 1024 0 state.shift 0",bad)),/invalid|expected|must be|unknown|duplicate/i);
});

test("known rotation, reflection, shear, translation, scale, clipping and singular cases",()=>{
  const rect=[20,20,100,40];
  assert.deepEqual(render("rect",[0,-1024,1024,0,80,0],rect),local([60,20,60,100,40,100,40,20]));
  assert.deepEqual(render("rect",[-1024,0,0,1024,120,0],rect),local([100,20,20,20,20,40,100,40]));
  assert.deepEqual(render("rect",[1024,512,0,1024,0,0],rect),local([30,20,110,20,120,40,40,40]));
  assert.deepEqual(render("rect",[512,0,0,2048,10,5],rect),local([20,45,60,45,60,85,20,85]));
  assert.deepEqual(render("rect",[0,-1024,1024,0,30,0],rect),local([0,20,10,20,10,100,0,100]));
  assert.deepEqual(render("rect",[0,-1024,1024,0,10,0],rect),local([],false));
  assert.deepEqual(render("rect",[1024,0,0,0,0,0],rect),local([],false));
  assert.deepEqual(render("line",[1024,0,0,1024,-80,0],[200,110,0,110]),local([120,110,0,110]));
  assert.deepEqual(render("line",[1024,0,0,1024,-50,-50],[0,0,200,140]),local([21.428571701049805,0,150,90]));
  const huge="9".repeat(5001);
  assert.deepEqual(render("rect",[1024,0,0,1024,huge,0],rect),local([],false));
  assert.deepEqual(render("line",[huge,0,0,1024,0,0],[0,70,200,70]),local([0,70,200,70]));
  const ellipse=render("ellipse",[1024,0,0,1024,0,0],[20,30,100,70]);
  assert.equal(ellipse.coords.length,256);assert.equal(ellipse.visible,true);
  const xs=ellipse.coords.filter((_,i)=>i%2===0),ys=ellipse.coords.filter((_,i)=>i%2===1);
  assert.deepEqual([Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],[20,30,100,70]);
  for(let i=0;i<ellipse.coords.length;i+=2)
    assert.ok(Math.abs(((ellipse.coords[i]-60)/40)**2+((ellipse.coords[i+1]-50)/20)**2-1)<0.0001);
});

test("matrix changes and animated local geometry are independently invalidated and coalesced",()=>{
  const spec=shape("rect",[0,-1024,1024,0,80,0]);
  const affine=createNativeAffineShape(scene,spec,()=>{});
  const initial=local([20,20,100,40]);
  assert.deepEqual(affine.resolve(initial),local([60,20,60,100,40,100,40,20]));
  assert.equal(affine.resolve(initial),null);
  const motion=createNativeMotion({...spec,motion:{duration:1024,easing:"linear"}},initial);
  motion.retarget(local([20,20,120,40]),true,0);
  assert.deepEqual(affine.resolve(motion.sample(512)),local([60,20,60,110,40,110,40,20]));
  assert.equal(affine.set("tx","30"),true);
  assert.deepEqual(affine.resolve(),local([0,20,10,20,10,110,0,110]));
  assert.deepEqual(affine.resolve(motion.sample(1024)),local([0,20,10,20,10,120,0,120]));
  affine.set("tx","10");assert.deepEqual(affine.resolve(),local([],false));
  affine.set("tx","9");assert.equal(affine.resolve(),null);
});

test("cached tessellation is invalidated by local geometry, not by pose; offscreen re-entry is correct",()=>{
  const spec=shape("ellipse",[1024,0,0,1024,0,0]);
  const a=createNativeAffineShape(scene,spec,()=>{});
  const initial=local([20,30,100,70]),changed=local([30,40,110,80]);
  assert.deepEqual(a.resolve(initial),render("ellipse",[1024,0,0,1024,0,0],initial.coords));
  a.set("tx","250");
  assert.deepEqual(a.resolve(),local([],false));
  assert.equal(a.resolve(changed),null);
  a.set("tx","20");
  assert.deepEqual(a.resolve(),render("ellipse",[1024,0,0,1024,20,0],changed.coords));
  a.set("m12","512");
  assert.deepEqual(a.resolve(),render("ellipse",[1024,512,0,1024,20,0],changed.coords));
  assert.deepEqual(a.resolve({...changed,visible:false}),local([],false));
  assert.deepEqual(a.resolve(changed),render("ellipse",[1024,512,0,1024,20,0],changed.coords));
});

test("cached tessellation is invalidated by local geometry, not by pose; offscreen re-entry is correct",()=>{
  const spec=shape("ellipse",[1024,0,0,1024,0,0]);
  const a=createNativeAffineShape(scene,spec,()=>{});
  const initial=local([20,30,100,70]),changed=local([30,40,110,80]);
  assert.deepEqual(a.resolve(initial),render("ellipse",[1024,0,0,1024,0,0],initial.coords));
  a.set("tx","250");
  assert.deepEqual(a.resolve(),local([],false));
  assert.equal(a.resolve(changed),null);
  a.set("tx","20");
  assert.deepEqual(a.resolve(),render("ellipse",[1024,0,0,1024,20,0],changed.coords));
  a.set("m12","512");
  assert.deepEqual(a.resolve(),render("ellipse",[1024,512,0,1024,20,0],changed.coords));
  assert.deepEqual(a.resolve({...changed,visible:false}),local([],false));
  assert.deepEqual(a.resolve(changed),render("ellipse",[1024,512,0,1024,20,0],changed.coords));
});

test("application protocol sends only changed transform slots; terminal sees transformed committed geometry",async()=>{
  const app=await createNativeApplication({model:source,storePath:":memory:",initialState:{shift:"80",reach:"100",reflected:false},solver:"native"});
  try{
    const protocol=createNativeRendererProtocol(app);
    const init=protocol.initialize();
    assert.equal(init.presentation.affineKernel,affineKernelHash);
    const invoke=(id,revision,action,value,mode="apply")=>protocol.receive({type:"invoke",id,revision,mode,action,arguments:{value}});
    const preview=invoke(1,0,"move_arm","30","preview");
    assert.equal(preview.status,"preview");assert.deepEqual(preview.updates,[]);
    assert.equal(app.snapshot().revision,0);
    const update=invoke(2,0,"move_arm","30");
    assert.equal(update.status,"applied");
    assert.deepEqual(update.updates,[{id:"arm",slot:"tx",value:"30"},{id:"beam",slot:"tx",value:"30"}]);
    assert.match(createNativeTerminalSession(app).render(),/arm: polygon 0 20 10 20 10 100 0 100/);
    assert.deepEqual(invoke(3,1,"reflect_hub",true).updates,[{id:"hub",slot:"m11",value:"-1024"}]);
    assert.equal(app.snapshot().state.shift,"30");
  }finally{app.close();}
});

test("generated JavaScript and Python affine projections agree on 1200 mixed cases and exact viewport bounds",t=>{
  let seed=827;const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  const cases=[],expected=[];
  for(let j=0;j<1200;j++){
    const viewport={width:1+random(400),height:1+random(300)};
    const kind=["rect","ellipse","line"][j%3];
    const matrix=Array.from({length:6},(_,i)=>i<4?random(4097)-2048:random(801)-400);
    if(j===0)matrix[4]="9".repeat(5001);
    if(j===1)matrix[0]="-"+"9".repeat(5001);
    const a=random(viewport.width),b=random(viewport.height);
    const coords=[a,b,a+random(viewport.width-a+1),b+random(viewport.height-b+1)];
    if(j%4===0)coords[0]+=0.125;
    const command=local(coords,random(7)!==0&&coords[0]!==coords[2]&&coords[1]!==coords[3]);
    const spec=shape(kind,matrix),affine=createNativeAffineShape(viewport,spec,()=>{});
    const result=affine.resolve(command);
    assert.ok(result.coords.every((x,i)=>Number.isFinite(x)&&x>=0&&x<=(i%2?viewport.height:viewport.width)));
    assert.equal(result.visible,result.coords.length>0);
    if(result.visible){
      assert.equal(result.coords.length%2,0);
      assert.ok(kind==="line"?result.coords.length===4:result.coords.length>=6);
    }
    // For integral quarter-turn, shift, and shear cases wholly inside the
    // viewport the independent direct-coordinate formula must agree.
    if(kind==="rect"&&command.visible){
      const [m11,m12,m21,m22,tx,ty]=matrix;
      if(matrix.every(Number.isSafeInteger)&&m11*m22!==m12*m21){
        const [x,y,X,Y]=coords;
        const direct=[[x,y],[X,y],[X,Y],[x,Y]].flatMap(([u,v])=>[(m11*u+m12*v)/1024+tx,(m21*u+m22*v)/1024+ty]);
        if(direct.every((x,i)=>x>=0&&x<=(i%2?viewport.height:viewport.width)))assert.deepEqual(result,local(direct));
      }
    }
    assert.equal(affine.resolve(command),null);
    cases.push({scene:viewport,spec,command});expected.push(result);
  }
  const script="import json,sys\nfrom native_affine import AffineShape,semantic_hash\nout=[]\nfor case in json.load(sys.stdin):\n a=AffineShape(case['scene'],case['spec'],{});out.append(a.resolve(case['command']));assert a.resolve(case['command']) is None\nprint(json.dumps(dict(hash=semantic_hash,out=out)))";
  const python=process.env.GS_CODE_DESKTOP_PYTHON??(process.platform==="win32"?"python":"python3");
  const r=spawnSync(python,["-X","utf8","-B","-c",script],{cwd:fileURLToPath(new URL("../src",import.meta.url)),input:JSON.stringify(cases),encoding:"utf8",maxBuffer:16*1024*1024});
  if(r.error?.code==="ENOENT"){t.skip("Python absent; JavaScript invariant checks passed");return;}
  assert.equal(r.status,0,r.stderr);const actual=JSON.parse(r.stdout);assert.equal(actual.hash,affineKernelHash);assert.deepEqual(actual.out,expected);
});
