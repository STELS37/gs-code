import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {compileNative,compileNativeDelta,validateNativeProgram,runNativeProgram,NativeArgumentError} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph,importNativeProgramGraph} from "../src/native-program-codec.mjs";
import {renderNativeSource} from "../src/native-source.mjs";
import {encodeNativeExpressionGraph,nativeExpressionGraphStats} from "../src/native-expression-graph.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {nativeValueType,nativeEqual,encodeNativeValue,decodeNativeValue,nativeRecordFields,isNativeType} from "../src/native-values.mjs";
import {createNativeVerifier,createNativeCertificate,verifyNativeCertificate} from "../src/native-proof.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {openNativeCheckpointQuery} from "../src/native-checkpoint-query.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const schemas=["gs-code/native-v0",nativeGraphSchema];
const load=async (p,options)=>(await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(p,options).source))).nativeFunctions;
const run=(p,name,args)=>encodeNativeValue(runNativeProgram(p,name,args));
const source=[
  'fn enrich(xs:ints) ensures seq_len(result)==ints_len(xs)=map(xs,fn(v)=>record(n:v,ok:v>=0));',
  'fn selected(xs:seq(record(n:int,ok:bool)),minimum:int)=filter(xs,fn(v)=>v.ok&&v.n>=minimum);',
  'fn amounts(xs:seq(record(n:int,ok:bool))) ensures ints_len(result)==seq_len(xs)=map(xs,fn(v)=>v.n);',
  'fn total(xs:seq(record(n:int,ok:bool)))=sum(xs,fn(v)=>v.n);',
  'fn stats(xs:seq(record(n:int,ok:bool)))=record(total:sum(xs,fn(v)=>v.n),valid:all(xs,fn(v)=>v.ok),n:count(xs,fn(v)=>v.n>0));',
  'fn nested(x:int)=seq(seq(record(n:int)),seq(record(n:int),record(n:x)),seq(record(n:int)));',
  'fn empty()=seq(record(n:int,ok:bool));',
  'fn textset(i:int)=seq_set(seq(text,"a","b"),i,"c");',
  'fn textget(i:int)=seq_get(seq(text,"a","b"),i,"fallback");',
  'fn join(a:seq(bool),b:seq(bool))=seq_concat(a,b);',
  'fn equal(a:seq(record(n:int)),b:seq(record(n:int)))=a==b;',
  'fn nested_input(r:record(items:seq(seq(bool))))=seq_len(seq_get(r.items,0,seq(bool)));',
  'fn named(v:record(n:int,ok:bool),i:int,k:int)=v.n+k+i;',
  'fn named_map(xs:seq(record(n:int,ok:bool)),k:int)=map(named,xs,k);',
  'fn output(x:int) ensures result==seq(record(n:int),record(n:x));'
].join("\n");

