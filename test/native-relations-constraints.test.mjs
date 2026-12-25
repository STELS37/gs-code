import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn} from "node:child_process";
import {DatabaseSync} from "node:sqlite";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {fileURLToPath} from "node:url";
import {createNativeRelations,compileNativeRelations} from "../src/native-relations.mjs";
import {openNativeRelationsStore} from "../src/native-relations-store.mjs";

const source=`relation cases(id:text,status:text) key(id);
relation jobs(id:text,case_id:text,status:text,owner:text) key(id);
reference jobs(case_id) to cases(id);
join violations from jobs,cases on (left.case_id,right.id)
  where right.status=="CLOSED" && left.status!="DONE" select state:text=left.status;
assert empty violations;
group open_by_case from jobs where row.status!="DONE" by case_id:text=row.case_id aggregate n=count();`;
const put=(relation,row)=>({relation,op:"upsert",row});
const del=(relation,id)=>({relation,op:"delete",key:{id}});
const guard=(relation,id,row)=>({relation,key:{id},row});
const c=(id,status="OPEN")=>({id,status});
const j=(id,case_id,status="OPEN",owner="")=>({id,case_id,status,owner});
const initial={cases:[c("a"),c("b")],jobs:[j("one","a"),j("two","b")]};
const dirFor=t=>{const dir=mkdtempSync(path.join(tmpdir(),"gs-relational-integrity-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};

test("canonical constraints preserve unmodified model identities and normalize complete composite references",()=>{
  const base='relation p(a:text,b:int) key(a,b); relation q(id:int,x:int,y:text) key(id);';
  const first=compileNativeRelations(base+' reference q(x,y) to p(b,a);');
  const second=compileNativeRelations(base+' reference q(y,x) to p(a,b);');
  assert.deepEqual(first,second);
  assert.deepEqual(compileNativeRelations(structuredClone(first)),first);
  assert.equal(compileNativeRelations(base).constraints,undefined);
  assert.notEqual(first.modelHash,compileNativeRelations(base).modelHash);
  assert.throws(()=>compileNativeRelations(base+' reference q(x) to p(b);'),/complete target key/);
  assert.throws(()=>compileNativeRelations(base+' reference q(x,y) to p(a,b);'),/incompatible reference field/);
  assert.throws(()=>compileNativeRelations(base+' assert empty missing;'),/unknown assertion relation/);
  assert.throws(()=>compileNativeRelations(base+' reference q(x,y) to p(b,a); reference q(y,x) to p(a,b);'),/duplicate relation constraint/);
  const e=createNativeRelations(first);
  e.apply({expectedRevision:0,changes:[put("q",{id:1,x:8,y:"p"}),put("p",{a:"p",b:8})]});
  assert.throws(()=>e.apply({expectedRevision:1,changes:[{relation:"p",op:"delete",key:{b:8,a:"p"}}]}),/reference violated/);
});

test("initial, preview, commit and publication use the same net-state invariants",()=>{
  assert.throws(()=>createNativeRelations(source,{initial:{jobs:[j("lost","absent")]}}),/reference violated/);
  assert.throws(()=>createNativeRelations(source,{initial:{cases:[c("a","CLOSED")],jobs:[j("one","a")]}}),/assert empty violated/);
  const e=createNativeRelations(source,{initial});
  const before=e.exportBase(),stats=e.storageStats();
  for(const changes of [[del("cases","a")],[put("cases",c("a","CLOSED"))],[put("jobs",j("three","missing"))]]){
    assert.throws(()=>e.preview({expectedRevision:0,changes}),/violated/);
    let calls=0;
    assert.throws(()=>e.apply({expectedRevision:0,changes},()=>calls++),/violated/);
    assert.equal(calls,0);assert.deepEqual(e.exportBase(),before);assert.deepEqual(e.storageStats(),stats);
  }
  const request={expectedRevision:0,changes:[put("cases",c("a","CLOSED")),put("jobs",j("one","a","DONE"))]};
  assert.equal(e.preview(request).revision,0);
  assert.throws(()=>e.apply(request,()=>{throw Error("disk error");}),/disk error/);
  assert.deepEqual(e.exportBase(),before);
  assert.equal(e.apply(request).revision,1);
  assert.equal(e.query({relation:"violations"}).total,0);
  e.apply({expectedRevision:1,changes:[del("cases","a"),del("jobs","one")]});
  assert.deepEqual(e.exportBase().cases,[c("b")]);
});

test("cyclic references, reparenting and self reference validate final rows",()=>{
  const s='relation tree(id:int,parent:int) key(id); reference tree(parent) to tree(id);';
  const e=createNativeRelations(s);
  e.apply({expectedRevision:0,changes:[put("tree",{id:1,parent:2}),put("tree",{id:2,parent:1}),put("tree",{id:3,parent:3})]});
  assert.throws(()=>e.apply({expectedRevision:1,changes:[del("tree",2)]}),/reference violated/);
  e.apply({expectedRevision:1,changes:[del("tree",2),put("tree",{id:1,parent:1})]});
  e.apply({expectedRevision:2,changes:[del("tree",1),del("tree",3)]});
  assert.deepEqual(e.exportBase().tree,[]);
});

test("guarded transactions accept independent revisions and reject lost updates and changed derived read values",()=>{
  const e=createNativeRelations(source,{initial});
  const a={guards:[guard("jobs","one",j("one","a"))],changes:[put("jobs",j("one","a","OPEN","agent:a"))]};
  const b={guards:[guard("jobs","two",j("two","b"))],changes:[put("jobs",j("two","b","OPEN","agent:b"))]};
  assert.equal(e.apply(a).revision,1);
  assert.equal(e.apply(b).revision,2);
  assert.throws(()=>e.apply(a),/row guard conflict/);
  assert.throws(()=>e.apply({guards:[],changes:[put("jobs",j("one","a"))]}),/missing row guard/);
  assert.throws(()=>e.apply({guards:[guard("jobs","one",j("two","b"))],changes:[]}),/row guard key mismatch/);
  assert.throws(()=>e.apply({expectedRevision:2,guards:[],changes:[]}),/choose revision or row guards/);
  const observed=e.query({relation:"open_by_case",key:{case_id:"a"}}).row;
  const close={guards:[guard("cases","a",c("a")),{relation:"open_by_case",key:{case_id:"a"},row:observed}],changes:[put("cases",c("a","CLOSED"))]};
  e.apply({guards:[guard("jobs","three",null)],changes:[put("jobs",j("three","a"))]});
  assert.throws(()=>e.apply(close),/row guard conflict: open_by_case/);
  assert.equal(e.query({relation:"cases",key:{id:"a"}}).row.status,"OPEN");
  assert.equal(e.query({relation:"violations"}).total,0);
});

test("durable constrained store rejects bad batches without appending and restores canonical state",t=>{
  const dir=dirFor(t),a=openNativeRelationsStore(dir,source,{initial}),b=openNativeRelationsStore(dir,source);
  const before=readdirSync(path.join(dir,"commits")).length;
  assert.throws(()=>a.apply({guards:[guard("cases","a",c("a"))],changes:[del("cases","a")]}),/reference violated/);
  assert.equal(readdirSync(path.join(dir,"commits")).length,before);
  a.apply({guards:[guard("jobs","one",j("one","a"))],changes:[put("jobs",j("one","a","DONE"))]});
  b.apply({guards:[guard("jobs","two",j("two","b"))],changes:[put("jobs",j("two","b","DONE"))]});
  a.apply({guards:[guard("cases","a",c("a"))],changes:[put("cases",c("a","CLOSED"))]});
  a.checkpoint();
  const restored=openNativeRelationsStore(dir,source);
  assert.equal(restored.describe().revision,3);
  assert.equal(restored.query({relation:"violations"}).total,0);
  assert.equal(restored.query({relation:"cases",key:{id:"a"}}).row.status,"CLOSED");
  assert.throws(()=>restored.apply({guards:[guard("jobs","one",j("one","a","DONE"))],changes:[put("jobs",j("one","a"))]}),/assert empty violated/);
});

test("concurrent guarded native store agents merge independent writes and reject competing claims",async t=>{
  const dir=dirFor(t);
  const model='relation jobs(id:text,owner:text) key(id);';
  const store=openNativeRelationsStore(dir,model,{initial:{jobs:[]}});
  const url=new URL("../src/native-relations-store.mjs",import.meta.url).href;
  const code="import {openNativeRelationsStore} from "+JSON.stringify(url)+";\n"+
    'const [dir,model,id,owner]=process.argv.slice(1);const e=openNativeRelationsStore(dir,model);console.log("ready");process.stdin.once("data",()=>{try{const r=e.apply({guards:[{relation:"jobs",key:{id},row:null}],changes:[{relation:"jobs",op:"upsert",row:{id,owner}}]});console.log(JSON.stringify({accepted:true,rebases:r.rebases}));}catch(err){console.log(JSON.stringify({accepted:false,error:err.message}));}process.stdin.pause();});';
  function worker(id,owner){
    const child=spawn(process.execPath,["--input-type=module","-e",code,dir,model,id,owner],{stdio:["pipe","pipe","pipe"]});
    t.after(()=>{if(child.exitCode===null)child.kill();});
    let output="",errors="";
    const ready=new Promise((resolve,reject)=>{
      child.on("error",reject);
      child.stdout.on("data",chunk=>{output+=chunk.toString();if(output.includes("ready\n"))resolve();});
      child.on("exit",code=>{if(!output.includes("ready\n"))reject(Error("worker exited "+code));});
    });
    child.stderr.on("data",chunk=>errors+=chunk);
    const done=new Promise((resolve,reject)=>child.on("exit",code=>code===0?resolve(JSON.parse(output.trim().split("\n").at(-1))):reject(Error(errors))));
    return {ready,done,start:()=>child.stdin.end("go")};
  }
  const agents=[worker("a","one"),worker("b","two"),worker("shared","three"),worker("shared","four")];
  await Promise.all(agents.map(a=>a.ready));agents.forEach(a=>a.start());
  const results=await Promise.all(agents.map(a=>a.done));
  assert.equal(results.filter(r=>r.accepted).length,3);
  assert.match(results.find(r=>!r.accepted).error,/row guard conflict/);
  assert.equal(store.describe().revision,3);
  assert.equal(store.query({relation:"jobs"}).total,3);
});

test("sparse integrity agrees with independent SQL after mixed valid and invalid candidate batches",()=>{
  const e=createNativeRelations(source,{initial});
  const sql=new DatabaseSync(":memory:");
  let revision=0,accepted=0,rejected=0;
  try{
    sql.exec("CREATE TABLE cases(id TEXT PRIMARY KEY,status TEXT NOT NULL); CREATE TABLE jobs(id TEXT PRIMARY KEY,case_id TEXT NOT NULL,status TEXT NOT NULL,owner TEXT NOT NULL);");
    const cases=sql.prepare("INSERT INTO cases VALUES(?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status");
    const jobs=sql.prepare("INSERT INTO jobs VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET case_id=excluded.case_id,status=excluded.status,owner=excluded.owner");
    for(const row of initial.cases)cases.run(row.id,row.status);
    for(const row of initial.jobs)jobs.run(row.id,row.case_id,row.status,row.owner);
    const violations=sql.prepare("SELECT count(*) AS n FROM jobs j LEFT JOIN cases c ON c.id=j.case_id WHERE c.id IS NULL OR (c.status='CLOSED' AND j.status<>'DONE')");
    const snapshot=()=>({cases:sql.prepare("SELECT * FROM cases ORDER BY id").all(),jobs:sql.prepare("SELECT * FROM jobs ORDER BY id").all()});
    let state=0x123abc;
    const random=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>8)%n;};
    const ids=["a","b","c","d"],jobIds=["one","two","three","four","five"];
    const norm=rows=>rows.map(row=>({...row})).sort((a,b)=>a.id.localeCompare(b.id));
    for(let i=0;i<320;i++){
      const cid=ids[random(ids.length)],jid=jobIds[random(jobIds.length)];
      const changes=[
        random(4)===0?del("cases",cid):put("cases",c(cid,random(3)===0?"CLOSED":"OPEN")),
        random(4)===0?del("jobs",jid):put("jobs",j(jid,ids[random(ids.length)],random(2)?"DONE":"OPEN"))
      ];
      sql.exec("BEGIN");
      for(const m of changes){
        if(m.op==="delete")sql.prepare("DELETE FROM "+m.relation+" WHERE id=?").run(m.key.id);
        else if(m.relation==="cases")cases.run(m.row.id,m.row.status);
        else jobs.run(m.row.id,m.row.case_id,m.row.status,m.row.owner);
      }
      if(violations.get().n){
        sql.exec("ROLLBACK");
        assert.throws(()=>e.apply({expectedRevision:revision,changes}),/violated/);
        rejected++;
      }else{
        sql.exec("COMMIT");
        const result=e.apply({expectedRevision:revision,changes});
        revision=result.revision;accepted++;
      }
      const facts=snapshot();
      assert.deepEqual(norm(e.exportBase().cases),norm(facts.cases));
      assert.deepEqual(norm(e.exportBase().jobs),norm(facts.jobs));
      assert.equal(e.describe().revision,revision);
    }
    assert.ok(accepted>20&&rejected>20);
  }finally{sql.close();}
});

test("MCP exposes guarded atomic updates through the existing relation tool",async t=>{
  const dir=dirFor(t);
  const {writeFileSync}=await import("node:fs");
  const file=path.join(dir,"model.gs");
  writeFileSync(file,'relation claims(id:text,actor:text) key(id);');
  const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  const client=new Client({name:"guarded-relation-test",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-relations",file]}));
    const request={guards:[{relation:"claims",key:{id:"job"},row:null}],changes:[put("claims",{id:"job",actor:"one"})]};
    const result=await client.callTool({name:"gs_relations_apply",arguments:request});
    assert.notEqual(result.isError,true,JSON.stringify(result));
    assert.equal(result.structuredContent.revision,1);
    const conflict=await client.callTool({name:"gs_relations_apply",arguments:request});
    assert.equal(conflict.isError,true);
    const strict=await client.callTool({name:"gs_relations_apply",arguments:{expectedRevision:1,changes:[put("claims",{id:"job2",actor:"two"})]}});
    assert.notEqual(strict.isError,true,JSON.stringify(strict));
    assert.equal(strict.structuredContent.revision,2);
  }finally{await client.close();}
});

const actionSource=`relation jobs(id:text,owner:text,version:int,done:bool) key(id);
relation receipts(id:text,job:text,version:int) key(id);
reference receipts(job) to jobs(id);
action create(id:text)
  read job from jobs(id=arg.id);
  require !present.job else "duplicate";
  set job(owner="",version=0,done=false);
  return (id=arg.id);
end;
action claim(id:text,actor:text)
  read job from jobs(id=arg.id);
  require present.job else "missing";
  require !job.done && (job.owner=="" || job.owner==arg.actor) else "occupied";
  let changed=job.owner!=arg.actor;
  let version=local.changed?job.version+1:job.version;
  set job(owner=arg.actor,version=local.version) when local.changed;
  return (version=local.version,owner=arg.actor);
end;
action finish(id:text,actor:text,request:text)
  read receipt from receipts(id=arg.request);
  require !present.receipt || receipt.job==arg.id else "receipt_conflict";
  read job from jobs(id=arg.id);
  require present.job else "missing";
  require present.receipt || (!job.done && job.owner==arg.actor) else "not_owner";
  let version=present.receipt?receipt.version:job.version+1;
  set job(done=true,owner="",version=local.version) when !present.receipt;
  set receipt(job=arg.id,version=local.version) when !present.receipt;
  return (version=local.version,replayed=present.receipt);
end;`;
const action=(operation,args)=>({operation,arguments:args,limit:0});

test("typed native actions are canonical, read absent rows explicitly, and reject partial writes",()=>{
  const model=compileNativeRelations(actionSource);
  assert.deepEqual(compileNativeRelations(structuredClone(model)),model);
  assert.equal(model.operations.length,3);
  const e=createNativeRelations(model);
  assert.throws(()=>e.apply(action("claim",{id:"x",actor:"a"})),/action rejected: missing/);
  assert.throws(()=>e.apply(action("create",{id:1})),/invalid text/);
  const preview=e.preview(action("create",{id:"x"}));
  assert.deepEqual(preview.result,{id:"x"});assert.equal(e.describe().revision,0);
  assert.equal(e.apply(action("create",{id:"x"})).revision,1);
  assert.throws(()=>e.apply(action("create",{id:"x"})),/action rejected: duplicate/);
  assert.equal(e.apply(action("claim",{id:"x",actor:"a"})).result.version,"1");
  assert.equal(e.apply(action("claim",{id:"x",actor:"a"})).changed,false);
  assert.throws(()=>e.apply(action("claim",{id:"x",actor:"b"})),/action rejected: occupied/);
  assert.throws(()=>e.apply({...action("finish",{id:"x",actor:"a",request:"r"}),expectedRevision:1}),/revision conflict/);
  assert.throws(()=>e.apply(action("finish",{id:"x",actor:"b",request:"r"})),/action rejected: not_owner/);
  assert.equal(e.query({relation:"receipts"}).total,0);
  assert.equal(e.apply(action("finish",{id:"x",actor:"a",request:"r"})).result.version,"2");
  const replay=e.apply(action("finish",{id:"x",actor:"a",request:"r"}));
  assert.equal(replay.result.replayed,true);assert.equal(replay.changed,false);assert.equal(replay.revision,3);
  assert.throws(()=>e.apply(action("finish",{id:"z",actor:"a",request:"r"})),/receipt_conflict/);
  assert.throws(()=>e.apply({...action("claim",{id:"x",actor:"a"}),changes:[]}),/invalid declaration or request/);
  const base='relation r(id:text,n:int) key(id);';
  assert.throws(()=>compileNativeRelations(base+' action f(id:text) read row from r(id=arg.id); set row(id="new"); return (); end;'),/unknown action binding/);
  assert.throws(()=>compileNativeRelations(base+' action f() read row from r(); return (); end;'),/complete key/);
  assert.throws(()=>compileNativeRelations(base+' action f() read row from r(id="x"); set row(n=true); return (); end;'),/type/);
  const absent=createNativeRelations(base+' action f() read row from r(id="x"); return (n=row.n); end;');
  assert.throws(()=>absent.apply(action("f",{})),/absent field/);
  const duplicate=createNativeRelations(base+' action f() read a from r(id="x"); read b from r(id="x"); set a(n=1); set b(n=2); return (); end;');
  assert.throws(()=>duplicate.apply(action("f",{})),/multiple action writes/);
  assert.equal(duplicate.describe().revision,0);
  const rollback=createNativeRelations(base+' action f() read row from r(id="x"); set row(n=1); require false else "stop"; return (); end;');
  assert.throws(()=>rollback.apply(action("f",{})),/action rejected: stop/);
  assert.equal(rollback.query({relation:"r"}).total,0);
  const keyOnly=createNativeRelations('relation edge(id:text) key(id); action f() read e from edge(id="x"); set e(); return (); end;');
  assert.equal(keyOnly.apply(action("f",{})).revision,1);
});

test("named native actions recover exact receipts across process reopen and failed publication",t=>{
  const dir=dirFor(t),a=openNativeRelationsStore(dir,actionSource,{initial:{jobs:[],receipts:[]}}),b=openNativeRelationsStore(dir,actionSource);
  a.apply(action("create",{id:"a"}));b.apply(action("create",{id:"b"}));
  a.apply(action("claim",{id:"a",actor:"one"}));b.apply(action("claim",{id:"b",actor:"two"}));
  const finish=action("finish",{id:"a",actor:"one",request:"r"});
  a.apply(finish);
  a.checkpoint();
  const reopened=openNativeRelationsStore(dir,actionSource);
  const replay=reopened.apply(finish);
  assert.equal(replay.changed,false);assert.equal(replay.result.replayed,true);assert.equal(replay.revision,5);
  assert.equal(reopened.query({relation:"receipts"}).total,1);
  assert.equal(reopened.query({relation:"jobs",key:{id:"b"}}).row.owner,"two");
  const memory=createNativeRelations(actionSource);
  assert.throws(()=>memory.apply(action("create",{id:"x"}),()=>{throw Error("storage failure");}),/storage failure/);
  assert.equal(memory.query({relation:"jobs"}).total,0);
});

test("independent processes execute named actions against current facts rather than stale plans",async t=>{
  const dir=dirFor(t),store=openNativeRelationsStore(dir,actionSource,{initial:{jobs:[],receipts:[]}});
  for(const id of ["a","b","shared"])store.apply(action("create",{id}));
  const url=new URL("../src/native-relations-store.mjs",import.meta.url).href;
  const code="import {openNativeRelationsStore} from "+JSON.stringify(url)+";\n"+
    'const [dir,source,id,actor]=process.argv.slice(1);const e=openNativeRelationsStore(dir,source);console.log("ready");process.stdin.once("data",()=>{try{const r=e.apply({operation:"claim",arguments:{id,actor},limit:0});console.log(JSON.stringify({accepted:true,version:r.result.version,rebases:r.rebases}));}catch(err){console.log(JSON.stringify({accepted:false,error:err.message}));}process.stdin.pause();});';
  function worker(id,actor){
    const child=spawn(process.execPath,["--input-type=module","-e",code,dir,actionSource,id,actor],{stdio:["pipe","pipe","pipe"]});
    t.after(()=>{if(child.exitCode===null)child.kill();});
    let output="",errors="";
    const ready=new Promise((resolve,reject)=>{
      child.on("error",reject);
      child.stdout.on("data",chunk=>{output+=chunk.toString();if(output.includes("ready\n"))resolve();});
      child.on("exit",code=>{if(!output.includes("ready\n"))reject(Error("worker exited "+code));});
    });
    child.stderr.on("data",chunk=>errors+=chunk);
    const done=new Promise((resolve,reject)=>child.on("exit",code=>code===0?resolve(JSON.parse(output.trim().split("\n").at(-1))):reject(Error(errors))));
    return {ready,done,start:()=>child.stdin.end("go")};
  }
  const agents=[worker("a","one"),worker("b","two"),worker("shared","three"),worker("shared","four")];
  await Promise.all(agents.map(a=>a.ready));agents.forEach(a=>a.start());
  const results=await Promise.all(agents.map(a=>a.done));
  assert.equal(results.filter(r=>r.accepted).length,3);
  assert.match(results.find(r=>!r.accepted).error,/action rejected: occupied/);
  assert.equal(store.describe().revision,6);
});

test("named model actions use the existing MCP transaction surface",async t=>{
  const dir=dirFor(t),{writeFileSync}=await import("node:fs"),file=path.join(dir,"model.gs");
  writeFileSync(file,actionSource);
  const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  const client=new Client({name:"native-action-test",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native-relations",file]}));
    const request=action("create",{id:"a"});
    const p=await client.callTool({name:"gs_relations_preview",arguments:request});
    assert.notEqual(p.isError,true,JSON.stringify(p));
    assert.equal(p.structuredContent.revision,0);
    const r=await client.callTool({name:"gs_relations_apply",arguments:request});
    assert.notEqual(r.isError,true,JSON.stringify(r));
    assert.deepEqual(r.structuredContent.result,{id:"a"});
    const failure=await client.callTool({name:"gs_relations_apply",arguments:request});
    assert.equal(failure.isError,true);
  }finally{await client.close();}
});

// Selection is a scoped relation demand, not a persisted queue. The
// observations made for the winning candidate are the action's bindings.
const choiceSource=`relation jobs(id:text,workspace:text,priority:int,due:int,done:bool) key(id);
relation owners(id:text,actor:text) key(id);
relation claims(id:text,actor:text) key(id);
action next(workspace:text,id:text,actor:text)
  choose task from jobs(workspace=arg.workspace,id=arg.id when arg.id!="");
    read owner from owners(id=task.id);
    read claim from claims(id=task.id);
    let rejection=task.done?"done":!present.owner || owner.actor!=arg.actor?"not_assigned":
      present.claim?"occupied":"";
    where arg.id!="" || local.rejection=="";
    order task.priority desc,task.due asc,task.id asc;
  endchoose;
  require present.task else "no_work";
  require local.rejection=="" else local.rejection;
  set claim(actor=arg.actor);
  return (id=task.id,priority=task.priority);
end;
action next_after(id:text,workspace:text)
  read job from jobs(id=arg.id);
  require present.job else "missing";
  set job(done=true);
  read finished from jobs(id=arg.id) after;
  require finished.done else "not_finished";
  choose task from jobs(workspace=arg.workspace);
    where !task.done;
    order task.priority desc,task.due asc,task.id asc;
  endchoose;
  return (found=present.task,id=present.task?task.id:"");
end;`;
const choiceInitial={
  jobs:[
    {id:"c",workspace:"w",priority:9,due:2,done:false},
    {id:"b",workspace:"w",priority:9,due:1,done:false},
    {id:"a",workspace:"w",priority:9,due:1,done:false},
    {id:"done",workspace:"w",priority:100,due:0,done:true},
    {id:"foreign",workspace:"w",priority:1000,due:0,done:false},
    {id:"other",workspace:"other",priority:1000,due:0,done:false}
  ],
  owners:["a","b","c","done","other"].map(id=>({id,actor:"one"})),
  claims:[]
};
const nextRequest=(id="",workspace="w",actor="one")=>({operation:"next",arguments:{id,workspace,actor},limit:0});

test("native choice ranks scoped candidates, reuses correlated observations and exposes exact diagnostics",()=>{
  const model=compileNativeRelations(choiceSource);
  assert.deepEqual(compileNativeRelations(structuredClone(model)),model);
  const e=createNativeRelations(model,{initial:choiceInitial});
  const preview=e.preview(nextRequest());
  assert.equal(preview.result.id,"a");
  assert.equal(preview.readWork.choiceCandidates,5);
  assert.equal(preview.readWork.choiceEligible,3);
  assert.equal(e.describe().revision,0);
  assert.equal(e.query({relation:"claims"}).total,0);
  assert.equal(e.apply(nextRequest()).result.id,"a");
  const targeted=e.preview(nextRequest("c"));
  assert.equal(targeted.result.id,"c");
  assert.equal(targeted.readWork.choiceCandidates,1);
  assert.throws(()=>e.apply(nextRequest("a")),/action rejected: occupied/);
  assert.throws(()=>e.apply(nextRequest("done")),/action rejected: done/);
  assert.throws(()=>e.apply(nextRequest("foreign")),/action rejected: not_assigned/);
  assert.throws(()=>e.apply(nextRequest("other")),/action rejected: no_work/);
  assert.equal(e.apply(nextRequest()).result.id,"b");
  assert.equal(e.apply(nextRequest()).result.id,"c");
  assert.throws(()=>e.apply(nextRequest()),/action rejected: no_work/);
  assert.equal(e.query({relation:"claims"}).total,3);
  assert.equal(e.apply(nextRequest("","other")).result.id,"other");
});

test("choice after a staged mutation observes the candidate state without publishing",()=>{
  const e=createNativeRelations(choiceSource,{initial:choiceInitial});
  const request={operation:"next_after",arguments:{id:"foreign",workspace:"w"},limit:0};
  const result=e.preview(request);
  assert.equal(result.result.id,"a");
  assert.equal(result.postReadWork.choiceCandidates,5);
  assert.equal(e.query({relation:"jobs",key:{id:"foreign"}}).row.done,false);
  assert.equal(e.apply(request).result.id,"a");
  assert.equal(e.query({relation:"jobs",key:{id:"foreign"}}).row.done,true);
  const absent=e.preview({operation:"next_after",arguments:{id:"other",workspace:"other"},limit:0});
  assert.deepEqual(absent.result,{found:false,id:""});
  assert.equal(e.query({relation:"jobs",key:{id:"other"}}).row.done,false);
});

test("native choice validates scope, scalar ranks and absent selected mutation",()=>{
  const base='relation jobs(id:text,priority:int) key(id);';
  assert.throws(()=>compileNativeRelations(base+' action x() choose job from jobs(missing=1); where true; order ; endchoose; return (); end;'),/unknown action binding/);
  assert.throws(()=>compileNativeRelations(base+' action x() choose job from jobs(id=1); where true; order ; endchoose; return (); end;'),/type/);
  assert.throws(()=>compileNativeRelations(base+' action x() choose job from jobs(); where 1; order ; endchoose; return (); end;'),/type/);
  assert.throws(()=>compileNativeRelations(base+' action x() choose job from jobs(); where true; order job.priority down; endchoose; return (); end;'),/asc or desc/);
  assert.throws(()=>compileNativeRelations(base+' action x() choose job from jobs(); read job from jobs(id=job.id); where true; order ; endchoose; return (); end;'),/duplicate or reserved/);
  const e=createNativeRelations(base+' action x() choose job from jobs(); where true; order ; endchoose; set job(priority=1); return (); end;');
  assert.throws(()=>e.apply({operation:"x",arguments:{}}),/requires selected row/);
  assert.equal(e.describe().revision,0);
});

test("concurrent native choice claims different available rows without stale queue decisions",async t=>{
  const dir=dirFor(t),store=openNativeRelationsStore(dir,choiceSource,{initial:choiceInitial});
  const url=new URL("../src/native-relations-store.mjs",import.meta.url).href;
  const code="import {openNativeRelationsStore} from "+JSON.stringify(url)+";\n"+
    'const [dir,source]=process.argv.slice(1);const e=openNativeRelationsStore(dir,source);console.log("ready");process.stdin.once("data",()=>{try{const r=e.apply({operation:"next",arguments:{id:"",workspace:"w",actor:"one"},limit:0});console.log(JSON.stringify({accepted:true,id:r.result.id}));}catch(err){console.log(JSON.stringify({accepted:false,error:err.message}));}process.stdin.pause();});';
  function worker(){
    const child=spawn(process.execPath,["--input-type=module","-e",code,dir,choiceSource],{stdio:["pipe","pipe","pipe"]});
    t.after(()=>{if(child.exitCode===null)child.kill();});
    let output="",errors="";
    const ready=new Promise((resolve,reject)=>{
      child.on("error",reject);
      child.stdout.on("data",chunk=>{output+=chunk.toString();if(output.includes("ready\n"))resolve();});
      child.on("exit",code=>{if(!output.includes("ready\n"))reject(Error("worker exited "+code));});
    });
    child.stderr.on("data",chunk=>errors+=chunk);
    const done=new Promise((resolve,reject)=>child.on("exit",code=>code===0?resolve(JSON.parse(output.trim().split("\n").at(-1))):reject(Error(errors))));
    return {ready,done,start:()=>child.stdin.end("go")};
  }
  const agents=Array.from({length:4},worker);
  await Promise.all(agents.map(a=>a.ready));agents.forEach(a=>a.start());
  const results=await Promise.all(agents.map(a=>a.done));
  assert.deepEqual(results.filter(r=>r.accepted).map(r=>r.id).sort(),["a","b","c"]);
  assert.match(results.find(r=>!r.accepted).error,/action rejected: no_work/);
  assert.equal(store.describe().revision,3);
  assert.equal(store.query({relation:"claims"}).total,3);
});


test("typed transient row inputs share atomic mutation and staged read semantics",t=>{
  const source=`
relation jobs(id:text,version:int,note:text) key(id);
group job_versions from jobs aggregate total=sum(row.version);
action update(plans:rows(id:text,version:int,note:text) key(id))
  each plan from plans indexed position;
    read job from jobs(id=local.plan.id);
    require present.job && job.version==local.plan.version else "stale_job";
    set job(version=job.version+1,note=local.plan.note);
  endeach;
  read versions from job_versions() after;
  require versions.total<=2 else "candidate_total_invalid";
  return (count=arg.plans.count,total=versions.total);
end;`;
  const model=compileNativeRelations(source);
  assert.equal(compileNativeRelations(JSON.stringify(model)).modelHash,model.modelHash);
  const reordered=source.replace('rows(id:text,version:int,note:text)','rows(note:text,id:text,version:int)');
  assert.equal(compileNativeRelations(reordered).modelHash,model.modelHash);
  const dir=dirFor(t);
  const e=openNativeRelationsStore(dir,model,{initial:{jobs:[{id:"a",version:0,note:"old"},{id:"b",version:0,note:"old"}]}});
  const row=(id,version=0,note="new")=>({id,version,note});
  const request=plans=>({operation:"update",arguments:{plans},limit:0});
  const revision=()=>e.describe().revision;
  assert.throws(()=>e.apply(request([row("a"),row("b",1)])),/stale_job/);
  assert.throws(()=>e.apply(request([row("a"),row("a")])),/duplicate action row input key/);
  assert.throws(()=>e.apply(request([row("a"),{id:"b",version:"x",note:"bad"}])),/invalid int argument/);
  assert.throws(()=>e.apply(request([row("a"),{...row("b"),unknown:true}])),/argument shape/);
  assert.equal(revision(),0);
  const preview=e.preview(request([row("a"),row("b",0,"second")]));
  assert.deepEqual(preview.result,{count:"2",total:"2"});
  assert.equal(revision(),0);
  const result=e.apply(request([row("a"),row("b",0,"second")]));
  assert.deepEqual(result.result,preview.result);
  assert.throws(()=>e.apply(request([row("a",1)])),/candidate_total_invalid/);
  assert.equal(revision(),1);
  assert.equal(e.query({relation:"jobs",key:{id:"a"}}).row.note,"new");
  assert.equal(e.query({relation:"jobs",key:{id:"b"}}).row.note,"second");
  assert.equal(e.apply(request([])).changed,false);
  e.checkpoint();
  const reopened=openNativeRelationsStore(dir,model);
  assert.equal(reopened.describe().revision,1);
  assert.deepEqual(reopened.query({relation:"jobs"}).rows,e.query({relation:"jobs"}).rows);
  assert.throws(()=>compileNativeRelations(source.replace("key(id))","key(missing))")),/invalid action row input key/);
});


test("reusable relation observations share exact snapshot demand across ranking and post-state",t=>{
  const source=`
relation items(id:text,scope:text,n:int) key(id);
action acquire(scope:text,now:int)
  observe before from total(scope=arg.scope,now=arg.now);
  choose item from items(scope=arg.scope);
    observe capacity from total(scope=item.scope,now=arg.now);
    where capacity.count>0;
    order item.id asc;
  endchoose;
  require present.item else "no_item";
  set item(n=item.n+1);
  read changed from items(id=item.id) after;
  observe after_change from total(scope=changed.scope,now=arg.now);
  return (before=before.count,after=after_change.count);
end;
action total(scope:text,now:int)
  collect due from items(scope=arg.scope) as item;
    where item.n<=arg.now;
    select 1;
  endcollect;
  return (count=ints_len(local.due));
end;`;
  const model=compileNativeRelations(source);
  assert.equal(compileNativeRelations(JSON.stringify(model)).modelHash,model.modelHash);
  const e=openNativeRelationsStore(dirFor(t),model,{initial:{items:[
    {id:"a",scope:"g",n:1},{id:"b",scope:"g",n:0},{id:"c",scope:"other",n:0}]}});
  const request={operation:"acquire",arguments:{scope:"g",now:1},limit:0};
  const before=e.preview(request);
  assert.deepEqual(before.result,{before:"2",after:"1"});
  assert.equal(before.readWork.observationCalls,1);
  assert.equal(before.readWork.observationMemoHits,2);
  assert.equal(before.postReadWork.observationCalls,1);
  assert.equal(e.describe().revision,0);
  assert.deepEqual(e.apply(request).result,before.result);
  assert.equal(e.describe().revision,1);
  assert.equal(e.query({relation:"items",key:{id:"c"}}).row.n,"0");
  const bad=source.replace('observe before from total(scope=arg.scope,now=arg.now);','observe before from acquire(scope=arg.scope,now=arg.now);');
  assert.throws(()=>compileNativeRelations(bad),/cyclic action observation/);
  assert.throws(()=>compileNativeRelations(source.replace('return (count=ints_len(local.due));','read item from items(id="a"); set item(n=0); return (count=ints_len(local.due));')),/observed action must be read-only/);
  assert.throws(()=>compileNativeRelations(source.replace('observe before from total(scope=arg.scope,now=arg.now);','observe before from total(scope=arg.scope);')),/complete key|complete/);
});
