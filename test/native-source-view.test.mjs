import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {openNativeStore} from "../src/native-store.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {projectNativeSource,canonicalizeNativeSourceView,compileNativeSourceView,nativeSourceLocale,
  nativeSourceViewProfile,nativeProgramSourceNames,nativeSourceLocales,switchNativeSourceView,nativeUnicodeIdentifierClass} from "../src/native-source-view.mjs";

const source='fn profit(revenue:int,costs:int)->int = revenue-costs; // 函数 функция\nfn hello()->text="مرحبا \\"你好\\"";';
const locales={
  ru:{profit:"прибыль",revenue:"доход",costs:"расходы"},
  zh:{profit:"利润",revenue:"收入",costs:"成本"},
  ar:{profit:"الربح",revenue:"الإيرادات",costs:"التكاليف"},
  hi:{profit:"लाभ",revenue:"आय",costs:"खर्च"},
  ja:{profit:"利益",revenue:"収益",costs:"費用"},
  ko:{profit:"이익",revenue:"수익",costs:"비용"},
  he:{profit:"רווח",revenue:"הכנסה",costs:"עלות"},
  el:{profit:"κέρδος",revenue:"έσοδα",costs:"κόστος"}
};
test("one canonical program round-trips byte-exactly across built-in and arbitrary profiles",()=>{
  for(const schema of [undefined,nativeGraphSchema]){
    const baseline=compileNative(source,{schema});
    for(const [locale,aliases] of Object.entries(locales)){
      const projected=projectNativeSource(source,{locale,aliases});
      assert.ok(projected.source.includes(aliases.profit));
      assert.ok(projected.source.includes('// 函数 функция'));
      assert.ok(projected.source.includes('"مرحبا \\"你好\\""'));
      const decoded=compileNativeSourceView(projected.source,{...nativeSourceViewProfile(projected),schema});
      assert.equal(decoded.source,source,locale);
      assert.equal(decoded.program.semanticHash,baseline.semanticHash,locale);
      assert.equal(runNativeProgram(decoded.program,"profit",{revenue:110,costs:40}),70n);
    }
  }
});
test("locale preferences, manual override, and custom vocabulary",()=>{
  assert.equal(nativeSourceLocale({preferredLocales:["zh-hans-cn"],systemLocale:"ru"}),"zh-Hans-CN");
  assert.equal(nativeSourceLocale({locale:"ar",preferredLocales:["zh"],systemLocale:"ru"}),"ar");
  assert.equal(nativeSourceLocale({locale:"auto",systemLocale:"ru-RU"}),"ru-RU");
  assert.ok(nativeSourceLocales().includes("hi"));
  const projected=projectNativeSource("fn f(x:int)->int=x+1;",{locale:"el",vocabulary:{fn:"συνάρτηση",int:"ακέραιος"},aliases:{f:"αύξηση",x:"αριθμός"}});
  assert.equal(projected.source,"συνάρτηση αύξηση(αριθμός:ακέραιος)->ακέραιος=αριθμός+1;");
  assert.equal(canonicalizeNativeSourceView(projected.source,nativeSourceViewProfile(projected)).source,"fn f(x:int)->int=x+1;");
});
test("new Unicode names persist across language switches, NFC and supplementary scripts",()=>{
  const localized="функция сумма(é:целое,𐐀:целое)->целое=e\u0301+𐐀;";
  const imported=compileNativeSourceView(localized,{locale:"ru"});
  const [name]=imported.program.functions.map(f=>f.name);
  assert.equal(Object.keys(imported.authoredNames).length,3);
  assert.equal(runNativeProgram(imported.program,name,Object.fromEntries(imported.program.functions[0].parameters.map((p,i)=>[p.name,3+i]))),7n);
  const switched=projectNativeSource(imported.source,{locale:"zh",authoredNames:imported.authoredNames});
  assert.match(switched.source,/^函数 сумма\(/u);
  const compiled=compileNativeSourceView(switched.source,nativeSourceViewProfile(switched));
  assert.equal(compiled.program.semanticHash,imported.program.semanticHash);
  assert.equal(compiled.source,imported.source);
  const english=projectNativeSource(imported.source,{locale:"en",authoredNames:imported.authoredNames});
  assert.match(english.source,/^fn сумма\(/u);
});
test("new Unicode IDs cannot capture occupied canonical IDs, including a later token",()=>{
  const reserved="gs_unicode_3b1";
  const a=canonicalizeNativeSourceView("fn α(x:int)->int=x; fn "+reserved+"(x:int)->int=x+1;",{locale:"en"});
  assert.equal(a.authoredNames[reserved+"_"],"α");
  const b=canonicalizeNativeSourceView("fn α(x:int)->int=x;",{locale:"en",occupied:[reserved]});
  assert.equal(b.authoredNames[reserved+"_"],"α");
  assert.throws(()=>projectNativeSource("fn f(g:int)->int=g;",{locale:"en",aliases:{f:"g"}}),/alias conflicts/);
  assert.throws(()=>projectNativeSource("fn f(g:int)->int=g;",{locale:"en",aliases:{f:"α",g:"α"}}),/ambiguous alias/);
});
test("token coordinates, dotted names, comments, and invalid lexical input",()=>{
  const text='fn read(value:record(a:int))->int=value.a; // α\n';
  const v=projectNativeSource(text,{locale:"ru",aliases:{read:"читать",value:"данные",a:"поле"}});
  assert.match(v.source,/данные\.поле/);
  for(const span of v.spans){
    assert.ok(span.inputStart<=span.inputEnd&&span.outputStart<=span.outputEnd);
    assert.ok(span.inputEnd<=text.length&&span.outputEnd<=v.source.length);
  }
  assert.equal(canonicalizeNativeSourceView(v.source,nativeSourceViewProfile(v)).source,text);
  assert.throws(()=>canonicalizeNativeSourceView("fn \u0301(x:int)->int=x;",{locale:"en"}),/invalid identifier/);
  assert.throws(()=>canonicalizeNativeSourceView("fn x\u202e(y:int)->int=y;",{locale:"en"}),/unexpected character/);
  assert.throws(()=>canonicalizeNativeSourceView('fn f()->text="\\ué000";',{locale:"en"}),/invalid text literal/);
});
test("localized export and delta use ordinary revision-pinned semantic verification",async()=>{
  const initial="fn profit(revenue:int,costs:int)->int ensures result>=revenue-costs = revenue-costs;";
  const session=await createNativeEditSession({source:initial});
  try{
    const canonical=await session.export({expectedRevision:0,format:"source"});
    const localized=await session.export({expectedRevision:0,format:"source",sourceView:{locale:"ru",aliases:locales.ru,includeSpans:true}});
    assert.equal(localized.semanticHash,canonical.semanticHash);
    assert.ok(localized.sourceSpans.length>0);
    const request={expectedRevision:0,source:"прибыль = доход-расходы+1;",sourceView:localized.sourceView,intendedChanges:["profit"]};
    const preview=await session.preview(request);
    assert.equal(preview.status,"proven");
    assert.equal(preview.sourceView.locale,"ru");
    assert.equal((await session.status()).revision,0);
    const accepted=await session.accept({expectedRevision:0,id:preview.id});
    assert.equal(accepted.revision,1);
    assert.equal((await session.run({expectedRevision:1,function:"profit",arguments:{revenue:110,costs:40}})).value,"71");
    const zh=await session.export({expectedRevision:1,format:"source",sourceView:{locale:"zh",aliases:locales.zh}});
    const edited=compileNativeSourceView(zh.source,zh.sourceView);
    assert.equal(edited.program.semanticHash,zh.semanticHash);
    assert.ok(nativeProgramSourceNames(edited.program).includes("profit"));
  }finally{await session.close();}
});


test("separate declaration scopes may reuse a human name without changing either symbol",()=>{
  const input="fn net(amount:int)->int ensures result>=amount=amount; fn tax(value:int)->int ensures result>=value=value;";
  const options={locale:"ru",aliases:{net:"чистая",tax:"налог"},
    scopeAliases:{net:{amount:"сумма"},tax:{value:"сумма"}}};
  const view=projectNativeSource(input,options);
  assert.match(view.source,/чистая\(сумма:целое\)/u);
  assert.match(view.source,/налог\(сумма:целое\)/u);
  const imported=compileNativeSourceView(view.source,nativeSourceViewProfile(view));
  assert.equal(imported.source,input);
  assert.equal(imported.program.semanticHash,compileNative(input).semanticHash);
  assert.throws(()=>projectNativeSource("fn f(a:int,b:int)->int=a+b;",{
    locale:"ru",scopeAliases:{f:{a:"сумма",b:"сумма"}}
  }),/ambiguous alias/);
  assert.throws(()=>projectNativeSource("fn f(a:int,b:int)->int=a+b;",{
    locale:"en",scopeAliases:{f:{a:"b"}}
  }),/alias conflicts/);
  const nested="fn f(x:int)->int = let a=x+1 in a+a;";
  const scoped=projectNativeSource(nested,{locale:"ru",scopeAliases:{f:{a:"временная",x:"число"}}});
  assert.equal(compileNativeSourceView(scoped.source,nativeSourceViewProfile(scoped)).source,nested);
});

test("locale catalogs negotiate scripts, regions, private tags and explicit overrides",()=>{
  const options={profiles:{
    fr:{vocabulary:{fn:"fonction",int:"entier"},aliases:{f:"calcul"}},
    "fr-CA":{aliases:{f:"calculer"},scopeAliases:{f:{x:"montant"}}},
    "x-gs-demo":{vocabulary:{fn:"कार्य",int:"पूर्णांक"},aliases:{f:"योग"}}
  }};
  assert.equal(nativeSourceLocale({...options,preferredLocales:["zz-ZZ","fr-CA"],systemLocale:"en"}),"fr-CA");
  const input="fn f(x:int)->int=x+1;";
  const canadian=projectNativeSource(input,{...options,preferredLocales:["fr-CA"],systemLocale:"en"});
  assert.equal(canadian.source,"fonction calculer(montant:entier)->entier=montant+1;");
  const hant=projectNativeSource(input,{locale:"zh-TW"});
  assert.match(hant.source,/^函數 f\(x:整數\)/u);
  assert.match(projectNativeSource(input,{locale:"zh-CN"}).source,/^函数 f\(x:整数\)/u);
  assert.match(projectNativeSource(input,{...options,locale:"x-GS-DEMO"}).source,/^कार्य योग/u);
  const switched=switchNativeSourceView(canadian.source,nativeSourceViewProfile(canadian),{locale:"ru"});
  assert.equal(compileNativeSourceView(switched.source,nativeSourceViewProfile(switched)).source,input);
  const authored=canonicalizeNativeSourceView("fn 例(数:int)->int=数+1;",{locale:"en"});
  const jp=projectNativeSource(authored.source,{locale:"ja",authoredNames:authored.authoredNames});
  const next=switchNativeSourceView(jp.source,nativeSourceViewProfile(jp),{locale:"ar"});
  assert.equal(compileNativeSourceView(next.source,nativeSourceViewProfile(next)).source,authored.source);
});

test("localized context and multi-function edit remain revision-pinned and do not mix scopes",async()=>{
  const source="fn net(amount:int)->int ensures result>=amount=amount; fn tax(value:int)->int ensures result>=value=value;";
  const profile={locale:"ru",aliases:{net:"чистая",tax:"налог"},
    scopeAliases:{net:{amount:"сумма"},tax:{value:"сумма"}}};
  const directory=mkdtempSync(join(tmpdir(),"gs-source-view-")),store=openNativeStore(join(directory,"project"));
  let session;
  try{
    store.initialize(compileNative(source,{schema:nativeGraphSchema}));
    session=await createNativeEditSession({store});
    const context=await session.context({expectedRevision:0,names:["net","tax"],sourceView:{...profile,includeSpans:true}});
    assert.equal(context.transport,"source");
    assert.match(context.source,/функция чистая\(сумма:целое\)/u);
    assert.match(context.source,/функция налог\(сумма:целое\)/u);
    assert.ok(context.sourceSpans.length>0);
    assert.equal(compileNativeSourceView(context.source,{...context.sourceView,schema:context.programSchema}).program.semanticHash,context.semanticHash);
    const p=await session.preview({expectedRevision:0,source:"чистая=сумма+1; налог=сумма+2;",
      sourceView:context.sourceView,intendedChanges:["net","tax"]});
    assert.equal(p.status,"proven");
    assert.deepEqual(p.editedFunctions,["net","tax"]);
    assert.equal((await session.accept({expectedRevision:0,id:p.id})).revision,1);
    assert.equal((await session.run({expectedRevision:1,function:"net",arguments:{amount:5}})).value,"6");
    assert.equal((await session.run({expectedRevision:1,function:"tax",arguments:{value:5}})).value,"7");
    const historical=await session.context({expectedRevision:1,revision:0,names:["net"],sourceView:profile});
    assert.equal(historical.semanticHash,context.semanticHash);
  }finally{if(session)await session.close();else store.close();rmSync(directory,{recursive:true,force:true});}
});

test("GS-owned Unicode 17 classifier matches all scalar values and a pinned data fingerprint",()=>{
  const classes=new Uint8Array(0x110000),start=/^\p{XID_Start}$/u,cont=/^\p{XID_Continue}$/u;
  for(let cp=0;cp<classes.length;cp++){
    const value=nativeUnicodeIdentifierClass(cp);classes[cp]=value;
    if(process.versions.unicode==="17.0"){
      const char=String.fromCodePoint(cp),expected=cp===95||start.test(char)?2:cont.test(char)?1:0;
      if(value!==expected)assert.fail("Unicode class differs at U+"+cp.toString(16));
    }
  }
  assert.equal(createHash("sha256").update(classes).digest("hex"),"185975f0db7d1397618ac043b1cc27b57af378a882712bff08a5143cf8734b4e");
  assert.equal(nativeUnicodeIdentifierClass(-1),0);
  assert.equal(nativeUnicodeIdentifierClass(0x110000),0);
});

test("batch projections reuse the common namespace and preserve incomplete declaration boundaries",async()=>{
  const {projectNativeSourcePieces}=await import("../src/native-source-view.mjs");
  const pieces=["// separate header\nfn net(amount:int)->int", "", "fn tax(value:int)->int", "// comment\nfn total(a:int,b:int)->int=a+b;"];
  const profile={locale:"ru",aliases:{net:"чистая",tax:"налог",total:"итог"},
    scopeAliases:{net:{amount:"сумма"},tax:{value:"сумма"},total:{a:"левый",b:"правый"}}};
  const views=pieces.map(piece=>projectNativeSource(piece,profile)),batch=projectNativeSourcePieces(pieces,profile);
  assert.equal(batch.source,views.map(v=>v.source).join("\n\n"));
  let inputOffset=0,outputOffset=0;
  const expected=[];
  for(const [i,v] of views.entries()){
    for(const span of v.spans)expected.push({inputStart:span.inputStart+inputOffset,inputEnd:span.inputEnd+inputOffset,
      outputStart:span.outputStart+outputOffset,outputEnd:span.outputEnd+outputOffset});
    inputOffset+=pieces[i].length+2;outputOffset+=v.source.length+2;
  }
  assert.deepEqual(batch.spans,expected);
  assert.deepEqual(batch.occupied,[...new Set(views.flatMap(v=>v.occupied))].sort());
  assert.match(batch.source,/функция чистая\(сумма:целое\)/u);
  assert.match(batch.source,/функция налог\(сумма:целое\)/u);
  // Simultaneous scope overrides may permute global labels, but cannot
  // capture a different global identity that is not itself shadowed.
  const s="fn f(a:int,b:int)->int=a-b;";
  const swap=projectNativeSource(s,{locale:"en",aliases:{a:"left",b:"right"},scopeAliases:{f:{a:"right",b:"left"}}});
  assert.equal(canonicalizeNativeSourceView(swap.source,nativeSourceViewProfile(swap)).source,s);
  assert.throws(()=>projectNativeSource(s,{locale:"en",aliases:{a:"left",b:"right"},scopeAliases:{f:{a:"right"}}}),/ambiguous alias/);
  const newName=canonicalizeNativeSourceView("функция f(новый:целое)->целое=новый; функция g(новый:целое)->целое=новый;",{locale:"ru",scopeAliases:{f:{local:"местный"},g:{local:"местный"}}});
  assert.equal(Object.values(newName.authoredNames).filter(v=>v==="новый").length,1);
});

test("selected typed source context transfers only relevant profile entries",async()=>{
  const {traceNativeSourceBindings}=await import("../src/native-language.mjs");
  const source="fn calc(a:record(value:int))->int ensures result==a.value=a.value; fn sum(x:record(value:int))->int requires x.value>=0 ensures result>=0=calc(x);";
  const program=compileNative(source,{schema:nativeGraphSchema});
  const member=traceNativeSourceBindings(source,{schema:nativeGraphSchema}).bindings.find(b=>b.ownerType);
  const profile={locale:"ru",aliases:{sum:"итог",calc:"расчет",...Object.fromEntries(Array.from({length:500},(_,i)=>["unused_"+i,"имя_"+i]))},
    bindingAliases:{"sum:parameter:0":{name:"x",label:"вход"},"calc:parameter:0":{name:"a",label:"аргумент"}},
    modelAliases:{[member.id]:{name:"value",label:"сумма"}}};
  const directory=mkdtempSync(join(tmpdir(),"gs-typed-context-")),store=openNativeStore(join(directory,"project"));
  let session;
  try{
    store.initialize(program);session=await createNativeEditSession({store});
    for(const mode of ["signatures","contracts","implementation"]){
      const selected=await session.context({expectedRevision:0,names:["sum"],mode,sourceView:profile});
      assert.equal(selected.transport,"source");assert.equal(selected.sourceViewScope,"selection");
      assert.match(selected.source,/функция итог\(вход:запись\(сумма:целое\)\)/u);
      assert.equal(selected.bindingLabelsProjected,true);assert.equal(selected.modelLabelsProjected,true);
      assert.ok(!Object.hasOwn(selected.sourceView.aliases,"unused_0"));
      assert.ok(!Object.hasOwn(selected.sourceView.bindingAliases,"calc:parameter:0"));
      assert.equal(selected.sourceSignatureReads,mode==="implementation"?1:0);
      if(mode==="signatures")assert.equal(selected.selection.expressionObjects,0);
      if(mode==="implementation")assert.match(selected.source,/расчет\(вход\)/u);
    }
    const options={expectedRevision:0,names:["sum"],mode:"implementation"};
    const selected=await session.context({...options,sourceView:profile});
    const full=await session.context({...options,sourceView:{...profile,profileMode:"full"}});
    assert.equal(full.sourceViewScope,"full");
    assert.equal(full.sourceView.aliases.unused_499,"имя_499");
    assert.equal(full.source,selected.source);
    assert.ok(full.selection.sourceWireBytes>selected.selection.sourceWireBytes*10);
    console.log("GS_CONTEXT_PROFILE "+JSON.stringify({fullBytes:full.selection.sourceWireBytes,selectedBytes:selected.selection.sourceWireBytes,signatureReads:selected.sourceSignatureReads}));
    const preview=await session.preview({expectedRevision:0,source:"итог=расчет(вход)+1;",sourceView:selected.sourceView,intendedChanges:["sum"]});
    assert.equal(preview.status,"proven");
    assert.equal((await session.accept({expectedRevision:0,id:preview.id})).revision,1);
  }finally{if(session)await session.close();else store.close();rmSync(directory,{recursive:true,force:true});}
});

test("binding identities remain stable across body and contract order; legacy labels migrate",async()=>{
  const {traceNativeSourceBindings,traceNativeContextDeclaration}=await import("../src/native-language.mjs");
  const header="fn f(a:int)->int";
  const pre=" requires (let x=a in x>=0)",post=" ensures (let x=result in x>=a)",body=" = let x=a in x+1";
  const first=header+pre+post+body+";",second=header+pre+body+post+";";
  const a=traceNativeSourceBindings(first),b=traceNativeSourceBindings(second);
  assert.equal(a.program.semanticHash,b.program.semanticHash);
  const ids=trace=>trace.bindings.filter(v=>v.kind==="let").map(v=>v.id).sort();
  assert.deepEqual(ids(a),ids(b));
  assert.deepEqual(ids(a),["f:let:body:x:0","f:let:ensures_0:x:0","f:let:requires_0:x:0"]);
  const fragment=traceNativeContextDeclaration(header+pre+post,{...a.program.functions[0],mode:"contracts"},()=>undefined);
  assert.deepEqual(ids(fragment),["f:let:ensures_0:x:0","f:let:requires_0:x:0"]);
  const old={locale:"ru",bindingAliases:{"f:let:x:0":{name:"x",label:"первое"},
    "f:let:x:1":{name:"x",label:"условие"},"f:let:x:2":{name:"x",label:"значение"}}};
  const projected=projectNativeSource(first,old),profile=nativeSourceViewProfile(projected);
  assert.deepEqual(Object.keys(profile.bindingAliases).sort(),ids(a));
  assert.equal(profile.bindingAliases["f:let:ensures_0:x:0"].label,"условие");
  const reordered=projectNativeSource(second,profile);
  assert.match(reordered.source,/значение=a/u);assert.match(reordered.source,/условие=результат/u);
  assert.equal(canonicalizeNativeSourceView(reordered.source,nativeSourceViewProfile(reordered)).source,second);
});

test("GS sparse edit tape agrees with direct source construction and offset mapping",async()=>{
  const {nativeFunctions:k}=await import("../scripts/legacy-archive/generated/native-source-view.mjs");
  const {nativeSequenceValue}=await import("../src/native-values.mjs");
  const chars=["a","Z"," ","\n","и","中","𐐀","😀","\ud800"];
  let seed=20261215;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let trial=0;trial<600;trial++){
    const input=Array.from({length:random(100)},()=>chars[random(chars.length)]).join("");
    const ranges=[],values=[],spans=[],parts=[];
    let cursor=0,out=0;
    for(let count=random(15);count>0&&cursor<input.length;count--){
      const start=cursor+random(input.length-cursor+1),end=start+random(input.length-start+1);
      const value=Array.from({length:random(7)},()=>chars[random(chars.length)]).join("");
      const gap=input.slice(cursor,start);
      parts.push(gap,value);out+=gap.length;
      ranges.push(BigInt(start),BigInt(end));values.push(value);
      spans.push({inputStart:start,inputEnd:end,outputStart:out,outputEnd:out+value.length});
      out+=value.length;cursor=end;
    }
    parts.push(input.slice(cursor));
    const expected=parts.join("");
    assert.equal(k.source_view_splice(input,ranges,nativeSequenceValue("seq(text)",values)),expected);
    const index=spans.flatMap(s=>[s.inputStart,s.inputEnd,s.outputStart,s.outputEnd].map(BigInt));
    for(const offset of [0,expected.length,random(expected.length+1),random(expected.length+1),expected.length+3]){
      const last=spans.findLast(s=>s.outputStart<=offset);
      const mapped=last?(offset<last.outputEnd?last.inputStart:offset+last.inputEnd-last.outputEnd):offset;
      assert.equal(Number(k.source_view_original_offset(index,BigInt(spans.length),BigInt(offset),BigInt(input.length))),
        Math.min(input.length,Math.max(0,mapped)));
    }
  }
});
test("diagnostics retain exact offsets in untouched tokens and map substitutions back to source",async()=>{
  const {remapNativeSourceError}=await import("../src/native-source-view.mjs");
  const original='// comment\nfn value(x:int)->text="a😀b"; // trailing';
  const localized=projectNativeSource(original,{locale:"ru",aliases:{value:"𐐀имя",x:"число"}});
  for(const token of ["// comment",'"a😀b"',"// trailing"]){
    for(let i=0;i<token.length;i++){
      const at=localized.source.indexOf(token)+i,expected=original.indexOf(token)+i;
      const error=new Error("diagnostic at offset "+at),mapped=remapNativeSourceError(error,localized,original.length);
      assert.equal(mapped.message,"diagnostic at offset "+expected);
      assert.equal(mapped.cause,error);
    }
  }
  const at=localized.source.indexOf("𐐀имя");
  assert.equal(remapNativeSourceError(new Error("diagnostic at offset "+(at+2)),localized,original.length).message,
    "diagnostic at offset "+original.indexOf("value"));
  const reverse=canonicalizeNativeSourceView(localized.source,nativeSourceViewProfile(localized));
  assert.equal(reverse.source,original);
  assert.equal(remapNativeSourceError(new Error("diagnostic at offset "+(original.indexOf('"a😀b"')+3)),reverse,localized.source.length).message,
    "diagnostic at offset "+(localized.source.indexOf('"a😀b"')+3));
});

test("GS dictionary arena matches ordered layer resolution and authored fallback semantics",async()=>{
  const {resolveNativeSourceDictionary:resolve}=await import("../src/native-source-dictionary.mjs");
  const reference=(explicit,authored)=>{
    const explicitWords=new Map(explicit),words=new Map(explicitWords),reverse=new Map();
    let orderSensitive=false;
    for(const [key,label] of words){
      if(reverse.has(label))throw Error("ambiguous alias");
      reverse.set(label,key);
    }
    for(const [key,label] of authored){
      if(words.has(key))continue;
      if(reverse.has(label)){
        if(!explicitWords.has(reverse.get(label)))orderSensitive=true;
        continue;
      }
      words.set(key,label);reverse.set(label,key);
    }
    return {explicitWords,words,reverse,orderSensitive};
  };
  let seed=20261215;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  const compare=(explicit,authored)=>{
    let expected;
    try{expected=reference(explicit,authored);}
    catch{assert.throws(()=>resolve(explicit,authored),/ambiguous alias/);return;}
    const actual=resolve(explicit,authored);
    assert.deepEqual(actual,expected);
    assert.deepEqual([...actual.words],[...expected.words]);
  };
  for(let i=0;i<3000;i++){
    const explicit=Array.from({length:random(50)},()=>["k"+random(40),"v"+random(40)]);
    const authored=[...new Map(Array.from({length:random(40)},()=>["k"+random(50),"v"+random(50)]))];
    compare(explicit,authored);
  }
  // A larger-than-one-page arena, followed by reuse of the small arena.
  const large=Array.from({length:10000},(_,i)=>["name_"+i,"имя_"+i]);
  compare(large,Array.from({length:10000},(_,i)=>["fallback_"+i,i%4===0?"имя_"+i:"слово_"+i]));
  compare([],[]);compare([["k","v"]],[["fallback","v"]]);
  compare([["k","v"],["k","w"]],[["a","z"],["b","z"]]);
});
test("shared exact dictionary does not conceal order-sensitive authored fallbacks",()=>{
  const source="fn f(a:int,b:int)->int=a+b;";
  assert.throws(()=>projectNativeSource(source,{locale:"en",authoredNames:{b:"α",a:"α"}}),/round-trip differs/);
  const view=projectNativeSource(source,{locale:"en",authoredNames:{a:"α",b:"α"}});
  const profile=JSON.parse(JSON.stringify(nativeSourceViewProfile(view)));
  assert.equal(canonicalizeNativeSourceView(view.source,profile).source,source);
});
test("GS owns the finite vocabulary and locale preference decisions",async()=>{
  const {nativeFunctions:k}=await import("../scripts/legacy-archive/generated/native-source-view.mjs");
  const rows=k.source_view_builtin_vocabulary().values;
  assert.equal(rows.length,360);
  const dictionary=new Map();
  for(let i=0;i<rows.length;i+=3){
    const [locale,name,label]=rows.slice(i,i+3);
    if(!dictionary.has(locale))dictionary.set(locale,{});
    dictionary.get(locale)[name]=label;
  }
  for(const [locale,aliases] of dictionary){
    const source="fn f(a:int)->int=a;";
    const view=projectNativeSource(source,{locale});
    assert.deepEqual(view.aliases,aliases);
    assert.equal(canonicalizeNativeSourceView(view.source,JSON.parse(JSON.stringify(nativeSourceViewProfile(view)))).source,source);
  }
  for(let mask=0;mask<256;mask++){
    const flags=Array.from({length:8},(_,i)=>BigInt((mask>>i)&1));
    assert.equal(Number(k.source_view_preference(flags)),Math.max(0,flags.findIndex(Boolean)));
  }
});

test("sparse coordinate receipts restore the complete token ABI on demand",async()=>{
  const {cloneNativeSourceView,remapNativeSourceError}=await import("../src/native-source-view.mjs");
  const {createNativeSourceDocument}=await import("../src/native-source-editor.mjs");
  const input='// 𐐀😀\nfn f(x:int)->text="a😀b"; fn g(y:int)->int=y+1;';
  for(const options of [{locale:"en"},{locale:"ru",aliases:{f:"имя",g:"𐐀a"}},{locale:"zh-Hant"}]){
    const full=projectNativeSource(input,options),sparse=projectNativeSource(input,{...options,includeSpans:false});
    assert.equal(sparse.source,full.source);
    const changed=full.spans.filter(s=>input.slice(s.inputStart,s.inputEnd)!==full.source.slice(s.outputStart,s.outputEnd));
    assert.deepEqual(sparse.spans,changed);
    assert.deepEqual(cloneNativeSourceView(sparse,{fullSource:input}),full);
    for(let offset=0;offset<=full.source.length;offset++){
      const error=new Error("diagnostic at offset "+offset);
      assert.equal(remapNativeSourceError(error,sparse,input.length).message,remapNativeSourceError(error,full,input.length).message);
    }
    const document=createNativeSourceDocument(input,options),draft=document.draftSource();
    const inverse=canonicalizeNativeSourceView(draft,nativeSourceViewProfile(full));
    assert.deepEqual(document.canonicalDraft(),inverse);
    assert.deepEqual(document.canonicalDraft(draft,{includeSpans:false}).spans,
      inverse.spans.filter(s=>draft.slice(s.inputStart,s.inputEnd)!==input.slice(s.outputStart,s.outputEnd)));
  }
});