test("recursive homogeneous sequence types reuse the existing integer representation",async()=>{
  for(const schema of schemas){
    const a=compileNative("fn f(x:seq(int))=seq_concat(x,seq(int,1,2));",{schema});
    const b=compileNative("fn f(x:ints)=ints_concat(x,ints(1,2));",{schema});
    assert.equal(a.semanticHash,b.semanticHash);
    assert.equal(compileNative("fn f(x:ints)=map(x,fn(v)=>v+1);",{schema}).semanticHash,
      compileNative("fn f(x:ints)=map_ints(x,fn(v)=>v+1);",{schema}).semanticHash);
    const p=compileNative(source,{schema}),text=renderNativeSource(p);
    assert.equal(compileNative(text,{schema}).semanticHash,p.semanticHash,text);
    assert.equal(importNativeProgramGraph(exportNativeProgramGraph(p)).semanticHash,p.semanticHash);
    assert.equal(validateNativeProgram(JSON.parse(JSON.stringify(p))).semanticHash,p.semanticHash);
    const [js,plain]=await Promise.all([load(p),load(p,{optimize:false})]);
    const large=10n**80n,rows=[{n:large,ok:true},{n:-4n,ok:false},{n:3n,ok:true}];
    for(const [name,args,expected] of [
      ["enrich",{xs:[large,-4n,3n]},[{n:String(large),ok:true},{n:"-4",ok:false},{n:"3",ok:true}]],
      ["selected",{xs:rows,minimum:4n},[{n:String(large),ok:true}]],
      ["amounts",{xs:rows},[String(large),"-4","3"]],
      ["total",{xs:rows},String(large-1n)],
      ["stats",{xs:rows},{total:String(large-1n),valid:false,n:"2"}],
      ["nested",{x:large},[[{n:String(large)}],[]]],
      ["empty",{},[]],["textset",{i:0n},["c","b"]],["textset",{i:large},["a","b"]],
      ["textget",{i:-1n},"fallback"],["textget",{i:1n},"b"],
      ["join",{a:[true,false],b:[false,true]},[true,false,false,true]],
      ["equal",{a:[{n:large}],b:[{n:large}]},true],
      ["equal",{a:[{n:large}],b:[{n:large+1n}]},false],
      ["nested_input",{r:{items:[[true,false],[]]}},"2"],
      ["named_map",{xs:rows,k:2n},[String(large+2n),"-1","7"]],
      ["output",{x:large},[{n:String(large)}]]
    ]){
      const value=runNativeProgram(p,name,args);
      assert.deepEqual(encodeNativeValue(value),expected,name);
      assert.deepEqual(encodeNativeValue(js[name](...Object.values(args))),expected,name);
      assert.deepEqual(encodeNativeValue(plain[name](...Object.values(args))),expected,name);
      assert.ok(nativeEqual(value,decodeNativeValue(nativeValueType(value),expected)),name);
    }
    assert.equal(nativeValueType(runNativeProgram(p,"empty",{})),"seq(record(n:int,ok:bool))");
    assert.equal(p.functions.find(f=>f.name==="nested").resultType,"seq(seq(record(n:int)))");
    assert.deepEqual(nativeRecordFields("record(items:seq(record(n:int)),x:ints)"),[{name:"items",type:"seq(record(n:int))"},{name:"x",type:"ints"}]);
    assert.deepEqual(run(compileNativeDelta(p,"textset=seq(text,\"new\");"),"textset",{i:0}),["new"]);
    assert.throws(()=>run(p,"selected",{xs:[{n:"3",ok:1}],minimum:0}),NativeArgumentError);
    assert.throws(()=>run(p,"selected",{xs:[{n:"3",ok:true,extra:1}],minimum:0}),NativeArgumentError);
  }
  for(const type of ["seq(int)","seq(unknown)","seq(record(b:int,a:int))","seq(text)x","seq()"])
    assert.equal(isNativeType(type),false,type);
  for(const invalid of [
    "fn f()=seq(bool,true,1);",
    "fn f()=seq_get(seq(bool,true),0,1);",
    "fn f()=seq_concat(seq(bool),seq(text));",
    "fn f()=seq_set(seq(bool),0,1);",
    "fn f(xs:seq(bool))=filter(xs,fn(v)=>1);",
    "fn f(xs:seq(bool))=map(xs,fn(v:int)=>v);",
    "fn f(xs:seq(bool))=fold(xs,0,fn(a,v)=>v);",
    "fn f() ensures seq_len(result)==0;"
  ])assert.throws(()=>compileNative(invalid),/GS /,invalid);
});

