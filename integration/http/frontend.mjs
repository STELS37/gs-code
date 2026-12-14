// Node executes the compiled frontend fixture; the wrapper supplies the
// browser's relative-URL origin, but actual requests use the native HTTP stack.
import {createRequire} from "node:module";
import path from "node:path";
const root=process.argv[2],base=new URL(process.argv[3]);
const nativeFetch=globalThis.fetch;
globalThis.fetch=(input,options={})=>{
  const url=new URL(input,base);
  if(url.origin!==base.origin)throw new Error("Fixture attempted to leave the loopback origin");
  return nativeFetch(url,{...options,redirect:"error",signal:AbortSignal.timeout(5000)});
};
const require=createRequire(path.join(root,"runner.cjs"));
const {loadBalance}=require("./api.js");
const {renderBalance}=require("./view.js");
async function observe(id,fn,typed=false) {
  try {
    const value=await fn();
    return {id,outcome:{kind:"return",value:typed?
      {type:typeof value,value:value===undefined?null:value}:value}};
  } catch(error) {
    return {id,outcome:{kind:"throw",name:error.name,message:error.message}};
  }
}
console.log(JSON.stringify([
  await observe("api-balance",loadBalance,true),
  await observe("display-balance",renderBalance)
]));
