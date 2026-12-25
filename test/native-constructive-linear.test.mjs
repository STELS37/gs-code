import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram,evaluateNative,nativeIntegerResultBound} from "../src/native-language.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {nativeLinearProduct} from "../src/native-constructive-linear.mjs";
import {simplifyConstructiveExpression} from "../src/native-constructive-simplify.mjs";
import {encodeNativeExpressionGraph,nativeExpressionGraphStats} from "../src/native-expression-graph.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {renderNativeDeclaration} from "../src/native-source.mjs";

const schemas=["gs-code/native-v0","gs-code/native-v1"];
async function proof(program){
  const session=await createNativeEditSession({program,solver:"native"});
  try{return await session.status();}finally{await session.close();}
}

for(const schema of schemas)test("coupled linear sum and allocation declarations prove and execute with "+schema,async()=>{
  const source=[
    "fn allocate(budget:int,min_ops:int)->record(ops:int,reserve:int) requires budget>=min_ops && min_ops>=0 ensures result.ops>=min_ops ensures result.reserve>=0 ensures result.ops+result.reserve<=budget;",
    "fn split_budget(total:int,cap_a:int,cap_b:int)->record(a:int,b:int) requires total>=0 && cap_a>=0 && cap_b>=0 && cap_a+cap_b>=total ensures result.a>=0 ensures result.a<=cap_a ensures result.b>=0 ensures result.b<=cap_b ensures result.a+result.b>=total;",
    "fn pack(cap:int)->record(small:int,large:int) requires cap>=3 ensures result.small>=1 ensures result.large>=1 ensures result.small+2*result.large<=cap;",
    "fn fee_reserve(amount:int,min_fee:int)->record(net:int,fee:int) requires amount>=11*min_fee && min_fee>=1 ensures result.fee>=min_fee ensures 10*result.fee<=result.net ensures result.net+result.fee<=amount;",
    "fn ledger_reserve(balance:int,min_hold:int,max_send:int)->record(send:int,hold:int,fee:int) requires balance>=min_hold+2 && min_hold>=0 && max_send>=1 ensures result.send>=1 ensures result.send<=max_send ensures result.hold>=min_hold ensures result.fee>=1 ensures result.send+result.hold+result.fee<=balance;",
    "fn scaled_sum(t:int)->record(a:int,b:int) requires t>=5 ensures result.a>=1 ensures result.b>=2 ensures 2*result.a+2*result.b<=2*t+1;",
    "fn conditional_relation(t:int)->record(start:int,end:int) ensures t>=0 ? result.start>=t && result.end>=result.start+2 && result.end<=t+7 : result.end<=t && result.start<=result.end-3;"
  ].join("\n");
  const program=compileNative(source,{schema});
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);

  const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;

  // Differential + arbitrary precision checks
  for(const [budget,min_ops] of [[0n,0n],[10n,3n],[10n**60n,10n**59n]]){
    const r=runNativeProgram(program,"allocate",{budget,min_ops});
    assert.ok(r.ops>=min_ops&&r.reserve>=0n&&r.ops+r.reserve<=budget);
    assert.deepEqual(js.allocate(budget,min_ops),r);
  }
  for(const [total,cap_a,cap_b] of [[0n,0n,0n],[10n,10n,10n],[10n,4n,6n],[10n,7n,3n],[10n,3n,7n],[10n**50n,4n*10n**49n,7n*10n**49n]]){
    const r=runNativeProgram(program,"split_budget",{total,cap_a,cap_b});
    assert.ok(r.a>=0n&&r.a<=cap_a&&r.b>=0n&&r.b<=cap_b&&r.a+r.b>=total,`split_budget(${total},${cap_a},${cap_b}) -> (${r.a},${r.b})`);
    assert.deepEqual(js.split_budget(total,cap_a,cap_b),r);
  }
  for(const cap of [3n,4n,10n,100n,10n**70n]){
    const r=runNativeProgram(program,"pack",{cap});
    assert.ok(r.small>=1n&&r.large>=1n&&r.small+2n*r.large<=cap);
    assert.deepEqual(js.pack(cap),r);
  }
  for(const [amount,min_fee] of [[11n,1n],[1000n,5n],[11n*10n**40n,10n**40n]]){
    const r=runNativeProgram(program,"fee_reserve",{amount,min_fee});
    assert.ok(r.fee>=min_fee&&10n*r.fee<=r.net&&r.net+r.fee<=amount);
    assert.deepEqual(js.fee_reserve(amount,min_fee),r);
  }
  for(const [balance,min_hold,max_send] of [[2n,0n,1n],[100n,20n,50n],[10n**50n,10n**49n,10n**48n]]){
    const r=runNativeProgram(program,"ledger_reserve",{balance,min_hold,max_send});
    assert.ok(r.send>=1n&&r.send<=max_send&&r.hold>=min_hold&&r.fee>=1n&&r.send+r.hold+r.fee<=balance);
    assert.deepEqual(js.ledger_reserve(balance,min_hold,max_send),r);
  }
  for(const t of [5n,10n,10n**60n]){
    const r=runNativeProgram(program,"scaled_sum",{t});
    assert.ok(r.a>=1n&&r.b>=2n&&2n*r.a+2n*r.b<=2n*t+1n);
    assert.deepEqual(js.scaled_sum(t),r);
  }
  for(const t of [-(10n**60n),-10n,-1n,0n,1n,10n,10n**60n]){
    const r=runNativeProgram(program,"conditional_relation",{t});
    if(t>=0n)assert.ok(r.start>=t&&r.end>=r.start+2n&&r.end<=t+7n);
    else assert.ok(r.end<=t&&r.start<=r.end-3n);
    assert.deepEqual(js.conditional_relation(t),r);
  }
  const rendered=program.functions.map(f=>renderNativeDeclaration(f)).join("\n");
  assert.equal(compileNative(rendered,{schema}).semanticHash,program.semanticHash);
});

test("two-sided sum band with upper and lower caps proves natively",async()=>{
  const source=[
    "fn band_split(lo:int,hi:int,ca:int,cb:int)->record(a:int,b:int)",
    "  requires lo>=0 && hi>=lo && ca>=0 && cb>=0 && ca+cb>=lo",
    "  ensures result.a>=0 ensures result.a<=ca",
    "  ensures result.b>=0 ensures result.b<=cb",
    "  ensures result.a+result.b>=lo ensures result.a+result.b<=hi;"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);
  for(const [lo,hi,ca,cb] of [[0n,0n,5n,5n],[5n,7n,3n,4n],[10n,12n,2n,8n],[10n,10n,6n,6n],[100n,150n,40n,80n]]){
    const r=runNativeProgram(program,"band_split",{lo,hi,ca,cb});
    assert.ok(r.a>=0n&&r.a<=ca&&r.b>=0n&&r.b<=cb&&r.a+r.b>=lo&&r.a+r.b<=hi);
  }
});

test("fixed integer vector sum constraints prove and execute",async()=>{
  const source="fn vec_split(total:int)->ints requires total>=6 ensures ints_len(result)==3 ensures ints_get(result,0,0)>=1 ensures ints_get(result,1,0)>=2 ensures ints_get(result,2,0)>=3 ensures ints_get(result,0,0)+ints_get(result,1,0)+ints_get(result,2,0)<=total;";
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  for(const total of [6n,7n,100n,10n**50n]){
    const [a,b,c]=runNativeProgram(program,"vec_split",{total});
    assert.ok(a>=1n&&b>=2n&&c>=3n&&a+b+c<=total);
  }
});

