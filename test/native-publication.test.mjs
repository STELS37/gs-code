import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync,readFileSync,openSync,closeSync,readdirSync,symlinkSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn,spawnSync} from "node:child_process";
import {compileNative} from "../src/native-language.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {compileNativeLinuxPublication,verifyNativeLinuxPublication} from "../src/native-machine-linux-publication.mjs";
import {createNativeLinuxPublisher} from "../src/native-publication.mjs";
import {openNativeRelationsStore} from "../src/native-relations-store.mjs";
import {createNativeRelations,compileNativeRelations} from "../src/native-relations.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
const setup=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-native-pub-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const {image,manifest}=compileNativeLinuxPublication(),file=path.join(dir,"publish");writeFileSync(file,image,{mode:0o700});
  return {dir,file,image,manifest,publisher:createNativeLinuxPublisher(file)};
};
function frame(name,data,declared=data.length){
  const h=Buffer.alloc(264);h.writeBigUInt64LE(BigInt(declared));Buffer.from(name).copy(h,8,0,256);return Buffer.concat([h,data]);
}
const stages=dir=>readdirSync(dir).filter(n=>n.startsWith(".stage-"));
test("source-owned publication templates and Linux effect image reproduce",()=>{
  const t=bootstrapTargets.find(t=>t.source==="selfhost/elf-publication.gs");
  const p=compileNative(readFileSync(new URL("../src/"+t.source,import.meta.url),"utf8"));
  assert.equal(emitBootstrapTarget(p,t),readFileSync(new URL("../src/"+t.output,import.meta.url),"utf8"));
  const {image,manifest}=compileNativeLinuxPublication();
  assert.deepEqual(verifyNativeLinuxPublication(image),manifest);
  const altered=Buffer.from(image);altered[altered.length-1]^=1;
  assert.throws(()=>verifyNativeLinuxPublication(altered),/canonical lowering/);
  const filter=Buffer.from(image);filter[manifest.isolation.filterOffset+4]^=1;
  assert.throws(()=>verifyNativeLinuxPublication(filter),/effect filter/);
});
test("standalone native publication streams exact bytes, rejects malformed frames and never replaces a slot",{skip:!linux},t=>{
  const {dir,file,publisher}=setup(t),fd=openSync(dir,"r");
  try{
    const run=input=>spawnSync(file,[],{input,stdio:["pipe","pipe","pipe",fd],env:{PATH:""},timeout:10000});
    for(const [i,n] of [0,1,65535,65536,65537,2*65536+13].entries()){
      const data=Buffer.alloc(n);for(let j=0;j<n;j++)data[j]=(j*13)%251;
      const name="slot-"+i;
      assert.equal(run(frame(name,data)).status,0);
      assert.deepEqual(readFileSync(path.join(dir,name)),data);
      assert.equal(statSync(path.join(dir,name)).mode&0o777,0o600);
      assert.equal(run(frame(name,Buffer.from("new"))).status,10);
      assert.deepEqual(readFileSync(path.join(dir,name)),data);
    }
    for(const name of ["","..",".","../escape","/absolute","child/file","a".repeat(256)])
      assert.equal(run(frame(name,Buffer.alloc(0))).status,13,name);
    assert.equal(run(Buffer.alloc(263)).status,13);
    assert.equal(run(frame("short",Buffer.alloc(5),70000)).status,11);
    assert.ok(!readdirSync(dir).includes("short"));
    symlinkSync("slot-1",path.join(dir,"alias"));
    assert.equal(run(frame("alias",Buffer.from("overwrite"))).status,10);
    assert.deepEqual(readFileSync(path.join(dir,"slot-1")),Buffer.from([0]));
    assert.equal(stages(dir).length,0);
    assert.equal(publisher.publish(dir,path.join(dir,"native.json"),Buffer.from("{}")),true);
    assert.equal(publisher.publish(dir,path.join(dir,"native.json"),Buffer.from("new")),false);
  }finally{closeSync(fd);}
});
const model=`
relation balances(id:int,value:int,enabled:bool) key(id);
relation changes(id:int,account:int,delta:int) key(id);
group total from balances by enabled:bool=row.enabled aggregate amount=sum(row.value),n=count();
action move(from_id:int,to_id:int,amount:int,event_id:int)
  read from_row from balances(id=arg.from_id);
  read to_row from balances(id=arg.to_id);
  require present.from_row && present.to_row && from_row.enabled && to_row.enabled && arg.from_id!=arg.to_id && arg.amount>0 && from_row.value>=arg.amount else "not admitted";
  read event from changes(id=arg.event_id);
  require !present.event else "duplicate";
  set from_row(value=from_row.value-arg.amount);
  set to_row(value=to_row.value+arg.amount);
  set event(account=arg.from_id,delta=0-arg.amount);
  read new_total from total(enabled=true) after;
  return (sum=new_total.amount,count=new_total.n);
end;
action upsert(id:int,value:int,enabled:bool)
  read row from balances(id=arg.id);
  let before=present.row?row.value:0;
  set row(value=local.before+arg.value,enabled=arg.enabled);
  return (value=local.before+arg.value);
end;
`;
const initial={balances:[{id:1,value:10000,enabled:true},{id:2,value:0,enabled:true}]};
const req=(from_id,to_id,amount,event_id)=>({operation:"move",arguments:{from_id,to_id,amount,event_id},limit:0});
test("canonical machine projection preserves guarded scalar and arbitrary integer action semantics",()=>{
  const p=compileNativeRelations(model),a=createNativeRelations(p,{initial,resources:false,computation:"machine"}),b=createNativeRelations(p,{initial,resources:false});
  for(let i=0;i<100;i++){
    const r=req(i%2?2:1,i%2?1:2,i%2?1:2,i+1);
    assert.deepEqual(a.preview(r).result,b.preview(r).result);
    assert.deepEqual(a.apply(r).result,b.apply(r).result);
  }
  for(const id of [3,4,3]){
    const r={operation:"upsert",arguments:{id,value:"900719925474099100000",enabled:true},limit:0};
    assert.deepEqual(a.apply(r).result,b.apply(r).result);
  }
  assert.throws(()=>a.apply(req(999,2,1,1000)),/not admitted/);
  assert.throws(()=>b.apply(req(999,2,1,1000)),/not admitted/);
  assert.deepEqual(a.exportBase(),b.exportBase());
  assert.deepEqual(a.query({relation:"total",key:{enabled:true}}).row,b.query({relation:"total",key:{enabled:true}}).row);
  const stats=a.computationStats();
  assert.ok(stats.machineCalls+stats.blockCalls>100);assert.ok(stats.domainFallbacks+stats.blockDomain>0);
  assert.ok(stats.missingFallbacks+stats.blockMissing+stats.blockLazyMissing>0);
  assert.ok(stats.unique>0);assert.ok(stats.compiled>0);assert.ok(stats.blockCalls>0);
});
test("native and hosted publishers share one durable revision chain across competing processes",{skip:!linux},async t=>{
  const {dir,file,publisher}=setup(t),state=path.join(dir,"state");
  const a=openNativeRelationsStore(state,model,{initial,resources:false,publisher,computation:"machine"});
  const b=openNativeRelationsStore(state,model,{resources:false});
  assert.deepEqual(a.apply(req(1,2,10,1)).result,{sum:"10000",count:"2"});
  assert.deepEqual(b.apply(req(1,2,10,2)).result,{sum:"10000",count:"2"});
  const worker=`
    import {openNativeRelationsStore} from "./src/native-relations-store.mjs";
    import {createNativeLinuxPublisher} from "./src/native-publication.mjs";
    const [state,file,source,raw,useNative]=process.argv.slice(1);
    const s=openNativeRelationsStore(state,source,{resources:false,...(useNative==="1"?{publisher:createNativeLinuxPublisher(file),computation:"machine"}:{})});
    console.log("ready");process.stdin.once("data",()=>{
      const request=JSON.parse(raw),r=s.apply(request);console.log(JSON.stringify({revision:r.revision,result:r.result,rebases:r.rebases}));process.stdin.pause();
    });`;
  const workers=Array.from({length:8},(_,i)=>{
    const child=spawn(process.execPath,["--input-type=module","-e",worker,state,file,model,JSON.stringify(req(1,2,3,i+3)),String(i%2)],{
      cwd:path.resolve(new URL("..",import.meta.url).pathname),stdio:["pipe","pipe","pipe"]});
    t.after(()=>{if(child.exitCode===null)child.kill();});
    let output="",error="";
    const ready=new Promise((resolve,reject)=>{child.on("error",reject);child.stdout.on("data",b=>{output+=b.toString();if(output.includes("ready\n"))resolve();});child.on("exit",n=>{if(!output.includes("ready\n"))reject(Error("worker "+n+" "+error));});});
    child.stderr.on("data",b=>error+=b.toString());
    const done=new Promise((resolve,reject)=>child.on("exit",n=>n===0?resolve(JSON.parse(output.trim().split("\n").at(-1))):reject(Error(error))));
    done.catch(()=>{});return {ready,done,start:()=>child.stdin.end("go")};
  });
  await Promise.all(workers.map(w=>w.ready));workers.forEach(w=>w.start());
  const results=await Promise.all(workers.map(w=>w.done));
  assert.deepEqual(results.map(r=>r.revision).sort((x,y)=>x-y),[3,4,5,6,7,8,9,10]);
  assert.ok(results.every(r=>r.result.sum==="10000"));
  assert.equal(a.query({relation:"balances",key:{id:1}}).row.value,"9956");
  assert.equal(b.query({relation:"balances",key:{id:2}}).row.value,"44");
  assert.equal(a.query({relation:"changes",limit:0}).total,10);
  assert.equal(a.describe().revision,10);
  a.checkpoint();
  const reopened=openNativeRelationsStore(state,model,{resources:false,computation:"machine",publisher});
  assert.equal(reopened.describe().headHash,a.describe().headHash);
  assert.deepEqual(reopened.query({relation:"total",key:{enabled:true}}).row,{enabled:true,amount:"10000",n:"2"});
  assert.equal(stages(path.join(state,"commits")).length,0);
  assert.equal(stages(path.join(state,"checkpoints")).length,0);
});
