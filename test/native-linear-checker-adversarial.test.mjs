import test from "node:test";
import assert from "node:assert/strict";
import {createNativeLinearChecker,packLinearBranch} from "../src/native-linear-checker.mjs";
import {checkLinearBranchRefutation} from "../src/native-linear-certificate.mjs";
import {parametersFor,randomStream} from "../integration/native-linear-checker/cases.mjs";
const checker=createNativeLinearChecker();
const base={parameters:parametersFor(1),rows:[{a:[1n],b:0n},{a:[-1n],b:-1n}],proof:{steps:[["e",0,1,0]],contradiction:2}};
const check=c=>checker.checkBranch(c.rows,c.parameters,c.proof);

test("malformed, forward, cyclic, same-sign and noncontradictory proofs never verify",()=>{
  const mutations=[
    c=>c.proof.steps[0]=["e",2,1,0],c=>c.proof.steps[0]=["e",-1,1,0],
    c=>c.proof.steps[0]=["e",0,0,0],c=>c.proof.steps[0]=["e",1,0,0],
    c=>c.proof.steps[0]=["e",0,1,1],c=>c.proof.steps[0]=["d",0],
    c=>c.proof.steps[0]=["e",0,1],c=>c.proof.steps[0]=["d",0,0],
    c=>c.proof.steps[0]=["unknown",0],c=>c.proof.steps[0]=["e",NaN,1,0],
    c=>c.proof.contradiction=0,c=>c.proof.contradiction=3,c=>c.proof.contradiction=-1,
    c=>c.proof.steps.push(["d",2]),c=>c.rows[0].a.push(1n),
    c=>c.rows[0].b=0,c=>c.proof=null,c=>c.rows=null
  ];
  for(const mutate of mutations){const c=structuredClone(base);mutate(c);assert.equal(check(c).status,"rejected",String(mutate));}
});

test("encoded input requires exact dimensions, version and complete record extents",()=>{
  const p=packLinearBranch(base.rows,base.parameters,base.proof);
  const mutations=[a=>a[0]=2,a=>a[1]=-1,a=>a[1]=2147483647,a=>a[2]=-1,a=>a[2]=65537,
    a=>a[3]=2147483647,a=>a[4]=-1,a=>a[5]=-1,a=>a[5]=2000001];
  for(const mutate of mutations){const a=p.input.slice();mutate(a);assert.notEqual(checker.checkEncoded(a,p.workspaceCells).status,"verified",String(mutate));}
  for(let n=0;n<p.input.length;n++)assert.notEqual(checker.checkEncoded(p.input.slice(0,n),p.workspaceCells).status,"verified");
  const extra=new Int32Array(p.input.length+1);extra.set(p.input);
  assert.equal(checker.checkEncoded(extra,p.workspaceCells).status,"rejected");
});

test("8192 deterministic adversarial certificates cannot create a false positive",t=>{
  const next=randomStream(0xdec18),parameters=parametersFor(2);let accepted=0;
  for(let i=0;i<8192;i++){
    const rows=Array.from({length:2+next(4)},()=>({a:[BigInt(next(13)-6),BigInt(next(13)-6)],b:BigInt(next(31)-15)}));
    const steps=Array.from({length:next(5)},(_,j)=>next(3)===0?["d",next(rows.length+j+2)-1]:
      ["e",next(rows.length+j+2)-1,next(rows.length+j+2)-1,next(4)-1]);
    const c={parameters,rows,proof:{steps,contradiction:next(rows.length+steps.length)}};
    const actual=check(c),expected=checkLinearBranchRefutation(rows,parameters,c.proof);
    assert.equal(actual.status,expected.status,"case "+i);
    if(actual.status==="verified"){
      accepted++;
      for(let x=-8;x<=8;x++)for(let y=-8;y<=8;y++)assert.ok(!rows.every(r=>r.a[0]*BigInt(x)+r.a[1]*BigInt(y)<=r.b));
    }
  }
  t.diagnostic(`8192 adversarial traces; ${accepted} genuine contradictions also checked against bounded assignment enumeration`);
});

test("canonical division padding and unsupported rule codes cannot be hidden behind an earlier contradiction",()=>{
  const rows=[{a:[2n],b:0n},{a:[0n],b:-1n}],p=packLinearBranch(rows,parametersFor(1),{steps:[["d",0]],contradiction:1});
  assert.equal(checker.checkEncoded(p.input,p.workspaceCells).status,"verified");
  for(const [offset,value] of [[10,2],[11,3],[12,1],[13,1]]){
    const bad=p.input.slice();bad[offset]=value;
    assert.equal(checker.checkEncoded(bad,p.workspaceCells).status,"rejected");
  }
});
