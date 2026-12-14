// A provider may opt into reuse by observing every mutable analysis input.
// Record values actually consumed by the analyzer, including negative lookups.
import {digest,hashObject} from "./snapshot.mjs";

const fingerprint=value=>value===undefined?"undefined":Buffer.isBuffer(value)?"bytes:"+digest(value):
  typeof value==="string"?"text:"+digest(value):"value:"+hashObject(value);

// A capture-scoped read epoch shares exact observed values across receipt
// validation, compiler input admission and repeated host queries. It never
// substitutes metadata or a previous capture's cached value for a read.
// Mutable values are detached before handing them to consumers.
export function createObservationEpoch(){
  const readers=new Map();
  let closed=false,logicalReads=0,physicalReads=0,reusedReads=0,verificationReads=0;
  const detach=value=>Buffer.isBuffer(value)?Buffer.from(value):
    value!==null&&typeof value==="object"?structuredClone(value):value;
  function sample(read,args){
    if(closed)throw Error("Observation epoch closed");
    logicalReads++;
    const key=JSON.stringify(encodeArg(args));
    let entries=readers.get(read);
    if(!entries){entries=new Map();readers.set(read,entries);}
    let entry=entries.get(key);
    if(entry){entry.uses++;reusedReads++;}
    else{
      physicalReads++;
      const value=read(...args);
      entry={read,args:decodeArg(JSON.parse(key)),value:detach(value),hash:fingerprint(value),uses:1};
      entries.set(key,entry);
    }
    return {value:detach(entry.value),hash:entry.hash};
  }
  // A repeated observation must still agree at the publication boundary.
  // A mismatch requests a fresh ordinary capture, never a stale receipt.
  function verify(){
    if(closed)throw Error("Observation epoch closed");
    try{
      for(const entries of readers.values())for(const entry of entries.values())if(entry.uses>1){
        verificationReads++;
        if(fingerprint(entry.read(...entry.args))!==entry.hash)return false;
      }
      return true;
    }catch{return false;}
  }
  return Object.freeze({sample,verify,
    stats:()=>({logicalReads,physicalReads,reusedReads,verificationReads}),
    close(){closed=true;readers.clear();}});
}

export function recordObservations(epoch) {
  const entries=new Map(),inherited=new Set();
  let stable=true;
  return {
    observe(name,args,read) {
      let key,original;
      try{
        const encoded=encodeArg(args);
        key=JSON.stringify([name,encoded]);original=decodeArg(encoded);
      }catch{stable=false;}
      const sampled=epoch&&key!==undefined?epoch.sample(read,args):undefined;
      const value=sampled?sampled.value:read(...args),hash=sampled?sampled.hash:fingerprint(value);
      if(key===undefined)return value;
      const prior=entries.get(key);
      if(prior&&prior.hash!==hash)stable=false;
      inherited.delete(key);
      entries.set(key,{name,args:original,read,hash});
      return value;
    },
    // Inherited resolution decisions have to be re-observed, including
    // negative lookups. Do not admit even one prior row on a failed check.
    inherit(prior,except=()=>false){
      if(!prior)return false;
      const admitted=[];
      try{
        for(const entry of prior){
          if(except(entry))continue;
          const hash=epoch?epoch.sample(entry.read,entry.args).hash:fingerprint(entry.read(...entry.args));
          if(hash!==entry.hash)return false;
          const encoded=encodeArg(entry.args),key=JSON.stringify([entry.name,encoded]);
          const existing=entries.get(key);
          if(existing&&existing.hash!==hash)return false;
          admitted.push([key,{...entry,args:decodeArg(encoded)}]);
        }
      }catch{return false;}
      for(const [key,entry] of admitted)if(!entries.has(key)){
        entries.set(key,entry);inherited.add(key);
      }
      return true;
    },
    dropInherited(){
      for(const key of inherited)entries.delete(key);
      inherited.clear();
    },
    finish() {return stable&&entries.size?[...entries.values()]:null;}
  };
}
export function observationsMatch(entries,except=()=>false,epoch) {
  if(!entries)return false;
  try{return entries.every(entry=>except(entry)||
    (epoch?epoch.sample(entry.read,entry.args).hash:fingerprint(entry.read(...entry.args)))===entry.hash);}
  catch{return false;}
}

// A durable observation is data, not a serialized closure. Undefined
// arguments are distinct from null (notably in compiler host queries).
function encodeArg(value){
  if(value===undefined)return ["undefined"];
  if(Object.is(value,-0))return ["negative-zero"];
  if(value===null||typeof value==="string"||typeof value==="boolean"||
    typeof value==="number"&&Number.isFinite(value))return ["value",value];
  if(Array.isArray(value)){
    if(Object.keys(value).length!==value.length||
      Array.from({length:value.length},(_,i)=>i).some(i=>!Object.hasOwn(value,i)))
      throw Error("Expected dense observation arguments");
    return ["array",value.map(encodeArg)];
  }
  if(value&&typeof value==="object"&&Object.getPrototypeOf(value)===Object.prototype)
    return ["object",Object.keys(value).map(k=>[k,encodeArg(value[k])])];
  throw Error("Unsupported durable observation argument");
}
function decodeArg(encoded){
  if(!Array.isArray(encoded))throw Error("Invalid observation argument");
  const [kind,value]=encoded;
  if(kind==="undefined"&&encoded.length===1)return undefined;
  if(kind==="negative-zero"&&encoded.length===1)return -0;
  if(kind==="value"&&encoded.length===2&&(value===null||typeof value==="string"||typeof value==="boolean"||
    typeof value==="number"&&Number.isFinite(value)))return value;
  if(kind==="array"&&encoded.length===2&&Array.isArray(value))return value.map(decodeArg);
  if(kind==="object"&&encoded.length===2&&Array.isArray(value)){
    const entries=value.map(pair=>{
      if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=="string")throw Error("Invalid observation field");
      return [pair[0],decodeArg(pair[1])];
    });
    if(new Set(entries.map(e=>e[0])).size!==entries.length)throw Error("Duplicate observation field");
    return Object.fromEntries(entries);
  }
  throw Error("Invalid observation argument");
}
export function portableObservations(entries,readers){
  if(!entries?.length)return null;
  try{
    return entries.map(({name,args,hash,read})=>{
      if(!Object.hasOwn(readers,name)||typeof readers[name]!=="function"||readers[name]!==read)
        throw Error("No portable reader for "+name);
      return {name,args:encodeArg(args),hash};
    });
  }catch{return null;}
}
export function restoreObservations(entries,readers){
  if(!Array.isArray(entries)||!entries.length)return null;
  try{
    return entries.map(({name,args,hash})=>{
      if(!Object.hasOwn(readers,name)||typeof readers[name]!=="function"||
        typeof hash!=="string"||! /^(?:undefined|(?:bytes|text|value):[a-f0-9]{64})$/.test(hash))
        throw Error("Invalid durable observation");
      const decoded=decodeArg(args);
      if(!Array.isArray(decoded))throw Error("Expected observation arguments");
      return {name,args:decoded,hash,read:readers[name]};
    });
  }catch{return null;}
}
