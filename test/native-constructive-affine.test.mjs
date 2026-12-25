import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram,evaluateNative,nativeIntegerResultBound} from "../src/native-language.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {repairNativeSource} from "../src/native-repair-command.mjs";
import {nativeAffineProduct} from "../src/native-constructive-affine.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {renderNativeDeclaration} from "../src/native-source.mjs";
import {mapNativeExpressionGraph} from "../src/native-expression-graph.mjs";

const schemas=["gs-code/native-v0","gs-code/native-v1"];
const scalar=value=>({op:"literal",type:"int",value:String(value)});
const yes={op:"literal",type:"bool",value:true};
const variable=name=>({op:"var",type:"int",name});
const expression=(op,type,...args)=>({op,type,args});

async function proof(program){
  const session=await createNativeEditSession({program,solver:"native"});
  try{return await session.status();}finally{await session.close();}
}

for(const schema of schemas)test("coupled affine sum/diff/allocation declarations prove and execute with "+schema,async()=>{
  const source=[
    "fn balance(total:int)->record(a:int,b:int)",
    "  requires total>=10",
    "  ensures result.a>=0 && result.b>=0",
    "  ensures result.a+result.b>=total && result.a+result.b<=total+2",
    "  ensures result.a>=result.b+2;",
    "fn allocate(demand:int)->record(primary:int,backup:int)",
    "  requires demand>=0 && demand<=15",
    "  ensures result.primary>=0 && result.primary<=10",
    "  ensures result.backup>=0 && result.backup<=5",
    "  ensures result.primary+result.backup>=demand;",
    "fn shard(total:int)->record(a:int,b:int,c:int)",
    "  requires total>=0 && total<=12",
    "  ensures result.a>=0 && result.a<=3",
    "  ensures result.b>=0 && result.b<=4",
    "  ensures result.c>=0 && result.c<=5",
    "  ensures result.a+result.b+result.c>=total;"
  ].join("\n");
  const program=compileNative(source,{schema});
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);

  const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;
  for(const total of [10n,11n,15n,100n,10n**60n]){
    const r=runNativeProgram(program,"balance",{total});
    assert.ok(r.a>=0n&&r.b>=0n&&r.a+r.b>=total&&r.a+r.b<=total+2n&&r.a>=r.b+2n);
    assert.deepEqual(js.balance(total),r);
  }
  for(let demand=0n;demand<=15n;demand++){
    const r=runNativeProgram(program,"allocate",{demand});
    assert.ok(r.primary>=0n&&r.primary<=10n&&r.backup>=0n&&r.backup<=5n&&r.primary+r.backup>=demand);
    assert.deepEqual(js.allocate(demand),r);
  }
  for(let total=0n;total<=12n;total++){
    const r=runNativeProgram(program,"shard",{total});
    assert.ok(r.a>=0n&&r.a<=3n&&r.b>=0n&&r.b<=4n&&r.c>=0n&&r.c<=5n&&r.a+r.b+r.c>=total);
    assert.deepEqual(js.shard(total),r);
  }
  const rendered=program.functions.map(f=>renderNativeDeclaration(f)).join("\n");
  assert.equal(compileNative(rendered,{schema}).semanticHash,program.semanticHash);
});

test("wallet payout with equality elimination plus coupled capped sum proves natively",async()=>{
  const source=[
    "fn payout(amount:int,min_fee:int,max_res:int)->record(net:int,fee:int,res:int)",
    "  requires amount>=min_fee && min_fee>=0 && max_res>=0 && amount<=min_fee+max_res+100",
    "  ensures result.net+result.fee+result.res==amount",
    "  ensures result.net>=0 && result.net<=100",
    "  ensures result.fee>=min_fee",
    "  ensures result.res>=0 && result.res<=max_res;"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);

  const cases=[
    [0n,0n,0n],[10n,10n,0n],[150n,10n,60n],[170n,10n,60n],[50n,5n,10n],
    [10n**40n+120n,10n**40n,50n]
  ];
  for(const [amount,min_fee,max_res] of cases){
    const r=runNativeProgram(program,"payout",{amount,min_fee,max_res});
    assert.equal(r.net+r.fee+r.res,amount);
    assert.ok(r.net>=0n&&r.net<=100n);
    assert.ok(r.fee>=min_fee);
    assert.ok(r.res>=0n&&r.res<=max_res);
  }
});

