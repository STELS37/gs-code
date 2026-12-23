// Resident cache controls share the existing tensor MCP session and backend.
import {z} from "./zero-dep-schema.mjs";
import {createNativeTensorKVCache,describeNativeTensorKVCaches,serializeNativeTensorKVResult,nativeTensorKVCapabilities} from "./native-tensor-kv.mjs";
import {tensorBackendNames,isTensorLinearBackend} from "./native-tensor-backend.mjs";
const positive=z.number().int().positive(),revision=z.number().int().nonnegative().optional();
const element=z.union([z.number(),z.enum(["NaN","Infinity","+Infinity","-Infinity","-0"])]),dense=z.array(element);
const cache=z.string(),handle={cache,expectedRevision:revision};
const attention={maskMode:z.enum(["dense","prefix"]).optional(),queries:dense,queryHeads:positive.optional(),causal:z.boolean().optional(),offset:z.number().int().optional(),scale:element.optional(),backend:z.enum(tensorBackendNames.filter(b=>!isTensorLinearBackend(b))).optional()};
export function registerNativeTensorKVTools(register,{scope=""}={}){
  const caches=new Map();let serial=0;
  const find=id=>{const value=caches.get(id);if(!value)throw new Error("GS KV: unknown cache "+id);return value;};
  const save=value=>{const id="kv:"+(++serial);caches.set(id,value);return {cache:id,...value.describe()};};
  register("gs_tensor_kv","Manage resident KV pages, shared prefixes and atomic append-attention decode steps.",{
    request:z.discriminatedUnion("op",[
      z.strictObject({op:z.literal("create"),kvHeads:positive,keyWidth:positive,valueWidth:positive.optional(),pageTokens:positive.optional(),scope:z.string().optional()}),
      z.strictObject({op:z.literal("describe"),cache:cache.optional()}),
      z.strictObject({op:z.literal("append"),...handle,keys:dense,values:dense}),
      z.strictObject({op:z.literal("fork"),...handle}),
      z.strictObject({op:z.literal("truncate"),...handle,length:z.number().int().nonnegative()}),
      z.strictObject({op:z.literal("step"),...handle,keys:dense,values:dense,...attention}),
      z.strictObject({op:z.literal("release"),cache})
    ])
  },({request})=>{
    const {op,cache:id,...args}=request;
    if(op==="create")return save(createNativeTensorKVCache({...args,scope:args.scope??scope}));
    if(op==="describe"){
      if(id!==undefined)return {cache:id,...find(id).describe()};
      return {capabilities:nativeTensorKVCapabilities(),...describeNativeTensorKVCaches([...caches.values()]),handles:[...caches.keys()]};
    }
    const value=find(id);
    if(op==="append"){const {keys,values,...options}=args;return {cache:id,...value.append(keys,values,options)};}
    if(op==="fork")return save(value.fork(args));
    if(op==="truncate"){const {length,...options}=args;return {cache:id,...value.truncate(length,options)};}
    if(op==="step"){
      const {keys,values,queries,...options}=args,result=value.step(keys,values,queries,options);
      return {cache:id,state:result.cache,attention:serializeNativeTensorKVResult(result.attention)};
    }
    caches.delete(id);return {cache:id,released:true};
  },{stateful:true});
  register("gs_tensor_kv_attention","Evaluate causal or unmasked grouped-query attention directly against resident pages.",{...handle,...attention},({cache:id,queries,...options})=>
    serializeNativeTensorKVResult(find(id).attend(queries,options)));
}
