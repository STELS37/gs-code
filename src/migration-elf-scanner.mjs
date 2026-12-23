// Zero-Rewrite Repository Scanner for GS Code.
// Walks a Python / TypeScript directory, discovers top-level functions via the
// real language parsers, classifies every function into:
//   - "verified-elf"    : lowered, natively proven (zero Z3), compiled & independently verified as Linux x86-64 ELF
//   - "candidate-gs-ir" : lowered cleanly to GS IR, awaiting domain bounds / unsupported ELF ABI
//   - "proof-failed"    : lowered to GS IR, contract proof did not succeed
//   - "retained-host"   : intentionally kept on host with exact blocker reason
// Optionally writes compiled ELFs + drop-in TypeScript & Python Strangler-Fig
// host bridges + unified service bundle barrels (bridges/index.mjs, bridges/gs_migrated.py).
import {mkdirSync,readdirSync,readFileSync,writeFileSync} from "node:fs";
import path from "node:path";
import {inspectPythonMigration,isMigrationPythonFile} from "./adapters/python-migration.mjs";
import {createTypeScriptMigrationWorkspace,isMigrationTypeScriptFile,parseTypeScriptMigration,
  typeScriptMigrationFunctions,typeScriptModuleSpecifiers,lowerTypeScriptClosure,typeScriptVersion} from "./adapters/typescript-migration.mjs";
import {lowerZeroTsFunction,parseZeroTs} from "./adapters/typescript-zero-frontend.mjs";
import {compileMigratedToLinuxElf} from "./migration-native-elf.mjs";
import {generateBundleIndexJs,generateBundleIndexPy,generatePythonBridge,
  generateResidentBundleIndexJs,generateResidentBundleIndexPy,
  generateResidentPythonBridge,generateResidentTypeScriptBridge,
  generateTypeScriptBridge} from "./migration-host-bridge.mjs";

const DEFAULT_SKIP_DIRS=new Set([
  ".git","node_modules","dist","build",".venv","venv","__pycache__",".next",".cache","coverage","out"
]);
const SUPPORTED_ELF_TYPES=new Set(["int","bool","text","ints"]);
function canUseResidentElf(parameters,resultType){
  const hasText=parameters.some(p=>p.type==="text");
  const hasInts=parameters.some(p=>p.type==="ints");
  return (hasText!==hasInts)&&["int","bool","ints"].includes(resultType);
}

function walkSourceFiles(rootDir,{skipDirs=DEFAULT_SKIP_DIRS,maxFiles=1000}={}){
  const files=[];
  function visit(dir){
    if(files.length>=maxFiles)return;
    let entries;
    try{entries=readdirSync(dir,{withFileTypes:true});}catch{return;}
    entries.sort((a,b)=>a.name.localeCompare(b.name));
    for(const entry of entries){
      if(files.length>=maxFiles)return;
      if(entry.isDirectory()){
        if(!skipDirs.has(entry.name))visit(path.join(dir,entry.name));
        continue;
      }
      if(!entry.isFile())continue;
      const full=path.join(dir,entry.name);
      if(isMigrationPythonFile(full)||isMigrationTypeScriptFile(full)){
        files.push(full);
      }
    }
  }
  visit(rootDir);
  return files;
}