test("weighted affine constraints with one-sided unit coefficients synthesize without division",async()=>{
  const source=[
    "fn mix_upper(budget:int)->record(fast:int,slow:int)",
    "  requires budget>=26",
    "  ensures result.fast>=0 && result.fast<=4",
    "  ensures result.slow>=0 && result.slow<=10",
    "  ensures 3*result.fast+2*result.slow<=budget",
    "  ensures result.fast+result.slow>=12;",
    "fn mix_lower(min_score:int)->record(a:int,b:int)",
    "  requires min_score<=40",
    "  ensures result.a>=0 && result.a<=6",
    "  ensures result.b>=0 && result.b<=10",
    "  ensures 4*result.a+2*result.b>=min_score",
    "  ensures result.a+result.b<=15;",
    "fn unbounded_lower(cap:int)->record(x:int,y:int)",
    "  ensures 3*result.x+result.y<=cap",
    "  ensures result.y<=10;"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);

  for(const budget of [26n,27n,30n,100n]){
    const r=runNativeProgram(program,"mix_upper",{budget});
    assert.ok(r.fast>=0n&&r.fast<=4n&&r.slow>=0n&&r.slow<=10n);
    assert.ok(3n*r.fast+2n*r.slow<=budget&&r.fast+r.slow>=12n);
  }
  for(const min_score of [-50n,0n,20n,40n]){
    const r=runNativeProgram(program,"mix_lower",{min_score});
    assert.ok(r.a>=0n&&r.a<=6n&&r.b>=0n&&r.b<=10n);
    assert.ok(4n*r.a+2n*r.b>=min_score&&r.a+r.b<=15n);
  }
  for(const cap of [-100n,-1n,0n,1n,50n]){
    const r=runNativeProgram(program,"unbounded_lower",{cap});
    assert.ok(3n*r.x+r.y<=cap&&r.y<=10n);
  }
});

test("native-repair preserves admissible baseline and repairs violating coupled affine products",async()=>{
  const source=[
    "fn alloc(budget:int)->record(a:int,b:int,reserve:int)",
    "  requires budget>=10",
    "  ensures result.a>=2 && result.b>=3 && result.reserve>=1",
    "  = record(a:budget,b:budget,reserve:budget);"
  ].join("\n");
  const repaired=await repairNativeSource(source,["alloc: result.a+result.b+result.reserve<=budget"]);
  assert.equal(repaired.receipt.verified,true,JSON.stringify(repaired.receipt));
  const program=compileNative(repaired.source);
  for(const budget of [10n,15n,100n]){
    const r=runNativeProgram(program,"alloc",{budget});
    assert.ok(r.a>=2n&&r.b>=3n&&r.reserve>=1n&&r.a+r.b+r.reserve<=budget);
  }
});

test("baseline preservation when existing values already satisfy affine system",()=>{
  const fields=[variable("$a"),variable("$b")];
  const mk=pred=>{
    const deps=new Set();
    mapNativeExpressionGraph([pred],n=>{if(n.op==="var")deps.add(n.name);});
    return {predicate:pred,deps,guard:yes,contract:false};
  };
  const entries=[
    mk(expression("gte","bool",fields[0],scalar(0))),
    mk(expression("gte","bool",fields[1],scalar(0))),
    mk(expression("gte","bool",expression("add","int",fields[0],fields[1]),scalar(10))),
    mk(expression("lte","bool",expression("add","int",fields[0],fields[1]),scalar(20)))
  ];
  // Baseline (7, 8) already satisfies 7+8=15 in [10,20], must be preserved exactly.
  const solved=nativeAffineProduct({fields,entries,base:i=>scalar(i===0?7:8),isolate:nativeIntegerResultBound});
  assert.ok(solved);
  assert.equal(evaluateNative(solved.get("$a"),new Map()),7n);
  assert.equal(evaluateNative(solved.get("$b"),new Map()),8n);
});

