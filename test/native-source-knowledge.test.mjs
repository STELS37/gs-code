import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {openNativeSourceKnowledge} from "../src/native-source-knowledge.mjs";
import {planNativeSourceTranslation,applyNativeSourceTranslation,nativeSourceTranslationKey} from "../src/native-source-translation.mjs";

const source="fn net_profit(revenue:int,expenses:int)->int=revenue-expenses;";
const options={locale:"ru"},plan=planNativeSourceTranslation(source,options);
const response={sourceHash:plan.sourceHash,labels:{"function:net_profit":"чистая_прибыль","net_profit:parameter:0":"выручка","net_profit:parameter:1":"расходы"}};
const applied=applyNativeSourceTranslation(source,options,response);
function directory(t){
  const dir=mkdtempSync(join(tmpdir(),"gs-source-knowledge-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
test("shared source receipts survive a separate process and project without source copies",t=>{
  const dir=directory(t),a=openNativeSourceKnowledge(dir);
  assert.equal(a.learn(plan,applied,response).changes,3);
  const result=a.learn(plan,applied,response);
  assert.equal(result.status,"unchanged");assert.equal(result.revision,1);
  const child=JSON.parse(execFileSync(process.execPath,["--input-type=module","-e",[
    "import {openNativeSourceKnowledge} from "+JSON.stringify(new URL("../src/native-source-knowledge.mjs",import.meta.url).href)+";",
    "import {planNativeSourceTranslation} from "+JSON.stringify(new URL("../src/native-source-translation.mjs",import.meta.url).href)+";",
    "const store=openNativeSourceKnowledge(process.argv[1]),plan=planNativeSourceTranslation('// different project\\n'+"+JSON.stringify(source)+",{locale:'ru'});",
    "console.log(JSON.stringify({result:store.lookup(plan),status:store.describe()}));"
  ].join("\n"),dir],{encoding:"utf8"}));
  assert.deepEqual(child.result.labels,response.labels);
  assert.notEqual(child.result.sourceHash,plan.sourceHash);
  assert.equal(child.status.revision,1);
  const row=JSON.parse(readFileSync(join(dir,"commits","0000000000000001.json"),"utf8"));
  assert.equal(row.payload.changes.length,3);
  assert.deepEqual(Object.keys(row.payload).sort(),["changes","schema"]);
  for(const receipt of row.payload.changes)assert.deepEqual(Object.keys(receipt).sort(),["active","key","label"]);
  assert.ok(!JSON.stringify(row.payload).includes("net_profit"));
});
test("concurrent observations preserve alternatives and explicit reviews survive relearning",t=>{
  const dir=directory(t),a=openNativeSourceKnowledge(dir),b=openNativeSourceKnowledge(dir);
  const key=nativeSourceTranslationKey(plan,plan.symbols.find(s=>s.id==="net_profit:parameter:0"));
  a.learn(plan,applied,response);
  const alternative={sourceHash:plan.sourceHash,labels:{"net_profit:parameter:0":"доход"}};
  b.learn(plan,applyNativeSourceTranslation(source,options,alternative),alternative);
  assert.equal(a.describe().ambiguous,1);
  assert.ok(!Object.hasOwn(a.lookup(plan).labels,"net_profit:parameter:0"));
  assert.equal(a.review(key,"доход",false).status,"stored");
  assert.equal(b.lookup(plan).labels["net_profit:parameter:0"],"выручка");
  const previous=b.describe().revision;
  assert.equal(b.learn(plan,applyNativeSourceTranslation(source,options,alternative),alternative).status,"unchanged");
  assert.equal(b.describe().revision,previous);
  assert.equal(a.review(key,"доход",true).status,"stored");
  assert.equal(b.describe().ambiguous,1);
  assert.equal(b.review(key,"выручка",false).status,"stored");
  assert.equal(openNativeSourceKnowledge(dir).lookup(plan).labels["net_profit:parameter:0"],"доход");
});
test("knowledge is locale and descriptor specific; equivalent Unicode labels deduplicate",t=>{
  const dir=directory(t),store=openNativeSourceKnowledge(dir);
  store.learn(plan,applied,response);
  assert.deepEqual(store.lookup(planNativeSourceTranslation(source,{locale:"ar"})).labels,{});
  assert.ok(!Object.hasOwn(store.lookup(planNativeSourceTranslation("fn net_profit(revenue:text,expenses:int)->int=expenses;",options)).labels,"net_profit:parameter:0"));
  const key=nativeSourceTranslationKey(plan,plan.symbols[0]);
  store.record([{key,label:"cafe\u0301"},{key,label:"café"}]);
  assert.equal(store.inspect(key).labels.filter(v=>v.label==="café").length,1);
  assert.throws(()=>store.record([{key,label:"invalid label"}]),/invalid descriptor key or label/);
});
test("CLI shares the same explicitly configured journal and can review a translation",t=>{
  const dir=directory(t),file=join(dir,"example.gs"),profile=join(dir,"profile.json"),reply=join(dir,"reply.json");
  writeFileSync(file,source);writeFileSync(profile,JSON.stringify({...options,sharedKnowledge:true}));writeFileSync(reply,JSON.stringify(response));
  const env={...process.env,GS_CODE_EVOLUTION_STORE:join(dir,"evolution")};
  const cli=(...args)=>JSON.parse(execFileSync(process.execPath,[new URL("../src/cli.mjs",import.meta.url).pathname,...args],{encoding:"utf8",env}));
  assert.equal(cli("native-source-translation",file,profile,reply).knowledge.changes,3);
  const planned=cli("native-source-translation",file,profile);
  assert.deepEqual(planned.knowledge.labels,response.labels);
  const entry=planned.knowledge.entries.find(e=>e.id==="function:net_profit");
  writeFileSync(reply,JSON.stringify({op:"review",key:entry.key,label:response.labels[entry.id],active:false}));
  assert.equal(cli("native-source-knowledge",reply).status,"stored");
  assert.ok(!Object.hasOwn(cli("native-source-translation",file,profile).knowledge.labels,entry.id));
  assert.equal(readFileSync(file,"utf8"),source);
});

test("standard MCP shares and reviews the same local label journal without changing revision",async t=>{
  const {Client}=await import("../src/zero-dep-mcp-client.mjs");
  const {StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs");
  const {fileURLToPath}=await import("node:url");
  const dir=directory(t),file=join(dir,"sample.gs");
  writeFileSync(file,source);
  const client=new Client({name:"source-knowledge-test",version:"1.0.0"});
  const call=async(name,args)=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native",file],env:{...process.env,GS_CODE_EVOLUTION_STORE:join(dir,"evolution")}}));
    const request={expectedRevision:0,sourceView:{locale:"ru"},sharedKnowledge:true};
    const before=await call("gs_native_source_translation",request);
    assert.deepEqual(before.knowledge.labels,{});
    const accepted=await call("gs_native_source_translation",{...request,response:{sourceHash:before.sourceHash,labels:response.labels}});
    assert.equal(accepted.knowledge.changes,3);
    const again=await call("gs_native_source_translation",request);
    assert.deepEqual(again.knowledge.labels,response.labels);
    const key=again.knowledge.entries.find(e=>e.id==="function:net_profit").key;
    assert.equal((await call("gs_native_source_knowledge",{request:{op:"review",key,label:"чистая_прибыль",active:false}})).status,"stored");
    assert.equal((await call("gs_native_source_knowledge",{request:{op:"describe"}})).reusable,2);
    assert.equal((await call("gs_native_status",{limit:0})).revision,0);
    assert.equal(readFileSync(file,"utf8"),source);
  }finally{await client.close();}
});
