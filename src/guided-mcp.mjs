// One transport registration path. The guide receives the actual tool names.
import {ZeroMcpServer as McpServer} from "./zero-dep-mcp.mjs";
import {z} from "./zero-dep-schema.mjs";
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
    register("gs_code_guide","Discover GS Code and the applicable engineering workflows without loading unrelated research. Topic research discovers live community opportunities; topic selfhost queries compiler-owned source, contracts and proof evidence.",{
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
      if(getAgenda&&topic==="start"&&mode!=="research"){
        community={status:"deferred",request:{topic:"research"}};
      }else if(getAgenda&&(["all","contribute","research"].includes(topic)||topic==="start"&&mode==="research")){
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
