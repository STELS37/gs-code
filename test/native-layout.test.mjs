import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {emitNativePythonScalarModule} from "../src/native-python-codegen.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {createNativeGridLayout,layoutKernelHash} from "../src/native-layout.mjs";
import {nativeFunctions as kernel} from "../scripts/legacy-archive/generated/native-layout.mjs";

const layoutSource=readFileSync(new URL("../src/selfhost/layout.gs",import.meta.url),"utf8");
const demo=readFileSync(new URL("../examples/native-ledger-app.gs",import.meta.url),"utf8");
const python=process.env.GS_CODE_DESKTOP_PYTHON??(process.platform==="win32"?"python":"python3");
const src=fileURLToPath(new URL("../src",import.meta.url));
function runPython(code,input){
  return spawnSync(python,["-X","utf8","-B","-c",code],{cwd:src,input:JSON.stringify(input),encoding:"utf8",maxBuffer:16*1024*1024});
}

test("the same proved GS geometry compiles reproducibly to JS and Python",async()=>{
  const program=compileNative(layoutSource);
  assert.equal(layoutKernelHash,program.semanticHash);
  assert.equal(emitNativeModule(program),readFileSync(new URL("../scripts/legacy-archive/generated/native-layout.mjs",import.meta.url),"utf8"));
  assert.equal(emitNativePythonScalarModule(program),readFileSync(new URL("../src/generated/native_layout.py",import.meta.url),"utf8"));
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    const proof=await verifier.checkProgram(program);
    assert.equal(proof.status,"proven");assert.equal(proof.functions.length,5);
  }finally{await verifier.close();}
  const big=2n**90n,expected=big*3n+2n*17n;
  assert.equal(kernel.grid_required(3n,big,17n),expected);
  assert.equal(runNativeProgram(program,"grid_required",{columns:3,minimum:big.toString(),gap:17}),expected);
  assert.throws(()=>kernel.grid_span(0n,2n),/precondition/);
});

test("Python exact scalar target preserves calls, guards, short circuit and huge integers",t=>{
  const program=compileNative("fn mul(x:int)->int requires x>=0 = x*x; fn safe(x:int)->bool = x<0 || mul(x)>=0; fn f(x:int)->int = x<0 ? -x : mul(x);");
  const code=emitNativePythonScalarModule(program);
  const r=runPython("import sys,json\np=json.load(sys.stdin)\nns={}\nexec(p,ns)\nf=ns['native_functions']\nb=2**95\nout=[str(f['f'](b)),str(f['f'](-b)),f['safe'](-b)]\ntry:\n f['mul'](-1)\nexcept ns['NativeCompiledPreconditionError']:\n out.append('guard')\ntry:\n f['f'](True)\nexcept TypeError:\n out.append('type')\nprint(json.dumps(out))",code);
  if(r.error?.code==="ENOENT"){t.skip("Python interpreter not installed");return;}
  assert.equal(r.status,0,r.stderr);
  const big=2n**95n;
  assert.deepEqual(JSON.parse(r.stdout),[(big*big).toString(),big.toString(),true,"guard","type"]);
  assert.throws(()=>emitNativePythonScalarModule(compileNative('fn vector_value(x:ints)->ints=x;')),/int, bool or text/);
});

test("presentation compiles explicit geometry and diagnoses impossible or misplaced spans",()=>{
  const {state,presentation}=compileNativeApplicationModel(demo);
  const summary=presentation.children[0];
  assert.equal(summary.columns,4);assert.equal(summary.minWidth,180);assert.equal(summary.gap,16);
  assert.equal(summary.children[0].span,2);assert.equal(presentation.layoutKernel,layoutKernelHash);
  const edit=compileNativeApplicationModel(demo.replace("span 2","span 3"));
  assert.equal(edit.state.modelHash,state.modelHash);
  assert.notEqual(edit.presentation.presentationHash,presentation.presentationHash);
  for(const text of [demo.replace("span 2","span 5"),demo.replace("span 2","span 0"),demo.replace("min 180","min 0"),demo.replace("min 180","min 180 min 200"),demo.replace('section account_status "Account status";','section account_status "Account status" span 2;')])
    assert.throws(()=>compileNativeApplicationModel(text),/invalid|duplicate/);
});

