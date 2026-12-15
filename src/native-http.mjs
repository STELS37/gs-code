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
  "/generated/native-semantics.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-semantics.mjs",import.meta.url))},
  "/native-viewport.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-viewport.mjs",import.meta.url))},
  "/native-keyed-presentation.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-keyed-presentation.mjs",import.meta.url))},
  "/native-application-demand.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-application-demand.mjs",import.meta.url))},
  "/native-chunk-membership.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-chunk-membership.mjs",import.meta.url))},
  "/generated/native-state-directory.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-state-directory.mjs",import.meta.url))},
  "/native-value-equality.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-value-equality.mjs",import.meta.url))},
  "/app-client.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-app-client.mjs",import.meta.url))},
  "/native-visual-composition.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-visual-composition.mjs",import.meta.url))},
  "/generated/native-linear.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-linear.mjs",import.meta.url))},
  "/native-layout.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-layout.mjs",import.meta.url))},
  "/generated/native-layout.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-layout.mjs",import.meta.url))},
  "/native-vector.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-vector.mjs",import.meta.url))},
  "/generated/native-vector.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-vector.mjs",import.meta.url))},
  "/native-motion.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-motion.mjs",import.meta.url))},
  "/generated/native-motion.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-motion.mjs",import.meta.url))},
  "/native-affine.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-affine.mjs",import.meta.url))},
  "/generated/native-affine.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-affine.mjs",import.meta.url))},
  "/native-raster-scene.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-raster-scene.mjs",import.meta.url))},
  "/native-raster.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-raster.mjs",import.meta.url))},
  "/native-raster-pixels.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-raster-pixels.mjs",import.meta.url))},
  "/generated/native-raster-pixels.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-raster-pixels.mjs",import.meta.url))},
  "/native-resources.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-resources.mjs",import.meta.url))},
  "/native-path.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-path.mjs",import.meta.url))},
  "/generated/native-path.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-path.mjs",import.meta.url))},
  "/native-curve.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-curve.mjs",import.meta.url))},
  "/generated/native-curve.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-curve.mjs",import.meta.url))},
  "/native-raster-resolution.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-raster-resolution.mjs",import.meta.url))},
  "/generated/native-raster.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-raster.mjs",import.meta.url))},
  "/native-material.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-material.mjs",import.meta.url))},
  "/generated/native-material.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("generated/native-material.mjs",import.meta.url))}
};
const maxBytes=1024*1024;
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
async function body(req){
  if(!/^application\/json(?:\s*;.*)?$/i.test(req.headers["content-type"]??""))
    throw new NativeApplicationRequestError("invalid-request","Expected application/json");
  const chunks=[];let length=0;
  for await(const chunk of req){length+=chunk.length;if(length<=maxBytes)chunks.push(chunk);}
  if(length>maxBytes)throw new NativeApplicationRequestError("invalid-request","Request body too large");
  try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}
  catch{throw new NativeApplicationRequestError("invalid-request","Invalid JSON body");}
}
export async function createNativeHttpServer(options){
  const app=await createNativeApplication(options);
  const server=createServer(async(req,res)=>{
    try{
      const target=req.url??"";
      // The local application endpoint must not be reached via a rebound DNS
      // hostname. Other deployment adapters can provide their own host policy.
      const address=server.address();
      if(address?.address==="127.0.0.1"){
        const suffix=address.port===80?"":":"+address.port;
        if(!["127.0.0.1"+suffix,"localhost"+suffix].includes(req.headers.host))
          return json(res,421,{code:"host-mismatch",message:"Host does not match local application"});
      }
      if(req.method==="GET"&&Object.hasOwn(assets,target)){
        const a=assets[target];return send(res,200,a.type,a.body);
      }
      if(req.method==="GET"&&target==="/api/contract")return json(res,200,app.contract);
      if(req.method==="GET"&&target==="/api/state")return json(res,200,app.snapshot());
      if(req.method==="GET"&&target==="/api/proof")return json(res,200,app.proof);
      if(req.method==="POST"&&(target==="/api/preview"||target==="/api/apply"||target==="/api/demand")){
        // Same-origin browser access; no cross-origin mutation or CORS grants.
        if(req.headers.origin!==undefined&&req.headers.origin!=="http://"+req.headers.host)
          return json(res,403,{code:"origin-mismatch",message:"Origin does not match application"});
        const request=await body(req);
        const result=target==="/api/demand"?app.demand(request):app.invoke(target.slice(5),request);
        return json(res,result.status==="rejected"?422:200,result);
      }
      if(Object.hasOwn(assets,target)||["/api/contract","/api/state","/api/proof","/api/preview","/api/apply","/api/demand"].includes(target))
        return json(res,405,{code:"method-not-allowed",message:"Method not allowed"},{Allow:target==="/api/preview"||target==="/api/apply"||target==="/api/demand"?"POST":"GET"});
      return json(res,404,{code:"not-found",message:"Unknown application endpoint"});
    }catch(error){
      const {status,...detail}=classifyNativeApplicationError(error);
      if(status===500)options.onError?.(error);
      if(!res.headersSent&&!res.destroyed)json(res,status,detail);
      else res.destroy();
    }
  });
  server.on("close",()=>app.close());
  return {server,contract:app.contract,storageMetrics:app.storageMetrics,close:()=>new Promise((resolve,reject)=>{
    if(!server.listening){app.close();resolve();return;}
    server.close(error=>error?reject(error):resolve());
  })};
}
