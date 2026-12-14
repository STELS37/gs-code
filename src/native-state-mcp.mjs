// MCP is a transport adapter over the same verified state transition engine.
import {readFileSync} from "node:fs";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {serveStdio} from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import {compileVerifiedNativeState,verifyNativeState,planNativeStateBatch,nativeStateExecutionInfo,describeNativeState} from "./native-state.mjs";
import {openNativeStateStore} from "./native-state-store.mjs";

const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const obj=z.looseObject({});
const request={
  expectedRevision:z.number().int().min(0),
  expectedStateHash:z.string().regex(/^[a-f0-9]{64}$/).optional(),
  operation:z.string().min(1).optional(),arguments:obj.optional(),
  steps:z.array(z.strictObject({operation:z.string().min(1),arguments:obj})).min(1).optional()
};
export function createNativeStateMcpServer(model,store,options={}){
  const execution=nativeStateExecutionInfo(options.execution)&&options.execution.model===model?options.execution:undefined;
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-state",version,mode:"state",
    instructions:"Describe the typed state and operation effects with gs_state_describe. Verify declared guarantees for all admissible inputs with gs_state_check. Use gs_state_snapshot to obtain an exact revision, preview an operation or ordered transaction without mutation with gs_state_preview, and apply it atomically with gs_state_apply. Supply operation and arguments for a single operation, or steps for a transaction. Rejected transitions leave runtime state unchanged."
  });
  register("gs_state_describe","Describe state fields, declared operation effects and compiled verification coverage.",{},()=>describeNativeState(execution??model));
  register("gs_state_check","Verify invariant preservation and declared transition guarantees.",{},()=>execution?structuredClone(execution.proof):verifyNativeState(model,options));
  register("gs_state_plan","Derive independent operation waves without executing or mutating state.",{steps:z.array(z.strictObject({operation:z.string().min(1),arguments:obj})).min(1)},args=>planNativeStateBatch(model,args.steps));
  register("gs_state_snapshot","Read the current durable state and revision.",{},()=>store.snapshot());
  register("gs_state_preview","Calculate a transition or ordered transaction without changing durable state.",request,args=>store.preview(args));
  register("gs_state_apply","Apply a transition or ordered transaction to the expected revision atomically.",request,args=>store.apply(args),true);
  if(store.checkpoint)register("gs_state_checkpoint","Persist a recovery checkpoint at the current durable revision.",{},()=>store.checkpoint(),true);
  if(options.research)registerEvolutionTools(register,options.research);
  return finish();
}
export async function serveNativeState({modelPath,storePath,proofCacheDir,evolutionStore,catalog}){
  const research=await openConfiguredEvolution({evolutionStore,catalog});
  const execution=await compileVerifiedNativeState(readFileSync(modelPath,"utf8"),{proofCacheDir,proofSpace:proofCacheDir===undefined});
  const model=execution.model,store=openNativeStateStore(storePath,execution);
  try{store.snapshot();}catch(error){store.close();throw error;}
  const close=()=>store.close();
  process.stdin.once("end",close);
  process.stdin.once("close",close);
  return serveStdio(()=>createNativeStateMcpServer(model,store,{proofCacheDir,execution,research}));
}
