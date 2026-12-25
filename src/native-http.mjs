import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createNativeApplication, classifyNativeApplicationError, NativeApplicationRequestError, createNativeApplicationDemand } from './native-application.mjs';
import { admitNativeWireValue, applyNativeValueDelta, nativeRecursiveDeltaType } from './native-sequence-demand.mjs';
import { nativeSequenceElementType, nativeRecordFields, nativeChoiceCases, nativeCaseType, nativeCollectionLength, nativeCollectionAt, nativeCollectionValues, encodeNativeValue } from './native-values.mjs';
import { isNativeSequence, isNativePersistentSequence, knownNativeSequence, nativeSequenceCommonEdge } from './native-persistent-sequence.mjs';

// HTTP is a thin standard-library adapter over the compiled application.

const assets={
  "/":{type:"text/html; charset=utf-8",body:readFileSync(new URL("native-app-ui.html",import.meta.url))},
  "/app.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-app-ui.mjs",import.meta.url))},
  "/native-persistent-sequence.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-persistent-sequence.mjs",import.meta.url))},
  "/native-sequence-demand.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-sequence-delta.mjs",import.meta.url))},
  "/native-values.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-values.mjs",import.meta.url))},
  "/native-semantics.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-semantics.mjs",import.meta.url))},
  "/generated/native-semantics.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("../scripts/legacy-archive/generated/native-semantics.mjs",import.meta.url))},
  "/native-viewport.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-viewport.mjs",import.meta.url))},
  "/native-keyed-presentation.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-keyed-presentation.mjs",import.meta.url))},
  "/native-application-demand.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-application-demand.mjs",import.meta.url))},
  "/native-sequence-demand.mjs":{type:"text/javascript; charset=utf-8",body:readFileSync(new URL("native-chunk-membership.mjs",import.meta.url))},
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
    await (await import("./native-application.mjs")).createNativeApplicationHost(options):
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

