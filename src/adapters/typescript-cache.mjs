// Reuse the compiler's syntax trees within a capture session. The Program,
// module resolution and type checker remain fresh. Semantic fragments and
// empty semantic-diagnostic results share one observed dependency domain.
// Compiler trees belong to one capture owner (which can serve many agent
// sessions). They are not serialized to disk.
import {createRequire} from "node:module";
let _ts;
const _tsRequire=createRequire(import.meta.url);
function _loadTs(){if(!_ts)_ts=_tsRequire("typescript");return _ts;}
const ts=new Proxy({},{get(_t,p){const m=_loadTs(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs();},ownKeys(){return Reflect.ownKeys(_loadTs());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs(),p);}});
import path from "node:path";
import {hashObject} from "../snapshot.mjs";
import {projectTypeScriptFragments} from "./typescript-fragments.mjs";
import {typeScriptSourceHash} from "./typescript-lexical.mjs";
import {performance} from "node:perf_hooks";

const parseSettings=options=>typeof options==="object"?
  [options.languageVersion,options.impliedNodeFormat,options.jsDocParsingMode]:
  [options,undefined,undefined];

// The compiler retains its host. Keep this closure independent from
// incremental.previous and the semantic extraction's lexical environment.
function createSyntaxReader(read,old,next,counts){
  let failedRead=false;
  const getSourceFile=(fileName,options,onError,shouldCreateNewSourceFile)=>{
    let text;
    try{if(!read)throw Error("Compiler source reader closed");text=read(fileName);}
    catch(error){failedRead=true;onError?.(error.message);text="";}
    if(text===undefined)return undefined;
    const key=path.resolve(fileName),signature=JSON.stringify(parseSettings(options));
    const current=next.get(key),cached=old.get(key);
    const matches=e=>!shouldCreateNewSourceFile&&e?.signature===signature&&
      e.file.fileName===fileName&&e.file.text===text;
    const local=matches(current),hit=local?current.hit:matches(cached);
    const file=local?current.file:hit?cached.file:ts.createSourceFile(fileName,text,options,false);
    if(!local){
      if(hit)counts.reusedSyntaxTrees++;
      else counts.parsedSyntaxTrees++;
    }else counts.sameCaptureSyntaxHits=(counts.sameCaptureSyntaxHits??0)+1;
    next.set(key,{file,signature,hit});
    return file;
  };
  return {getSourceFile,failed:()=>failedRead,
    close(){read=undefined;old=undefined;}};
}

export function installSyntaxCache(host,parsed,incremental) {
  if(!incremental)return ()=>{};
  const settings=hashObject({options:{...parsed.options,configFile:undefined},
    references:parsed.projectReferences??[]});
  const previous=incremental.previous;
  // Source contents may change, but resolution/configuration inputs must
  // remain stable before reusing compiler-owned syntax/binding state.
  const sourceRead=({name,args})=>name==="ts.readFile"&&previous.paths.has(path.resolve(args[0]));
  const reusable=previous?.settings===settings&&incremental.matchesExcept(sourceRead);
  // TypeScript's official oldProgram path may reuse module/package
  // resolutions. Its skipped host observations must remain part of the
  // new receipt. Only a live, same-owner program can use this path.
  const oldProgram=reusable&&!previous.portable&&previous.program&&
    incremental.inherit?.(sourceRead)?previous.program:undefined;
  const old=reusable&&!previous.portable?previous.files:new Map(),next=new Map();
  const counts={parsedSyntaxTrees:0,reusedSyntaxTrees:0,parsedProjectFiles:0,reusedProjectFiles:0,
    reuseMode:reusable&&!previous.portable?"syntax":"cold"};
  const reader=createSyntaxReader(host.readFile.bind(host),old,next,counts);
  host.getSourceFile=reader.getSourceFile;
  const save=(program,projectSources,semantic)=>{
    counts.compilerProgramReuse=save.usedOldProgram?"complete":"none";
    const sourceFiles=new Set(program.getSourceFiles());
    const project=new Set(projectSources);
    // Exclude compiler redirects and discarded source trees.
    for(const [key,entry] of next) {
      if(!sourceFiles.has(entry.file)){next.delete(key);continue;}
      if(project.has(entry.file))counts[entry.hit?"reusedProjectFiles":"parsedProjectFiles"]++;
    }
    if(!reader.failed()){
      // These are observable workload quantities, not a measurement of V8
      // retained heap. The shared resource owner uses a documented estimate.
      const syntaxNodes=program.getNodeCount(),sourceUtf16Bytes=[...next.values()].reduce((n,e)=>n+e.file.text.length*2,0);
      const lexicalDeclarations=[...(semantic?.fragments?.values()??[])].reduce((n,f)=>n+f.declarations.length,0);
      let dependencyBytes=0;
      for(const facts of semantic?.resolutionFacts?.values()??[])dependencyBytes+=64+facts.reduce((n,f)=>n+f.length*2+32,0);
      for(const map of [semantic?.dependencies,semantic?.reverse])for(const row of map?.values()??[])dependencyBytes+=64+row.length*16;
      const residency={compilerInputs:next.size,syntaxNodes,sourceUtf16Bytes,lexicalDeclarations,
        estimatedBytes:sourceUtf16Bytes+syntaxNodes*192+lexicalDeclarations*256+next.size*4096+dependencyBytes};
      incremental.save({settings,files:next,paths:new Set(next.keys()),semantic,residency,
        ...(save.structure?{program:save.structure}:{})},counts);
    }
    reader.close();
  };
  save.previous=reusable?previous?.semantic:undefined;
  save.oldProgram=oldProgram;
  save.usedOldProgram=false;
  save.dropInherited=incremental.dropInherited;
  save.versionOf=sf=>{
    const entry=next.get(path.resolve(sf.fileName));
    if(entry?.file!==sf)return undefined;
    return {fileName:sf.fileName,signature:entry.signature,textHash:typeScriptSourceHash(sf)};
  };
  save.counts=counts;
  return save;
}

