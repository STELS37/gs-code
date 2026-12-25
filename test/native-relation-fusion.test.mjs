import test from "node:test";
import assert from "node:assert/strict";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeRelations,createNativeRelations} from "../src/native-relations.mjs";
import {nativeRelationActionBlocks} from "../src/native-relation-compute.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";

const source=`
relation items(id:int,v:int,label:text,flag:bool) key(id);
group totals from items by flag:bool=row.flag aggregate n=count(),sum=sum(row.v);
action change(id:int,delta:int,label:text,keep:bool,allowed:bool)
  read row from items(id=arg.id);
  let before=present.row?row.v:0;
  let old_label=present.row?row.label:arg.label;
  let next=local.before+arg.delta;
  require arg.allowed && local.next>=0 else (local.old_label=="private"?"private failure":"not allowed");
  let chosen=arg.keep?local.old_label:arg.label;
  set row(v=local.next,label=local.chosen,flag=arg.keep);
  return (value=local.next,label=local.chosen,same=local.chosen==arg.label);
end;
action conditional(id:int,enabled:bool)
  read row from items(id=arg.id);
  let exists=present.row;
  set row(v=row.v+1,label=row.label,flag=true) when local.exists && arg.enabled;
  return (exists=local.exists,unchanged=!arg.enabled);
end;
action drop(id:int,enabled:bool)
  read row from items(id=arg.id);
  let exists=present.row;
  delete row when local.exists && arg.enabled;
  return (removed=local.exists && arg.enabled);
end;
action bad_read(id:int)
  read row from items(id=arg.id);
  let value=row.v+1;
  return (value=local.value,label=row.label);
end;
action double_write(id:int)
  read row from items(id=arg.id);
  set row(v=1,label="first",flag=true);
  set row(v=2,label="second",flag=true);
  require false else "later error";
  return (ok=true);
end;
action batch(ids:ints,delta:int)
  each id in arg.ids distinct;
    read row from items(id=local.id);
    let next=(present.row?row.v:0)+arg.delta;
    set row(v=local.next,label=present.row?row.label:"new",flag=true);
  endeach;
  return (ok=true);
end;
action post(id:int,delta:int)
  read row from items(id=arg.id);
  let value=row.v+arg.delta;
  set row(v=local.value,label=row.label,flag=true);
  read total from totals(flag=true) after;
  let amount=total.sum;
  require local.amount>=0 else "post rejected";
  return (sum=local.amount,n=total.n);
end;
`;
const run=(operation,args)=>({operation,arguments:args,limit:0});
const initial={items:[{id:1,v:3,label:"private",flag:true},{id:2,v:0,label:"",flag:false}]};
function pair(){const model=compileNativeRelations(source);return {
  model,a:createNativeRelations(model,{initial,resources:false,computation:"machine"}),
  b:createNativeRelations(model,{initial,resources:false})};}
