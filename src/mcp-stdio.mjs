const args=process.argv.slice(2),native=["--native","--native-graph","--native-ir","--native-store"];
const state=args[0]==="--native-state"&&(args.length===4||args.length===6&&args[4]==="--proof-cache"&&args[5])&&args[1]&&args[2]==="--state-store"&&args[3];
function nativeOptions(){
  if(!native.includes(args[0])||!args[1])return;
  const options={};
  for(let i=2;i<args.length;i+=2){
    const fields={"--proof-cache":"proofCacheDir","--evolution-store":"evolutionStore"};
    if(!Object.hasOwn(fields,args[i])||!args[i+1])return;
    const key=fields[args[i]];
    if(Object.hasOwn(options,key))return;
    options[key]=args[i+1];
  }
  return options;
}
const options=nativeOptions(),valid=options!==undefined||args[0]==="--manifest"&&args.length===2&&args[1];
const relations=args[0]==="--native-relations"&&args[1];
if(args[0]==="--evolution-store"&&args[1]&&(args.length===2||args.length===4&&args[2]==="--catalog"&&args[3])){
  const {serveEvolution}=await import("./evolution-mcp.mjs");
  await serveEvolution({directory:args[1],catalog:args[3]});
}else if(relations){
  const options={modelPath:args[1]};
  for(let i=2;i<args.length;i+=2){
    const key={"--initial":"initialPath","--store":"storePath"}[args[i]];
    if(!key||!args[i+1]||Object.hasOwn(options,key))throw new Error("Invalid native relation option");
    options[key]=args[i+1];
  }
  const {serveNativeRelations}=await import("./native-relations-mcp.mjs");
  await serveNativeRelations(options);
}else if(state){
  const {serveNativeState}=await import("./native-state-mcp.mjs");
  await serveNativeState({modelPath:args[1],storePath:args[3],proofCacheDir:args[5]});
}else if(!valid){
  console.error("Usage: node src/mcp-stdio.mjs --evolution-store directory [--catalog directory] | --native-relations model.gs-or-json [--store directory] [--initial data.json] | --manifest project.json | (--native source.gs | --native-graph source.gs | --native-ir program.json | --native-store project.sqlite | --native-state model.gs-or-json --state-store state.sqlite) [--proof-cache private-directory] [--evolution-store research-directory for native sessions]");
  process.exitCode=1;
}else if(args[0]==="--manifest"){
  const {serveAgent}=await import("./agent-mcp.mjs");
  await serveAgent(args[1]);
}else{
  const {serveNative}=await import("./native-mcp.mjs");
  await serveNative({path:args[1],format:args[0]==="--native-store"?"store":args[0]==="--native-ir"?"ir":args[0]==="--native-graph"?"graph-source":"source",...options});
}
