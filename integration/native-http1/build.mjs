// Build-time bridge to the existing GS compiler and independent image replay.
// The published protocol implementations themselves execute only GS machine code.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync,unlinkSync,rmdirSync,openSync,fsyncSync,closeSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
import {compileNative} from "../../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../../src/native-machine-linux-verify.mjs";

export const sourceFiles=Object.freeze(["stdlib/http1.gs","selfhost/utf8.gs","stdlib/http1-text.gs","selfhost/json.gs","stdlib/http1-json.gs"].map(name=>new URL("../../src/"+name,import.meta.url)));
export const abi="gs-code/native-http1-packed-u32-v1";
const word=Object.freeze([0,4294967295]);
const region=entryDomains=>Object.freeze({kind:"u32",zeroOwned:true,entryDomains:Object.freeze(entryDomains)});
const request=region({n:word}),header=region({n:word,keyBytes:word,occurrence:word}),
  response=region({n:word,headerBytes:word,status:Object.freeze([100,599])});
export const targets=Object.freeze({
  http1_head:Object.freeze({entry:"http1_head",regionOptions:request}),
  http1_request:Object.freeze({entry:"http1_request",regionOptions:request}),
  http1_chunk_decode:Object.freeze({entry:"http1_chunk_decode",regionOptions:request}),
  http1_header:Object.freeze({entry:"http1_header",regionOptions:header}),
  http1_text_body:Object.freeze({entry:"http1_text_body",regionOptions:request}),
  http1_json:Object.freeze({entry:"http1_json",regionOptions:Object.freeze({kind:"safe64",zeroOwned:true,entryDomains:Object.freeze({n:word})})}),
  http1_utf16le:Object.freeze({entry:"http1_utf16le",regionOptions:Object.freeze({...request,
    outputSpan:Object.freeze({statusWord:0,startWord:1,lengthWord:3,successValue:1})})}),
  http1_response:Object.freeze({entry:"http1_response",regionOptions:response}),
  http1_response_wire:Object.freeze({entry:"http1_response",regionOptions:Object.freeze({...response,
    outputSpan:Object.freeze({statusWord:0,startWord:1,lengthWord:3,successValue:1})})})
});
export const verificationOptions=target=>({isolate:true,regionOptions:target.regionOptions});
export const readHttp1Source=()=>sourceFiles.map(file=>readFileSync(file,"utf8")).join("\n");
const hash=data=>createHash("sha256").update(data).digest("hex");
export function compileNativeHttp1(){
  const source=readHttp1Source(),program=compileNative(source),artifacts={};
  for(const [name,target] of Object.entries(targets)){
    const options=verificationOptions(target),artifact=compileNativeLinuxExecutable(program,target.entry,options);
    assert.deepEqual(verifyNativeLinuxExecutable(program,target.entry,artifact.image,options),artifact.manifest);
    for(const field of ["interpreter","dynamicLinker","libc"])assert.equal(artifact.manifest.runtime[field],false);
    artifacts[name]=artifact;
  }
  return {schema:abi,sourceHash:hash(source),semanticHash:program.semanticHash,artifacts};
}
export function publishNativeHttp1(directory,bundle=compileNativeHttp1()){
  const source=readHttp1Source(),program=compileNative(source),receipts={};
  assert.equal(bundle.schema,abi);assert.equal(bundle.sourceHash,hash(source));assert.equal(bundle.semanticHash,program.semanticHash);
  assert.deepEqual(Object.keys(bundle.artifacts).sort(),Object.keys(targets).sort());
  for(const [name,{image,manifest}] of Object.entries(bundle.artifacts)){
    const target=targets[name];
    assert.deepEqual(verifyNativeLinuxExecutable(program,target.entry,image,verificationOptions(target)),manifest);
    receipts[name]={entry:target.entry,bytes:image.length,imageHash:hash(image),status:manifest.status,runtime:manifest.runtime,
      receiptFile:name+".json"};
  }
  const output=resolve(directory),created=[];
  mkdirSync(output);
  const durable=(name,data,mode)=>{
    const path=join(output,name),fd=openSync(path,"wx",mode);created.push(path);
    try{writeFileSync(fd,data);fsyncSync(fd);}finally{closeSync(fd);}
  };
  try{
    for(const [name,{image,manifest}] of Object.entries(bundle.artifacts)){
      durable(name,image,0o755);durable(name+".json",JSON.stringify(manifest,null,2)+"\n",0o644);
    }
    const receipt={schema:abi,sourceHash:bundle.sourceHash,semanticHash:bundle.semanticHash,receipts};
    // Consumers discover only a completed bundle through this final marker.
    durable("manifest.json",JSON.stringify(receipt,null,2)+"\n",0o644);
    const fd=openSync(output,"r");try{fsyncSync(fd);}finally{closeSync(fd);}
    return receipt;
  }catch(error){
    // Remove only files this invocation created, never an existing bundle.
    for(const path of created.reverse()){try{unlinkSync(path);}catch{}}
    try{rmdirSync(output);}catch{}
    throw error;
  }
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  if(process.argv.length!==3)throw new Error("Usage: node integration/native-http1/build.mjs NEW_OUTPUT_DIRECTORY");
  console.log(JSON.stringify(publishNativeHttp1(process.argv[2]),null,2));
}