test("infeasible affine systems are never falsely proven",async()=>{
  const source=[
    "fn impossible(budget:int)->record(fast:int,slow:int)",
    "  requires budget>=20",
    "  ensures result.fast>=0 && result.fast<=4",
    "  ensures result.slow>=0 && result.slow<=10",
    "  ensures 3*result.fast+2*result.slow<=budget",
    "  ensures result.fast+result.slow>=12;"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.notEqual(status.status,"proven");
});

test("mixed components compose difference, affine sum, and non-integer fields cleanly",async()=>{
  const source=[
    "fn combined(t:int,demand:int)->record(s:int,e:int,p:int,q:int,tag:text,ok:bool)",
    "  requires demand>=0 && demand<=15",
    "  ensures result.s>=t && result.e>=result.s+5 && result.e<=t+10",
    "  ensures result.p>=0 && result.p<=10 && result.q>=0 && result.q<=5",
    "  ensures result.p+result.q>=demand",
    "  ensures result.tag==\"ok\" && result.ok;"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);
  for(const [t,demand] of [[-5n,0n],[0n,12n],[100n,15n]]){
    const r=runNativeProgram(program,"combined",{t,demand});
    assert.ok(r.s>=t&&r.e>=r.s+5n&&r.e<=t+10n);
    assert.ok(r.p>=0n&&r.p<=10n&&r.q>=0n&&r.q<=5n&&r.p+r.q>=demand);
    assert.equal(r.tag,"ok");
    assert.equal(r.ok,true);
  }
});

test("unsupported nonlinear constraint fences only its own component",async()=>{
  const source=[
    "fn fenced(demand:int)->record(p:int,q:int,u:int,v:int)",
    "  requires demand>=0 && demand<=15",
    "  ensures result.p>=0 && result.p<=10 && result.q>=0 && result.q<=5",
    "  ensures result.p+result.q>=demand",
    "  ensures result.u*result.v>=0;"
  ].join("\n");
  const program=compileNative(source);
  // Component (p,q) is constructed cleanly; (u,v) falls back to baseline (0,0) which also satisfies 0*0>=0.
  for(let demand=0n;demand<=15n;demand++){
    const r=runNativeProgram(program,"fenced",{demand});
    assert.ok(r.p>=0n&&r.p<=10n&&r.q>=0n&&r.q<=5n&&r.p+r.q>=demand);
    assert.ok(r.u*r.v>=0n);
  }
});

import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";

test("independent brute-force oracle checks 200 generated 2- and 3-variable affine systems",()=>{
  let seed=20261221;
  const next=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed>>>4;};
  const pick=arr=>arr[next()%arr.length];
  let solvedCount=0,feasibleCount=0,preservedCount=0;

  for(let trial=0;trial<200;trial++){
    const k=trial<120?2:3;
    const fields=Array.from({length:k},(_,i)=>variable("$aff_"+i));
    const numRows=k+2+(next()%3);
    const rawRows=[];
    const entries=[];
    for(let r=0;r<numRows;r++){
      // Mix unit and weighted constraints; guarantee at least one coupled row.
      const coeffs=Array.from({length:k},()=>pick([-2,-1,0,1,2]));
      if(r===0){coeffs[0]=1;coeffs[1]=1;}
      if(coeffs.every(c=>c===0))coeffs[r%k]=1;
      const rhs=(next()%13)-4;
      rawRows.push({coeffs,rhs});
      let lhs=null;
      for(let i=0;i<k;i++){
        if(coeffs[i]===0)continue;
        const term=coeffs[i]===1?fields[i]:
          coeffs[i]===-1?expression("neg","int",fields[i]):
          expression("mul","int",scalar(coeffs[i]),fields[i]);
        lhs=lhs?expression("add","int",lhs,term):term;
      }
      const pred=expression("lte","bool",lhs,scalar(rhs));
      const deps=new Set();
      mapNativeExpressionGraph([pred],n=>{if(n.op==="var")deps.add(n.name);});
      entries.push({predicate:pred,deps,guard:yes,contract:false});
    }
    const baseline=Array.from({length:k},()=>(next()%9)-4);
    const satisfies=vals=>rawRows.every(({coeffs,rhs})=>
      coeffs.reduce((s,c,i)=>s+c*vals[i],0)<=rhs);

    // Exhaustive search in [-6, 6]^k to detect feasibility.
    let boxFeasible=false;
    if(k===2){
      outer2:for(let x=-6;x<=6;x++)for(let y=-6;y<=6;y++){
        if(satisfies([x,y])){boxFeasible=true;break outer2;}
      }
    }else{
      outer3:for(let x=-6;x<=6;x++)for(let y=-6;y<=6;y++)for(let z=-6;z<=6;z++){
        if(satisfies([x,y,z])){boxFeasible=true;break outer3;}
      }
    }
    if(boxFeasible)feasibleCount++;

    const solved=nativeAffineProduct({
      fields,entries,base:i=>scalar(baseline[i]),isolate:nativeIntegerResultBound
    });
    if(!solved)continue;
    solvedCount++;
    const out=fields.map(f=>Number(evaluateNative(solved.get(f.name),new Map())));
    if(boxFeasible){
      assert.ok(satisfies(out),`trial ${trial} failed: baseline=${baseline} out=${out} rows=${JSON.stringify(rawRows)}`);
    }
    if(satisfies(baseline)){
      assert.deepEqual(out,baseline,`trial ${trial} altered admissible baseline`);
      preservedCount++;
    }
  }
  assert.ok(solvedCount>=100,`expected substantial affine coverage, got ${solvedCount}/200`);
  assert.ok(feasibleCount>=50,`expected feasible trials, got ${feasibleCount}`);
  assert.ok(preservedCount>=5,`expected baseline preservation checks, got ${preservedCount}`);
});

