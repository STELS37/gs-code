// A preloaded language model is shared by all contexts in this MCP process.
// Adapters resolve local files at server startup; tools operate on token IDs
// and model handles rather than retransmitting weight arrays.
import {readFileSync} from "node:fs";
import * as z from "zod/v4";
import {serveStdio} from "@modelcontextprotocol/server/stdio";
import {createGuidedMcpServer} from "./guided-mcp.mjs";
import {registerEvolutionTools,openConfiguredEvolution} from "./evolution-mcp.mjs";
import {tensorBackendNames,isTensorLinearBackend} from "./native-tensor-backend.mjs";
import {createNativeTensorMemo} from "./native-tensor-memo.mjs";
import {nativeResources} from "./native-resources.mjs";
import {nativeLanguageBackendNames,describeNativeLanguageExecutionFeedback,createNativeLanguageModelSession,describeNativeLanguageModelSessions,describeNativeLanguageModelParameterStorage,planNativeLanguageModelStep,greedyNativeLanguageToken,serializeNativeLanguageModelStep,createNativeLanguagePrefixCache,describeNativeLanguagePrefixStorage} from "./native-language-model.mjs";
import {importLlama2cCheckpoint,loadLlama2cTokenizer,generateLlama2cText} from "./native-llama2c.mjs";
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const token=z.number().int().nonnegative(),revision=z.number().int().nonnegative().optional(),backend=z.enum(nativeLanguageBackendNames).optional();
const attentionBackend=z.enum(tensorBackendNames.filter(b=>!isTensorLinearBackend(b))).optional(),execution={backend,attentionBackend,execution:z.enum(["prepared","prepared-host","prepared-resident","dynamic"]).optional()};
export function createNativeLanguageModelMcpServer({model,tokenizer,source},{research}={}){
  if(tokenizer.vocabSize!==model.config.vocabSize)throw Error("GS tokenizer/model vocabulary mismatch");
  const {register,finish}=createGuidedMcpServer({name:"gs-code-native-language-model",version,mode:"language",
    instructions:"A resident language model has been loaded from explicit startup files. Discover its configuration, tokenize text, open and fork contexts, step only new token IDs or generate greedy text. Weights and prefix pages are shared in this process."});
  const contexts=new Map(),prefixCache=createNativeLanguagePrefixCache(model),memo=createNativeTensorMemo(),adaptiveMemo=createNativeTensorMemo({policy:"adaptive"});let serial=0;
  const selectMemo=value=>value==="auto"?adaptiveMemo:value?memo:undefined;
  const lookup=id=>{const c=contexts.get(id);if(!c)throw Error("GS language model: unknown context "+id);return c;};
  const save=c=>{const context="language-context:"+(++serial);contexts.set(context,c);return {context,state:c.describe()};};
  const handle={context:z.string(),expectedRevision:revision},memoryBudgetBytes=z.number().int().nonnegative().optional();
  const liveKV=()=>describeNativeLanguagePrefixStorage(prefixCache,[...contexts.values()]).payloadBytes;
  register("gs_language_model","Inspect the pretrained model, tokenize, and manage incremental token contexts.",{request:z.discriminatedUnion("op",[
    z.strictObject({op:z.literal("describe"),context:z.string().optional()}),
    z.strictObject({op:z.literal("tokenize"),text:z.string(),bos:z.boolean().optional(),eos:z.boolean().optional()}),
    z.strictObject({op:z.literal("detokenize"),tokens:z.array(token),previousToken:token.optional(),skipSpecial:z.boolean().optional()}),
    z.strictObject({op:z.literal("open")}),
    z.strictObject({op:z.literal("computation-cache"),clear:z.boolean().optional(),policy:z.enum(["eager","adaptive"]).optional()}),
    z.strictObject({op:z.literal("prefix-cache"),clear:z.boolean().optional()}),
    z.strictObject({op:z.literal("plan"),context:z.string().optional(),tokens:z.number().int().positive(),backend,execution:execution.execution,logits:z.enum(["last","all"]).optional(),memoryBudgetBytes,reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()}),
    z.strictObject({op:z.literal("step"),...handle,tokens:z.array(token),...execution,logits:z.enum(["last","all"]).optional(),includeLogits:z.boolean().optional(),memoryBudgetBytes,reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()}),
    z.strictObject({op:z.literal("fork"),...handle}),
    z.strictObject({op:z.literal("truncate"),...handle,length:z.number().int().nonnegative()}),
    z.strictObject({op:z.literal("release"),context:z.string()})
  ])},({request})=>{
    const {op,context,...args}=request;
    if(op==="describe"){
      if(context!==undefined)return {context,state:lookup(context).describe()};
      return {model,source,tokenizer:{schema:tokenizer.schema,identity:tokenizer.identity,vocabSize:tokenizer.vocabSize},
        contexts:[...contexts.keys()],parameterStorage:describeNativeLanguageModelParameterStorage(model),sharing:describeNativeLanguageModelSessions([...contexts.values()]),prefixCache:prefixCache.describe(),computationCache:memo.describe(),adaptiveComputationCache:adaptiveMemo.describe(),executionFeedback:describeNativeLanguageExecutionFeedback(model),resources:nativeResources.stats()};
    }
    if(op==="tokenize"){const {text,...options}=args;return {tokens:tokenizer.encode(text,options)};}
    if(op==="detokenize"){const {tokens,...options}=args;return {text:tokenizer.decode(tokens,options)};}
    if(op==="open")return save(createNativeLanguageModelSession(model));
    if(op==="prefix-cache")return args.clear?prefixCache.clear():prefixCache.describe();
    if(op==="computation-cache"){const cache=args.policy==="adaptive"?adaptiveMemo:memo;return args.clear?cache.clear():cache.describe();}
    if(op==="plan"){const {reuseComputations,...options}=args,request={...options,existingKVBytes:liveKV(),memo:selectMemo(reuseComputations)};return context===undefined?planNativeLanguageModelStep(model,request):lookup(context).plan(request);}
    const c=lookup(context);
    if(op==="step"){
      const {tokens,includeLogits,reuseComputations,...options}=args,result=c.step(tokens,{...options,memo:selectMemo(reuseComputations),...(options.memoryBudgetBytes===undefined?{}:{existingKVBytes:liveKV()})});
      const {data,...report}=result,last=data.subarray(data.length-model.config.vocabSize);
      return {context,...report,nextToken:last.some(Number.isNaN)?null:greedyNativeLanguageToken(last),
        ...(includeLogits?{logits:serializeNativeLanguageModelStep(result).data}:{})};
    }
    if(op==="fork")return save(c.fork(args));
    if(op==="truncate"){const {length,...options}=args;return {context,state:c.truncate(length,options)};}
    contexts.delete(context);return {context,released:true};
  },{stateful:true});
  register("gs_language_generate","Greedy text generation with exact common token prefix reuse in this resident model server.",
    {prompt:z.string(),maxNewTokens:z.number().int().nonnegative().optional(),stopTokens:z.array(token).optional(),...execution,memoryBudgetBytes,reusePrefix:z.boolean().optional(),reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()},
    ({prompt,reusePrefix=true,reuseComputations,...options})=>generateLlama2cText(model,tokenizer,prompt,{...options,memo:selectMemo(reuseComputations),
      ...(options.memoryBudgetBytes===undefined?(reusePrefix?{prefixCache}:{}):{externalKVBytes:liveKV()})}),{stateful:true});
  if(research)registerEvolutionTools(register,research);
  return finish({research});
}
export async function serveNativeLlama2c({checkpoint,tokenizerPath,weightFormat="fp32",groupSize,evolutionStore,catalog}){
  if(!tokenizerPath)throw Error("GS language model requires --tokenizer");
  const imported=importLlama2cCheckpoint(checkpoint,{weightFormat,...(groupSize===undefined?{}:{groupSize:Number(groupSize)})});
  const tokenizer=loadLlama2cTokenizer(tokenizerPath,imported.model.config.vocabSize),research=await openConfiguredEvolution({evolutionStore,catalog});
  return serveStdio(()=>createNativeLanguageModelMcpServer({...imported,tokenizer},{research}));
}
