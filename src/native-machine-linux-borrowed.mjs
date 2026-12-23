// Build a source-owned region kernel and its total admission guard in
// the same freestanding compiler. The host links checked entry fragments;
// neither the computation nor the guard is emitted by the record backend.
import {compileNative} from "./native-language.mjs";
import {renderNativeDeclaration} from "./native-source.mjs";
import {nativeSourceTransport,withNativeSourceCompiler} from "./native-machine-linux-source.mjs";
import {linuxBorrowedRegionPlan} from "./native-machine-linux-borrowed-domain.mjs";
import {linkLinuxRegionPlan} from "./native-machine-linux-regions.mjs";
import {checkLinuxRegionImage} from "./native-machine-linux-regions-verify.mjs";

const fail=message=>{throw new Error("GS source Linux region: "+message);};
export function compileNativeLinuxBorrowed(input,name,{isolate=false,compilerImage,source:originalSource,enableSpans=true}={}){
  if(typeof isolate!=="boolean")fail("invalid isolation option");
  const {program:original,source,index}=nativeSourceTransport(input,originalSource);
  const plan=linuxBorrowedRegionPlan(original,name,{enableSpans}),
    {program,fn,guardName,borrowed}=plan,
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
    const names=output.demandNames;
    const declarations=names.map(n=>output.program.functions.find(f=>f.name===n));
    const clauses=index.declarations[ordinal].clauses,
      body=clauses.find(c=>c.kind==="body");
    // Preserve the original lexical expression, including match arms.
    // Rendering its lowered graph can introduce synthetic inactive
    // payloads and lose source constructs the freestanding compiler
    // already handles. The typed hash still checks every projection.
    const render=f=>{
      if(!body||f.name!==output.lengthName&&f.name!==output.elementName)return renderNativeDeclaration(f,{bindings:true});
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
  return withNativeSourceCompiler("compiler-region",compilerImage,run=>{
    const admission=guardName?run(guardSource,index.declarations.length):Buffer.alloc(0),
      parts=[admission],entrypoints={...(guardName?{[guardName]:0}:{})};
    let at=admission.length;
    const names=output?.demandNames??[name];
    for(const [i,demand] of names.entries()){
      const bytes=output?run(outputSource,index.declarations.length+i):run(source,ordinal);
      entrypoints[i===0?name:demand]=at;parts.push(bytes);at+=bytes.length;
    }
    // The independent decoder derives all actual call boundaries.
    const kernel={bytes:Buffer.concat(parts),entrypoints};
    const image=linkLinuxRegionPlan({...plan,kernel},{isolate});
    const manifest=checkLinuxRegionImage(plan,image,{isolate});
    if(isolate&&!manifest.runtime.isolation)fail("requested effect boundary was not established");
    return {image,manifest};
  });
}
