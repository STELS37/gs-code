import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {diagnoseNativeSource,autoFixNativeSource,validContinuationsAt,offsetToLocation,summarizeNativeSource} from "../src/native-diagnostics.mjs";
import {readFileSync} from "node:fs";
import {compileNative,runNative} from "../src/native-language.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";

const cliPath=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
const mcpEntry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const walletFile=fileURLToPath(new URL("../examples/native-wallet.gs",import.meta.url));

test("offsetToLocation maps multi-line offsets to exact 1-based line, column and caret",()=>{
  const src="fn a(x:int)->int=x+1;\nfn b(y:string)->int=y;\n";
  const idx=src.indexOf("string");
  const loc=offsetToLocation(src,idx);
  assert.equal(loc.line,2);
  assert.equal(loc.column,8);
  assert.equal(loc.excerpt,"fn b(y:string)->int=y;");
  assert.equal(loc.caret,"       ^");
});

test("diagnoseNativeSource classifies type aliases, idioms, dialect syntax and typos with valid continuations",async()=>{
  // 1. Unknown type alias (string -> text)
  const r1=await diagnoseNativeSource("fn greet(s:string)->int=text_len(s);");
  assert.equal(r1.ok,false);
  assert.equal(r1.diagnostics[0].code,"unknown_type");
  assert.equal(r1.diagnostics[0].suggestions[0].name,"text");
  assert.ok(r1.diagnostics[0].continuations.types.includes("text"));

  // 2. Foreign idiom len(s)
  const r2=await diagnoseNativeSource("fn size_of(s:text)->int=len(s);");
  assert.equal(r2.ok,false);
  assert.equal(r2.diagnostics[0].code,"unknown_symbol");
  assert.ok(r2.diagnostics[0].suggestions.some(s=>s.name==="text_len"));
  assert.ok(r2.diagnostics[0].continuations.variables.some(v=>v.name==="s"&&v.type==="text"));

  // 3. Dialect syntax: return keyword
  const r3=await diagnoseNativeSource("fn inc(x:int)->int = return x + 1;");
  assert.equal(r3.ok,false);
  assert.equal(r3.diagnostics[0].code,"dialect_syntax");
  assert.match(r3.diagnostics[0].hint,/return/);

  // 4. Misspelled parameter name ranked by edit distance
  const r4=await diagnoseNativeSource("fn fee(amount:int)->int = amout + 1;");
  assert.equal(r4.ok,false);
  assert.equal(r4.diagnostics[0].code,"unknown_symbol");
  assert.equal(r4.diagnostics[0].suggestions[0].name,"amount");

  // 5. Missing semicolon
  const r5=await diagnoseNativeSource("fn answer()->int = 42");
  assert.equal(r5.ok,false);
  assert.equal(r5.diagnostics[0].code,"missing_semicolon");
});

test("autoFixNativeSource deterministically normalizes unambiguous cross-language idioms and preserves semantics",()=>{
  const cases=[
    {
      name:"TS/JS types, strict equality, return, and missing semicolon",
      input:"function is_upper(c:number)->boolean => return c >= 65 && c <= 90 && c !== 0",
      fn:"is_upper",
      args:{c:65},
      expected:true
    },
    {
      name:"if/else to ternary with type-directed len(s) -> text_len(s)",
      input:"fn non_empty(s:string)->bool = if (len(s) > 0) true else false;",
      fn:"non_empty",
      args:{s:"hello"},
      expected:true
    },
    {
      name:"type-directed len(xs) -> ints_len(xs)",
      input:"fn count_items(xs:ints)->int = len(xs);",
      fn:"count_items",
      args:{xs:[1,2,3]},
      expected:3n
    },
    {
      name:"Python def + str + int alias with string literal containing === untouched",
      input:'def tag_eq(s:str)->bool = s === "===";',
      fn:"tag_eq",
      args:{s:"==="},
      expected:true
    }
  ];
  for(const c of cases){
    const fixed=autoFixNativeSource(c.input);
    assert.equal(fixed.ok,true,`${c.name}: expected ok, got ${fixed.error?.message}`);
    assert.ok(fixed.fixes.length>=1,`${c.name}: expected recorded fixes`);
    assert.equal(compileNative(fixed.source).semanticHash,fixed.semanticHash);
    assert.equal(runNative(fixed.source,c.fn,c.args),c.expected,c.name);
  }
});

test("autoFixNativeSource never silently invents semantics for truly unknown/ambiguous identifiers",()=>{
  const res=autoFixNativeSource("fn f(x:int)->int = mysterious_fn(x);");
  assert.equal(res.ok,false);
  assert.equal(res.fixes.length,0);
});

