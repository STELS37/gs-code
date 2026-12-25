import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync,mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {inspectNativeModelSource} from "../src/native-model-source.mjs";
import {projectNativeSource,canonicalizeNativeSourceView,nativeSourceViewProfile} from "../src/native-source-view.mjs";
import {planNativeSourceTranslation,applyNativeSourceTranslation} from "../src/native-source-translation.mjs";
import {openNativeSourceFile} from "../src/native-source-editor.mjs";

test("all application, state, relation, physical and tensor examples preserve each typed source identity",()=>{
  const root=new URL("../examples/",import.meta.url),files=readdirSync(root).filter(f=>f.endsWith(".gs"));
  let models=0,symbols=0,occurrences=0;
  for(const file of files){
    const source=readFileSync(new URL(file,root),"utf8"),inspection=inspectNativeModelSource(source);
    if(!inspection)continue;
    models++;symbols+=inspection.bindings.length;
    occurrences+=inspection.bindings.reduce((sum,b)=>sum+(b.start===undefined?0:1)+b.references.length,0);
    for(const [locale,prefix] of [["ru","имя"],["zh","名称"],["ar","اسم"]]){
      const modelAliases=Object.fromEntries(inspection.bindings.map((b,i)=>[b.id,{name:b.name,label:prefix+"_"+i}]));
      const view=projectNativeSource(source,{locale,modelAliases});
      for(const [i,b] of inspection.bindings.entries())assert.ok(view.source.includes(prefix+"_"+i),file+" "+b.id);
      const restored=canonicalizeNativeSourceView(view.source,nativeSourceViewProfile(view));
      assert.equal(restored.source,source,file+" "+locale);
      assert.equal(inspectNativeModelSource(restored.source).semanticHash,inspection.semanticHash);
    }
  }
  assert.ok(models>=18);
  console.log("GS typed model corpus",JSON.stringify({models,symbols,occurrences,projections:models*3}));
});

test("state field and operation parameter with the same spelling have independent labels",()=>{
  const source="state value:int; invariant before.value>=0; op assign(value:int) requires arg.value>=0 set value=arg.value;";
  const plan=planNativeSourceTranslation(source,{locale:"ru"});
  assert.equal(plan.modelKind,"state");
  assert.equal(plan.semanticHash,inspectNativeModelSource(source).semanticHash);
  const translated=applyNativeSourceTranslation(source,{locale:"ru"},{sourceHash:plan.sourceHash,
    labels:{"state:field:value":"баланс","state:operation:assign":"назначить","state:operation:assign:parameter:value":"сумма","lexeme:state":"состояние","lexeme:op":"операция","lexeme:before":"до","lexeme:arg":"арг","lexeme:set":"установить","lexeme:invariant":"инвариант"}});
  assert.equal(translated.remaining,0);
  assert.match(translated.source,/состояние баланс:целое/u);
  assert.match(translated.source,/операция назначить\(сумма:целое\)/u);
  assert.match(translated.source,/установить баланс=арг\.сумма/u);
  assert.equal(canonicalizeNativeSourceView(translated.source,translated.sourceView).source,source);
  assert.equal(planNativeSourceTranslation(source,translated.sourceView).symbols.length,0);
  assert.throws(()=>canonicalizeNativeSourceView(translated.source.replace("арг.сумма","арг.баланс"),translated.sourceView),/original lexical binding/);
});

test("relations distinguish columns of different tables, read aliases, parameters and action results",()=>{
  const source='relation accounts(id:int,amount:int) key(id); relation expenses(id:int,amount:int) key(id); join totals from accounts, expenses on (left.id, right.id) select net:int=left.amount-right.amount; action debit(id:int,amount:int) read current from accounts(id=arg.id); require present.current else "missing"; let next=current.amount-arg.amount; set current(amount=local.next); return (amount=local.next); end;';
  const inspection=inspectNativeModelSource(source),ids=new Set(inspection.bindings.map(b=>b.id));
  for(const id of ["relation:accounts:field:amount","relation:expenses:field:amount","relation-action:debit:parameter:amount","relation-action:debit:action-read:current:0","relation-action:debit:action-local:next:0","relation-action:debit:result:amount"])assert.ok(ids.has(id),id);
  const entries=Object.fromEntries(inspection.bindings.map((b,i)=>[b.id,{name:b.name,label:"名_"+i}]));
  entries["relation:accounts:field:amount"].label="余额";
  entries["relation:expenses:field:amount"].label="费用";
  entries["relation-action:debit:parameter:amount"].label="扣款";
  const v=projectNativeSource(source,{locale:"zh",modelAliases:entries});
  assert.match(v.source,/left\.余额-right\.费用/u);
  assert.match(v.source,/arg\.扣款/u);
  assert.equal(canonicalizeNativeSourceView(v.source,nativeSourceViewProfile(v)).source,source);
  assert.throws(()=>canonicalizeNativeSourceView(v.source.replace("right.费用","right.余额"),nativeSourceViewProfile(v)),/original lexical binding/);
});

