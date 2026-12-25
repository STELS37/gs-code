import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,traceNativeSourceBindings} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {projectNativeSource,canonicalizeNativeSourceView,compileNativeSourceView,nativeSourceViewProfile,normalizeNativeUnicode} from "../src/native-source-view.mjs";
import {planNativeSourceTranslation,applyNativeSourceTranslation,translateNativeSource} from "../src/native-source-translation.mjs";
import {openNativeSourceFile} from "../src/native-source-editor.mjs";

test("GS NFC handles canonical ordering, blocking, Hangul, exclusions and supplementary scalars",()=>{
  for(const s of ["e\u0301","A\u030a\u0301","a\u0315\u0300","\u1100\u1161\u11a8","\u0958","\u212b","\u0301\u0327","𐐀","中文","العربية","\u0344","\u1e9b\u0323","a\u0301\u0301","\ud800"])
    assert.equal(normalizeNativeUnicode(s),s.normalize("NFC"),JSON.stringify(s));
  assert.equal(normalizeNativeUnicode("Ａ"),"Ａ");
  if(process.env.GS_NFC_TEST){
    const parse=s=>s.trim().split(/ +/).filter(Boolean).map(c=>String.fromCodePoint(parseInt(c,16))).join("");
    let n=0;
    for(const line of readFileSync(process.env.GS_NFC_TEST,"utf8").split(/\r?\n/)){
      const row=line.split("#")[0].trim();if(!row||row.startsWith("@"))continue;
      const [a,b,c,d,e]=row.split(";").slice(0,5).map(parse);
      for(const [x,y] of [[a,b],[b,b],[c,b],[d,d],[e,d]]){assert.equal(normalizeNativeUnicode(x),y,line);n++;}
    }
    assert.ok(n>=100000);
  }
});

test("typed binding projection distinguishes shadowed names and rejects capture",()=>{
  const source="fn f(x:int)->int=let x=x+1 in (let x=x+2 in x)+x;";
  const options={locale:"ru",bindingAliases:{
    "f:parameter:0":{name:"x",label:"аргумент"},
    "f:let:x:0":{name:"x",label:"внешнее"},
    "f:let:x:1":{name:"x",label:"внутреннее"}
  }};
  for(const schema of [undefined,nativeGraphSchema]){
    const trace=traceNativeSourceBindings(source,{schema});
    assert.equal(trace.program.semanticHash,compileNative(source,{schema}).semanticHash);
    assert.deepEqual(trace.bindings.map(b=>b.references.length),[1,2,1]);
    const v=projectNativeSource(source,{...options,schema});
    assert.match(v.source,/внешнее=аргумент\+1/u);
    assert.match(v.source,/внутреннее=внешнее\+2/u);
    assert.equal(compileNativeSourceView(v.source,{...nativeSourceViewProfile(v),schema}).source,source);
    assert.throws(()=>compileNativeSourceView(v.source.replace("внутреннее)+","аргумент)+"),{...nativeSourceViewProfile(v),schema}),/original lexical binding/);
  }
  const inline="fn total(xs:ints,x:int)->int=sum(xs,fn(x)=>x+1)+x;";
  const t=traceNativeSourceBindings(inline);
  assert.ok(t.bindings.some(b=>b.kind==="inline"&&b.name==="x"&&b.references.length===1));
});

const source="fn profit(revenue:int,costs:int)->int ensures result>=revenue-costs = revenue-costs;";
const labels={"function:profit":"прибыль","profit:parameter:0":"доход","profit:parameter:1":"расходы"};
test("connected model labels are presentation only, reusable and pinned to exact source",async()=>{
  const opts={locale:"ru"},plan=planNativeSourceTranslation(source,opts);
  assert.equal(plan.symbols.length,3);
  const translated=await translateNativeSource(source,opts,async request=>{
    assert.equal(request.sourceHash,plan.sourceHash);return {labels};
  });
  assert.equal(translated.remaining,0);
  assert.match(translated.source,/функция прибыль\(доход:целое,расходы:целое\)/u);
  assert.equal(compileNativeSourceView(translated.source,translated.sourceView).source,source);
  assert.equal(planNativeSourceTranslation(source,translated.sourceView).symbols.length,0);
  assert.throws(()=>applyNativeSourceTranslation(source+" ",opts,{sourceHash:plan.sourceHash,labels}),/stale source/);
  assert.throws(()=>applyNativeSourceTranslation(source,opts,{labels:{"unknown":"код"}}),/unknown/);
  const malformed=applyNativeSourceTranslation(source,opts,{labels:{"function:profit":"x;fn bad()"}});
  assert.equal(malformed.accepted.length,0);assert.equal(malformed.skipped.length,1);
  const colliding=applyNativeSourceTranslation(source,opts,{labels:{"profit:parameter:0":"сумма","profit:parameter:1":"сумма"}});
  assert.equal(colliding.accepted.length,2);
  assert.equal(compileNativeSourceView(colliding.source,colliding.sourceView).source,source);
});

