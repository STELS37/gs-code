// A preloaded language model is shared by all contexts in this MCP process.
// Adapters resolve local files at server startup; tools operate on token IDs
// and model handles rather than retransmitting weight arrays.
import {readFileSync} from "node:fs";
import {z} from "./zero-dep-schema.mjs";
import {serveZeroDepCompatStdio as serveStdio} from "./zero-dep-mcp.mjs";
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
    z.strictObject({op:z.literal("prefix-cache"),clear:z.boolean().optional()}),
    z.strictObject({op:z.literal("computation-cache"),clear:z.boolean().optional(),policy:z.enum(["eager","adaptive"]).optional()}),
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
      ...(options.memoryBudgetBytes===undefined?(reusePrefix?{prefixCache}:{}):{prefixCache,reusePrefix,retainedContexts:[...contexts.values()]})}),{stateful:true});
  if(research)registerEvolutionTools(register,research);
  return finish({research});
}
export async function serveNativeLlama2c({checkpoint,tokenizerPath,weightFormat="fp32",groupSize,evolutionStore,catalog}){
  if(!tokenizerPath)throw Error("GS language model requires --tokenizer");
  const imported=importLlama2cCheckpoint(checkpoint,{weightFormat,...(groupSize===undefined?{}:{groupSize:Number(groupSize)})});
  const tokenizer=loadLlama2cTokenizer(tokenizerPath,imported.model.config.vocabSize),research=await openConfiguredEvolution({evolutionStore,catalog});
  return serveStdio(()=>createNativeLanguageModelMcpServer({...imported,tokenizer},{research}));
}

