// MCP is a transport adapter over the same verified state transition engine.
import {readFileSync,existsSync} from "node:fs";
import path from "node:path";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {serveZeroDepCompatStdio as serveStdio} from "./zero-dep-mcp.mjs";
import {z} from "./zero-dep-schema.mjs";
import {compileVerifiedNativeState,verifyNativeState,planNativeStateBatch,nativeStateExecutionInfo,describeNativeState,compileNativeStateAuthority,projectNativeStateReceipt,nativeStateInitial} from "./native-state.mjs";
import {openNativeStateStore} from "./native-state-store.mjs";
import {openApplicationPublication} from "./native-application-publication.mjs";
import {readNativeApplicationSource} from "./native-application-source.mjs";

const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const obj=z.looseObject({});
const request={
  expectedRevision:z.number().int().min(0),
  expectedStateHash:z.string().regex(/^[a-f0-9]{64}$/).optional(),
  operation:z.string().min(1).optional(),arguments:obj.optional(),
  steps:z.array(z.strictObject({operation:z.string().min(1),arguments:obj})).min(1).optional()
};
function stateContext(model,store,options){
  const execution=nativeStateExecutionInfo(options.execution)&&options.execution.model===model?options.execution:undefined;
  const authority=options.grant===undefined?undefined:compileNativeStateAuthority(execution??model,options.grant);
  const scoped=authority&&!authority.descriptor.fullRead;
  const receipt=result=>authority?projectNativeStateReceipt(authority,result):result;
  function admit(args){
    authority?.admit((args.steps??[args]).map(step=>step.operation));
    if(scoped&&args.expectedStateHash!==undefined)throw new Error("Scoped receipts use a revision rather than a whole-state fingerprint");
  }
  return {model,store,execution,authority,scoped,receipt,admit};
}
export function createNativeStateMcpServer(model,store,options={}){
  const fixed={...stateContext(model,store,options),composition:options.composition};
  const run=fn=>args=>options.withState?
    options.withState(current=>fn({...stateContext(current.model,current.store,{...options,execution:current.execution}),
      applicationVersion:current.applicationVersion,composition:current.composition},args)):fn(fixed,args);
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-state",version,mode:"state",
    instructions:"Describe the typed state and operation effects with gs_state_describe. Verify declared guarantees for all admissible inputs with gs_state_check. Use gs_state_snapshot to obtain an exact revision, preview an operation or ordered transaction without mutation with gs_state_preview, and apply it atomically with gs_state_apply. Supply operation and arguments for a single operation, or steps for a transaction. Rejected transitions leave runtime state unchanged."
  });
  register("gs_state_describe","Describe state fields, declared operation effects and compiled verification coverage.",{},run(ctx=>({
    ...describeNativeState(ctx.execution??ctx.model),...(ctx.authority?{access:ctx.authority.descriptor}:{}),
    ...(ctx.applicationVersion?{applicationVersion:ctx.applicationVersion}:{}),
    ...(ctx.composition?{composition:ctx.composition}:{})})));
  if(!fixed.scoped)register("gs_state_check","Verify invariant preservation and declared transition guarantees.",{},run(ctx=>{
    if(ctx.scoped)throw new Error("Observation is outside the supplied authority");
    return ctx.execution?structuredClone(ctx.execution.proof):verifyNativeState(ctx.model,options);
  }));
  register("gs_state_plan","Derive independent operation waves without executing or mutating state.",{steps:z.array(z.strictObject({operation:z.string().min(1),arguments:obj})).min(1)},run((ctx,args)=>{ctx.admit(args);return planNativeStateBatch(ctx.model,args.steps);}));
  register("gs_state_snapshot","Read the current durable state and revision.",{},run(ctx=>ctx.receipt(ctx.store.snapshot())));
  register("gs_state_preview","Calculate a transition or ordered transaction without changing durable state.",request,run((ctx,args)=>{ctx.admit(args);return ctx.receipt(ctx.store.preview(args));}));
  register("gs_state_apply","Apply a transition or ordered transaction to the expected revision atomically.",request,run((ctx,args)=>{ctx.admit(args);return ctx.receipt(ctx.store.apply(args));}),true);
  if(store.checkpoint&&!fixed.scoped)register("gs_state_checkpoint","Persist a recovery checkpoint at the current durable revision.",{},run(ctx=>{
    if(ctx.scoped)throw new Error("Observation is outside the supplied authority");return ctx.store.checkpoint();
  }),true);
  if(options.research)registerEvolutionTools(register,options.research);
  return finish();
}
const hasPublication=directory=>existsSync(path.join(directory,"versions","commits","0000000000000000.json"));
async function openStateContext(source,storePath,backend,proofCacheDir,activation){
  const {compileNativeApplicationModel}=await import("./native-projection.mjs");
  const compiled=compileNativeApplicationModel(source);
  const execution=await compileVerifiedNativeState(compiled.state,{proofCacheDir,proofSpace:proofCacheDir===undefined});
  const model=execution.model,store=openNativeStateStore(storePath,execution,{backend});
  try{
    if(activation){
      // A selector names an already established state; never initialize a
      // missing or substituted generation from source defaults.
      const pin=store.currentIdentity();
      if(pin.modelHash!==activation.modelHash||store.genesisHash()!==activation.genesisHash||
        pin.stateIdentity!==activation.stateIdentity||pin.revision<activation.revision||
        pin.revision===activation.revision&&pin.stateHash!==activation.stateHash)
        throw new Error("Published application state identity mismatch");
    }else{
      const seed=nativeStateInitial(model);
      if(seed===undefined)store.snapshot();else store.ensureInitialized(seed);
    }
    return {model,store,execution,storePath,composition:compiled.composition};
  }catch(error){store.close();throw error;}
}
// A long-lived state MCP session follows the application selector, including
// adoption of a formerly standalone tree. Tool names and request envelopes
// remain unchanged. The durable writer gate resolves races with publication.
async function followTreeState({modelPath,storePath,proofCacheDir}){
  const root=path.resolve(storePath);
  let publication,active,closed=false,tail=Promise.resolve();
  function assertOpen(){if(closed)throw new Error("Native state session closed");}
  async function refresh(){
    for(;;){
      assertOpen();
      if(!publication&&hasPublication(root))publication=openApplicationPublication(root);
      if(!publication){
        if(!active)active=await openStateContext(readNativeApplicationSource(modelPath),root,"tree",proofCacheDir);
        assertOpen();return active;
      }
      const selected=publication.current(),record=selected.record,a=record.activation;
      if(active?.storePath!==selected.storePath||active.model.modelHash!==a.modelHash||
        active.store.genesisHash()!==a.genesisHash){
        const candidate=await openStateContext(record.source,selected.storePath,"tree",proofCacheDir,a);
        if(closed){candidate.store.close();assertOpen();}
        const latest=publication.current().record;
        if(latest.generation!==record.generation||latest.activation.genesisHash!==a.genesisHash){
          candidate.store.close();continue;
        }
        active?.store.close();active=candidate;
      }
      if(active.applicationSourceHash!==record.sourceHash){
        const {compileNativeApplicationModel}=await import("./native-projection.mjs");
        // A state-equivalent publication may still change component
        // aliases or views. Refresh metadata without reopening the store.
        const linked=compileNativeApplicationModel(record.source);
        if(linked.state.modelHash!==active.model.modelHash)throw new Error("Published state descriptor mismatch");
        active.composition=linked.composition;active.applicationSourceHash=record.sourceHash;
      }
      active.applicationVersion={id:record.id,version:selected.version,generation:record.generation};
      return active;
    }
  }
  const initial=await refresh();
  return {initial,withState(run){
    const result=tail.then(async()=>run(await refresh()));
    tail=result.catch(()=>{});return result;
  },close(){if(!closed){closed=true;active?.store.close();}}};
}
export async function serveNativeState({modelPath,storePath,stateBackend,proofCacheDir,evolutionStore,catalog}){
  const research=await openConfiguredEvolution({evolutionStore,catalog});
  const follows=stateBackend==="tree"||stateBackend===undefined&&hasPublication(storePath);
  const follower=follows?await followTreeState({modelPath,storePath,proofCacheDir}):undefined;
  const {model,store,execution,composition}=follower?.initial??await openStateContext(readNativeApplicationSource(modelPath),storePath,stateBackend,proofCacheDir);
  const close=()=>follower?follower.close():store.close();
  process.stdin.once("end",close);
  process.stdin.once("close",close);
  return serveStdio(()=>createNativeStateMcpServer(model,store,{proofCacheDir,execution,research,composition,withState:follower?.withState}));
}