// --- Merged from src/native-http.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// The application replica is portable JavaScript, with no DOM, network or Node
// dependency. Desktop, mobile and browser renderers consume the same updates.
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const own=(x,k)=>Object.hasOwn(x,k);
const fail=m=>{throw new Error("GS application replica: "+m);};
const fingerprint=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export function createNativeAppReplica(contract,initial,{demand=()=>[],presentationDemand=false,windowedCollections=false}={}){
  const presentation=nativePresentationDemandPlan(contract),plan=presentationDemand?presentation:undefined;
  const definitions=plan?.fields??{state:new Map(contract.fields.map(f=>[f.name,f.type])),view:new Map(contract.views.map(v=>[v.name,v.type]))};
  const index=new Map(contract.presentation.bindings.map(b=>[b.binding,b.targets.filter(t=>!(t.slot==="items"&&plan?.remote.has(t.id)))]));
  const repeats=nativeRepeatNodes(contract.presentation);
  let head;
  const residentWindows=windowedCollections&&!presentationDemand?createNativeApplicationDemand(contract,binding=>{
    const [scope,key]=binding.split(".");return head[scope]?.get(key);
  },fail):undefined;
  const wireCache=new WeakMap(),work={materializedCollections:0,materializedCells:0,patchedSequenceCells:0,allocatedLeafCells:0,flatCopiedCells:0};
  // Materialize only an actually requested wire value. Cached immutable
  // descendants preserve the public ABI and identity of unchanged records.
  function wire(type,value){
    if(value===undefined)return;
    if(type==="int")return value.toString();
    if(value===null||typeof value!=="object")return value;
    const cached=wireCache.get(value);if(cached!==undefined)return cached;
    const element=nativeSequenceElementType(type),fields=nativeRecordFields(type);
    let result;
    if(element){
      work.materializedCollections++;work.materializedCells+=nativeCollectionLength(value);
      result=element==="int"?Object.freeze(encodeNativeValue(value)):Object.freeze(Array.from(nativeCollectionValues(value),v=>wire(element,v)));
    }else if(fields)result=Object.freeze(Object.fromEntries(fields.map(f=>[f.name,wire(f.type,value[f.name])])));
    else if(nativeChoiceCases(type))result=Object.freeze({tag:value.tag,value:wire(nativeCaseType(type,value.tag),value.value)});
    else fail("invalid retained type");
    wireCache.set(value,result);return result;
  }
  function read(binding,path=[]){
    const item=nativeItemValue(binding);if(item!==undefined)return path.length?undefined:item;
    const dot=binding.indexOf("."),scope=binding.slice(0,dot),key=binding.slice(dot+1);
    let value=head[scope]?.get(key),type=definitions[scope]?.get(key);
    if(!Array.isArray(path))fail("invalid value path");
    for(const part of path){
      if(value===undefined)return;
      const element=nativeSequenceElementType(type),fields=nativeRecordFields(type);
      if(element&&Number.isSafeInteger(part)&&part>=0&&part<nativeCollectionLength(value)){
        value=nativeCollectionAt(value,part);type=element;
      }else if(fields&&typeof part==="string"&&fields.some(f=>f.name===part)){
        value=value[part];type=fields.find(f=>f.name===part).type;
      }else if(nativeChoiceCases(type)&&part==="value"){
        type=nativeCaseType(type,value.tag);value=value.value;
      }else if(nativeChoiceCases(type)&&part==="tag"){
        type="text";value=value.tag;
      }else return;
    }
    return wire(type,value);
  }
  function values(scope,input,full){
    if(!object(input))fail("invalid "+scope+" values");
    const expected=definitions[scope],keys=Object.keys(input);
    if(full&&(keys.length!==expected.size||[...expected.keys()].some(key=>!own(input,key))))fail("incomplete "+scope+" values");
    const admitted=new Map();
    for(const key of keys){
      if(!expected.has(key))fail("invalid "+scope+" value "+key);
      admitted.set(key,admitNativeWireValue(expected.get(key),input[key],()=>fail("invalid "+scope+" value "+key)));
    }
    return admitted;
  }
  function identity(value){
    if(!object(value)||value.contractHash!==contract.contractHash||value.modelHash!==contract.modelHash||
      !Number.isSafeInteger(value.revision)||value.revision<0||!fingerprint(value.stateHash))fail("snapshot identity mismatch");
  }
  function changes(patch){
    const updates=[];
    const retained=new Map();
    function keys(id){
      if(!retained.has(id)){
        const spec=repeats.get(id),[scope,key]=spec.binding.split(".");
        const old=head?.[scope].get(key)??[],next=patch[scope].get(key);
        if(plan?.remote.has(id)||residentWindows&&presentation.remote.has(id))retained.set(id,demand(id));
        else if(spec.viewport){
          const mounted=demand(id);
          // A global slot update with unchanged membership is bounded by
          // mounted demand, not by the length of the domain sequence.
          if(next===undefined||nativeEqual(old,next))retained.set(id,mounted);
          else{
            const membership=new Set(wire("ints",next));
            retained.set(id,mounted.filter(k=>membership.has(k)));
          }
        }else{
          const membership=new Set(nativeCollectionKeys(wire("ints",next??old)));
          retained.set(id,nativeCollectionKeys(wire("ints",old)).filter(k=>membership.has(k)));
        }
      }
      return retained.get(id);
    }
    for(const scope of ["state","view"]){
      const old=head?.[scope];
      for(const [key,value] of patch[scope]){
        if(old&&nativeEqual(old.get(key),value))continue;
        for(const {repeat,...target} of index.get(scope+"."+key)??[]){
          if(target.slot==="items"&&residentWindows&&presentation.remote.has(target.id))
            updates.push({...target,windowed:true});
          else if(repeat)for(const occurrence of keys(repeat))updates.push({...target,id:nativeOccurrenceId(target.id,occurrence),value:wire(definitions[scope].get(key),value)});
          else updates.push({...target,value:wire(definitions[scope].get(key),value)});
        }
      }
    }
    return updates;
  }
  function replace(snapshot){
    identity(snapshot);
    const state=values("state",snapshot.state,true),view=values("view",snapshot.views??{},true);
    const updates=changes({state,view});
    head={revision:snapshot.revision,stateHash:snapshot.stateHash,state,view};return updates;
  }
  replace(initial);
  return Object.freeze({
    revision:()=>head.revision,
    identity:()=>({contractHash:contract.contractHash,expectedRevision:head.revision,expectedStateHash:head.stateHash}),
    value:read,
    storageMetrics:()=>({...work}),
    collectionWindow(request){
      if(!residentWindows)fail("resident collection windows not enabled");
      residentWindows.validateWindows([request]);
      return residentWindows.snapshot({contractHash:contract.contractHash,modelHash:contract.modelHash,
        revision:head.revision,stateHash:head.stateHash},{windows:[request]}).windows[0];
    },
    replace,
    previewPatch(state,view={}){
      return changes({state:values("state",state,false),view:values("view",view,false)});
    },
    applyDelta(body){
      identity(body);
      if(body.status!=="applied"||body.baseRevision!==head.revision||body.baseStateHash!==head.stateHash||
        body.revision!==head.revision+1||!object(body.delta))fail("delta base mismatch");
      // Validate the entire patch before publishing any part of it.
      const state=values("state",body.delta.state,false),view=values("view",body.delta.views,false);
      if(own(body.delta,"sequences")){
        const sequences=body.delta.sequences;
        if(!contract.transaction.sequenceDelta||!object(sequences)||Object.keys(sequences).length!==2||
          !object(sequences.state)||!object(sequences.views))fail("invalid sequence delta envelope");
        for(const [scope,full,edits] of [["state",state,sequences.state],["view",view,sequences.views]]){
          for(const [key,edit] of Object.entries(edits)){
            const type=definitions[scope].get(key);
            if(full.has(key)||!nativeSequenceElementType(type))fail("invalid sequence delta target "+key);
            full.set(key,applyNativeValueDelta(head[scope].get(key),{splice:edit},type,{typed:true,metrics:work}));
          }
        }
      }
      if(own(body.delta,"values")){
        const edits=body.delta.values;
        if(!contract.transaction.valueDelta||!object(edits)||Object.keys(edits).length!==2||
          !object(edits.state)||!object(edits.views))fail("invalid recursive delta envelope");
        for(const [scope,full,changes] of [["state",state,edits.state],["view",view,edits.views]]){
          for(const [key,patch] of Object.entries(changes)){
            const type=definitions[scope].get(key);
            if(full.has(key)||!nativeRecursiveDeltaType(type))fail("invalid recursive delta target "+key);
            full.set(key,applyNativeValueDelta(head[scope].get(key),patch,type,{typed:true,metrics:work}));
          }
        }
      }
      const updates=changes({state,view});
      // Commit only changed entries after validating both patches; a sparse
      // update does not copy the entire client state or presentation tree.
      for(const [key,value] of state)head.state.set(key,value);
      for(const [key,value] of view)head.view.set(key,value);
      head.revision=body.revision;head.stateHash=body.stateHash;
      return updates;
    },
    request(operation,args,mode){
      return {contractHash:contract.contractHash,expectedRevision:head.revision,expectedStateHash:head.stateHash,
        operation,arguments:args,...(mode==="apply"?{response:contract.transaction.valueDelta?"value-delta":contract.transaction.sequenceDelta?"sequence-delta":"delta"}:{})};
    }
  });
}

