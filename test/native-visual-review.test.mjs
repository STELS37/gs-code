import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseNativeStateSource} from "../src/native-language.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {prepareNativeVisualReview,expectedNativeVisual,assessNativeVisualObservation,recommendNativeVisualCandidate} from "../src/native-visual-knowledge.mjs";
const source=readFileSync(new URL("../examples/native-ledger-synthesis.gs",import.meta.url),"utf8");

test("isolated visual candidates preserve original semantic identities and exact plans",()=>{
  const parsed=parseNativeStateSource(source,{withViews:true}),before=structuredClone(parsed);
  const p=prepareNativeVisualReview(parsed,"flow"),original=compileNativeApplicationModel(source);
  assert.deepEqual(parsed,before);
  assert.equal(p.modelHash,original.state.modelHash);
  assert.equal(p.presentationHash,original.presentation.presentationHash);
  assert.equal(p.searchComplete,true);
  assert.deepEqual(p.variants.map(v=>v.id),["0:panorama","0:controls+paired","0:paired","0:controls","0:"]);
  for(const v of p.variants){
    const isolated=compileNativeApplicationModel(v.model);
    assert.equal(isolated.state.modelHash,p.modelHash);
    assert.deepEqual(isolated.graph,original.graph);
    assert.equal(isolated.presentation.presentationHash,v.presentationHash);
    assert.deepEqual(isolated.presentation.bindings,original.presentation.bindings);
    const layout=isolated.presentation.children[0].composition.layouts;
    assert.equal(layout.length,1);assert.equal(layout[0].synthesis,undefined);
  }
  assert.throws(()=>prepareNativeVisualReview(source,"route"),/unknown composition/);
  assert.deepEqual(prepareNativeVisualReview(source,"flow"),p);
});

test("expected occurrences derive from exact state, view predicates and ancestor visibility",async()=>{
  const nested=source.replace('compose flow "Balance of motion" gap 12;','section parent "Ledger" when view.available; compose flow "Balance of motion" gap 12;').replace(/end;\s*end;\s*$/,"end;\nend;\nend;");
  const app=await createNativeApplication({model:nested,storePath:":memory:",initialState:{balance:"9".repeat(50),savings:"1",frozen:false},solver:"native"});
  try{
    const a=expectedNativeVisual(app.contract,app.snapshot());
    assert.equal(a.find(n=>n.id==="total").value,"1"+"0".repeat(50));
    assert.equal(a.find(n=>n.id==="move").visible,true);
    assert.equal(a.find(n=>n.id==="notice").visible,false);
    assert.deepEqual(a.find(n=>n.id==="freeze").controls.map(c=>c.type),["checkbox","button","submit"]);
    assert.throws(()=>expectedNativeVisual(app.contract,{...app.snapshot(),contractHash:"wrong"}),/snapshot/);
  }finally{app.close();}
  const hidden=await createNativeApplication({model:nested,storePath:":memory:",initialState:{balance:"3",savings:"1",frozen:true},solver:"native"});
  try{
    assert.ok(expectedNativeVisual(hidden.contract,hidden.snapshot()).every(n=>!n.visible));
  }finally{hidden.close();}
});

const rect={x:10,y:10,width:100,height:50},sample=(role,text)=>({role,text,rect,hit:true,clipped:false});
const expected=[
  {id:"compose",kind:"compose",label:"Layout",visible:true},
  {id:"value",kind:"value",label:"Balance",visible:true,value:"123"},
  {id:"action",kind:"action",label:"Transfer",visible:true,operation:"transfer",controls:[{key:"button:apply",type:"submit",label:"Apply"}]},
  {id:"hidden",kind:"text",label:"Hidden",visible:false}
];
const valid=()=>({viewport:{width:320,height:480},documentWidth:320,stable:true,nodes:[
  {id:"compose",label:"Layout",visible:true,rect,arrangement:"0",text:[sample("label","Layout")]},
  {id:"value",label:"Balance",visible:true,rect,value:"123",text:[sample("label","Balance"),sample("value","123")]},
  {id:"action",label:"Transfer",visible:true,rect,operation:"transfer",text:[sample("label","Transfer")],
    controls:[{key:"button:apply",type:"submit",label:"Apply",rect,disabled:false,tabIndex:0,hits:[{hit:true}]}]},
  {id:"hidden",label:"Hidden",visible:false}
]});
test("independent observations identify missing semantics, occlusion, overflow and inaccessible controls",()=>{
  const good=assessNativeVisualObservation(expected,valid(),{compositionId:"compose"});
  assert.equal(good.status,"observed-pass");assert.equal(good.metrics.reachableControls,1);
  const bad=valid();
  bad.stable=false;bad.documentWidth=360;
  bad.nodes[0].arrangement="unresolved";
  bad.nodes[1].value="124";bad.nodes[1].slot={x:12,y:10,width:20,height:30};
  bad.nodes[1].text=[{...sample("label","Balance"),clipped:true},{...sample("value","124"),hit:false,blocker:"action"}];
  bad.nodes[2].operation="other";bad.nodes[2].controls[0].disabled=true;
  bad.nodes[2].controls[0].hits=[{hit:false,blocker:"value"}];bad.nodes[2].controls[0].label="Other";
  bad.nodes[3].visible=true;
  bad.nodes.push({...bad.nodes[1]},{id:"unknown",visible:true});
  const result=assessNativeVisualObservation(expected,bad,{compositionId:"compose"});
  assert.equal(result.status,"findings");assert.equal(result.metrics.reachableControls,0);
  const codes=new Set(result.findings.map(f=>f.code));
  for(const code of ["duplicate-occurrence","unexpected-occurrence","unstable-frame","horizontal-overflow","unresolved-composition","value-mismatch","occurrence-overflows-slot","text-clipped","text-obscured","operation-mismatch","control-not-focusable","control-obscured","control-semantics-mismatch","visibility-mismatch"])assert.ok(codes.has(code),code);
  const missing=valid();missing.nodes[1].text=[];missing.nodes[2].controls=[];
  assert.deepEqual(assessNativeVisualObservation(expected,missing).findings.map(f=>f.code),["missing-label-text","missing-value-text","missing-control"]);
  missing.nodes.pop();
  assert.ok(assessNativeVisualObservation(expected,missing).findings.some(f=>f.code==="missing-occurrence"));
});
test("recommendations never promote a failed or mutated trial over an observed feasible candidate",()=>{
  const pass={status:"observed-pass"},fail={status:"findings"};
  const trials=[
    {id:"0:wrong",score:"999",minWidth:0,assessment:fail,stateUnchanged:true},
    {id:"0:mutated",score:"900",minWidth:0,assessment:pass,stateUnchanged:false},
    {id:"0:better",score:"8",minWidth:0,assessment:pass,stateUnchanged:true},
    {id:"0:",score:"0",minWidth:0,assessment:pass,stateUnchanged:true}
  ];
  assert.equal(recommendNativeVisualCandidate(trials).id,"0:better");
  assert.equal(recommendNativeVisualCandidate(trials.slice(0,2)),null);
  assert.equal(recommendNativeVisualCandidate([...trials,{id:"600:",score:"0",minWidth:600,assessment:pass,stateUnchanged:true}]).id,"600:");
});