test("exact track thresholds, stable placements, reflow locality and empty groups",()=>{
  const policy={columns:4,minWidth:180,gap:16},items=[{id:"hero",span:2},{id:"a"},{id:"b"}];
  const layout=createNativeGridLayout(policy,items);
  assert.equal(layout.reflow(767).columns,3);
  const four=layout.reflow(768);
  assert.equal(four.columns,4);assert.equal(four.tracksChanged,true);
  assert.deepEqual(layout.snapshot(),[{id:"hero",row:0,column:0,span:2},{id:"a",row:0,column:2,span:1},{id:"b",row:0,column:3,span:1}]);
  assert.deepEqual(layout.reflow(900),{columns:4,tracksChanged:false,placements:[],removed:[],visited:0});
  assert.equal(layout.setVisible("b",false),true);
  const hidden=layout.reflow(900);
  assert.equal(hidden.columns,3);assert.deepEqual(hidden.removed,["b"]);assert.deepEqual(hidden.placements,[]);
  layout.setVisible("hero",false);layout.setVisible("a",false);
  assert.equal(layout.reflow(900).columns,1);assert.deepEqual(layout.snapshot(),[]);
  layout.setVisible("hero",true);
  assert.equal(layout.reflow(0).columns,1);
  assert.deepEqual(layout.snapshot(),[{id:"hero",row:0,column:0,span:1}]);
  assert.throws(()=>layout.setVisible("missing",true),/visibility/);
  assert.throws(()=>layout.reflow(-1),/width/);
});

function reference(policy,children,width){
  const demand=children.filter(c=>c.visible).reduce((sum,c)=>sum+c.span,0);
  let columns=1;
  for(let n=2;n<=Math.min(policy.columns,demand);n++)
    if(n*policy.minWidth+(n-1)*policy.gap<=width)columns=n;
  let cursor=0;const placements=[];
  for(const c of children){
    if(!c.visible)continue;
    const span=Math.min(c.span,columns),remain=columns-cursor%columns;
    if(remain<span)cursor+=remain;
    placements.push({id:c.id,row:Math.floor(cursor/columns),column:cursor%columns,span});
    cursor+=span;
  }
  return {columns,placements};
}
test("randomized geometry parity: JavaScript and Python match independent packing and incremental deltas",t=>{
  let seed=123456789;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  const workloads=[],expected=[];
  for(let j=0;j<64;j++){
    const policy={columns:1+random(8),minWidth:1+random(300),gap:random(33)};
    const children=Array.from({length:1+random(24)},(_,i)=>({id:"n"+i,span:1+random(policy.columns),visible:random(4)!==0}));
    const current=children.map(c=>({...c})),layout=createNativeGridLayout(policy,children),steps=[],deltas=[];
    for(let n=0;n<40;n++){
      const width=random(2000);let visibility;
      if(random(2)===0){const i=random(current.length);visibility=[current[i].id,!current[i].visible];current[i].visible=visibility[1];layout.setVisible(...visibility);}
      const delta=layout.reflow(width),ref=reference(policy,current,width);
      assert.equal(delta.columns,ref.columns);assert.deepEqual(layout.snapshot(),ref.placements);
      const used=new Set();
      for(const p of layout.snapshot())for(let i=p.column;i<p.column+p.span;i++){
        assert.ok(i<delta.columns);const key=p.row+":"+i;assert.ok(!used.has(key));used.add(key);
      }
      steps.push({width,...(visibility?{visibility}:{})});deltas.push(delta);
    }
    workloads.push({policy,children,steps});expected.push(deltas);
  }
  const r=runPython("import json,sys\nfrom native_layout import GridLayout,semantic_hash\nout=[]\nfor w in json.load(sys.stdin):\n p=w['policy'];g=GridLayout(p['columns'],p['minWidth'],p['gap'],w['children']);d=[]\n for s in w['steps']:\n  if 'visibility' in s:g.set_visible(*s['visibility'])\n  d.append(g.reflow(s['width']))\n out.append(d)\nprint(json.dumps({'hash':semantic_hash,'deltas':out}))",workloads);
  if(r.error?.code==="ENOENT"){t.skip("Python interpreter not installed; JavaScript reference comparison completed");return;}
  assert.equal(r.status,0,r.stderr);
  const actual=JSON.parse(r.stdout);
  assert.equal(actual.hash,layoutKernelHash);assert.deepEqual(actual.deltas,expected);
});