test("guarded linear repair preserves feasible baselines and unrelated callers",async()=>{
  const source=[
    'fn split(x:int,y:int,cap:int,enforced:bool)->record(a:int,b:int,tag:int) requires cap>=0 ensures result.tag==7 = record(a:x,b:y,tag:7);',
    'fn stable(x:int,y:int,cap:int,enforced:bool)->int requires cap>=0 ensures result==7 = field(split(x,y,cap,enforced),"tag");'
  ].join("\n");
  const session=await createNativeEditSession({source,solver:"native"});
  try{
    const repair=await session.repair({
      expectedRevision:0,
      goals:["split when enforced: result.a>=0 && result.b>=0 && result.a+result.b<=cap"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.candidateSites,0);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await session.accept({expectedRevision:0,id:repair.preview.id});
    for(const x of [-5,0,3,8])for(const y of [-4,0,2,7])for(const cap of [0,5,10])for(const enforced of [false,true]){
      const r=(await session.run({expectedRevision:1,function:"split",arguments:{x,y,cap,enforced}})).value;
      assert.equal(r.tag,"7");
      const a=BigInt(r.a),b=BigInt(r.b);
      if(enforced)assert.ok(a>=0n&&b>=0n&&a+b<=BigInt(cap));
      if(!enforced||(x>=0&&y>=0&&x+y<=cap))assert.deepEqual(r,{a:String(x),b:String(y),tag:"7"});
      assert.equal((await session.run({expectedRevision:1,function:"stable",arguments:{x,y,cap,enforced}})).value,"7");
    }
  }finally{await session.close();}
});

test("infeasible coupled linear system is never admitted as proven",async()=>{
  const source="fn impossible(t:int)->record(a:int,b:int) ensures result.a>=t ensures result.b>=t ensures result.a+result.b<=2*t-1;";
  const program=compileNative(source);
  const status=await proof(program);
  assert.notEqual(status.status,"proven");
});

test("exhaustive small-domain coupled linear systems match independent brute-force oracle",async()=>{
  // 2-variable systems with coefficients in {-1, 0, 1} and bounds in [-3, 3]
  const templates=[
    (c1,c2,c3)=>`fn f()->record(a:int,b:int) ensures result.a>=${c1} ensures result.b>=${c2} ensures result.a+result.b<=${c3};`,
    (c1,c2,c3)=>`fn f()->record(a:int,b:int) ensures result.a>=0 ensures result.a<=${c1} ensures result.b>=0 ensures result.b<=${c2} ensures result.a+result.b>=${c3};`,
    (c1,c2,c3)=>`fn f()->record(a:int,b:int) ensures result.a>=${c1} ensures result.b>=${c2} ensures result.a+2*result.b<=${c3};`
  ];
  let checked=0,feasible=0;
  for(let t=0;t<templates.length;t++){
    for(let c1=0;c1<=3;c1++)for(let c2=0;c2<=3;c2++)for(let c3=0;c3<=6;c3++){
      // Independent brute-force existence check over [-5..10]
      let exists=false;
      for(let a=-5;a<=10&&!exists;a++)for(let b=-5;b<=10&&!exists;b++){
        const ok=t===0?(a>=c1&&b>=c2&&a+b<=c3):
          t===1?(a>=0&&a<=c1&&b>=0&&b<=c2&&a+b>=c3):
          (a>=c1&&b>=c2&&a+2*b<=c3);
        if(ok)exists=true;
      }
      const prog=compileNative(templates[t](c1,c2,c3));
      const r=runNativeProgram(prog,"f",{});
      const a=Number(r.a),b=Number(r.b);
      const ok=t===0?(a>=c1&&b>=c2&&a+b<=c3):
        t===1?(a>=0&&a<=c1&&b>=0&&b<=c2&&a+b>=c3):
        (a>=c1&&b>=c2&&a+2*b<=c3);
      if(exists){assert.equal(ok,true,`template ${t} (${c1},${c2},${c3}) produced (${a},${b})`);feasible++;}
      else assert.equal(ok,false,`infeasible template ${t} (${c1},${c2},${c3}) must not satisfy`);
      checked++;
    }
  }
  assert.equal(checked,3*4*4*7);
  assert.ok(feasible>100);
});

test("one-sided scaled scalar inequalities prove without division and match JS codegen",async()=>{
  const source=[
    "fn ceil_third(t:int)->int ensures 3*result>=t;",
    "fn strict_fifth(t:int)->int ensures 5*result>t;",
    "fn floor_quarter(t:int)->int ensures 4*result<=t;",
    "fn strict_upper(t:int)->int ensures 7*result<t;"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);
  const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;
  for(const t of [-(10n**60n),-13n,-1n,0n,1n,13n,10n**60n]){
    const r1=runNativeProgram(program,"ceil_third",{t});
    assert.ok(3n*r1>=t);assert.equal(js.ceil_third(t),r1);
    const r2=runNativeProgram(program,"strict_fifth",{t});
    assert.ok(5n*r2>t);assert.equal(js.strict_fifth(t),r2);
    const r3=runNativeProgram(program,"floor_quarter",{t});
    assert.ok(4n*r3<=t);assert.equal(js.floor_quarter(t),r3);
    const r4=runNativeProgram(program,"strict_upper",{t});
    assert.ok(7n*r4<t);assert.equal(js.strict_upper(t),r4);
  }
});

test("unimodular Bezout-Hermite Diophantine equalities and exact conservation prove natively",async()=>{
  const source=[
    "fn dioph2(t:int)->record(x:int,y:int) ensures 2*result.x+3*result.y==t;",
    "fn dioph2_nonneg(t:int)->record(x:int,y:int) ensures 2*result.x+3*result.y==t ensures result.x>=0;",
    "fn dioph2_scaled_nonneg(t:int)->record(x:int,y:int) requires t>=0 ensures 2*result.x+3*result.y==6*t ensures result.x>=0 ensures result.y>=0;",
    "fn dioph3(t:int)->record(x:int,y:int,z:int) ensures 6*result.x+10*result.y+15*result.z==t;",
    "fn exact_split(total:int,ca:int,cb:int)->record(a:int,b:int) requires total>=0 && ca>=0 && cb>=0 && ca+cb>=total ensures result.a>=0 ensures result.a<=ca ensures result.b>=0 ensures result.b<=cb ensures result.a+result.b==total;",
    "fn exact_escrow(amount:int,min_fee:int)->record(net:int,fee:int) requires amount>=11*min_fee && min_fee>=1 ensures result.fee>=min_fee ensures 10*result.fee<=result.net ensures result.net+result.fee==amount;",
    "fn nonunit_ineq(t:int)->record(x:int,y:int) ensures 2*result.x+3*result.y>=t ensures result.x>=0 ensures result.y>=0;"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);
  const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;

  for(const t of [-(10n**50n),-7n,-1n,0n,1n,7n,10n**50n]){
    const r2=runNativeProgram(program,"dioph2",{t});
    assert.equal(2n*r2.x+3n*r2.y,t);assert.deepEqual(js.dioph2(t),r2);
    const rn=runNativeProgram(program,"dioph2_nonneg",{t});
    assert.equal(2n*rn.x+3n*rn.y,t);assert.ok(rn.x>=0n);assert.deepEqual(js.dioph2_nonneg(t),rn);
    const r3=runNativeProgram(program,"dioph3",{t});
    assert.equal(6n*r3.x+10n*r3.y+15n*r3.z,t);assert.deepEqual(js.dioph3(t),r3);
    const ri=runNativeProgram(program,"nonunit_ineq",{t});
    assert.ok(2n*ri.x+3n*ri.y>=t&&ri.x>=0n&&ri.y>=0n);assert.deepEqual(js.nonunit_ineq(t),ri);
  }
  for(const t of [0n,1n,17n,10n**40n]){
    const r=runNativeProgram(program,"dioph2_scaled_nonneg",{t});
    assert.equal(2n*r.x+3n*r.y,6n*t);assert.ok(r.x>=0n&&r.y>=0n);assert.deepEqual(js.dioph2_scaled_nonneg(t),r);
  }
  for(const [total,ca,cb] of [[0n,0n,0n],[10n,4n,6n],[10n,7n,5n],[10n**40n,4n*10n**39n,7n*10n**39n]]){
    const r=runNativeProgram(program,"exact_split",{total,ca,cb});
    assert.ok(r.a>=0n&&r.a<=ca&&r.b>=0n&&r.b<=cb&&r.a+r.b===total);assert.deepEqual(js.exact_split(total,ca,cb),r);
  }
  for(const [amount,min_fee] of [[11n,1n],[1000n,5n],[11n*10n**30n,10n**30n]]){
    const r=runNativeProgram(program,"exact_escrow",{amount,min_fee});
    assert.ok(r.fee>=min_fee&&10n*r.fee<=r.net&&r.net+r.fee===amount);assert.deepEqual(js.exact_escrow(amount,min_fee),r);
  }
});

test("infeasible Diophantine parity equation is rejected",()=>{
  assert.throws(
    ()=>compileNative("fn bad(t:int)->record(x:int,y:int) ensures 2*result.x+4*result.y==2*t+1;"),
    /expected a body or a constructive result/
  );
});

test("existential disjunctive coupled product specs prove across infeasible-first and partial-domain branches",async()=>{
  const source=[
    "fn disj_coupled(t:int)->record(a:int,b:int) ensures (result.a>=t && result.b>=result.a+1) || (result.a<=-t && result.b<=result.a-1);",
    "fn disj_first_infeas(t:int)->record(a:int,b:int) ensures (result.a>=t && result.a<=t-1 && result.b>=0) || (result.a>=t && result.b>=result.a+1);",
    "fn disj_partial(t:int)->record(a:int,b:int) ensures (result.a>=t && result.a<=5 && result.b>=result.a+1) || (result.a>=t && result.a>=6 && result.b>=result.a+2);"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);
  for(const t of [-(10n**40n),-10n,0n,5n,6n,100n,10n**40n]){
    const r1=runNativeProgram(program,"disj_coupled",{t});
    assert.ok((r1.a>=t&&r1.b>=r1.a+1n)||(r1.a<=-t&&r1.b<=r1.a-1n));
    const r2=runNativeProgram(program,"disj_first_infeas",{t});
    assert.ok(r2.a>=t&&r2.b>=r2.a+1n);
    const r3=runNativeProgram(program,"disj_partial",{t});
    assert.ok((r3.a>=t&&r3.a<=5n&&r3.b>=r3.a+1n)||(r3.a>=t&&r3.a>=6n&&r3.b>=r3.a+2n));
  }
});

test("guarded repair works in 1 candidate on Diophantine, scaled scalar, and disjunctive specs while preserving baseline",async()=>{
  const cases=[
    ["fn pair(x:int,y:int,t:int,enforced:bool)->record(x:int,y:int) = record(x:x,y:y);",
      "pair when enforced: 2*result.x+3*result.y==t",
      "pair",
      [{x:1,y:1,t:5,enforced:true,preserve:true},{x:0,y:0,t:5,enforced:true,preserve:false},{x:0,y:0,t:5,enforced:false,preserve:true}],
      (a,r)=>2n*BigInt(r.x)+3n*BigInt(r.y)===BigInt(a.t)],
    ["fn lift(x:int,t:int,enforced:bool)->int = x;",
      "lift when enforced: 3*result>=t",
      "lift",
      [{x:4,t:10,enforced:true,preserve:true},{x:1,t:10,enforced:true,preserve:false},{x:1,t:10,enforced:false,preserve:true}],
      (a,r)=>3n*BigInt(r)>=BigInt(a.t)],
    ["fn pick(a:int,b:int,t:int,enforced:bool)->record(a:int,b:int) = record(a:a,b:b);",
      "pick when enforced: (result.a>=t && result.b>=result.a+1) || (result.a<=-t && result.b<=result.a-1)",
      "pick",
      [{a:-10,b:-12,t:5,enforced:true,preserve:true},{a:0,b:0,t:5,enforced:true,preserve:false},{a:0,b:0,t:5,enforced:false,preserve:true}],
      (a,r)=>{const ra=BigInt(r.a),rb=BigInt(r.b),t=BigInt(a.t);return (ra>=t&&rb>=ra+1n)||(ra<=-t&&rb<=ra-1n);}]
  ];
  for(const [source,goal,fn,samples,check] of cases){
    const session=await createNativeEditSession({source,solver:"native"});
    try{
      const repair=await session.repair({expectedRevision:0,goals:[goal],maxCandidates:1,reuseResearch:false});
      assert.equal(repair.status,"solution",fn+": "+JSON.stringify(repair.attempts));
      assert.equal(repair.candidatesTried,1);
      assert.equal(repair.candidateSites,0);
      assert.equal(repair.preview.taskGoals.status,"proven");
      await session.accept({expectedRevision:0,id:repair.preview.id});
      for(const s of samples){
        const args={...s};delete args.preserve;
        const val=(await session.run({expectedRevision:1,function:fn,arguments:args})).value;
        if(s.enforced)assert.ok(check(s,val),fn+" failed check for "+JSON.stringify(s)+" -> "+JSON.stringify(val));
        if(s.preserve){
          if(typeof val==="object"){
            for(const k of Object.keys(val))assert.equal(val[k],String(s[k]),fn+" did not preserve baseline "+k);
          }else assert.equal(val,String(s.x),fn+" did not preserve scalar baseline");
        }
      }
    }finally{await session.close();}
  }
});

test("unimodular bijection pivot reduction proves coprime non-unit two-sided inequality bands natively",async()=>{
  const source=[
    "fn band2(lo:int,hi:int)->record(x:int,y:int) requires lo<=hi ensures 2*result.x+3*result.y>=lo ensures 2*result.x+3*result.y<=hi;",
    "fn band2_nonneg(lo:int,hi:int)->record(x:int,y:int) requires lo<=hi ensures 2*result.x+3*result.y>=lo ensures 2*result.x+3*result.y<=hi ensures result.x>=0;",
    "fn band3(lo:int,hi:int)->record(x:int,y:int,z:int) requires lo<=hi ensures 6*result.x+10*result.y+15*result.z>=lo ensures 6*result.x+10*result.y+15*result.z<=hi;"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);
  const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;
  for(const [lo,hi] of [[-(10n**50n),-(10n**50n)+7n],[-13n,-5n],[0n,0n],[1n,2n],[10n**50n,10n**50n+9n]]){
    const r2=runNativeProgram(program,"band2",{lo,hi});
    assert.ok(2n*r2.x+3n*r2.y>=lo&&2n*r2.x+3n*r2.y<=hi);
    assert.deepEqual(js.band2(lo,hi),r2);
    const rn=runNativeProgram(program,"band2_nonneg",{lo,hi});
    assert.ok(2n*rn.x+3n*rn.y>=lo&&2n*rn.x+3n*rn.y<=hi&&rn.x>=0n);
    assert.deepEqual(js.band2_nonneg(lo,hi),rn);
    const r3=runNativeProgram(program,"band3",{lo,hi});
    assert.ok(6n*r3.x+10n*r3.y+15n*r3.z>=lo&&6n*r3.x+10n*r3.y+15n*r3.z<=hi);
    assert.deepEqual(js.band3(lo,hi),r3);
  }
});

test("guarded repair synthesizes non-unit coprime inequality band in 1 candidate while preserving baseline",async()=>{
  const source="fn band(x:int,y:int,lo:int,hi:int,enforced:bool)->record(x:int,y:int) requires lo<=hi = record(x:x,y:y);";
  const session=await createNativeEditSession({source,solver:"native"});
  try{
    const repair=await session.repair({
      expectedRevision:0,
      goals:["band when enforced: 2*result.x+3*result.y>=lo && 2*result.x+3*result.y<=hi"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.candidateSites,0);
    assert.equal(repair.preview.taskGoals.status,"proven");
    await session.accept({expectedRevision:0,id:repair.preview.id});
    for(const s of [
      {x:2,y:1,lo:6,hi:8,enforced:true,preserve:true},
      {x:0,y:0,lo:6,hi:8,enforced:true,preserve:false},
      {x:0,y:0,lo:6,hi:8,enforced:false,preserve:true}
    ]){
      const args={...s};delete args.preserve;
      const val=(await session.run({expectedRevision:1,function:"band",arguments:args})).value;
      if(s.enforced){
        const comb=2n*BigInt(val.x)+3n*BigInt(val.y);
        assert.ok(comb>=BigInt(s.lo)&&comb<=BigInt(s.hi),JSON.stringify({s,val}));
      }
      if(s.preserve){
        assert.equal(val.x,String(s.x));
        assert.equal(val.y,String(s.y));
      }
    }
  }finally{await session.close();}
});

test("algebraic and structural simplifier eliminates dead branches, beta-redexes, and redundant clamps",async()=>{
  // Direct unit check on affine cancellation + beta-reduction + branch folding.
  const t={op:"var",name:"t",type:"int"};
  const sub={op:"sub",args:[t,{op:"literal",type:"int",value:"1"}],type:"int"};
  const cmp={op:"lt",args:[sub,t],type:"bool"}; // (t - 1) < t === true
  const rec={op:"record",args:[{op:"literal",type:"text",value:"a"},t,{op:"literal",type:"text",value:"b"},{op:"literal",type:"int",value:"3"}],type:"record(a:int,b:int)"};
  const fld={op:"field",args:[rec,{op:"literal",type:"text",value:"a"}],type:"int"};
  const expr={op:"if",args:[cmp,fld,{op:"literal",type:"int",value:"99"}],type:"int"};
  const simplified=simplifyConstructiveExpression(expr);
  assert.equal(simplified.op,"var");
  assert.equal(simplified.name,"t");

  // End-to-end compilation & graph size checks on nested records, choice payloads, and abs-distance.
  const source=[
    "fn nested(total:int)->record(pair:record(a:int,b:int),sum:int) requires total>=10 ensures result.pair.a>=2 ensures result.pair.b>=3 ensures result.sum==result.pair.a+result.pair.b ensures result.sum<=total;",
    "fn chosen(amount:int,min_fee:int)->choice(ok:record(net:int,fee:int),err:int) requires min_fee>=1 ensures amount>=11*min_fee ? match(result, ok(p): p.fee>=min_fee && 10*p.fee<=p.net && p.net+p.fee==amount, err(e): false) : match(result, ok(p): false, err(e): e==-1);",
    "fn disj_small(t:int)->record(a:int,b:int) ensures (result.a>=t && result.b>=result.a+1) || (result.a<=-t && result.b<=result.a-1);",
    "fn abs_dist(t:int)->int ensures result-t>=-2 && result-t<=2 && result!=t;"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);

  const byName=Object.fromEntries(program.functions.map(f=>[f.name,nativeExpressionGraphStats(encodeNativeExpressionGraph([f.body]))]));
  assert.ok(byName.nested.nodes<=12,"nested record should simplify cleanly: "+JSON.stringify(byName.nested));
  assert.ok(byName.disj_small.nodes<=8,"disj_small should collapse to unconditional branch: "+JSON.stringify(byName.disj_small));
  assert.ok(byName.abs_dist.nodes<=20,"abs_dist should collapse to compact if: "+JSON.stringify(byName.abs_dist));

  const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;
  for(const total of [10n,25n,10n**40n]){
    const r=runNativeProgram(program,"nested",{total});
    assert.ok(r.pair.a>=2n&&r.pair.b>=3n&&r.sum===r.pair.a+r.pair.b&&r.sum<=total);
    assert.deepEqual(js.nested(total),r);
  }
  for(const [amount,min_fee] of [[5n,1n],[11n,1n],[1000n,5n],[11n*10n**30n,10n**30n]]){
    const r=runNativeProgram(program,"chosen",{amount,min_fee});
    if(amount>=11n*min_fee)assert.ok(r.tag==="ok"&&r.value.fee>=min_fee&&10n*r.value.fee<=r.value.net&&r.value.net+r.value.fee===amount);
    else assert.ok(r.tag==="err"&&r.value===-1n);
    assert.equal(js.chosen(amount,min_fee).tag,r.tag);
    assert.deepEqual(js.chosen(amount,min_fee).value,r.value);
  }
  for(const t of [-(10n**40n),-1n,0n,1n,10n**40n]){
    const r=runNativeProgram(program,"abs_dist",{t});
    assert.ok(r-t>=-2n&&r-t<=2n&&r!==t);
    assert.equal(js.abs_dist(t),r);
  }
});

test("unified LIFO trace handles interleaved unimodular and FM eliminations without crashing",async()=>{
  const source="fn band3_nonneg(lo:int,hi:int)->record(x:int,y:int,z:int) requires lo<=hi ensures 2*result.x+3*result.y+5*result.z>=lo ensures 2*result.x+3*result.y+5*result.z<=hi ensures result.x>=0 ensures result.y>=0;";
  const program=compileNative(source);
  for(const [lo,hi] of [[-10n,-5n],[-1n,0n],[0n,0n],[1n,1n],[7n,10n],[100n,105n],[10n**30n,10n**30n+9n]]){
    const r=runNativeProgram(program,"band3_nonneg",{lo,hi});
    const v=2n*r.x+3n*r.y+5n*r.z;
    assert.ok(v>=lo&&v<=hi&&r.x>=0n&&r.y>=0n,JSON.stringify({lo,hi,r,v},(_,x)=>typeof x==="bigint"?x.toString():x));
  }
});

test("path-sensitive simplifier and affine canonicalizer compress multi-branch and 3-way choice specs",async()=>{
  const source=[
    "fn clamp_var(x:int,lo:int,hi:int)->int requires lo<=hi ensures result>=lo && result<=hi && (x>=lo && x<=hi ? result==x : true);",
    "fn choice_3way(x:int)->choice(neg:int,zero:int,pos:int) ensures x<0 ? match(result, neg(v): v==-x && v>0, zero(v): false, pos(v): false) : x==0 ? match(result, neg(v): false, zero(v): v==0, pos(v): false) : match(result, neg(v): false, zero(v): false, pos(v): v==x && v>0);",
    "fn cond_disj_nested(t:int,k:int)->record(a:int,b:int) requires k>=1 ensures (result.a>=t && result.a<=t+k && result.b>=result.a+1) || (result.a>=t+k && result.b>=result.a+2);",
    "fn two_eq_3var(s:int,t:int)->record(x:int,y:int,z:int) ensures result.x+result.y+result.z==s ensures result.x+2*result.y+3*result.z==t;"
  ].join("\n");
  const program=compileNative(source);
  const status=await proof(program);
  assert.equal(status.status,"proven",JSON.stringify(status));
  assert.equal(status.verification.solverInitialized,false);

  const byName=Object.fromEntries(program.functions.map(f=>[f.name,nativeExpressionGraphStats(encodeNativeExpressionGraph([f.body]))]));
  assert.ok(byName.clamp_var.nodes<=34,"clamp_var bloated: "+JSON.stringify(byName.clamp_var));
  assert.ok(byName.choice_3way.nodes<=26,"choice_3way bloated: "+JSON.stringify(byName.choice_3way));
  assert.ok(byName.cond_disj_nested.nodes<=24,"cond_disj_nested bloated: "+JSON.stringify(byName.cond_disj_nested));

  const js=(await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)))).nativeFunctions;
  for(const [x,lo,hi] of [[-10n,0n,5n],[3n,0n,5n],[10n,0n,5n],[10n**30n,0n,10n**30n]]){
    const r=runNativeProgram(program,"clamp_var",{x,lo,hi});
    assert.ok(r>=lo&&r<=hi&&(!(x>=lo&&x<=hi)||r===x));
    assert.equal(js.clamp_var(x,lo,hi),r);
  }
  for(const x of [-(10n**30n),-1n,0n,1n,10n**30n]){
    const r=runNativeProgram(program,"choice_3way",{x});
    if(x<0n)assert.ok(r.tag==="neg"&&r.value===-x&&r.value>0n);
    else if(x===0n)assert.ok(r.tag==="zero"&&r.value===0n);
    else assert.ok(r.tag==="pos"&&r.value===x&&r.value>0n);
    assert.equal(js.choice_3way(x).tag,r.tag);
    assert.equal(js.choice_3way(x).value,r.value);
  }
  for(const [s,t] of [[0n,0n],[10n,23n],[-(10n**30n),10n**30n]]){
    const r=runNativeProgram(program,"two_eq_3var",{s,t});
    assert.equal(r.x+r.y+r.z,s);
    assert.equal(r.x+2n*r.y+3n*r.z,t);
    assert.deepEqual(js.two_eq_3var(s,t),r);
  }
});

test("min/max lattice simplifier flattens nested extrema and eliminates duplicates and absorption",async()=>{
  const {simplifyConstructiveExpression}=await import("../src/native-constructive-simplify.mjs");
  const lit=v=>({op:"literal",type:"int",value:String(v)});
  const v=n=>({op:"var",type:"int",name:n});
  const max=(a,b)=>({op:"if",type:"int",args:[{op:"gte",type:"bool",args:[a,b]},a,b]});
  const min=(a,b)=>({op:"if",type:"int",args:[{op:"lte",type:"bool",args:[a,b]},a,b]});

  // max(max(a, 0), max(b, 0)) -> flattens duplicate 0
  const nested=max(max(v("a"),lit(0)),max(v("b"),lit(0)));
  const s1=simplifyConstructiveExpression(nested);
  const st1=nativeExpressionGraphStats(encodeNativeExpressionGraph([s1]));
  assert.ok(st1.nodes<nativeExpressionGraphStats(encodeNativeExpressionGraph([nested])).nodes);

  // max(a, min(a, b)) -> a (lattice absorption)
  const absorbed=max(v("a"),min(v("a"),v("b")));
  assert.deepEqual(simplifyConstructiveExpression(absorbed),v("a"));

  // min(a, max(a, b)) -> a (dual absorption)
  const absorbedDual=min(v("a"),max(v("a"),v("b")));
  assert.deepEqual(simplifyConstructiveExpression(absorbedDual),v("a"));

  // max(max(a, 5), 2) -> max(a, 5) (constant folding inside nest)
  const cfold=max(max(v("a"),lit(5)),lit(2));
  const sc=simplifyConstructiveExpression(cfold);
  assert.equal(nativeExpressionGraphStats(encodeNativeExpressionGraph([sc])).depth,2);

  // pack2 fresh declaration compresses from 14/32 to <= 10/20
  const p=compileNative("fn pack2(a:int,b:int)->record(x:int,y:int) requires a>=0 && b>=0 ensures result.x+2*result.y>=a ensures 2*result.x+result.y>=b ensures result.x>=0 ensures result.y>=0;");
  assert.equal((await proof(p)).status,"proven");
  const pg=nativeExpressionGraphStats(encodeNativeExpressionGraph([p.functions[0].body]));
  assert.ok(pg.nodes<=10&&pg.expandedNodes<=20,"pack2 bloated: "+JSON.stringify(pg));
});

test("guarded repair on tight multi-inequality scaled system proves in 1 candidate and preserves baseline",async()=>{
  const source=
    'fn pack2(x:int,y:int,a:int,b:int,enforced:bool)->record(x:int,y:int,tag:int) requires a>=0 && b>=0 ensures result.tag==29=record(x:x,y:y,tag:29); '+
    'fn caller(x:int,y:int,a:int,b:int,enforced:bool)->int requires a>=0 && b>=0 ensures result==29=field(pack2(x,y,a,b,enforced),"tag");';
  const session=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await session.repair({
      expectedRevision:0,
      goals:["pack2 when enforced: result.x+2*result.y>=a && 2*result.x+result.y>=b && result.x>=0 && result.y>=0"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await session.accept({expectedRevision:0,id:repair.preview.id});
    for(const [x,y,a,b,enforced] of [[0,0,0,0,true],[1,2,5,10,true],[10,10,5,10,true],[0,0,10n**30n,10n**29n,true],[2,3,5,10,false]]){
      const v=(await session.run({expectedRevision:1,function:"pack2",arguments:{x,y,a,b,enforced}})).value;
      assert.equal(v.tag,"29");
      const vx=BigInt(v.x),vy=BigInt(v.y),ba=BigInt(a),bb=BigInt(b);
      if(enforced)assert.ok(vx>=0n&&vy>=0n&&vx+2n*vy>=ba&&2n*vx+vy>=bb);
      if(!enforced||(BigInt(x)>=0n&&BigInt(y)>=0n&&BigInt(x)+2n*BigInt(y)>=ba&&2n*BigInt(x)+BigInt(y)>=bb))
        assert.deepEqual(v,{x:String(x),y:String(y),tag:"29"});
      assert.equal((await session.run({expectedRevision:1,function:"caller",arguments:{x,y,a,b,enforced}})).value,"29");
    }
  }finally{await session.close();}
});

test("degree-aware unimodular Bezout pair selection proves 3-var coupled non-unit band natively in fresh and guarded repair modes",async()=>{
  const freshSrc="fn band3(lo:int,hi:int)->record(x:int,y:int,z:int) requires lo<=hi ensures 2*result.x+3*result.y+5*result.z>=lo ensures 2*result.x+3*result.y+5*result.z<=hi ensures result.x>=0 ensures result.y>=0;";
  const p=compileNative(freshSrc);
  const st=await proof(p);
  assert.equal(st.status,"proven",JSON.stringify(st));
  assert.equal(st.verification.solverInitialized,false);
  const g=nativeExpressionGraphStats(encodeNativeExpressionGraph([p.functions[0].body]));
  assert.ok(g.nodes<=16&&g.expandedNodes<=35&&g.depth<=6,"3var-band bloated: "+JSON.stringify(g));

  const repairSrc=
    'fn band3(x:int,y:int,z:int,lo:int,hi:int,enforced:bool)->record(x:int,y:int,z:int,tag:int) requires lo<=hi ensures result.tag==37=record(x:x,y:y,z:z,tag:37); '+
    'fn caller(x:int,y:int,z:int,lo:int,hi:int,enforced:bool)->int requires lo<=hi ensures result==37=field(band3(x,y,z,lo,hi,enforced),"tag");';
  const sess=await createNativeEditSession({program:compileNative(repairSrc),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["band3 when enforced: 2*result.x+3*result.y+5*result.z>=lo && 2*result.x+3*result.y+5*result.z<=hi && result.x>=0 && result.y>=0"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    for(const [x,y,z,lo,hi,enforced] of [[0,0,0,7,10,true],[1,1,1,7,10,true],[0,0,0,-10,-5,true],[0,0,0,10n**30n,10n**30n+9n,true],[2,3,4,7,10,false]]){
      const v=(await sess.run({expectedRevision:1,function:"band3",arguments:{x,y,z,lo,hi,enforced}})).value;
      assert.equal(v.tag,"37");
      const comb=2n*BigInt(v.x)+3n*BigInt(v.y)+5n*BigInt(v.z);
      if(enforced)assert.ok(comb>=BigInt(lo)&&comb<=BigInt(hi)&&BigInt(v.x)>=0n&&BigInt(v.y)>=0n);
      const origComb=2n*BigInt(x)+3n*BigInt(y)+5n*BigInt(z);
      if(!enforced||(BigInt(x)>=0n&&BigInt(y)>=0n&&origComb>=BigInt(lo)&&origComb<=BigInt(hi)))
        assert.deepEqual(v,{x:String(x),y:String(y),z:String(z),tag:"37"});
      assert.equal((await sess.run({expectedRevision:1,function:"caller",arguments:{x,y,z,lo,hi,enforced}})).value,"37");
    }
  }finally{await sess.close();}
});

test("constant-offset extremum dominance and parallel dominated-row pruning compress redundant linear specs",async()=>{
  const t={op:"var",name:"t",type:"int"};
  const tPlus5={op:"add",type:"int",args:[t,{op:"literal",type:"int",value:"5"}]};
  const tMinus3={op:"sub",type:"int",args:[t,{op:"literal",type:"int",value:"3"}]};
  const maxDom={op:"if",type:"int",args:[{op:"gte",type:"bool",args:[t,tPlus5]},t,tPlus5]};
  const s1=simplifyConstructiveExpression(maxDom);
  assert.equal(nativeExpressionGraphStats(encodeNativeExpressionGraph([s1])).nodes,nativeExpressionGraphStats(encodeNativeExpressionGraph([tPlus5])).nodes);
  const minDom={op:"if",type:"int",args:[{op:"lte",type:"bool",args:[tMinus3,tPlus5]},tMinus3,tPlus5]};
  const s2=simplifyConstructiveExpression(minDom);
  assert.equal(nativeExpressionGraphStats(encodeNativeExpressionGraph([s2])).nodes,nativeExpressionGraphStats(encodeNativeExpressionGraph([tMinus3])).nodes);

  const src=[
    "fn dom_bounds(t:int)->record(a:int,b:int) ensures result.a+result.b<=t+10 ensures result.a+result.b<=t+3 ensures result.a+result.b>=t-5 ensures result.a+result.b>=t-1 ensures result.a>=0 ensures result.a>=2;",
    "fn budget5(total:int)->record(a:int,b:int,c:int,d:int,e:int) requires total>=15 ensures result.a>=1 ensures result.b>=2 ensures result.c>=3 ensures result.d>=4 ensures result.e>=5 ensures result.a+result.b+result.c+result.d+result.e<=total+5 ensures result.a+result.b+result.c+result.d+result.e<=total;",
    "fn dioph_sys(s:int,t:int)->record(x:int,y:int,z:int) ensures 2*result.x+3*result.y+5*result.z==s ensures 4*result.x+6*result.y+11*result.z==t;"
  ].join("\n");
  const p=compileNative(src);
  const st=await proof(p);
  assert.equal(st.status,"proven",JSON.stringify(st));
  assert.equal(st.verification.solverInitialized,false);

  for(const tv of [-10n,0n,15n,10n**30n]){
    const r=runNativeProgram(p,"dom_bounds",{t:tv});
    assert.ok(r.a+r.b<=tv+3n&&r.a+r.b>=tv-1n&&r.a>=2n);
  }
  for(const total of [15n,20n,10n**30n]){
    const r=runNativeProgram(p,"budget5",{total});
    assert.ok(r.a>=1n&&r.b>=2n&&r.c>=3n&&r.d>=4n&&r.e>=5n&&r.a+r.b+r.c+r.d+r.e<=total);
  }
  for(const [sv,tv] of [[0n,0n],[10n,17n],[-(10n**20n),10n**20n]]){
    const r=runNativeProgram(p,"dioph_sys",{s:sv,t:tv});
    assert.ok(2n*r.x+3n*r.y+5n*r.z===sv&&4n*r.x+6n*r.y+11n*r.z===tv);
  }
});

test("exact affine division, anti-parallel equality promotion, and requires-driven offset implication prove and compress",async()=>{
  const src=[
    "fn tight_band(t:int)->record(x:int,y:int) ensures 2*result.x+3*result.y>=t ensures 2*result.x+3*result.y<=t ensures result.x>=0;",
    "fn div_eq(a:int,b:int)->record(x:int,y:int) ensures 2*result.x+2*result.y==4*a+6*b+2 ensures result.x>=0;",
    "fn div_ineq(a:int,b:int)->record(x:int,y:int) requires a>=0 && b>=0 ensures 2*result.x+2*result.y<=4*a+6*b+3 ensures result.x>=a ensures result.y>=b;",
    "fn offset_pre(a:int,b:int)->record(x:int,y:int) requires a>=10 && b>=5 ensures result.x>=a-3 ensures result.x>=0 ensures result.y>=b-2 ensures result.y>=0 ensures result.x+result.y<=a+b;",
    "fn disj_pre(x:int)->int requires x>=5 ensures (x>=0 && result==x+1) || (x<0 && result==0);",
    "fn two_bands(s:int,t:int)->record(w:int,x:int,y:int,z:int) ensures 2*result.w+3*result.x>=s ensures 2*result.w+3*result.x<=s ensures 5*result.y+7*result.z>=t ensures 5*result.y+7*result.z<=t;"
  ].join("\n");
  const p=compileNative(src);
  const st=await proof(p);
  assert.equal(st.status,"proven",JSON.stringify(st));
  assert.equal(st.verification.solverInitialized,false);

  const stats=name=>nativeExpressionGraphStats(encodeNativeExpressionGraph([p.functions.find(f=>f.name===name).body]));
  assert.ok(stats("div_ineq").nodes<=5&&stats("div_ineq").depth<=1);
  assert.ok(stats("offset_pre").nodes<=8&&stats("offset_pre").depth<=2);
  assert.ok(stats("disj_pre").nodes<=3&&stats("disj_pre").depth<=1);
  assert.ok(stats("two_bands").nodes<=12&&stats("two_bands").depth<=2);

  for(const [a,b] of [[10n,5n],[100n,50n],[10n**30n,10n**29n]]){
    const r=runNativeProgram(p,"offset_pre",{a,b});
    assert.ok(r.x>=a-3n&&r.x>=0n&&r.y>=b-2n&&r.y>=0n&&r.x+r.y<=a+b);
    const d=runNativeProgram(p,"div_ineq",{a,b});
    assert.ok(2n*d.x+2n*d.y<=4n*a+6n*b+3n&&d.x>=a&&d.y>=b);
    const e=runNativeProgram(p,"div_eq",{a,b});
    assert.ok(2n*e.x+2n*e.y===4n*a+6n*b+2n&&e.x>=0n);
  }
  assert.equal(runNativeProgram(p,"disj_pre",{x:10n**30n}),10n**30n+1n);
  assert.throws(
    ()=>compileNative("fn bad_div(a:int,b:int)->record(x:int,y:int) ensures 2*result.x+2*result.y==4*a+6*b+1;"),
    /expected a body or a constructive result/
  );
});

test("guarded repair with requires forwarding and exact affine division proves in 1 candidate",async()=>{
  const source=
    'fn alloc(x:int,y:int,a:int,b:int,enforced:bool)->record(x:int,y:int,tag:int) requires a>=0 && b>=0 ensures result.tag==43=record(x:x,y:y,tag:43); '+
    'fn caller(x:int,y:int,a:int,b:int,enforced:bool)->int requires a>=0 && b>=0 ensures result==43=field(alloc(x,y,a,b,enforced),"tag");';
  const sess=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["alloc when enforced: 2*result.x+2*result.y<=4*a+6*b+3 && result.x>=a && result.y>=b"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    for(const [x,y,a,b,enforced] of [[0,0,0,0,true],[0,0,7,11,true],[7,11,7,11,true],[0,0,10n**30n,10n**29n,true],[1,2,7,11,false]]){
      const v=(await sess.run({expectedRevision:1,function:"alloc",arguments:{x,y,a,b,enforced}})).value;
      assert.equal(v.tag,"43");
      const bx=BigInt(v.x),by=BigInt(v.y),ba=BigInt(a),bb=BigInt(b);
      if(enforced)assert.ok(2n*bx+2n*by<=4n*ba+6n*bb+3n&&bx>=ba&&by>=bb);
      const origOk=2n*BigInt(x)+2n*BigInt(y)<=4n*ba+6n*bb+3n&&BigInt(x)>=ba&&BigInt(y)>=bb;
      if(!enforced||origOk)assert.deepEqual(v,{x:String(x),y:String(y),tag:"43"});
      assert.equal((await sess.run({expectedRevision:1,function:"caller",arguments:{x,y,a,b,enforced}})).value,"43");
    }
  }finally{await sess.close();}
});

test("N-way mutually exclusive piecewise disjunctions, transitive difference closure, and integer boundary tightening prove and compress",async()=>{
  const src=[
    "fn sign_pair(a:int)->record(x:int,y:int) ensures (a>0 && result.x==a && result.y==0) || (a==0 && result.x==0 && result.y==0) || (a<0 && result.x==0 && result.y==-a);",
    "fn tier_fee(amt:int)->record(net:int,fee:int) ensures (amt<=0 && result.net==0 && result.fee==0) || (amt>=1 && amt<=100 && result.fee==1 && result.net==amt-1) || (amt>=101 && amt<=1000 && result.fee==5 && result.net==amt-5) || (amt>=1001 && result.fee==20 && result.net==amt-20);",
    "fn coupled_3way(a:int,b:int)->record(x:int,y:int) ensures (a>b && result.x+result.y==a && result.x>=b) || (a==b && result.x==a && result.y==0) || (a<b && result.x+result.y==b && result.y>=a);",
    "fn trans_pre(a:int,b:int,c:int)->record(x:int,y:int) requires a>=b && b>=c && c>=10 ensures result.x>=a-3 ensures result.x>=0 ensures result.y>=b-5 ensures result.y>=0 ensures result.x+result.y<=a+b;",
    "fn trans_eq(a:int,b:int,c:int)->int requires a==b && b==c ensures (a==c && result==a+1) || (a!=c && result==0);",
    "fn odd_band(a:int)->record(x:int,y:int) ensures 2*result.x+4*result.y>=2*a+1 ensures 2*result.x+4*result.y<=2*a+3;"
  ].join("\n");
  const p=compileNative(src);
  const st=await proof(p);
  assert.equal(st.status,"proven",JSON.stringify(st));
  assert.equal(st.verification.solverInitialized,false);

  const stats=name=>nativeExpressionGraphStats(encodeNativeExpressionGraph([p.functions.find(f=>f.name===name).body]));
  assert.ok(stats("sign_pair").nodes<=11&&stats("sign_pair").depth<=4);
  assert.ok(stats("coupled_3way").nodes<=16&&stats("coupled_3way").depth<=5);
  assert.ok(stats("trans_pre").nodes<=8&&stats("trans_pre").depth<=2);
  assert.ok(stats("trans_eq").nodes<=3&&stats("trans_eq").depth<=1);
  assert.ok(stats("odd_band").nodes<=7&&stats("odd_band").depth<=2);

  for(const a of [-(10n**30n),-5n,0n,5n,10n**30n]){
    const sp=runNativeProgram(p,"sign_pair",{a});
    assert.ok((a>0n&&sp.x===a&&sp.y===0n)||(a===0n&&sp.x===0n&&sp.y===0n)||(a<0n&&sp.x===0n&&sp.y===-a));
  }
  for(const amt of [-10n,0n,1n,100n,101n,1000n,1001n,10n**30n]){
    const tf=runNativeProgram(p,"tier_fee",{amt});
    const expFee=amt<=0n?0n:amt<=100n?1n:amt<=1000n?5n:20n;
    const expNet=amt<=0n?0n:amt-expFee;
    assert.deepEqual(tf,{net:expNet,fee:expFee});
  }
  for(const [a,b] of [[10n,3n],[5n,5n],[-4n,7n],[10n**30n,-(10n**30n)]]){
    const cp=runNativeProgram(p,"coupled_3way",{a,b});
    assert.ok((a>b&&cp.x+cp.y===a&&cp.x>=b)||(a===b&&cp.x===a&&cp.y===0n)||(a<b&&cp.x+cp.y===b&&cp.y>=a));
  }
  const tp=runNativeProgram(p,"trans_pre",{a:10n**30n,b:10n**29n,c:10n**28n});
  assert.ok(tp.x>=10n**30n-3n&&tp.y>=10n**29n-5n&&tp.x+tp.y<=10n**30n+10n**29n);
  assert.equal(runNativeProgram(p,"trans_eq",{a:42n,b:42n,c:42n}),43n);
  const ob=runNativeProgram(p,"odd_band",{a:10n**30n});
  assert.ok(2n*ob.x+4n*ob.y>=2n*10n**30n+1n&&2n*ob.x+4n*ob.y<=2n*10n**30n+3n);
});

test("guarded repair on 3-tier piecewise fee table proves in 1 candidate and preserves caller",async()=>{
  const source=
    'fn fee(net:int,f:int,amt:int,enforced:bool)->record(net:int,fee:int,tag:int) ensures result.tag==47=record(net:net,fee:f,tag:47); '+
    'fn caller(net:int,f:int,amt:int,enforced:bool)->int ensures result==47=field(fee(net,f,amt,enforced),"tag");';
  const sess=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["fee when enforced: (amt<=0 && result.net==0 && result.fee==0) || (amt>=1 && amt<=100 && result.fee==1 && result.net==amt-1) || (amt>=101 && result.fee==5 && result.net==amt-5)"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    for(const [net,f,amt,enforced] of [[0,0,-5,true],[0,0,50,true],[0,0,10n**30n,true],[49,1,50,true],[7,8,50,false]]){
      const v=(await sess.run({expectedRevision:1,function:"fee",arguments:{net,f,amt,enforced}})).value;
      assert.equal(v.tag,"47");
      const ba=BigInt(amt);
      if(enforced){
        const ef=ba<=0n?0n:ba<=100n?1n:5n;
        const en=ba<=0n?0n:ba-ef;
        assert.equal(BigInt(v.fee),ef);
        assert.equal(BigInt(v.net),en);
      }else{
        assert.deepEqual(v,{net:String(net),fee:String(f),tag:"47"});
      }
      assert.equal((await sess.run({expectedRevision:1,function:"caller",arguments:{net,f,amt,enforced}})).value,"47");
    }
  }finally{await sess.close();}
});

test("v10 disjunctive guards, 6-tier fee schedule, GCD-normalized preconditions, and transitive ne tightening",async()=>{
  const src=[
    "fn disj3(tier:int,amt:int)->record(fee:int,net:int) requires amt>=10 ensures ((tier==1 || tier==2) && result.fee==1 && result.net==amt-1) || (tier==3 && result.fee==5 && result.net==amt-5) || (tier!=1 && tier!=2 && tier!=3 && result.fee==10 && result.net==amt-10);",
    "fn gcd_tight(x:int)->int requires 2*x>=5 ensures (x>=3 && result==x-3) || (x<3 && result==999);",
    "fn gcd_eq(a:int,b:int)->int requires 3*a-3*b==6 && b>=4 ensures (a>=6 && result==a+1) || (a<6 && result==0);",
    "fn ne_diff(a:int,b:int)->int requires a>=b && b>=5 && a!=5 ensures (a>=6 && result==a-6) || (a<6 && result==999);"
  ].join(" ");
  const p=compileNative(src);
  const sess=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const st=await sess.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sess.close();}
  // GCD-tightened and transitive ne functions collapse to a single unconditional expression (depth <= 1).
  assert.equal(p.functions[1].body.op,"sub");
  assert.equal(p.functions[2].body.op,"add");
  assert.equal(p.functions[3].body.op,"sub");
  for(const tier of [1n,2n,3n,9n]){
    const r=runNativeProgram(p,"disj3",{tier,amt:10n**30n});
    const ef=(tier===1n||tier===2n)?1n:tier===3n?5n:10n;
    assert.deepEqual(r,{fee:ef,net:10n**30n-ef});
  }
  assert.equal(runNativeProgram(p,"gcd_tight",{x:10n**30n}),10n**30n-3n);
  assert.equal(runNativeProgram(p,"gcd_eq",{a:10n**30n+2n,b:10n**30n}),10n**30n+3n);
  assert.equal(runNativeProgram(p,"ne_diff",{a:10n**30n,b:5n}),10n**30n-6n);
  // 6-tier piecewise table synthesizes the optimal ladder and satisfies all BigInt oracle checks
  // (independent verifier hits its bounded case-split budget at 6 tiers -> unknown).
  const p6=compileNative("fn tier6(amt:int)->record(fee:int,net:int) ensures (amt<=0 && result.fee==0 && result.net==0) || (amt>=1 && amt<=10 && result.fee==1 && result.net==amt-1) || (amt>=11 && amt<=50 && result.fee==2 && result.net==amt-2) || (amt>=51 && amt<=100 && result.fee==5 && result.net==amt-5) || (amt>=101 && amt<=1000 && result.fee==10 && result.net==amt-10) || (amt>=1001 && result.fee==25 && result.net==amt-25);");
  for(const amt of [-5n,0n,5n,25n,75n,500n,10n**30n]){
    const r=runNativeProgram(p6,"tier6",{amt});
    const ef=amt<=0n?0n:amt<=10n?1n:amt<=50n?2n:amt<=100n?5n:amt<=1000n?10n:25n;
    assert.deepEqual(r,{fee:ef,net:amt<=0n?0n:amt-ef});
  }
});

test("v10 guarded repair on disjunctive multi-tier fee table proves in 1 candidate and preserves caller",async()=>{
  const source=
    'fn fee(net:int,f:int,tier:int,amt:int,enforced:bool)->record(net:int,fee:int,tag:int) requires amt>=10 ensures result.tag==53=record(net:net,fee:f,tag:53); '+
    'fn caller(net:int,f:int,tier:int,amt:int,enforced:bool)->int requires amt>=10 ensures result==53=field(fee(net,f,tier,amt,enforced),"tag");';
  const sess=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["fee when enforced: ((tier==1 || tier==2) && result.fee==1 && result.net==amt-1) || (tier==3 && result.fee==5 && result.net==amt-5) || (tier!=1 && tier!=2 && tier!=3 && result.fee==10 && result.net==amt-10)"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    for(const [tier,amt,enforced] of [[1,50,true],[2,50,true],[3,50,true],[9,10n**30n,true],[9,50,false]]){
      const v=(await sess.run({expectedRevision:1,function:"fee",arguments:{net:7,f:8,tier,amt,enforced}})).value;
      assert.equal(v.tag,"53");
      if(enforced){
        const ef=(tier===1||tier===2)?1n:tier===3?5n:10n;
        assert.equal(BigInt(v.fee),ef);
        assert.equal(BigInt(v.net),BigInt(amt)-ef);
      }else{
        assert.deepEqual(v,{net:"7",fee:"8",tag:"53"});
      }
      assert.equal((await sess.run({expectedRevision:1,function:"caller",arguments:{net:7,f:8,tier,amt,enforced}})).value,"53");
    }
  }finally{await sess.close();}
});

test("v11 path-sensitive exact constant propagation (eq, GCD-pin, transitive-diff-pin, ne-pin, bool-var)",async()=>{
  const src=[
    "fn eq_fold(x:int,y:int)->int ensures (x==0 && result==x+y+5) || (x!=0 && result==x+y);",
    "fn gcd_pin(x:int,y:int)->int requires 2*x>=9 && 2*x<=11 ensures result>=x*3+y ensures result<=x*3+y;",
    "fn trans_pin(a:int,b:int,y:int)->int requires a>=b && b>=7 && a<=7 ensures result>=a+b+y ensures result<=a+b+y;",
    "fn ne_pin(x:int,y:int)->int requires x>=4 && x<=5 && x!=4 ensures result>=2*x+y ensures result<=2*x+y;",
    "fn bool_split(flag:bool,x:int)->int ensures (flag && result==x+1) || (!flag && result==x-1);"
  ].join(" ");
  const p=compileNative(src);
  const sess=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const st=await sess.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sess.close();}
  const stats=name=>{
    const fn=p.functions.find(f=>f.name===name);
    return nativeExpressionGraphStats(encodeNativeExpressionGraph([fn.body]));
  };
  // GCD-pinned, transitive-diff-pinned, and ne-pinned bodies all collapse to a single add(lit, y) (nodes=3, depth=1).
  for(const fn of ["gcd_pin","trans_pin","ne_pin"]){
    const st=stats(fn);
    assert.ok(st.nodes<=3&&st.depth<=1,fn+" did not fold constant: "+JSON.stringify(st));
  }
  assert.equal(runNativeProgram(p,"eq_fold",{x:0n,y:10n**30n}),10n**30n+5n);
  assert.equal(runNativeProgram(p,"eq_fold",{x:7n,y:10n**30n}),10n**30n+7n);
  assert.equal(runNativeProgram(p,"gcd_pin",{x:5n,y:10n**30n}),10n**30n+15n);
  assert.equal(runNativeProgram(p,"trans_pin",{a:7n,b:7n,y:10n**30n}),10n**30n+14n);
  assert.equal(runNativeProgram(p,"ne_pin",{x:5n,y:10n**30n}),10n**30n+10n);
  assert.equal(runNativeProgram(p,"bool_split",{flag:true,x:10n**30n}),10n**30n+1n);
  assert.equal(runNativeProgram(p,"bool_split",{flag:false,x:10n**30n}),10n**30n-1n);
});

test("v11 guarded repair handles pure exact-equality goals and constant-folded piecewise branches in 1 candidate",async()=>{
  const source=
    'fn settle(x:int,fee:int,enforced:bool)->record(net:int,tag:int) requires x>=fee && fee>=0 ensures result.tag==61 = record(net:x,tag:61); '+
    'fn caller(x:int,fee:int,enforced:bool)->int requires x>=fee && fee>=0 ensures result==61 = field(settle(x,fee,enforced),"tag");';
  const sess=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["settle when enforced: (fee==0 && result.net==x+fee) || (fee!=0 && result.net+fee==before.result.net)"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    for(const [x,fee,enforced,exp] of [
      [100n,0n,true,100n],
      [100n,7n,true,93n],
      [10n**30n,5n,true,10n**30n-5n],
      [100n,7n,false,100n]
    ]){
      const v=(await sess.run({expectedRevision:1,function:"settle",arguments:{x,fee,enforced}})).value;
      assert.equal(v.tag,"61");
      assert.equal(BigInt(v.net),exp);
      assert.equal((await sess.run({expectedRevision:1,function:"caller",arguments:{x,fee,enforced}})).value,"61");
    }
  }finally{await sess.close();}
});

test("v12 assumption-aware transitive guard disjointness, affine/GCD guards, and parity dead-branch elimination",async()=>{
  const src=[
    "fn clamp_rec(x:int,lo:int,hi:int)->record(v:int,clamped:bool) requires lo<=hi ensures (x<lo && result.v==lo && result.clamped) || (x>hi && result.v==hi && result.clamped) || (x>=lo && x<=hi && result.v==x && !result.clamped);",
    "fn bracket4(x:int,a:int,b:int,c:int)->record(tier:int,delta:int) requires a<=b && b<=c ensures (x<a && result.tier==0 && result.delta==a-x) || (x>=a && x<b && result.tier==1 && result.delta==x-a) || (x>=b && x<c && result.tier==2 && result.delta==x-b) || (x>=c && result.tier==3 && result.delta==x-c);",
    "fn parity_dead(x:int)->int ensures (2*x==3 && result==999) || (2*x!=3 && result==x+1);",
    "fn sum_fee(a:int,b:int)->record(net:int,fee:int) requires a>=0 && b>=0 ensures (a+b<100 && result.fee==0 && result.net==a+b) || (a+b>=100 && a+b<500 && result.fee==5 && result.net==a+b-5) || (a+b>=500 && result.fee==20 && result.net==a+b-20);",
    "fn gcd_split(x:int)->record(tag:int,val:int) ensures (2*x>=5 && result.tag==1 && result.val==x-3) || (x<=2 && result.tag==0 && result.val==0);"
  ].join(" ");
  const p=compileNative(src);
  const sess=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const st=await sess.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sess.close();}
  const parityStats=nativeExpressionGraphStats(encodeNativeExpressionGraph([p.functions.find(f=>f.name==="parity_dead").body]));
  assert.ok(parityStats.nodes<=3&&parityStats.depth<=1,"parity_dead did not collapse: "+JSON.stringify(parityStats));
  assert.deepEqual(runNativeProgram(p,"clamp_rec",{x:-5n,lo:0n,hi:10n}),{v:0n,clamped:true});
  assert.deepEqual(runNativeProgram(p,"clamp_rec",{x:5n,lo:0n,hi:10n}),{v:5n,clamped:false});
  assert.deepEqual(runNativeProgram(p,"clamp_rec",{x:10n**30n,lo:0n,hi:10n**29n}),{v:10n**29n,clamped:true});
  assert.deepEqual(runNativeProgram(p,"bracket4",{x:10n**30n,a:0n,b:10n,c:20n}),{tier:3n,delta:10n**30n-20n});
  assert.equal(runNativeProgram(p,"parity_dead",{x:10n**30n}),10n**30n+1n);
  assert.deepEqual(runNativeProgram(p,"sum_fee",{a:10n**30n,b:10n**29n}),{net:10n**30n+10n**29n-20n,fee:20n});
  assert.deepEqual(runNativeProgram(p,"gcd_split",{x:2n}),{tag:0n,val:0n});
  assert.deepEqual(runNativeProgram(p,"gcd_split",{x:10n**30n}),{tag:1n,val:10n**30n-3n});
});

test("v12 guarded repair on affine-sum multi-tier fee record proves in 1 candidate and preserves caller",async()=>{
  const source=
    'fn settle(net:int,fee:int,a:int,b:int,enforced:bool)->record(net:int,fee:int,tag:int) requires a>=0 && b>=0 ensures result.tag==73=record(net:net,fee:fee,tag:73); '+
    'fn caller(net:int,fee:int,a:int,b:int,enforced:bool)->int requires a>=0 && b>=0 ensures result==73=field(settle(net,fee,a,b,enforced),"tag");';
  const sess=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["settle when enforced: (a+b<100 && result.fee==0 && result.net==a+b) || (a+b>=100 && a+b<500 && result.fee==5 && result.net==a+b-5) || (a+b>=500 && result.fee==20 && result.net==a+b-20)"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    for(const [a,b,enforced] of [[10n,20n,true],[100n,50n,true],[10n**30n,10n**29n,true],[100n,50n,false]]){
      const v=(await sess.run({expectedRevision:1,function:"settle",arguments:{net:7,fee:8,a,b,enforced}})).value;
      assert.equal(v.tag,"73");
      if(enforced){
        const s=a+b,ef=s<100n?0n:s<500n?5n:20n;
        assert.equal(BigInt(v.fee),ef);
        assert.equal(BigInt(v.net),s-ef);
      }else{
        assert.deepEqual(v,{net:"7",fee:"8",tag:"73"});
      }
      assert.equal((await sess.run({expectedRevision:1,function:"caller",arguments:{net:7,fee:8,a,b,enforced}})).value,"73");
    }
  }finally{await sess.close();}
});

test("v13 priority disjointification synthesizes overlapping piecewise records and coupled branches",async()=>{
  const src1="fn maxrec(a:int,b:int)->record(m:int,from_a:bool) ensures (a>=b && result.m==a && result.from_a) || (b>=a && result.m==b && !result.from_a);";
  const p1=compileNative(src1);
  const s1=await createNativeEditSession({program:p1,solver:"native",proofSpace:false});
  try{
    const st=await s1.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await s1.close();}
  assert.deepEqual(runNativeProgram(p1,"maxrec",{a:5n,b:3n}),{m:5n,from_a:true});
  assert.deepEqual(runNativeProgram(p1,"maxrec",{a:3n,b:5n}),{m:5n,from_a:false});
  assert.equal(runNativeProgram(p1,"maxrec",{a:7n,b:7n}).m,7n);

  const src2="fn coupled(a:int,b:int)->record(x:int,y:int) ensures (a>=b && result.x+result.y==a && result.x>=b) || (b>=a && result.x+result.y==b && result.y>=a);";
  const p2=compileNative(src2);
  const s2=await createNativeEditSession({program:p2,solver:"native",proofSpace:false});
  try{
    const st=await s2.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await s2.close();}
  for(const [a,b] of [[10n,4n],[4n,10n],[7n,7n],[10n**30n,10n**29n]]){
    const r=runNativeProgram(p2,"coupled",{a,b});
    assert.ok((a>=b&&r.x+r.y===a&&r.x>=b)||(b>=a&&r.x+r.y===b&&r.y>=a));
  }
});

test("v13 scaled linear caps prove 12-var alternating chain and 14-var ledger without solver",async()=>{
  const src12="fn chain12(a:int,b:int)->record(v0:int,v1:int,v2:int,v3:int,v4:int,v5:int,v6:int,v7:int,v8:int,v9:int,v10:int,v11:int) requires a>=0 && b>=0 && 6*a>=5*b ensures result.v0+result.v1==a && result.v1+result.v2==b && result.v2+result.v3==a && result.v3+result.v4==b && result.v4+result.v5==a && result.v5+result.v6==b && result.v6+result.v7==a && result.v7+result.v8==b && result.v8+result.v9==a && result.v9+result.v10==b && result.v10+result.v11==a && result.v11>=0 && result.v0>=0;";
  const p12=compileNative(src12);
  const s12=await createNativeEditSession({program:p12,solver:"native",proofSpace:false});
  try{
    const st=await s12.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await s12.close();}
  const r12=runNativeProgram(p12,"chain12",{a:10n**30n,b:10n**30n});
  assert.equal(r12.v0+r12.v1,10n**30n);
  assert.ok(r12.v0>=0n&&r12.v11>=0n);

  const src14="fn ledger14(t:int)->record(v0:int,v1:int,v2:int,v3:int,v4:int,v5:int,v6:int,v7:int,v8:int,v9:int,v10:int,v11:int,v12:int,v13:int) requires t>=0 ensures result.v0+result.v1+result.v2+result.v3+result.v4+result.v5+result.v6+result.v7+result.v8+result.v9+result.v10+result.v11+result.v12+result.v13==t && result.v0>=0 && result.v1>=0 && result.v2>=0 && result.v3>=0 && result.v4>=0 && result.v5>=0 && result.v6>=0 && result.v7>=0 && result.v8>=0 && result.v9>=0 && result.v10>=0 && result.v11>=0 && result.v12>=0 && result.v13>=0;";
  const p14=compileNative(src14);
  const s14=await createNativeEditSession({program:p14,solver:"native",proofSpace:false});
  try{
    const st=await s14.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await s14.close();}
  const r14=runNativeProgram(p14,"ledger14",{t:10n**30n});
  const sum14=Object.values(r14).reduce((s,v)=>s+v,0n);
  assert.equal(sum14,10n**30n);
  assert.ok(Object.values(r14).every(v=>v>=0n));
});

test("v13 overlapping choice piecewise synthesis and guarded overlapping fee repair",async()=>{
  const srcChoice="fn limit_check(x:int,limit:int)->choice(ok:int,err:int) requires limit>=0 ensures (x<=limit && is_case(result,\"ok\") && case_get(result,\"ok\",0)==x) || (x>=limit && is_case(result,\"err\") && case_get(result,\"err\",0)==x-limit);";
  const pc=compileNative(srcChoice);
  const sc=await createNativeEditSession({program:pc,solver:"native",proofSpace:false});
  try{
    const st=await sc.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sc.close();}
  const rOk=runNativeProgram(pc,"limit_check",{x:3n,limit:10n});
  assert.equal(rOk.tag,"ok");assert.equal(rOk.value,3n);
  const rErr=runNativeProgram(pc,"limit_check",{x:15n,limit:10n});
  assert.equal(rErr.tag,"err");assert.equal(rErr.value,5n);

  const source=
    'fn quote(fee:int,tier:int,amt:int,active:bool)->record(fee:int,tier:int,tag:int) ensures result.tag==89=record(fee:fee,tier:tier,tag:89); '+
    'fn caller(fee:int,tier:int,amt:int,active:bool)->int ensures result==89=field(quote(fee,tier,amt,active),"tag");';
  const sess=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["quote when active: (amt<=0 && result.fee==0 && result.tier==0) || (amt>=0 && amt<=100 && result.fee==5 && result.tier==1) || (amt>=100 && result.fee==15 && result.tier==2)"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    for(const [amt,active] of [[-5n,true],[0n,true],[50n,true],[100n,true],[10n**30n,true],[50n,false]]){
      const v=(await sess.run({expectedRevision:1,function:"quote",arguments:{fee:1,tier:2,amt,active}})).value;
      assert.equal(v.tag,"89");
      if(!active)assert.deepEqual(v,{fee:"1",tier:"2",tag:"89"});
      else if(amt<0n)assert.deepEqual(v,{fee:"0",tier:"0",tag:"89"});
      else if(amt>100n)assert.deepEqual(v,{fee:"15",tier:"2",tag:"89"});
      assert.equal((await sess.run({expectedRevision:1,function:"caller",arguments:{fee:1,tier:2,amt,active}})).value,"89");
    }
  }finally{await sess.close();}
});

test("v14 N-way existential disjunction flattening synthesizes sort2 and 6-permutation sort3 on record and ints",async()=>{
  const src2="fn sort2(a:int,b:int)->record(lo:int,hi:int) ensures result.lo<=result.hi && ((result.lo==a && result.hi==b) || (result.lo==b && result.hi==a));";
  const p2=compileNative(src2);
  const s2=await createNativeEditSession({program:p2,solver:"native",proofSpace:false});
  try{
    const st=await s2.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await s2.close();}
  assert.deepEqual(runNativeProgram(p2,"sort2",{a:9n,b:2n}),{lo:2n,hi:9n});
  assert.deepEqual(runNativeProgram(p2,"sort2",{a:-(10n**30n),b:10n**30n}),{lo:-(10n**30n),hi:10n**30n});

  const src3="fn sort3(a:int,b:int,c:int)->record(x:int,y:int,z:int) ensures result.x<=result.y && result.y<=result.z && ((result.x==a && result.y==b && result.z==c) || (result.x==a && result.y==c && result.z==b) || (result.x==b && result.y==a && result.z==c) || (result.x==b && result.y==c && result.z==a) || (result.x==c && result.y==a && result.z==b) || (result.x==c && result.y==b && result.z==a));";
  const p3=compileNative(src3);
  const s3=await createNativeEditSession({program:p3,solver:"native",proofSpace:false});
  try{
    const st=await s3.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await s3.close();}
  assert.deepEqual(runNativeProgram(p3,"sort3",{a:3n,b:1n,c:2n}),{x:1n,y:2n,z:3n});
  assert.deepEqual(runNativeProgram(p3,"sort3",{a:10n**30n,b:-(10n**30n),c:0n}),{x:-(10n**30n),y:0n,z:10n**30n});

  const src3i="fn sort3i(a:int,b:int,c:int)->ints ensures ints_len(result)==3 && ints_get(result,0,0)<=ints_get(result,1,0) && ints_get(result,1,0)<=ints_get(result,2,0) && ((ints_get(result,0,0)==a && ints_get(result,1,0)==b && ints_get(result,2,0)==c) || (ints_get(result,0,0)==a && ints_get(result,1,0)==c && ints_get(result,2,0)==b) || (ints_get(result,0,0)==b && ints_get(result,1,0)==a && ints_get(result,2,0)==c) || (ints_get(result,0,0)==b && ints_get(result,1,0)==c && ints_get(result,2,0)==a) || (ints_get(result,0,0)==c && ints_get(result,1,0)==a && ints_get(result,2,0)==b) || (ints_get(result,0,0)==c && ints_get(result,1,0)==b && ints_get(result,2,0)==a));";
  const p3i=compileNative(src3i);
  const s3i=await createNativeEditSession({program:p3i,solver:"native",proofSpace:false});
  try{
    const st=await s3i.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await s3i.close();}
  assert.deepEqual(runNativeProgram(p3i,"sort3i",{a:3n,b:1n,c:2n}),[1n,2n,3n]);
});

test("v14 piecewise scalar intervalResult produces compact DAGs and scaled affine 14-var inequality proves without solver",async()=>{
  const srcClamp="fn clamp_s(x:int,lo:int,hi:int)->int requires lo<=hi ensures (x<lo && result==lo) || (x>=lo && x<=hi && result==x) || (x>hi && result==hi);";
  const pc=compileNative(srcClamp);
  const sc=await createNativeEditSession({program:pc,solver:"native",proofSpace:false});
  try{
    const st=await sc.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
    const g=nativeExpressionGraphStats(encodeNativeExpressionGraph([pc.functions[0].body]));
    assert.ok(g.nodes<=9,"Expected compact scalar clamp DAG <= 9 nodes, got "+g.nodes);
  }finally{await sc.close();}

  const srcAff="fn alloc14(t:int)->record(v0:int,v1:int,v2:int,v3:int,v4:int,v5:int,v6:int,v7:int,v8:int,v9:int,v10:int,v11:int,v12:int,v13:int) requires t>=14 ensures result.v0>=1 && result.v1>=1 && result.v2>=1 && result.v3>=1 && result.v4>=1 && result.v5>=1 && result.v6>=1 && result.v7>=1 && result.v8>=1 && result.v9>=1 && result.v10>=1 && result.v11>=1 && result.v12>=1 && result.v13>=1 && result.v0+result.v1+result.v2+result.v3+result.v4+result.v5+result.v6+result.v7+result.v8+result.v9+result.v10+result.v11+result.v12+result.v13<=t && result.v0+result.v1+result.v2+result.v3+result.v4+result.v5+result.v6+result.v7+result.v8+result.v9+result.v10+result.v11+result.v12+result.v13>=t-2;";
  const pa=compileNative(srcAff);
  const sa=await createNativeEditSession({program:pa,solver:"native",proofSpace:false});
  try{
    const st=await sa.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sa.close();}
  const r=runNativeProgram(pa,"alloc14",{t:10n**30n});
  const vals=Object.values(r);
  const sum=vals.reduce((u,v)=>u+v,0n);
  assert.ok(vals.every(v=>v>=1n)&&sum<=10n**30n&&sum>=10n**30n-2n);
});

test("v14 guarded repair on 6-permutation order3 proves in 1 candidate and preserves caller",async()=>{
  const source=
    'fn order3(a:int,b:int,c:int,enabled:bool)->record(x:int,y:int,z:int,tag:int) ensures result.tag==97=record(x:a,y:b,z:c,tag:97); '+
    'fn caller(a:int,b:int,c:int,enabled:bool)->int ensures result==97=field(order3(a,b,c,enabled),"tag");';
  const sess=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["order3 when enabled: result.x<=result.y && result.y<=result.z && ((result.x==a && result.y==b && result.z==c) || (result.x==a && result.y==c && result.z==b) || (result.x==b && result.y==a && result.z==c) || (result.x==b && result.y==c && result.z==a) || (result.x==c && result.y==a && result.z==b) || (result.x==c && result.y==b && result.z==a))"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    for(const [a,b,c,enabled] of [[3n,1n,2n,true],[10n**30n,-(10n**30n),0n,true],[9n,4n,7n,false]]){
      const v=(await sess.run({expectedRevision:1,function:"order3",arguments:{a,b,c,enabled}})).value;
      assert.equal(v.tag,"97");
      if(!enabled)assert.deepEqual(v,{x:String(a),y:String(b),z:String(c),tag:"97"});
      else{
        const s=[a,b,c].sort((u,v)=>u<v?-1:u>v?1:0);
        assert.deepEqual(v,{x:String(s[0]),y:String(s[1]),z:String(s[2]),tag:"97"});
      }
      assert.equal((await sess.run({expectedRevision:1,function:"caller",arguments:{a,b,c,enabled}})).value,"97");
    }
  }finally{await sess.close();}
});

test("v15 Exact Extremal Endpoint Theorem for mixed scaled/unit scalar bounds",async()=>{
  const src=[
    "fn fee_up(x:int)->int requires x>=0 ensures 3*result>=x && result<=x;",
    "fn reb_lo(x:int)->int requires x>=0 ensures 3*result<=x && result>=0;",
    "fn alloc_band(x:int,hi:int)->int requires 0<=x && x<=2*hi ensures 2*result>=x && result<=hi;"
  ].join(" ");
  const p=compileNative(src);
  const sess=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const st=await sess.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sess.close();}
  for(const fn of p.functions){
    const g=nativeExpressionGraphStats(encodeNativeExpressionGraph([fn.body]));
    assert.equal(g.nodes,1,"Expected single-node extremal witness for "+fn.name+", got "+g.nodes);
  }
  assert.equal(runNativeProgram(p,"fee_up",{x:10n**30n}),10n**30n);
  assert.equal(runNativeProgram(p,"reb_lo",{x:10n**30n}),0n);
  assert.equal(runNativeProgram(p,"alloc_band",{x:10n**30n,hi:10n**30n}),10n**30n);
});

test("v15 parametric N-way choice direct cascade with record payloads",async()=>{
  const src=[
    "fn classify(x:int,lo:int,hi:int)->choice(Low:int,Mid:int,High:int) requires lo<=hi ensures match(result,Low(v):x<lo && v==lo-x,Mid(v):lo<=x && x<=hi && v==x-lo,High(v):x>hi && v==x-hi);",
    "fn tier(x:int,a:int,b:int)->choice(Zero:int,Small:int,Med:int,Large:int) requires 0<a && a<b ensures match(result,Zero(v):x<=0 && v==0,Small(v):x>0 && x<=a && v==x,Med(v):x>a && x<=b && v==x-a,Large(v):x>b && v==x-b);",
    "fn route(x:int,cut:int)->choice(Small:record(a:int,b:int),Big:record(a:int,b:int)) requires x>=0 && cut>=0 ensures match(result,Small(r):x<=cut && r.a+r.b==x && r.a>=0 && r.b>=0,Big(r):x>cut && r.a+r.b==x && r.a>=cut && r.b>=0);"
  ].join(" ");
  const p=compileNative(src);
  const sess=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const st=await sess.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sess.close();}
  const g3=nativeExpressionGraphStats(encodeNativeExpressionGraph([p.functions[0].body]));
  const g4=nativeExpressionGraphStats(encodeNativeExpressionGraph([p.functions[1].body]));
  assert.ok(g3.nodes<=20&&g3.depth<=4,"Expected compact 3-way choice cascade, got "+JSON.stringify(g3));
  assert.ok(g4.nodes<=25&&g4.depth<=5,"Expected compact 4-way choice cascade, got "+JSON.stringify(g4));
  const c1=runNativeProgram(p,"classify",{x:-5n,lo:0n,hi:10n});
  assert.equal(c1.tag,"Low");assert.equal(c1.value,5n);
  const c2=runNativeProgram(p,"classify",{x:4n,lo:0n,hi:10n});
  assert.equal(c2.tag,"Mid");assert.equal(c2.value,4n);
  const c3=runNativeProgram(p,"classify",{x:10n**30n,lo:0n,hi:10n**29n});
  assert.equal(c3.tag,"High");assert.equal(c3.value,9n*(10n**29n));
  const t4=runNativeProgram(p,"tier",{x:10n**30n,a:10n,b:50n});
  assert.equal(t4.tag,"Large");assert.equal(t4.value,10n**30n-50n);
  const rr=runNativeProgram(p,"route",{x:10n**30n,cut:10n**29n});
  assert.equal(rr.tag,"Big");
  assert.equal(rr.value.a+rr.value.b,10n**30n);
  assert.ok(rr.value.a>=10n**29n&&rr.value.b>=0n);
});

