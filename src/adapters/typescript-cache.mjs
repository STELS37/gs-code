// Reuse the compiler's syntax trees within a capture session. The Program,
// module resolution and type checker remain fresh. Semantic fragments and
// empty semantic-diagnostic results share one observed dependency domain.
// Compiler trees belong to one capture owner (which can serve many agent
// sessions). They are not serialized to disk.
import ts from "typescript";
import path from "node:path";
import {hashObject,digest} from "../snapshot.mjs";
import {projectTypeScriptFragments} from "./typescript-fragments.mjs";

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
  const old=reusable&&!previous.portable?previous.files:new Map(),next=new Map();
  const counts={parsedSyntaxTrees:0,reusedSyntaxTrees:0,parsedProjectFiles:0,reusedProjectFiles:0,
    reuseMode:reusable&&!previous.portable?"syntax":"cold"};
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
  const save=(program,projectSources,semantic)=>{
    const sourceFiles=new Set(program.getSourceFiles());
    const project=new Set(projectSources);
    // Exclude compiler redirects and discarded source trees.
    for(const [key,entry] of next) {
      if(!sourceFiles.has(entry.file)){next.delete(key);continue;}
      if(project.has(entry.file))counts[entry.hit?"reusedProjectFiles":"parsedProjectFiles"]++;
    }
    if(!failedRead){
      // These are observable workload quantities, not a measurement of V8
      // retained heap. The shared resource owner uses a documented estimate.
      const syntaxNodes=program.getNodeCount(),sourceUtf16Bytes=[...next.values()].reduce((n,e)=>n+e.file.text.length*2,0);
      const lexicalDeclarations=[...(semantic?.fragments?.values()??[])].reduce((n,f)=>n+f.declarations.length,0);
      const residency={compilerInputs:next.size,syntaxNodes,sourceUtf16Bytes,lexicalDeclarations,
        estimatedBytes:sourceUtf16Bytes+syntaxNodes*192+lexicalDeclarations*256+next.size*4096};
      incremental.save({settings,files:next,paths:new Set(next.keys()),semantic,residency},counts);
    }
  };
  save.previous=reusable?previous?.semantic:undefined;
  save.versionOf=sf=>{
    const entry=next.get(path.resolve(sf.fileName));
    if(entry?.file!==sf)return undefined;
    return {fileName:sf.fileName,signature:entry.signature,textHash:digest(sf.text)};
  };
  save.counts=counts;
  return save;
}

// Derive the dependency domain from the compiler's actual module/type
// resolutions, not source-text import guesses or a previous GS edge set.
// External declarations and files that contribute to global scope are
// shared inputs to every module. Their transitive dependencies are shared
// too. A module augmentation can affect otherwise unrelated importers.
export function planSemanticReuse(program,sources,previous,{versionOf,relative}={}){
  const all=program.getSourceFiles(),project=new Set(sources);
  const key=sf=>path.resolve(sf.fileName);
  const files=new Map(all.map(sf=>[key(sf),sf]));
  const order=[...files.keys()];
  const dependencies=new Map(),resolutions=new Map(),global=new Set();
  let complete=files.size===all.length&&
    typeof program.forEachResolvedModule==="function"&&
    typeof program.forEachResolvedTypeReferenceDirective==="function";
  const add=(set,name)=>{
    if(typeof name!=="string")return;
    const target=program.getSourceFile(name)??files.get(path.resolve(name));
    if(target&&files.get(key(target))===target){
      set.add(key(target));return key(target);
    }
    // Missing or compiler-redirected resolutions are not sufficient
    // evidence for a reusable semantic dependency domain.
    complete=false;
  };
  const checker=program.getTypeChecker();
  if(complete)for(const sf of all){
    const id=key(sf),deps=new Set(),resolved=[];
    // JavaScript/CommonJS expando and script bindings may be assembled
    // across files. Their semantic context is shared conservatively.
    if(!project.has(sf)||!ts.isExternalModule(sf)||sf.moduleAugmentations?.length||
       /\.[cm]?jsx?$/i.test(sf.fileName))global.add(id);
    if(!Array.isArray(sf.moduleAugmentations)||!Array.isArray(sf.imports))complete=false;
    const resolution=(kind,name,mode,target)=>{
      resolved.push(JSON.stringify([kind,name,mode??null,add(deps,target)??null]));
    };
    program.forEachResolvedModule((r,name,mode)=>resolution("module",name,mode,r.resolvedModule?.resolvedFileName),sf);
    program.forEachResolvedTypeReferenceDirective((r,name,mode)=>
      resolution("type",name,mode,r.resolvedTypeReferenceDirective?.resolvedFileName),sf);
    for(const ref of sf.referencedFiles??[])
      resolution("path",ref.fileName,null,path.resolve(path.dirname(sf.fileName),ref.fileName));
    // Like the compiler's builder dependency graph, include declaration
    // files of imported module symbols (including merged ambient modules).
    for(const literal of sf.imports??[]){
      const declarations=checker.getSymbolAtLocation(literal)?.declarations??[];
      const targets=[];
      for(const d of declarations){
        const owner=d.getSourceFile(),name=key(owner);
        if(files.get(name)!==owner){complete=false;continue;}
        deps.add(name);targets.push(name);
      }
      resolved.push(JSON.stringify(["symbol",literal.text,[...new Set(targets)].sort()]));
    }
    dependencies.set(id,[...deps].sort());
    resolutions.set(id,hashObject(resolved.sort()));
  }
  const state={files,order,dependencies,resolutions,global,complete};
  const reuse=new Map(),reasons=[],clean=new Set();
  if(!previous?.complete||!complete)reasons.push(complete?"no-prior-domain":"incomplete-compiler-domain");
  else if(order.length!==previous.order.length||order.some((f,i)=>f!==previous.order[i]))
    reasons.push("compiler-input-membership-or-order-changed");
  else {
    const dirty=new Set(),reverse=new Map();
    for(const id of order){
      const a=dependencies.get(id),b=previous.dependencies.get(id)??[];
      const current=files.get(id),oldVersion=previous.versions?.get(id);
      const version=previous.portable?versionOf?.(current):undefined;
      const sameSource=previous.portable?!!version&&!!oldVersion&&
        version.textHash===oldVersion.textHash&&version.signature===oldVersion.signature&&version.fileName===oldVersion.fileName:
        current===previous.files.get(id);
      if(!sameSource||a.length!==b.length||a.some((f,i)=>f!==b[i])||
         resolutions.get(id)!==previous.resolutions?.get(id)||
         global.has(id)!==previous.global.has(id))dirty.add(id);
      for(const dep of new Set([...a,...b])){
        if(!reverse.has(dep))reverse.set(dep,[]);
        reverse.get(dep).push(id);
      }
    }
    const pending=[...dirty];
    for(let i=0;i<pending.length;i++)for(const owner of reverse.get(pending[i])??[])
      if(!dirty.has(owner)){dirty.add(owner);pending.push(owner);}
    if([...dirty].some(id=>global.has(id)||previous.global.has(id)))
      reasons.push("shared-compiler-domain-changed");
    else {
      for(const id of order)if(!dirty.has(id))clean.add(id);
      if(previous.portable){
        const eligible=sources.filter(sf=>clean.has(key(sf)));
        if(eligible.length)try{
          const access=previous.openSnapshot();
          if(access.identity==="fragment"){
            for(const sf of eligible){
              const reference=access.fragment(relative(sf.fileName));
              if(!reference)throw Error("Missing persisted fragment");
              reuse.set(sf,{source:sf,reference,http:access.httpPorts(relative(sf.fileName))});
            }
          }else{
            const restored=projectTypeScriptFragments(access,eligible,relative);
            for(const [sf,fragment] of restored)reuse.set(sf,fragment);
          }
        }catch{reuse.clear();clean.clear();reasons.push("persisted-fragment-unavailable");}
      }else for(const sf of sources){
        const id=key(sf),fragment=previous.fragments?.get(id);
        if(clean.has(id)&&fragment?.source===sf)reuse.set(sf,fragment);
      }
    }
  }
  return {state,reuse,clean,stats:{semanticMode:reuse.size?(previous.portable?"persisted-dependency-fragments":"dependency-fragments"):"full",
    reusedSemanticFiles:reuse.size,analyzedSemanticFiles:sources.length-reuse.size,
    semanticReasons:reasons}};
}