// --- merged from src/native-value-equality.mjs (R10) ---
// Exact value equality shared by typed native values and their wire encoding.
export const nativeFlatEqual=function nativeEqual(a,b){
  if(a===b)return true;
  if(Array.isArray(a)||Array.isArray(b))
    return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&nativeEqual(a[k],b[k]));
};
// Structural sequence modules select this recursive equality ABI; integer
// and existing flat record modules keep their smaller generated kernel.
export const nativeStructuralFlatEqual=function nativeEqual(a,b){
  if(a===b)return true;
  const choice=Symbol.for("gs-code/native-choice-type"),ca=a?.[choice],cb=b?.[choice];
  if(ca||cb)return ca===cb&&a.tag===b.tag&&nativeEqual(a.value,b.value);
  const brand=Symbol.for("gs-code/native-sequence-type"),ta=a?.[brand],tb=b?.[brand];
  if(ta||tb)return ta===tb&&nativeEqual(a.values,b.values);
  if(Array.isArray(a)||Array.isArray(b))
    return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]||nativeEqual(v,b[i]));
  if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&nativeEqual(a[k],b[k]));
};
export function nativeEqual(a,b){
  if(a===b)return true;
  const choice=Symbol.for("gs-code/native-choice-type"),ca=a?.[choice],cb=b?.[choice];
  if(ca||cb)return ca===cb&&a.tag===b.tag&&nativeEqual(a.value,b.value);
  const brand=Symbol.for("gs-code/native-sequence-type"),ta=a?.[brand],tb=b?.[brand];
  if(ta||tb)return ta===tb&&a.values.length===b.values.length&&nativeSequenceCommonEdge(a.values,b.values,false,a.values.length,nativeEqual)===a.values.length;
  const seqA=isNativeSequence(a),seqB=isNativeSequence(b);
  if(!seqA&&!seqB){
    if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&nativeEqual(a[k],b[k]));
  }
  if(!seqA||!seqB||a.length!==b.length)return false;
  const x=knownNativeSequence(a),y=knownNativeSequence(b);
  if(x&&y)return nativeSequenceCommonEdge(x,y)===a.length;
  if(isNativePersistentSequence(a)||isNativePersistentSequence(b))
    return nativeSequenceCommonEdge(a,b)===a.length;
  return a.every((v,i)=>v===b[i]||nativeEqual(v,b[i]));
}