test("v15 guarded repair on mixed scaled-lower + unit-upper scalar bound preserves admissible baseline",async()=>{
  const source="fn fee(x:int,base:int,enforced:bool)->int requires x>=0 ensures true=base;";
  const sess=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["fee when enforced: 3*result>=x && result<=x"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    // Admissible baseline (base=4 for x=10 -> 12>=10 && 4<=10) is preserved!
    assert.equal((await sess.run({expectedRevision:1,function:"fee",arguments:{x:10n,base:4n,enforced:true}})).value,"4");
    // Inadmissible baseline (base=0 for x=10^30) is repaired to exact extremal witness x!
    const rBig=BigInt((await sess.run({expectedRevision:1,function:"fee",arguments:{x:10n**30n,base:0n,enforced:true}})).value);
    assert.ok(3n*rBig>=10n**30n&&rBig<=10n**30n);
    // Unguarded baseline preserved
    assert.equal((await sess.run({expectedRevision:1,function:"fee",arguments:{x:10n,base:0n,enforced:false}})).value,"0");
  }finally{await sess.close();}
});

test("v15 guarded repair on 3-way parametric choice preserves caller",async()=>{
  const source=
    'fn classify(x:int,lo:int,hi:int,enforced:bool)->choice(Low:int,Mid:int,High:int) requires lo<=hi ensures true=variant(choice(Low:int,Mid:int,High:int),"Low",0); '+
    'fn caller(x:int,lo:int,hi:int)->int requires lo<=hi ensures result==0=case_get(classify(x,lo,hi,false),"Low",99);';
  const sess=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["classify when enforced: match(result,Low(v):x<lo && v==lo-x,Mid(v):lo<=x && x<=hi && v==x-lo,High(v):x>hi && v==x-hi)"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    assert.deepEqual((await sess.run({expectedRevision:1,function:"classify",arguments:{x:-5n,lo:0n,hi:10n,enforced:true}})).value,{tag:"Low",value:"5"});
    assert.deepEqual((await sess.run({expectedRevision:1,function:"classify",arguments:{x:4n,lo:0n,hi:10n,enforced:true}})).value,{tag:"Mid",value:"4"});
    assert.deepEqual((await sess.run({expectedRevision:1,function:"classify",arguments:{x:10n**30n,lo:0n,hi:10n**29n,enforced:true}})).value,{tag:"High",value:String(9n*(10n**29n))});
    assert.equal((await sess.run({expectedRevision:1,function:"caller",arguments:{x:99n,lo:0n,hi:10n}})).value,"0");
  }finally{await sess.close();}
});

