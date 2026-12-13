// Trusted fixture runner. Compile and execute this repository's small example,
// never an arbitrary repository supplied by the graph CLI.
import ts from "typescript";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {createRequire} from "node:module";
import {analyze} from "../../src/graph.mjs";

export function withCompiledWallet(config,run) {
  const graph=analyze(config);
  if(graph.diagnostics.some(d=>d.category==="Error")) throw new Error("Fixture has compiler errors");
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-wallet-build-"));
  try {
    const root=path.dirname(config),raw=ts.readConfigFile(config,ts.sys.readFile);
    const parsed=ts.parseJsonConfigFileContent(raw.config,ts.sys,root);
    const program=ts.createProgram(parsed.fileNames,{...parsed.options,noEmit:false,
      module:ts.ModuleKind.CommonJS,moduleResolution:ts.ModuleResolutionKind.Node10,
      rootDir:root,outDir:dir,verbatimModuleSyntax:false});
    const errors=ts.getPreEmitDiagnostics(program).filter(d=>d.category===ts.DiagnosticCategory.Error);
    if(errors.length||program.emit().emitSkipped) throw new Error("Fixture compilation failed");
    const require=createRequire(path.join(dir,"runner.cjs"));
    const {debit}=require("./ledger.js"),{preview}=require("./view.js");
    return run(graph,{debit,preview});
  } finally {rmSync(dir,{recursive:true,force:true});}
}

export function observeWallet(config) {
  return withCompiledWallet(config,(graph,{debit,preview})=>{
    const cases=[
      ["debit-positive",()=>debit(100,30)],
      ["reject-overdraw",()=>debit(100,101)],
      ["reject-negative-amount",()=>debit(100,-1)],
      ["preview-reflects-transfer",()=>preview(100,30)]
    ];
    const scenarios=cases.map(([id,run])=>{
      try {return {id,outcome:{kind:"return",value:run()}};}
      catch(e) {return {id,outcome:{kind:"throw",name:e.name,message:e.message}};}
    });
    return {graph,receipt:{schema:"gs-code/observations-v1",snapshotHash:graph.snapshotHash,scenarios}};
  });
}
