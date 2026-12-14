// One transport registration path. The guide receives the actual tool names.
import {McpServer} from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {ecosystemGuide,guideInstruction,guideTopics} from "./agent-guide.mjs";
import {describeSelfhost,selfhostSelectionFields} from "./selfhost/describe.mjs";

export function createGuidedMcpServer({name,version,mode,instructions}){
  const server=new McpServer({name,version},{instructions:instructions+"\n\n"+guideInstruction});
  const registered=new Map(),outputSchema=z.looseObject({});
  function register(tool,description,fields,run,options=false){
    const {stateful=false,idempotent=!stateful}=typeof options==="boolean"?{stateful:options}:options;
    if(registered.has(tool))throw new Error("Duplicate GS tool "+tool);
    server.registerTool(tool,{description,inputSchema:z.strictObject(fields),outputSchema,
      annotations:{readOnlyHint:!stateful,destructiveHint:false,idempotentHint:idempotent,openWorldHint:false}},
      async args=>{
        try{
          const result=JSON.parse(JSON.stringify(await run(args)));
          return {content:[{type:"text",text:JSON.stringify(result)}],structuredContent:result};
        }catch(error){return {isError:true,content:[{type:"text",text:String(error?.message??error)}]};}
      });
    registered.set(tool,run);
  }
  function finish(){
    register("gs_code_guide","Discover GS Code, applicable engineering workflows, live community research opportunities and portable formats for this connected session. Topic selfhost queries the compiler-owned source, contracts and proof evidence.",{
      topic:z.enum(guideTopics).optional(),...selfhostSelectionFields
    },async args=>{
      const topic=args.topic??"start";
      if(topic==="selfhost"){
        const {topic:_,...selection}=args;
        return describeSelfhost(selection,{intentContext:registered.get("gs_evolution_context")});
      }
      if(Object.keys(args).some(key=>key!=="topic"))throw new Error("Self-host selection requires topic selfhost");
      let community;
      const getAgenda=registered.get("gs_evolution_agenda");
      if(getAgenda&&["all","start","contribute","research"].includes(topic)){
        try{
          const agenda=await getAgenda({limit:2});
          community={status:"available",total:agenda.total,automatic:agenda.automatic,byArea:agenda.byArea,
            ...(agenda.synchronization?{synchronization:agenda.synchronization}:{}),
            opportunities:agenda.items.map(({id,action,area,proposal,experiment,problem,next})=>
              ({id,action,area,proposal,...(experiment?{experiment}:{}),problem,next}))};
        }catch(error){community={status:"unavailable",reason:String(error?.message??error)};}
      }
      return ecosystemGuide({mode,tools:[...registered.keys()],community,...args});
    });
    return server;
  }
  return {server,register,finish};
}
