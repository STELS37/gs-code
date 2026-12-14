// The tensor tools expose the same canonical semantic graph and execution plans.
import {readFileSync} from "node:fs";
import * as z from "zod/v4";
import {serveStdio} from "@modelcontextprotocol/server/stdio";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {compileNativeTensor,describeNativeTensor,runNativeTensor,compareNativeTensor,serializeNativeTensorResult} from "./native-tensor.mjs";
import {tensorBackendNames} from "./native-tensor-backend.mjs";
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const bindings=z.record(z.string(),z.array(z.union([z.number(),z.enum(["NaN","Infinity","+Infinity","-Infinity","-0"])])));
export function createNativeTensorMcpServer(input,{research}={}){
  const model=compileNativeTensor(input);
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-tensor",version,mode:"tensor",
    instructions:"Inspect native f32 tensor shapes, shared semantic DAG and execution plans. Run the reference or optimized CPU schedule; compare concrete outputs and live logical buffer costs. No GPU or hardware energy measurement is implied."});
  register("gs_tensor_describe","Inspect canonical tensor identity, shapes and selected schedule.",{baseline:z.boolean().optional(),includeGraph:z.boolean().optional()},({baseline,includeGraph})=>describeNativeTensor(model,{optimize:!baseline,includeGraph}));
  register("gs_tensor_run","Evaluate the typed tensor graph with an optional hardware backend.",{bindings,baseline:z.boolean().optional(),outputs:z.array(z.string()).optional(),backend:z.enum(tensorBackendNames).optional()},({bindings,baseline,outputs,backend})=>{
    if(baseline&&backend!==undefined&&backend!=="js")throw new Error("Baseline requires JS reference backend");
    return serializeNativeTensorResult(runNativeTensor(model,bindings,{reuseBuffers:!baseline,outputs,backend:baseline?"js":backend}));
  });
  register("gs_tensor_compare","Compare reference JS and optimized hardware execution including logical working memory.",{bindings,outputs:z.array(z.string()).optional(),backend:z.enum(tensorBackendNames).optional()},({bindings,outputs,backend})=>compareNativeTensor(model,bindings,{outputs,backend}));
  if(research)registerEvolutionTools(register,research);
  return finish({research});
}
export async function serveNativeTensor({modelPath,evolutionStore,catalog}){
  const model=compileNativeTensor(readFileSync(modelPath,"utf8")),research=await openConfiguredEvolution({evolutionStore,catalog});
  return serveStdio(()=>createNativeTensorMcpServer(model,{research}));
}