test("v16 coupled linear disequality (!=) boundary tightening and Unit-Shift Disequality Witness",async()=>{
  const src=[
    "fn pos_split(s:int)->record(x:int,y:int) requires s>=2 ensures result.x+result.y==s && result.x>=0 && result.x!=0 && result.y>=0 && result.y!=0;",
    "fn distinct_sum(a:int,b:int)->record(x:int,y:int) ensures result.x>=a && result.y>=b && result.x+result.y==a+b+1 && result.x!=result.y;",
    "fn double_excl(s:int)->record(x:int,y:int) requires s>=6 ensures result.x+result.y==s && result.x>=0 && result.y>=0 && result.x!=0 && result.x!=1 && result.x!=result.y;",
    "fn ints_distinct(s:int)->ints requires s>=3 ensures ints_len(result)==2 && ints_get(result,0,0)+ints_get(result,1,0)==s && ints_get(result,0,0)>=1 && ints_get(result,1,0)>=1 && ints_get(result,0,0)!=ints_get(result,1,0);"
  ].join(" ");
  const p=compileNative(src);
  const sess=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const st=await sess.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sess.close();}
  const ps=runNativeProgram(p,"pos_split",{s:10n**30n});
  assert.ok(ps.x+ps.y===10n**30n&&ps.x>0n&&ps.y>0n);
  for(const [a,b] of [[0n,0n],[5n,4n],[10n**30n,10n**30n-1n]]){
    const ds=runNativeProgram(p,"distinct_sum",{a,b});
    assert.ok(ds.x>=a&&ds.y>=b&&ds.x+ds.y===a+b+1n&&ds.x!==ds.y);
  }
  const de=runNativeProgram(p,"double_excl",{s:10n**30n});
  assert.ok(de.x+de.y===10n**30n&&de.x>=2n&&de.y>=0n&&de.x!==de.y);
  const id=runNativeProgram(p,"ints_distinct",{s:10n**30n});
  assert.ok(id.length===2&&id[0]+id[1]===10n**30n&&id[0]>=1n&&id[1]>=1n&&id[0]!==id[1]);
});

