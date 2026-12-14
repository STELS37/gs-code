// Agent transport over the same physical effect graph and byte verifier.
import {readFileSync} from "node:fs";
import * as z from "zod/v4";
import {serveStdio} from "@modelcontextprotocol/server/stdio";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {compileNativePhysical,describeNativePhysical,runNativePhysical} from "./native-physical.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode,checkNativePhysicalPlacement} from "./native-physical-codegen.mjs";
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const word=z.union([z.string().regex(/^\d+$/),z.number().int().min(0).max(4294967295)]);
const words=z.record(z.string(),word);
export function createNativePhysicalMcpServer(input,{research}={}){
  const model=compileNativePhysical(input);
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-physical",version,mode:"physical",
    instructions:"Discover physical SSA, per-address memory versions and the observable trace. Compile verified Thumb bytes and independently check code or concrete placement. Reference execution is a simulation using explicit initial words and observable read inputs, not a live device action."});
  register("gs_physical_describe","Describe canonical physical memory cells and effect dependencies.",{},()=>describeNativePhysical(model));
  register("gs_physical_compile","Compile verified ARM Thumb bytes with optional canonical baseline.",{optimize:z.boolean().optional(),includeAssembly:z.boolean().optional()},({optimize=true,includeAssembly=false})=>{
    const {assembly,...report}=compileNativePhysicalCode(model,{optimize});return includeAssembly?{...report,assembly}:report;
  });
  register("gs_physical_check","Independently decode and verify the actual physical machine bytes.",{hex:z.string().regex(/^(?:[a-fA-F0-9]{2})+$/)},({hex})=>verifyNativePhysicalCode(model,Buffer.from(hex,"hex")));
  register("gs_physical_place","Verify concrete executable and private-stack placement against physical word cells.",{hex:z.string().regex(/^(?:[a-fA-F0-9]{2})+$/),codeBase:z.number().int().nonnegative(),stackTop:z.number().int().nonnegative()},({hex,codeBase,stackTop})=>{
    const evidence=verifyNativePhysicalCode(model,Buffer.from(hex,"hex"));return checkNativePhysicalPlacement(model,{hex,evidence},{codeBase,stackTop});
  });
  register("gs_physical_run","Evaluate word results, final exclusive RAM and observable trace using explicit inputs.",{arguments:words,initial:words,reads:z.array(word).optional()},
    args=>runNativePhysical(model,args.arguments,{initial:args.initial,reads:args.reads}));
  if(research)registerEvolutionTools(register,research);
  return finish();
}
export async function serveNativePhysical({modelPath,evolutionStore,catalog}){
  const model=compileNativePhysical(readFileSync(modelPath,"utf8")),research=await openConfiguredEvolution({evolutionStore,catalog});
  return serveStdio(()=>createNativePhysicalMcpServer(model,{research}));
}