test("goal-synthesized affine functions compile to independently verified standalone Linux x86-64 ELFs",{
  skip:process.platform!=="linux"||process.arch!=="x64"
},async t=>{
  const {compileNativeLinuxExecutable}=await import("../src/native-machine-linux.mjs"),
    {verifyNativeLinuxExecutable}=await import("../src/native-machine-linux-verify.mjs"),
    {spawnSync}=await import("node:child_process");
  const dir=mkdtempSync(join(tmpdir(),"gs-affine-elf-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const program=compileNative([
    "fn payout(amount:int,min_fee:int)->record(net:int,fee:int,res:int)",
    "  requires amount>=0 && amount<=10000 && min_fee>=0 && min_fee<=10000 && amount>=min_fee",
    "  ensures result.net+result.fee+result.res==amount",
    "  ensures result.net>=0 && result.net<=100",
    "  ensures result.fee>=min_fee",
    "  ensures result.res>=0 && result.res<=10000;",
    "fn payout_net(amount:int,min_fee:int)->int",
    "  requires amount>=0 && amount<=10000 && min_fee>=0 && min_fee<=10000 && amount>=min_fee",
    "  ensures result>=0 && result<=100",
    '  = field(payout(amount,min_fee),"net");'
  ].join("\n"));
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);

  const artifact=compileNativeLinuxExecutable(program,"payout_net");
  assert.equal(artifact.manifest.status,"verified");
  assert.deepEqual(verifyNativeLinuxExecutable(program,"payout_net",artifact.image),artifact.manifest);
  assert.deepEqual(compileNativeLinuxExecutable(program,"payout_net").image,artifact.image);

  const file=join(dir,"payout_net");
  writeFileSync(file,artifact.image,{mode:0o700});
  for(const [amount,min_fee] of [[0n,0n],[150n,10n],[170n,10n],[50n,5n],[1000n,900n],[10000n,0n]]){
    const input=Buffer.alloc(16);
    input.writeBigInt64LE(amount,0);
    input.writeBigInt64LE(min_fee,8);
    const res=spawnSync(file,[],{input,env:{PATH:""},timeout:3000});
    assert.equal(res.status,0,res.error?.message);
    assert.equal(res.stdout.length,8);
    const elfResult=res.stdout.readBigInt64LE(0);
    const interpResult=runNativeProgram(program,"payout_net",{amount,min_fee});
    assert.equal(elfResult,interpResult);
    assert.ok(elfResult>=0n&&elfResult<=100n);
  }
  const corrupt=Buffer.from(artifact.image);
  corrupt[artifact.manifest.computation.offset+artifact.manifest.computation.bytes-1]=0x90;
  assert.throws(()=>verifyNativeLinuxExecutable(program,"payout_net",corrupt),/GS Linux executable/);
});

