import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const runner=fileURLToPath(new URL("../scripts/dev-js-tests/run-tests.mjs",import.meta.url));
function fixture(fn){const dir=mkdtempSync(join(tmpdir(),"gs-test-runner-"));try{
  mkdirSync(join(dir,"test","nested"),{recursive:true});mkdirSync(join(dir,"integration","vscode"),{recursive:true});
  writeFileSync(join(dir,"integration","vscode","test-host.cjs"),"throw Error('editor host must not be loaded by Node discovery');\n");
  return fn(dir);
}finally{rmSync(dir,{recursive:true,force:true});}}
function run(dir,args=[]){const env={...process.env};delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath,[runner,...args],{cwd:dir,env,encoding:"utf8",timeout:10000,maxBuffer:1024*1024});}
test("canonical Node test launcher discovers nested tests without loading editor-host entry points",()=>fixture(dir=>{
  writeFileSync(join(dir,"test","root.test.mjs"),"import test from 'node:test';test('root selection',()=>{});\n");
  writeFileSync(join(dir,"test","nested","child.test.cjs"),"const test=require('node:test');test('nested selection',()=>{});\n");
  const result=run(dir,["--test-concurrency=1","--test-reporter=tap"]);assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/# tests 2\n/);assert.match(result.stdout,/# fail 0\n/);
  assert.doesNotMatch(result.stdout,/editor host/);
}));
test("npm-appended Node runner arguments are applied before positional file patterns",()=>fixture(dir=>{
  writeFileSync(join(dir,"test","selected.test.mjs"),"import test from 'node:test';test('alpha',()=>{});test('beta',()=>{throw Error('beta must be filtered');});\n");
  const result=run(dir,["--test-name-pattern=^alpha$","--test-concurrency=1"]);
  assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/# tests 1\n/);assert.match(result.stdout,/# pass 1\n/);assert.doesNotMatch(result.stdout,/beta must be filtered/);
  const inverse=run(dir,["--test-name-pattern=^beta$"]);assert.equal(inverse.status,1);assert.match(inverse.stdout,/beta must be filtered/);assert.match(inverse.stdout,/# fail 1\n/);
}));
test("Node runner preserves native empty-selection behavior and failing test exits",()=>fixture(dir=>{
  const empty=run(dir);assert.equal(empty.status,0);assert.match(empty.stdout,/# tests 0\n/);
  writeFileSync(join(dir,"test","failure.test.mjs"),"import test from 'node:test';test('failure is visible',()=>{throw Error('observed failure');});\n");
  const result=run(dir);assert.equal(result.status,1);assert.match(result.stdout,/observed failure/);
  const invalid=run(dir,["--gs-invalid-test-option"]);assert.notEqual(invalid.status,0);assert.match(invalid.stderr,/bad option/);
}));
test("package test task uses the same transparent native runner entry",()=>{
  const pkg=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8"));assert.equal(pkg.scripts.test,"node scripts/dev-js-tests/run-tests.mjs");
});
