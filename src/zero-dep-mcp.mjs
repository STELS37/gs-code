// Zero-dependency MCP (JSON-RPC 2.0 over stdio) server for GS Code.
// Uses ONLY Node.js built-ins (`node:*`) and our local `src/zero-dep-schema.mjs` + `src/native-unified.mjs`.
// Runs with 0 external npm dependencies (`node_modules` not required).
import {createInterface} from "node:readline";
import {chmodSync,mkdirSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import path from "node:path";
import {z} from "./zero-dep-schema.mjs";
import {
  diagnoseAnyNativeSource,
  summarizeAnyNativeSource,
  sliceNativeSource,
  verifyNativeProject
} from "./native-unified.mjs";
import {UnifiedProofCache} from "./native-unified-cache.mjs";
import {auditZeroDependencyElf,compileGsWithPureNativeElf} from "./migration-pure-gs-backend.mjs";
import {compileNativeLinuxHttp} from "./native-machine-linux-http.mjs";

const PROTOCOL_VERSION="2024-11-05";

export function createZeroDepMcpServer({
  name="gs-code-zero-dep",
  version="0.5.1-zero",
  proofCache=new UnifiedProofCache()
}={}){
  const tools=new Map();

  function registerTool(toolName,description,inputSchemaObj,handler){
    const schema=z.strictObject(inputSchemaObj);
    tools.set(toolName,{
      name:toolName,
      description,
      schema,
      inputSchema:schema.toJsonSchema(),
      handler
    });
  }

  registerTool(
    "gs_native_diagnose",
    "Zero-dependency unified GS Code diagnostics, verification, auto-fix, WP auto-repair, outlining, and slicing across all 7 sublanguages (pure, state, presentation, tensor, relations, physical, compose).",
    {
      source:z.string().min(1),
      preludeSources:z.array(z.string().min(1)).optional(),
      cursor:z.number().int().min(0).optional(),
      autoFix:z.boolean().optional(),
      verify:z.boolean().optional(),
      repair:z.boolean().optional(),
      allErrors:z.boolean().optional(),
      autoResolve:z.boolean().optional(),
      outline:z.boolean().optional(),
      sliceTargets:z.array(z.string().min(1)).min(1).optional(),
      sliceDepth:z.number().int().min(0).max(8).optional(),
      includeCallers:z.boolean().optional(),
      targetFile:z.string().min(1).optional(),
      cache:z.boolean().optional(),
      solver:z.enum(["auto","native","z3"]).optional()
    },
    async(req)=>{
      if(req.sliceTargets){
        return sliceNativeSource(req.source,req.sliceTargets,{
          depth:req.sliceDepth??1,
          includeCallers:req.includeCallers??true,
          preludeSources:req.preludeSources??[],
          autoResolve:req.autoResolve??false,
          targetFile:req.targetFile??null
        });
      }
      if(req.outline){
        return summarizeAnyNativeSource(req.source,{
          preludeSources:req.preludeSources??[],
          autoResolve:req.autoResolve??false,
          targetFile:req.targetFile??null
        });
      }
      return diagnoseAnyNativeSource(req.source,{...req,proofCache});
    }
  );

  registerTool(
    "gs_native_project_audit",
    "Zero-dependency batch project verification and outline compression audit across a directory or list of .gs files with semantic-hash proof caching.",
    {
      target:z.string().min(1),
      verify:z.boolean().optional(),
      cache:z.boolean().optional(),
      solver:z.enum(["auto","native","z3"]).optional(),
      maxFiles:z.number().int().min(1).max(2000).optional()
    },
    async(req)=>verifyNativeProject(req.target,{
      verify:req.verify??true,
      cache:req.cache??true,
      solver:req.solver??"native",
      maxFiles:req.maxFiles??500,
      proofCache
    })
  );

  registerTool(
    "gs_native_compile_elf",
    "Compile pure-GS source directly through the zero-libc, zero-Node.js, zero-Z3 gs-native-linux.elf compiler into a static x86-64 ELF64 binary with full PT_INTERP/PT_DYNAMIC audit.",
    {
      source:z.string().min(1),
      entry:z.string().min(1),
      outPath:z.string().min(1).optional()
    },
    async(req)=>{
      const res=compileGsWithPureNativeElf(req.source,req.entry);
      if(!res.ok)return res;
      const sha256=createHash("sha256").update(res.image).digest("hex");
      let outFile=null;
      if(req.outPath){
        outFile=path.resolve(req.outPath);
        mkdirSync(path.dirname(outFile),{recursive:true});
        writeFileSync(outFile,res.image);
        chmodSync(outFile,0o755);
      }
      return {
        ok:true,
        entry:req.entry,
        bytes:res.bytes,
        compileMs:res.compileMs,
        sha256,
        audit:res.audit,
        independentVerification:res.independentVerification,
        outFile
      };
    }
  );

  registerTool(
    "gs_native_compile_http_elf",
    "Compile a GS HTTP service handler into a standalone zero-libc, zero-Node.js x86-64 ELF64 HTTP/1.1 server (supporting persistent TCP listen, keep-alive, and SO_REUSEPORT multi-worker).",
    {
      source:z.string().min(1),
      entry:z.string().min(1),
      transport:z.enum(["listen","socket","stdio"]).optional(),
      host:z.string().min(1).optional(),
      port:z.number().int().min(1).max(65535).optional(),
      backlog:z.number().int().min(1).max(4096).optional(),
      keepAlive:z.boolean().optional(),
      reusePort:z.boolean().optional(),
      outPath:z.string().min(1).optional()
    },
    async(req)=>{
      const opts={};
      if(req.transport!==undefined)opts.transport=req.transport;
      if(req.host!==undefined)opts.host=req.host;
      if(req.port!==undefined)opts.port=req.port;
      if(req.backlog!==undefined)opts.backlog=req.backlog;
      if(req.keepAlive!==undefined)opts.keepAlive=req.keepAlive;
      if(req.reusePort!==undefined)opts.reusePort=req.reusePort;
      const t0=performance.now();
      const {image,manifest}=compileNativeLinuxHttp(req.source,req.entry,opts);
      const compileMs=Number((performance.now()-t0).toFixed(3));
      const audit=auditZeroDependencyElf(image);
      const sha256=createHash("sha256").update(image).digest("hex");
      let outFile=null;
      if(req.outPath){
        outFile=path.resolve(req.outPath);
        mkdirSync(path.dirname(outFile),{recursive:true});
        writeFileSync(outFile,image);
        chmodSync(outFile,0o755);
      }
      return {
        ok:audit.ok,
        entry:req.entry,
        bytes:image.length,
        compileMs,
        sha256,
        audit,
        manifest,
        outFile
      };
    }
  );

  registerTool(
    "gs_native_elf_audit",
    "Audit a Linux ELF64 binary directly in pure JS (no readelf/ldd) to verify zero-dependency static execution (ET_EXEC, x86-64, hasInterp: false, hasDynamic: false).",
    {
      path:z.string().min(1)
    },
    async(req)=>auditZeroDependencyElf(path.resolve(req.path))
  );

  async function handleJsonRpc(msg){
    if(!msg||typeof msg!=="object"||msg.jsonrpc!=="2.0"){
      return {jsonrpc:"2.0",id:msg?.id??null,error:{code:-32600,message:"Invalid Request"}};
    }
    const {id,method,params={}}=msg;
    const isNotification=typeof method==="string"&&method.startsWith("notifications/")||!Object.hasOwn(msg,"id");
    if(method==="notifications/initialized")return null;
    if(typeof method==="string"&&method.startsWith("notifications/"))return null;
    if(method==="ping")return isNotification?null:{jsonrpc:"2.0",id,result:{}};
    if(method==="initialize"){
      return {
        jsonrpc:"2.0",
        id,
        result:{
          protocolVersion:PROTOCOL_VERSION,
          capabilities:{tools:{}},
          serverInfo:{name,version}
        }
      };
    }
    if(method==="tools/list"){
      return {
        jsonrpc:"2.0",
        id,
        result:{
          tools:[...tools.values()].map(t=>({
            name:t.name,
            description:t.description,
            inputSchema:t.inputSchema
          }))
        }
      };
    }
    if(method==="tools/call"){
      const tool=tools.get(params?.name);
      if(!tool){
        return {jsonrpc:"2.0",id,error:{code:-32601,message:`Unknown tool: ${params?.name}`}};
      }
      try{
        const validated=tool.schema.parse(params?.arguments??{});
        const data=await tool.handler(validated);
        return {
          jsonrpc:"2.0",
          id,
          result:{
            content:[{type:"text",text:JSON.stringify(data)}],
            structuredContent:data
          }
        };
      }catch(error){
        return {
          jsonrpc:"2.0",
          id,
          result:{
            isError:true,
            content:[{type:"text",text:String(error?.message??error)}]
          }
        };
      }
    }
    return {jsonrpc:"2.0",id,error:{code:-32601,message:`Method not found: ${method}`}};
  }

  return {name,version,tools,handleJsonRpc,proofCache};
}

export function serveZeroDepStdio(server=createZeroDepMcpServer(),{input=process.stdin,output=process.stdout}={}){
  const rl=createInterface({input,crlfDelay:Infinity});
  rl.on("line",async(line)=>{
    const trimmed=line.trim();
    if(!trimmed)return;
    let parsed;
    try{parsed=JSON.parse(trimmed);}
    catch{
      output.write(JSON.stringify({jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}})+"\n");
      return;
    }
    try{
      const resp=await server.handleJsonRpc(parsed);
      if(resp!==null)output.write(JSON.stringify(resp)+"\n");
    }catch(error){
      const id=parsed&&Object.hasOwn(parsed,"id")?parsed.id:null;
      output.write(JSON.stringify({jsonrpc:"2.0",id,error:{code:-32603,message:String(error?.message??error)}})+"\n");
    }
  });
  return rl;
}