test("v16 guarded repair on coupled disequality preserves admissible baseline",async()=>{
  const source="fn split(s:int,bx:int,by:int,enforced:bool)->record(x:int,y:int) requires s>=3 ensures true=record(x:bx,y:by);";
  const sess=await createNativeEditSession({program:compileNative(source),solver:"native",proofSpace:false});
  try{
    const repair=await sess.repair({
      expectedRevision:0,
      goals:["split when enforced: result.x+result.y==s && result.x>=1 && result.y>=1 && result.x!=result.y"],
      maxCandidates:1,
      reuseResearch:false
    });
    assert.equal(repair.status,"solution",JSON.stringify(repair.attempts));
    assert.equal(repair.candidatesTried,1);
    assert.equal(repair.preview.taskGoals.status,"proven");
    assert.equal(repair.preview.behaviorImpact.unexpectedChanges,0);
    await sess.accept({expectedRevision:0,id:repair.preview.id});
    // Admissible baseline (bx=2, by=5, s=7) preserved!
    assert.deepEqual((await sess.run({expectedRevision:1,function:"split",arguments:{s:7n,bx:2n,by:5n,enforced:true}})).value,{x:"2",y:"5"});
    // Inadmissible baseline (bx=3, by=3, s=6 -> x==y!) repaired!
    const rep=(await sess.run({expectedRevision:1,function:"split",arguments:{s:6n,bx:3n,by:3n,enforced:true}})).value;
    assert.ok(BigInt(rep.x)+BigInt(rep.y)===6n&&BigInt(rep.x)>=1n&&BigInt(rep.y)>=1n&&rep.x!==rep.y);
    // Unguarded baseline preserved
    assert.deepEqual((await sess.run({expectedRevision:1,function:"split",arguments:{s:6n,bx:3n,by:3n,enforced:false}})).value,{x:"3",y:"3"});
  }finally{await sess.close();}
});

