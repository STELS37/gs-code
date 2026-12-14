// Agent transport over the same physical effect graph and byte verifier.
import {readFileSync} from "node:fs";
import * as z from "zod/v4";
import {serveStdio} from "@modelcontextprotocol/server/stdio";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {createMachineMemory,mps2An385} from "./native-machine-memory.mjs";
import {machineTargets} from "./native-machine-domain.mjs";
import {compileNativePhysical,describeNativePhysical,runNativePhysical} from "./native-physical.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode,checkNativePhysicalPlacement} from "./native-physical-codegen.mjs";
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const word=z.union([z.string().regex(/^\d+$/),z.number().int().min(0).max(4294967295)]);
const words=z.record(z.string(),word),targetOption=z.enum(Object.keys(machineTargets)).optional();
export function createNativePhysicalMcpServer(input,{research,memory=mps2An385.memory}={}){
  const model=compileNativePhysical(input,{memory});
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-physical",version,mode:"physical",
    instructions:"Discover physical SSA, per-address memory versions and the observable trace. Compile verified machine bytes for the available target architectures and independently check code or concrete placement. Reference execution is a simulation using explicit initial words and observable read inputs, not a live device action."});
  register("gs_physical_describe","Describe canonical physical memory cells and effect dependencies.",{},()=>({...describeNativePhysical(model,{memory}),targets:Object.values(machineTargets).filter(t=>model.parameters.length<=t.arguments.length&&memory.addressBits<=t.addressWidth).map(t=>t.id)}));
  register("gs_physical_compile","Compile verified machine bytes for a selected target with optional canonical baseline.",{optimize:z.boolean().optional(),includeAssembly:z.boolean().optional(),target:targetOption},({optimize=true,includeAssembly=false,target})=>{
    const {assembly,...report}=compileNativePhysicalCode(model,{optimize,target,memory});return includeAssembly?{...report,assembly}:report;
  });
  register("gs_physical_check","Independently decode and verify the actual physical machine bytes.",{hex:z.string().regex(/^(?:[a-fA-F0-9]{2})+$/),target:targetOption},({hex,target})=>verifyNativePhysicalCode(model,Buffer.from(hex,"hex"),{target,memory}));
  register("gs_physical_place","Verify concrete executable and private-stack placement against physical word cells.",{hex:z.string().regex(/^(?:[a-fA-F0-9]{2})+$/),codeBase:z.number().int().nonnegative(),stackTop:z.number().int().nonnegative(),target:targetOption},({hex,codeBase,stackTop,target})=>{
    const evidence=verifyNativePhysicalCode(model,Buffer.from(hex,"hex"),{target,memory});return checkNativePhysicalPlacement(model,{hex,evidence},{codeBase,stackTop,memory,target});
  });
  register("gs_physical_run","Evaluate word results, final exclusive RAM and observable trace using explicit inputs.",{arguments:words,initial:words,reads:z.array(word).optional()},
    args=>runNativePhysical(model,args.arguments,{initial:args.initial,reads:args.reads,memory}));
  if(research)registerEvolutionTools(register,research);
  return finish();
}
export async function serveNativePhysical({modelPath,evolutionStore,catalog,memoryPath}){
  const memory=memoryPath?createMachineMemory(JSON.parse(readFileSync(memoryPath,"utf8"))):mps2An385.memory;
  const model=compileNativePhysical(readFileSync(modelPath,"utf8"),{memory}),research=await openConfiguredEvolution({evolutionStore,catalog});
  return serveStdio(()=>createNativePhysicalMcpServer(model,{research,memory}));
}
