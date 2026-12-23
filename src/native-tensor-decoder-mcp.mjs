// Stateful model-level decoder tools in the existing tensor MCP session.
// Model handles own parameters; context handles own only their KV history.
import {z} from "./zero-dep-schema.mjs";
import {tensorBackendNames,isTensorLinearBackend} from "./native-tensor-backend.mjs";
import {compileNativeTensorDecoder,createNativeTensorDecoderSession,describeNativeTensorDecoderSessions,serializeNativeTensorDecoderStep,nativeTensorDecoderParameterShapes} from "./native-tensor-decoder.mjs";
const positive=z.number().int().positive(),revision=z.number().int().nonnegative().optional();
const config=z.strictObject({hiddenSize:positive,queryHeads:positive,kvHeads:positive.optional(),headWidth:positive.optional(),intermediateSize:positive,
  epsilon:z.number().positive().optional(),ropeTheta:z.number().positive().optional(),ropeLayout:z.enum(["split-half","interleaved"]).optional(),pageTokens:positive.optional(),qkNorm:z.boolean().optional()});
export function registerNativeTensorDecoderTools(register,{bindings,dense,selectMemo=()=>undefined}){
  const models=new Map(),contexts=new Map();let serial=0;
  const modelFor=id=>{const model=models.get(id);if(!model)throw Error("GS decoder: unknown model "+id);return model;};
  const contextFor=id=>{const context=contexts.get(id);if(!context)throw Error("GS decoder: unknown context "+id);return context;};
  const save=session=>{const context="decoder-context:"+(++serial);contexts.set(context,session);return {context,state:session.describe()};};
  const handle={context:z.string(),expectedRevision:revision};
  register("gs_tensor_decoder","Load resident Transformer weights, open independent contexts, and execute incremental hidden-state decode.",{request:z.discriminatedUnion("op",[
    z.strictObject({op:z.literal("shapes"),config}),
    z.strictObject({op:z.literal("load"),config,layers:z.array(bindings)}),
    z.strictObject({op:z.literal("open"),model:z.string()}),
    z.strictObject({op:z.literal("describe"),context:z.string().optional()}),
    z.strictObject({op:z.literal("step"),...handle,hidden:dense,backend:z.enum(tensorBackendNames).optional(),attentionBackend:z.enum(tensorBackendNames.filter(b=>!isTensorLinearBackend(b))).optional(),execution:z.enum(["prepared","prepared-host","prepared-resident","dynamic"]).optional(),reuseComputations:z.union([z.boolean(),z.literal("auto")]).optional()}),
    z.strictObject({op:z.literal("fork"),...handle}),
    z.strictObject({op:z.literal("truncate"),...handle,length:z.number().int().nonnegative()}),
    z.strictObject({op:z.literal("releaseContext"),context:z.string()}),
    z.strictObject({op:z.literal("releaseModel"),model:z.string()})
  ])},({request})=>{
    const {op,context,model,...args}=request;
    if(op==="shapes")return {shapes:nativeTensorDecoderParameterShapes(args.config)};
    if(op==="load"){
      const value=compileNativeTensorDecoder(args),id="decoder-model:"+(++serial);
      models.set(id,value);return {model:id,description:value};
    }
    if(op==="open")return save(createNativeTensorDecoderSession(modelFor(model)));
    if(op==="describe"){
      if(context!==undefined)return {context,state:contextFor(context).describe()};
      return {models:[...models].map(([id,m])=>({model:id,identity:m.identity,parameterBytes:m.parameterBytes})),
        contexts:[...contexts.keys()],sharing:describeNativeTensorDecoderSessions([...contexts.values()])};
    }
    if(op==="releaseModel"){modelFor(model);models.delete(model);return {model,released:true};}
    const session=contextFor(context);
    if(op==="step"){const {hidden,reuseComputations,...options}=args;return {context,...serializeNativeTensorDecoderStep(session.step(hidden,{...options,memo:selectMemo(reuseComputations)}))};}
    if(op==="fork")return save(session.fork(args));
    if(op==="truncate"){const {length,...options}=args;return {context,state:session.truncate(length,options)};}
    contexts.delete(context);return {context,released:true};
  },{stateful:true});
}