test("finite generic sequence projection and equality reuse exact proof certificates",async()=>{
  for(const schema of schemas){
    const p=compileNative([
      'fn pick(x:int,i:int)->int ensures result==(i==0?x:i==1?x+1:0)=field(seq_get(seq(record(n:int),record(n:x),record(n:x+1)),i,record(n:0)),"n");',
      'fn update(x:int,i:int)->seq(bool) ensures seq_len(result)==2 ensures seq_get(result,0,false)==(i==0?x>=0:true) ensures seq_get(result,1,true)==(i==1?x>=0:false)=seq_set(seq_concat(seq(bool,true),seq(bool,false)),i,x>=0);',
      'fn equivalent(a:seq(text),b:seq(text))->bool ensures result==(a==b)=a==b;',
      'fn impossible(a:seq(record(n:int)),b:seq(record(n:int)))->bool ensures result==true=a==b;'
    ].join("\n"),{schema});
    const v=await createNativeVerifier({solver:"native"});
    try{
      const report=await v.checkProgram(p);
      for(const name of ["pick","update","equivalent"]){
        const f=report.functions.find(f=>f.name===name);
        assert.equal(f.status,"proven",JSON.stringify(f));
        const c=createNativeCertificate(p,name);
        assert.equal(c.status,"proven",JSON.stringify(c));
        assert.equal(verifyNativeCertificate(p,name,c.certificate).status,"verified");
      }
      const wrong=report.functions.find(f=>f.name==="impossible");
      assert.equal(wrong.status,"failed");
      assert.equal(runNativeProgram(p,"impossible",wrong.counterexample.arguments),false);
    }finally{await v.close();}
    for(const i of [-1n,0n,1n,2n,10n**80n]){
      assert.equal(runNativeProgram(p,"pick",{x:42,i}),i===0n?42n:i===1n?43n:0n);
      assert.deepEqual(run(p,"update",{x:-1,i}),[i===0n?false:true,false]);
    }
  }
});

test("map shape and generic iteration totality are proved without treating partial steps as total",async()=>{
  const p=compileNative(source);
  const v=await createNativeVerifier({solver:"native"});
  try{
    const q=await v.checkProgram(p);
    for(const name of ["enrich","amounts"])assert.equal(q.functions.find(f=>f.name===name).status,"proven");
    for(const name of ["total","selected","stats"])assert.equal(q.functions.find(f=>f.name===name).callSafety,"proven");
    const partial=compileNative([
      "fn take(v:bool,i:int)->int requires v=1;",
      "fn f(xs:seq(bool))->ints ensures ints_len(result)==seq_len(xs)=map(take,xs);",
      'fn checked(x:int)->record(n:int) requires x>0=record(n:x);',
      'fn fallback(x:int)->int ensures result==1=field(seq_get(seq(record(n:int),record(n:1)),0,checked(x)),"n");'
    ].join("\n"));
    const report=await v.checkProgram(partial);
    assert.notEqual(report.functions.find(f=>f.name==="f").status,"proven");
    assert.equal(report.functions.find(f=>f.name==="fallback").status,"failed");
    assert.throws(()=>runNativeProgram(partial,"f",{xs:[false]}),/precondition/);
    assert.throws(()=>runNativeProgram(partial,"fallback",{x:0}),/precondition/);
  }finally{await v.close();}
});

test("nested sequence values can be authored and transported through verified edit sessions",async()=>{
  const initial=compileNative('fn f(x:int)->seq(record(n:int)) ensures seq_len(result)==1=seq(record(n:int),record(n:x));',{schema:nativeGraphSchema});
  const s=await createNativeEditSession({program:initial,solver:"native"});
  try{
    const r=await s.repair({expectedRevision:0,goals:['f: result==seq(record(n:int),record(n:x+1))'],maxCandidates:1,reuseResearch:false});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.preview.taskGoals.status,"proven");
    await s.accept({expectedRevision:0,id:r.preview.id});
    const result=await s.run({expectedRevision:1,function:"f",arguments:{x:3}});
    assert.deepEqual(result.value,[{n:"4"}]);
    assert.equal(result.type,"seq(record(n:int))");
  }finally{await s.close();}
});

