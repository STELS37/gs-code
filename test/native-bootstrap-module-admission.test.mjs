import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {openNativeStore} from "../src/native-store.mjs";
import {compileNativeModules} from "../src/native-source.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";

const root=new URL("../src/",import.meta.url);
const source=path=>({path,source:readFileSync(new URL(path,root),"utf8")});
const bootstrap=fileURLToPath(new URL("../scripts/legacy-archive/bootstrap-native.mjs",import.meta.url));
test("bootstrap pins ownership when modules are admitted after genesis",()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-module-bootstrap-")),location=join(dir,"compiler.store");
  try{
    const genesis=[source("selfhost/types.gs")], extension=source("selfhost/layout.gs");
    const {program,moduleLayout}=compileNativeModules(genesis,{schema:nativeGraphSchema});
    const s=openNativeStore(location);
    try{
      s.initialize(program,{moduleLayout});
      s.admitModules(0,[extension]);
      // The head's semantic revision now differs from its ownership anchor.
      const updated=compileNativeModules([...genesis,{...extension,source:extension.source.replace("= 220;","= 221;").replace("result == 220","result == 221")}],{schema:nativeGraphSchema});
      s.commit(1,updated.program);
    }finally{s.close();}
    const run=(revision,...targetNames)=>spawnSync(process.execPath,[bootstrap,"--check","--store",location,
      ...(revision===undefined?[]:["--revision",String(revision)]),...targetNames.flatMap(n=>["--target","generated/"+n])],
      {encoding:"utf8"});
    const old=run(0,"native-types.mjs");assert.equal(old.status,0,old.stderr);
    const premature=run(0,"native-layout.mjs");assert.equal(premature.status,1);assert.match(premature.stderr,/unavailable bootstrap target/);assert.match(premature.stderr,/incomplete stored closure: selfhost\/layout\.gs/);
    const atAdmission=run(1,"native-types.mjs","native-layout.mjs","native_layout.py");
    assert.equal(atAdmission.status,0,atAdmission.stderr);assert.equal(atAdmission.stdout.match(/^unchanged /gm)?.length,3);
    const afterIndependentEdit=run(undefined,"native-types.mjs");
    assert.equal(afterIndependentEdit.status,0,afterIndependentEdit.stderr);
    // Same ownership belongs to r1, but the generated data must come from r2.
    const edited=run(2,"native-layout.mjs");assert.equal(edited.status,1);assert.match(edited.stderr,/Bootstrap output is stale/);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
