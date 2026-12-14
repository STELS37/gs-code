import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {parseNativeStateSource} from "../src/native-language.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {resolveNativeComposition} from "../src/native-visual-composition.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeLocalAppSession} from "../src/native-app-session.mjs";
import {createNativeTerminalSession} from "../src/native-app-terminal.mjs";
const classic=readFileSync(new URL("../examples/native-ledger-app.gs",import.meta.url),"utf8");
const flow=readFileSync(new URL("../examples/native-ledger-flow.gs",import.meta.url),"utf8");
const source=(relations,extra="",fallback="")=>[
  "state a:int; op change(value:int) set a = arg.value;",
  'screen "Composition"; compose graph "Free composition" gap 12;',
  'value first "First" state.a;', 'action second "Change" change;',
  extra, "arrange 0;", relations,"end;",fallback,"end; end;"
].join("\n");
const compile=s=>compileNativeApplicationModel(s).presentation.children[0];
const measure=(sizes,n=20)=>new Map(sizes.filter(s=>s.visible).map(s=>[s.id,n]));
const resolve=(node,width,n=20,visible)=>resolveNativeComposition(node.composition,node.children.map(c=>c.id),width,s=>measure(s,n),visible);

test("free compositions compile to an immutable plan without changing domain identity",()=>{
  const a=compileNativeApplicationModel(classic),b=compileNativeApplicationModel(flow);
  assert.equal(a.state.modelHash,b.state.modelHash);assert.deepEqual(a.graph,b.graph);
  assert.notEqual(a.presentation.presentationHash,b.presentation.presentationHash);
  assert.deepEqual(b.presentation,compileNativeApplicationModel(parseNativeStateSource(flow,{withViews:true})).presentation);
  const node=b.presentation.children[0];
  assert.equal(node.kind,"compose");assert.ok(Object.isFrozen(node.composition.layouts[0].horizontal.solutions[0][1]));
  const ids=new Set(node.children.map(c=>c.id));
  assert.ok(["total","cash","savings","move","freeze","status","notice"].every(x=>ids.has(x)));
  const wide=resolve(node,900),small=resolve(node,320);
  assert.equal(wide.minWidth,650);assert.equal(small.minWidth,0);
  assert.equal(wide.placements.find(p=>p.id==="cash").y,wide.placements.find(p=>p.id==="savings").y);
  assert.ok(wide.placements.find(p=>p.id==="move").x>wide.placements.find(p=>p.id==="route").width);
  assert.ok(small.placements.every(p=>p.x===0&&p.width===320));
});

test("simultaneous affine relations solve exactly, including derived anchors and inferred degrees",()=>{
  const p=compile(source("first.left == second.left - 40; second.left == first.left * 2; first.width == 60; second.right == frame.width; first.top == second.top + 4; second.top == 10;"));
  const r=resolve(p,300);
  assert.equal(r.status,"placed");
  assert.deepEqual(r.placements,[{id:"first",x:40,y:14,width:60,height:20,visible:true},
    {id:"second",x:80,y:10,width:220,height:20,visible:true}]);
  const q=compile(source("first.left == 0; 3 * first.right == frame.width; second.left == first.right; second.right == frame.width; first.top == 0; second.top == 0;"));
  for(let width=3;width<160;width++){
    const [a,b]=resolve(q,width).placements;
    assert.equal(a.x,0);assert.equal(a.width,Math.round(width/3));
    assert.equal(b.x,a.width);assert.equal(b.x+b.width,width);
  }
  const center=compile(source("first.center == second.center - 100; first.center + second.center == frame.width; first.width == 80; second.width == first.width; first.top == 0; second.top == 0;"));
  assert.deepEqual(resolve(center,400).placements.map(p=>[p.x,p.width]),[[110,80],[210,80]]);
});