test("generic sequence journal recovery and cold checkpoints retain types, order and nested wire values",t=>{
  const model=[
    "state rows:seq(record(n:int,ok:bool)); state labels:seq(text); state keys:ints;",
    "view size:int=seq_len(state.rows);",
    'view last:text=seq_get(state.labels,seq_len(state.labels)-1,"");',
    "op update(i:int,n:int) set rows=seq_set(before.rows,arg.i,record(n:arg.n,ok:true));"
  ].join("\n");
  const dir=mkdtempSync(join(tmpdir(),"gs-generic-sequence-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  // Force the page codec to handle both a nonnumeric structural field
  // and a decimal-looking text sequence alongside actual integer pages.
  const initial={rows:Array.from({length:1200},(_,i)=>({n:String(i),ok:false})),labels:Array.from({length:3000},(_,i)=>String(i)),keys:Array.from({length:3000},(_,i)=>String(i))};
  let token,expected;
  const compiled=compileNativeApplicationModel(model);
  const a=openNativeStateStore(dir,compiled.state);
  try{
    a.initialize(initial);
    const applied=a.apply({expectedRevision:0,operation:"update",arguments:{i:1199,n:42}});
    assert.equal(applied.status,"applied");expected=applied.state;
    assert.deepEqual(expected.rows.at(-1),{n:"42",ok:true});
    token=a.checkpoint().pageSnapshot;assert.ok(token);
  }finally{a.close();}
  const b=openNativeStateStore(dir,compiled.state);
  try{assert.deepEqual(b.snapshot().state,expected);}finally{b.close();}
  const reader=openNativeCheckpointQuery({model,directory:dir,token});
  try{
    const q=reader.query({bindings:["view.size","view.last","state.labels","state.rows"]});
    assert.equal(q.bindings["view.size"],"1200");assert.equal(q.bindings["view.last"],"2999");
    assert.deepEqual(q.bindings["state.labels"],initial.labels);assert.deepEqual(q.bindings["state.rows"],expected.rows);
  }finally{reader.close();}
});

test("sequence observation equations construct exact updates and joins for recursive value types",async()=>{
  const wireValue=value=>typeof value==="bigint"?String(value):Array.isArray(value)?value.map(wireValue):
    value&&typeof value==="object"?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,wireValue(v)])):value;
  const types=[
    {type:"ints",element:"int",prefix:"ints",a:[1n,2n,3n],b:[4n,5n],value:99n,fallback:-7n},
    {type:"seq(text)",element:"text",prefix:"seq",a:["a","b","c"],b:["d","e"],value:"new",fallback:"missing"},
    {type:"seq(record(n:int,tags:seq(text)))",element:"record(n:int,tags:seq(text))",prefix:"seq",
      a:[{n:1n,tags:["a"]},{n:2n,tags:[]},{n:3n,tags:["c"]}],b:[{n:4n,tags:["d"]}],
      value:{n:99n,tags:["new"]},fallback:{n:-7n,tags:[]}}
  ];
  for(const schema of schemas)for(const fixture of types){
    const {type,element,prefix:p,a,b,value,fallback}=fixture,
      len=s=>p+"_len("+s+")",get=(s,i)=>p+"_get("+s+","+i+",d)",
      set="fn put(s:"+type+",i:int,v:"+element+",j:int,d:"+element+")->"+type+
        " ensures "+len("result")+"=="+len("s")+" ensures "+get("result","j")+
        "==(j==i && i<"+len("s")+" && 0<=i ? v : "+get("s","j")+");",
      join="fn join(a:"+type+",b:"+type+",j:int,d:"+element+")->"+type+
        " ensures "+len("result")+"=="+len("a")+"+"+len("b")+" ensures "+get("result","j")+
        "==(j<"+len("a")+" ? "+get("a","j")+" : "+get("b","j-"+len("a"))+");",
      program=compileNative(set+"\n"+join,{schema});
    assert.equal(program.functions[0].body.op,p+"_set");
    assert.equal(program.functions[1].body.op,p+"_concat");
    const explicit=compileNative(set.replace(/;$/,"="+p+"_set(s,i,v);")+"\n"+
      join.replace(/;$/,"="+p+"_concat(a,b);"),{schema});
    assert.equal(program.semanticHash,explicit.semanticHash);
    assert.equal(compileNative(renderNativeSource(program),{schema}).semanticHash,program.semanticHash);
    const verifier=await createNativeVerifier({solver:"native"});
    try{
      const report=await verifier.checkProgram(program);
      assert.equal(report.status,"proven",JSON.stringify(report.functions));
      const wrong=compileNative(set.replace(/;$/,"="+p+"_set(s,i+1,v);"),{schema});
      assert.notEqual((await verifier.checkProgram(wrong)).status,"proven");
    }finally{await verifier.close();}
    const js=await load(program);
    for(const s of [[],a])for(const i of [-1n,0n,1n,3n,10n**60n]){
      const expected=s.slice();
      if(i>=0n&&i<BigInt(s.length))expected[Number(i)]=value;
      for(const j of [-1n,0n,1n,3n,10n**60n]){
        const args={s,i,v:value,j,d:fallback};
        assert.deepEqual(run(program,"put",args),wireValue(expected));
        assert.deepEqual(encodeNativeValue(js.put(...Object.values(args))),wireValue(expected));
        assert.deepEqual(run(program,"join",{a:s,b,j,d:fallback}),wireValue([...s,...b]));
        assert.deepEqual(encodeNativeValue(js.join(s,b,j,fallback)),wireValue([...s,...b]));
      }
    }
    const old=compileNative(set.slice(0,set.indexOf(" ensures"))+" ensures "+len("result")+"=="+len("s")+"=s;",{schema});
    const edit=await createNativeEditSession({program:old,solver:"native"});
    try{
      const goal="put: "+get("result","j")+"==(j==i && i<"+len("s")+" && 0<=i ? v : "+get("s","j")+")";
      const r=await edit.repair({expectedRevision:0,goals:[goal],maxCandidates:1,reuseResearch:false});
      assert.equal(r.status,"solution",JSON.stringify(r.attempts));
      assert.equal(r.candidateSites,0);assert.equal(r.candidatesTried,1);
      assert.equal(r.preview.taskGoals.status,"proven");
      await edit.accept({expectedRevision:0,id:r.preview.id});
      const wire=await edit.run({expectedRevision:1,function:"put",arguments:{
        s:wireValue(a),i:"1",v:wireValue(value),j:"1",d:wireValue(fallback)}});
      assert.deepEqual(wire.value,wireValue(a.map((v,i)=>i===1?value:v)));
    }finally{await edit.close();}
  }
});

