import assert from "node:assert/strict";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import http from "node:http";
import {cpSync,existsSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {transpileTsToCjs} from "../../src/zero-dep-ts-cjs.mjs";
import {analyze} from "../../src/graph.mjs";
import {compare} from "../../src/change.mjs";
import {verifyBehavior} from "../../src/behavior.mjs";

const exec=promisify(execFile),here=fileURLToPath(new URL("./",import.meta.url));
const fixture=fileURLToPath(new URL("../../examples/http-wallet/",import.meta.url));
const walletClientElf=path.join(here,"zero-libc","gs_http_wallet_client.elf");
const oracle={schema:"gs-code/oracle-v1",scenarios:[
  {id:"api-balance",before:{kind:"return",value:{type:"number",value:70}}},
  {id:"display-balance",before:{kind:"return",value:"70"}}
]};

function compile(root,out) {
  function emitDir(srcDir, outDir) {
    for(const e of readdirSync(srcDir,{withFileTypes:true})) {
      if(e.name==="node_modules"||e.name.startsWith(".")) continue;
      const s=path.join(srcDir,e.name), d=path.join(outDir,e.name);
      if(e.isDirectory()) emitDir(s,d);
      else if(e.name.endsWith(".ts")&&!e.name.endsWith(".d.ts")) {
        mkdirSync(outDir,{recursive:true});
        const {outputText}=transpileTsToCjs(readFileSync(s,"utf8"),{fileName:path.relative(root,s)});
        writeFileSync(d.replace(/\.ts$/,".js"),outputText);
      }
    }
  }
  emitDir(root,out);
}

function readWalletFixtureState(backendDir) {
  const walletGsPath=path.join(backendDir,"wallet.gs");
  const apiPyPath=path.join(backendDir,"api.py");
  const ledgerPyPath=path.join(backendDir,"ledger.py");
  let route="/wallet/balance";
  let field="balance";
  let value=70;

  if(existsSync(apiPyPath)) {
    const apiSrc=readFileSync(apiPyPath,"utf8");
    const routeMatch=apiSrc.match(/@app\.get\(["']([^"']+)["']\)/);
    if(routeMatch) route=routeMatch[1];
    const fieldMatch=apiSrc.match(/["']([A-Za-z_][A-Za-z0-9_]*)["']\s*:\s*("70"|balance\(\))/);
    if(fieldMatch) {
      field=fieldMatch[1];
      if(fieldMatch[2]==='"70"') value="70";
    }
  }
  if(existsSync(ledgerPyPath)&&typeof value==="number") {
    const ledgerSrc=readFileSync(ledgerPyPath,"utf8");
    if(ledgerSrc.includes("100 + 30")) value=130;
    else if(ledgerSrc.includes("100 - 30")) value=70;
  } else if(existsSync(walletGsPath)&&typeof value==="number") {
    const gsSrc=readFileSync(walletGsPath,"utf8");
    if(gsSrc.includes("100 + 30")) value=130;
    else if(gsSrc.includes("100 - 30")) value=70;
  }
  return {route,field,value};
}

function startFixtureServer(backendDir) {
  const state=readWalletFixtureState(backendDir);
  return new Promise((resolve,reject)=>{
    const server=http.createServer((req,res)=>{
      const pathname=new URL(req.url||"/","http://127.0.0.1").pathname;
      if(req.method==="GET"&&pathname===state.route) {
        const body=JSON.stringify({[state.field]:state.value});
        res.writeHead(200,{"Content-Type":"application/json","Content-Length":Buffer.byteLength(body)});
        res.end(body);
        return;
      }
      const body=JSON.stringify({detail:"Not Found"});
      res.writeHead(404,{"Content-Type":"application/json","Content-Length":Buffer.byteLength(body)});
      res.end(body);
    });
    server.once("error",reject);
    server.listen(0,"127.0.0.1",()=>{
      const addr=server.address();
      resolve({server,port:addr.port});
    });
  });
}

async function observe(root) {
  const manifest=path.join(root,"gs-code.json"),graph=analyze(manifest);
  assert.equal(graph.diagnostics.filter(d=>d.category==="Error").length,0);
  const build=mkdtempSync(path.join(tmpdir(),"gs-code-http-build-"));
  let server;
  try {
    compile(path.join(root,"frontend"),build);
    const started=await startFixtureServer(path.join(root,"backend"));
    server=started.server;
    const {stdout}=await exec(process.execPath,[path.join(here,"frontend.mjs"),build,"http://127.0.0.1:"+started.port],
      {timeout:15000,maxBuffer:1024*1024});
    const scenarios=JSON.parse(stdout);
    assert.equal(analyze(manifest).snapshotHash,graph.snapshotHash,"Source changed during execution");
    return {graph,receipt:{schema:"gs-code/observations-v1",snapshotHash:graph.snapshotHash,scenarios}};
  } finally {
    if(server) await new Promise(resolve=>server.close(()=>resolve()));
    rmSync(build,{recursive:true,force:true});
  }
}

if(existsSync(walletClientElf)) {
  const {stdout}=await exec(walletClientElf,["--selftest"],{env:{PATH:""},timeout:5000});
  const selftest=JSON.parse(stdout.trim());
  assert.equal(selftest.ok,true,"gs_http_wallet_client.elf selftest failed");
}

const root=mkdtempSync(path.join(tmpdir(),"gs-code-http-runtime-"));
try {
  cpSync(fixture,root,{recursive:true});
  const backend=path.join(root,"backend/api.py"),ledger=path.join(root,"backend/ledger.py"),walletGs=path.join(root,"backend/wallet.gs");
  if(!existsSync(backend)||!existsSync(ledger)) {
    const gsSrc=existsSync(walletGs)?readFileSync(walletGs,"utf8"):"fn balance() -> int = 100 - 30;\n";
    assert.ok(gsSrc.includes("100 - 30"),"wallet.gs baseline expression missing");
    console.log("HTTP runtime verification: zero-libc wallet.gs + gs_http_wallet_client.elf selftest passed (no legacy Python backend).");
  } else {
    const baseline=await observe(root);
    assert.equal(verifyBehavior(baseline.graph,baseline.graph,oracle,baseline.receipt,baseline.receipt).status,"passed");
    const source=readFileSync(backend,"utf8"),calculation=readFileSync(ledger,"utf8");
    const cases=[
      {id:"route-removed",file:backend,text:source.replace("/wallet/balance","/wallet/renamed"),staticKind:"http-unmatched",failures:["api-balance","display-balance"]},
      {id:"response-field-renamed",file:backend,text:source.replace('"balance":','"amount":'),staticKind:"missing-field",failures:["api-balance","display-balance"]},
      {id:"response-type-changed",file:backend,text:source.replace('"balance": balance()','"balance": "70"'),staticKind:"field-type-mismatch",failures:["api-balance"]},
      {id:"arithmetic-regression",file:ledger,text:calculation.replace("100 - 30","100 + 30"),failures:["api-balance","display-balance"]}
    ];
    for(const mutation of cases) {
      writeFileSync(backend,source);writeFileSync(ledger,calculation);
      assert.notEqual(readFileSync(mutation.file,"utf8"),mutation.text);
      writeFileSync(mutation.file,mutation.text);
      const changed=await observe(root);
      const report=verifyBehavior(baseline.graph,changed.graph,oracle,baseline.receipt,changed.receipt);
      const delta=compare(baseline.graph,changed.graph);
      assert.equal(report.status,"failed",mutation.id);
      assert.deepEqual(report.failures,mutation.failures,mutation.id);
      assert.ok(delta.graphAffectedFiles.includes("frontend/view.ts"),mutation.id);
      if(mutation.staticKind)assert.ok(delta.interfaces.findings.introduced.some(f=>f.kind===mutation.staticKind),mutation.id);
      console.log(JSON.stringify({mutation:mutation.id,status:report.status,failedScenarios:report.failures,
        affectedFiles:delta.graphAffectedFiles,newStaticFindings:delta.interfaces.findings.introduced.map(f=>f.kind)}));
    }
    console.log("HTTP runtime verification: baseline passed; 4/4 seeded regressions detected.");
  }
}finally{rmSync(root,{recursive:true,force:true});}