test("validContinuationsAt derives scope- and type-directed continuations at arbitrary cursor offsets",()=>{
  const src="fn base(x:int)->int = x + 1;\nfn next(s:text, n:int)->int = ";
  const cont=validContinuationsAt(src,src.length,"int");
  assert.equal(cont.zone,"body");
  assert.equal(cont.enclosingFunction,"next");
  assert.ok(cont.variables.some(v=>v.name==="n"&&v.type==="int"));
  assert.ok(!cont.variables.some(v=>v.name==="s"),"expectedType=int should filter out text variable");
  assert.ok(cont.callables.some(c=>c.name==="base"));
  assert.ok(cont.callables.some(c=>c.name==="text_len"));
});

test("positional repair handles off-by-one integer literals and inverted boolean guards with full verification",async()=>{
  // Off-by-one constant bug: ascii_lower boundary c>=64 instead of c>=65
  const offByOne=compileNative("fn shift_upper(c:int)->int ensures true = c>=64 && c<=90 ? c+32 : c;");
  const s1=await createNativeEditSession({program:offByOne,solver:"native",proofSpace:false});
  try{
    const repaired=await s1.repair({
      expectedRevision:0,
      goals:["shift_upper = c>=65 && c<=90 ? c+32 : c"],
      brief:false
    });
    assert.equal(repaired.status,"solution");
    assert.equal(repaired.preview.status,"proven");
    assert.equal(repaired.preview.taskGoals.status,"proven");
  }finally{await s1.close();}

  // Inverted boolean guard bug: !confirmed instead of confirmed
  const inverted=compileNative("fn allow(confirmed:bool, bid:int)->bool ensures true = !confirmed || bid>0;");
  const s2=await createNativeEditSession({program:inverted,solver:"native",proofSpace:false});
  try{
    const repaired=await s2.repair({
      expectedRevision:0,
      goals:["allow = confirmed || bid>0"],
      brief:false
    });
    assert.equal(repaired.status,"solution");
    assert.equal(repaired.preview.status,"proven");
    assert.equal(repaired.preview.taskGoals.status,"proven");
  }finally{await s2.close();}
});

test("diagnoseNativeSource --verify --repair synthesizes a contract-verified fix end-to-end",async()=>{
  const buggy="fn nonneg(x:int)->int requires x>=0 ensures result>=1 = x;";
  const res=await diagnoseNativeSource(buggy,{verify:true,repair:true,solver:"native"});
  assert.equal(res.ok,false);
  assert.equal(res.diagnostics[0].code,"contract_violation");
  assert.ok(res.diagnostics[0].counterexample,"must include concrete counterexample");
  assert.equal(res.repair.status,"repaired");
  assert.equal(runNative(res.repair.source,"nonneg",{x:0}),1n);
  // Re-diagnosing the repaired source must pass verification cleanly
  const check=await diagnoseNativeSource(res.repair.source,{verify:true,solver:"native"});
  assert.equal(check.ok,true);
  assert.equal(check.verification.status,"proven");
});

test("CLI native-diagnose works over stdin with --autofix and --verify without MCP",()=>{
  const raw=execFileSync(process.execPath,[cliPath,"native-diagnose","-","--autofix","--verify"],{
    input:"function abs_val(x:number)->integer ensures result>=0 => return if (x < 0) -x else x",
    encoding:"utf8"
  });
  const parsed=JSON.parse(raw);
  assert.equal(parsed.schema,"gs-code/native-diagnostics-v1");
  assert.equal(parsed.ok,true);
  assert.equal(parsed.verification.status,"proven");
  assert.ok(parsed.autoFix.applied.length>=4);
});

test("record field dot-completion and unknown_field typo ranking work accurately",async()=>{
  const partial="fn fee(tx:record(amount:int, fee_bps:int, memo:text))->int = tx.";
  const cont=validContinuationsAt(partial,partial.length,"int");
  assert.equal(cont.zone,"field-access");
  assert.equal(cont.receiver.name,"tx");
  assert.deepEqual(cont.fields.map(f=>f.name),["amount","fee_bps"]);

  const badField="fn fee(tx:record(amount:int, fee_bps:int, memo:text))->int = tx.amout;";
  const diag=await diagnoseNativeSource(badField);
  assert.equal(diag.ok,false);
  assert.equal(diag.diagnostics[0].code,"unknown_field");
  assert.equal(diag.diagnostics[0].suggestions[0].name,"amount");
});

