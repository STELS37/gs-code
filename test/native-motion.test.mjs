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
import {createNativeMotion,createNativeMotionIndex,motionKernelHash} from "../src/native-motion.mjs";
import {nativeFunctions as k} from "../scripts/legacy-archive/generated/native-motion.mjs";
const source=readFileSync(new URL("../examples/native-vector-app.gs",import.meta.url),"utf8");
const program=readFileSync(new URL("../src/selfhost/motion.gs",import.meta.url),"utf8");
const cmd=(x,visible=x!==0)=>({coords:[0,0,x,10],visible});
const policy=(easing="smooth",duration=1024)=>({kind:"rect",motion:{easing,duration}});
const DEN=1024n**3n;
test("canonical GS motion algebra is proved and both projections reproduce; all 1025 phase weights are bounded and monotonic",async()=>{
  const p=compileNative(program);
  assert.equal(p.semanticHash,motionKernelHash);
  assert.equal(emitNativeModule(p),readFileSync(new URL("../scripts/legacy-archive/generated/native-motion.mjs",import.meta.url),"utf8"));
  assert.equal(emitNativePythonScalarModule(p),readFileSync(new URL("../src/generated/native_motion.py",import.meta.url),"utf8"));
  const v=await createNativeVerifier({solver:"native"});
  try{const proof=await v.checkProgram(p);assert.equal(proof.status,"proven");assert.equal(proof.functions.length,3);}finally{await v.close();}
  let previous=-1n;
  for(let i=0n;i<=1024n;i++){
    const w=k.motion_smooth(i);
    assert.equal(w,3n*i*i*1024n-2n*i*i*i);
    assert.ok(w>=0n&&w<=DEN&&w>=previous);previous=w;
    assert.equal(k.motion_smooth(1024n-i),DEN-w);
    assert.equal(k.motion_linear(i),i*1024n**2n);
    assert.equal(k.motion_mix(9007199254740991n,3n,w),9007199254740991n*(DEN-w)+3n*w);
  }
  assert.equal(k.motion_smooth(0n),0n);assert.equal(k.motion_smooth(1024n),DEN);
  assert.equal(k.motion_smooth(512n),DEN/2n);
});

test("motion declarations are canonical and typed; presentation-only edits do not alter state identity",()=>{
  const p=compileNativeApplicationModel(source);
  const scene=p.presentation.children[1],fill=scene.children[1];
  assert.equal(p.presentation.motionKernel,motionKernelHash);
  assert.deepEqual(fill.motion,{duration:900,easing:"smooth"});
  assert.ok(Object.isFrozen(fill.motion));
  assert.deepEqual(compileNativeApplicationModel(parseNativeStateSource(source,{withViews:true})).presentation,p.presentation);
  const alternate=compileNativeApplicationModel(source.replaceAll("animate 900 smooth","animate 120 linear"));
  assert.equal(alternate.state.modelHash,p.state.modelHash);
  assert.notEqual(alternate.presentation.presentationHash,p.presentation.presentationHash);
  const staticModel=compileNativeApplicationModel(source.replaceAll(" animate 900 smooth",""));
  assert.equal(staticModel.state.modelHash,p.state.modelHash);
  assert.equal(staticModel.presentation.motionKernel,undefined);
  for(const bad of ["animate 0 smooth","animate 900 spring","animate 900 smooth animate 200 linear","animate 9007199254740992 smooth"])
    assert.throws(()=>compileNativeApplicationModel(source.replace("animate 900 smooth",bad)),/invalid|duplicate|expected/);
});

test("absolute time, exact endpoints, interruption, identical target and zero-area growth",()=>{
  const motion=createNativeMotion(policy(),cmd(0));
  assert.equal(motion.retarget(cmd(100),true,100),null);
  assert.equal(motion.active(),true);
  assert.deepEqual(motion.sample(612),cmd(50));
  // Sampling the same time and retargeting to the same target do not
  // publish redundant commands or restart the clock.
  assert.equal(motion.retarget(cmd(100),true,612),null);
  assert.deepEqual(motion.sample(1124),cmd(100));assert.equal(motion.active(),false);
  assert.equal(motion.sample(2000),null);
  motion.retarget(cmd(0),true,2000);
  assert.deepEqual(motion.sample(2512),cmd(50));
  assert.equal(motion.retarget(cmd(80),true,2512),null);
  assert.deepEqual(motion.sample(3024),cmd(65));
  // A clock older than the previously sampled time cannot rewind motion.
  assert.equal(motion.sample(3000),null);
  assert.deepEqual(motion.sample(3536),cmd(80));assert.equal(motion.active(),false);
  const sparse=createNativeMotion(policy("linear"),cmd(10)),dense=createNativeMotion(policy("linear"),cmd(10));
  sparse.retarget(cmd(90),true,0);dense.retarget(cmd(90),true,0);
  for(let i=1;i<777;i++)dense.sample(i);
  assert.deepEqual(sparse.sample(777),dense.sample(777));
  assert.deepEqual(sparse.sample(1024),cmd(90));
});

