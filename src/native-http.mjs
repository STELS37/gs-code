// HTTP is a thin standard-library adapter over the compiled application.
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {createNativeApplication,classifyNativeApplicationError,NativeApplicationRequestError} from "./native-application.mjs";

const assets={
  "/":{type:"text/html; charset=utf-8",body:readFileSync(new URL("native-app-ui.html",import.meta.url))},
  "/app.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-app-ui.mjs",import.meta.url))},
  "/native-persistent-sequence.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-persistent-sequence.mjs",import.meta.url))},
  "/native-sequence-delta.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-sequence-delta.mjs",import.meta.url))},
  "/native-values.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-values.mjs",import.meta.url))},
  "/native-semantics.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-semantics.mjs",import.meta.url))},
  "/generated/native-semantics.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-semantics.mjs",import.meta.url))},
  "/native-viewport.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-viewport.mjs",import.meta.url))},
  "/native-keyed-presentation.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-keyed-presentation.mjs",import.meta.url))},
  "/native-application-demand.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-application-demand.mjs",import.meta.url))},
  "/native-chunk-membership.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-chunk-membership.mjs",import.meta.url))},
  "/generated/native-state-directory.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-state-directory.mjs",import.meta.url))},
  "/native-value-equality.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-value-equality.mjs",import.meta.url))},
  "/app-client.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-app-client.mjs",import.meta.url))},
  "/native-visual-composition.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-visual-composition.mjs",import.meta.url))},
  "/generated/native-linear.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-linear.mjs",import.meta.url))},
  "/native-layout.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-layout.mjs",import.meta.url))},
  "/generated/native-layout.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-layout.mjs",import.meta.url))},
  "/native-vector.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-vector.mjs",import.meta.url))},
  "/generated/native-vector.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-vector.mjs",import.meta.url))},
  "/native-motion.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-motion.mjs",import.meta.url))},
  "/generated/native-motion.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-motion.mjs",import.meta.url))},
  "/native-affine.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-affine.mjs",import.meta.url))},
  "/generated/native-affine.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-affine.mjs",import.meta.url))},
  "/native-raster-scene.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-raster-scene.mjs",import.meta.url))},
  "/native-raster.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-raster.mjs",import.meta.url))},
  "/native-raster-pixels.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-raster-pixels.mjs",import.meta.url))},
  "/generated/native-raster-pixels.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-raster-pixels.mjs",import.meta.url))},

  "/native-raster-geometry.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-raster-geometry.mjs",import.meta.url))},
  "/generated/native-raster-geometry.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-raster-geometry.mjs",import.meta.url))},
  "/native-resources.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-resources.mjs",import.meta.url))},
  "/native-path.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-path.mjs",import.meta.url))},
  "/generated/native-path.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-path.mjs",import.meta.url))},
  "/native-curve.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-curve.mjs",import.meta.url))},
  "/generated/native-curve.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-curve.mjs",import.meta.url))},
  "/native-raster-resolution.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-raster-resolution.mjs",import.meta.url))},
  "/generated/native-raster.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-raster.mjs",import.meta.url))},
  "/native-material.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-material.mjs",import.meta.url))},
  "/generated/native-material.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-material.mjs",import.meta.url))}
};
const defaultMaxBytes=1024*1024;
function localListener(address){
  return typeof address==="string"||address?.address==="::1"||
    /^127\./.test(address?.address??"")||/^::ffff:127\./.test(address?.address??"");
}
function localHosts(address){
  const host=address.address.includes(":")?"["+address.address+"]":address.address;
  const suffix=address.port===80?"":":"+address.port;
  return [host+suffix,"localhost"+suffix,
    ...(address.address.startsWith("::ffff:")?[address.address.slice(7)+suffix]:[])];
}
function send(res,status,type,body,headers={}){
  const bytes=Buffer.isBuffer(body)?body:Buffer.from(body);
  res.writeHead(status,{"Content-Type":type,"Content-Length":bytes.length,
    "Cache-Control":"no-store","X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":type.startsWith("text/html")?
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'":
      "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
    ...headers});
  res.end(bytes);
}
const json=(res,status,value,headers)=>send(res,status,"application/json; charset=utf-8",JSON.stringify(value),headers);
async function body(req,maxBytes){
  if(!/^application\/json(?:\s*;.*)?$/i.test(req.headers["content-type"]??""))
    throw new NativeApplicationRequestError("invalid-request","Expected application/json");
  const oversized=()=>new NativeApplicationRequestError("request-too-large","Request body too large");
  if(Number(req.headers["content-length"])>maxBytes)throw oversized();
  const chunks=[];let length=0;
  // Do not wait for an arbitrary remainder once the application's resource
  // envelope is exceeded; leave the socket alive for the final HTTP response.
  for await(const chunk of req.iterator({destroyOnReturn:false})){
    length+=chunk.length;if(length>maxBytes){req.pause();throw oversized();}
    chunks.push(chunk);
  }
  try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}
  catch{throw new NativeApplicationRequestError("invalid-request","Invalid JSON body");}
}
export async function createNativeHttpServer(options){
  const maxBytes=options.maxRequestBytes??defaultMaxBytes;
  if(!Number.isSafeInteger(maxBytes)||maxBytes<1)throw new Error("Invalid application request capacity");
  const origin=options.origin;
  if(origin!==undefined&&(typeof origin!=="string"||new URL(origin).origin!==origin||!/^https?:/.test(origin)))
    throw new Error("Expected an exact application origin");
  const app=options.versioned===true?
    await (await import("./native-application-host.mjs")).createNativeApplicationHost(options):
    await createNativeApplication(options);
  let clients,resolvePrincipal;
  try{
    if(options.access!==undefined){
      const access=options.access;
      if(!access||typeof access.resolvePrincipal!=="function"||!access.grants||
        typeof access.grants!=="object"||Array.isArray(access.grants))throw new Error("Invalid application authority binding");
      clients=new Map(Object.entries(access.grants).map(([name,grant])=>[name,app.bindAuthority(grant)]));
      resolvePrincipal=access.resolvePrincipal;
    }
  }catch(error){app.close();throw error;}
  const server=createServer(async(req,res)=>{
    try{
      const target=req.url??"";
      // The local application endpoint must not be reached via a rebound DNS
      // hostname. Other deployment adapters can provide their own host policy.
      const address=server.address();
      if(address&&typeof address!=="string"&&localListener(address)&&!localHosts(address).includes(req.headers.host))
        return json(res,421,{code:"host-mismatch",message:"Host does not match local application"});
      if(req.method==="GET"&&Object.hasOwn(assets,target)){
        const a=assets[target];return send(res,200,a.type,a.body);
      }
      let client=app;
      if(target.startsWith("/api/")){
        if(clients){
          // Only the host-owned authentication adapter chooses a principal.
          // No request envelope can supply or expand an authority grant.
          client=clients.get(await resolvePrincipal(req));
          if(!client)return json(res,401,{code:"authentication-required",message:"Application identity required"});
        }else if(options.publicAccess!==true&&!localListener(address)){
          return json(res,401,{code:"authentication-required",message:"Application identity required"});
        }
      }
      if(req.method==="GET"&&target==="/api/contract")return json(res,200,client.access?{...client.contract,access:client.access}:client.contract);
      if(req.method==="GET"&&target==="/api/state")return json(res,200,client.snapshot());
      if(req.method==="GET"&&target==="/api/proof")return client.proof===undefined?
        json(res,403,{code:"access-denied",message:"Observation is outside the supplied authority"}):json(res,200,client.proof);
      if(req.method==="POST"&&(target==="/api/preview"||target==="/api/apply"||target==="/api/demand")){
        // Same-origin browser access; no cross-origin mutation or CORS grants.
        if(req.headers.origin!==undefined&&req.headers.origin!==(origin??"http://"+req.headers.host))
          return json(res,403,{code:"origin-mismatch",message:"Origin does not match application"});
        const request=await body(req,maxBytes);
        const result=target==="/api/demand"?client.demand(request):client.invoke(target.slice(5),request);
        return json(res,result.status==="rejected"?422:200,result);
      }
      if(Object.hasOwn(assets,target)||["/api/contract","/api/state","/api/proof","/api/preview","/api/apply","/api/demand"].includes(target))
        return json(res,405,{code:"method-not-allowed",message:"Method not allowed"},{Allow:target==="/api/preview"||target==="/api/apply"||target==="/api/demand"?"POST":"GET"});
      return json(res,404,{code:"not-found",message:"Unknown application endpoint"});
    }catch(error){
      const {status,...detail}=classifyNativeApplicationError(error);
      if(status===500)options.onError?.(error);
      if(!res.headersSent&&!res.destroyed)json(res,status,detail,status===413?{Connection:"close"}:undefined);
      else res.destroy();
    }
  });
  server.on("close",()=>app.close());
  return {server,get contract(){return app.contract;},storageMetrics:()=>app.storageMetrics(),
    ...(options.versioned===true?{upgrade:(model,configuration)=>app.upgrade(model,configuration),version:()=>app.version()}:{}),
    close:()=>new Promise((resolve,reject)=>{
    if(!server.listening){app.close();resolve();return;}
    server.close(error=>error?reject(error):resolve());
  })};
}
