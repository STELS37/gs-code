// Agent transport over the same physical effect graph and byte verifier.
import {readFileSync} from "node:fs";
import {z} from "./zero-dep-schema.mjs";
import {serveZeroDepCompatStdio as serveStdio} from "./zero-dep-mcp.mjs";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {createMachineMemory,compileMachineMemoryAuthority,mps2An385} from "./native-machine-memory.mjs";
import {machineTargets} from "./native-machine-domain.mjs";
import {compileNativePhysical,describeNativePhysical,runNativePhysical} from "./native-physical.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode,checkNativePhysicalPlacement} from "./native-physical-codegen.mjs";
import {planNativePhysicalBatch,verifyNativePhysicalBatch,runNativePhysicalBatch} from "./native-physical-batch.mjs";
import {runNativePhysicalBatchNative} from "./native-physical-parallel.mjs";
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const word=z.union([z.string().regex(/^\d+$/),z.number().int().min(0).max(4294967295)]);
const words=z.record(z.string(),word),targetOption=z.enum(Object.keys(machineTargets)).optional(),placementOption=z.enum(["reuse","separate"]).optional();
export function createNativePhysicalMcpServer(input,{research,memory=mps2An385.memory,grant}={}){
  const model=compileNativePhysical(input,{memory}),layouts=new Map();
  const authority=grant===undefined?undefined:compileMachineMemoryAuthority(memory,grant);
  if(model.allocation)layouts.set(model.allocation.mode,model);
  const select=placement=>{
    if(placement===undefined)return model;
    if(!layouts.has(placement))layouts.set(placement,compileNativePhysical(input,{memory,placement}));
    return layouts.get(placement);
  };
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-physical",version,mode:"physical",
    instructions:"Discover physical SSA, per-address memory versions and the observable trace. Compile verified machine bytes for the available target architectures and independently check code or concrete placement. Reference execution is a simulation using explicit initial words and observable read inputs, not a live device action."});
  register("gs_physical_describe","Describe canonical physical memory cells, object lifetimes, allocation evidence and effect dependencies.",{placement:placementOption},({placement})=>({...describeNativePhysical(select(placement),{memory}),targets:Object.values(machineTargets).filter(t=>model.parameters.length<=t.arguments.length&&memory.addressBits<=t.addressWidth).map(t=>t.id)}));
  register("gs_physical_compile","Compile verified machine bytes for a selected target with optional canonical baseline.",{optimize:z.boolean().optional(),includeAssembly:z.boolean().optional(),target:targetOption,placement:placementOption},({optimize=true,includeAssembly=false,target,placement})=>{
    const {assembly,...report}=compileNativePhysicalCode(select(placement),{optimize,target,memory});return includeAssembly?{...report,assembly}:report;
  });
  register("gs_physical_check","Independently decode and verify the actual physical machine bytes.",{hex:z.string().regex(/^(?:[a-fA-F0-9]{2})+$/),target:targetOption,placement:placementOption},({hex,target,placement})=>verifyNativePhysicalCode(select(placement),Buffer.from(hex,"hex"),{target,memory}));
  register("gs_physical_place","Verify concrete executable and private-stack placement against physical word cells.",{hex:z.string().regex(/^(?:[a-fA-F0-9]{2})+$/),codeBase:z.number().int().nonnegative(),stackTop:z.number().int().nonnegative(),target:targetOption,placement:placementOption},({hex,codeBase,stackTop,target,placement})=>{
    const selected=select(placement),evidence=verifyNativePhysicalCode(selected,Buffer.from(hex,"hex"),{target,memory});return checkNativePhysicalPlacement(selected,{hex,evidence},{codeBase,stackTop,memory,target});
  });
  register("gs_physical_run","Evaluate word results, final exclusive RAM and observable trace using explicit inputs.",{arguments:words,initial:words,reads:z.array(word).optional(),placement:placementOption},
    args=>runNativePhysical(select(args.placement),args.arguments,{initial:args.initial,reads:args.reads,memory,authority}));
  const calls=z.array(z.strictObject({arguments:words,reads:z.array(word).optional()})).min(1),waves=z.array(z.array(z.number().int().positive()).min(1)).min(1),
    batchOptions={calls,target:targetOption,placement:placementOption,optimize:z.boolean().optional(),hex:z.string().regex(/^(?:[a-fA-F0-9]{2})+$/).optional()};
  const options=a=>({memory,authority,target:a.target,optimize:a.optimize,...(a.hex!==undefined?{report:{hex:a.hex}}:{})});
  register("gs_physical_batch_plan","Derive and verify independent invocation waves and conflict components using source and decoded machine addresses.",batchOptions,
    a=>planNativePhysicalBatch(select(a.placement),a.calls,options(a)));
  register("gs_physical_batch_check","Check a proposed wave schedule against admitted calls and verified machine bytes.",{...batchOptions,waves},
    a=>verifyNativePhysicalBatch(select(a.placement),a.calls,a.waves,options(a)));
  register("gs_physical_batch_run","Execute a verified batch with explicit initial RAM and observable read inputs; native mode runs on anonymous RAM in a separate Linux x86-64 process.",{
    ...batchOptions,waves:waves.optional(),initial:words,backend:z.enum(["reference","native"]).optional(),
    workers:z.union([z.literal("auto"),z.number().int().positive()]).optional(),strategy:z.enum(["auto","serial","waves","components"]).optional()
  },a=>(a.backend==="native"?runNativePhysicalBatchNative:runNativePhysicalBatch)(select(a.placement),a.calls,
    {...options(a),initial:a.initial,waves:a.waves,workers:a.workers,strategy:a.strategy}));
  if(research)registerEvolutionTools(register,research);
  return finish();
}
export async function serveNativePhysical({modelPath,evolutionStore,catalog,memoryPath}){
  const memory=memoryPath?createMachineMemory(JSON.parse(readFileSync(memoryPath,"utf8"))):mps2An385.memory;
  const source=readFileSync(modelPath,"utf8"),research=await openConfiguredEvolution({evolutionStore,catalog});
  return serveStdio(()=>createNativePhysicalMcpServer(source,{research,memory}));
}