function buildTypeScriptWorkspaceForRepo(tsEntries,{safeNumberAsInt=false}={}){
  const sources=new Map();
  const relSet=new Set();
  const parsed=new Map();
  for(const {relFile,source} of tsEntries){
    relSet.add(relFile);
    try{
      const sf=parseTypeScriptMigration(source,relFile);
      parsed.set(relFile,sf);
      sources.set(relFile,sf);
    }catch{
      // Parse errors are handled per-file during scan loop
    }
  }
  const resolveRelative=(fromRel,spec)=>{
    if(!spec.startsWith("."))return null;
    const baseDir=path.posix.dirname(fromRel);
    const joined=path.posix.normalize(path.posix.join(baseDir,spec));
    const candidates=[];
    if(/\.(?:js|mjs|cjs)$/.test(joined)){
      const stem=joined.replace(/\.(?:js|mjs|cjs)$/,"");
      candidates.push(stem+".ts",stem+".mts",stem+".cts");
    }else if(/\.(?:ts|mts|cts)$/.test(joined)){
      candidates.push(joined);
    }else{
      candidates.push(joined+".ts",joined+".mts",joined+".cts",joined+"/index.ts",joined+"/index.mts",joined+"/index.cts");
    }
    for(const c of candidates)if(relSet.has(c))return c;
    return null;
  };
  const resolutions=[];
  for(const [relFile,sf] of parsed){
    for(const spec of typeScriptModuleSpecifiers(sf)){
      const target=resolveRelative(relFile,spec.text);
      if(target){
        resolutions.push({
          from:relFile,to:target,
          start:spec.start,
          end:spec.end
        });
      }
    }
  }
  if(sources.size>0)createTypeScriptMigrationWorkspace(sources,{resolutions,safeNumberAsInt});
  return parsed;
}

function normalizeReason(reason){
  if(!reason)return "unknown";
  return String(reason).replace(/:\d+:\d+$/,"").slice(0,120);
}

function listPythonFunctions(source,file,{inferTypes=true}={}){
  const result=inspectPythonMigration(source,{file,projection:false,allowPureBuiltins:true,extractPreconditions:true,inferTypes});
  return (result.functions??[]).map(f=>({...f,name:f.declaration?.name??f.name}));
}

