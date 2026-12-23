import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {readSelfhostSource,nativeSourceCommandModule} from "../src/selfhost/modules.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const generated=name=>fileURLToPath(new URL("../src/generated/"+name,import.meta.url));
const selfhost=name=>fileURLToPath(new URL("../src/selfhost/"+name,import.meta.url));
const pack=words=>{const b=Buffer.alloc(4*words.length);words.forEach((x,i)=>b.writeInt32LE(x,4*i));return b;};
const unpack=b=>{assert.equal(b.length%4,0);return Array.from({length:b.length/4},(_,i)=>b.readInt32LE(4*i));};
const frame=(head,payload=Buffer.alloc(0))=>{const b=Buffer.alloc(8*head.length);head.forEach((x,i)=>b.writeBigInt64LE(BigInt(x),8*i));return Buffer.concat([b,payload]);};
const sha256=buf=>createHash("sha256").update(buf).digest("hex");
function execute(file,input){
  const r=spawnSync(file,[],{input,env:{PATH:""},timeout:20000,maxBuffer:8*1024*1024});
  assert.equal(r.error,undefined);assert.equal(r.status,0,r.stderr?.toString());return r.stdout;
}
function defaultChain(){
  return {
    seed:generated("native-source-compiler-linux.elf"),
    builder:generated("native-source-inventory-builder-linux.elf"),
    resolver:generated("native-source-inventory-resolver-linux.elf"),
    projector:generated("native-record-projector-linux.elf"),
    emitter:generated("native-record-emitter-linux.elf"),
    linker:generated("native-record-elf-linker-linux.elf"),
    atlas:readFileSync(generated("native-record-instruction-atlas.s32"))
  };
}
function inventory(source,ordinal,chain=defaultChain()){
  const bytes=Buffer.from(source,"utf8");
  if(chain.useNativeBuilder){
    const out=execute(chain.builder,frame([1048576,bytes.length,bytes.length,ordinal],pack([...bytes])));
    const [status,len]=unpack(out.subarray(0,8));
    assert.equal(status,1);assert.ok(len>0);
    return out.subarray(2048*4,(2048+len)*4);
  }
  return execute(chain.seed,frame([bytes.length,ordinal,-1,7],bytes));
}
function resolve(bytes,geometry,chain=defaultChain()){
  const g=geometry.length<8?[...geometry,...Array(8-geometry.length).fill(0)]:geometry;
  return execute(chain.resolver,frame([1048576,bytes.length/4,...g],bytes));
}
function lower(source,ordinal,geometry,chain=defaultChain()){
  const input=inventory(source,ordinal,chain),resolved=resolve(input,geometry,chain),h=unpack(resolved.subarray(0,8));
  assert.equal(h[0],1);assert.ok(h[1]>0&&h[1]<=760000);
  const typed=Buffer.alloc(760000*4);resolved.copy(typed,0,8192,8192+h[1]*4);
  const projected=execute(chain.projector,frame([1048576,760000],typed));
  const [magic,n,entry,defs]=unpack(projected.subarray(11004*4,11008*4));
  assert.equal(magic,91001);assert.ok(n>0&&entry>=0&&entry<n&&defs>0);
  const ir=projected.subarray(11004*4,(11008+5*n)*4);
  const loan=Buffer.concat([ir,chain.atlas]);
  const physical=execute(chain.emitter,frame([2097152,loan.length/4],loan));
  const [status,length,offset,ok]=unpack(physical.subarray(0,16));
  assert.equal(status,1);assert.equal(ok,1);assert.ok(length>0&&offset>=0&&offset<length);
  const machineWords=physical.subarray(262144*4,(262144+length)*4);
  const machine=unpack(machineWords);
  assert.equal(machine.length,length);assert.ok(machine.every(x=>x>=0&&x<=255));
  return {input,typed,ir,machineWords,bytes:Buffer.from(machine),entry:offset};
}
function linkNativeElf(lowered,{regions,scalars,boolMask=0,zeroOwned=false,resultIsScalar=false,isolate=true},chain=defaultChain()){
  const flags=(zeroOwned?1:0)|(resultIsScalar?2:0)|(isolate?4:0);
  const header=pack([92001,lowered.bytes.length,lowered.entry,regions,scalars,boolMask,flags,0]);
  const payload=Buffer.concat([header,lowered.machineWords]);
  const out=execute(chain.linker,frame([2097152,payload.length/4],payload));
  const [status,elfLen,entryLen,koff]=unpack(out.subarray(0,16));
  assert.equal(status,1);assert.ok(elfLen>176&&entryLen>0&&koff===176+entryLen);
  const elfBytes=Buffer.from(unpack(out.subarray(64*4,(64+elfLen)*4)));
  assert.equal(elfBytes.length,elfLen);
  return elfBytes;
}
function actor(dir,name,spec,geometry,source,ordinal,chain=defaultChain()){
  const a=lower(source,ordinal,geometry,chain);
  assert.deepEqual(lower(source,ordinal,geometry,chain),a,"native generation is reproducible");
  const image=linkNativeElf(a,spec,chain);
  const file=join(dir,name);writeFileSync(file,image,{mode:0o700});
  return (owner,loan,scalars)=>unpack(execute(file,frame([owner.length,...(loan?[loan.length]:[]),...scalars],pack(loan?[...owner,...loan]:owner))));
}
test("native source inventory, type resolver, record projector, emitter and ELF linker compile real compiler bodies",{skip:!linux},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-native-record-chain-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source=readSelfhostSource(nativeSourceCommandModule);
  const names=[...source.matchAll(/^fn ([A-Za-z_][A-Za-z_0-9]*)\s*\(/gm)].map(m=>m[1]);
  const build=(name,spec,geo)=>actor(dir,name,spec,geo,source,names.indexOf(name));
  const fail=build("sa_fail",{regions:1,scalars:1},[256,0,0]);
  const queue=build("sl_queue_add",{regions:1,scalars:2},[256,0,0]);
  const finish=build("sl_export_finish",{regions:1,scalars:1},[256,0,0]);
  const copy=build("sl_copy",{regions:2,scalars:3},[4096,512,0]);
  const publish=build("sl_inventory_export",{regions:2,scalars:1},[32768,8192,0]);
  for(const at of [-7,0,8,123456]){
    const s=Array(256).fill(9),expected=s.slice();expected[0]=2;expected[7]=at;
    assert.deepEqual(fail(s,null,[at]),expected);
  }
  for(const symbol of [0,2,3,7,8]){
    const s=Array(256).fill(0),at=32+14*symbol;s[at]=2;
    for(const seen of [0,1]){
      s[at+2]=seen;const expected=s.slice();
      if(symbol<=1||symbol>7){expected[0]=2;expected[7]=symbol;}
      else if(!seen){expected[at+2]=1;expected[144]=symbol;expected[2]=1;}
      assert.deepEqual(queue(s,null,[6,symbol]),expected);
    }
  }
  for(const expected of [99,100]){
    const s=Array(256).fill(0);s[1]=1;s[3]=s[7]=5;s[5]=99;
    const result=s.slice();if(expected===99)result[7]=0;else result[1]=0;
    assert.deepEqual(finish(s,null,[expected]),result);
  }
  for(const from of [-2,0,30,511,512]){
    const s=Array(4096).fill(9),loan=Array.from({length:512},(_,i)=>i+1),expected=s.slice();
    expected[200]=loan[from]??0;assert.deepEqual(copy(s,loan,[0,from,200]),expected);
  }
  for(const authored of [
    "fn f(x:int)->int=x+1;",
    "fn f(s:ints)->ints=ints_set(s,0,7);",
    "fn step(s:ints,i:int)->ints=ints_set(s,i,7);fn f(s:ints,n:int)->ints=iterate(step,n,s);",
    "fn helper(s:ints,x:int)->ints=ints_set(s,0,x);fn f(s:ints,x:int)->ints=helper(s,x+1);"
  ]){
    const n=Buffer.byteLength(authored),w=unpack(inventory(authored,[...authored.matchAll(/fn /g)].length-1));
    const owner=Array(32768).fill(0),loan=Array(8192).fill(0),expected=owner.slice();
    loan.splice(0,5,1,w[2],w[2],w[3],w[4]);loan[7]=-3;
    let p=8,rows=0;
    for(let i=0;i<w[2];i++){
      const h=w.slice(p,p+15),symbol=h[0],meta=h.slice(1),dst=15*n+62+11*rows,count=h[5];
      meta[3]=dst;loan.splice(32+14*symbol,14,...meta);loan[14*n+60+i]=symbol;
      loan.splice(dst,11*count,...w.slice(p+15,p+15+11*count));p+=15+11*count;rows+=count;
    }
    assert.equal(p,w.length);assert.equal(rows,w[3]);expected.splice(0,w.length,...w);
    assert.deepEqual(publish(owner,loan,[n]),expected);
    for(const [slot,value] of [[0,2],[7,-2],[1,w[2]+1]]){
      const bad=loan.slice();bad[slot]=value;
      assert.deepEqual(publish(owner,bad,[n]),owner);
    }
  }
  const valid=inventory("fn f(s:ints)->ints=ints_set(s,0,7);",0);
  const bad=Buffer.from(valid);bad.writeInt32LE(123,0);
  assert.equal(resolve(bad,[256,0,0]).readInt32LE(),0);
  assert.equal(resolve(valid,[256,512,0]).readInt32LE(),0);
});
test("native backend and ELF linker reproduce themselves at a bit-exact fixed point (Gen 1 == Gen 2)",{skip:!linux},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-native-fixpoint-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const g0={...defaultChain(),seed:null,useNativeBuilder:true};
  const specs=[
    {key:"resolver",file:"source-inventory-resolver.gs",geometry:[1048576,393216,0],regions:2,scalars:8,zeroOwned:true},
    {key:"projector",file:"record-projector.gs",geometry:[1048576,760000,0],regions:2,scalars:0,zeroOwned:true},
    {key:"emitter",file:"record-emitter.gs",geometry:[2097152,1048576,0],regions:2,scalars:0,zeroOwned:true},
    {key:"linker",file:"record-elf-linker.gs",geometry:[2097152,1835016,0],regions:2,scalars:0,zeroOwned:true}
  ];
  const buildGen=(chain,tag)=>{
    const out={builder:chain.builder,seed:null,useNativeBuilder:true,atlas:chain.atlas},hashes={};
    for(const s of specs){
      const src=readFileSync(selfhost(s.file),"utf8");
      const ord=[...src.matchAll(/^fn [A-Za-z_][A-Za-z_0-9]*\s*\(/gm)].length-1;
      const elf=linkNativeElf(lower(src,ord,s.geometry,chain),{regions:s.regions,scalars:s.scalars,zeroOwned:s.zeroOwned,isolate:true},chain);
      const p=join(dir,tag+"-"+s.key+".elf");writeFileSync(p,elf,{mode:0o700});
      out[s.key]=p;hashes[s.key]=sha256(elf);
    }
    return {chain:out,hashes};
  };
  const g1=buildGen(g0,"g1");
  const g2=buildGen(g1.chain,"g2");
  assert.deepEqual(g2.hashes,g1.hashes,"Gen 1 and Gen 2 self-compiled native generators must be bit-identical");
});
test("complete 5-stage native compiler reproduces itself with zero Stage-0 seed at a bit-exact fixed point",{skip:!linux},t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-native-full-fixpoint-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const g0={...defaultChain(),seed:null,useNativeBuilder:true};
  const specs=[
    {key:"builder",file:"source-inventory-builder.gs",geometry:[1048576,262144,0],regions:2,scalars:2,zeroOwned:true},
    {key:"resolver",file:"source-inventory-resolver.gs",geometry:[1048576,393216,0],regions:2,scalars:8,zeroOwned:true},
    {key:"projector",file:"record-projector.gs",geometry:[1048576,760000,0],regions:2,scalars:0,zeroOwned:true},
    {key:"emitter",file:"record-emitter.gs",geometry:[2097152,1048576,0],regions:2,scalars:0,zeroOwned:true},
    {key:"linker",file:"record-elf-linker.gs",geometry:[2097152,1835016,0],regions:2,scalars:0,zeroOwned:true}
  ];
  const buildGen=(chain,tag)=>{
    const out={seed:null,useNativeBuilder:true,atlas:chain.atlas},hashes={};
    for(const s of specs){
      const src=readFileSync(selfhost(s.file),"utf8");
      const elf=linkNativeElf(lower(src,-1,s.geometry,chain),{regions:s.regions,scalars:s.scalars,zeroOwned:s.zeroOwned,isolate:true},chain);
      const p=join(dir,tag+"-"+s.key+".elf");writeFileSync(p,elf,{mode:0o700});
      out[s.key]=p;hashes[s.key]=sha256(elf);
    }
    return {chain:out,hashes};
  };
  const g1=buildGen(g0,"g1");
  const g2=buildGen(g1.chain,"g2");
  assert.deepEqual(g2.hashes,g1.hashes,"Gen 1 and Gen 2 full 5-stage zero-seed native compiler must be bit-identical");
});