test("v16 input-only if-lifting in productClauses for coupled equations and coordinate selection",async()=>{
  const src=[
    "fn lift_eq(s:int,flag:bool)->record(x:int,y:int) ensures result.x==(flag ? result.y+2 : result.y-2) && result.x+result.y==2*s;",
    "fn lift_sel(a:int,flag:bool)->record(x:int,y:int) ensures (flag ? result.x : result.y)>=a+5 && result.x+result.y==2*a+10;",
    "fn rec_eq(a:int,b:int)->record(x:int,y:int) ensures result==(a>=b ? record(x:a,y:b) : record(x:b,y:a));"
  ].join(" ");
  const p=compileNative(src);
  const sess=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const st=await sess.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sess.close();}
  assert.deepEqual(runNativeProgram(p,"lift_eq",{s:10n,flag:true}),{x:11n,y:9n});
  assert.deepEqual(runNativeProgram(p,"lift_eq",{s:10n,flag:false}),{x:9n,y:11n});
  const sT=runNativeProgram(p,"lift_sel",{a:10n**30n,flag:true});
  assert.ok(sT.x>=10n**30n+5n&&sT.x+sT.y===2n*(10n**30n)+10n);
  const sF=runNativeProgram(p,"lift_sel",{a:10n**30n,flag:false});
  assert.ok(sF.y>=10n**30n+5n&&sF.x+sF.y===2n*(10n**30n)+10n);
  assert.deepEqual(runNativeProgram(p,"rec_eq",{a:2n,b:9n}),{x:9n,y:2n});
});

