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
    "first.left != 0;"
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

const synthesisSource=readFileSync(new URL("../examples/native-ledger-synthesis.gs",import.meta.url),"utf8");
test("weighted spatial synthesis derives applicability intervals without authored breakpoints",()=>{
  const node=compile(synthesisSource),layout=node.composition.layouts[0],s=layout.synthesis;
  assert.equal(node.composition.layouts.length,1);
  assert.equal(layout.minWidth,0);assert.equal(s.examined,7);assert.equal(s.complete,true);
  assert.deepEqual(s.candidates.map(c=>[c.id,c.score,c.interval.minWidth]),
    [["panorama","12",583],["controls+paired","10",432],["paired","6",292],["controls","4",432]]);
  assert.equal(s.conflicts+s.infeasible,3);
  const ids=node.children.map(c=>c.id);
  const heights=sizes=>new Map(sizes.map(({id})=>[id,id==="move"?160:id==="freeze"?120:50]));
  for(let w=220;w<=740;w++){
    const r=resolveNativeComposition(node.composition,ids,w,heights,id=>id!=="notice");
    const choice=w>=583?"panorama":w>=432?"controls+paired":w>=292?"paired":"";
    assert.equal(r.selection.id,choice,"width "+w);
    assert.equal(r.placements[0].width,w);assert.equal(r.placements[0].x,0);
    for(const p of r.placements)assert.ok(p.x>=0&&p.x+p.width<=w);
  }
  // Compare presentations on the same domain. The synthesis example now
  // includes initial state and constructive guarantees absent from classic.
  const domain=parseNativeStateSource(synthesisSource,{withViews:true}),
    classicPresentation=parseNativeStateSource(classic,{withViews:true}).presentation,
    a=compileNativeApplicationModel({...domain,presentation:classicPresentation}),b=compileNativeApplicationModel(synthesisSource);
  assert.equal(a.state.modelHash,b.state.modelHash);assert.deepEqual(a.graph,b.graph);
  assert.notEqual(a.presentation.presentationHash,b.presentation.presentationHash);
  assert.deepEqual(b.presentation,compileNativeApplicationModel(domain).presentation);
});
test("preference search agrees with exhaustive independent subset enumeration and reuses axis plans",()=>{
  const weights=[9,2,13,2,7],children=weights.map((_,i)=>'value extra_'+i+' "Extra" state.a;').join("\n");
  const bundles=weights.map((w,i)=>'prefer p'+i+' '+w+' extra_'+i+'.left == '+(i+1)+';');
  const expected=Array.from({length:31},(_,i)=>i+1).map(mask=>{
    const indices=weights.map((_,j)=>j).filter(j=>mask&(1<<j));
    return {id:indices.map(j=>"p"+j).join("+"),score:String(indices.reduce((n,j)=>n+weights[j],0))};
  }).sort((a,b)=>Number(b.score)-Number(a.score)||(a.id<b.id?-1:a.id>b.id?1:0));
  const full=compile(source(bundles.join("\n")+"\nsearch 100;",children)).composition.layouts[0].synthesis;
  assert.equal(full.examined,31);assert.equal(full.complete,true);
  assert.deepEqual(full.candidates.map(({id,score})=>({id,score})),expected);
  assert.ok(full.axisCacheHits>=31);assert.equal(full.axisCompilations,33);
  assert.equal(full.verticalPlans.length,0);
  assert.ok(full.candidates.every(c=>c.verticalPlan===0));
  const reverse=compile(source([...bundles].reverse().join("\n")+"\nsearch 100;",children)).composition.layouts[0].synthesis;
  assert.deepEqual(reverse,full);
  const limited=compile(source(bundles.join("\n")+"\nsearch 5;",children)).composition.layouts[0].synthesis;
  assert.equal(limited.examined,5);assert.equal(limited.complete,false);
  assert.deepEqual(limited.candidates.map(c=>c.score),expected.slice(0,5).map(c=>c.score));
});
test("preference bundles remain atomic; hard bounds, contradictions and natural height are never relaxed",()=>{
  const p=compile(source(`
    first.left == 0;
    first.width >= 100;
    prefer bad 20; first.width == 90; second.top == 7; end;
    prefer short 9 first.height == 10;
    prefer pair 6; first.width == 100; second.left == first.right + 12; second.width >= 80; second.top == first.top; end;
  `));
  const s=p.composition.layouts[0].synthesis;
  assert.ok(s.candidates.every(c=>!c.preferences.includes("bad")));
  assert.equal(resolve(p,99).status,"unresolved");
  assert.equal(resolve(p,191).selection.id,"");
  assert.equal(resolve(p,192).selection.id,"pair");
  let calls=0;
  const result=resolveNativeComposition(p.composition,["first","second"],192,sizes=>{calls++;return measure(sizes,20);});
  // The independently ranked short-only plan changes measured widths
  // before pair is selected. Reapply pair's measurement for native widgets.
  assert.equal(result.selection.id,"pair");assert.equal(calls,3);
  const adjacent=compile(source("prefer pair 9; first.width == 100; second.left == first.right + 12; second.width >= 80; end; prefer short 6 first.height == 10;"));
  let adjacentCalls=0;
  const selected=resolveNativeComposition(adjacent.composition,["first","second"],192,sizes=>{adjacentCalls++;return measure(sizes,20);});
  assert.equal(selected.selection.id,"pair");assert.equal(adjacentCalls,1);
  assert.ok(result.diagnostics.some(d=>d.candidate==="pair+short"));
  assert.equal(result.placements[1].y,result.placements[0].y);
  assert.equal(resolve(p,192,8).selection.id,"pair+short");
  const q=compile(source("first.width == 100; prefer impossible 5 first.width == 90; search 1;"));
  assert.equal(q.composition.layouts[0].synthesis.conflicts,1);
  assert.equal(resolve(q,220).selection.id,"");
  const interval=compile(source("prefer exact 3; first.width == 100; first.right == frame.width; first.left == 0; end;")).composition.layouts[0].synthesis.candidates[0].interval;
  assert.deepEqual(interval,{minWidth:100,maxWidth:100});
  for(const bad of ["prefer zero 0 first.left == 0;","prefer x 2; end;","prefer x 2 first.left == 0; prefer x 3 first.left == 1;","search 0;","prefer nonlinear 3 first.width * second.width == 2;"])
    assert.throws(()=>compile(source(bad)),/composition|preference/);
});
test("synthesized shared plans and bounds agree between JS and Python at width and content transitions",()=>{
  const cases=[];
  for(const s of [synthesisSource,source("prefer tall 8 first.height == 20; prefer paired 5; first.width == 100; second.left == first.right + 12; second.width >= 80; end;")]){
    const node=compile(s),ids=node.children.map(c=>c.id);
    for(const width of [191,192,291,292,431,432,582,583,900])for(const natural of [8,20,90])for(const hide of [false,true]){
      const heights=Object.fromEntries(ids.map((id,i)=>[id,natural+i*3])),visible=Object.fromEntries(ids.map((id,i)=>[id,!(hide&&i%2)]));
      cases.push({plan:node.composition,ids,width,heights,visible});
    }
  }
  const expected=cases.map(c=>resolveNativeComposition(c.plan,c.ids,c.width,()=>new Map(Object.entries(c.heights)),id=>c.visible[id]));
  const script="import json,sys\nfrom native_visual_composition import resolve_composition\ncases=json.load(sys.stdin)\nprint(json.dumps([resolve_composition(c['plan'],c['ids'],c['width'],lambda sizes:c['heights'],lambda i:c['visible'][i]) for c in cases]))";
  const r=spawnSync("python3",["-B","-c",script],{cwd:new URL("../src/",import.meta.url),input:JSON.stringify(cases),encoding:"utf8",maxBuffer:8*1024*1024});
  assert.equal(r.status,0,r.stderr);assert.deepEqual(JSON.parse(r.stdout),expected);
});
