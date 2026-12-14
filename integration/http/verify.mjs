import assert from "node:assert/strict";
import {spawn,execFile} from "node:child_process";
import {promisify} from "node:util";
import {once} from "node:events";
import {cpSync,existsSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import ts from "typescript";
import {analyze} from "../../src/graph.mjs";
import {compare} from "../../src/change.mjs";
import {verifyBehavior} from "../../src/behavior.mjs";

const exec=promisify(execFile),here=fileURLToPath(new URL("./",import.meta.url));
const fixture=fileURLToPath(new URL("../../examples/http-wallet/",import.meta.url));
const localPython=fileURLToPath(new URL(process.platform==="win32"?"../../.venv/Scripts/python.exe":"../../.venv/bin/python",import.meta.url));
const python=process.env.GS_CODE_HTTP_PYTHON??(existsSync(localPython)?localPython:"python3");
const oracle={schema:"gs-code/oracle-v1",scenarios:[
  {id:"api-balance",before:{kind:"return",value:{type:"number",value:70}}},
  {id:"display-balance",before:{kind:"return",value:"70"}}
]};
function compile(root,out) {
  const config=path.join(root,"tsconfig.json"),raw=ts.readConfigFile(config,ts.sys.readFile);
  if(raw.error)throw new Error("Cannot read fixture compiler configuration");
  const parsed=ts.parseJsonConfigFileContent(raw.config,ts.sys,root);
  const program=ts.createProgram(parsed.fileNames,{...parsed.options,noEmit:false,
    module:ts.ModuleKind.CommonJS,moduleResolution:ts.ModuleResolutionKind.Node10,
    rootDir:root,outDir:out,verbatimModuleSyntax:false});
  const errors=[...parsed.errors,...ts.getPreEmitDiagnostics(program)].filter(d=>d.category===ts.DiagnosticCategory.Error);
  if(errors.length||program.emit().emitSkipped)throw new Error("HTTP fixture compilation failed");
}
async function observe(root) {
  const manifest=path.join(root,"gs-code.json"),graph=analyze(manifest);
  assert.equal(graph.diagnostics.filter(d=>d.category==="Error").length,0);
  const build=mkdtempSync(path.join(tmpdir(),"gs-code-http-build-"));
  let server;
  try {
    compile(path.join(root,"frontend"),build);
    server=spawn(python,["-I","-B",path.join(here,"backend.py"),path.join(root,"backend")],
      {stdio:["ignore","pipe","pipe"]});
    let logs="",buffer="";
    server.stderr.on("data",d=>{logs=(logs+d.toString()).slice(-4000);});
    const port=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{cleanup();reject(new Error("HTTP fixture startup timed out: "+logs));},15000);
      const cleanup=()=>{clearTimeout(timer);server.off("exit",onExit);server.off("error",onError);server.stdout.off("data",onData);};
      const onExit=(code,signal)=>{cleanup();reject(new Error("HTTP fixture exited before ready: "+code+" "+signal+" "+logs));};
      const onError=error=>{cleanup();reject(error);};
      const onData=data=>{
        buffer+=data.toString();
        if(buffer.length>65536){cleanup();reject(new Error("Unexpected fixture output"));return;}
        const i=buffer.indexOf("\n");
        if(i<0)return;
        try {
          const {port}=JSON.parse(buffer.slice(0,i));
          if(!Number.isInteger(port)||port<1||port>65535)throw new Error("Invalid fixture port");
          cleanup();resolve(port);
        } catch(e){cleanup();reject(e);}
      };
      server.once("exit",onExit);server.once("error",onError);server.stdout.on("data",onData);
    });
    const {stdout}=await exec(process.execPath,[path.join(here,"frontend.mjs"),build,"http://127.0.0.1:"+port],
      {timeout:15000,maxBuffer:1024*1024});
    const scenarios=JSON.parse(stdout);
    assert.equal(analyze(manifest).snapshotHash,graph.snapshotHash,"Source changed during execution");
    return {graph,receipt:{schema:"gs-code/observations-v1",snapshotHash:graph.snapshotHash,scenarios}};
  } finally {
    if(server?.pid&&server.exitCode===null&&server.signalCode===null) {
      const exited=once(server,"exit");
      server.kill("SIGTERM");
      const killer=setTimeout(()=>server.kill("SIGKILL"),3000);
      try{await exited;}finally{clearTimeout(killer);}
    }
    rmSync(build,{recursive:true,force:true});
  }
}
const root=mkdtempSync(path.join(tmpdir(),"gs-code-http-runtime-"));
try {
  cpSync(fixture,root,{recursive:true});
  const baseline=await observe(root);
  assert.equal(verifyBehavior(baseline.graph,baseline.graph,oracle,baseline.receipt,baseline.receipt).status,"passed");
  const backend=path.join(root,"backend/api.py"),ledger=path.join(root,"backend/ledger.py");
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
}finally{rmSync(root,{recursive:true,force:true});}
