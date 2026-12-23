// Content-addressed semantic-hash proof cache for the unified GS Code authoring kernel
// (covers `pure`, `state`, `presentation`, and `compose` sublanguages).
// Keys are derived from cryptographic SHA-256 of (schema, sublanguage, solver, semanticHash/modelHash),
// so any semantic change to AST, types, invariants, or component composition automatically invalidates the entry.
import {createHash} from "node:crypto";
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import path from "node:path";

const CACHE_SCHEMA="gs-code/native-unified-proof-cache-v1";
const DEFAULT_MAX_ENTRIES=2048;

export function makeUnifiedProofCacheKey({sublanguage,semanticHash,solver="auto"}){
  if(!semanticHash||typeof semanticHash!=="string")return null;
  return createHash("sha256")
    .update(`${CACHE_SCHEMA}|${sublanguage}|${solver}|${semanticHash}`)
    .digest("hex");
}

export class UnifiedProofCache{
  constructor({maxEntries=DEFAULT_MAX_ENTRIES}={}){
    this.maxEntries=maxEntries;
    this.entries=new Map();
    this.stats={hits:0,misses:0,stores:0,savedMs:0};
  }

  get(key){
    if(!key||!this.entries.has(key)){
      this.stats.misses++;
      return null;
    }
    const entry=this.entries.get(key);
    this.entries.delete(key);
    this.entries.set(key,entry);
    this.stats.hits++;
    this.stats.savedMs+=entry.verifyMs??0;
    return {
      ...entry,
      verification:structuredClone(entry.verification),
      cacheHit:true
    };
  }

  set(key,{sublanguage,semanticHash,solver,verification,verifyMs=0}){
    if(!key||!verification)return;
    if(this.entries.has(key))this.entries.delete(key);
    else if(this.entries.size>=this.maxEntries){
      const oldest=this.entries.keys().next().value;
      if(oldest!==undefined)this.entries.delete(oldest);
    }
    this.entries.set(key,{
      sublanguage,
      semanticHash,
      solver,
      verification:structuredClone(verification),
      verifyMs:Number(verifyMs.toFixed(3)),
      cachedAt:new Date().toISOString()
    });
    this.stats.stores++;
  }

  clear(){
    this.entries.clear();
    this.stats={hits:0,misses:0,stores:0,savedMs:0};
  }

  getStats(){
    const total=this.stats.hits+this.stats.misses;
    return {
      schema:CACHE_SCHEMA,
      entries:this.entries.size,
      maxEntries:this.maxEntries,
      hits:this.stats.hits,
      misses:this.stats.misses,
      stores:this.stats.stores,
      hitRatePct:total?Number(((this.stats.hits/total)*100).toFixed(1)):0,
      savedMs:Number(this.stats.savedMs.toFixed(2))
    };
  }

  saveToFile(filePath){
    const dir=path.dirname(filePath);
    if(!existsSync(dir))mkdirSync(dir,{recursive:true});
    const payload={
      schema:CACHE_SCHEMA,
      savedAt:new Date().toISOString(),
      entries:[...this.entries.entries()]
    };
    writeFileSync(filePath,JSON.stringify(payload,null,2),"utf8");
    return {ok:true,filePath,entries:this.entries.size};
  }

  loadFromFile(filePath){
    if(!existsSync(filePath))return {ok:false,loaded:0};
    const parsed=JSON.parse(readFileSync(filePath,"utf8"));
    if(parsed?.schema!==CACHE_SCHEMA||!Array.isArray(parsed.entries)){
      return {ok:false,loaded:0};
    }
    let loaded=0;
    for(const [k,v] of parsed.entries){
      if(typeof k==="string"&&v&&typeof v==="object"&&v.verification){
        this.entries.set(k,v);
        loaded++;
      }
    }
    return {ok:true,loaded};
  }
}

export const defaultUnifiedProofCache=new UnifiedProofCache();

export function getUnifiedProofCacheStats(cache=defaultUnifiedProofCache){
  return cache.getStats();
}

export function clearUnifiedProofCache(cache=defaultUnifiedProofCache){
  cache.clear();
}