test("virtual editor preserves one canonical file, edits, translation and optimistic conflict checks",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-source-editor-")),file=join(dir,"model.gs");
  try{
    writeFileSync(file,source);
    const session=openNativeSourceFile(file,{locale:"ru"});
    const plan=session.document.translationPlan();
    const v=session.document.applyTranslation({sourceHash:plan.sourceHash,labels});
    assert.match(v.source,/прибыль/u);assert.equal(readFileSync(file,"utf8"),source);
    session.document.edit(v.source.replace("доход-расходы;","доход-расходы+1;"));
    const switched=session.document.switchLanguage({locale:"zh"});
    assert.match(switched.source,/函数/u);
    session.save();
    assert.equal(readFileSync(file,"utf8"),source.replace("revenue-costs;","revenue-costs+1;"));
    assert.deepEqual(readdirSync(dir),["model.gs"]);
    writeFileSync(file,source);
    assert.throws(()=>session.save(),/canonical file changed/);
    assert.equal(readFileSync(file,"utf8"),source);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("standard MCP translates names then verifies and accepts localized binding edits",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-source-mcp-")),file=join(dir,"model.gs"),client=new Client({name:"gs-locale-test",version:"1.0.0"});
  try{
    writeFileSync(file,source);
    await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native",file]}));
    const call=async(name,args)=>{
      const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
    };
    const plan=await call("gs_native_source_translation",{expectedRevision:0,sourceView:{locale:"ru"}});
    const translated=await call("gs_native_source_translation",{expectedRevision:0,sourceView:{locale:"ru"},response:{sourceHash:plan.sourceHash,labels}});
    assert.equal(translated.remaining,0);
    const p=await call("gs_native_preview",{expectedRevision:0,source:"прибыль=доход-расходы+1;",sourceView:translated.sourceView,intendedChanges:["profit"]});
    assert.equal(p.status,"proven");
    assert.equal((await call("gs_native_accept",{expectedRevision:0,id:p.id})).revision,1);
    assert.equal((await call("gs_native_run",{expectedRevision:1,function:"profit",arguments:{revenue:10,costs:3}})).value,"8");
    assert.equal(readFileSync(file,"utf8"),source);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

test("authored Unicode spellings remain translatable across clients and locales",()=>{
  const imported=canonicalizeNativeSourceView("функция сумма(число:целое)->целое=число+1;",{locale:"ru"});
  const options={locale:"zh",authoredNames:imported.authoredNames},plan=planNativeSourceTranslation(imported.source,options);
  assert.equal(plan.symbols.length,2);
  assert.deepEqual(new Set(plan.symbols.map(s=>s.sourceSpelling)),new Set(["сумма","число"]));
  const translated=applyNativeSourceTranslation(imported.source,options,{sourceHash:plan.sourceHash,labels:Object.fromEntries(plan.symbols.map(s=>[s.id,s.kind==="function"?"求和":"数值"]))});
  assert.match(translated.source,/^函数 求和\(数值:整数\)/u);
  assert.equal(compileNativeSourceView(translated.source,translated.sourceView).source,imported.source);
  assert.equal(planNativeSourceTranslation(imported.source,translated.sourceView).symbols.length,0);
  const fresh=planNativeSourceTranslation(imported.source,{locale:"ja"});
  assert.ok(fresh.symbols.every(s=>s.spellingOrigin==="encoded-hint"));
  assert.deepEqual(new Set(fresh.symbols.map(s=>s.sourceSpelling)),new Set(["сумма","число"]));
});

test("new language generations isolate undo base and retain unsaved canonical edits",()=>{
  const directory=mkdtempSync(join(tmpdir(),"gs-source-generations-")),file=join(directory,"model.gs");
  try{
    writeFileSync(file,source);
    const ru=openNativeSourceFile(file,{locale:"ru"});
    ru.document.edit(ru.document.snapshot().source.replace("revenue-costs;","revenue-costs+1;"));
    const zh=ru.forkLanguage({locale:"zh"});
    assert.match(zh.document.savedView(),/^函数/u);
    assert.match(zh.document.savedView(),/revenue-costs;/);
    assert.match(zh.document.snapshot().source,/revenue-costs\+1;/);
    assert.match(ru.document.snapshot().source,/^функция/u);
    assert.equal(readFileSync(file,"utf8"),source);
    ru.save();
    // Saving the same edit from another generation is idempotent, rather
    // than a spurious stale-write conflict.
    zh.save();
    assert.equal(readFileSync(file,"utf8"),source.replace("revenue-costs;","revenue-costs+1;"));
    assert.deepEqual(readdirSync(directory),["model.gs"]);
  }finally{rmSync(directory,{recursive:true,force:true});}
});


test("all current GS example families round-trip exactly in three scripts",()=>{
  const root=new URL("../examples/",import.meta.url),files=readdirSync(root).filter(name=>name.endsWith(".gs"));
  assert.ok(files.length>=25);
  for(const file of files){
    const source=readFileSync(new URL(file,root),"utf8");
    for(const locale of ["ru","zh","ar"]){
      const view=projectNativeSource(source,{locale});
      assert.equal(canonicalizeNativeSourceView(view.source,nativeSourceViewProfile(view)).source,source,file+" "+locale);
    }
  }
});
test("non-function source uses reversible lexical translation and its own canonical compiler",async()=>{
  const {compileNativeState}=await import("../src/native-state.mjs");
  const source="state balance:int; invariant before.balance>=0; op credit(amount:int) requires arg.amount>=0 set balance=before.balance+arg.amount;";
  const plan=planNativeSourceTranslation(source,{locale:"ru"});
  assert.equal(plan.family,"lexical");
  const translated=applyNativeSourceTranslation(source,{locale:"ru"},{sourceHash:plan.sourceHash,labels:{"lexeme:state":"состояние","lexeme:balance":"баланс","lexeme:before":"до","lexeme:credit":"зачисление","lexeme:amount":"сумма","lexeme:arg":"аргумент","lexeme:op":"операция","lexeme:set":"установить","lexeme:invariant":"инвариант"}});
  assert.match(translated.source,/^состояние баланс:целое/u);
  assert.equal(translated.remaining,0);
  const restored=canonicalizeNativeSourceView(translated.source,translated.sourceView).source;
  assert.equal(restored,source);
  assert.deepEqual(compileNativeState(restored),compileNativeState(source));
});

test("prepared language profiles are isolated across revisions and authored allocations",async()=>{
  const {createNativeSourceViewSession,remapNativeSourceError}=await import("../src/native-source-view.mjs");
  const options={locale:"ru",aliases:{f:"вычислить"},scopeAliases:{f:{x:"число"}},authoredNames:{}};
  const session=createNativeSourceViewSession(options);
  options.aliases.f="изменено";options.scopeAliases.f.x="другое";
  const canonical="fn f(x:int)->int=x;";
  assert.equal(session.project(canonical).source,"функция вычислить(число:целое)->целое=число;");
  const first=session.canonicalize("функция новое(число:целое)->целое=число;");
  assert.equal(Object.values(first.authoredNames).includes("новое"),true);
  const second=session.canonicalize(session.project(canonical).source);
  assert.equal(second.source,canonical);
  assert.deepEqual(second.authoredNames,{});
  first.aliases.f="повреждено";first.authoredNames.bad="ошибка";
  assert.equal(session.project(canonical).aliases.f,"вычислить");
  assert.deepEqual(session.canonicalize(session.project(canonical).source).authoredNames,{});
  // An editor result is independent from the cache and retains sparse
  // diagnostic coordinates for untouched UTF-16 tokens.
  const {createNativeSourceDocument}=await import("../src/native-source-editor.mjs");
  const source='fn f(x:int)->text="a😀b";',document=createNativeSourceDocument(source,{locale:"ru"});
  const localized=document.draftSource(),imported=document.canonicalDraft();
  const pos=source.indexOf("😀")+1,original=localized.indexOf("😀")+1;
  assert.equal(remapNativeSourceError(new Error("invalid at offset "+pos),imported,localized.length).message,"invalid at offset "+original);
  imported.source="corrupted";imported.aliases.fn="corrupted";
  assert.equal(document.canonicalDraft().source,source);
  assert.equal(document.canonicalDraft().aliases.fn,"функция");
});
test("a pinned translation session cannot be mutated by clients or reused for another draft",async()=>{
  const {createNativeSourceTranslationSession}=await import("../src/native-source-translation.mjs");
  const {createNativeSourceDocument}=await import("../src/native-source-editor.mjs");
  const source="fn total(x:int)->int=x+1;",session=createNativeSourceTranslationSession(source,{locale:"ru"});
  const first=session.plan(),originalHash=first.sourceHash;
  first.sourceHash="corrupted";first.symbols.length=0;
  assert.equal(session.plan().sourceHash,originalHash);
  assert.equal(session.plan().symbols.length,2);
  const response={sourceHash:originalHash,labels:{"function:total":"итог","total:parameter:0":"число"}};
  const applied=session.apply(response);
  assert.equal(applied.remaining,0);
  applied.sourceView.aliases.total="corrupted";
  assert.match(session.apply(response).source,/функция итог\(число:целое\)/u);
  const doc=createNativeSourceDocument(source,{locale:"ru"}),plan=doc.translationPlan();
  doc.edit(doc.draftSource(),{snapshot:false});
  assert.deepEqual(doc.translationPlan(),plan);
  doc.edit(doc.draftSource().replace("x+1","x+2"),{snapshot:false});
  assert.notEqual(doc.translationPlan().sourceHash,plan.sourceHash);
  assert.throws(()=>doc.forkTranslation(response),/stale source identity/);
  doc.edit(doc.savedView());
  assert.equal(doc.translationPlan().sourceHash,plan.sourceHash);
  assert.equal(doc.forkTranslation(response).translation.remaining,0);
});

test("incremental source analysis reuses exact declarations, traces and graph nodes",async()=>{
  const {createNativeSourceAnalysis,nativeValidationStats}=await import("../src/native-language.mjs");
  const base=[
    "fn seed(x:int)->int=x+1;",
    "fn use(x:int)->int=let q=seed(x) in q+1;",
    "fn read(x:record(value:int))->int requires x.value>=0 ensures result>=0=x.value;",
    "fn pair(x:int)->record(value:int)=record(value:x);",
    "fn choose(x:choice(ok:int,error:text))->int=match(x,ok(v):v,error(e):0);"
  ];
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const session=createNativeSourceAnalysis({schema}),compare=source=>{
      const result=session.analyze(source),full=traceNativeSourceBindings(source,{schema});
      assert.deepEqual(result.program,full.program);
      assert.deepEqual(result.bindings,full.bindings);
      return result;
    };
    const initial=compare(base.join("\n"));
    const changed=[...base];changed[0]=changed[0].replace("x+1","x+2");
    const second=compare("// moved 𐐀\n"+changed.join("\n"));
    assert.equal(session.stats().sourceDeclarationsParsed,1);
    assert.equal(session.stats().sourceDeclarationsReused,4);
    for(let i=1;i<base.length;i++)assert.equal(second.program.functions[i],initial.program.functions[i]);
    const reordered=compare([changed[4],changed[3],changed[1],changed[2],changed[0]].join("\n\n"));
    assert.equal(session.stats().sourceDeclarationsReused,5);
    assert.equal(session.stats().sourceDeclarationsParsed,0);
    assert.equal(reordered.program.functions[0],initial.program.functions[4]);
    // The receipt is private: mutating a returned trace cannot influence
    // later calls or publication of the canonical function.
    reordered.bindings[0].references.length=0;
    reordered.bindings[0].name="corrupted";
    compare([changed[4],changed[3],changed[1],changed[2],changed[0]].join("\n\n"));
    const fewer=compare(changed.slice(0,2).join("\n"));
    assert.equal(fewer.program.functions.length,2);
    assert.equal(nativeValidationStats(fewer.program).functionsReused,2);
  }
});
test("signature observation includes dead source references and negative grammar lookups",async()=>{
  const {createNativeSourceAnalysis,nativeDependencies}=await import("../src/native-language.mjs");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const session=createNativeSourceAnalysis({schema});
    const base="fn helper(x:int)->int=x+1; fn dead(x:int)->int=let unused=helper(x) in x; fn stable(x:int)->int=x;";
    const first=session.analyze(base);
    assert.deepEqual(nativeDependencies(first.program.functions[1]),[]);
    for(const invalid of [
      base.replace("fn helper(x:int)->int=x+1; ",""),
      base.replace("fn helper(x:int)->int=x+1;","fn helper(x:bool)->int=1;")
    ]){
      let expected;
      try{traceNativeSourceBindings(invalid,{schema});}catch(error){expected=error.message;}
      assert.ok(expected);
      assert.throws(()=>session.analyze(invalid),e=>e.message===expected);
      assert.equal(session.analyze(base).program,first.program);
    }
    // A successful signature evolution reparses the source that consulted
    // the signature even when its canonical AST eliminated the invocation.
    const next=base.replace("fn helper(x:int)->int=x+1;","fn helper(x:int)->bool=x>=0;");
    assert.deepEqual(session.analyze(next),traceNativeSourceBindings(next,{schema}));
    assert.equal(session.stats().sourceDeclarationsParsed,2);
    assert.equal(session.stats().sourceDeclarationsReused,1);
    const grammar="fn choose(x:choice(ok:int,error:text))->int=match(x,ok(v):v,error(e):0);";
    const good=session.analyze(grammar);
    const shadow=grammar+" fn match(x:int)->int=x;";
    let expected;
    try{traceNativeSourceBindings(shadow,{schema});}catch(error){expected=error.message;}
    assert.ok(expected);
    assert.throws(()=>session.analyze(shadow),e=>e.message===expected);
    assert.equal(session.analyze(grammar).program,good.program);
  }
});
test("reused bodies still participate in totality, cycle checks and fresh synthesis",async()=>{
  const {createNativeSourceAnalysis}=await import("../src/native-language.mjs");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const session=createNativeSourceAnalysis({schema});
    const base="fn f(x:int)->int=x; fn g(x:int)->int ensures result==f(x)=f(x);";
    const good=session.analyze(base);
    for(const invalid of [
      base.replace("fn f(x:int)->int=x;","fn f(x:int)->int requires x>=0=x;"),
      base.replace("fn f(x:int)->int=x;","fn f(x:int)->int=g(x);")
    ]){
      let expected;
      try{traceNativeSourceBindings(invalid,{schema});}catch(error){expected=error.message;}
      assert.ok(expected);
      assert.throws(()=>session.analyze(invalid),e=>e.message===expected);
      assert.equal(session.analyze(base).program,good.program);
    }
    const generated=[
      "fn later(v:int)=v+1;",
      "fn body_only(xs:ints)=fold(xs,0,fn(a,v,i)=>a+later(v));",
      "fn twice(x:int) ensures result==2*x;",
      "fn stable(x:int)->int=x;"
    ].join("\n");
    const old=session.analyze(generated);
    const next=generated.replace("v+1","v+2");
    const newTrace=session.analyze(next),full=traceNativeSourceBindings(next,{schema});
    assert.deepEqual(newTrace,full);
    assert.equal(session.stats().sourceDeclarationsUncached,0);
    assert.equal(session.stats().sourceInferredSignatures,3);
    assert.equal(session.stats().sourceDeclarationsReused,3);
    assert.equal(session.stats().sourceConstructiveReused,1);
    assert.equal(session.stats().sourceGeneratedReused,1);
    assert.equal(newTrace.program.functions.find(f=>f.name==="stable"),old.program.functions.find(f=>f.name==="stable"));
  }
});
test("editor translation and localized binding edits share the incremental compiler generation",async()=>{
  const {createNativeSourceDocument}=await import("../src/native-source-editor.mjs");
  const source="fn f(x:int)->int=x+1; fn g(y:int)->int=f(y); fn h(z:int)->int=z;";
  const options={locale:"ru",schema:nativeGraphSchema,bindingAliases:{"f:parameter:0":{name:"x",label:"число"}}};
  const doc=createNativeSourceDocument(source,options);
  doc.translationPlan();
  assert.equal(doc.analysisStats().sourceDeclarationsParsed,3);
  const next=doc.draftSource().replace("число+1","число+2");
  doc.edit(next,{snapshot:false});
  const decoded=doc.canonicalDraft(),plan=doc.translationPlan();
  assert.equal(decoded.source,source.replace("x+1","x+2"));
  assert.equal(doc.analysisStats().sourceDeclarationsParsed,1);
  assert.equal(doc.analysisStats().sourceDeclarationsReused,2);
  assert.equal(plan.semanticHash,compileNative(decoded.source,{schema:nativeGraphSchema}).semanticHash);
  assert.equal(doc.forkTranslation({sourceHash:plan.sourceHash,labels:{"function:f":"вычислить"}}).translation.accepted.length,1);
});

test("compact inferred source reuses only completed observations of the actual type parser",async()=>{
  const {createNativeSourceAnalysis}=await import("../src/native-language.mjs");
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const session=createNativeSourceAnalysis({schema}),compare=source=>{
      const result=session.analyze(source);
      assert.deepEqual(result,traceNativeSourceBindings(source,{schema}));return result;
    };
    const base="fn seed(x:int)=x+1; fn middle(x:int)=seed(x); fn last(x:int)=middle(x);";
    compare(base);
    const changed=base.replace("x+1","x+2");
    compare(changed);
    assert.equal(session.stats().sourceInferenceBodiesParsed,1);
    assert.equal(session.stats().sourceInferenceBodiesReused,2);
    assert.equal(session.stats().sourceDeclarationsReused,2);
    assert.ok(session.stats().sourceLexicalUnitsScanned<changed.length);
    const boolean=changed.replace("x+2","x>=0");
    const result=compare(boolean);
    assert.ok(result.program.functions.every(f=>f.resultType==="bool"));
    assert.equal(session.stats().sourceInferenceBodiesParsed,3);
    assert.equal(session.stats().sourceDeclarationsReused,0);
    const reversed="fn last(x:int)=middle(x); fn middle(x:int)=seed(x); fn seed(x:int)=x>=0;";
    compare(reversed);
    assert.equal(session.stats().sourceInferenceResumptions,2);
    assert.equal(session.stats().sourceInferenceBodiesReused,1);
    const cycle=reversed.replace("x>=0","last(x)");
    assert.throws(()=>session.analyze(cycle),/recursive function dependency/);
    assert.equal(session.analyze(reversed).program.semanticHash,compileNative(reversed,{schema}).semanticHash);
  }
});

