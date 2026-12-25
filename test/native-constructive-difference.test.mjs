import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram,evaluateNative,nativeIntegerResultBound} from "../src/native-language.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {nativeDifferenceProduct} from "../src/native-constructive-difference.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {renderNativeDeclaration} from "../src/native-source.mjs";
import {mapNativeExpressionGraph,encodeNativeExpressionGraph,nativeExpressionGraphStats} from "../src/native-expression-graph.mjs";

const schemas=["gs-code/native-v0","gs-code/native-v1"];
const scalar=value=>({op:"literal",type:"int",value:String(value)});
const yes={op:"literal",type:"bool",value:true};
const variable=name=>({op:"var",type:"int",name});
const expression=(op,type,...args)=>({op,type,args});
async function proof(program){
  const session=await createNativeEditSession({program,solver:"native"});
  try{return await session.status();}finally{await session.close();}
}
function direct(count,edges,baseline=Array(count).fill(0)){
  const fields=Array.from({length:count},(_,i)=>variable("$difference_"+i)),
    value=i=>i===count?scalar(0):fields[i];
  const entries=edges.map(([from,to,weight])=>{
    const predicate=expression("lte","bool",value(to),expression("add","int",value(from),scalar(weight))),deps=new Set();
    mapNativeExpressionGraph([predicate],node=>{if(node.op==="var")deps.add(node.name);});
    return {predicate,deps,guard:yes,contract:false};
  });
  const solved=nativeDifferenceProduct({fields,entries,base:i=>scalar(baseline[i]),isolate:nativeIntegerResultBound});
  return {fields,entries,solved,value:solved&&fields.map((f,i)=>Number(evaluateNative(solved.get(f.name)??scalar(baseline[i]),new Map())))};
}

for(const schema of schemas)test("coupled difference declarations prove and execute with "+schema,async()=>{
  const source=[
    "fn schedule(t:int)->record(start:int,end:int) ensures result.start>=t ensures result.end>=result.start+5;",
    "fn bounded(t:int)->record(start:int,end:int) ensures result.start>=t ensures result.end>=result.start+5 ensures result.end<=t+10;",
    "fn cycle(t:int)->record(start:int,end:int) ensures result.start>=t ensures result.end>=result.start+5 ensures result.start>=result.end-10;"
  ].join("\n"),program=compileNative(source,{schema});
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);
  const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;
  for(const t of [-(10n**80n),-100n,-6n,-5n,-1n,0n,1n,100n,10n**90n])
    for(const name of ["schedule","bounded","cycle"]){
      const result=runNativeProgram(program,name,{t});
      assert.ok(result.start>=t);assert.ok(result.end>=result.start+5n);
      if(name==="bounded")assert.ok(result.end<=t+10n);
      if(name==="cycle")assert.ok(result.start>=result.end-10n);
      assert.deepEqual(js[name](t),result);
    }
  const rendered=program.functions.map(f=>renderNativeDeclaration(f)).join("\n");
  assert.equal(compileNative(rendered,{schema}).semanticHash,program.semanticHash);
});

test("strict, reversed and scaled relations share exact integer boundary normalization",async()=>{
  const p=compileNative([
    "fn strict(t:int)->record(a:int,b:int) ensures t<result.a ensures result.b>result.a+2 ensures t+10>=result.b;",
    "fn scaled(t:int)->record(a:int,b:int) ensures 3*result.a>=3*t+1 ensures -3*result.a+3*result.b>=9 ensures 4*result.b<=4*t+40;"
  ].join("\n"));
  assert.equal((await proof(p)).status,"proven");
  for(let t=-25n;t<=25n;t++)for(const name of ["strict","scaled"]){
    const {a,b}=runNativeProgram(p,name,{t});
    assert.ok(a>t);assert.ok(b>=a+3n);assert.ok(b<=t+10n);
  }
});

