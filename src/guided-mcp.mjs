// One transport registration path. The guide receives the actual tool names.
import {McpServer} from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {ecosystemGuide,guideInstruction} from "./agent-guide.mjs";

export function createGuidedMcpServer({name,version,mode,instructions}){
  const server=new McpServer({name,version},{instructions:instructions+"\n\n"+guideInstruction});
  const names=new Set(),outputSchema=z.looseObject({});
  function register(tool,description,fields,run,options=false){
    const {stateful=false,idempotent=!stateful}=typeof options==="boolean"?{stateful:options}:options;
    if(names.has(tool))throw new Error("Duplicate GS tool "+tool);
    server.registerTool(tool,{description,inputSchema:z.strictObject(fields),outputSchema,
      annotations:{readOnlyHint:!stateful,destructiveHint:false,idempotentHint:idempotent,openWorldHint:false}},
      async args=>{
        try{
          const result=JSON.parse(JSON.stringify(await run(args)));
          return {content:[{type:"text",text:JSON.stringify(result)}],structuredContent:result};
        }catch(error){return {isError:true,content:[{type:"text",text:String(error?.message??error)}]};}
      });
    names.add(tool);
  }
  function finish(){
    register("gs_code_guide","Discover GS Code, applicable engineering workflows, research contribution tools and portable formats for this connected session.",{
      topic:z.enum(["all","start","develop","contribute","native","physical","state","relations","interop","research"]).optional()
    },args=>ecosystemGuide({mode,tools:[...names],...args}));
    return server;
  }
  return {server,register,finish};
}