test("collection length proof consumes shared shape rather than expanded values",async()=>{
  const n=80,count=1n<<BigInt(n);
  // The logical value has 2^80 copies. Neither the verifier nor this
  // experiment executes/materializes that collection.
  for(const base of ["s","ints(1)"]){
    const bindings=Array.from({length:n},(_,i)=>{
      const v=i?"v"+(i-1):base;return "v"+i+"=ints_concat("+v+","+v+")";
    });
    const code="fn f(s:ints)->ints ensures ints_len(result)=="+count+
      (base==="s"?"*ints_len(s)":"")+"=let "+bindings.join(",")+" in v"+(n-1)+";";
    const program=compileNative(code,{schema:nativeGraphSchema}),
      stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([program.functions[0].body]));
    assert.ok(stats.nodes<=82,JSON.stringify(stats));
    assert.ok(stats.graphBytes<4200,JSON.stringify(stats));
    const v=await createNativeVerifier({solver:"native"});
    try{
      const r=await v.checkProgram(program);
      assert.equal(r.status,"proven");
      assert.equal(r.functions[0].proofMethod,"structural-construction");
    }finally{await v.close();}
  }
});

test("total collection specifications construct reductions and universally indexed maps with replayable proof",async()=>{
  const declarations=[
    'fn aggregate(xs:ints)->record(total:int,n:int,valid:bool) ensures result.total==sum(xs,fn(v)=>v) ensures result.n==count(xs,fn(v)=>v>0) ensures result.valid==all(xs,fn(v)=>v>=0);',
    'fn first(xs:ints,k:int)->int ensures result==find_index(xs,fn(v)=>v==k);',
    'fn first_row(xs:seq(record(n:int)),k:int)->int ensures result==find_index(xs,fn(v)=>v.n==k);',
    'fn present(xs:ints,k:int)->bool ensures result==any(xs,fn(v)=>v==k);',
    'fn selected(xs:seq(record(n:int)),k:int)->ints ensures result==map(filter(xs,fn(v)=>v.n>=k),fn(v)=>v.n);',
    'fn transform(xs:ints,k:int)->ints ensures ints_len(result)==ints_len(xs) ensures all(xs,fn(v,i)=>ints_get(result,i,0)==v*k+i);',
    'fn rows(xs:seq(record(n:int)),k:int)->seq(record(n:int)) ensures seq_len(result)==seq_len(xs) ensures all(xs,fn(v,i)=>seq_get(result,i,record(n:0))==record(n:v.n+k+i));'
  ];
  for(const schema of schemas){
    const p=compileNative(declarations.join("\n"),{schema});
    assert.equal(p.functions.find(f=>f.name==="transform").body.op,"map_ints");
    assert.equal(p.functions.find(f=>f.name==="rows").body.op,"map");
    assert.equal(compileNative(renderNativeSource(p),{schema}).semanticHash,p.semanticHash);
    assert.equal(validateNativeProgram(JSON.parse(JSON.stringify(p))).semanticHash,p.semanticHash);
    assert.equal(importNativeProgramGraph(exportNativeProgramGraph(p)).semanticHash,p.semanticHash);
    const v=await createNativeVerifier({solver:"native"});
    try{
      const report=await v.checkProgram(p);
      assert.equal(report.status,"proven",JSON.stringify(report.functions));
      for(const {name} of p.functions.slice(0,declarations.length)){
        const c=createNativeCertificate(p,name);
        assert.equal(c.status,"proven",name);
        assert.equal(c.certificate.method,"total-observation-equation");
        assert.equal(verifyNativeCertificate(p,name,c.certificate).status,"verified");
        assert.equal(verifyNativeCertificate(p,name,{...c.certificate,refutation:{}}).status,"rejected");
      }
    }finally{await v.close();}
    const js=await load(p),plain=await load(p,{optimize:false});
    for(const xs of [[],[1n,-2n,5n,5n],[10n**70n,5n,-9n]])for(const k of [-2n,5n,99n]){
      const rows=xs.map(n=>({n})),cases=[
        ["aggregate",{xs},{total:String(xs.reduce((a,b)=>a+b,0n)),n:String(xs.filter(x=>x>0n).length),valid:xs.every(x=>x>=0n)}],
        ["first",{xs,k},String(xs.findIndex(x=>x===k))],
        ["first_row",{xs:rows,k},String(xs.findIndex(x=>x===k))],
        ["present",{xs,k},xs.includes(k)],
        ["selected",{xs:rows,k},xs.filter(x=>x>=k).map(String)],
        ["transform",{xs,k},xs.map((x,i)=>String(x*k+BigInt(i)))],
        ["rows",{xs:rows,k},xs.map((n,i)=>({n:String(n+k+BigInt(i))}))]
      ];
      for(const [name,args,expected] of cases){
        assert.deepEqual(run(p,name,args),expected,name);
        assert.deepEqual(encodeNativeValue(js[name](...Object.values(args))),expected,name);
        assert.deepEqual(encodeNativeValue(plain[name](...Object.values(args))),expected,name);
      }
    }
    const good=compileNative(declarations[5],{schema});
    const wrong=compileNative(declarations[5].replace(/;$/,"=map(xs,fn(v,i)=>v*k+i+1);"),{schema});
    const c=createNativeCertificate(good,"transform");
    assert.equal(verifyNativeCertificate(wrong,"transform",c.certificate).status,"rejected");
    assert.notEqual(createNativeCertificate(wrong,"transform").status,"proven");
    const partial='fn checked(x:int)->int requires x>0=x; fn f(xs:ints)->int ensures result==sum(xs,fn(v)=>checked(v));';
    assert.throws(()=>compileNative(partial,{schema}),/postcondition invokes a partial function/);
    const explicit='fn f(xs:ints,k:int)->int ensures result==find_index(xs,fn(v)=>v==k);';
    const q=compileNative(explicit,{schema});
    const delta=compileNativeDelta(q,'fn next(xs:ints,k:int)->int ensures result==f(xs,k);');
    assert.equal(createNativeCertificate(delta,"next").status,"proven");
  }
});