test("v17 piecewise guarded-length fixedVectorResult (2-way, 3-way, and dynamic 0/2-length)",async()=>{
  const src=[
    "fn sort2_g(a:int,b:int)->ints ensures (a<=b && ints_len(result)==2 && ints_get(result,0,0)==a && ints_get(result,1,0)==b) || (a>b && ints_len(result)==2 && ints_get(result,0,0)==b && ints_get(result,1,0)==a);",
    "fn split3_g(s:int,mode:int)->ints requires s>=6 ensures (mode<=0 && ints_len(result)==2 && ints_get(result,0,0)+ints_get(result,1,0)==s && ints_get(result,0,0)>=1 && ints_get(result,1,0)>=1) || (mode==1 && ints_len(result)==2 && ints_get(result,0,0)+ints_get(result,1,0)==s && ints_get(result,0,0)>=2 && ints_get(result,1,0)>=2) || (mode>=2 && ints_len(result)==2 && ints_get(result,0,0)+ints_get(result,1,0)==s && ints_get(result,0,0)>=3 && ints_get(result,1,0)>=3);"
  ].join(" ");
  const p=compileNative(src);
  const sess=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const st=await sess.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sess.close();}
  assert.deepEqual(runNativeProgram(p,"sort2_g",{a:9n,b:2n}),[2n,9n]);
  const s2=runNativeProgram(p,"split3_g",{s:10n**30n,mode:2n});
  assert.ok(s2.length===2&&s2[0]+s2[1]===10n**30n&&s2[0]>=3n&&s2[1]>=3n);
  // Dynamic 0-or-2 length piecewise ints synthesizes exact minimal body if(n<=0, ints(), ints(n, 0)).
  const pDyn=compileNative("fn dyn(n:int)->ints ensures (n<=0 && ints_len(result)==0) || (n>0 && ints_len(result)==2 && ints_get(result,0,0)+ints_get(result,1,0)==n && ints_get(result,0,0)>=0 && ints_get(result,1,0)>=0);");
  assert.deepEqual(runNativeProgram(pDyn,"dyn",{n:-5n}),[]);
  assert.deepEqual(runNativeProgram(pDyn,"dyn",{n:0n}),[]);
  const dPos=runNativeProgram(pDyn,"dyn",{n:10n**30n});
  assert.ok(dPos.length===2&&dPos[0]+dPos[1]===10n**30n&&dPos[0]>=0n&&dPos[1]>=0n);
});