test("typed model virtual files keep identity metadata and preserve edited canonical source",()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-model-view-")),file=join(dir,"model.gs");
  const source="state value:int; invariant before.value>=0; op assign(value:int) requires arg.value>=0 set value=arg.value;";
  try{
    writeFileSync(file,source);
    const opened=openNativeSourceFile(file,{locale:"ru"});
    const plan=opened.document.translationPlan();
    assert.equal(plan.modelKind,"state");
    const view=opened.document.applyTranslation({sourceHash:plan.sourceHash,
      labels:{"state:field:value":"баланс","state:operation:assign:parameter:value":"сумма"}});
    assert.ok(view.sourceView.modelAliases);
    opened.document.edit(view.source.replace("set баланс=arg.сумма","set баланс=arg.сумма+1"));
    const switched=opened.forkLanguage({locale:"zh",modelAliases:{"state:field:value":{name:"value",label:"余额"},"state:operation:assign:parameter:value":{name:"value",label:"金额"}}});
    assert.match(switched.document.snapshot().source,/set 余额=arg\.金额\+1/u);
    switched.save();
    assert.equal(readFileSync(file,"utf8"),source.replace("set value=arg.value","set value=arg.value+1"));
    assert.equal(readdirSync(dir).length,1);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("new semantic labels in an unsaved model draft survive fork and publication",()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-model-draft-")),file=join(dir,"model.gs");
  const source="state value:int; op assign(value:int) set value=arg.value;";
  try{
    writeFileSync(file,source);
    const opened=openNativeSourceFile(file,{locale:"ru"});
    opened.document.edit("state extra:целое; "+opened.document.snapshot().source);
    const plan=opened.document.translationPlan(),next=opened.forkTranslation({sourceHash:plan.sourceHash,
      labels:{"state:field:extra":"дополнение"}});
    assert.match(next.file.document.snapshot().source,/state дополнение:целое/u);
    assert.ok(next.file.document.snapshot().sourceView.modelAliases["state:field:extra"]);
    assert.equal(next.file.document.canonicalDraft().source,"state extra:int; "+source);
    next.file.save();
    assert.equal(readFileSync(file,"utf8"),"state extra:int; "+source);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("a shared locale catalog selects only identities present in the opened source family",()=>{
  const options={locale:"ru",profiles:{ru:{
    bindingAliases:{"f:parameter:0":{name:"x",label:"аргумент"}},
    modelAliases:{"state:field:value":{name:"value",label:"баланс"},"tensor:value:x":{name:"x",label:"тензор"}}
  }}};
  const s="state value:int; op assign(value:int) set value=arg.value;";
  const state=projectNativeSource(s,options);
  assert.match(state.source,/state баланс:целое/u);
  assert.deepEqual(Object.keys(state.modelAliases),["state:field:value"]);
  assert.equal(state.bindingAliases,undefined);
  const fn=projectNativeSource("fn f(x:int)->int=x+1;",options);
  assert.match(fn.source,/аргумент/u);
  assert.equal(fn.modelAliases,undefined);
});

test("nested record fields and choice cases carry structural type identities",async()=>{
  const {traceNativeSourceBindings,compileNative}=await import("../src/native-language.mjs");
  const source="fn project(a:record(nested:record(value:int)),b:record(value:text))->record(value:int,text_value:text)=record(value:a.nested.value,text_value:b.value); fn unwrap(c:choice(ok:int,error:text))->int=match(c,ok(v):v,error(e):0);";
  const trace=traceNativeSourceBindings(source),members=trace.bindings.filter(b=>b.ownerType);
  assert.equal(trace.program.semanticHash,compileNative(source).semanticHash);
  assert.equal(members.filter(b=>b.name==="value").length,3);
  assert.equal(members.filter(b=>b.kind==="choice-case").length,2);
  for(const b of members){
    const spans=[{start:b.start,end:b.end},...b.references];
    for(const span of spans)assert.equal(source.slice(span.start,span.end),b.name);
  }
  const modelAliases=Object.fromEntries(members.map((b,i)=>[b.id,{name:b.name,label:"поле_"+i}]));
  const view=projectNativeSource(source,{locale:"ru",modelAliases});
  const restored=canonicalizeNativeSourceView(view.source,nativeSourceViewProfile(view));
  assert.equal(restored.source,source);
  assert.equal(compileNative(restored.source).semanticHash,trace.program.semanticHash);
  const intMember=members.find(b=>b.ownerType==="record(value:int)"),textMember=members.find(b=>b.ownerType==="record(value:text)");
  assert.throws(()=>canonicalizeNativeSourceView(view.source.replace("b."+modelAliases[textMember.id].label,"b."+modelAliases[intMember.id].label),nativeSourceViewProfile(view)),/original lexical binding/);
  const plan=planNativeSourceTranslation(source,{locale:"zh"});
  assert.equal(plan.symbols.filter(b=>b.presentation==="model").length,members.length);
});
test("compact model requests pin order, omit identity echoes and reject malformed or stale replies",async()=>{
  const {compactNativeSourceTranslation,nativeSourceTranslationPrompt,decodeNativeSourceTranslation}=await import("../src/native-source-translation.mjs");
  const source="fn profit(revenue:int,expense:int)->int=revenue-expense;",plan=planNativeSourceTranslation(source,{locale:"ru"});
  const compact=compactNativeSourceTranslation(plan),prompt=nativeSourceTranslationPrompt(plan);
  assert.equal(compact.count,3);assert.equal(compact.language,"Russian");
  assert.match(prompt,/Russian/);assert.match(prompt,/three lines/);assert.ok(!prompt.includes(plan.sourceHash));
  const echoed=decodeNativeSourceTranslation(plan,{labels:plan.symbols.map(s=>s.name)});
  assert.deepEqual(echoed.labels,{});
  const translated=decodeNativeSourceTranslation(plan,'{"labels":["прибыль","доход",null]}');
  assert.deepEqual(Object.values(translated.labels),["прибыль","доход"]);
  assert.throws(()=>decodeNativeSourceTranslation(plan,{labels:["прибыль"]}),/pinned symbol extent/);
  assert.throws(()=>decodeNativeSourceTranslation(plan,{sourceHash:"stale",labels:{}}),/stale source identity/);
  const result=applyNativeSourceTranslation(source,{locale:"ru"},translated);
  assert.equal(result.accepted.length,2);assert.equal(result.remaining,1);
  assert.equal(canonicalizeNativeSourceView(result.source,result.sourceView).source,source);
});

test("structural type evolution preserves labels and undo base across locales",async()=>{
  const {traceNativeSourceBindings}=await import("../src/native-language.mjs");
  const source="fn f(a:record(value:int))->int=a.value;",member=traceNativeSourceBindings(source).bindings.find(b=>b.ownerType);
  const dir=mkdtempSync(join(tmpdir(),"gs-structure-evolution-")),file=join(dir,"model.gs");
  try{
    writeFileSync(file,source);
    const doc=openNativeSourceFile(file,{locale:"ru",modelAliases:{[member.id]:{name:"value",label:"сумма"}}});
    const original=doc.document.snapshot().source;
    doc.document.edit(original.replace("сумма:целое","сумма:целое,extra:целое"));
    const changed=source.replace("value:int","value:int,extra:int"),imported=doc.document.canonicalDraft();
    assert.equal(imported.source,changed);
    const newMember=traceNativeSourceBindings(changed).bindings.find(b=>b.ownerType&&b.name==="value");
    assert.notEqual(newMember.id,member.id);
    assert.equal(imported.modelAliases[newMember.id].label,"сумма");
    assert.ok(!doc.document.translationPlan().symbols.some(s=>s.id===newMember.id));
    const fork=doc.forkLanguage({locale:"zh",modelAliases:{[member.id]:{name:"value",label:"金额"}}});
    assert.match(fork.document.savedView(),/金额:整数/u);
    assert.match(fork.document.snapshot().source,/金额:整数,extra:整数/u);
    assert.equal(fork.document.canonicalDraft(fork.document.savedView()).source,source);
    assert.equal(readFileSync(file,"utf8"),source);
    fork.save();
    assert.equal(readFileSync(file,"utf8"),changed);
    // Undo after saving can still decode the retained earlier identity.
    assert.equal(fork.document.canonicalDraft(fork.document.savedView()).source,changed);
    assert.equal(fork.document.canonicalDraft("函数 f(a:记录(金额:整数))->整数=a.金额;").source,source);
    assert.deepEqual(readdirSync(dir),["model.gs"]);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("structural lineage does not permit replacing a label with an existing unrelated identity",async()=>{
  const {traceNativeSourceBindings}=await import("../src/native-language.mjs");
  const source="fn f(a:record(value:int),b:record(extra:int,value:int))->int=a.value+b.value;";
  const trace=traceNativeSourceBindings(source),members=trace.bindings.filter(b=>b.ownerType&&b.name==="value");
  const a=members.find(b=>b.ownerType==="record(value:int)"),b=members.find(b=>b.ownerType==="record(extra:int,value:int)");
  const modelAliases={[a.id]:{name:"value",label:"сумма"},[b.id]:{name:"value",label:"другое"}};
  const view=projectNativeSource(source,{locale:"ru",modelAliases}),profile=nativeSourceViewProfile(view);
  assert.throws(()=>canonicalizeNativeSourceView(view.source.replace("b.другое","b.сумма"),{...profile,previousSource:source}),/original lexical binding/);
  // Reusing the first type's label when editing into the *already existing*
  // second type is a distinct identity, not a newly evolved owner.
  assert.throws(()=>canonicalizeNativeSourceView(view.source.replace("сумма:целое","сумма:целое,extra:целое"),{...profile,previousSource:source}),/original lexical binding/);
});
test("localized structural evolution works inside nested record and choice types",async()=>{
  const {traceNativeSourceBindings}=await import("../src/native-language.mjs");
  const source="fn f(a:record(nested:record(value:int)))->int=a.nested.value; fn g(c:choice(ok:int,error:text))->int=match(c,ok(v):v,error(e):0);";
  const members=traceNativeSourceBindings(source).bindings.filter(b=>b.ownerType);
  const aliases=Object.fromEntries(members.map((b,i)=>[b.id,{name:b.name,label:"名_"+i}]));
  const view=projectNativeSource(source,{locale:"zh",modelAliases:aliases}),profile=nativeSourceViewProfile(view);
  const value=members.find(b=>b.name==="value"),label=aliases[value.id].label;
  const edited=view.source.replace(label+":整数",label+":整数,extra:整数");
  const imported=canonicalizeNativeSourceView(edited,{...profile,previousSource:source});
  assert.equal(imported.source,source.replace("value:int","value:int,extra:int"));
  const updated=traceNativeSourceBindings(imported.source).bindings.find(b=>b.name==="value"&&b.ownerType);
  assert.equal(imported.modelAliases[updated.id].label,label);
  const nested=members.find(b=>b.name==="nested"),newNested=traceNativeSourceBindings(imported.source).bindings.find(b=>b.name==="nested"&&b.ownerType);
  assert.equal(imported.modelAliases[newNested.id].label,aliases[nested.id].label);
});

test("GS source continuity kernel matches exact UTF-16 reference",async()=>{
  const {nativeFunctions:kernel}=await import("../scripts/legacy-archive/generated/native-source-view.mjs");
  const reference=(a,b)=>{
    const n=Math.min(a.length,b.length);let p=0,s=0;
    while(p<n&&a.charCodeAt(p)===b.charCodeAt(p))p++;
    while(s<n-p&&a.charCodeAt(a.length-1-s)===b.charCodeAt(b.length-1-s))s++;
    return [p,s];
  };
  let seed=2017;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8);
  const alphabet=["a","b","\u0430","\u4e2d","\ud83d\ude00","\ud800","\udc00"];
  for(let i=0;i<2000;i++){
    const a=Array.from({length:random()%80},()=>alphabet[random()%alphabet.length]).join("");
    const p=random()%(a.length+1),q=p+random()%(a.length-p+1);
    const b=a.slice(0,p)+alphabet[random()%alphabet.length]+a.slice(q);
    assert.deepEqual(kernel.source_view_unchanged(a,b).map(Number),reference(a,b));
  }
  for(const [a,b] of [["",""],["same","same"],["abc","abcd"],["abcd","abc"],["a","b"],["x".repeat(65536)+"a","x".repeat(65536)+"b"]])
    assert.deepEqual(kernel.source_view_unchanged(a,b).map(Number),reference(a,b));
});

test("natural line responses preserve slots, normalize multi-word labels and reject echoes",async()=>{
  const {decodeNativeSourceTranslation}=await import("../src/native-source-translation.mjs");
  const source="fn net_profit(revenue:int,expenses:int)->int=revenue-expenses;",plan=planNativeSourceTranslation(source,{locale:"ru"});
  const response=decodeNativeSourceTranslation(plan,"1. чистая прибыль\n2. выручка\n3. расходы");
  assert.deepEqual(Object.values(response.labels),["чистая_прибыль","выручка","расходы"]);
  assert.equal(applyNativeSourceTranslation(source,{locale:"ru"},response).remaining,0);
  assert.deepEqual(decodeNativeSourceTranslation(plan,"Net Profit\nRevenue\nExpenses").labels,{});
  assert.throws(()=>decodeNativeSourceTranslation(plan,"1. прибыль\n3. выручка\n2. расходы"),/inconsistent slots/);
  assert.throws(()=>decodeNativeSourceTranslation(plan,"прибыль\n\nвыручка\nрасходы"),/pinned symbol extent/);
  assert.throws(()=>decodeNativeSourceTranslation(plan,"прибыль\nвыручка"),/pinned symbol extent/);
});
test("workspace translation memory reuses typed descriptors and preserves ambiguous alternatives",async()=>{
  const {reuseNativeSourceTranslations,rememberNativeSourceTranslations}=await import("../src/native-source-translation.mjs");
  const source="fn net_profit(revenue:int,expenses:int)->int=revenue-expenses;",options={locale:"ru"},plan=planNativeSourceTranslation(source,options);
  const response={sourceHash:plan.sourceHash,labels:{"function:net_profit":"чистая_прибыль","net_profit:parameter:0":"выручка","net_profit:parameter:1":"расходы"}};
  const result=applyNativeSourceTranslation(source,options,response);
  const memory=rememberNativeSourceTranslations(plan,result,response);
  assert.equal(Object.keys(memory).length,3);
  assert.equal(rememberNativeSourceTranslations(plan,result,response,memory),memory);
  const second="// separate canonical file\n"+source,secondPlan=planNativeSourceTranslation(second,options);
  assert.notEqual(secondPlan.sourceHash,plan.sourceHash);
  const reused=reuseNativeSourceTranslations(secondPlan,memory);
  assert.equal(reused.sourceHash,secondPlan.sourceHash);
  assert.deepEqual(reused.labels,response.labels);
  assert.equal(applyNativeSourceTranslation(second,options,reused).remaining,0);
  assert.deepEqual(reuseNativeSourceTranslations(planNativeSourceTranslation(source,{locale:"zh"}),memory).labels,{});
  const changed=planNativeSourceTranslation("fn net_profit(revenue:text,expenses:int)->int=expenses;",options);
  assert.ok(!Object.hasOwn(reuseNativeSourceTranslations(changed,memory).labels,"net_profit:parameter:0"));
  const alternative={sourceHash:plan.sourceHash,labels:{"net_profit:parameter:0":"доход"}};
  const ambiguous=rememberNativeSourceTranslations(plan,applyNativeSourceTranslation(source,options,alternative),alternative,memory);
  assert.ok(!Object.hasOwn(reuseNativeSourceTranslations(secondPlan,ambiguous).labels,"net_profit:parameter:0"));
  assert.equal(reuseNativeSourceTranslations(secondPlan,ambiguous).labels["net_profit:parameter:1"],"расходы");
});

test("tensor source analysis retains independent computations and replays exact observations",async()=>{
  const {createNativeTensorSourceAnalysis,compileNativeTensor}=await import("../src/native-tensor.mjs");
  const {createNativeModelSourceTrace}=await import("../src/native-model-source-trace.mjs");
  const base="input a:f32(2,2); input b:f32(2,2); let x=add(a,b); let y=mul(a,b); output first=relu(x); output second=relu(y); let unused=sub(a,b);";
  const session=createNativeTensorSourceAnalysis();
  const compare=source=>{
    const trace=createNativeModelSourceTrace("tensor"),reference=createNativeModelSourceTrace("tensor");
    const model=session.compile(source,{modelTrace:trace});
    assert.deepEqual(model,compileNativeTensor(source,{modelTrace:reference}));
    assert.deepEqual(trace.records(source),reference.records(source));
    return model;
  };
  const original=compare(base),edited=base.replace("let x=add","let x=sub"),changed=compare(edited);
  assert.notEqual(changed.semanticHash,original.semanticHash);
  assert.equal(session.stats().declarationsParsed,2);
  assert.equal(session.stats().declarationsReused,5);
  const dead=edited.replace("unused=sub","unused=add");
  assert.equal(compare(dead),changed);
  assert.equal(session.stats().declarationsParsed,1);
  assert.equal(session.stats().graphReused,true);
  assert.equal(compare("// header\n"+dead),changed);
  assert.equal(session.stats().declarationsReused,7);
  const bad=dead.replace("a:f32(2,2)","a:f32(3,2)");
  let error;
  try{compileNativeTensor(bad);}catch(e){error=e.message;}
  assert.match(error,/incompatible broadcast/);
  assert.throws(()=>session.compile(bad),e=>e.message===error);
  assert.equal(compare("// header\n"+dead),changed);
  const shape=dead.replaceAll("f32(2,2)","f32(3,2)");
  compare(shape);
  assert.equal(session.stats().declarationsParsed,7);
  assert.equal(session.stats().declarationsReused,0);
  const forward=edited.replace("let x=sub(a,b); ","").replace("let unused=sub(a,b);","let x=sub(a,b);");
  assert.throws(()=>session.compile(forward),/unknown value x/);
});
test("model inspection shares exact admitted analysis across localization and translation",async()=>{
  const {createNativeModelSourceAnalysis}=await import("../src/native-model-source.mjs");
  const {createNativeSourceDocument}=await import("../src/native-source-editor.mjs");
  const source="input a:f32(2); input b:f32(2); let x=add(a,b); output y=relu(x); output z=mul(a,b);";
  const session=createNativeModelSourceAnalysis(),first=session.inspect(source);
  first.bindings[0].name="corrupted";
  assert.deepEqual(session.inspect(source),inspectNativeModelSource(source));
  assert.equal(session.stats().exactReuses,1);
  const changed=source.replace("add(a,b)","sub(a,b)");
  assert.deepEqual(session.inspect(changed),inspectNativeModelSource(changed));
  assert.equal(session.stats().tensor.declarationsParsed,2);
  assert.equal(session.stats().tensor.declarationsReused,3);
  const doc=createNativeSourceDocument(source,{locale:"ru",modelAliases:{"tensor:value:x":{name:"x",label:"сумма"}}});
  const plan=doc.translationPlan();
  assert.equal(doc.modelAnalysisStats().inspections,1);
  assert.equal(plan.semanticHash,inspectNativeModelSource(source).semanticHash);
  doc.edit(doc.draftSource().replace("add(a,b)","sub(a,b)"),{snapshot:false});
  const imported=doc.canonicalDraft(),next=doc.translationPlan();
  assert.equal(imported.source,changed);
  assert.equal(doc.modelAnalysisStats().inspections,2);
  assert.equal(doc.modelAnalysisStats().tensor.declarationsReused,3);
  assert.equal(next.semanticHash,inspectNativeModelSource(changed).semanticHash);
  assert.equal(doc.modelAnalysisStats().tensor.declarationsParsed,2);
  assert.equal(doc.forkTranslation({sourceHash:next.sourceHash,labels:{"tensor:value:y":"результат_один"}}).translation.accepted.length,1);
  const state="state value:int; op set_value(x:int) set value=arg.x;";
  assert.deepEqual(session.inspect(state),inspectNativeModelSource(state));
  const before=session.stats().inspections;
  assert.deepEqual(session.inspect(state),inspectNativeModelSource(state));
  assert.equal(session.stats().inspections,before);
  assert.equal(session.stats().tensor,undefined);
});


test("model expression receipts invalidate actual type reads and replay lexical ordinals in the current scope",async()=>{
  const {createNativeModelSourceAnalysis}=await import("../src/native-model-source.mjs");
  const session=createNativeModelSourceAnalysis(),compare=source=>{
    const actual=session.inspect(source);
    assert.deepEqual(actual,inspectNativeModelSource(source));return actual;
  };
  const source="state item:record(value:int); state total:int; state flag:bool; op change(x:int) set total=before.total+arg.x set flag=let a=before.item.value in a==a;";
  const first=compare(source),changed=source.replace("value:int","value:bool"),next=compare(changed);
  assert.notEqual(first.semanticHash,next.semanticHash);
  assert.equal(session.stats().expressions.expressionsParsed,1);
  assert.equal(session.stats().expressions.expressionsReused,1);
  assert.equal(next.bindings.find(b=>b.id==="state:operation:change:let:a:0").type,"bool");
  const invalid=changed.replace("a==a","a+1");
  let error;try{inspectNativeModelSource(invalid);}catch(e){error=e.message;}
  assert.ok(error);assert.throws(()=>session.inspect(invalid),e=>e.message===error);
  assert.deepEqual(session.inspect(changed),next);
  const shadowed=changed.replace("before.total+arg.x","let a=arg.x in a+before.total");
  const shadow=compare(shadowed);
  assert.equal(session.stats().expressions.expressionsReused,1);
  assert.equal(shadow.bindings.find(b=>b.id==="state:operation:change:let:a:0").type,"int");
  assert.equal(shadow.bindings.find(b=>b.id==="state:operation:change:let:a:1").type,"bool");
  const moved="// moved\n"+shadowed;
  assert.equal(compare(moved).semanticHash,shadow.semanticHash);
  assert.equal(session.stats().expressions.expressionsParsed,0);
  assert.equal(session.stats().expressions.expressionsReused,2);
  assert.equal(session.stats().modelReuses,1);
});

test("model expression replay recomputes reference ownership when a relation alias changes its source",async()=>{
  const {createNativeModelSourceAnalysis}=await import("../src/native-model-source.mjs");
  const source="relation accounts(id:int,amount:int) key(id); relation expenses(id:int,amount:int) key(id); action inspect(id:int) read r from accounts(id=arg.id); return (amount=r.amount); end;";
  const session=createNativeModelSourceAnalysis(),first=session.inspect(source);
  const next=source.replace("from accounts(","from expenses("),result=session.inspect(next);
  assert.deepEqual(result,inspectNativeModelSource(next));
  assert.notEqual(result.semanticHash,first.semanticHash);
  assert.equal(session.stats().expressions.expressionsParsed,0);
  assert.equal(session.stats().expressions.expressionsReused,2);
  assert.equal(result.bindings.find(b=>b.id==="relation:accounts:field:amount").references.length,0);
  assert.equal(result.bindings.find(b=>b.id==="relation:expenses:field:amount").references.length,1);
  const malformed=next+" @";
  let error;try{inspectNativeModelSource(malformed);}catch(e){error=e.message;}
  assert.ok(error);assert.throws(()=>session.inspect(malformed),e=>e.message===error);
  assert.deepEqual(session.inspect(next),result);
});

test("physical and application revisions retain independent source expressions but readmit changed models",async()=>{
  const {createNativeModelSourceAnalysis}=await import("../src/native-model-source.mjs");
  const physical=readFileSync(new URL("../examples/native-physical-indexed.gs",import.meta.url),"utf8");
  const session=createNativeModelSourceAnalysis(),first=session.inspect(physical);
  const changed=physical.replace("x+1;","x+2;"),next=session.inspect(changed);
  assert.deepEqual(next,inspectNativeModelSource(changed));
  assert.notEqual(next.semanticHash,first.semanticHash);
  assert.equal(session.stats().expressions.expressionsParsed,1);
  assert.equal(session.stats().expressions.expressionsReused,13);
  const bad=changed.replace("i:index(512)","i:index(1024)");
  let error;try{inspectNativeModelSource(bad);}catch(e){error=e.message;}
  assert.ok(error);assert.throws(()=>session.inspect(bad),e=>e.message===error);
  assert.deepEqual(session.inspect(changed),next);
  assert.deepEqual(session.inspect("// moved\n"+changed),inspectNativeModelSource("// moved\n"+changed));
  assert.equal(session.stats().modelReuses,1);
  const app=readFileSync(new URL("../examples/native-ledger-app.gs",import.meta.url),"utf8");
  const appFirst=session.inspect(app),edit=app.replace("state.balance + state.savings","state.balance - state.savings");
  const appNext=session.inspect(edit);
  assert.deepEqual(appNext,inspectNativeModelSource(edit));
  assert.equal(appNext.components.state,appFirst.components.state);
  assert.notEqual(appNext.components.projection,appFirst.components.projection);
  assert.equal(session.stats().expressions.expressionsParsed,1);
  assert.ok(session.stats().expressions.expressionsReused>0);
  assert.equal(session.stats().modelKind,"application");
});

test("the model editor and translation plan share incremental expression admission",async()=>{
  const {createNativeSourceDocument}=await import("../src/native-source-editor.mjs");
  const source="state balance:int; state savings:int; op deposit(amount:int) set balance=before.balance+arg.amount set savings=before.savings+1;";
  const doc=createNativeSourceDocument(source,{locale:"ru",modelAliases:{"state:field:balance":{name:"balance",label:"баланс"}}});
  doc.translationPlan();
  assert.equal(doc.modelAnalysisStats().expressions.expressionsParsed,2);
  const draft=doc.draftSource().replace("+1;","+2;");
  doc.edit(draft,{snapshot:false});
  const imported=doc.canonicalDraft(),plan=doc.translationPlan();
  assert.equal(imported.source,source.replace("+1;","+2;"));
  assert.equal(plan.semanticHash,inspectNativeModelSource(imported.source).semanticHash);
  assert.equal(doc.modelAnalysisStats().expressions.expressionsParsed,1);
  assert.equal(doc.modelAnalysisStats().expressions.expressionsReused,1);
  assert.equal(doc.modelAnalysisStats().modelCompilations,2);
});


test("canonical state compilation reuses only admitted operations and isolates global execution evidence",async()=>{
  const {parseNativeStateSource}=await import("../src/native-language.mjs");
  const {compileNativeState,nativeStateSourceCompilationStats,nativeStateInitial,stepNativeState}=await import("../src/native-state.mjs");
  const freeze=value=>{
    if(value&&typeof value==="object"&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}
    return value;
  };
  const source="state balance:int=10; invariant before.balance>=0; op add(amount:int) requires arg.amount>=0 set balance=before.balance+arg.amount ensures after.balance>=0; op take(amount:int) requires arg.amount>=0 && arg.amount<=before.balance set balance=before.balance-arg.amount ensures after.balance>=0;";
  const compile=(s,prior)=>compileNativeState(freeze(parseNativeStateSource(s)),{prior,retainSource:true});
  const old=compile(source),oldStep=stepNativeState(old,{balance:"10"},"take",{amount:"3"});
  const edited=source.replace("before.balance+arg.amount","before.balance+arg.amount+1"),next=compile(edited,old),full=compileNativeState(edited);
  assert.deepEqual(next,full);
  assert.equal(next.operations[1],old.operations[1]);
  assert.deepEqual(nativeStateSourceCompilationStats(next),{operationsCompiled:1,operationsReused:1,runtimeReused:1});
  assert.deepEqual(stepNativeState(old,{balance:"10"},"take",{amount:"3"}),oldStep);
  for(const name of ["add","take"])
    assert.deepEqual(stepNativeState(next,{balance:"10"},name,{amount:"3"}),stepNativeState(full,{balance:"10"},name,{amount:"3"}));
  const genesis=compile(edited.replace("balance:int=10","balance:int=20"),next);
  assert.deepEqual(nativeStateSourceCompilationStats(genesis),{operationsCompiled:0,operationsReused:2,runtimeReused:2});
  assert.equal(genesis.modelHash,next.modelHash);
  assert.deepEqual(nativeStateInitial(genesis),{balance:"20"});
  assert.deepEqual(nativeStateInitial(next),{balance:"10"});
  const invariant=edited.replace("invariant before.balance>=0","invariant before.balance>=1"),changed=compile(invariant,genesis);
  assert.deepEqual(changed,compileNativeState(invariant));
  assert.equal(nativeStateSourceCompilationStats(changed).operationsReused,0);
  // A shallow frozen or caller-mutable authoring object never establishes
  // a retained source receipt.
  const mutable=Object.freeze(parseNativeStateSource(edited)),uncached=compileNativeState(mutable,{prior:next,retainSource:true});
  assert.deepEqual(uncached,full);
  assert.equal(nativeStateSourceCompilationStats(uncached),undefined);
});

test("application compilation preserves independent canonical components across source edits",async()=>{
  const {createNativeModelSourceAnalysis}=await import("../src/native-model-source.mjs");
  const source=readFileSync(new URL("../examples/native-ledger-app.gs",import.meta.url),"utf8");
  const session=createNativeModelSourceAnalysis(),compare=s=>{
    const actual=session.inspect(s);assert.deepEqual(actual,inspectNativeModelSource(s));return actual;
  };
  const first=compare(source),view=source.replace("state.balance + state.savings","state.balance - state.savings"),second=compare(view);
  assert.equal(second.components.state,first.components.state);
  assert.deepEqual(session.stats().applicationCompilation,{stateReused:true,graphReused:false,presentationReused:false});
  assert.equal(session.stats().stateCompilation.operationsCompiled,0);
  const layout=view.replace('screen "Ledger"','screen "Updated ledger"'),third=compare(layout);
  assert.equal(third.components.projection,second.components.projection);
  assert.notEqual(third.components.presentation,second.components.presentation);
  assert.deepEqual(session.stats().applicationCompilation,{stateReused:true,graphReused:true,presentationReused:false});
  compare(layout.replace("before.balance - arg.amount","before.balance - arg.amount - 1"));
  assert.deepEqual(session.stats().stateCompilation,{operationsCompiled:1,operationsReused:1,runtimeReused:1});
});