test("typed map/filter/fold pipelines and independent reductions share demand without materialization",async()=>{
  const p=compileNative([
    "fn total(xs:ints)=sum(filter(map(xs,fn(v,i)=>record(n:v+i)),fn(r,i)=>r.n>i),fn(r,i)=>r.n+i);",
    "fn records(xs:ints)=map(filter(xs,fn(v,i)=>v>i),fn(v,i)=>record(n:v+i));",
    "fn nested(xs:seq(record(n:int)))=map(map(xs,fn(v)=>v.n),fn(v)=>record(n:v*2));",
    "fn length(xs:ints)=seq_len(map(filter(xs,fn(v)=>v>0),fn(v)=>record(n:v)));",
    "fn stats(xs:seq(record(n:int)))=record(total:sum(xs,fn(v)=>v.n),ok:all(xs,fn(v)=>v.n>=0));",
    "fn get(xs:ints,i:int)=seq_get(map(filter(xs,fn(v)=>v>0),fn(v,i)=>record(n:v+i)),i,record(n:99));",
    "fn joined(xs:seq(record(n:int)))=map(seq_concat(xs,xs),fn(v,i)=>record(n:v.n+i));",
    "fn checked(x:int)->int requires x>0=x;",
    "fn partial(xs:ints)=seq_len(map(xs,fn(v)=>record(n:checked(v))));",
    "fn partial_filter(xs:ints)=seq_len(filter(xs,fn(v)=>checked(v)>0));"
  ].join("\n"));
  const artifact=compileNativeModule(p),fast=await load(p),slow=await load(p,{optimize:false});
  const plans=new Map(artifact.optimization.changes.filter(x=>x.section==="body"&&x.path.length===0).map(x=>[x.function,x]));
  assert.equal(plans.get("total").removedMaterializations,2);
  assert.equal(plans.get("total").removedFullPasses,2);
  assert.equal(plans.get("records").removedMaterializations,1);
  assert.equal(plans.get("stats").strategy,"stream-product-fold");
  assert.equal(plans.get("stats").sharedFolds,2);
  assert.equal(plans.has("partial"),false);assert.equal(plans.has("partial_filter"),false);
  for(const xs of [[],[3n,-1n,7n,0n,8n],[-1n,0n,-2n],[10n**80n,2n,0n,5n]]){
    const rows=xs.map(n=>({n}));
    for(const [name,args] of [
      ["total",{xs}],["records",{xs}],["nested",{xs:rows}],["length",{xs}],["stats",{xs:rows}],
      ["joined",{xs:rows}],...[-1n,0n,2n,10n**80n].map(i=>["get",{xs,i}])
    ]){
      const expected=run(p,name,args);
      assert.deepEqual(encodeNativeValue(fast[name](...Object.values(args))),expected,name);
      assert.deepEqual(encodeNativeValue(slow[name](...Object.values(args))),expected,name);
    }
  }
  for(const name of ["partial","partial_filter"])for(const backend of [fast,slow])
    assert.throws(()=>backend[name]([1n,0n]),/precondition/);
});