test("invalid and environment-dependent equalities have explicit failure semantics",()=>{
  for(const bad of [
    "first.left == 1; first.left == 2;",
    "first.width * second.width == frame.width;",
    "missing.left == 0;",
    "first.left >= 0;"
  ])assert.throws(()=>compile(source(bad)),/composition|unknown expression/);
  const fixed=compile(source("first.left == 0; first.right == 100; first.right == frame.width;"));
  assert.equal(resolve(fixed,100).status,"placed");
  assert.equal(resolve(fixed,101).status,"unresolved");
  const fallback=compile(source("", "", "arrange 400; first.left == 0; first.right == 100; first.right == frame.width; end;"));
  const r=resolve(fallback,500);
  assert.equal(r.status,"placed");assert.equal(r.minWidth,0);assert.equal(r.diagnostics.length,1);
  const clipped=compile(source("first.height == 10;"));
  assert.equal(resolve(clipped,400,20).status,"unresolved");
  const crossAxis=compile(source("first.width == 80; first.height == first.width;"));
  assert.equal(resolve(crossAxis,400).placements[0].height,80);
});

test("generated plans agree with independently evaluated Python fractions across measured environments",()=>{
  const cases=[];
  for(const s of [flow,source("3 * first.width == frame.width; second.left == first.right; first.middle == second.middle;"),source("first.height == 10;"),
    source("first.left == second.left - 40; second.left == first.left * 2; first.width == 60;"),source("")]){
    const node=compile(s),ids=node.children.map(c=>c.id);
    for(const width of [3,99,320,650,651,817,1200])for(const hide of [false,true]){
      const heights=Object.fromEntries(ids.map((id,i)=>[id,20+i*7])),visible=Object.fromEntries(ids.map((id,i)=>[id,!(hide&&i%2)]));
      cases.push({plan:node.composition,ids,width,heights,visible});
    }
  }
  const expected=cases.map(c=>resolveNativeComposition(c.plan,c.ids,c.width,()=>new Map(Object.entries(c.heights)),id=>c.visible[id]));
  const script="import json,sys\nfrom native_visual_composition import resolve_composition\ncases=json.load(sys.stdin)\nprint(json.dumps([resolve_composition(c['plan'],c['ids'],c['width'],lambda sizes:c['heights'],lambda i:c['visible'][i]) for c in cases]))";
  const result=spawnSync("python3",["-B","-c",script],{cwd:new URL("../src/",import.meta.url),input:JSON.stringify(cases),encoding:"utf8",maxBuffer:4*1024*1024});
  assert.equal(result.status,0,result.stderr);
  assert.deepEqual(JSON.parse(result.stdout),expected);
});

test("two different compositions execute the same independent task trace and reopen the same store",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-compose-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const initial={balance:"120000",savings:"80000",frozen:false},expected={balance:"117500",savings:"82500",frozen:false};
  const storePath=join(dir,"ledger.sqlite");
  let old;
  for(const [index,model] of [classic,flow].entries()){
    const app=await createNativeApplication({model,storePath:index?join(dir,"flow.sqlite"):storePath,initialState:initial,solver:"native"});
    try{
      const session=createNativeLocalAppSession(app);
      const preview=session.invoke("preview","move",{amount:"2500"});
      assert.equal(preview.result.status,"ok");assert.equal(app.snapshot().revision,0);assert.deepEqual(app.snapshot().state,initial);
      assert.equal(session.invoke("apply","move",{amount:"2500"}).result.status,"applied");
      assert.deepEqual(app.snapshot().state,expected);
      assert.equal(session.invoke("apply","freeze",{value:true}).result.status,"applied");
      assert.throws(()=>session.invoke("apply","move",{amount:"1"}),/hidden action/);
      assert.equal(session.invoke("apply","freeze",{value:false}).result.status,"applied");
      assert.equal(app.snapshot().revision,3);assert.deepEqual(app.snapshot().state,expected);
      if(!index)old={snapshot:app.snapshot(),contract:app.contract};
      else{
        assert.equal(app.snapshot().stateHash,old.snapshot.stateHash);
        assert.equal(app.contract.modelHash,old.contract.modelHash);
        assert.match(createNativeTerminalSession(app).render(),/Balance of motion/);
      }
    }finally{app.close();}
  }
  const reopened=await createNativeApplication({model:flow,storePath,solver:"native"});
  try{
    assert.equal(reopened.snapshot().revision,3);assert.deepEqual(reopened.snapshot().state,expected);
    assert.equal(reopened.snapshot().stateHash,old.snapshot.stateHash);
    assert.notEqual(reopened.contract.contractHash,old.contract.contractHash);
  }finally{reopened.close();}
});