function compare(a,b,req){
  const attempt=(e,method)=>{try{const r=e[method](req);return {result:r.result,revision:r.revision,changed:r.changed};}
    catch(error){return {error:error.message};}};
  assert.deepEqual(attempt(a,"preview"),attempt(b,"preview"),JSON.stringify(req));
  assert.deepEqual(attempt(a,"apply"),attempt(b,"apply"),JSON.stringify(req));
}
test("fused action spans preserve exact lazy fields, text identity, mutations, error order and rollback",()=>{
  const {a,b}=pair(),labels=["","private","東京","é","e\u0301","\ud800","😀","\u0000","first","second"];
  let seed=19;
  const next=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
  for(let i=0;i<1200;i++){
    const id=1+next(9),op=next(7),enabled=next(2)===1;
    const req=op===0?run("conditional",{id,enabled}):
      op===1?run("drop",{id,enabled}):
      op===2?run("bad_read",{id}):
      op===3?run("double_write",{id}):
      op===4?run("batch",{ids:[id,id,1+next(9)],delta:next(8)-3}):
      op===5?run("post",{id,delta:next(8)-3}):
      run("change",{id,delta:next(12)-4,label:labels[next(labels.length)],keep:enabled,allowed:next(4)!==0});
    compare(a,b,req);
    if(i%37===0)assert.deepEqual(a.exportBase(),b.exportBase());
  }
  // Exact wide arithmetic falls back before publishing any candidate.
  compare(a,b,run("change",{id:19,delta:"9007199254740991",label:"big",keep:false,allowed:true}));
  compare(a,b,run("change",{id:19,delta:1,label:"big",keep:false,allowed:true}));
  compare(a,b,run("change",{id:20,delta:"9007199254740991000000",label:"bigger",keep:true,allowed:true}));
  const before=a.exportBase();
  assert.throws(()=>a.apply(run("double_write",{id:1})),/multiple action writes/);
  assert.deepEqual(a.exportBase(),before);
  assert.deepEqual(a.exportBase(),b.exportBase());
  const stats=a.computationStats();
  assert.ok(stats.blockCompiled>0&&stats.blockCalls>100&&stats.fusedSteps>stats.blockCalls);
  assert.ok(stats.blockLazyMissing>0&&stats.blockMissing>0&&stats.blockDomain>0&&stats.blockTraps>0&&stats.blockRejections>0,JSON.stringify(stats));
});
const linux=process.platform==="linux"&&process.arch==="x64";
function inputFrame(words){
  const b=Buffer.alloc(8+8*words.length);b.writeBigUInt64LE(BigInt(words.length));
  words.forEach((v,i)=>b.writeBigInt64LE(v,8+8*i));return b;
}
test("the identical canonical action span executes as a checked standalone native ELF",{skip:!linux},()=>{
  const model=compileNativeRelations(source),plan=nativeRelationActionBlocks(model,"change")[0];
  assert.deepEqual(plan.steps,["let","let","let","require","let","set","return"]);
  const options={regionOptions:plan.regionOptions,isolate:true};
  const {image,manifest}=compileNativeLinuxExecutable(plan.program,plan.entry,options);
  assert.deepEqual(verifyNativeLinuxExecutable(plan.program,plan.entry,image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-fusion-elf-"));
  try{
    const file=join(dir,"action");writeFileSync(file,image,{mode:0o700});
    const words=Array(plan.regionOptions.recordExtent).fill(0n),texts=[],atoms=new Map();
    const values={"present.row":false,"arg.delta":11n,"arg.label":"新しい","arg.allowed":true,"arg.keep":true};
    for(const input of plan.inputs){
      const literal=Object.hasOwn(input,"literal");
      if(!literal&&!Object.hasOwn(values,input.name))continue;
      const v=literal?input.literal:values[input.name];
      if(input.type==="text"){
        if(!atoms.has(v)){texts.push(v);atoms.set(v,BigInt(texts.length));}
        words[input.slot]=atoms.get(v);
      }else words[input.slot]=input.type==="bool"?(v?1n:0n):v;
      if(input.availability!==undefined)words[input.availability]=1n;
    }
    const execute=words=>spawnSync(file,[],{input:inputFrame(words),env:{PATH:""},timeout:10000});
    const r=execute(words);assert.equal(r.status,0,r.stderr.toString());
    const output=Array.from({length:words.length},(_,i)=>r.stdout.readBigInt64LE(8*i));
    assert.deepEqual(output,Array.from(runNativeProgram(plan.program,plan.entry,{s:words}),BigInt));
    assert.equal(output[0],0n);
    const fields=Object.fromEntries(plan.outputs.at(-1).fields.map(f=>[f.name,
      f.type==="text"?texts[Number(output[f.slot])-1]:f.type==="bool"?output[f.slot]!==0n:output[f.slot]]));
    assert.deepEqual(fields,{label:"新しい",same:true,value:11n});
    const invalid=words.slice();invalid[0]=9007199254740992n;
    assert.equal(execute(invalid).status,3);
    assert.equal(execute(words.slice(1)).status,3);
    assert.equal(execute([...words,0n]).status,3);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
