#!/usr/bin/env node
// Parse the project mode once. Shared research is a capability of every
// engineering session, not a separate mandatory server or network service.
const [mode,input,...args]=process.argv.slice(2);
const native=["--native","--native-graph","--native-ir","--native-store"];
const common={"--evolution-store":"evolutionStore","--catalog":"catalog"};
function options(fields){
  const result={};
  for(let i=0;i<args.length;i+=2){
    const flag=args[i];
    if(!Object.hasOwn(fields,flag)||!args[i+1]||Object.hasOwn(result,fields[flag]))
      throw new Error("Invalid or repeated GS Code option "+flag);
    result[fields[flag]]=args[i+1];
  }
  return result;
}
if(!input||!["--capture-pool","--capture-server","--capture-connect","--connect","--evolution-store","--manifest","--native-relations","--native-state","--native-physical","--native-tensor","--native-llama2c","--native-gguf",...native].includes(mode)){
  console.error("Usage: node src/mcp-stdio.mjs --capture-pool pool.json | --capture-server project.json --snapshot-store database --socket path | --connect path | --capture-connect path | --evolution-store directory [--catalog directory] | --manifest project.json [--snapshot-identity legacy|merkle|fragment] [--snapshot-store database [--snapshot sha256]] | --native-relations model.gs-or-json [--store directory] [--initial data.json] | --native-state model.gs-or-json --state-store directory-or-database [--state-backend tree|native|sqlite] [--proof-cache directory] | --native-physical model.gs-or-json [--memory map.json] | --native-tensor model.gs | --native-llama2c checkpoint.bin --tokenizer tokenizer.bin [--weight-format name] [--group-size N] | --native-gguf model.gguf [--socket path] [--capacity-bytes N] [--resource-budget-bytes N] [--max-batch-requests N] [--max-batch-tokens N] [--max-output-bytes N] [--max-wait-ms N] | (--native source.gs | --native-graph source.gs | --native-ir program.json | --native-store directory-or-database) [--proof-cache directory]. Engineering modes share a default local evolution store; override it with [--evolution-store directory] or GS_CODE_EVOLUTION_STORE and optionally select [--catalog directory]. Native scalar sessions accept [--arithmetic-profile profile.json] or GS_CODE_ARITHMETIC_PROFILE for calibrated JavaScript arithmetic selection.");
  process.exitCode=1;
}else if(mode==="--capture-pool"){
  const {serveSharedCapturePool}=await import("./shared-capture.mjs");
  await serveSharedCapturePool(input,options(common));
}else if(mode==="--capture-server"){
  const {serveSharedCapture}=await import("./shared-capture.mjs");
  await serveSharedCapture(input,options({...common,"--snapshot-store":"snapshotStore","--socket":"socket","--snapshot-identity":"identity"}));
}else if(mode==="--capture-connect"||mode==="--connect"){
  options({});
  const {connectSharedMcp}=await import("./shared-mcp.mjs");
  await connectSharedMcp(input);
}else if(mode==="--evolution-store"){
  const {serveEvolution}=await import("./evolution-mcp.mjs");
  await serveEvolution({directory:input,...options({"--catalog":"catalog"})});
}else if(mode==="--manifest"){
  const {serveAgent}=await import("./agent-mcp.mjs");
  await serveAgent(input,options({...common,"--snapshot-store":"snapshotStore","--snapshot":"resumeSnapshot","--snapshot-identity":"identity"}));
}else if(mode==="--native-relations"){
  const {serveNativeRelations}=await import("./native-relations-mcp.mjs");
  await serveNativeRelations({modelPath:input,...options({...common,"--initial":"initialPath","--store":"storePath"})});
}else if(mode==="--native-physical"){
  const {serveNativePhysical}=await import("./native-physical-mcp.mjs");
  await serveNativePhysical({modelPath:input,...options({...common,"--memory":"memoryPath"})});
}else if(mode==="--native-tensor"){
  const {serveNativeTensor}=await import("./native-tensor-mcp.mjs");
  await serveNativeTensor({modelPath:input,...options(common)});
}else if(mode==="--native-llama2c"){
  const {serveNativeLlama2c}=await import("./native-language-model-mcp.mjs");
  await serveNativeLlama2c({checkpoint:input,...options({...common,"--tokenizer":"tokenizerPath","--weight-format":"weightFormat","--group-size":"groupSize"})});
}else if(mode==="--native-gguf"){
  const {serveNativeGGUFLanguage}=await import("./native-language-model-mcp.mjs");
  await serveNativeGGUFLanguage({checkpoint:input,...options({...common,
    "--socket":"socket","--capacity-bytes":"capacityBytes","--resource-budget-bytes":"resourceBudgetBytes","--max-batch-requests":"maxBatchRequests",
    "--max-batch-tokens":"maxBatchTokens","--max-output-bytes":"maxOutputBytes","--max-wait-ms":"maxWaitMs",
    "--max-queued-requests":"maxQueuedRequests","--max-queued-tokens":"maxQueuedTokens"})});
}else if(mode==="--native-state"){
  const configured=options({...common,"--state-store":"storePath","--state-backend":"stateBackend","--proof-cache":"proofCacheDir"});
  if(!configured.storePath)throw new Error("Native state requires --state-store");
  const {serveNativeState}=await import("./native-state-mcp.mjs");
  await serveNativeState({modelPath:input,...configured});
}else{
  const {serveNative}=await import("./native-mcp.mjs");
  await serveNative({path:input,format:mode==="--native-store"?"store":mode==="--native-ir"?"ir":mode==="--native-graph"?"graph-source":"source",
    ...options({...common,"--proof-cache":"proofCacheDir","--arithmetic-profile":"arithmeticProfilePath"})});
}
