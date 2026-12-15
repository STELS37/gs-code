// Cold read-only execution against an explicitly pinned, previously verified
// native checkpoint. The normal state transaction API remains authoritative
// for latest-state mutation and complete invariant/fingerprint validation.
import {createNativeApplicationDemand} from "./native-application-demand.mjs";
import {readdirSync,statSync} from "node:fs";
import path from "node:path";
import {compileNativeApplicationModel,createNativeProjectionReader} from "./native-projection.mjs";
import {openNativeStateCheckpoint} from "./native-state-journal.mjs";
import {nativeArguments} from "./native-language.mjs";
import {encodeNativeValue} from "./native-values.mjs";
import {isNativeSequence,nativeSequenceValues} from "./native-persistent-sequence.mjs";
const fail=m=>{throw new Error("GS checkpoint query: "+m);};
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const exact=(v,required,optional=[])=>object(v)&&required.every(k=>Object.hasOwn(v,k))&&
  Object.keys(v).every(k=>required.includes(k)||optional.includes(k));
export function openNativeCheckpointQuery({model,directory,token,cachePages,cacheBytes}){
  const compiled=compileNativeApplicationModel(model),fields=new Map(compiled.state.fields.map(f=>[f.name,f])),
    types=new Map([...fields.values()].map(f=>["state."+f.name,f.type]).concat(compiled.graph.views.map(v=>["view."+v.name,v.type])));
  if(token?.modelHash!==compiled.state.modelHash)fail("checkpoint model mismatch");
  const reader=openNativeStateCheckpoint(directory,token,{cachePages,cacheBytes});
  try{
    const names=reader.fieldNames();
    if(names.length!==fields.size||names.some(k=>!fields.has(k))||
      reader.identity.fields.some(f=>!["ints","seq(text)"].includes(fields.get(f.name)?.type)))fail("checkpoint field schema mismatch");
    const projection=createNativeProjectionReader(compiled.graph,name=>{
      const field=fields.get(name);
      if(reader.hasPagedField(name)){
        if(field.type==="ints")return reader.sequence(name);
        // A sequence of decimal-looking text can use the same lossless
        // physical pages, but its source type remains text, not integer.
        const length=reader.identity.fields.find(f=>f.name===name).length;
        return nativeArguments({parameters:[field]},{[name]:reader.range(name,0,length)}).get(name);
      }
      return nativeArguments({parameters:[field]},{[name]:reader.inlineValue(name)},{persistentSequences:true}).get(name);
    });
    let closed=false,demandPlan,demandContract;
    function assertOpen(){if(closed)fail("reader closed");}
    const commitName=n=>String(n).padStart(16,"0")+".json";
    const commits=path.join(path.resolve(directory),"commits"),generation=reader.identity.journalRevision;
    // An issued checkpoint is a trusted historical pin, not a new proof
    // of the whole log. Only use it for live reads while its append slot
    // has no successor. Verify the ordinary contiguous inventory once.
    let inventoryChecked=false;
    function current(){
      assertOpen();
      if(!inventoryChecked){
        const names=readdirSync(commits).filter(n=>/^\d{16}\.json$/.test(n)).sort();
        if(names.length!==generation+1||names.some((n,i)=>n!==commitName(i)))return false;
        inventoryChecked=true;
      }
      try{
        if(!statSync(path.join(commits,commitName(generation))).isFile())return false;
      }catch(error){if(error.code==="ENOENT")return false;throw error;}
      try{statSync(path.join(commits,commitName(generation+1)));return false;}
      catch(error){if(error.code==="ENOENT")return true;throw error;}
    }
    function demand(contract,request,invalid){
      assertOpen();
      if(contract.modelHash!==reader.identity.modelHash||
        contract.views.length!==compiled.graph.views.length||
        contract.views.some((v,i)=>v.semanticHash!==compiled.graph.views[i].semanticHash||v.name!==compiled.graph.views[i].name))
        fail("checkpoint demand contract mismatch");
      if(!demandPlan||demandContract!==contract){
        demandPlan=createNativeApplicationDemand(contract,projection.typedValue,invalid,{orderOf:reader.orderOf,keyLocator:reader.keyLocator});
        demandContract=contract;
      }
      demandPlan.validateWindows(request.windows??[]);demandPlan.validateRanges(request.ranges??[]);
      return demandPlan.snapshot({contractHash:contract.contractHash,modelHash:reader.identity.modelHash,
        revision:reader.identity.revision,stateHash:reader.identity.stateHash},request);
    }
    function query(request){
      if(closed)fail("reader closed");
      if(!exact(request,[],["bindings","ranges"])||
        Object.hasOwn(request,"bindings")&&!Array.isArray(request.bindings)||
        Object.hasOwn(request,"ranges")&&!Array.isArray(request.ranges))fail("invalid request");
      const bindings=request.bindings??[],ranges=request.ranges??[],seen=new Set();
      for(const binding of bindings){
        if(typeof binding!=="string"||!types.has(binding)||seen.has(binding))fail("invalid or duplicate binding");
        seen.add(binding);
      }
      for(const r of ranges){
        if(!exact(r,["binding","start","count"])||types.get(r.binding)!=="ints"||
          !natural(r.start)||!natural(r.count))fail("invalid sequence range");
      }
      const before=reader.metrics(),prior=projection.metrics();
      const evaluatedRanges=ranges.map(r=>{
        const value=projection.typedValue(r.binding);
        if(!isNativeSequence(value)||r.start>value.length||r.count>value.length-r.start)fail("range exceeds sequence");
        return {...r,length:value.length,values:Array.from(nativeSequenceValues(value,r.start,r.start+r.count),String)};
      });
      const values=Object.fromEntries(bindings.map(binding=>[binding,encodeNativeValue(projection.typedValue(binding))]));
      const after=reader.metrics(),next=projection.metrics();
      return {schema:"gs-code/native-checkpoint-query-v1",modelHash:reader.identity.modelHash,
        revision:reader.identity.revision,stateHash:reader.identity.stateHash,
        checkpoint:{journalRevision:reader.identity.journalRevision,recordHash:reader.identity.recordHash,directoryHash:reader.identity.directoryHash},
        bindings:values,ranges:evaluatedRanges,
        metrics:{pages:after.pages-before.pages,readBytes:after.readBytes-before.readBytes,
          decodedCells:after.decodedCells-before.decodedCells,cacheHits:after.cacheHits-before.cacheHits,
          totalReadBytes:after.readBytes,cachedPages:after.cachedPages,cacheBytes:after.cacheBytes,
          evaluatedViews:next.evaluatedViews-prior.evaluatedViews,admittedFields:next.admittedFields-prior.admittedFields}};
    }
    return Object.freeze({query,demand,current,identity:reader.identity,metrics:reader.metrics,
      close(){if(!closed){closed=true;demandPlan=undefined;demandContract=undefined;projection.close();reader.close();}}});
  }catch(error){reader.close();throw error;}
}
export function queryNativeCheckpoint({request,...options}){
  const reader=openNativeCheckpointQuery(options);
  try{return reader.query(request);}finally{reader.close();}
}
