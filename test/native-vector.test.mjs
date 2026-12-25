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
import {createNativeVectorShape,boundedVectorCoordinate,vectorKernelHash,vectorCoordinates} from "../src/native-vector.mjs";

const source=readFileSync(new URL("../examples/native-vector-app.gs",import.meta.url),"utf8");
const gs=readFileSync(new URL("../src/selfhost/vector.gs",import.meta.url),"utf8");
const huge="9".repeat(5001);
const python=process.env.GS_CODE_DESKTOP_PYTHON??(process.platform==="win32"?"python":"python3");

test("vector mathematics is native-proven and deterministically compiled for both targets",async()=>{
  const p=compileNative(gs);
  assert.equal(p.semanticHash,vectorKernelHash);
  assert.equal(emitNativeModule(p),readFileSync(new URL("../scripts/legacy-archive/generated/native-vector.mjs",import.meta.url),"utf8"));
  assert.equal(emitNativePythonScalarModule(p),readFileSync(new URL("../src/generated/native_vector.py",import.meta.url),"utf8"));
  const v=await createNativeVerifier({solver:"native"});
  try{
    const proof=await v.checkProgram(p);
    assert.equal(proof.status,"proven");assert.equal(proof.functions.length,3);
  }finally{await v.close();}
  assert.equal(boundedVectorCoordinate(huge,320n),320n);
  assert.equal(boundedVectorCoordinate("-"+huge,320n),0n);
  assert.throws(()=>boundedVectorCoordinate("01",320n),/exact vector coordinate/);
});

test("scene compilation is canonical, typed, and independent of persistent state identity",()=>{
  const {state,presentation}=compileNativeApplicationModel(source),scene=presentation.children[1];
  assert.equal(presentation.vectorKernel,vectorKernelHash);
  assert.deepEqual(scene.children.map(x=>x.kind),["rect","rect","line","ellipse"]);
  assert.deepEqual(presentation.bindings.find(x=>x.binding==="view.fill_end").targets,[{id:"fill",slot:"x2"}]);
  assert.ok(Object.isFrozen(scene.children[1].coordinates.x2));
  assert.deepEqual(compileNativeApplicationModel(parseNativeStateSource(source,{withViews:true})).presentation,presentation);
  const edit=compileNativeApplicationModel(source.replace('52 "#176f67" animate','52 "#002255" animate'));
  assert.equal(edit.state.modelHash,state.modelHash);
  assert.notEqual(edit.presentation.presentationHash,presentation.presentationHash);
  for(const bad of [
    source.replace('scene signal "Signal activity" 320 112','scene signal "Signal activity" 0 112'),
    source.replace("view.fill_end 52","state.live 52"),
    source.replace("when state.live","when state.level"),
    source.replace('rect fill','rect track'),
    source.replace('rect fill 0 24 view.fill_end 52 "#176f67"','rect fill 0 24 view.fill_end 52 "url(bad)"'),
    source.replace('stroke 2','stroke 0'),
    source.replace('rect track 0 24','rect track 0.5 24'),
    source.replace('rect track 0 24 320 52 "#c5dadd";','rect track 0 24 320 52 "#c5dadd" stroke 2;')
  ])assert.throws(()=>compileNativeApplicationModel(bad),/invalid|duplicate|expected|must be|unknown/i);
});