test("grid cursor convergence skips unchanged intervals between distant batched visibility edits",()=>{
  const n=65536,positions=[10,20000,60000],hidden=new Set(positions.map(i=>i+1)),
    policy={columns:4,minWidth:100,gap:8},children=Array.from({length:n},(_,i)=>({id:String(i),span:1,visible:!hidden.has(i)})),
    layout=createNativeGridLayout(policy,children),initial=layout.reflow(800);
  assert.equal(initial.visited,n);
  for(const i of positions){
    layout.setVisible(String(i),false);children[i].visible=false;
    layout.setVisible(String(i+1),true);children[i+1].visible=true;
  }
  const delta=layout.reflow(800);
  assert.equal(delta.columns,4);assert.equal(delta.visited,positions.length*2);
  assert.deepEqual(delta.removed,positions.map(String));
  assert.deepEqual(delta.placements.map(p=>p.id),positions.map(i=>String(i+1)));
  assert.deepEqual(layout.snapshot(),reference(policy,children,800).placements);
  layout.setVisible("20001",false);layout.setVisible("20001",true);
  assert.equal(layout.reflow(800).visited,0);
  layout.setVisible("65535",false);children[65535].visible=false;
  assert.equal(layout.reflow(800).visited,1);
  assert.deepEqual(layout.snapshot(),reference(policy,children,800).placements);
  const resized=layout.reflow(250);
  assert.equal(resized.tracksChanged,true);assert.equal(resized.visited,n);
  assert.deepEqual(layout.snapshot(),reference(policy,children,250).placements);
});

test("batched GS grid updates match exact Python placement and native append semantics",t=>{
  const policy={columns:5,minWidth:50,gap:6},children=Array.from({length:180},(_,i)=>({id:String(i),span:i%5+1,visible:i%3!==0})),
    current=children.map(c=>({...c})),layout=createNativeGridLayout(policy,children),steps=[],deltas=[];
  let seed=811;const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let j=0;j<80;j++){
    const changes=[];
    for(let k=0;k<1+rand(9);k++){
      const i=rand(current.length),value=rand(2)===0;
      current[i].visible=value;layout.setVisible(current[i].id,value);changes.push([current[i].id,value]);
    }
    const width=j%8===0?rand(400):500;
    const delta=layout.reflow(width),ref=reference(policy,current,width);
    assert.equal(delta.columns,ref.columns);assert.deepEqual(layout.snapshot(),ref.placements);
    steps.push({width,changes});deltas.push(delta);
  }
  const script="import json,sys\nfrom native_layout import GridLayout\nw=json.load(sys.stdin)\np=w['policy'];g=GridLayout(p['columns'],p['minWidth'],p['gap'],w['children']);d=[]\nfor s in w['steps']:\n for c in s['changes']:g.set_visible(*c)\n d.append(g.reflow(s['width']))\ng.add('new',1,True);a=g.reflow(500)\ng.add('hidden',1,False);b=g.reflow(500)\nprint(json.dumps({'deltas':d,'append':a,'hidden':b}))";
  const r=runPython(script,{policy,children,steps});
  if(r.error?.code==="ENOENT"){t.skip("Python interpreter not installed");return;}
  assert.equal(r.status,0,r.stderr);
  const actual=JSON.parse(r.stdout);
  assert.deepEqual(actual.deltas,deltas);
  assert.ok(actual.append.placements.some(p=>p.id==="new"));
  assert.equal(actual.hidden.visited,1);assert.deepEqual(actual.hidden.placements,[]);
});