test("guarded coupled affine constraints solve each active domain cleanly",async()=>{
  const source=[
    "fn tiered(mode:bool,demand:int)->record(primary:int,backup:int)",
    "  requires demand>=0 && demand<=15",
    "  ensures !mode || (result.primary>=0 && result.primary<=10 && result.backup>=0 && result.backup<=5 && result.primary+result.backup>=demand)",
    "  ensures mode || (result.primary==0 && result.backup==0);"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);
  for(const demand of [0n,7n,15n]){
    const on=runNativeProgram(program,"tiered",{mode:true,demand});
    assert.ok(on.primary>=0n&&on.primary<=10n&&on.backup>=0n&&on.backup<=5n&&on.primary+on.backup>=demand);
    const off=runNativeProgram(program,"tiered",{mode:false,demand});
    assert.deepEqual(off,{primary:0n,backup:0n});
  }
});

test("cold import of native-constructive-affine does not fail on module initialization",()=>{
  const url=new URL("../src/native-constructive-affine.mjs",import.meta.url).href;
  execFileSync(process.execPath,["--input-type=module","--eval","await import("+JSON.stringify(url)+");"],{
    encoding:"utf8",timeout:10000
  });
});

test("3-parameter coupled affine preconditions lower to verified standalone Linux x86-64 ELFs via sequential domain refinement",{
  skip:process.platform!=="linux"||process.arch!=="x64"
},async t=>{
  const {compileNativeLinuxExecutable}=await import("../src/native-machine-linux.mjs"),
    {verifyNativeLinuxExecutable}=await import("../src/native-machine-linux-verify.mjs"),
    {spawnSync}=await import("node:child_process");
  const dir=mkdtempSync(join(tmpdir(),"gs-affine-3p-elf-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const program=compileNative([
    "fn payout3(amount:int,min_fee:int,max_res:int)->record(net:int,fee:int,res:int)",
    "  requires amount>=0 && amount<=100000 && min_fee>=0 && min_fee<=100000 && max_res>=0 && max_res<=100000 && amount>=min_fee && amount<=min_fee+max_res+100",
    "  ensures result.net+result.fee+result.res==amount",
    "  ensures result.net>=0 && result.net<=100",
    "  ensures result.fee>=min_fee",
    "  ensures result.res>=0 && result.res<=max_res;",
    "fn payout3_net(amount:int,min_fee:int,max_res:int)->int",
    "  requires amount>=0 && amount<=100000 && min_fee>=0 && min_fee<=100000 && max_res>=0 && max_res<=100000 && amount>=min_fee && amount<=min_fee+max_res+100",
    "  ensures result>=0 && result<=100",
    '  = field(payout3(amount,min_fee,max_res),"net");'
  ].join("\n"));
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);

  const artifact=compileNativeLinuxExecutable(program,"payout3_net");
  assert.equal(artifact.manifest.status,"verified");
  assert.deepEqual(verifyNativeLinuxExecutable(program,"payout3_net",artifact.image),artifact.manifest);
  assert.deepEqual(compileNativeLinuxExecutable(program,"payout3_net").image,artifact.image);

  const file=join(dir,"payout3_net");
  writeFileSync(file,artifact.image,{mode:0o700});
  for(const [amount,min_fee,max_res] of [[0n,0n,0n],[150n,10n,60n],[170n,10n,60n],[50n,5n,10n],[100000n,99850n,100n]]){
    const input=Buffer.alloc(24);
    input.writeBigInt64LE(amount,0);
    input.writeBigInt64LE(min_fee,8);
    input.writeBigInt64LE(max_res,16);
    const res=spawnSync(file,[],{input,env:{PATH:""},timeout:3000});
    assert.equal(res.status,0,res.error?.message);
    assert.equal(res.stdout.length,8);
    assert.equal(res.stdout.readBigInt64LE(0),runNativeProgram(program,"payout3_net",{amount,min_fee,max_res}));
  }
  // Out-of-domain input violating amount <= min_fee + max_res + 100 must exit with code 3
  const bad=Buffer.alloc(24);
  bad.writeBigInt64LE(200n,0);bad.writeBigInt64LE(10n,8);bad.writeBigInt64LE(60n,16);
  const badRes=spawnSync(file,[],{input:bad,env:{PATH:""},timeout:3000});
  assert.equal(badRes.status,3);
  assert.equal(badRes.stdout.length,0);

  // Soundness: unbounded 3-var comparison without prior range guards must STILL be rejected!
  const unbounded=compileNative("fn bad3(a:int,b:int,c:int)->int requires a<=b+c = a;");
  assert.throws(()=>compileNativeLinuxExecutable(unbounded,"bad3"),/does not fit the signed machine word/);
});