test("nested let bindings infer types for validContinuationsAt",()=>{
  const src="fn calc(x:int, s:text)->int = let n = text_len(s) in let flag = true in ";
  const cont=validContinuationsAt(src,src.length,"int");
  assert.equal(cont.zone,"body");
  assert.ok(cont.variables.some(v=>v.name==="n"&&v.type==="int"));
  assert.ok(!cont.variables.some(v=>v.name==="flag"),"bool let-binding must be filtered when expectedType=int");
});

test("multi-declaration error recovery reports all failing functions in one pass",async()=>{
  const multi=[
    "fn ok1(x:int)->int = x + 1;",
    "fn bad1(s:string)->int = text_len(s);",
    "fn ok2(x:int)->int = ok1(x) * 2;",
    "fn bad2(amount:int)->int = amout + ok2(amount);",
    "fn bad3(tx:record(id:text, val:int))->int = tx.vl;"
  ].join("\n");
  const res=await diagnoseNativeSource(multi);
  assert.equal(res.ok,false);
  assert.equal(res.partialSummary.totalDeclarations,5);
  assert.equal(res.partialSummary.compiledDeclarations,2);
  assert.equal(res.partialSummary.failedDeclarations,3);
  assert.equal(res.diagnostics.length,3);
  assert.equal(res.diagnostics[0].code,"unknown_type");
  assert.equal(res.diagnostics[0].location.line,2);
  assert.equal(res.diagnostics[1].code,"unknown_symbol");
  assert.equal(res.diagnostics[1].location.line,4);
  assert.equal(res.diagnostics[1].suggestions[0].name,"amount");
  assert.equal(res.diagnostics[2].code,"unknown_field");
  assert.equal(res.diagnostics[2].location.line,5);
  assert.equal(res.diagnostics[2].suggestions[0].name,"val");
});

test("typed hole synthesis compiles and proves contract-defined functions",async()=>{
  const withContract="fn clamp(x:int, lo:int, hi:int)->int requires lo<=hi ensures result>=lo && result<=hi = ???;";
  const res=await diagnoseNativeSource(withContract,{autoFix:true,verify:true,solver:"native"});
  assert.equal(res.ok,true);
  assert.equal(res.verification.status,"proven");
  assert.equal(res.autoFix.applied[0].kind,"hole-synthesis");

  const withoutContract="fn open_hole(x:int)->int = ???;";
  const diag=await diagnoseNativeSource(withoutContract);
  assert.equal(diag.ok,false);
  assert.equal(diag.diagnostics[0].code,"typed_hole");
  assert.equal(diag.diagnostics[0].continuations.expectedType,"int");
});

test("summarizeNativeSource and CLI native-outline produce compact call-graph outlines",()=>{
  const walletPath=fileURLToPath(new URL("../examples/native-wallet.gs",import.meta.url));
  const src=readFileSync(walletPath,"utf8");
  const out=summarizeNativeSource(src);
  assert.equal(out.ok,true);
  assert.ok(out.functionCount>=3);
  assert.ok(out.metrics.outlineBytes<out.metrics.sourceBytes);
  assert.ok(out.metrics.compressionPct>20);

  const cliOut=JSON.parse(execFileSync(process.execPath,[cliPath,"native-outline",walletPath],{encoding:"utf8"}));
  assert.equal(cliOut.schema,"gs-code/native-outline-v1");
  assert.equal(cliOut.semanticHash,out.semanticHash);
});

test("native MCP exposes gs_native_diagnose for autofix+verify and outline modes",async()=>{
  const client=new Client({name:"gs-code-diag-mcp-test",version:"1.0.0"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[mcpEntry,"--native",walletFile]}));
  try{
    const tools=await client.listTools();
    assert.ok(tools.tools.some(t=>t.name==="gs_native_diagnose"),"gs_native_diagnose must be registered");
    const fixed=await client.callTool({name:"gs_native_diagnose",arguments:{
      source:"function clamp(x:number, lo:number, hi:number)->number requires lo<=hi ensures result>=lo && result<=hi = ???;",
      autoFix:true,verify:true,solver:"native"
    }});
    assert.notEqual(fixed.isError,true,JSON.stringify(fixed));
    assert.equal(fixed.structuredContent.ok,true);
    assert.equal(fixed.structuredContent.verification.status,"proven");

    const walletSrc=readFileSync(walletFile,"utf8");
    const outlined=await client.callTool({name:"gs_native_diagnose",arguments:{source:walletSrc,outline:true}});
    assert.notEqual(outlined.isError,true,JSON.stringify(outlined));
    assert.equal(outlined.structuredContent.schema,"gs-code/native-outline-v1");
    assert.equal(outlined.structuredContent.ok,true);
    assert.ok(outlined.structuredContent.metrics.compressionPct>20);
  }finally{
    await client.close();
  }
});

