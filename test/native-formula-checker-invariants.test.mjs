import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {buildEvaluatorScope} from "../src/evolution-evaluator-identity.mjs";
import {nativeModuleClosure} from "../src/native-module-identity.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {formulaCheckerProgram,packLinearFormula} from "../src/native-formula-checker.mjs";
import {bool,le,parametersFor,emptyCertificate,orderingCase} from "../integration/native-formula-checker/cases.mjs";

test("optional GS checker retains a precise evaluator closure including both source kernels",()=>{
  const scope=buildEvaluatorScope();
  assert.equal(scope.mode,"module-closure");assert.deepEqual(scope.opaqueResources,[]);
  for(const name of ["native-formula-checker.mjs","selfhost/linear-refutation.gs","selfhost/linear-formula.gs"])
    assert.ok(scope.files.includes(name),`Missing executable proof dependency: ${name}`);
  const incremental=buildEvaluatorScope({previous:scope.index});
  assert.equal(incremental.identity,scope.identity);assert.equal(incremental.parsed,0);
  assert.deepEqual(incremental.files,scope.files);
});

test("literal GS resources invalidate evidence on changes but unrelated files do not",t=>{
  const root=mkdtempSync(join(tmpdir(),"gs-formula-closure-"));t.after(()=>rmSync(root,{recursive:true,force:true}));
  mkdirSync(join(root,"selfhost"));
  const actual=readFileSync(new URL("../src/native-formula-checker.mjs",import.meta.url),"utf8");
  const start=actual.indexOf("export const formulaCheckerSource="),end=actual.indexOf("export const formulaCheckerProgram=");
  assert.ok(start>=0&&end>start);
  writeFileSync(join(root,"entry.mjs"),'import {readFileSync} from "node:fs";\n'+actual.slice(start,end));
  writeFileSync(join(root,"selfhost/linear-refutation.gs"),"fn a(x:int)->int = x;\n");
  writeFileSync(join(root,"selfhost/linear-formula.gs"),"fn b(x:int)->int = x+1;\n");
  const options={root,entries:["entry.mjs"]},first=nativeModuleClosure(options);
  assert.equal(first.mode,"module-closure");assert.equal(first.files.length,3);
  writeFileSync(join(root,"unrelated.mjs"),"export const value=99;\n");
  assert.equal(nativeModuleClosure({...options,previous:first.index}).identity,first.identity);
  for(const file of ["linear-refutation.gs","linear-formula.gs"]){
    const path=join(root,"selfhost",file),original=readFileSync(path,"utf8");
    writeFileSync(path,original+"// A changed trusted kernel must change the evidence identity.\n");
    assert.notEqual(nativeModuleClosure({...options,previous:first.index}).identity,first.identity);
    writeFileSync(path,original);
  }
});

test("all declared kernel contracts are established without claiming complete soundness",async()=>{
  const program=formulaCheckerProgram(),verifier=await createNativeVerifier({solver:"native",knowledge:false});
  try{
    const report=await verifier.checkProgram(program),declared=program.functions.filter(f=>f.ensures.length);
    assert.equal(declared.length,5);assert.equal(report.externalChecked,0);
    for(const fn of declared){
      const checked=report.functions.find(row=>row.name===fn.name);
      assert.equal(checked?.status,"proven",fn.name+": "+JSON.stringify(checked));
    }
    // Length preservation and lr_abs properties are proved. Traversal soundness
    // is not encoded in those contracts; the tests must not imply otherwise.
    assert.ok(declared.some(fn=>fn.name==="linear_formula_refutation"));
  }finally{await verifier.close();}
});

test("oversized inputs are refused before array copying, and sparse numeric inputs are invalid",()=>{
  const tooMany=new Array(65537);tooMany.slice=()=>{throw new Error("oversized array copied");};
  assert.throws(()=>packLinearFormula(bool(false),[],{...emptyCertificate(),branches:tooMany}),/Too many branch/);
  assert.throws(()=>packLinearFormula(bool(false),[],{...emptyCertificate(),branches:[{steps:tooMany,contradiction:0}]}),/Too many inference/);
  assert.throws(()=>packLinearFormula(bool(false),new Array(5121),emptyCertificate()),/Too many parameter/);
  assert.throws(()=>packLinearFormula(bool(false),new Array(1),emptyCertificate()),/parameter declarations/);
  const row=le([1],0);delete row.expr.coeff[0];
  assert.throws(()=>packLinearFormula(row,parametersFor(1),emptyCertificate()),/coefficient/);
  const c=orderingCase();delete c.certificate.branches[0].steps[0][1];
  assert.throws(()=>packLinearFormula(c.formula,c.parameters,c.certificate),/reference/);
});

test("old and new checkers initialize in every public entry order without an ESM cycle",()=>{
  const entries=["native-linear-checker","native-formula-checker","native-proof","native-language","native-record-buffer"];
  for(const entry of entries){
    const script=`import assert from 'node:assert/strict';
      await import('./src/${entry}.mjs');
      const linear=await import('./src/native-linear-checker.mjs');
      const formula=await import('./src/native-formula-checker.mjs');
      const format=await import('./src/native-linear-checker-format.mjs');
      assert.equal(linear.linearCheckerLimits,format.linearCheckerLimits);
      assert.equal(linear.encodeLinearCheckerRequest,format.encodeLinearCheckerRequest);
      const certificate={schema:'gs-code/linear-refutation-v2',branches:[]};
      for(const c of [linear.createNativeLinearChecker(),formula.createNativeFormulaChecker()])
        assert.equal(c.checkFormula({kind:'bool',value:false},[],certificate).status,'verified');`;
    execFileSync(process.execPath,["--input-type=module","-e",script],{
      cwd:fileURLToPath(new URL("../",import.meta.url)),timeout:30000,stdio:"pipe"});
  }
});