test("generated declaration receipts replay ordered symbol writes and preserve shared function identity",async()=>{
  const {createNativeSourceAnalysis}=await import("../src/native-language.mjs");
  const a="fn a(xs:ints)->ints=map_ints(fn(v:int,i:int)=>v+i,xs);",
    b="fn b(xs:ints)->ints=map_ints(fn(value:int,index:int)=>value+index,xs);",
    c="fn c(xs:ints)->ints=map_ints(fn(v:int,i:int)=>v-i,xs);",
    d="fn d(xs:ints)->ints=let unused=map_ints(fn(v:int,i:int)=>v*i,xs) in xs;";
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const session=createNativeSourceAnalysis({schema}),compare=source=>{
      const result=session.analyze(source);assert.deepEqual(result,traceNativeSourceBindings(source,{schema}));return result.program;
    };
    const base=[a,b,c,d].join("\n"),first=compare(base);
    assert.equal(first.functions.length,6);
    const shared=first.functions[0].body.callee,other=first.functions[2].body.callee,
      byName=(p,name)=>p.functions.find(f=>f.name===name);
    assert.equal(first.functions[1].body.callee,shared);
    const moved=compare("// header\n"+base);
    assert.equal(session.stats().sourceDeclarationsReused,4);
    assert.equal(session.stats().sourceGeneratedReused,2);
    assert.equal(byName(moved,shared),byName(first,shared));
    const reordered=compare([b,a,c,d].join("\n"));
    assert.equal(reordered.functions[0].body.callee,shared);
    assert.equal(session.stats().sourceDeclarationsParsed,2);
    assert.equal(session.stats().sourceGeneratedReused,2);
    const collision="fn "+shared+"(p:int,q:int)->int=p+q;";
    const collided=compare([collision,b,a,c,d].join("\n"));
    assert.equal(byName(collided,"a").body.callee,shared+"_");
    assert.equal(byName(collided,"b").body.callee,shared+"_");
    assert.equal(byName(collided,other),byName(first,other));
    const removed=compare([a,c,d].join("\n"));
    assert.equal(byName(removed,"a").body.callee,shared);
    assert.ok(!byName(removed,shared+"_"));
    const deadStep=compileNative(d.replace("let unused=","").replace(" in xs",""),{schema}).functions[0].body.callee;
    assert.ok(!byName(removed,deadStep));
    const live="fn use_dead(xs:ints)->ints=map_ints("+deadStep+",xs);";
    const revived=compare([a,c,d,live].join("\n"));
    assert.ok(byName(revived,deadStep));
    assert.equal(byName(revived,"use_dead").body.callee,deadStep);
    assert.equal(session.stats().sourceGeneratedReused,3);
    assert.throws(()=>session.analyze([a,c,live].join("\n")),/unknown function/);
    assert.equal(session.analyze([a,c,d,live].join("\n")).program,revived);
  }
});
test("a late signature mismatch rolls back speculative generated writes before ordinary parsing",async()=>{
  const {createNativeSourceAnalysis}=await import("../src/native-language.mjs");
  const helper="fn helper(x:int)->int=x;",
    body="fn outer(xs:ints,x:int)->ints=let mapped=map_ints(fn(v:int,i:int)=>v+i,xs),unused=helper(x) in mapped;",
    peer="fn peer(xs:ints)->ints=map_ints(fn(v:int,i:int)=>v+i,xs);";
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const session=createNativeSourceAnalysis({schema}),base=[helper,body,peer].join("\n"),first=session.analyze(base);
    const next=base.replace("helper(x:int)->int=x","helper(x:int)->bool=x>=0"),actual=session.analyze(next);
    assert.deepEqual(actual,traceNativeSourceBindings(next,{schema}));
    assert.equal(session.stats().sourceDeclarationsParsed,2);
    assert.equal(session.stats().sourceDeclarationsReused,1);
    assert.equal(session.stats().sourceGeneratedReused,1);
    assert.equal(actual.program.functions.at(-1),first.program.functions.at(-1));
    assert.equal(actual.program.functions[1].body.callee,actual.program.functions[2].body.callee);
  }
});
test("constructive receipts observe exact completed bodies and missing forward bodies",async()=>{
  const {createNativeSourceAnalysis,runNativeProgram}=await import("../src/native-language.mjs");
  const relation="fn relation(ok:bool,v:int,i:int,out:ints,k:int)->bool=ok && ints_get(out,i,0)==v*k+i;",
    synth="fn synth(xs:ints,k:int)->ints ensures ints_len(result)==ints_len(xs) ensures fold(relation,xs,true,result,k);",
    stable="fn stable(x:int)->int=x;";
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const session=createNativeSourceAnalysis({schema}),compare=source=>{
      const actual=session.analyze(source);assert.deepEqual(actual,traceNativeSourceBindings(source,{schema}));return actual.program;
    },base=[relation,synth,stable].join("\n");
    const first=compare(base);
    assert.deepEqual(runNativeProgram(first,"synth",{xs:[3n,5n],k:2n}),[6n,11n]);
    const edited=base.replace("v*k+i","v*k-i"),second=compare(edited);
    assert.equal(session.stats().sourceConstructiveParsed,1);
    assert.equal(session.stats().sourceDeclarationsParsed,1);
    assert.equal(session.stats().sourceConstructiveSyntaxReused,1);
    assert.equal(session.stats().sourceConstructiveResynthesized,1);
    assert.equal(session.stats().sourceGeneratedCreated,1);
    assert.deepEqual(runNativeProgram(second,"synth",{xs:[3n,5n],k:2n}),[6n,9n]);
    const unchanged=compare(edited.replace("stable(x:int)->int=x","stable(x:int)->int=x+1"));
    assert.equal(session.stats().sourceConstructiveReused,1);
    assert.equal(unchanged.functions[1],second.functions[1]);
    const forward=[synth,relation,stable].join("\n");
    const forwardProgram=compare(forward);
    assert.deepEqual(runNativeProgram(forwardProgram,"synth",{xs:[3n,5n],k:2n}),[6n,11n]);
    assert.equal(forwardProgram.functions[0].semanticHash,first.functions[1].semanticHash);
    assert.equal(session.stats().sourceConstructiveDeferred,1);
    assert.equal(session.stats().sourceConstructiveSyntaxReused,1);
    const forwardMoved=compare("// moved\n"+forward);
    assert.equal(forwardMoved.functions[0],forwardProgram.functions[0]);
    assert.equal(session.stats().sourceConstructiveReused,1);
    assert.equal(session.stats().sourceDeclarationsParsed,0);
    const restored=compare(base);
    assert.equal(restored.semanticHash,first.semanticHash);
    assert.equal(session.stats().sourceConstructiveReused,1);
  }
});

