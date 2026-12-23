// Automatic symbol-graph module dependency resolver for GS Code.
// Indexes top-level `fn` definitions across repository roots (`src/selfhost`, `src/stdlib`, `examples`)
// and computes minimal topologically ordered prelude files (or contract-only external signatures)
// for any target `.gs` source without requiring manual `--with` flags.
import {readdirSync,readFileSync,statSync} from "node:fs";
import path from "node:path";
import {splitTopLevelDeclarations} from "./native-diagnostics.mjs";

const BUILTIN_CALLS=new Set([
  "text_len","text_at","text_slice","text_concat","text_index","text_eq",
  "ints","ints_len","ints_get","ints_set","ints_push","ints_slice","ints_concat","ints_eq",
  "seq","seq_len","seq_get","seq_set","seq_concat","seq_slice",
  "map","map_ints","fold","fold_ints","iterate","record","choice","is","as",
  "if","let","in","requires","ensures","fn","true","false","int","bool","text"
]);

function stripCommentsAndStrings(src){
  let out="",inStr=false,esc=false,inLine=false,inBlock=false;
  for(let i=0;i<src.length;i++){
    const c=src[i],n=src[i+1];
    if(inLine){if(c==="\n"){inLine=false;out+="\n";}else out+=" ";continue;}
    if(inBlock){if(c==="*"&&n==="/"){inBlock=false;out+="  ";i++;}else out+=(c==="\n"?"\n":" ");continue;}
    if(inStr){
      if(esc){esc=false;out+=" ";}
      else if(c==="\\"){esc=true;out+=" ";}
      else if(c==='"'){inStr=false;out+='"';}
      else out+=(c==="\n"?"\n":" ");
      continue;
    }
    if(c==="/"&&n==="/"){inLine=true;out+="  ";i++;continue;}
    if(c==="/"&&n==="*"){inBlock=true;out+="  ";i++;continue;}
    if(c==='"'){inStr=true;out+='"';continue;}
    out+=c;
  }
  return out;
}

export function extractPureModuleSymbols(source){
  const decls=splitTopLevelDeclarations(source);
  const defined=new Set();
  const signatures=new Map();
  const called=new Set();
  const fnCalls=new Map();

  for(const d of decls){
    const clean=stripCommentsAndStrings(d.text);
    const m=/^\s*fn\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(clean);
    if(!m)continue;
    const name=m[1];
    defined.add(name);
    // Extract contract-preserving header up to top-level `=`
    let eqIdx=-1,depth=0;
    for(let i=0;i<clean.length;i++){
      const c=clean[i];
      if(c==="("||c==="["||c==="{")depth++;
      else if(c===")"||c==="]"||c==="}")depth--;
      else if(c==="="&&depth===0&&clean[i-1]!=="="&&clean[i+1]!=="="&&clean[i-1]!=="!"&&clean[i-1]!=="<"&&clean[i-1]!==">"){
        eqIdx=i;break;
      }
    }
    const header=(eqIdx!==-1?d.text.slice(0,eqIdx):d.text).trim().replace(/\s+/g," ")+";";
    signatures.set(name,header);

    const calls=new Set();
    const re=/\b([A-Za-z_][A-Za-z_0-9]*)\s*\(/g;
    let cm;
    while((cm=re.exec(clean))!==null){
      const callee=cm[1];
      if(callee!==name&&!BUILTIN_CALLS.has(callee)){
        calls.add(callee);
        called.add(callee);
      }
    }
    fnCalls.set(name,calls);
  }
  const externalCalls=[...called].filter(c=>!defined.has(c)).sort();
  return {defined,signatures,externalCalls,fnCalls};
}

export function buildModuleSymbolIndex({
  rootDir=process.cwd(),
  searchDirs=["src/selfhost","src/stdlib","examples"]
}={}){
  const files=new Map(); // relPath -> { relPath, absPath, source, defined, signatures, externalCalls }
  const symbolToFiles=new Map(); // symbol -> [relPath, ...] (priority ordered by searchDirs)

  for(const dir of searchDirs){
    const absDir=path.resolve(rootDir,dir);
    let entries=[];
    try{entries=readdirSync(absDir);}catch{continue;}
    for(const name of entries.sort()){
      if(!name.endsWith(".gs"))continue;
      const absPath=path.join(absDir,name);
      try{if(!statSync(absPath).isFile())continue;}catch{continue;}
      const source=readFileSync(absPath,"utf8");
      const relPath=path.relative(rootDir,absPath);
      const info=extractPureModuleSymbols(source);
      if(info.defined.size===0)continue;
      files.set(relPath,{relPath,absPath,source,...info});
      for(const sym of info.defined){
        if(!symbolToFiles.has(sym))symbolToFiles.set(sym,[]);
        symbolToFiles.get(sym).push(relPath);
      }
    }
  }
  return {rootDir,searchDirs,files,symbolToFiles};
}

// Resolve minimal topologically-ordered prelude files for `source`
export function resolveModulePreludes(source,{
  targetFile=null,
  index=null,
  rootDir=process.cwd(),
  searchDirs=["src/selfhost","src/stdlib","examples"]
}={}){
  const idx=index??buildModuleSymbolIndex({rootDir,searchDirs});
  const targetRel=targetFile?path.relative(idx.rootDir,path.resolve(idx.rootDir,targetFile)):null;
  const targetInfo=extractPureModuleSymbols(source);

  const visited=new Set();
  const visiting=new Set();
  const ordered=[];
  const unresolved=new Set();

  function pickProvider(sym,requesterRel){
    const candidates=idx.symbolToFiles.get(sym)??[];
    const filtered=candidates.filter(f=>f!==requesterRel&&f!==targetRel);
    if(!filtered.length)return null;
    // Prefer same directory as requester if multiple providers exist
    if(requesterRel){
      const reqDir=path.dirname(requesterRel);
      const sameDir=filtered.find(f=>path.dirname(f)===reqDir);
      if(sameDir)return sameDir;
    }
    return filtered[0];
  }

  function visitFile(relPath){
    if(visited.has(relPath)||visiting.has(relPath))return;
    visiting.add(relPath);
    const mod=idx.files.get(relPath);
    if(mod){
      for(const sym of mod.externalCalls){
        const dep=pickProvider(sym,relPath);
        if(dep)visitFile(dep);
        else unresolved.add(sym);
      }
    }
    visiting.delete(relPath);
    visited.add(relPath);
    ordered.push(relPath);
  }

  for(const sym of targetInfo.externalCalls){
    const dep=pickProvider(sym,targetRel);
    if(dep)visitFile(dep);
    else unresolved.add(sym);
  }

  const preludeFiles=ordered.map(rel=>{
    const mod=idx.files.get(rel);
    return {path:rel,absPath:mod.absPath,source:mod.source,functionCount:mod.defined.size};
  });

  // Also collect direct external symbol signatures called by target (for ultra-compact slicing)
  const directExternalSignatures=[];
  for(const sym of targetInfo.externalCalls){
    const dep=pickProvider(sym,targetRel);
    if(dep){
      const sig=idx.files.get(dep)?.signatures.get(sym);
      if(sig)directExternalSignatures.push({symbol:sym,from:dep,signature:sig});
    }
  }

  return {
    preludeFiles,
    preludeSources:preludeFiles.map(f=>f.source),
    unresolvedSymbols:[...unresolved].sort(),
    directExternalSignatures
  };
}
