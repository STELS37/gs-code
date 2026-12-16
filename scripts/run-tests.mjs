#!/usr/bin/env node
// Keep native Node runner options ahead of the discovery glob. Arguments
// appended by npm otherwise follow the positional file and become test argv.
import {spawn} from "node:child_process";

const child=spawn(process.execPath,["--test",...process.argv.slice(2),"test/**/*.{cjs,mjs,js,cts,mts,ts}"],{stdio:"inherit"});
const signals=new Map(["SIGINT","SIGTERM"].map(signal=>[signal,()=>child.kill(signal)]));
for(const [signal,forward] of signals)process.on(signal,forward);
function detach(){for(const [signal,forward] of signals)process.off(signal,forward);}
child.once("error",error=>{detach();console.error(error.message);process.exitCode=1;});
child.once("exit",(code,signal)=>{
  detach();
  if(signal)process.kill(process.pid,signal);
  else process.exitCode=code??1;
});
