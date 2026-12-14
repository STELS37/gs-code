// Isolate every test worker's default research directory. Test processes
// exercise the actual default connection path without changing user data.
import {StdioClientTransport as Transport,getDefaultEnvironment} from "@modelcontextprotocol/client/stdio";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
let directory;
function temporaryResearch(){
  if(directory===undefined){
    directory=mkdtempSync(path.join(tmpdir(),"gs-code-stdio-research-"));
    process.once("exit",()=>rmSync(directory,{recursive:true,force:true}));
  }
  return directory;
}
export class StdioClientTransport extends Transport{
  constructor(options){
    const explicit=options.args?.includes("--evolution-store");
    super(explicit?options:{...options,env:{...getDefaultEnvironment(),...options.env,
      GS_CODE_EVOLUTION_STORE:options.env?.GS_CODE_EVOLUTION_STORE??temporaryResearch()}});
  }
}