test("forward constructive demands resume through ordinary compilation and source deltas",async()=>{
  const {compileNativeDelta,runNativeProgram,createNativeSourceAnalysis}=await import("../src/native-language.mjs");
  const relation="fn relation(ok:bool,v:int,i:int,out:ints,k:int)->bool=ok && ints_get(out,i,0)==v*k+i;",
    forward="fn synth(xs:ints,k:int)->ints ensures ints_len(result)==ints_len(xs) ensures fold(relation,xs,true,result,k);",
    other="fn other(xs:ints,k:int)->ints ensures ints_len(result)==ints_len(xs) ensures fold(relation,xs,true,result,k);";
  for(const schema of ["gs-code/native-v0",nativeGraphSchema]){
    const session=createNativeSourceAnalysis({schema}),base=[forward,other,relation].join("\n");
    const result=session.analyze(base);
    assert.deepEqual(result,traceNativeSourceBindings(base,{schema}));
    assert.equal(session.stats().sourceConstructiveDeferred,2);
    assert.equal(result.program.functions[0].body.callee,result.program.functions[1].body.callee);
    const args={xs:[3n,5n],k:2n};
    assert.deepEqual(runNativeProgram(result.program,"synth",args),[6n,11n]);
    const edited=base.replace("v*k+i","v*k-i"),next=session.analyze(edited);
    assert.deepEqual(next,traceNativeSourceBindings(edited,{schema}));
    assert.equal(session.stats().sourceDeclarationsParsed,1);
    assert.equal(session.stats().sourceConstructiveSyntaxReused,2);
    assert.equal(session.stats().sourceConstructiveResynthesized,2);
    assert.equal(session.stats().sourceGeneratedCreated,1);
    assert.deepEqual(runNativeProgram(next.program,"other",args),[6n,9n]);
    const omitted=relation.replace("->bool="," ensures result==(").replace("; ","); ").replace(/;$/u,");");
    const synthesized=compileNative(forward+" "+omitted,{schema});
    assert.deepEqual(runNativeProgram(synthesized,"synth",args),[6n,11n]);
    const delta=compileNativeDelta(compileNative(relation,{schema}),forward+" relation=ok && ints_get(out,i,0)==v*k-i;");
    assert.deepEqual(runNativeProgram(delta,"synth",args),[6n,9n]);
    const cycle=base.replace("v*k+i","cyclic(v,k)")+" fn cyclic(v:int,k:int)->int=ints_get(synth(ints(v),k),0,0);";
    assert.throws(()=>session.analyze(cycle),/recursive function dependency/);
    assert.equal(session.analyze(edited).program,next.program);
  }
});
