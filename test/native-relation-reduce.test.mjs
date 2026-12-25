import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createNativeRelations,compileNativeRelations} from "../src/native-relations.mjs";
import {nativeRelationReductionPlan} from "../src/native-relation-reduce.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {runNativeProgram} from "../src/native-language.mjs";

const source=`
relation rows(id:int,g:text,x:int,y:int,enabled:bool,label:text) key(id);
group cardinal from rows by g:text=row.g aggregate n=count(),again=count();
group sums from rows where row.enabled && row.label!="skip" by g:text=row.g aggregate n=count(),s=sum(row.x),d=sum(row.x-row.y),choose=sum(row.label=="a"?row.y:row.x);
group whole from rows where row.enabled aggregate n=count(),s=sum(row.x);
group empty_global from rows where false aggregate n=count(),s=sum(row.y);
group keyless from rows aggregate n=count();
group absent from rows where row.label=="missing" by g:text=row.g aggregate n=count();
group extreme from rows by g:text=row.g aggregate n=count(),lo=min(row.x);
action put(id:int,g:text,x:int,y:int,enabled:bool,label:text,check:text,minimum:int)
  read item from rows(id=arg.id);
  set item(g=arg.g,x=arg.x,y=arg.y,enabled=arg.enabled,label=arg.label);
  read totals from sums(g=arg.check) after;
  read cardinality from cardinal(g=arg.check) after;
  read global from whole() after;
  require global.s>=arg.minimum else "rejected";
  return (n=present.totals?totals.n:0,s=present.totals?totals.s:0,all=cardinality.n,global=global.s);
end;
`;
const initial={rows:Array.from({length:1537},(_,id)=>({id,g:id%3===0?"b":"a",x:id-768,y:7-id%13,enabled:id%5!==0,label:["a","skip","e\u0301","é","\ud800","\u0000","東京"][id%7]}))};
function pair(residency={}){
  const p=compileNativeRelations(source);
  return {a:createNativeRelations(p,{initial,resources:false,computation:"machine",residency:{primaryStorage:"packed",...residency}}),
    b:createNativeRelations(p,{initial,resources:false,residency:{primaryStorage:"objects",...residency}})};
}
const point=(e,relation,key={})=>e.query({relation,key});
function compare(a,b){
  for(const relation of ["cardinal","sums","absent","extreme"])for(const g of ["a","b","missing"])
    assert.deepEqual(point(a,relation,{g}).row,point(b,relation,{g}).row);
  for(const relation of ["whole","empty_global","keyless"])assert.deepEqual(point(a,relation).row,point(b,relation).row);
}
function request(e,changes){return {expectedRevision:e.describe().revision,changes,limit:0};}
const up=(row)=>({relation:"rows",op:"upsert",row});
const remove=id=>({relation:"rows",op:"delete",key:{id:String(id)}});
test("machine reductions eliminate cardinality scans and fuse exact predicates, text equality and additive fields",()=>{
  const {a,b}=pair({pointMemo:{maxEntries:0}});
  const c=point(a,"cardinal",{g:"a"});
  assert.equal(c.work.groupRows,0);assert.equal(c.work.cardinalityReductions,1);
  const sum=point(a,"sums",{g:"a"});
  assert.deepEqual(sum.row,point(b,"sums",{g:"a"}).row);
  assert.ok(sum.work.packedReductionBatches>1&&sum.work.packedReductionRows===c.row.n*1);
  assert.equal(sum.work.packedReductionCells,sum.work.packedReductionRows*4);
  assert.equal(point(a,"keyless").work.cardinalityReductions,1);
  assert.equal(point(a,"absent",{g:"a"}).row,null);
  assert.deepEqual(point(a,"empty_global").row,{n:"0",s:"0"});
  compare(a,b);
  const action={operation:"put",arguments:{id:7,g:"b",x:41,y:-2,enabled:true,label:"a",check:"a",minimum:-99999999},limit:0};
  const preview=a.preview(action);
  assert.deepEqual(preview.result,b.preview(action).result);
  assert.ok(preview.postReadWork.packedReductionDeltaRows>0);
  assert.ok(preview.postReadWork.packedReductionBatches>0);
  assert.equal(a.describe().revision,0);
  assert.throws(()=>a.apply({...action,arguments:{...action.arguments,minimum:99999999}}),/rejected/);
  assert.equal(a.describe().revision,0);
  assert.throws(()=>a.apply(action,()=>{throw Error("durable refused");}),/durable refused/);
  assert.equal(a.describe().revision,0);
  assert.deepEqual(a.apply(action).result,b.apply(action).result);
  compare(a,b);
});
test("wide input and unsafe partial sums fall back to exact arithmetic, with no intermediate publication",()=>{
  const {a,b}=pair({pointMemo:{maxEntries:0}});
  const safe=9007199254740991n;
  const values=[safe,safe,1n<<80n,-(1n<<90n),-(1n<<63n),(1n<<63n)-1n];
  for(let i=0;i<values.length;i++){
    const changes=[up({id:10000+i,g:"a",x:String(values[i]),y:0,enabled:true,label:"a"})];
    a.apply(request(a,changes));b.apply(request(b,changes));
    const r=point(a,"whole");
    assert.deepEqual(r.row,point(b,"whole").row);
    if(i>=1)assert.ok(r.work.packedReductionFallbacks>0,JSON.stringify(r.work));
    // Wide coordinates and overflowing partials replay only their
    // containing batch; all previous valid machine partials survive.
    assert.ok(r.work.packedReductionBatches>=12,JSON.stringify(r.work));
    assert.equal(r.work.packedReductionRows,initial.rows.length+i+1);
    assert.ok((r.work.packedReductionExactRows??0)<=128);
  }
  const changes=values.map((_,i)=>remove(10000+i));
  a.apply(request(a,changes));b.apply(request(b,changes));
  compare(a,b);
  assert.ok(point(a,"whole").work.packedReductionBatches>0);
});
test("resident additive groups maintain correct sparse deltas and absent group lifecycle",()=>{
  const {a,b}=pair({pointMemo:{minWork:0},adaptive:false});
  compare(a,b);compare(a,b);compare(a,b);
  assert.ok(a.residencyStats().pointMemo.managedEntries>0);
  let random=821;
  const next=n=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return (random>>>8)%n;};
  for(let i=0;i<70;i++){
    const edits=new Map();
    for(let j=0;j<8;j++){
      const id=next(1650);
      edits.set(id,next(4)===0?remove(id):up({id,g:["a","b","missing"][next(3)],x:next(1000)-500,y:next(25)-12,
        enabled:next(2)===0,label:["skip","a","é","e\u0301","missing"][next(5)]}));
    }
    const changes=[...edits.values()];
    a.apply(request(a,changes));b.apply(request(b,changes));
    compare(a,b);
  }
  assert.deepEqual(a.exportBase(),b.exportBase());
  assert.equal(a.storageStats().derivedRows,0);
});
test("the same canonical reduction graph executes as a standalone checked Linux region",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const model=compileNativeRelations(source),node=model.views.find(v=>v.name==="sums");
  // The public compiled model has the canonical aggregate expressions;
  // the lowering's internal group descriptor also records extrema.
  const plan=nativeRelationReductionPlan({...node,extrema:[]});
  assert.ok(plan);
  const options={regionOptions:plan.regionOptions,isolate:true};
  const {image,manifest}=compileNativeLinuxExecutable(plan.program,plan.entry,options);
  assert.deepEqual(verifyNativeLinuxExecutable(plan.program,plan.entry,image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-group-reduce-"));
  try{
    const file=join(dir,"reduce");writeFileSync(file,image,{mode:0o700});
    const words=Array(plan.regionOptions.recordExtent).fill(0n),atoms=new Map(),atom=v=>{
      if(!atoms.has(v))atoms.set(v,BigInt(atoms.size+1));return atoms.get(v);
    };
    plan.constants.forEach((v,i)=>words[plan.header+i]=atom(v));
    const rows=initial.rows.slice(0,128);
    plan.fields.forEach((f,j)=>rows.forEach((row,i)=>words[plan.base+j*128+i]=f.type==="text"?atom(row[f.name]):f.type==="bool"?(row[f.name]?1n:0n):BigInt(row[f.name])));
    const input=Buffer.alloc(16+8*words.length);input.writeBigUInt64LE(BigInt(words.length));input.writeBigUInt64LE(128n,8);
    words.forEach((v,i)=>input.writeBigInt64LE(v,16+i*8));
    const r=spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
    assert.equal(r.status,0,r.stderr.toString());
    const output=Array.from({length:words.length},(_,i)=>r.stdout.readBigInt64LE(i*8));
    const expected=Array.from(runNativeProgram(plan.program,plan.entry,{s:words,n:128}),BigInt);
    assert.deepEqual(output,expected);
    const admitted=rows.filter(row=>row.enabled&&row.label!=="skip");
    const values=[BigInt(admitted.length),...node.aggregates.filter(a=>a.op==="sum").map(a=>admitted.reduce((s,row)=>s+BigInt(a.name==="s"?row.x:a.name==="d"?row.x-row.y:row.label==="a"?row.y:row.x),0n))];
    assert.deepEqual(output.slice(0,plan.header),values);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