test("real application transaction publishes only dependent vector slots and does not mutate previews",async()=>{
  const app=await createNativeApplication({model:source,storePath:":memory:",initialState:{level:"40",live:true},solver:"native"});
  try{
    const protocol=createNativeRendererProtocol(app),init=protocol.initialize(),scene=init.presentation.children[1];
    const current=new Map(init.slots.map(s=>[s.id+":"+s.slot,s.value]));
    const get=(spec,binding)=>init.presentation.bindings.find(b=>b.binding===binding).targets.find(t=>t.id===spec.id);
    const shapes=new Map(scene.children.map(spec=>[spec.id,createNativeVectorShape(scene,spec,b=>{const target=get(spec,b);return current.get(target.id+":"+target.slot);})]));
    const commands=new Map([...shapes].map(([id,shape])=>[id,shape.resolve()]));
    assert.deepEqual(commands.get("fill"),{coords:[0,24,120,52],visible:true});
    assert.deepEqual(commands.get("marker"),{coords:[114,78,126,94],visible:true});
    const invoke=(id,revision,action,value,mode="apply")=>protocol.receive({type:"invoke",id,revision,mode,action,arguments:{value}});
    const preview=invoke(1,0,"change","80","preview");
    assert.equal(preview.status,"preview");assert.deepEqual(preview.updates,[]);
    assert.equal(app.snapshot().revision,0);
    const update=invoke(2,0,"change","80");
    assert.equal(update.status,"applied");
    assert.deepEqual(update.updates.filter(s=>shapes.has(s.id)).map(s=>[s.id,s.slot]).sort(),[["fill","x2"],["marker","x1"],["marker","x2"]]);
    const consume=r=>{
      const dirty=new Set(),out={};
      for(const s of r.updates)if(shapes.has(s.id)&&shapes.get(s.id).set(s.slot,s.value))dirty.add(s.id);
      for(const id of dirty){const c=shapes.get(id).resolve();if(c)out[id]=c;}
      return out;
    };
    assert.deepEqual(consume(update),{fill:{coords:[0,24,240,52],visible:true},marker:{coords:[234,78,246,94],visible:true}});
    assert.equal(shapes.get("axis").resolve(),null);
    assert.deepEqual(consume(invoke(3,1,"toggle",false)),{marker:{coords:[234,78,246,94],visible:false}});
    const terminal=createNativeTerminalSession(app);
    assert.match(terminal.render(),/fill: rect 0 24 240 52/);
    assert.doesNotMatch(terminal.render(),/marker: ellipse/);
    const saturated=consume(invoke(4,2,"change","1000000000000000000000"));
    assert.deepEqual(saturated.fill,{coords:[0,24,320,52],visible:true});
    assert.deepEqual(consume(invoke(5,3,"change","1000000000000000000001")),{});
    assert.equal(app.snapshot().state.level,"1000000000000000000001");
  }finally{app.close();}
});

test("cross-target vector commands match an independent exact reference, including huge coordinates",t=>{
  let seed=13021;const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  const cases=[],expected=[];
  for(let j=0;j<60;j++){
    const scene={width:1+random(1024),height:1+random(1024)};
    const kind=["rect","ellipse","line"][j%3];
    const spec={kind,id:"shape",color:"#176f67",coordinates:Object.fromEntries(vectorCoordinates.map(key=>[key,{binding:key}])),when:"visible"};
    const values=Object.fromEntries(vectorCoordinates.map(key=>[key,String(random(2048)-1024)]));
    values.visible=true;
    const initial={...values},shape=createNativeVectorShape(scene,spec,b=>values[b]);
    let previous;
    const independent=()=>{
      const coords=vectorCoordinates.map((key,i)=>{
        const n=BigInt(values[key]),limit=BigInt(i%2?scene.height:scene.width);
        return Number(n<0n?0n:n>limit?limit:n);
      });
      if(kind!=="line"){
        if(coords[0]>coords[2])[coords[0],coords[2]]=[coords[2],coords[0]];
        if(coords[1]>coords[3])[coords[1],coords[3]]=[coords[3],coords[1]];
      }
      const visible=values.visible&&(kind==="line"?(coords[0]!==coords[2]||coords[1]!==coords[3]):coords[0]!==coords[2]&&coords[1]!==coords[3]);
      const next={coords,visible},same=JSON.stringify(previous)===JSON.stringify(next);previous=next;
      return same?null:next;
    };
    const commands=[shape.resolve()],steps=[];
    assert.deepEqual(commands[0],independent());
    for(let i=0;i<40;i++){
      const key=[...vectorCoordinates,"visible"][random(5)];
      const value=key==="visible"?random(2)===0:i===0?huge:i===1?"-"+huge:String(random(4096)-2048);
      values[key]=value;shape.set(key,value);
      const actual=shape.resolve();assert.deepEqual(actual,independent());
      commands.push(actual);steps.push([key,value]);
    }
    cases.push({scene,spec,initial,steps});expected.push(commands);
  }
  const script="import json,sys\nfrom native_vector import VectorShape,semantic_hash\nout=[]\nfor c in json.load(sys.stdin):\n s=VectorShape(c['scene'],c['spec'],{('shape',k):v for k,v in c['initial'].items()});a=[s.resolve()]\n for k,v in c['steps']:s.set(k,v);a.append(s.resolve())\n out.append(a)\nprint(json.dumps({'hash':semantic_hash,'out':out}))";
  const r=spawnSync(python,["-X","utf8","-B","-c",script],{cwd:fileURLToPath(new URL("../src",import.meta.url)),input:JSON.stringify(cases),encoding:"utf8",maxBuffer:16*1024*1024});
  if(r.error?.code==="ENOENT"){t.skip("Python interpreter not installed; JavaScript independent reference passed");return;}
  assert.equal(r.status,0,r.stderr);
  const actual=JSON.parse(r.stdout);assert.equal(actual.hash,vectorKernelHash);assert.deepEqual(actual.out,expected);
});
