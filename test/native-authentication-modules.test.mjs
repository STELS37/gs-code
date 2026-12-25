import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {compileNative} from "../src/native-language.mjs";
import {selfhostSourcePaths,readSelfhostSource,readRegisteredNativeSource} from "../src/selfhost/modules.mjs";
import {authenticationSourceModules,pbkdf2Module,scramModule,postgresScramModule,nativeScramExampleModule} from "../src/stdlib/authentication-modules.mjs";
import {readScramProgram,readPostgresScramProgram,readScramExampleProgram,compileScramEntry,compileScramWasm} from "../scripts/legacy-archive/build-native-scram.mjs";

const linux=process.platform==="linux"&&process.arch==="x64",root=new URL("../src/",import.meta.url),cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
const full=["selfhost/sha256.gs","stdlib/pbkdf2.gs","stdlib/wire.gs","stdlib/scram.gs","stdlib/postgres.gs","stdlib/postgres-scram.gs"];
function temporary(fn){const dir=mkdtempSync(join(tmpdir(),"gs-authentication-modules-"));try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}}
function command(args){const result=spawnSync(process.execPath,[cli,...args],{env:{PATH:""},encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024});
  assert.equal(result.status,0,result.error?.message??result.stderr);return JSON.parse(result.stdout);}
function packed(data){const b=Buffer.from(data),p=Buffer.alloc(Math.ceil(b.length/4)*4);b.copy(p);return p;}
function frame(regions,scalars){const h=Buffer.alloc(8*(regions.length+scalars.length));regions.forEach((b,i)=>h.writeBigUInt64LE(BigInt(b.length/4),8*i));
  scalars.forEach((v,i)=>h.writeBigInt64LE(BigInt(v),8*(regions.length+i)));return Buffer.concat([h,...regions]);}

test("authentication sources use one canonical dependency graph without duplicate cryptographic declarations",()=>{
  assert.deepEqual(selfhostSourcePaths(pbkdf2Module),full.slice(0,2));
  assert.deepEqual(selfhostSourcePaths(scramModule),full.slice(0,4));
  assert.deepEqual(selfhostSourcePaths(postgresScramModule),full);
  assert.deepEqual(selfhostSourcePaths(nativeScramExampleModule),[...full,"../examples/native-scram.gs"]);
  for(const module of authenticationSourceModules){
    assert.equal(readRegisteredNativeSource(fileURLToPath(new URL(module.source,root))),readSelfhostSource(module));
    const p=compileNative(readSelfhostSource(module).replace(/^import\s+std\/[^\n]*\n?/gm,""));assert.equal(new Set(p.functions.map(f=>f.name)).size,p.functions.length);
  }
  assert.equal(readScramProgram().semanticHash,compileNative(readSelfhostSource(scramModule)).semanticHash);
  assert.equal(readPostgresScramProgram().semanticHash,compileNative(readSelfhostSource(postgresScramModule)).semanticHash);
  assert.equal(readScramExampleProgram().semanticHash,compileNative(readSelfhostSource(nativeScramExampleModule).replace(/^import\s+std\/[^\n]*\n?/gm,"")).semanticHash);
});
test("registry-backed source composition preserves previous GS identities and portable machine code",()=>{
  const raw=full.map(path=>readFileSync(new URL(path,root),"utf8")).join("\n"),example=readFileSync(new URL("../examples/native-scram.gs",root),"utf8").replace(/^import\s+std\/[^\n]*\n?/gm,"");
  assert.deepEqual(readPostgresScramProgram(),compileNative(raw));
  assert.deepEqual(readScramExampleProgram(),compileNative(raw+"\n"+example));
  assert.deepEqual(compileScramWasm(readScramExampleProgram()),compileScramWasm(compileNative(raw+"\n"+example)));
});
test("ordinary native-linux CLI builds and independently verifies authentication modules and the GS example",{skip:!linux},()=>temporary(dir=>{
  for(const [module,program,name] of [[scramModule,readScramProgram(),"scram_begin"],
    [postgresScramModule,readPostgresScramProgram(),"pg_scram_step"],[nativeScramExampleModule,readScramExampleProgram(),"native_scram_login"]]){
    const expected=compileScramEntry(program,name),options=join(dir,name+".json"),output=join(dir,name+".elf"),source=fileURLToPath(new URL(module.source,root));
    writeFileSync(options,JSON.stringify(expected.options.regionOptions));
    const flags=[source,name,output,"--region-options",options,"--isolate"],built=command(["native-linux",...flags]);
    assert.deepEqual(readFileSync(output),expected.image);assert.deepEqual(built,expected.manifest);
    assert.deepEqual(command(["native-linux-check",...flags]),expected.manifest);
    if(name==="scram_begin"){
      const user=packed("user"),nonce=packed("nonce"),r=spawnSync(output,[],{input:frame([Buffer.alloc(4096),user,nonce,Buffer.alloc(0),Buffer.alloc(0)],[4,5,0,0,0]),env:{PATH:""},timeout:10000});
      assert.equal(r.status,0);assert.equal(r.stdout.readUInt32LE(),1);
      const at=r.stdout.readUInt32LE(4),length=r.stdout.readUInt32LE(8);assert.equal(r.stdout.subarray(at,at+length).toString(),"n,,n=user,r=nonce");
    }
  }
}));
test("canonical module registration preserves standalone-file fallback and reports missing dependencies",()=>temporary(dir=>{
  const file=join(dir,"ordinary.gs"),source="fn standalone(x:int)->int = x+1;\n";writeFileSync(file,source);
  assert.equal(readRegisteredNativeSource(file),source);
  assert.throws(()=>selfhostSourcePaths(scramModule,[scramModule]),/Unknown self-host dependency/);
  const altered={source:"stdlib/scram.gs",dependencies:["stdlib/pbkdf2.gs"]},cycle={source:"stdlib/pbkdf2.gs",dependencies:["stdlib/scram.gs"]};
  assert.throws(()=>selfhostSourcePaths(altered,[altered,cycle]),/Cyclic self-host source dependency/);
}));
