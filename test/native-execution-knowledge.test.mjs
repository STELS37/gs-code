import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {createTensorExecutionFeedback,replayTensorExecutionEvidence,tensorExecutionCaseId} from "../src/native-tensor-dispatch.mjs";
import {openNativeExecutionKnowledge,configuredNativeExecutionKnowledge,nativeExecutionEnvironment} from "../src/native-execution-knowledge.mjs";
import {hashObject} from "../src/snapshot.mjs";
const choices=["ordinary","overlap"],objective="latency";
const context=(key="original-model",extra={})=>({key,choices,objective,samples:3,validationSamples:3,minGainBps:500,...extra});
const sample=n=>({wallNs:n,cpuNs:n*2,work:5});
const series=n=>Array.from({length:3},()=>sample(n));
const evidence=(c=context(),win=true)=>({context:c,measurements:[series(100),series(70)],validation:{route:"overlap",samples:[series(100),series(win?75:120)]}});
function directory(t){
  const dir=mkdtempSync(join(tmpdir(),"gs-execution-knowledge-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
function learn(feedback,key,{reject=false,objective="latency"}={}){
  for(let i=0;i<30;i++){
    const ticket=feedback.acquire(key,choices,objective);
    if(ticket.phase==="steady")return {ticket,observations:i};
    const time=ticket.route==="ordinary"?100:ticket.phase==="validate"&&reject?120:70;
    feedback.observe(ticket,sample(time));
  }
  assert.fail("learning did not finish");
}
test("completed local measurements replay in a separate process without repeating exploration",t=>{
  const dir=directory(t),store=openNativeExecutionKnowledge(dir),f=createTensorExecutionFeedback({knowledge:store});
  const result=learn(f,"original-model");
  assert.equal(result.observations,14);
  assert.equal(result.ticket.route,"overlap");
  assert.equal(f.describe().knowledge.writes,1);
  const saved=store.lookup(context());
  assert.equal(saved.decision.stage,"validated");assert.equal(saved.decision.selected,"overlap");
  assert.equal(store.describe().revision,1);
  const journal=JSON.parse(readFileSync(join(dir,"commits","0000000000000001.json"),"utf8"));
  assert.equal(journal.payload.body.decision,undefined);
  assert.equal(journal.payload.body.key,tensorExecutionCaseId(context()));
  const child=JSON.parse(execFileSync(process.execPath,["--input-type=module","-e",`
    import {openNativeExecutionKnowledge} from ${JSON.stringify(new URL("../src/native-execution-knowledge.mjs",import.meta.url).href)};
    import {createTensorExecutionFeedback} from ${JSON.stringify(new URL("../src/native-tensor-dispatch.mjs",import.meta.url).href)};
    const store=openNativeExecutionKnowledge(process.argv[1]),f=createTensorExecutionFeedback({knowledge:store});
    const ticket=f.acquire("original-model",["ordinary","overlap"],"latency");
    const result=f.observe(ticket,{wallNs:80,cpuNs:160,work:5});
    console.log(JSON.stringify({ticket,result,feedback:f.describe(),store:store.describe()}));
  `,dir],{encoding:"utf8"}));
  assert.equal(child.ticket.phase,"steady");assert.equal(child.ticket.route,"overlap");
  assert.equal(child.result.knowledge.id,saved.id);assert.equal(child.feedback.knowledge.hits,1);
  assert.equal(child.feedback.explorations,0);assert.equal(child.store.revision,1);
});
test("rejected nominations are retained, expire and can be replaced without a parallel history",t=>{
  let now=1000;const dir=directory(t),clock=()=>now,options={now:clock,maxAgeMs:100},
    a=openNativeExecutionKnowledge(dir,options),b=openNativeExecutionKnowledge(dir,options);
  const initial=learn(createTensorExecutionFeedback({knowledge:a}),"original-model",{reject:true});
  assert.equal(initial.ticket.route,"ordinary");
  const old=b.lookup(context());assert.equal(old.decision.stage,"rejected");assert.equal(old.expired,false);
  assert.equal(createTensorExecutionFeedback({knowledge:b}).acquire("original-model",choices,objective).phase,"steady");
  now=1100;assert.equal(b.lookup(context()).expired,true);
  const fresh=createTensorExecutionFeedback({knowledge:b});
  assert.equal(learn(fresh,"original-model").ticket.route,"overlap");
  const saved=a.lookup(context());assert.notEqual(saved.id,old.id);assert.equal(saved.revision,2);
  assert.equal(saved.expired,false);
  assert.equal(a.record(evidence(),old.id).status,"conflict");
  assert.equal(a.describe().revision,2);
  now=1050;assert.equal(a.lookup(context()).expired,true);
});
test("concurrent writers merge disjoint cases and reject stale replacements; peer reuse stales tickets",t=>{
  const dir=directory(t),a=openNativeExecutionKnowledge(dir),b=openNativeExecutionKnowledge(dir),
    f=createTensorExecutionFeedback({knowledge:b}),stale=f.acquire("original-model",choices,objective);
  assert.equal(stale.phase,"warmup");
  const first=a.record(evidence());assert.equal(first.status,"stored");
  assert.equal(b.record(evidence()).status,"conflict");
  assert.equal(b.record(evidence(context("another-model"),false)).status,"stored");
  assert.equal(a.describe().cases,2);assert.equal(a.describe().revision,2);
  const peer=f.acquire("original-model",choices,objective);
  assert.equal(peer.phase,"steady");assert.equal(peer.route,"overlap");
  assert.equal(f.observe(stale,sample(100)).discarded,"stale-case");
  assert.equal(f.observe(peer,sample(70)).knowledge.id,first.id);
  assert.equal(f.describe().knowledge.hits,1);
  for(const [key,routes,obj] of [["another-revision",choices,objective],["original-model",choices,"cpu-time"],["original-model",["ordinary","different"],objective]])
    assert.equal(f.acquire(key,routes,obj).phase,"warmup");
});
test("store replays raw measurements and rejects incomplete or fabricated histories",t=>{
  const dir=directory(t),store=openNativeExecutionKnowledge(dir);
  const invalid=evidence();invalid.validation=null;
  assert.throws(()=>store.record(invalid),/incomplete durable execution validation/);
  assert.equal(store.describe().revision,0);
  const raw=evidence();raw.measurements[0][0].unrelated="not a cost receipt";raw.decision={selected:"foreign"};
  const saved=store.record(raw);assert.equal(saved.decision.selected,"overlap");
  const file=join(dir,"commits","0000000000000001.json"),entry=JSON.parse(readFileSync(file,"utf8"));
  assert.equal(entry.payload.body.measurements[0][0].unrelated,undefined);
  assert.equal(entry.payload.body.decision,undefined);
  // Even a structurally rehashed invalid record cannot bypass ranking.
  entry.payload.body.validation.route="foreign";
  entry.payload.id=hashObject(entry.payload.body);
  const {recordHash,...body}=entry;
  entry.recordHash=hashObject(body);
  writeFileSync(file,JSON.stringify(entry));
  assert.throws(()=>openNativeExecutionKnowledge(dir),/incomplete durable execution validation/);
});
test("a failed knowledge store does not turn a successful exact computation into a failed request",()=>{
  const fail=()=>{throw Error("storage unavailable");},f=createTensorExecutionFeedback({knowledge:{lookup:fail,record:fail}});
  assert.equal(learn(f,"original-model").ticket.route,"overlap");
  assert.ok(f.describe().knowledge.errors>0);assert.equal(f.describe().knowledge.writes,0);
  assert.equal(f.describe().decisions,1);
});
test("persistent local identity is lazy and separates source environment",t=>{
  const dir=directory(t),store=configuredNativeExecutionKnowledge(dir),root=join(dir,"execution-timing");
  assert.equal(existsSync(root),false);
  assert.match(nativeExecutionEnvironment(),/^[a-f0-9]{64}$/);
  assert.equal(nativeExecutionEnvironment(),nativeExecutionEnvironment());
  assert.equal(store.lookup(context()),undefined);assert.ok(existsSync(root));
  const other=context("old-environment");
  store.record(evidence(other));
  assert.equal(store.lookup(context()),undefined);
  assert.equal(store.lookup(other).decision.selected,"overlap");
});

const routes=["ordinary","overlap","alternative","deep","economy"];
const family=hashObject(["physical-workload",5]),subject=name=>hashObject(["checkpoint",name]);
function relatedCase(key,name,extra={}){
  return context(key,{choices:routes,family,subject:subject(name),...extra});
}
function independentEvidence(c,selected="overlap"){
  const costs=c.choices.map(route=>series(route===c.choices[0]?100:route===selected?60:130));
  return {context:c,measurements:costs,validation:selected===c.choices[0]?null:
    {route:selected,samples:[series(100),series(65)]}};
}
function driveRelated(f,c,cost){
  const phases=[];let decision;
  for(let i=0;i<60;i++){
    const ticket=f.acquire(c.key,c.choices,c.objective,c);
    phases.push(ticket.phase);
    if(ticket.phase==="steady")return {ticket,phases,decision};
    const result=f.observe(ticket,sample(cost(ticket)));
    if(result.decision)decision=result.decision;
  }
  assert.fail("related learning did not finish");
}
test("related models nominate a locally validated route using eight exploratory requests",t=>{
  const dir=directory(t),store=openNativeExecutionKnowledge(dir),a=relatedCase("donor","first"),b=relatedCase("target","second");
  const source=store.record(independentEvidence(a));
  const f=createTensorExecutionFeedback({knowledge:store}),result=driveRelated(f,b,t=>t.route==="overlap"?70:100);
  assert.deepEqual(result.phases,["guided-warmup","guided-warmup",...Array(6).fill("guided-validate"),"steady"]);
  assert.equal(result.ticket.route,"overlap");assert.equal(f.describe().explorations,8);
  assert.equal(result.decision.guidance.outcome,"accepted");assert.deepEqual(result.decision.guidance.sources,[source.id]);
  assert.equal(f.describe().knowledge.guidedAccepted,1);
  const saved=store.lookup(b),reopened=openNativeExecutionKnowledge(dir);
  assert.deepEqual(saved.decision,result.decision);
  const again=createTensorExecutionFeedback({knowledge:reopened});
  const ticket=again.acquire(b.key,b.choices,b.objective,b);
  assert.equal(ticket.phase,"steady");assert.equal(ticket.route,"overlap");
  const entry=JSON.parse(readFileSync(join(dir,"commits","0000000000000002.json"),"utf8"));
  assert.equal(entry.payload.body.measurements,null);
  assert.equal(entry.payload.body.guidance.samples.flat().length,6);
  const next=store.related(relatedCase("third","third"));
  assert.deepEqual(next.sources,[source.id]); // guided results are not donor votes
});
test("rejected transfer performs complete exploration, finds an alternative and retains negative evidence",t=>{
  const dir=directory(t),store=openNativeExecutionKnowledge(dir),a=relatedCase("donor","first"),b=relatedCase("target","second");
  store.record(independentEvidence(a));
  const f=createTensorExecutionFeedback({knowledge:store}),result=driveRelated(f,b,t=>t.route==="ordinary"?100:t.route==="alternative"?60:130);
  assert.equal(result.phases.length,35);assert.equal(result.ticket.route,"alternative");
  assert.equal(f.describe().knowledge.guidedRejected,1);
  const saved=store.lookup(b);assert.equal(saved.decision.selected,"alternative");
  assert.equal(saved.decision.guidance.outcome,"rejected");
  assert.deepEqual(saved.decision,result.decision);
  assert.equal(store.related(relatedCase("conflict","third")),undefined);
});
test("family index separates objectives, geometries and routes, ignores stale and conflicting donors",t=>{
  let now=1000;const store=openNativeExecutionKnowledge(directory(t),{now:()=>now,maxAgeMs:100}),
    a=relatedCase("a","first"),b=relatedCase("b","second");
  const first=store.record(independentEvidence(a));
  assert.deepEqual(store.related(b).sources,[first.id]);
  assert.equal(store.related({...b,objective:"cpu-time"}),undefined);
  assert.equal(store.related({...b,family:hashObject("different")}),undefined);
  assert.equal(store.related({...b,choices:routes.slice(0,4)}),undefined);
  assert.equal(store.related(a),undefined);
  now=1010;
  const second=store.record(independentEvidence(relatedCase("a2","first")));
  assert.deepEqual(store.related(b).sources,[second.id]); // one vote per subject
  const independent=store.record(independentEvidence(relatedCase("c","third")));
  assert.deepEqual(new Set(store.related(b).sources),new Set([second.id,independent.id]));
  store.record(independentEvidence(relatedCase("d","fourth"),"ordinary"));
  assert.equal(store.related(b),undefined);
  now=1110;assert.equal(store.related(b),undefined);
});
test("a related receipt cannot become an exact decision without comparable local validation",t=>{
  const store=openNativeExecutionKnowledge(directory(t)),a=relatedCase("a","first"),b=relatedCase("b","second"),donor=store.record(independentEvidence(a));
  const guided={context:b,measurements:null,validation:null,
    guidance:{route:"overlap",sources:[donor.id],samples:[series(100),series(120)]}};
  assert.throws(()=>store.record(guided),/unvalidated related execution route/);
  guided.guidance.samples[1]=series(60);guided.guidance.samples[1][0].work=6;
  assert.throws(()=>store.record(guided),/unvalidated related execution route/);
  assert.equal(store.describe().revision,1);
  guided.guidance.samples[1]=series(60);
  const saved=store.record(guided);assert.equal(saved.decision.selected,"overlap");
});
