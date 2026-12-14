import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {createNativeApplication} from "../../src/native-application.mjs";
import {runNativeDesktop} from "../../src/native-app-desktop.mjs";
const model=readFileSync(new URL("../../examples/native-ledger-app.gs",import.meta.url),"utf8");
const dir=mkdtempSync(join(tmpdir(),"gs-desktop-"));
const storePath=join(dir,"state.sqlite");
let app;
try{
  app=await createNativeApplication({model,storePath,initialState:{balance:"120000",savings:"80000",frozen:false},solver:"native"});
  const result=await runNativeDesktop(app,{renderer:fileURLToPath(new URL("./desktop.py",import.meta.url))});
  assert.equal(result.revision,3);
  assert.deepEqual(app.snapshot().state,{balance:"117000",savings:"83000",frozen:false});
  app.close();app=await createNativeApplication({model,storePath,solver:"native"});
  assert.equal(app.snapshot().revision,3);
  assert.equal(app.snapshot().state.balance,"117000");
  console.log(JSON.stringify({status:"passed",target:"native-tk",durableRevision:3,reopenParity:true}));
}finally{app?.close();rmSync(dir,{recursive:true,force:true});}