// --- Merged from src/native-http.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Canonical keyed membership projection. Occurrence identity is the
// template identity plus the exact integer key, never an array offset.
const _r11g1_fail=m=>{throw new Error("GS keyed presentation "+m);};
export const validNativeKey=k=>typeof k==="string"&&/^(0|-?[1-9][0-9]*)$/.test(k);
export const nativeOccurrenceId=(id,key)=>id+":"+key;
export function nativeItemValue(binding){
  if(typeof binding!=="string"||!binding.startsWith("item."))return undefined;
  const key=binding.slice(5);
  if(!validNativeKey(key))_r11g1_fail("invalid item binding");
  return key;
}
export function nativeCollectionKeys(values){
  if(!Array.isArray(values))_r11g1_fail("expected exact integer sequence");
  for(const key of values)if(!validNativeKey(key))_r11g1_fail("expected exact integer sequence");
  return [...new Set(values)];
}
// The template's spatial plan retains its original local anchor names.
// Only occurrence IDs and the lexical item binding are specialized.
export function materializeNativeOccurrence(template,key){
  if(!validNativeKey(key))_r11g1_fail("invalid key");
  const binding=b=>b==="item.key"?"item."+key:b;
  const component=c=>c&&Object.hasOwn(c,"binding")?{binding:binding(c.binding)}:c;
  function walk(spec){
    const node={...spec,id:nativeOccurrenceId(spec.id,key),templateId:spec.id};
    for(const field of ["binding","when"])if(Object.hasOwn(spec,field))node[field]=binding(spec[field]);
    if(spec.bound)node.bound=Object.fromEntries(Object.entries(spec.bound).map(([k,b])=>[k,binding(b)]));
    for(const field of ["coordinates","transform","gradient"])if(spec[field])
      node[field]=Object.fromEntries(Object.entries(spec[field]).map(([k,c])=>[k,component(c)]));
    if(spec.opacity!==undefined)node.opacity=component(spec.opacity);
    if(spec.children)node.children=spec.children.map(walk);
    return node;
  }
  return {key,children:template.children.map(walk)};
}
export function nativeRepeatNodes(presentation){
  const repeats=new Map();
  function walk(node){
    if(node.kind==="repeat")repeats.set(node.id,node);
    else if(node.kind!=="scene")for(const child of node.children??[])walk(child);
  }
  for(const node of presentation.children)walk(node);
  return repeats;
}
// Minimal retained-order moves: a longest increasing subsequence of
// old positions need not move. New entries and the other retained
// entries are placed right-to-left using the next key as an anchor.
function retainedOrder(old,next){
  const positions=new Map(old.map((key,i)=>[key,i])),ends=[],endIndices=[],prev=new Int32Array(next.length).fill(-1);
  for(let i=0;i<next.length;i++){
    const position=positions.get(next[i]);
    if(position===undefined)continue;
    let lo=0,hi=ends.length;
    while(lo<hi){const mid=Math.floor((lo+hi)/2);if(ends[mid]<position)lo=mid+1;else hi=mid;}
    if(lo)prev[i]=endIndices[lo-1];
    ends[lo]=position;endIndices[lo]=i;
  }
  const keep=new Set();
  for(let i=endIndices.at(-1);i!==undefined&&i>=0;i=prev[i])keep.add(next[i]);
  return keep;
}
export function planNativeKeyedChange(previous,input){
  const keys=nativeCollectionKeys(input),oldSet=new Set(previous),nextSet=new Set(keys);
  const removed=previous.filter(k=>!nextSet.has(k)),added=keys.filter(k=>!oldSet.has(k));
  const keep=retainedOrder(previous,keys),placements=[];
  for(let i=keys.length-1;i>=0;i--)if(!keep.has(keys[i]))
    placements.push({key:keys[i],before:keys[i+1]??null,kind:oldSet.has(keys[i])?"move":"insert"});
  return {keys,removed,added,placements,moved:placements.length-added.length,retained:keys.length-added.length};
}
export function createNativeKeyedProjection(template){
  let keys=[],instances=new Map();
  return Object.freeze({
    reconcile(values){
      const change=planNativeKeyedChange(keys,values);
      for(const key of change.removed)instances.delete(key);
      for(const key of change.added)instances.set(key,materializeNativeOccurrence(template,key));
      keys=change.keys;
      return change;
    },
    keys:()=>[...keys],
    get:key=>instances.get(key),
    instances:()=>keys.map(k=>instances.get(k))
  });
}
export function nativeBoundArguments(spec,args,read){
  if(!args||typeof args!=="object"||Array.isArray(args))_r11g1_fail("expected action arguments");
  const bound=Object.entries(spec.bound??{});
  for(const [name] of bound)if(Object.hasOwn(args,name))_r11g1_fail("bound action parameter "+name+" cannot be overridden");
  return {...args,...Object.fromEntries(bound.map(([name,b])=>[name,read(b)]))};
}