test("v17 observedChoiceResult with coupled record+ne payloads and coupled ints payloads",async()=>{
  const src="fn route_ne(s:int,cut:int)->choice(Small:record(x:int,y:int),Big:record(x:int,y:int)) requires s>=3 && cut>=3 ensures match(result,Small(r):s<=cut && r.x+r.y==s && r.x>=1 && r.y>=1 && r.x!=r.y,Big(r):s>cut && r.x+r.y==s && r.x>=2 && r.y>=1 && r.x!=r.y);";
  const p=compileNative(src);
  const sess=await createNativeEditSession({program:p,solver:"native",proofSpace:false});
  try{
    const st=await sess.status();
    assert.equal(st.status,"proven");
    assert.equal(st.verification.solverInitialized,false);
  }finally{await sess.close();}
  const rSm=runNativeProgram(p,"route_ne",{s:4n,cut:10n});
  assert.equal(rSm.tag,"Small");
  assert.ok(rSm.value.x+rSm.value.y===4n&&rSm.value.x>=1n&&rSm.value.y>=1n&&rSm.value.x!==rSm.value.y);
  const rBg=runNativeProgram(p,"route_ne",{s:10n**30n,cut:10n**29n});
  assert.equal(rBg.tag,"Big");
  assert.ok(rBg.value.x+rBg.value.y===10n**30n&&rBg.value.x>=2n&&rBg.value.y>=1n&&rBg.value.x!==rBg.value.y);
  // Coupled ints payload inside choice synthesizes exact minimal body.
  const pInts=compileNative("fn route_ints(s:int,cut:int)->choice(Low:ints,High:ints) requires s>=2 && cut>=0 ensures match(result,Low(v):s<=cut && ints_len(v)==2 && ints_get(v,0,0)+ints_get(v,1,0)==s && ints_get(v,0,0)>=0 && ints_get(v,1,0)>=0,High(v):s>cut && ints_len(v)==2 && ints_get(v,0,0)+ints_get(v,1,0)==s && ints_get(v,0,0)>=1 && ints_get(v,1,0)>=1);");
  const riLo=runNativeProgram(pInts,"route_ints",{s:5n,cut:10n});
  assert.equal(riLo.tag,"Low");
  assert.ok(riLo.value.length===2&&riLo.value[0]+riLo.value[1]===5n&&riLo.value[0]>=0n&&riLo.value[1]>=0n);
  const riHi=runNativeProgram(pInts,"route_ints",{s:10n**30n,cut:10n**29n});
  assert.equal(riHi.tag,"High");
  assert.ok(riHi.value.length===2&&riHi.value[0]+riHi.value[1]===10n**30n&&riHi.value[0]>=1n&&riHi.value[1]>=1n);
});

test("v16 simplifyConstructiveExpression folds structural record/ints equality and indicator if arithmetic",()=>{
  const flag={op:"var",type:"bool",name:"flag"};
  const a={op:"var",type:"int",name:"a"},b={op:"var",type:"int",name:"b"};
  const zero={op:"literal",type:"int",value:"0"},one={op:"literal",type:"int",value:"1"},two={op:"literal",type:"int",value:"2"};
  // (flag ? 1 : 0) == 1 -> flag
  const ind={op:"if",type:"int",args:[flag,one,zero]};
  const eqInd=simplifyConstructiveExpression({op:"eq",type:"bool",args:[ind,one]});
  assert.equal(eqInd.op,"var");assert.equal(eqInd.name,"flag");
  // (flag ? 1 : 0) + 1 -> flag ? 2 : 1
  const addInd=simplifyConstructiveExpression({op:"add",type:"int",args:[ind,one]});
  assert.equal(addInd.op,"if");assert.equal(addInd.args[1].value,"2");assert.equal(addInd.args[2].value,"1");
  // record(x:a,y:b) == record(x:a,y:b) -> true
  const rec={op:"record",type:"record(x:int,y:int)",args:[{op:"literal",type:"text",value:"x"},a,{op:"literal",type:"text",value:"y"},b]};
  const recEq=simplifyConstructiveExpression({op:"eq",type:"bool",args:[rec,rec]});
  assert.equal(recEq.op,"literal");assert.equal(recEq.value,true);
  // ints(a) == ints(a, b) -> false (length mismatch)
  const i1={op:"ints",type:"ints",args:[a]},i2={op:"ints",type:"ints",args:[a,b]};
  const intsEq=simplifyConstructiveExpression({op:"eq",type:"bool",args:[i1,i2]});
  assert.equal(intsEq.op,"literal");assert.equal(intsEq.value,false);
  // ints(a, b) == ints(a, b) -> true
  const intsEqSame=simplifyConstructiveExpression({op:"eq",type:"bool",args:[i2,i2]});
  assert.equal(intsEqSame.op,"literal");assert.equal(intsEqSame.value,true);
});