test("joint inequalities compose with exact elimination and typed unrelated fields",async()=>{
  const p=compileNative('fn mixed(t:int)->record(a:int,b:int,c:int,label:text,valid:bool,meta:record(id:int)) '+
    'ensures result.a==result.b+2 ensures result.b>=t ensures result.c>=result.b+5 '+
    'ensures result.c<=t+9 ensures result.label=="GS" ensures result.valid ensures result.meta.id==77;');
  assert.equal((await proof(p)).status,"proven");
  for(const t of [-10n,0n,100n]){
    const result=runNativeProgram(p,"mixed",{t});
    assert.equal(result.a,result.b+2n);assert.ok(result.b>=t);
    assert.ok(result.c>=result.b+5n);assert.ok(result.c<=t+9n);
    assert.equal(result.label,"GS");assert.equal(result.valid,true);assert.equal(result.meta.id,77n);
  }
});

test("fixed integer vectors reuse the same product solver and retain literal shape",async()=>{
  const p=compileNative('fn window(t:int)->ints ensures ints_len(result)==3 '+
    'ensures ints_get(result,0,0)>=t ensures ints_get(result,1,0)>=ints_get(result,0,0)+3 '+
    'ensures ints_get(result,2,0)>=ints_get(result,1,0)+2 ensures ints_get(result,2,0)<=t+9;');
  assert.equal((await proof(p)).status,"proven");
  for(const t of [-100n,0n,10n**70n]){
    const [a,b,c]=runNativeProgram(p,"window",{t});
    assert.ok(a>=t);assert.ok(b>=a+3n);assert.ok(c>=b+2n);assert.ok(c<=t+9n);
  }
});

test("guarded repair preserves the complement, stable callers and already feasible baselines",async()=>{
  const source='fn plan(x:int,y:int,g:bool)->record(a:int,b:int,keep:int) ensures result.keep==42=record(a:x,b:y,keep:42);'+
    'fn stable(x:int,y:int,g:bool)->int ensures result==42=field(plan(x,y,g),"keep");';
  const s=await createNativeEditSession({source,solver:"native"});
  try{
    const r=await s.repair({expectedRevision:0,goals:["plan when g: result.b>=result.a+5"],maxCandidates:1,reuseResearch:false});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.candidatesTried,1);assert.equal(r.candidateSites,0);
    assert.equal(r.preview.taskGoals.status,"proven");assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    await s.accept({expectedRevision:0,id:r.preview.id});
    for(const x of [-9,0,9])for(const y of [-12,0,12])for(const g of [false,true]){
      const result=(await s.run({expectedRevision:1,function:"plan",arguments:{x,y,g}})).value;
      assert.equal(result.keep,"42");
      if(g)assert.ok(BigInt(result.b)>=BigInt(result.a)+5n);
      if(!g||y>=x+5)assert.deepEqual(result,{a:String(x),b:String(y),keep:"42"});
      assert.equal((await s.run({expectedRevision:1,function:"stable",arguments:{x,y,g}})).value,"42");
    }
  }finally{await s.close();}
});

test("overlapping guarded constraints solve each complete active coordinate component",async()=>{
  const source='fn f(x:int,y:int,a:bool,b:bool)->record(p:int,q:int,stable:text) ensures result.stable=="GS"=record(p:x,q:y,stable:"GS");';
  const s=await createNativeEditSession({source,solver:"native"});
  try{
    const r=await s.repair({expectedRevision:0,goals:["f when a: result.q>=result.p+2","f when b: result.q<=result.p+5"],maxCandidates:1,reuseResearch:false});
    assert.equal(r.status,"solution",JSON.stringify(r.attempts));
    assert.equal(r.preview.taskGoals.status,"proven");
    await s.accept({expectedRevision:0,id:r.preview.id});
    for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++)for(const a of [false,true])for(const b of [false,true]){
      const result=(await s.run({expectedRevision:1,function:"f",arguments:{x,y,a,b}})).value,
        p=BigInt(result.p),q=BigInt(result.q);
      assert.equal(result.stable,"GS");if(a)assert.ok(q>=p+2n);if(b)assert.ok(q<=p+5n);
      if((!a||y>=x+2)&&(!b||y<=x+5))assert.deepEqual(result,{p:String(x),q:String(y),stable:"GS"});
    }
  }finally{await s.close();}
});

