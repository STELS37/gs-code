import {mkdtempSync,cpSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {observeWallet} from "./observe.mjs";
import {compare} from "../../src/change.mjs";
import {verifyBehavior} from "../../src/behavior.mjs";
const example=fileURLToPath(new URL("./",import.meta.url));
const oracle=JSON.parse(readFileSync(path.join(example,"oracle.json"),"utf8"));
const tmp=mkdtempSync(path.join(tmpdir(),"gs-code-demo-"));
try {
  cpSync(example,tmp,{recursive:true});
  const config=path.join(tmp,"tsconfig.json");
  const before=observeWallet(config);
  const filename=path.join(tmp,"ledger.ts");
  const source=readFileSync(filename,"utf8");
  if(!source.includes("balance - amount")) throw new Error("Demo mutation no longer matches fixture");
  writeFileSync(filename,source.replace("balance - amount","balance + amount"));
  const after=observeWallet(config);
  const impact=compare(before.graph,after.graph);
  const report=verifyBehavior(before.graph,after.graph,oracle,before.receipt,after.receipt);
  console.log(JSON.stringify({intentionallyInjectedRegression:"debit adds instead of subtracting",
    graphAffectedFiles:impact.graphAffectedFiles,verification:report},null,2));
  if(report.status!=="failed"||report.failures.length===0) process.exitCode=1;
} finally {rmSync(tmp,{recursive:true,force:true});}
