// Reuse the compiler's syntax trees within a capture session. The Program,
// module resolution, type checker, diagnostics and GS Code facts are rebuilt.
// Compiler trees are not shared across sessions or persisted to disk.
import ts from "typescript";
import path from "node:path";
import {hashObject} from "../snapshot.mjs";

const parseSettings=options=>typeof options==="object"?
  [options.languageVersion,options.impliedNodeFormat,options.jsDocParsingMode]:
  [options,undefined,undefined];

export function installSyntaxCache(host,parsed,incremental) {
  if(!incremental)return ()=>{};
  const settings=hashObject({options:{...parsed.options,configFile:undefined},
    references:parsed.projectReferences??[]});
  const previous=incremental.previous;
  // Source contents may change, but resolution/configuration inputs must
  // remain stable before reusing compiler-owned syntax/binding state.
  const reusable=previous?.settings===settings&&incremental.matchesExcept(
    ({name,args})=>name==="ts.readFile"&&previous.paths.has(path.resolve(args[0])));
  const old=reusable?previous.files:new Map(),next=new Map();
  const counts={parsedSyntaxTrees:0,reusedSyntaxTrees:0,parsedProjectFiles:0,reusedProjectFiles:0,
    reuseMode:reusable?"syntax":"cold"};
  let failedRead=false;
  host.getSourceFile=(fileName,options,onError,shouldCreateNewSourceFile)=>{
    let text;
    try{text=host.readFile(fileName);}
    catch(error){failedRead=true;onError?.(error.message);text="";}
    if(text===undefined)return undefined;
    const key=path.resolve(fileName),signature=JSON.stringify(parseSettings(options));
    const cached=old.get(key);
    const hit=!shouldCreateNewSourceFile&&cached?.signature===signature&&
      cached.file.fileName===fileName&&cached.file.text===text;
    const file=hit?cached.file:ts.createSourceFile(fileName,text,options,false);
    if(hit)counts.reusedSyntaxTrees++;
    else counts.parsedSyntaxTrees++;
    next.set(key,{file,signature,hit});
    return file;
  };
  return (program,projectSources)=>{
    const sourceFiles=new Set(program.getSourceFiles());
    const project=new Set(projectSources);
    // Exclude compiler redirects and discarded source trees.
    for(const [key,entry] of next) {
      if(!sourceFiles.has(entry.file)){next.delete(key);continue;}
      if(project.has(entry.file))counts[entry.hit?"reusedProjectFiles":"parsedProjectFiles"]++;
    }
    if(!failedRead)incremental.save({settings,files:next,paths:new Set(next.keys())},counts);
  };
}
