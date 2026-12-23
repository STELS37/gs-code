#!/usr/bin/env node
// Standalone ZERO-DEPENDENCY CLI & MCP runner for GS Code.
// Uses ONLY Node.js built-ins (`node:*`) and native GS modules — runs with 0 npm packages (`node_modules` not needed).
import {chmodSync,copyFileSync,existsSync,mkdirSync,readdirSync,readFileSync,statSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {
  diagnoseAnyNativeSource,
  summarizeAnyNativeSource,
  sliceNativeSource,
  verifyNativeProject
} from "./native-unified.mjs";
import {UnifiedProofCache} from "./native-unified-cache.mjs";
import {createZeroDepMcpServer,serveZeroDepStdio} from "./zero-dep-mcp.mjs";
import {auditZeroDependencyElf,compileGsWithPureNativeElf,DEFAULT_PURE_GS_COMPILER} from "./migration-pure-gs-backend.mjs";
import {compileNativeLinuxHttp} from "./native-machine-linux-http.mjs";

export function auditZeroDepBoundary(srcDir){
  const files=[];
  function walk(dir){
    for(const entry of readdirSync(dir,{withFileTypes:true})){
      if(entry.name==="node_modules"||entry.name===".git")continue;
      const full=path.join(dir,entry.name);
      if(entry.isDirectory())walk(full);
      else if(entry.isFile()&&entry.name.endsWith(".mjs"))files.push(full);
    }
  }
  walk(srcDir);
  const externalByPkg=Object.create(null);
  const dynamicByPkg=Object.create(null);
  const requireByPkg=Object.create(null);
  let zeroDepCount=0;
  let externalDepCount=0;
  let strictZeroDepCount=0;
  const externalFiles=[];
  const dynamicExternalFiles=[];
  const requireExternalFiles=[];

  const importRe=/^[ \t]*(?:import|export)\s+(?:[^"'\n]*?\s+from\s+)?["']([^"']+)["']/gm;
  const dynImportRe=/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;
  const reqRe=/\b(?:_tsR|r)equire\s*\(\s*["']([^"']+)["']\s*\)/g;
  const extractPkg=spec=>{
    if(!spec||spec.startsWith(".")||spec.startsWith("/")||spec.startsWith("node:")||spec.startsWith("file:"))return null;
    return spec.startsWith("@")?spec.split("/").slice(0,2).join("/"):spec.split("/")[0];
  };
  for(const f of files.sort()){
    const text=readFileSync(f,"utf8");
    const rel=path.relative(srcDir,f);
    const staticPkgs=new Set();
    const dynPkgs=new Set();
    const reqPkgs=new Set();
    let m;
    importRe.lastIndex=0;
    while((m=importRe.exec(text))!==null){const p=extractPkg(m[1]);if(p)staticPkgs.add(p);}
    dynImportRe.lastIndex=0;
    while((m=dynImportRe.exec(text))!==null){const p=extractPkg(m[1]);if(p)dynPkgs.add(p);}
    reqRe.lastIndex=0;
    while((m=reqRe.exec(text))!==null){const p=extractPkg(m[1]);if(p)reqPkgs.add(p);}
    if(staticPkgs.size===0){
      zeroDepCount++;
    }else{
      externalDepCount++;
      externalFiles.push({file:rel,packages:[...staticPkgs].sort()});
      for(const p of staticPkgs)externalByPkg[p]=(externalByPkg[p]??0)+1;
    }
    if(dynPkgs.size>0){
      dynamicExternalFiles.push({file:rel,packages:[...dynPkgs].sort()});
      for(const p of dynPkgs)dynamicByPkg[p]=(dynamicByPkg[p]??0)+1;
    }
    if(reqPkgs.size>0){
      requireExternalFiles.push({file:rel,packages:[...reqPkgs].sort()});
      for(const p of reqPkgs)requireByPkg[p]=(requireByPkg[p]??0)+1;
    }
    if(staticPkgs.size===0&&dynPkgs.size===0&&reqPkgs.size===0)strictZeroDepCount++;
  }
  return {
    schema:"gs-code/zero-dep-audit-v1",
    totalMjsFiles:files.length,
    zeroDepFiles:zeroDepCount,
    externalDepFiles:externalDepCount,
    zeroDepPct:files.length?Number(((zeroDepCount/files.length)*100).toFixed(1)):100,
    strictZeroDepFiles:strictZeroDepCount,
    strictZeroDepPct:files.length?Number(((strictZeroDepCount/files.length)*100).toFixed(1)):100,
    externalByPackage:externalByPkg,
    dynamicByPackage:dynamicByPkg,
    requireByPackage:requireByPkg,
    externalFiles,
    dynamicExternalFiles,
    requireExternalFiles
  };
}

function parseFlags(args){
  const flags={};
  const positional=[];
  function nextVal(flag,i){
    if(i+1>=args.length)throw new Error(`Flag '${flag}' requires a value`);
    return args[i+1];
  }
  function nextInt(flag,i){
    const raw=nextVal(flag,i);
    const n=Number(raw);
    if(!Number.isInteger(n)||n<0)throw new Error(`Flag '${flag}' requires a non-negative integer, got '${raw}'`);
    return n;
  }
  for(let i=0;i<args.length;i++){
    const a=args[i];
    if(a==="--verify")flags.verify=true;
    else if(a==="--no-verify")flags.verify=false;
    else if(a==="--repair")flags.repair=true;
    else if(a==="--auto-fix")flags.autoFix=true;
    else if(a==="--no-cache")flags.cache=false;
    else if(a==="--cache-file"){flags.cacheFile=nextVal(a,i);i++;}
    else if(a==="--solver"){flags.solver=nextVal(a,i);i++;}
    else if(a==="--out"){flags.out=nextVal(a,i);i++;}
    else if(a==="--transport"){flags.transport=nextVal(a,i);i++;}
    else if(a==="--host"){flags.host=nextVal(a,i);i++;}
    else if(a==="--port"){flags.port=nextInt(a,i);i++;}
    else if(a==="--backlog"){flags.backlog=nextInt(a,i);i++;}
    else if(a==="--keep-alive")flags.keepAlive=true;
    else if(a==="--reuse-port")flags.reusePort=true;
    else positional.push(a);
  }
  return {flags,positional};
}

const FORBIDDEN_DIST_EXACT=new Set([
  "/","/bin","/boot","/dev","/etc","/home","/lib","/lib64","/media","/mnt","/opt","/proc",
  "/root","/run","/sbin","/srv","/srv/projects","/srv/artifacts","/sys","/tmp","/usr","/var"
]);

export function assertSafeDistOutDir(outDir,absSrc){
  if(typeof outDir!=="string"||!outDir.trim()){
    const err=new Error("Refusing to pack zero-dep distribution: output directory is empty");
    err.code="UNSAFE_DIST_OUT_DIR";
    throw err;
  }
  if(outDir.includes("\0")){
    const err=new Error("Refusing to pack zero-dep distribution: output directory contains NUL byte");
    err.code="UNSAFE_DIST_OUT_DIR";
    throw err;
  }
  const absOut=path.resolve(outDir);
  const rootDir=path.parse(absOut).root;
  const sysTmp=path.resolve(tmpdir());
  const cwdDir=path.resolve(process.cwd());
  const repoRoot=path.dirname(absSrc);
  const unsafeReason=
    absOut===rootDir?"filesystem root '/'":
    FORBIDDEN_DIST_EXACT.has(absOut)?`forbidden system directory '${absOut}'`:
    path.dirname(absOut)===rootDir?`top-level root child '${absOut}' (use a dedicated subdirectory like /tmp/gs-dist-*)`:
    absOut===sysTmp?`system temp root '${absOut}' (use a dedicated subdirectory)`:
    absOut===cwdDir?`current working directory '${absOut}' (use a dedicated output directory)`:
    absOut===absSrc?`source directory '${absOut}'`:
    absOut===repoRoot?`repository root '${absOut}'`:
    absSrc.startsWith(absOut+path.sep)?`ancestor of source directory '${absOut}'`:
    absOut.startsWith(absSrc+path.sep)?`subdirectory inside source tree '${absOut}'`:
    null;
  if(unsafeReason){
    const err=new Error(`Refusing to pack zero-dep distribution into ${unsafeReason}`);
    err.code="UNSAFE_DIST_OUT_DIR";
    throw err;
  }
  return absOut;
}

export function packZeroDepDistribution(outDir,{srcRoot=path.dirname(fileURLToPath(import.meta.url))}={}){
  const absSrc=path.resolve(srcRoot);
  const absOut=assertSafeDistOutDir(outDir,absSrc);
  const seen=new Set();
  const external=[];
  function walk(file){
    const abs=path.resolve(file);
    if(seen.has(abs)||!existsSync(abs))return;
    seen.add(abs);
    const text=readFileSync(abs,"utf8");
    const importRe=/(?:import|export)\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g;
    let m;
    while((m=importRe.exec(text))!==null){
      const spec=m[1];
      if(spec.startsWith(".")){
        walk(path.resolve(path.dirname(abs),spec));
      }else if(!spec.startsWith("node:")){
        external.push({file:path.relative(absSrc,abs),spec});
      }
    }
  }
  walk(path.join(absSrc,"native-zero-cli.mjs"));
  walk(path.join(absSrc,"zero-dep-mcp.mjs"));
  if(external.length){
    return {ok:false,error:"External npm dependencies found in zero-dep closure",external};
  }
  mkdirSync(path.join(absOut,"src"),{recursive:true});
  let totalBytes=0;
  for(const absFile of [...seen].sort()){
    const rel=path.relative(absSrc,absFile);
    const dest=path.join(absOut,"src",rel);
    mkdirSync(path.dirname(dest),{recursive:true});
    copyFileSync(absFile,dest);
    totalBytes+=statSync(dest).size;
  }
  let compilerElfBytes=0;
  let compilerElfSha256=null;
  if(existsSync(DEFAULT_PURE_GS_COMPILER)){
    const relElf=path.relative(absSrc,DEFAULT_PURE_GS_COMPILER);
    if(relElf&&!relElf.startsWith("..")&&!path.isAbsolute(relElf)){
      const destElf=path.join(absOut,"src",relElf);
      mkdirSync(path.dirname(destElf),{recursive:true});
      copyFileSync(DEFAULT_PURE_GS_COMPILER,destElf);
      chmodSync(destElf,0o755);
      const elfBuf=readFileSync(destElf);
      compilerElfBytes=elfBuf.length;
      compilerElfSha256=createHash("sha256").update(elfBuf).digest("hex");
      totalBytes+=compilerElfBytes;
    }
  }
  let copiedGsFiles=0;
  for(const sub of ["selfhost","stdlib"]){
    const subDir=path.join(absSrc,sub);
    if(existsSync(subDir)){
      for(const entry of readdirSync(subDir,{withFileTypes:true})){
        if(entry.isFile()&&entry.name.endsWith(".gs")){
          const srcGs=path.join(subDir,entry.name);
          const destGs=path.join(absOut,"src",sub,entry.name);
          mkdirSync(path.dirname(destGs),{recursive:true});
          copyFileSync(srcGs,destGs);
          totalBytes+=statSync(destGs).size;
          copiedGsFiles++;
        }
      }
    }
  }
  const manifest={
    schema:"gs-code/zero-dep-dist-manifest-v1",
    generatedAt:new Date().toISOString(),
    nodeModulesPresent:false,
    packageJsonPresent:false,
    copiedMjsFiles:seen.size,
    copiedGsFiles,
    externalPackages:0,
    compilerElfIncluded:compilerElfBytes>0,
    compilerElfBytes,
    compilerElfSha256,
    totalBytes
  };
  writeFileSync(path.join(absOut,"zero-dep-manifest.json"),JSON.stringify(manifest,null,2)+"\n","utf8");
  return {ok:true,outDir:absOut,...manifest};
}

export async function runZeroCli(argv=process.argv.slice(2)){
  const [cmd,...rest]=argv;
  if(!cmd||cmd==="--help"||cmd==="-h"){
    return {
      ok:true,
      usage:"gs-zero <audit|diagnose|outline|slice|repair|compile-elf|compile-http-elf|elf-audit|pack-zero-dist|mcp|dep-audit> [target] [--verify] [--repair] [--auto-fix] [--cache-file path] [--solver native|auto|z3] [--out path] [--transport listen|socket|stdio] [--host 127.0.0.1] [--port 8080] [--keep-alive] [--reuse-port]"
    };
  }
  if(cmd==="mcp"){
    const server=createZeroDepMcpServer();
    serveZeroDepStdio(server);
    return {ok:true,mode:"mcp-stdio-running"};
  }
  const {flags,positional}=parseFlags(rest);
  if(cmd==="dep-audit"){
    const target=path.resolve(positional[0]??"src");
    return auditZeroDepBoundary(target);
  }
  if(cmd==="elf-audit"){
    const target=positional[0];
    if(!target)throw new Error("elf-audit requires an ELF file path");
    return auditZeroDependencyElf(path.resolve(target));
  }
  if(cmd==="pack-zero-dist"){
    const outDir=positional[0];
    if(!outDir)throw new Error("pack-zero-dist requires an output directory path");
    return packZeroDepDistribution(outDir);
  }
  if(cmd==="compile-http-elf"){
    const file=positional[0];
    const entry=positional[1];
    if(!file||!entry)throw new Error("compile-http-elf requires <file.gs> <handler_fn>");
    const absFile=path.resolve(file);
    const source=readFileSync(absFile,"utf8");
    const opts={};
    if(flags.transport)opts.transport=flags.transport;
    if(flags.host)opts.host=flags.host;
    if(Number.isFinite(flags.port))opts.port=flags.port;
    if(Number.isFinite(flags.backlog))opts.backlog=flags.backlog;
    if(flags.keepAlive)opts.keepAlive=true;
    if(flags.reusePort)opts.reusePort=true;
    const t0=performance.now();
    const {image,manifest}=compileNativeLinuxHttp(source,entry,opts);
    const compileMs=Number((performance.now()-t0).toFixed(3));
    const audit=auditZeroDependencyElf(image);
    const sha256=createHash("sha256").update(image).digest("hex");
    let outFile=null;
    if(flags.out){
      outFile=path.resolve(flags.out);
      mkdirSync(path.dirname(outFile),{recursive:true});
      writeFileSync(outFile,image);
      chmodSync(outFile,0o755);
    }
    return {
      ok:audit.ok,
      entry,
      bytes:image.length,
      compileMs,
      sha256,
      audit,
      manifest,
      outFile
    };
  }
  if(cmd==="compile-elf"){
    const file=positional[0];
    const entry=positional[1];
    if(!file||!entry)throw new Error("compile-elf requires <file.gs> <entry_fn>");
    const absFile=path.resolve(file);
    const source=readFileSync(absFile,"utf8");
    const res=compileGsWithPureNativeElf(source,entry);
    if(!res.ok)return res;
    const sha256=createHash("sha256").update(res.image).digest("hex");
    let outFile=null;
    if(flags.out){
      outFile=path.resolve(flags.out);
      mkdirSync(path.dirname(outFile),{recursive:true});
      writeFileSync(outFile,res.image);
      chmodSync(outFile,0o755);
    }
    return {
      ok:true,
      entry,
      bytes:res.bytes,
      compileMs:res.compileMs,
      sha256,
      compilerBytes:res.compilerBytes,
      audit:res.audit,
      independentVerification:res.independentVerification,
      outFile
    };
  }
  if(cmd==="audit"){
    const target=positional.length>1?positional.map(p=>path.resolve(p)):path.resolve(positional[0]??"examples");
    const cache=new UnifiedProofCache();
    let loadedFromDisk=0;
    if(flags.cacheFile){
      const ld=cache.loadFromFile(path.resolve(flags.cacheFile));
      loadedFromDisk=ld.loaded??0;
    }
    const report=await verifyNativeProject(target,{
      verify:flags.verify??true,
      solver:flags.solver??"native",
      cache:flags.cache??true,
      proofCache:cache
    });
    if(flags.cacheFile)cache.saveToFile(path.resolve(flags.cacheFile));
    return {...report,diskCache:{file:flags.cacheFile??null,loadedEntries:loadedFromDisk,savedEntries:cache.entries.size}};
  }
  const file=positional[0];
  if(!file)throw new Error(`Command '${cmd}' requires a file path`);
  const absFile=path.resolve(file);
  const source=readFileSync(absFile,"utf8");
  if(cmd==="outline"){
    return summarizeAnyNativeSource(source,{targetFile:absFile});
  }
  if(cmd==="slice"){
    const targets=positional.slice(1);
    if(!targets.length)throw new Error("slice requires at least one target symbol/operation/flow");
    return sliceNativeSource(source,targets,{targetFile:absFile});
  }
  if(cmd==="diagnose"||cmd==="repair"){
    const cache=new UnifiedProofCache();
    if(flags.cacheFile)cache.loadFromFile(path.resolve(flags.cacheFile));
    const res=await diagnoseAnyNativeSource(source,{
      verify:flags.verify??(cmd==="repair"),
      repair:flags.repair??(cmd==="repair"),
      autoFix:flags.autoFix??false,
      solver:flags.solver??"native",
      targetFile:absFile,
      cache:flags.cache??true,
      proofCache:cache
    });
    if(flags.cacheFile)cache.saveToFile(path.resolve(flags.cacheFile));
    return res;
  }
  throw new Error(`Unknown command: ${cmd}`);
}

const isMain=process.argv[1]&&path.resolve(process.argv[1])===path.resolve(fileURLToPath(import.meta.url));
if(isMain){
  try{
    const result=await runZeroCli();
    if(result?.mode!=="mcp-stdio-running"){
      process.stdout.write(JSON.stringify(result,null,2)+"\n");
      if(result&&result.ok===false)process.exitCode=1;
      if(result&&typeof result.failedCount==="number"&&result.failedCount>0)process.exitCode=1;
    }
  }catch(error){
    process.stderr.write(JSON.stringify({ok:false,error:String(error?.message??error)})+"\n");
    process.exitCode=1;
  }
}