export class ZeroStdioServerTransport{
  constructor(input=process.stdin,output=process.stdout){
    this.input=input;
    this.output=output;
    this._rl=null;
  }
  close(){
    if(this._rl){this._rl.close();this._rl=null;}
    return Promise.resolve();
  }
}

export class ZeroMcpServer{
  constructor({name="gs-code-zero-dep",version="0.5.1-zero"}={},{instructions=""}={}){
    this.name=name;
    this.version=version;
    this.instructions=instructions;
    this.tools=new Map();
    this._transport=null;
    this.onclose=undefined;
    this.server=this;
  }
  registerTool(toolName,config,handler){
    const raw=config?.inputSchema;
    const inputSchema=raw&&typeof raw.toJsonSchema==="function"?raw.toJsonSchema():(raw&&typeof raw==="object"?raw:{type:"object"});
    const rawOut=config?.outputSchema;
    const outputSchema=rawOut&&typeof rawOut.toJsonSchema==="function"?rawOut.toJsonSchema():(rawOut&&typeof rawOut==="object"?rawOut:undefined);
    this.tools.set(toolName,{
      name:toolName,
      description:config?.description??"",
      schema:raw&&typeof raw.parse==="function"?raw:null,
      inputSchema,
      ...(outputSchema?{outputSchema}:{}),
      ...(config?.annotations?{annotations:config.annotations}:{}),
      handler
    });
  }
  async handleJsonRpc(msg){
    const {id=null,method,params}=msg??{};
    if(method==="notifications/initialized"||method==="initialized"||(typeof method==="string"&&method.startsWith("notifications/")))return null;
    if(method==="initialize"){
      const proto=typeof params?.protocolVersion==="string"&&params.protocolVersion.length>0?params.protocolVersion:PROTOCOL_VERSION;
      return {
        jsonrpc:"2.0",
        id,
        result:{
          protocolVersion:proto,
          capabilities:{tools:{}},
          serverInfo:{name:this.name,version:this.version},
          ...(this.instructions?{instructions:this.instructions}:{})
        }
      };
    }
    if(method==="ping")return {jsonrpc:"2.0",id,result:{}};
    if(method==="tools/list"){
      return {
        jsonrpc:"2.0",
        id,
        result:{tools:[...this.tools.values()].map(t=>({
          name:t.name,
          description:t.description,
          inputSchema:t.inputSchema,
          ...(t.outputSchema?{outputSchema:t.outputSchema}:{}),
          ...(t.annotations?{annotations:t.annotations}:{})
        }))}
      };
    }
    if(method==="tools/call"){
      const tool=this.tools.get(params?.name);
      if(!tool)return {jsonrpc:"2.0",id,error:{code:-32601,message:"Unknown tool: "+params?.name}};
      try{
        const rawArgs=params?.arguments??{};
        const args=tool.schema?tool.schema.parse(rawArgs):rawArgs;
        const result=await tool.handler(args);
        return {jsonrpc:"2.0",id,result};
      }catch(error){
        return {jsonrpc:"2.0",id,result:{isError:true,content:[{type:"text",text:String(error?.message??error)}]}};
      }
    }
    return {jsonrpc:"2.0",id,error:{code:-32601,message:"Method not found: "+method}};
  }
  async connect(transport){
    this._transport=transport;
    const rl=createInterface({input:transport.input,crlfDelay:Infinity});
    transport._rl=rl;
    rl.on("line",async(line)=>{
      const trimmed=line.trim();
      if(!trimmed)return;
      let parsed;
      try{parsed=JSON.parse(trimmed);}
      catch{
        transport.output.write(JSON.stringify({jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}})+"\n");
        return;
      }
      try{
        const resp=await this.handleJsonRpc(parsed);
        if(resp!==null)transport.output.write(JSON.stringify(resp)+"\n");
      }catch(error){
        const id=parsed&&Object.hasOwn(parsed,"id")?parsed.id:null;
        transport.output.write(JSON.stringify({jsonrpc:"2.0",id,error:{code:-32603,message:String(error?.message??error)}})+"\n");
      }
    });
  }
  async close(){
    if(this._transport)await this._transport.close();
    if(typeof this.onclose==="function")this.onclose();
  }
}

export function serveZeroDepCompatStdio(factory,{transport,onerror}={}){
  const server=typeof factory==="function"?factory():factory;
  const activeTransport=transport??new ZeroStdioServerTransport();
  let closed=false;
  const handle={
    server,
    transport:activeTransport,
    close:async()=>{
      if(closed)return;
      closed=true;
      await server.close();
    }
  };
  Promise.resolve(server.connect(activeTransport)).catch(err=>{
    if(onerror)onerror(err);
  });
  return handle;
}
