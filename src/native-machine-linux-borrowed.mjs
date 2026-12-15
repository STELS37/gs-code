// Build a source-owned region kernel and its total admission guard in
// the same freestanding compiler. The host links checked entry fragments;
// neither the computation nor the guard is emitted by the record backend.
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,validateNativeProgram} from "./native-language.mjs";
import {renderNativeSource,renderNativeDeclaration} from "./native-source.mjs";
import {indexNativeModule} from "./native-module-index.mjs";
import {compileNativeLinuxFrontend} from "./native-machine-linux-frontend.mjs";
import {verifyNativeLinuxFrontend} from "./native-machine-linux-frontend-verify.mjs";
import {linuxBorrowedRegionPlan} from "./native-machine-linux-borrowed-domain.mjs";
import {linkLinuxRegionPlan} from "./native-machine-linux-regions.mjs";
import {checkLinuxRegionImage} from "./native-machine-linux-regions-verify.mjs";

const fail=message=>{throw new Error("GS source Linux region: "+message);};
let compiler;
function sourceRequest(source,ordinal,maximum){
  if(source.length>maximum||!Number.isSafeInteger(ordinal)||ordinal<0||ordinal>maximum)
    fail("source exceeds compiler geometry");
  const input=Buffer.alloc(16+4*source.length);
  input.writeBigUInt64LE(BigInt(source.length));input.writeBigUInt64LE(BigInt(ordinal),8);
  for(let i=0;i<source.length;i++)input.writeInt32LE(source.charCodeAt(i),16+4*i);
  return input;
}
export function compileNativeLinuxBorrowed(input,name,{isolate=false,compilerImage,source:originalSource}={}){
  if(typeof isolate!=="boolean")fail("invalid isolation option");
  const original=typeof input==="string"?compileNative(input):validateNativeProgram(input),
    source=originalSource??(typeof input==="string"?input:renderNativeSource(original));
  if(typeof source!=="string"||compileNative(source,{schema:original.schema}).semanticHash!==original.semanticHash)
    fail("source transport differs from the original program");
  const plan=linuxBorrowedRegionPlan(original,name),
    {program,fn,guardName,borrowed}=plan,index=indexNativeModule(source),
    ordinal=index.declarations.findIndex(d=>d.name===name);
  if(ordinal<0)fail("missing source declaration");
  let guardSource;
  if(guardName){
    const clauses=index.declarations[ordinal].clauses.filter(c=>c.kind==="requires");
    if(clauses.length!==fn.requires.length)fail("source requirement inventory differs");
    const condition=clauses.map(c=>"("+source.slice(c.sourceStart,c.sourceEnd)+")").join(" && ");
    // Reuse the canonical declaration's exact logical parameter types.
    // Source coordinates preserve lexical bindings inside requirements.
    guardSource=source+"\nfn "+guardName+"("+fn.parameters.map(p=>p.name+":"+p.type).join(",")+
      ")->int=("+condition+")?1:0;\n";
    const actual=compileNative(guardSource,{schema:program.schema}).functions.find(f=>f.name===guardName),
      expected=borrowed.guardProgram.functions.find(f=>f.name===guardName);
    if(!actual||actual.semanticHash!==expected.semanticHash)
      fail("source admission does not match the canonical typed guard");
  }
  const output=borrowed.output;
  let outputSource;
  if(output){
    // Project the exact typed result, rather than invoking the source
    // function anew with a different contract or guessing its shape.
    const names=[output.lengthName,...(output.kind==="stream"?[output.elementName]:[])];
    const declarations=names.map(n=>output.program.functions.find(f=>f.name===n));
    const clauses=index.declarations[ordinal].clauses,
      body=clauses.find(c=>c.kind==="body");
    // Preserve the original lexical expression, including match arms.
    // Rendering its lowered graph can introduce synthetic inactive
    // payloads and lose source constructs the freestanding compiler
    // already handles. The typed hash still checks every projection.
    const render=f=>{
      if(!body)return renderNativeDeclaration(f,{bindings:true});
      const expression="("+source.slice(body.sourceStart,body.sourceEnd)+")",
        requires=clauses.filter(c=>c.kind==="requires").map(c=>
          " requires "+source.slice(c.sourceStart,c.sourceEnd)).join("");
      const demand=f.name===output.lengthName?
        (output.width===8?"ints_len":"text_len")+"("+expression+")":
        (output.width===8?"ints_get":"text_at")+"("+expression+", "+output.indexName+
          (output.width===8?", 0":"")+")";
      return "fn "+f.name+"("+f.parameters.map(p=>p.name+":"+p.type).join(",")+
        ")->int"+requires+" = "+demand+";";
    };
    outputSource=source+"\n"+declarations.map(render).join("\n")+"\n";
    const actual=compileNative(outputSource,{schema:program.schema});
    if(declarations.some(f=>actual.functions.find(g=>g.name===f.name)?.semanticHash!==f.semanticHash))
      fail("output demand source differs from canonical projection");
  }
  let artifact;
  if(compilerImage!==undefined){
    const image=Buffer.from(compilerImage),manifest=verifyNativeLinuxFrontend(undefined,image,{mode:"compiler-region"});
    artifact={image,manifest};
  }else artifact=compiler??=compileNativeLinuxFrontend(undefined,{mode:"compiler-region"});
  const dir=mkdtempSync(join(tmpdir(),"gs-source-region-"));
  try{
    const file=join(dir,"compiler");writeFileSync(file,artifact.image,{mode:0o700});
    const run=(text,ordinal)=>{
      const result=spawnSync(file,[],{input:sourceRequest(text,ordinal,artifact.manifest.input.maximumUnits),
        env:{PATH:""},timeout:30000,maxBuffer:65536});
      if(result.error||result.status!==0)fail("native compiler rejected declaration "+ordinal+
        " (status "+result.status+", "+(result.error?.message??result.signal??"no diagnostic")+")");
      return result.stdout;
    };
    const admission=guardName?run(guardSource,index.declarations.length):Buffer.alloc(0),
      computation=output?run(outputSource,index.declarations.length):run(source,ordinal),
      element=output?.kind==="stream"?run(outputSource,index.declarations.length+1):Buffer.alloc(0);
    // Link only independently checked demands; the entry decoder
    // discovers their boundaries from actual call instructions.
    const kernel={bytes:Buffer.concat([admission,computation,element]),
      entrypoints:{...(guardName?{[guardName]:0}:{}),[name]:admission.length,
        ...(output?.kind==="stream"?{[output.elementName]:admission.length+computation.length}:{})}};
    const image=linkLinuxRegionPlan({...plan,kernel},{isolate});
    const manifest=checkLinuxRegionImage(plan,image,{isolate});
    if(isolate&&!manifest.runtime.isolation)fail("requested effect boundary was not established");
    return {image,manifest};
  }finally{rmSync(dir,{recursive:true,force:true});}
}