test("explicit hiding and reduced motion cancel work; a sparse index contains only active timelines",()=>{
  const m=createNativeMotion(policy("linear"),cmd(10)),index=createNativeMotionIndex();
  index.track("a",m);assert.equal(index.size(),0);
  m.retarget(cmd(90),true,0);index.track("a",m);assert.equal(index.size(),1);
  assert.deepEqual(index.tick(512),[{id:"a",command:cmd(50)}]);
  assert.deepEqual(m.retarget(cmd(90,false),false,512),cmd(90,false));
  index.track("a",m);assert.equal(index.size(),0);
  assert.deepEqual(m.retarget(cmd(20),true,600),cmd(20));
  assert.equal(m.active(),false);
  m.retarget(cmd(100),true,600);index.track("a",m);
  assert.deepEqual(index.tick(601,true),[{id:"a",command:cmd(100)}]);
  assert.equal(index.size(),0);assert.deepEqual(index.tick(10000),[]);
  assert.deepEqual(m.retarget(cmd(25),true,10001,true),cmd(25));
  assert.equal(m.active(),false);
});

test("JS/Python timelines match an independent rational reference across 2400 retarget/sample/hide/reduce operations",t=>{
  let seed=18271;const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  const cases=[],expected=[];
  for(let j=0;j<48;j++){
    const spec=policy(j%2?"smooth":"linear",1+random(1600)),initial=cmd(random(320));
    const motion=createNativeMotion(spec,initial,true),ops=[],answers=[];
    let time=0,previous=initial,start=0,lastTime=0,enabled=true,active=false;
    let end=initial.coords.map(x=>BigInt(x)*1024n),origin=end,current=end;
    function ref(op){
      const now=Math.max(lastTime,op.now);lastTime=now;
      if(active){
        const elapsed=now-start;
        if(op.reduced||elapsed>=spec.motion.duration){current=end;active=false;}
        else{
          const phase=BigInt(elapsed)*1024n/BigInt(spec.motion.duration);
          const w=spec.motion.easing==="linear"?phase*1048576n:phase*phase*(3072n-2n*phase);
          current=origin.map((a,i)=>(a*(DEN-w)+end[i]*w+DEN/2n)/DEN);
        }
      }
      if(op.command){
        const next=op.command.coords.map(x=>BigInt(x)*1024n);
        if(op.reduced||!enabled||!op.enabled){current=end=origin=next;active=false;}
        else if(next.some((v,i)=>v!==end[i])){origin=current;end=next;start=now;active=origin.some((v,i)=>v!==end[i]);}
        enabled=op.enabled;
      }
      const coords=current.map(v=>Number(v)/1024),command={coords,visible:enabled&&coords[0]!==coords[2]&&coords[1]!==coords[3]};
      const changed=JSON.stringify(command)!==JSON.stringify(previous);previous=command;
      return {command:changed?command:null,active};
    }
    for(let i=0;i<50;i++){
      time+=random(200);
      const op={now:Math.max(0,time-(random(8)===0?100:0)),reduced:random(10)===0};
      if(random(3)===0){op.enabled=random(5)!==0;const x=random(320);op.command=cmd(x,op.enabled&&x!==0);}
      const result=op.command?motion.retarget(op.command,op.enabled,op.now,op.reduced):motion.sample(op.now,op.reduced);
      const actual={command:result,active:motion.active()};
      assert.deepEqual(actual,ref(op));ops.push(op);answers.push(actual);
    }
    cases.push({spec,initial,ops});expected.push(answers);
  }
  const script="import json,sys\nfrom native_motion import Motion,semantic_hash\nout=[]\nfor case in json.load(sys.stdin):\n m=Motion(case['spec'],case['initial']);a=[]\n for o in case['ops']:\n  r=m.retarget(o['command'],o['enabled'],o['now'],o['reduced']) if 'command' in o else m.sample(o['now'],o['reduced']);a.append(dict(command=r,active=m.running))\n out.append(a)\nprint(json.dumps(dict(hash=semantic_hash,out=out)))";
  const python=process.env.GS_CODE_DESKTOP_PYTHON??(process.platform==="win32"?"python":"python3");
  const r=spawnSync(python,["-X","utf8","-B","-c",script],{cwd:fileURLToPath(new URL("../src",import.meta.url)),input:JSON.stringify(cases),encoding:"utf8",maxBuffer:16*1024*1024});
  if(r.error?.code==="ENOENT"){t.skip("Python interpreter absent; JS reference comparison passed");return;}
  assert.equal(r.status,0,r.stderr);const actual=JSON.parse(r.stdout);assert.equal(actual.hash,motionKernelHash);assert.deepEqual(actual.out,expected);
});
