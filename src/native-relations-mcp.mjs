// The standard MCP transport exposes the same declarative runtime, without
// adding a second implementation of query or mutation semantics.
import {readFileSync} from "node:fs";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {serveStdio} from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import {createNativeRelations} from "./native-relations.mjs";
import {openNativeRelationsStore} from "./native-relations-store.mjs";
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const obj=z.looseObject({}),name=z.string().min(1),revision=z.number().int().min(0);
const page={offset:revision.optional(),limit:revision.optional()};
const change=z.discriminatedUnion("op",[
  z.strictObject({relation:name,op:z.literal("upsert"),row:obj}),
  z.strictObject({relation:name,op:z.literal("delete"),key:obj})
]);
export function createNativeRelationsMcpServer(engine,{research}={}){
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-relations",version,mode:"relations",
    instructions:"Use gs_relations_describe for typed relations, keys, dependencies and current revision. Query only the required relation and page or key. Exact-key reads use point demand, bounded result reuse and adaptive sparse incremental maintenance of hot groups; page reads or materialize:true activate views maintained by exact deltas. Use gs_relations_preview to inspect a batch of base row mutations, and gs_relations_apply to commit the batch atomically to the expected revision. "+(engine.durable?" The native durable journal synchronizes committed revisions across processes; gs_relations_changes returns only committed changes after an agent cursor; gs_relations_checkpoint creates a recovery snapshot.":" This runtime is resident in memory; a process restart reloads the supplied initial base data.")
  });
  register("gs_relations_describe","Describe typed relations and materialization status. includeModel:false omits the full declaration. includeStorage:true reports resident rows, index buckets and adaptive residency counters.",{includeModel:z.boolean().optional(),includeStorage:z.boolean().optional()},engine.describe);
  register("gs_relations_query","Read one exact key without activating a whole view, or a page. Use materialize:true to activate a keyed view for subsequent delta reporting; expectedRevision pins the read.",{relation:name,key:obj.optional(),materialize:z.boolean().optional(),expectedRevision:revision.optional(),...page},engine.query);
  const request={expectedRevision:revision,changes:z.array(change),...page};
  register("gs_relations_preview","Compute the exact visible delta and work metrics without committing.",request,engine.preview);
  register("gs_relations_apply","Apply base row changes atomically and return paginated derived deltas.",request,engine.apply,true);
  if(engine.durable){
    register("gs_relations_changes","Read committed base changes after a known revision. Default response is metadata only; optionally include matching canonical mutations and filter by base relation.",{
      afterRevision:revision,limit:revision.optional(),includeChanges:z.boolean().optional(),relations:z.array(name).optional()},engine.changes);
    register("gs_relations_checkpoint","Persist a recovery checkpoint of base facts at the current revision.",{},engine.checkpoint,true);
  }
  if(research)registerEvolutionTools(register,research);
  return finish();
}
export async function serveNativeRelations({modelPath,initialPath,storePath,evolutionStore,catalog}){
  const research=await openConfiguredEvolution({evolutionStore,catalog});
  const model=readFileSync(modelPath,"utf8"),initial=initialPath?JSON.parse(readFileSync(initialPath,"utf8")):undefined;
  const engine=storePath?openNativeRelationsStore(storePath,model,{initial}):createNativeRelations(model,{initial});

  return serveStdio(()=>createNativeRelationsMcpServer(engine,{research}));
}