const sameRow=(a,b)=>!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
function reverseDependencies(dependencies){
  const reverse=new Map();
  for(const [owner,targets] of dependencies)for(const target of targets){
    if(!reverse.has(target))reverse.set(target,[]);
    reverse.get(target).push(owner);
  }
  return reverse;
}
// Update only affected reverse rows. Both prior and new edges remain
// available for invalidation, including removed imports and cycles.
function updateReverseDependencies(previous,changed){
  if(!changed.length)return previous;
  const next=new Map(previous),updates=new Map();
  const row=target=>{
    if(!updates.has(target))updates.set(target,new Set(previous.get(target)??[]));
    return updates.get(target);
  };
  for(const {id,before,after} of changed){
    const old=new Set(before),now=new Set(after);
    for(const target of old)if(!now.has(target))row(target).delete(id);
    for(const target of now)if(!old.has(target))row(target).add(id);
  }
  for(const [target,owners] of updates){
    if(owners.size)next.set(target,[...owners].sort());else next.delete(target);
  }
  return next;
}

// Derive the dependency domain from the compiler's actual module/type
// resolutions, not source-text import guesses or a previous GS edge set.
// External declarations and files that contribute to global scope are
// shared inputs to every module. Their transitive dependencies are shared
// too. A module augmentation can affect otherwise unrelated importers.
export function planSemanticReuse(program,sources,previous,{versionOf,relative}={}){
  const started=performance.now();
  const all=program.getSourceFiles(),project=new Set(sources);
  const key=sf=>path.resolve(sf.fileName);
  const files=new Map(all.map(sf=>[key(sf),sf]));
  const order=[...files.keys()];
  const dependencies=new Map(),resolutions=new Map(),resolutionFacts=new Map(),global=new Set();
  const sameMembership=!!previous?.complete&&order.length===previous.order.length&&order.every((id,i)=>id===previous.order[i]);
  const changedRows=[];
  let reusedDependencyRows=0,reusedResolutionRows=0,hashedResolutionRows=0;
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
    const targets=[...deps].sort(),before=sameMembership?previous.dependencies.get(id):undefined;
    if(sameRow(targets,before)){
      dependencies.set(id,before);reusedDependencyRows++;
    }else{
      dependencies.set(id,targets);
      if(sameMembership)changedRows.push({id,before:before??[],after:targets});
    }
    resolved.sort();
    const priorFacts=sameMembership?previous.resolutionFacts?.get(id):undefined;
    if(sameRow(resolved,priorFacts)){
      resolutionFacts.set(id,priorFacts);resolutions.set(id,previous.resolutions.get(id));
      reusedResolutionRows++;
    }else{
      resolutionFacts.set(id,resolved);resolutions.set(id,hashObject(resolved));hashedResolutionRows++;
    }
  }
  // No stale resolution fact is accepted merely because its source is
  // unchanged: the current compiler supplies every module/symbol target.
  const priorReverse=sameMembership?(previous.reverse??reverseDependencies(previous.dependencies)):undefined;
  const reverse=complete&&priorReverse?updateReverseDependencies(priorReverse,changedRows):reverseDependencies(dependencies);
  const state={files,order,dependencies,resolutions,resolutionFacts,reverse,global,complete};
  const reuse=new Map(),reasons=[],clean=new Set();
  if(!previous?.complete||!complete)reasons.push(complete?"no-prior-domain":"incomplete-compiler-domain");
  else if(order.length!==previous.order.length||order.some((f,i)=>f!==previous.order[i]))
    reasons.push("compiler-input-membership-or-order-changed");
  else {
    const dirty=new Set();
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
    }
    const pending=[...dirty];
    for(let i=0;i<pending.length;i++){
      const id=pending[i],current=reverse.get(id)??[],prior=priorReverse.get(id)??[];
      for(const owners of current===prior?[current]:[current,prior])for(const owner of owners)
        if(!dirty.has(owner)){dirty.add(owner);pending.push(owner);}
    }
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
    semanticReasons:reasons,reusedDependencyRows,changedDependencyRows:sameMembership?changedRows.length:dependencies.size,
    reusedResolutionRows,hashedResolutionRows,
    reverseIndexMode:!complete?"incomplete":!priorReverse?"full":changedRows.length?"incremental":"reused",
    dependencyMs:Math.round((performance.now()-started)*100)/100}};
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
    versions.push([id,{fileName:sf.fileName,signature:entry.signature,textHash:typeScriptSourceHash(sf)}]);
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