export async function scanRepositoryForZeroRewrite(rootDir,{
  outDir=null,
  contracts={},
  compileElfs=true,
  emitBridges=false,
  resident=false,
  residentCapacity=65536,
  maxFiles=1000,
  skipDirs=DEFAULT_SKIP_DIRS,
  allowPureBuiltins=true,
  extractPreconditions=true,
  inferTypes=true,
  safeNumberAsInt=false,
  pureGsBackend=false,
  tsFrontend=process.env.GS_TS_FRONTEND||"auto"
}={}){
  const effectiveTsFrontend=(tsFrontend==="zero"||(tsFrontend==="auto"&&typeScriptVersion==="unavailable"))?"zero":"tsc";
  const absRoot=path.resolve(rootDir);
  const files=walkSourceFiles(absRoot,{skipDirs,maxFiles});
  const fileRecords=files.map(absFile=>({
    absFile,
    relFile:path.relative(absRoot,absFile).replace(/\\/g,"/"),
    source:readFileSync(absFile,"utf8"),
    isPy:isMigrationPythonFile(absFile)
  }));
  const tsParsed=effectiveTsFrontend==="zero"
    ?new Map()
    :buildTypeScriptWorkspaceForRepo(fileRecords.filter(r=>!r.isPy),{safeNumberAsInt});
  const entries=[];
  const blockerCounts=new Map();
  const usedWrappers=new Set();
  const allocWrapper=(base,relFile)=>{
    if(!usedWrappers.has(base)){usedWrappers.add(base);return base;}
    const stem=relFile.replace(/\.[^.]+$/,"").replace(/[^A-Za-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
    let candidate=`${base}__${stem}`;
    let n=2;
    while(usedWrappers.has(candidate))candidate=`${base}__${stem}_${n++}`;
    usedWrappers.add(candidate);
    return candidate;
  };
  let totalElfBytes=0;
  let totalExtractedPreconditions=0;

  if(outDir){
    mkdirSync(path.join(outDir,"elf"),{recursive:true});
    if(emitBridges)mkdirSync(path.join(outDir,"bridges"),{recursive:true});
  }

  for(const {absFile,relFile,source,isPy} of fileRecords){

    if(isPy){
      let candidates=[];
      try{
        candidates=listPythonFunctions(source,relFile,{inferTypes});
      }catch(err){
        const reason=normalizeReason("python-parse-error:"+(err.message??err));
        blockerCounts.set(reason,(blockerCounts.get(reason)??0)+1);
        entries.push({file:relFile,language:"python",name:"<module>",status:"retained-host",reason});
        continue;
      }
      for(const cand of candidates){
        const spec=contracts[`${relFile}#${cand.name}`]??contracts[cand.name]??{};
        if(cand.status!=="candidate"&&!spec.typeHints){
          const reason=normalizeReason(cand.reason);
          blockerCounts.set(reason,(blockerCounts.get(reason)??0)+1);
          entries.push({file:relFile,language:"python",name:cand.name,status:"retained-host",reason});
          continue;
        }
        if(cand.status==="candidate"){
          const abiOk=cand.parameters.every(p=>SUPPORTED_ELF_TYPES.has(p.type))&&SUPPORTED_ELF_TYPES.has(cand.resultType);
          if(!abiOk){
            const badParam=cand.parameters.find(p=>!SUPPORTED_ELF_TYPES.has(p.type));
            const reason=badParam?`unsupported-elf-parameter-type:${badParam.type}`:`unsupported-elf-result-type:${cand.resultType}`;
            blockerCounts.set(reason,(blockerCounts.get(reason)??0)+1);
            entries.push({
              file:relFile,language:"python",name:cand.name,status:"candidate-gs-ir",
              reason,parameters:cand.parameters.map(p=>`${p.source}:${p.type}`),resultType:cand.resultType,
              extractedPreconditions:cand.extractedPreconditions??0
            });
            continue;
          }
          totalExtractedPreconditions+=cand.extractedPreconditions??0;
        }
        if(!compileElfs){
          entries.push({
            file:relFile,language:"python",name:cand.name,status:"candidate-gs-ir",
            reason:"compile-disabled",
            ...(cand.parameters?{parameters:cand.parameters.map(p=>`${p.source}:${p.type}`),resultType:cand.resultType}:{}),
            extractedPreconditions:cand.extractedPreconditions??0,
            ...(cand.inferredSignature?{inferredSignature:true}:{})
          });
          continue;
        }
        try{
          const wantResident=Boolean(resident&&cand.status==="candidate"&&canUseResidentElf(cand.parameters,cand.resultType));
          const compileOpts={
            file:relFile,name:cand.name,
            domain:spec.domain,requires:spec.requires??[],ensures:spec.ensures??[],
            cases:spec.cases??[],outOfDomainCases:spec.outOfDomainCases??[],
            allowPureBuiltins,extractPreconditions,inferTypes,pureGsBackend,
            ...(spec.typeHints?{typeHints:spec.typeHints}:{}),
            verifyOnCpu:(spec.cases?.length??0)>0
          };
          let res;
          if(wantResident){
            try{res=await compileMigratedToLinuxElf(source,{...compileOpts,resident:{capacityBytes:residentCapacity}});}
            catch{res=null;}
            if(!res||res.status!=="verified")res=await compileMigratedToLinuxElf(source,compileOpts);
          }else{
            res=await compileMigratedToLinuxElf(source,compileOpts);
          }
          if(res.status==="verified"){
            totalElfBytes+=res.elf.bytes;
            const uniqueWrapper=allocWrapper(res.wrapperName,relFile);
            let elfFile=null,pyBridgeFile=null,tsBridgeFile=null,pyResidentBridgeFile=null,tsResidentBridgeFile=null;
            if(outDir){
              elfFile=`elf/${uniqueWrapper}.elf`;
              writeFileSync(path.join(outDir,elfFile),res.image,{mode:0o755});
              if(emitBridges){
                pyBridgeFile=`bridges/${uniqueWrapper}.py`;
                tsBridgeFile=`bridges/${uniqueWrapper}.mjs`;
                writeFileSync(path.join(outDir,pyBridgeFile),generatePythonBridge(res,{elfPath:`../${elfFile}`}));
                writeFileSync(path.join(outDir,tsBridgeFile),generateTypeScriptBridge(res,{elfPath:`../${elfFile}`}));
                if(res.resident){
                  pyResidentBridgeFile=`bridges/${uniqueWrapper}_resident.py`;
                  tsResidentBridgeFile=`bridges/${uniqueWrapper}.resident.mjs`;
                  writeFileSync(path.join(outDir,pyResidentBridgeFile),generateResidentPythonBridge(res,{elfPath:`../${elfFile}`}));
                  writeFileSync(path.join(outDir,tsResidentBridgeFile),generateResidentTypeScriptBridge(res,{elfPath:`../${elfFile}`}));
                }
              }
            }
            entries.push({
              file:relFile,language:"python",name:cand.name,wrapperName:uniqueWrapper,
              status:"verified-elf",abiKind:res.abiKind,compilerBackend:res.elf.compilerBackend,zeroDependency:res.elf.zeroDependency,proofStatus:res.proof.status,solverInitialized:res.proof.solverInitialized,
              elfBytes:res.elf.bytes,stackBytes:res.elf.stackBytes,deterministic:res.elf.deterministic,
              extractedPreconditions:res.extractedPreconditions,semanticHash:res.semanticHash,
              ...(res.resident?{resident:true}:{}),
              ...(res.inferredSignature?{inferredSignature:true}:{}),
              ...(elfFile?{elfFile}:{}),...(pyBridgeFile?{pyBridgeFile}:{}),...(tsBridgeFile?{tsBridgeFile}:{}),
              ...(pyResidentBridgeFile?{pyResidentBridgeFile}:{}),...(tsResidentBridgeFile?{tsResidentBridgeFile}:{})
            });
          }else{
            const reason=normalizeReason(res.reason??res.proof?.status??res.status);
            blockerCounts.set(reason,(blockerCounts.get(reason)??0)+1);
            entries.push({file:relFile,language:"python",name:cand.name,status:res.status,reason});
          }
        }catch(err){
          const reason=normalizeReason("elf-lowering-blocked:"+(err.message??err));
          blockerCounts.set(reason,(blockerCounts.get(reason)??0)+1);
          entries.push({
            file:relFile,language:"python",name:cand.name,status:"candidate-gs-ir",
            reason,extractedPreconditions:cand.extractedPreconditions??0
          });
        }
      }
      continue;
    }

    // TypeScript / .mts / .cts
    let sf,fnList;
    try{
      if(effectiveTsFrontend==="zero"){
        sf=parseZeroTs(source,relFile);
        const counts=new Map();
        for(const f of sf.functions)counts.set(f.name,(counts.get(f.name)??0)+1);
        fnList=sf.functions.filter(f=>counts.get(f.name)===1).map(f=>({name:f.name,node:f}));
      }else{
        sf=tsParsed.get(relFile)??parseTypeScriptMigration(source,relFile);
        const table=typeScriptMigrationFunctions(sf);
        fnList=[...table.names.entries()].filter(([,nodes])=>nodes.length===1).map(([name,nodes])=>({name,node:nodes[0]}));
      }
    }catch(err){
      const reason=normalizeReason("ts-parse-error:"+(err.message??err));
      blockerCounts.set(reason,(blockerCounts.get(reason)??0)+1);
      entries.push({file:relFile,language:"typescript",name:"<module>",status:"retained-host",reason});
      continue;
    }
    for(const {name,node} of fnList){
      let lowered;
      try{
        lowered=effectiveTsFrontend==="zero"
          ?lowerZeroTsFunction(sf,name,{safeNumberAsInt,resolveFromFile:absFile})
          :lowerTypeScriptClosure(sf,node);
      }catch(err){
        const reason=normalizeReason("ts-retained:"+(err.message??err));
        blockerCounts.set(reason,(blockerCounts.get(reason)??0)+1);
        entries.push({file:relFile,language:"typescript",name,status:"retained-host",reason});
        continue;
      }
      const abiOk=lowered.parameters.every(p=>SUPPORTED_ELF_TYPES.has(p.type))&&SUPPORTED_ELF_TYPES.has(lowered.resultType);
      if(!abiOk){
        const badParam=lowered.parameters.find(p=>!SUPPORTED_ELF_TYPES.has(p.type));
        const reason=badParam?`unsupported-elf-parameter-type:${badParam.type}`:`unsupported-elf-result-type:${lowered.resultType}`;
        blockerCounts.set(reason,(blockerCounts.get(reason)??0)+1);
        entries.push({
          file:relFile,language:"typescript",name,status:"candidate-gs-ir",
          reason,parameters:lowered.parameters.map(p=>`${p.source}:${p.type}`),resultType:lowered.resultType
        });
        continue;
      }
      const spec=contracts[`${relFile}#${name}`]??contracts[name]??{};
      if(!compileElfs){
        entries.push({
          file:relFile,language:"typescript",name,status:"candidate-gs-ir",
          reason:"compile-disabled",parameters:lowered.parameters.map(p=>`${p.source}:${p.type}`),resultType:lowered.resultType,
          ...(lowered.inputParameters?{recordInputs:true}:{})
        });
        continue;
      }
      try{
        const wantResident=Boolean(resident&&canUseResidentElf(lowered.parameters,lowered.resultType));
        const compileOpts={
          file:relFile,name,
          tsFrontend:effectiveTsFrontend,
          tsSourceFile:sf,tsFunctionNode:node,tsLowered:lowered,
          safeNumberAsInt,
          pureGsBackend,
          domain:spec.domain,requires:spec.requires??[],ensures:spec.ensures??[],
          cases:spec.cases??[],outOfDomainCases:spec.outOfDomainCases??[],
          verifyOnCpu:(spec.cases?.length??0)>0
        };
        let res;
        if(wantResident){
          try{res=await compileMigratedToLinuxElf(source,{...compileOpts,resident:{capacityBytes:residentCapacity}});}
          catch{res=await compileMigratedToLinuxElf(source,compileOpts);}
        }else{
          res=await compileMigratedToLinuxElf(source,compileOpts);
        }
        if(res.status==="verified"){
          totalElfBytes+=res.elf.bytes;
          const uniqueWrapper=allocWrapper(res.wrapperName,relFile);
          let elfFile=null,tsBridgeFile=null,pyBridgeFile=null,tsResidentBridgeFile=null,pyResidentBridgeFile=null;
          if(outDir){
            elfFile=`elf/${uniqueWrapper}.elf`;
            writeFileSync(path.join(outDir,elfFile),res.image,{mode:0o755});
            if(emitBridges){
              tsBridgeFile=`bridges/${uniqueWrapper}.mjs`;
              pyBridgeFile=`bridges/${uniqueWrapper}.py`;
              writeFileSync(path.join(outDir,tsBridgeFile),generateTypeScriptBridge(res,{elfPath:`../${elfFile}`}));
              writeFileSync(path.join(outDir,pyBridgeFile),generatePythonBridge(res,{elfPath:`../${elfFile}`}));
              if(res.resident){
                tsResidentBridgeFile=`bridges/${uniqueWrapper}.resident.mjs`;
                pyResidentBridgeFile=`bridges/${uniqueWrapper}_resident.py`;
                writeFileSync(path.join(outDir,tsResidentBridgeFile),generateResidentTypeScriptBridge(res,{elfPath:`../${elfFile}`}));
                writeFileSync(path.join(outDir,pyResidentBridgeFile),generateResidentPythonBridge(res,{elfPath:`../${elfFile}`}));
              }
            }
          }
          entries.push({
            file:relFile,language:"typescript",name,wrapperName:uniqueWrapper,
            status:"verified-elf",abiKind:res.abiKind,compilerBackend:res.elf.compilerBackend,zeroDependency:res.elf.zeroDependency,proofStatus:res.proof.status,solverInitialized:res.proof.solverInitialized,
            elfBytes:res.elf.bytes,stackBytes:res.elf.stackBytes,deterministic:res.elf.deterministic,
            semanticHash:res.semanticHash,
            ...(res.resident?{resident:true}:{}),
            ...(res.recordInputs?{recordInputs:true}:{}),
            ...(res.safeNumberAsInt?{safeNumberAsInt:true}:{}),
            ...(elfFile?{elfFile}:{}),...(tsBridgeFile?{tsBridgeFile}:{}),...(pyBridgeFile?{pyBridgeFile}:{}),
            ...(tsResidentBridgeFile?{tsResidentBridgeFile}:{}),...(pyResidentBridgeFile?{pyResidentBridgeFile}:{})
          });
        }else{
          const reason=normalizeReason(res.reason??res.proof?.status??res.status);
          blockerCounts.set(reason,(blockerCounts.get(reason)??0)+1);
          entries.push({file:relFile,language:"typescript",name,status:res.status,reason});
        }
      }catch(err){
        const reason=normalizeReason("elf-lowering-blocked:"+(err.message??err));
        blockerCounts.set(reason,(blockerCounts.get(reason)??0)+1);
        entries.push({file:relFile,language:"typescript",name,status:"candidate-gs-ir",reason});
      }
    }
  }

  let bundleIndexJs=null,bundleIndexPy=null,residentBundleIndexJs=null,residentBundleIndexPy=null;
  if(outDir&&emitBridges&&entries.some(e=>e.status==="verified-elf")){
    bundleIndexJs="bridges/index.mjs";
    bundleIndexPy="bridges/gs_migrated.py";
    writeFileSync(path.join(outDir,bundleIndexJs),generateBundleIndexJs(entries));
    writeFileSync(path.join(outDir,bundleIndexPy),generateBundleIndexPy(entries));
    if(resident){
      residentBundleIndexJs="bridges/resident.mjs";
      residentBundleIndexPy="bridges/gs_migrated_resident.py";
      writeFileSync(path.join(outDir,residentBundleIndexJs),generateResidentBundleIndexJs(entries));
      writeFileSync(path.join(outDir,residentBundleIndexPy),generateResidentBundleIndexPy(entries));
    }
  }

  const total=entries.length;
  const verifiedElf=entries.filter(e=>e.status==="verified-elf").length;
  const residentElfs=entries.filter(e=>e.resident===true).length;
  const pureGsElfs=entries.filter(e=>e.compilerBackend==="pure-gs-elf").length;
  const zeroDependencyElfs=entries.filter(e=>e.zeroDependency===true).length;
  const candidateGsIr=entries.filter(e=>e.status==="candidate-gs-ir").length;
  const proofFailed=entries.filter(e=>e.status==="proof-failed").length;
  const retainedHost=entries.filter(e=>e.status==="retained-host").length;
  const topBlockers=[...blockerCounts.entries()]
    .map(([reason,count])=>({reason,count}))
    .sort((a,b)=>b.count-a.count||a.reason.localeCompare(b.reason))
    .slice(0,15);

  return {
    schema:"gs-code/zero-rewrite-scan-v1",
    rootDir:absRoot,
    filesScanned:files.length,
    tsFrontend:effectiveTsFrontend,
    ...(safeNumberAsInt?{safeNumberAsInt:true}:{}),
    ...(pureGsBackend?{pureGsBackend:true}:{}),
    ...(bundleIndexJs?{bundleIndexJs,bundleIndexPy}:{}),
    ...(residentBundleIndexJs?{residentBundleIndexJs,residentBundleIndexPy}:{}),
    summary:{
      totalFunctions:total,
      verifiedElf,
      ...(residentElfs?{residentElfs}:{}),
      ...(pureGsElfs?{pureGsElfs}:{}),
      ...(zeroDependencyElfs?{zeroDependencyElfs}:{}),
      candidateGsIr,
      proofFailed,
      retainedHost,
      elfCoveragePct:total?Number(((verifiedElf/total)*100).toFixed(1)):0,
      gsIrCoveragePct:total?Number((((verifiedElf+candidateGsIr)/total)*100).toFixed(1)):0,
      totalElfBytes,
      totalExtractedPreconditions
    },
    topBlockers,
    entries
  };
}