// One portable description of the specialized bound slots for native
// renderers. Composition formulas and literal geometry remain shared.
export function nativeOccurrenceSlots(instance,read){
  const slots=[];
  function walk(node){
    const link=(slot,binding)=>slots.push({id:node.id,slot,value:read(binding)});
    if(node.when!==undefined)link("visible",node.when);
    if(node.kind==="value")link("value",node.binding);
    for(const field of ["coordinates","transform","gradient"])
      for(const [key,c] of Object.entries(node[field]??{}))if(c&&Object.hasOwn(c,"binding"))link(key,c.binding);
    if(node.opacity?.binding!==undefined)link("opacity",node.opacity.binding);
    for(const child of node.children??[])walk(child);
  }
  for(const child of instance.children)walk(child);
  return slots;
}

export function nativePresentationDemandPlan(contract){
  const remote=new Map([...nativeRepeatNodes(contract.presentation)].filter(([,node])=>node.viewport));
  const needed=new Set(),fields={state:new Map(),view:new Map()};
  for(const {binding,targets} of contract.presentation.bindings)
    if(targets.some(t=>t.slot!=="items"||!remote.has(t.id)))needed.add(binding);
  for(const [scope,definitions] of [["state",contract.fields],["view",contract.views]])
    for(const {name,type} of definitions)if(needed.has(scope+"."+name))fields[scope].set(name,type);
  return {remote,needed,fields};
}