test("autoFixNativeSource lowers visibility prefixes, pure math idioms, and respects user-defined shadowing",()=>{
  const r1=autoFixNativeSource("export fn dist(a: int, b: int) -> int = Math.abs(a - b);");
  assert.equal(r1.ok,true);
  assert.equal(runNative(r1.source,"dist",{a:3,b:10}),7n);

  const r2=autoFixNativeSource("pub fn mid3(a: int, b: int, c: int) -> int = max(min(a, b), min(max(a, b), c));");
  assert.equal(r2.ok,true);
  assert.equal(runNative(r2.source,"mid3",{a:9,b:4,c:7}),7n);

  const r3=autoFixNativeSource("pub fn bound(x: int, lo: int, hi: int) -> int = clamp(x, lo, hi);");
  assert.equal(r3.ok,true);
  assert.equal(runNative(r3.source,"bound",{x:15,lo:0,hi:10}),10n);

  // User-defined `abs` must NOT be rewritten
  const r4=autoFixNativeSource("fn abs(x: int) -> int = x + 100;\nfn use_abs(y: int) -> int = abs(y);");
  assert.equal(r4.ok,true);
  assert.equal(r4.fixes.length,0);
  assert.equal(runNative(r4.source,"use_abs",{y:5}),105n);
});

test("autoFixNativeSource lowers type-directed property/method syntax, brace if/else, guard blocks, semicolon let, Python ternary, and missing param types",()=>{
  const cases=[
    {src:"fn prefix3(s: string) -> string = s.length >= 3 ? s.slice(0, 3) : s;",fn:"prefix3",args:{s:"abcdef"},expected:"abc"},
    {src:"fn head_code(a: string, b: string) -> int = a.concat(b).length > 0 ? a.charCodeAt(0) : -1;",fn:"head_code",args:{a:"A",b:"B"},expected:65n},
    {src:"fn sign(x: int) -> int = if (x > 0) { 1 } else if (x < 0) { -1 } else { 0 };",fn:"sign",args:{x:-5},expected:-1n},
    {src:"pub fn clip_pos(x: int) -> int = if x > 0 { x } else { 0 };",fn:"clip_pos",args:{x:-3},expected:0n},
    {src:"function fee(amount: number) -> number { if (amount <= 0) return 0; const base = amount * 2; if (base > 100) { return 100; } return base; }",fn:"fee",args:{amount:30},expected:60n},
    {src:"fn linear(x: int) -> int = let a = x * 2; let b = a + 3; b;",fn:"linear",args:{x:5},expected:13n},
    {src:"def safe_dec(x: int) -> int = x - 1 if x > 0 else 0;",fn:"safe_dec",args:{x:4},expected:3n},
    {src:"fn weighted(a, b) -> int = a * 3 + b * 2;",fn:"weighted",args:{a:2,b:5},expected:16n},
    {src:"fn has_chars(s) = text_len(s) > 0;",fn:"has_chars",args:{s:"hi"},expected:true}
  ];
  for(const c of cases){
    const fixed=autoFixNativeSource(c.src);
    assert.equal(fixed.ok,true,`failed on: ${c.src} (${fixed.error?.message})`);
    assert.equal(runNative(fixed.source,c.fn,c.args),c.expected,c.fn);
  }

  // Negative safety: imperative loops and reassignments MUST be rejected
  const loopRes=autoFixNativeSource("function sum(n: number) -> number { let acc = 0; for (let i = 0; i < n; i++) { acc = acc + i; } return acc; }");
  assert.equal(loopRes.ok,false);
  const mutRes=autoFixNativeSource("function mut(x: number) -> number { let a = x; a = a + 1; return a; }");
  assert.equal(mutRes.ok,false);
});

test("diagnoseNativeSource combines autoFix + omitted-return-type topological WP precondition synthesis end-to-end",async()=>{
  const src="export fn pos(x: number) -> number requires x > 0 ensures result > 0 = x;\nfunction wrap(y) { const d = y - 3; return pos(d); }\npub fn entry(z) = wrap(z - 2);";
  const res=await diagnoseNativeSource(src,{autoFix:true,verify:true,repair:true,solver:"native"});
  assert.equal(res.repair?.status,"repaired");
  assert.ok(["proven","unchecked"].includes(res.repair?.verification?.status));
  assert.ok(res.repair?.editedFunctions?.includes("wrap")&&res.repair?.editedFunctions?.includes("entry"));
  assert.equal(runNative(res.repair.source,"entry",{z:10}),5n);
});