test("infeasible cycles and contradictory absolute bounds never become proven",async()=>{
  for(const source of [
    'fn bad()->record(a:int,b:int) ensures result.a>=result.b+1 ensures result.b>=result.a;',
    'fn bad(t:int)->record(a:int,b:int) ensures result.a>=t ensures result.b>=result.a+5 ensures result.b<t+5;',
    'fn bad(t:int)->record(a:int,b:int) ensures result.a>=result.b+t ensures result.b>=result.a;'
  ]){
    const status=await proof(compileNative(source));
    assert.notEqual(status.status,"proven");assert.ok(status.functions.some(f=>f.status==="failed"));
  }
  const s=await createNativeEditSession({source:'fn f()->record(a:int,b:int)=record(a:0,b:0);',solver:"native"});
  try{
    const result=await s.repair({expectedRevision:0,goals:["f: result.a>result.b","f: result.b>=result.a"],maxCandidates:1,reuseResearch:false});
    assert.notEqual(result.status,"solution");assert.equal((await s.status({limit:0})).revision,0);
    assert.equal((await s.status({limit:0})).pending.length,0);
  }finally{await s.close();}
});

test("input-domain obligations remain owned by the original verifier",async()=>{
  const p=compileNative('fn f(t:int)->record(a:int,b:int) requires t<=0 ensures result.a>=result.b+t ensures result.b>=result.a;');
  assert.equal((await proof(p)).status,"proven");
  for(const t of [-100n,-1n,0n]){
    const {a,b}=runNativeProgram(p,"f",{t});assert.ok(a>=b+t);assert.ok(b>=a);
  }
  assert.throws(()=>runNativeProgram(p,"f",{t:1n}),/precondition failed/);
});

test("independent exhaustive enumeration checks 96 small difference systems",()=>{
  let seed=0x5c0de125,feasible=0,infeasible=0,preserved=0;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let trial=0;trial<96;trial++){
    const count=3,edges=[];
    for(let i=0;i<count;i++)edges.push([count,i,5],[i,count,5]);
    edges.push([0,1,random(7)-3],[1,2,random(7)-3]);
    for(let j=0;j<4;j++){const a=random(count),b=(a+1+random(count-1))%count;edges.push([a,b,random(7)-3]);}
    const prior=Array.from({length:count},()=>random(11)-5),
      accepts=values=>edges.every(([u,v,w])=>(v===count?0:values[v])<=(u===count?0:values[u])+w);
    let witness;
    outer:for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++)for(let c=-5;c<=5;c++)
      if(accepts([a,b,c])){witness=[a,b,c];break outer;}
    const {solved,value}=direct(count,edges,prior);
    assert.ok(solved,JSON.stringify({trial,edges}));
    assert.equal(accepts(value),!!witness,JSON.stringify({trial,edges,prior,value,witness}));
    if(witness)feasible++;else infeasible++;
    if(accepts(prior)){assert.deepEqual(value,prior);preserved++;}
  }
  assert.ok(feasible>0&&infeasible>0&&preserved>0,JSON.stringify({feasible,infeasible,preserved}));
});

test("unsupported coupled arithmetic fences only its connected component",()=>{
  const {fields,entries}=direct(4,[[0,1,-5],[2,3,1]]),
    incompatible=expression("gte","bool",expression("add","int",fields[2],fields[3]),scalar(9));
  entries.push({predicate:incompatible,deps:new Set([fields[2].name,fields[3].name]),guard:yes,contract:false});
  const solved=nativeDifferenceProduct({fields,entries,base:()=>scalar(0),isolate:nativeIntegerResultBound});
  assert.ok(solved.has(fields[0].name));assert.ok(solved.has(fields[1].name));
  assert.equal(solved.has(fields[2].name),false);assert.equal(solved.has(fields[3].name),false);
  const saved=JSON.stringify(entries.map(e=>e.predicate));
  nativeDifferenceProduct({fields,entries,base:()=>scalar(0),isolate:nativeIntegerResultBound});
  assert.equal(JSON.stringify(entries.map(e=>e.predicate)),saved);
});