// Portable cache state contains only source versions and the observed
// compiler domain. The semantic records themselves live in the graph store.
const portableSchema="gs-code/typescript-domain-v1";
export function exportTypeScriptDomain(state){
  const domain=state?.semantic;
  if(!domain?.complete||!state.files||!state.paths)return null;
  const versions=[];
  for(const id of domain.order){
    const sf=domain.files.get(id),entry=state.files.get(id);
    if(!sf||entry?.file!==sf)return null;
    versions.push([id,{fileName:sf.fileName,signature:entry.signature,textHash:digest(sf.text)}]);
  }
  return {schema:portableSchema,settings:state.settings,paths:[...state.paths],
    order:domain.order,versions,dependencies:[...domain.dependencies],
    resolutions:[...domain.resolutions],global:[...domain.global],
    zeroSemanticDiagnostics:[...(domain.zeroSemanticDiagnostics??[])].sort()};
}
export function restoreTypeScriptDomain(data,openSnapshot){
  if(data?.schema!==portableSchema||typeof data.settings!=="string"||
    !["paths","order","versions","dependencies","resolutions","global"].every(k=>Array.isArray(data[k])))return null;
  try{
    const paths=new Set(data.paths),order=data.order,versions=new Map(data.versions),
      dependencies=new Map(data.dependencies),resolutions=new Map(data.resolutions),global=new Set(data.global);
    const zeroSemanticDiagnostics=new Set(data.zeroSemanticDiagnostics??[]);
    if(data.zeroSemanticDiagnostics!==undefined&&(!Array.isArray(data.zeroSemanticDiagnostics)||
      zeroSemanticDiagnostics.size!==data.zeroSemanticDiagnostics.length||
      [...zeroSemanticDiagnostics].some(id=>!versions.has(id))))return null;
    if(new Set(order).size!==order.length||versions.size!==order.length||dependencies.size!==order.length||
      resolutions.size!==order.length||order.some(id=>!paths.has(id)||typeof versions.get(id)?.textHash!=="string"||
        typeof versions.get(id)?.fileName!=="string"||typeof versions.get(id)?.signature!=="string"||
        !Array.isArray(dependencies.get(id))||dependencies.get(id).some(dep=>!versions.has(dep))||
        typeof resolutions.get(id)!=="string")||[...global].some(id=>!versions.has(id)))return null;
    return {portable:true,settings:data.settings,paths,files:new Map(),
      semantic:{portable:true,complete:true,order,versions,dependencies,resolutions,global,zeroSemanticDiagnostics,openSnapshot}};
  }catch{return null;}
}
