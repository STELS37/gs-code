// A provider may opt into reuse by observing every mutable analysis input.
// Record values actually consumed by the analyzer, including negative lookups.
import {digest,hashObject} from "./snapshot.mjs";

const fingerprint=value=>value===undefined?"undefined":Buffer.isBuffer(value)?"bytes:"+digest(value):
  typeof value==="string"?"text:"+digest(value):"value:"+hashObject(value);

export function recordObservations() {
  const entries=new Map();
  let stable=true;
  return {
    observe(name,args,read) {
      const key=JSON.stringify([name,args]);
      const value=read(...args),hash=fingerprint(value);
      const prior=entries.get(key);
      if(prior&&prior.hash!==hash)stable=false;
      entries.set(key,{name,args:structuredClone(args),read,hash});
      return value;
    },
    finish() {return stable&&entries.size?[...entries.values()]:null;}
  };
}
export function observationsMatch(entries,except=()=>false) {
  if(!entries)return false;
  try{return entries.every(entry=>except(entry)||fingerprint(entry.read(...entry.args))===entry.hash);}
  catch{return false;}
}