test("constructed graphs share vertices instead of enumerating shortest-path trees",()=>{
  const width=12,source='fn chain(t:int)->record('+Array.from({length:width},(_,i)=>'v'+i+':int').join(',')+') '+
    'ensures result.v0>=t '+Array.from({length:width-1},(_,i)=>'ensures result.v'+(i+1)+'>=result.v'+i+'+1').join(' ')+';';
  const p=compileNative(source),stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([p.functions[0].body]));
  assert.ok(stats.nodes<width*width*8,JSON.stringify(stats));
  for(const t of [-10n,0n,100n]){
    const result=runNativeProgram(p,'chain',{t});assert.ok(result.v0>=t);
    for(let i=1;i<width;i++)assert.ok(result['v'+i]>=result['v'+(i-1)]+1n);
  }
});


test("acyclic prefixes and cyclic remainders agree with a separate numeric relaxation oracle",()=>{
  let seed=0x1847ab22;
  const random=n=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return seed%n;};
  for(let trial=0;trial<160;trial++){
    const count=2+random(7),prior=Array.from({length:count},()=>random(21)-10),
      witness=Array.from({length:count},()=>random(21)-10),edges=[];
    // Every edge is satisfiable by the known witness, but its orientation
    // varies independently of field order and of the acyclic prefix.
    for(let i=0;i<count-1;i++)edges.push([i,i+1,witness[i+1]-witness[i]+random(3)]);
    for(let j=0;j<count;j++){
      const from=random(count),to=(from+1+random(count-1))%count;
      edges.push([from,to,witness[to]-witness[from]+random(4)]);
    }
    if(trial%2)edges.push([count,0,witness[0]+random(4)]);
    if(trial%3)edges.push([count-1,count,-witness[count-1]+random(4)]);
    // Independently written in-place numeric Bellman-Ford; does not use
    // the constructive isolator, expression interner or topology plan.
    const expected=[...prior,0];
    for(let pass=0;pass<count;pass++)for(const [u,v,w] of edges)
      expected[v]=Math.min(expected[v],expected[u]+w);
    const normalized=expected.slice(0,count).map(v=>v-expected[count]);
    assert.deepEqual(direct(count,edges,prior).value,normalized,JSON.stringify({trial,edges,prior}));
  }
});

test("sparse acyclic construction is not rejected by the former quadratic work estimate",()=>{
  const count=96,edges=Array.from({length:count-1},(_,i)=>[i,i+1,-1]),
    {solved,value}=direct(count,edges);
  assert.equal(solved.size,count);
  assert.deepEqual(value,Array.from({length:count},(_,i)=>0-i));
});