// GGUF hybrid models use the same language tools and transport. Token
// IDs are explicit until a native tokenizer for this architecture is bound.
export function createNativeGGUFLanguageMcpServer(model,{dispatchOptions,research,dispatcher:shared}={}){
  const dispatcher=shared??model.createDispatcher(dispatchOptions),geometry=model.describe(),vocabSize=geometry.wide.vocabSize,
    {register,finish}=createGuidedMcpServer({name:"gs-code-native-gguf-language-model",version,mode:"language-gguf",
      instructions:"One resident GGUF model executes independent token contexts through a shared dynamic batch queue. Use tokenizer IDs for this model. Concurrent compatible requests share causal computation and canonical state nodes; independent logical contexts retain their own revisions."});
  const contexts=new Map(),connection=new AbortController();let serial=0;
  const lookup=id=>{const s=contexts.get(id);if(!s)throw Error("GS language model: unknown context "+id);return s;};
  const save=s=>{const context="language-context:"+(++serial);contexts.set(context,s);return {context,state:s.describe()};};
  const route={backend:z.enum(tensorBackendNames).optional(),groupTokens:z.boolean().optional(),tileColumns:z.number().int().positive().optional(),
    reuseTransitions:z.boolean().optional()},
    handle={context:z.string(),expectedRevision:revision};
  register("gs_language_model","Inspect the shared GGUF dispatcher and manage independent incremental token contexts.",{request:z.discriminatedUnion("op",[
    z.strictObject({op:z.literal("describe"),context:z.string().optional()}),
    z.strictObject({op:z.literal("dispatch")}),
    z.strictObject({op:z.literal("prefix-cache"),clear:z.boolean().optional()}),
    z.strictObject({op:z.literal("open")}),
    z.strictObject({op:z.literal("step"),...handle,tokens:z.array(token).min(1),...route,logits:z.enum(["last","all"]).optional(),includeLogits:z.boolean().optional()}),
    z.strictObject({op:z.literal("fork"),...handle}),
    z.strictObject({op:z.literal("release"),context:z.string()})
  ])},async({request})=>{
    const {op,context,...args}=request;
    if(op==="dispatch")return dispatcher.describe();
    if(op==="prefix-cache")return args.clear?model.clearPrefixCache():model.describePrefixCache();
    if(op==="describe")return context===undefined?{model:model.describe(),contexts:[...contexts.keys()],
      dispatch:dispatcher.describe(),resources:nativeResources.stats(),tokenizer:{mode:"explicit-token-ids",vocabSize}}:{context,state:lookup(context).describe()};
    if(op==="open")return save(dispatcher.open());
    const session=lookup(context);
    if(op==="step"){
      const {tokens,includeLogits,...options}=args,r=await dispatcher.step(session,tokens,{...options,signal:connection.signal}),{data,...report}=r;
      return {context,...report,nextToken:greedyNativeLanguageToken(data.subarray(data.length-vocabSize)),
        ...(includeLogits?{logits:[...data]}:{})};
    }
    if(op==="fork")return save(dispatcher.fork(session,args));
    dispatcher.release(session);contexts.delete(context);return {context,released:true};
  },{stateful:true});
  register("gs_language_generate","Generate from model token IDs. Simultaneous compatible requests share the model's dynamic execution waves.",
    {promptTokens:z.array(token).min(1),maxNewTokens:z.number().int().nonnegative().optional(),stopTokens:z.array(token).optional(),reusePrefix:z.boolean().optional(),...route},
    ({promptTokens,...options})=>dispatcher.generate(promptTokens,{...options,signal:connection.signal}),{stateful:true});
  if(research)registerEvolutionTools(register,research);
  const server=finish({research}),previous=server.server.onclose;
  server.server.onclose=()=>{
    connection.abort();
    if(!dispatcher.describe().closed)for(const s of contexts.values())dispatcher.release(s);
    contexts.clear();if(!shared)dispatcher.close();previous?.();
  };
  return server;
}
export async function openSharedGGUFLanguage(model,{socket,dispatchOptions,research}={}){
  const {listenSharedMcpEndpoint}=await import("./shared-mcp.mjs"),dispatcher=model.createDispatcher(dispatchOptions);
  try{
    const endpoint=await listenSharedMcpEndpoint({socket,factory:()=>createNativeGGUFLanguageMcpServer(model,{dispatcher,research})});
    let closed;
    return Object.freeze({address:endpoint.address,connections:endpoint.connections,describe:dispatcher.describe,
      close:()=>closed??=(async()=>{dispatcher.close();await endpoint.close();})()});
  }catch(error){dispatcher.close();throw error;}
}
export async function serveNativeGGUFLanguage({checkpoint,capacityBytes,resourceBudgetBytes,evolutionStore,catalog,socket,...dispatchOptions}){
  const {openNativeGGUFQwen4}=await import("./native-tensor-qwen4.mjs");
  const previous=nativeResources.budget(),local=capacityBytes===undefined?(resourceBudgetBytes===undefined?undefined:Number(resourceBudgetBytes)):Number(capacityBytes),
    budget=resourceBudgetBytes===undefined?(local===undefined?previous:previous+local):Number(resourceBudgetBytes);
  let model;
  try{
    nativeResources.setBudget(budget);
    model=openNativeGGUFQwen4(checkpoint,{capacityBytes:local,evolutionStore});
    const research=await openConfiguredEvolution({evolutionStore,catalog}),
      options=Object.fromEntries(Object.entries(dispatchOptions).map(([k,v])=>[k,Number(v)]));
    if(socket!==undefined){
      const {serveSharedMcpOwner}=await import("./shared-mcp.mjs"),endpoint=await openSharedGGUFLanguage(model,{socket,dispatchOptions:options,research});
      const owner={close:async()=>{try{await endpoint.close();}finally{await model.close();nativeResources.setBudget(previous);}}};
      serveSharedMcpOwner(owner,"GS Code shared GGUF ready: "+endpoint.address);return owner;
    }
    const dispatcher=model.createDispatcher(options);
    const transport=serveStdio(()=>createNativeGGUFLanguageMcpServer(model,{dispatcher,research}));
    process.stdin.once("end",()=>{dispatcher.close();void model.close();nativeResources.setBudget(previous);});
    return transport;
  }catch(error){await model?.close();nativeResources.setBudget(previous);throw error;}
}