test("constructed schedules become independently verified standalone native executables",{
  skip:process.platform!=="linux"||process.arch!=="x64"
},async t=>{
  const {compileNativeLinuxExecutable}=await import("../src/native-machine-linux.mjs"),
    {verifyNativeLinuxExecutable}=await import("../src/native-machine-linux-verify.mjs"),
    {mkdtempSync,writeFileSync,rmSync,existsSync}=await import("node:fs"),
    {tmpdir}=await import("node:os"),{join}=await import("node:path"),
    {spawnSync}=await import("node:child_process");
  const dir=mkdtempSync(join(tmpdir(),"gs-difference-elf-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const program=compileNative('fn plan(t:int)->record(start:int,end:int) ensures result.start>=t ensures result.end>=result.start+5 ensures result.end<=t+10; '+
    'fn finish(t:int)->int requires t>=-1000 && t<=1000 ensures result>=t+5 ensures result<=t+10=field(plan(t),"end"); '+
    'fn begin(t:int)->int requires t>=-1000 && t<=1000 ensures result>=t ensures result<=t+5=field(plan(t),"start");');
  assert.equal((await proof(program)).status,"proven");
  const input=value=>{const bytes=Buffer.alloc(8);bytes.writeBigInt64LE(BigInt(value));return bytes;};
  for(const name of ["finish","begin"]){
    const artifact=compileNativeLinuxExecutable(program,name),file=join(dir,name);
    assert.equal(artifact.manifest.status,"verified");
    assert.deepEqual(verifyNativeLinuxExecutable(program,name,artifact.image),artifact.manifest);
    assert.deepEqual(compileNativeLinuxExecutable(program,name).image,artifact.image);
    writeFileSync(file,artifact.image,{mode:0o700});
    for(const value of [-1000,-999,-11,-10,-6,-5,-1,0,1,5,999,1000,...Array.from({length:50},(_,i)=>i*37-925)]){
      const result=spawnSync(file,[],{input:input(value),env:{PATH:""},timeout:3000});
      assert.equal(result.status,0,result.error?.message);assert.equal(result.stdout.length,8);
      assert.equal(result.stdout.readBigInt64LE(),runNativeProgram(program,name,{t:value}));
    }
    for(const value of [-1001,1001]){
      const result=spawnSync(file,[],{input:input(value),env:{PATH:""},timeout:3000});
      assert.equal(result.status,3);assert.equal(result.stdout.length,0);
    }
    const short=spawnSync(file,[],{input:Buffer.alloc(7),env:{PATH:""},timeout:3000});
    assert.equal(short.status,2);assert.equal(short.stdout.length,0);
    const corrupt=Buffer.from(artifact.image);corrupt[artifact.manifest.computation.offset+artifact.manifest.computation.bytes-1]=0x90;
    assert.throws(()=>verifyNativeLinuxExecutable(program,name,corrupt),/GS Linux executable/);
    if(process.getuid?.()===0&&existsSync("/usr/sbin/chroot")){
      const result=spawnSync("/usr/sbin/chroot",[dir,"/"+name],{input:input(100),env:{PATH:""},timeout:3000});
      assert.equal(result.status,0,result.stderr.toString());assert.equal(result.stdout.readBigInt64LE(),name==="finish"?105n:100n);
    }
  }
});


test("cold imports do not invoke semantic graph services before their initialization",async()=>{
  const {spawnSync}=await import("node:child_process");
  for(const entry of ["native-language-model.mjs","native-expression-graph.mjs","native-constructive-difference.mjs"]){
    const url=new URL("../src/"+entry,import.meta.url).href,
      result=spawnSync(process.execPath,["--input-type=module","--eval","await import("+JSON.stringify(url)+");"],
        {encoding:"utf8",timeout:10000,maxBuffer:1024*1024});
    assert.equal(result.status,0,result.error?.message??result.stderr);
  }
});

test("constant relation boundaries collapse before cyclic path construction",()=>{
  const prior=[7,8,8,-3,7,6,0,-1],edges=[[0,1,3],[1,2,1],[2,3,14],[3,4,-10],[4,5,-5],[5,6,13],[6,7,-1],
    [1,0,0],[4,0,-3],[3,0,-14],[6,2,-7],[5,1,7],[0,5,1],[7,4,-3],[2,6,7],[8,0,-7],[7,8,1]],
    {solved,value}=direct(8,edges,prior);
  for(const root of solved.values())assert.equal(root.op,"literal");
  assert.ok(edges.every(([u,v,w])=>(v===8?0:value[v])<=(u===8?0:value[u])+w));
  const stats=nativeExpressionGraphStats(encodeNativeExpressionGraph([...solved.values()]));
  assert.ok(stats.nodes<=8,JSON.stringify(stats));
});
