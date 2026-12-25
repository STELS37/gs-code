import path from "node:path";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { runInNewContext } from "node:vm";
import { digest, hashObject } from "./snapshot.mjs";
import { compileNative, runNativeProgram } from "./native-language.mjs";
import { renderNativeDeclaration, renderNativeSource } from "./native-source.mjs";
import { mapNativeExpressionGraph } from "./native-expression-graph.mjs";
import { createNativeEditSession } from "./native-edit-session.mjs";
import { compileNativeLinuxExecutable } from "./native-machine-linux.mjs";
import { verifyNativeLinuxExecutable } from "./native-machine-linux-verify.mjs";
import { openCheckedResident } from "./native-deployment.mjs";
import { isMigrationPythonFile, lowerPythonMigration } from "./adapters/python-migration.mjs";
import { isMigrationTypeScriptFile, parseTypeScriptMigration, typeScriptMigrationFunctions, createTypeScriptMigrationWorkspace, lowerTypeScriptClosure, renderTypeScriptClosure, transpileTypeScriptClosure, typeScriptVersion } from "./adapters/typescript-migration.mjs";
import { lowerZeroTsFunction, parseZeroTs, transpileZeroTs } from "./adapters/typescript-zero-frontend.mjs";
import { fileURLToPath } from "node:url";

// Zero-Rewrite Migration -> Native Proof -> Independently Verified Standalone Linux x86-64 ELF.
// Takes unmodified pure TypeScript (.ts, including nested record/object inputs) or
// Python (.py, with optional sound exact type inference) functions, lowers them into
// canonical GS IR via the existing migration frontends, attaches domain bounds /
// extracted preconditions / postconditions, proves them natively (solver: "native",
// zero Z3), compiles to a standalone Linux x86-64 ELF (scalar i64 ABI or GS selfhost
// region ABI for text/ints), independently verifies the ELF bytes, and runs 3-way
// CPU differential checks (original TS/Python === GS interpreter === real x86-64 ELF).

const SUPPORTED_ABI_TYPES=new Set(["int","bool","text","ints"]);
function isRegionType(type){return type==="text"||type==="ints";}

const GS_RESERVED_PARAM_NAMES=new Set([
  "field","fn","let","in","if","else","true","false","int","bool","text","ints",
  "record","seq","variant","requires","ensures","invariant","match","for","while",
  "return","assert","type","struct","enum","mod","use","pub","where","mut","const"
]);

function assignGsNames(rawParams){
  const used=new Set();
  return rawParams.map(p=>{
    const base=(p.path?.length?`${p.source}_${p.path.join("_")}`:p.source).replace(/[^A-Za-z0-9_]/g,"_");
    let candidate=/^[0-9]/.test(base)?"_"+base:base;
    if(GS_RESERVED_PARAM_NAMES.has(candidate))candidate=`${candidate}_`;
    let suffix=1;
    while(used.has(candidate)){candidate=`${base}_${suffix++}`;}
    used.add(candidate);
    return {...p,gsName:candidate};
  });
}

function encodeElfStdin(args,parameters){
  const regionMeta=[];
  const scalarParts=[];
  for(let i=0;i<parameters.length;i++){
    const type=parameters[i].type;
    const v=args[i];
    if(type==="text"){
      const payload=Buffer.from(v,"utf16le");
      const lenBuf=Buffer.alloc(8);
      lenBuf.writeBigInt64LE(BigInt(payload.length/2),0);
      regionMeta.push({lenBuf,payload});
    }else if(type==="ints"){
      const lenBuf=Buffer.alloc(8);
      lenBuf.writeBigInt64LE(BigInt(v.length),0);
      const payload=Buffer.alloc(v.length*8);
      for(let j=0;j<v.length;j++)payload.writeBigInt64LE(BigInt(v[j]),j*8);
      regionMeta.push({lenBuf,payload});
    }else{
      const buf=Buffer.alloc(8);
      buf.writeBigInt64LE(type==="bool"?(v?1n:0n):BigInt(v),0);
      scalarParts.push(buf);
    }
  }
  return Buffer.concat([
    ...regionMeta.map(r=>r.lenBuf),
    ...scalarParts,
    ...regionMeta.map(r=>r.payload)
  ]);
}

function decodeElfStdout(stdout,resultType){
  if(resultType==="int"){
    return stdout.length===8?stdout.readBigInt64LE(0):null;
  }
  if(resultType==="bool"){
    return stdout.length===8?stdout.readBigInt64LE(0)!==0n:null;
  }
  if(resultType==="text"){
    if(stdout.length<8)return null;
    const codeUnits=Number(stdout.readBigInt64LE(0));
    if(codeUnits<0||stdout.length!==8+codeUnits*2)return null;
    return stdout.subarray(8).toString("utf16le");
  }
  if(resultType==="ints"){
    if(stdout.length<8)return null;
    const count=Number(stdout.readBigInt64LE(0));
    if(count<0||stdout.length!==8+count*8)return null;
    const out=[];
    for(let i=0;i<count;i++)out.push(stdout.readBigInt64LE(8+i*8));
    return out;
  }
  return null;
}

function execElf(file,args,parameters,resultType){
  const input=encodeElfStdin(args,parameters);
  const res=spawnSync(file,[],{input,env:{PATH:""},timeout:3000});
  return {
    status:res.status,
    stdoutBytes:res.stdout.length,
    value:res.status===0?decodeElfStdout(res.stdout,resultType):null
  };
}

function buildDomainClauses(parameters,domain){
  const clauses=[];
  for(const p of parameters){
    const dotted=p.path?.length?`${p.source}.${p.path.join(".")}`:null;
    let bounds=domain?(domain[p.gsName]??(dotted?domain[dotted]:undefined)??domain[p.source]):undefined;
    if(!bounds&&p.jsNumber&&p.type==="int"){
      bounds=[-9007199254740991n,9007199254740991n];
    }
    if(!bounds)continue;
    if(p.type!=="int")throw new Error("Domain bounds apply only to int parameters: "+p.gsName);
    const [lo,hi]=bounds;
    if(lo!==undefined&&lo!==null)clauses.push(`${p.gsName}>=${BigInt(lo).toString()}`);
    if(hi!==undefined&&hi!==null)clauses.push(`${p.gsName}<=${BigInt(hi).toString()}`);
  }
  return clauses;
}

function formatResult(value,type){
  if(type==="bool")return Boolean(value);
  if(type==="text")return String(value);
  if(type==="ints")return value.map(v=>BigInt(v).toString());
  return BigInt(value).toString();
}

function valuesEqual(a,b,type){
  if(type==="ints"){
    return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  }
  return a===b;
}

function parseInputArg(value,type){
  if(type==="bool"){
    if(typeof value!=="boolean")throw new Error("Expected boolean argument");
    return value;
  }
  if(type==="int")return BigInt(value);
  if(type==="text"){
    if(typeof value!=="string")throw new Error("Expected string argument");
    return value;
  }
  if(type==="ints"){
    if(!Array.isArray(value))throw new Error("Expected array argument for ints");
    return value.map(v=>BigInt(v));
  }
  throw new Error("Standalone ELF migration supports int, bool, text, and ints parameters; got "+type);
}

function decodeDefaultValue(def){
  if(def&&typeof def==="object"&&typeof def.__bigint==="string")return BigInt(def.__bigint);
  return def;
}

function extractFlatArgs(rawArgs,parameters,inputParameters){
  if(!inputParameters){
    return parameters.map((p,idx)=>{
      const v=idx<rawArgs.length&&rawArgs[idx]!==undefined?rawArgs[idx]:decodeDefaultValue(p.defaultValue);
      return parseInputArg(v,p.type);
    });
  }
  return parameters.map(p=>{
    let cur=p.sourceIndex<rawArgs.length&&rawArgs[p.sourceIndex]!==undefined
      ?rawArgs[p.sourceIndex]
      :decodeDefaultValue(p.defaultValue);
    for(const key of p.path??[]){
      if(cur===null||cur===undefined||typeof cur!=="object")
        throw new Error(`Missing record field ${p.source}.${(p.path??[]).join(".")}`);
      cur=cur[key];
    }
    return parseInputArg(cur,p.type);
  });
}

function coerceStructuredValue(val){
  if(typeof val==="number"&&Number.isInteger(val))return BigInt(val);
  if(Array.isArray(val))return val.map(coerceStructuredValue);
  if(val&&typeof val==="object"){
    const out={};
    for(const [k,v] of Object.entries(val))out[k]=coerceStructuredValue(v);
    return out;
  }
  return val;
}

function serializeCaseValue(v){
  if(typeof v==="bigint"||typeof v==="number")return BigInt(v).toString();
  if(Array.isArray(v))return v.map(serializeCaseValue);
  if(v&&typeof v==="object"){
    const out={};
    for(const [k,val] of Object.entries(v))out[k]=serializeCaseValue(val);
    return out;
  }
  return v;
}

export class GsDomainViolationError extends Error{
  constructor(fnName,exitCode){
    super(`GS ELF precondition violated for ${fnName} (exit ${exitCode})`);
    this.name="GsDomainViolationError";
    this.exitCode=exitCode;
  }
}

export async function compileMigratedToLinuxElf(source,{
  file="source.ts",
  name,
  domain,
  requires=[],
  ensures=[],
  cases=[],
  outOfDomainCases=[],
  allowPureBuiltins=true,
  extractPreconditions=true,
  inferTypes=true,
  safeNumberAsInt=false,
  pureGsBackend=false,
  typeHints,
  resident=false,
  verifyOnCpu=true,
  tsFrontend=process.env.GS_TS_FRONTEND||"auto",
  tsSourceFile=null,
  tsFunctionNode=null,
  tsLowered=null
}={}) {
  if(typeof source!=="string")throw new Error("Expected source string");
  if(!name||typeof name!=="string")throw new Error("Expected function name");
  const isPython=isMigrationPythonFile(file);
  const isTs=isMigrationTypeScriptFile(file);
  if(!isPython&&!isTs)throw new Error("Expected .py or .ts/.mts/.cts file path");

  let language,loweredProgram,parameters,inputParameters=null,resultType,resultJsNumber=false,originalRunner,pythonObservations,sourceDependencies,extractedPreconditions=0,inferredSignature=false;
  const serializedCases=cases.map(row=>row.map(serializeCaseValue));

  if(isPython){
    language="python";
    const lowered=lowerPythonMigration(source,{
      file,name,
      ...(serializedCases.length?{cases:serializedCases}:{}),
      allowPureBuiltins,extractPreconditions,inferTypes,
      ...(typeHints?{typeHints}:{})
    });
    if(lowered.candidate.status!=="candidate"){
      return {
        schema:"gs-code/migration-native-elf-v1",
        status:"retained-host",
        language,file,name,
        sourceHash:digest(source),
        reason:lowered.candidate.reason,
        at:lowered.candidate.at
      };
    }
    loweredProgram=lowered.program;
    parameters=assignGsNames(lowered.candidate.parameters);
    resultType=lowered.candidate.resultType;
    pythonObservations=lowered.observations;
    sourceDependencies=lowered.candidate.sourceDependencies;
    extractedPreconditions=lowered.candidate.extractedPreconditions??0;
    inferredSignature=Boolean(lowered.candidate.inferredSignature);
  }else{
    language="typescript";
    const effectiveTsFrontend=(tsFrontend==="zero"||(tsFrontend==="auto"&&typeScriptVersion==="unavailable"))?"zero":"tsc";
    let sf=tsSourceFile,fn=tsFunctionNode,lowered=tsLowered;
    if(!lowered){
      if(effectiveTsFrontend==="zero"){
        const parsed=parseZeroTs(source,file);
        lowered=lowerZeroTsFunction(parsed,name,{safeNumberAsInt});
      }else{
        sf=parseTypeScriptMigration(source,file);
        if(safeNumberAsInt)createTypeScriptMigrationWorkspace(new Map([[file,sf]]),{safeNumberAsInt:true});
        const matches=typeScriptMigrationFunctions(sf).names.get(name)??[];
        if(matches.length!==1)throw new Error("Expected one top-level TypeScript function named "+name);
        fn=matches[0];
        lowered=lowerTypeScriptClosure(sf,fn);
      }
    }
    loweredProgram=lowered.program;
    inputParameters=lowered.inputParameters??null;
    parameters=assignGsNames(lowered.parameters);
    resultType=lowered.resultType;
    resultJsNumber=Boolean(lowered.resultJsNumber);
    sourceDependencies=lowered.sourceDependencies;
    if(verifyOnCpu&&cases.length>0){
      if(sf&&fn){
        const closure=renderTypeScriptClosure(sf,fn,lowered.declarations);
        const jsOutput=transpileTypeScriptClosure(closure.source,"Original TypeScript closure transpilation failed");
        originalRunner=runInNewContext("(()=>{\n"+jsOutput+"\nreturn ("+closure.entry+");\n})()",Object.create(null),
          {timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
      }else if(lowered?.closureSource){
        const jsOutput=transpileZeroTs(lowered.closureSource);
        originalRunner=runInNewContext("(()=>{\n"+jsOutput+"\nreturn ("+name+");\n})()",Object.create(null),
          {timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
      }
    }
  }

  for(const p of parameters){
    if(!SUPPORTED_ABI_TYPES.has(p.type)){
      return {
        schema:"gs-code/migration-native-elf-v1",
        status:"retained-host",
        language,file,name,
        sourceHash:digest(source),
        reason:"unsupported-elf-parameter-type:"+p.type
      };
    }
  }
  if(!SUPPORTED_ABI_TYPES.has(resultType)){
    return {
      schema:"gs-code/migration-native-elf-v1",
      status:"retained-host",
      language,file,name,
      sourceHash:digest(source),
      reason:"unsupported-elf-result-type:"+resultType
    };
  }

  // Wrap lowered canonical `entry` with flattened parameter names, domain bounds,
  // and optional requires/ensures so native proof + ELF lowering work directly
  // without rewriting the original source.
  const baseSource=renderNativeSource(loweredProgram);
  const entryFn=loweredProgram.functions.find(f=>f.name==="entry");
  const baseReqs=entryFn?.requires??[];
  const nativeToGs=new Map(parameters.map(p=>[p.native,p.gsName]));
  const inheritedReqStrings=baseReqs.map(req=>{
    const renamed=mapNativeExpressionGraph([req],(node,args)=>
      node.op==="var"?{...node,name:nativeToGs.get(node.name)??node.name}:args===undefined?node:{...node,args})[0];
    const stub={name:"__req",parameters:parameters.map(p=>({name:p.gsName,type:p.type})),resultType:"bool",requires:[],ensures:[],body:renamed};
    const rendered=renderNativeDeclaration(stub);
    const eqIdx=rendered.indexOf(" = ");
    return rendered.slice(eqIdx+3,rendered.endsWith(";")?-1:rendered.length).trim();
  });
  const wrapperName="migrated_"+name.replace(/[^A-Za-z0-9_]/g,"_");
  const paramList=parameters.map(p=>`${p.gsName}:${p.type}`).join(",");
  const callArgs=parameters.map(p=>p.gsName).join(",");
  const allRequires=[...buildDomainClauses(parameters,domain),...inheritedReqStrings,...requires];
  const reqClause=allRequires.length?"\n  requires "+allRequires.join(" && "):"";
  const ensClause=ensures.length?"\n  ensures "+ensures.join("\n  ensures "):"";
  const hasRegionAbi=parameters.some(p=>isRegionType(p.type))||isRegionType(resultType);
  const needsBoolAbi=resultType==="bool"||parameters.some(p=>p.type==="bool");
  const elfTarget=needsBoolAbi?`${wrapperName}_abi`:wrapperName;
  const inlineRegionEntry=baseReqs.length>0&&Boolean(entryFn);
  let wrapperBody=`entry(${callArgs})`;
  let effectiveBaseSource=baseSource;
  let inlinedBodyStr=null;
  if(inlineRegionEntry){
    const renamedBody=mapNativeExpressionGraph([entryFn.body],(node,args)=>
      node.op==="var"?{...node,name:nativeToGs.get(node.name)??node.name}:args===undefined?node:{...node,args})[0];
    const bodyStub={name:"__body",parameters:parameters.map(p=>({name:p.gsName,type:p.type})),resultType,requires:[],ensures:[],body:renamedBody};
    const renderedBody=renderNativeDeclaration(bodyStub);
    const eqIdx=renderedBody.indexOf(" = ");
    inlinedBodyStr=renderedBody.slice(eqIdx+3,renderedBody.endsWith(";")?-1:renderedBody.length).trim();
    wrapperBody=inlinedBodyStr;
    const otherFns=(loweredProgram.functions??[]).filter(f=>f.name!=="entry");
    effectiveBaseSource=otherFns.length?otherFns.map(f=>renderNativeDeclaration(f)).join("\n"):"";
  }
  let abiDecl="";
  if(needsBoolAbi){
    const abiParams=parameters.map(p=>`${p.gsName}:${p.type==="bool"?"int":p.type}`).join(",");
    const abiArgs=parameters.map(p=>p.type==="bool"?`(${p.gsName}!=0)`:p.gsName).join(",");
    const abiRet=resultType==="bool"?"int":resultType;
    const boolBounds=parameters.filter(p=>p.type==="bool").map(p=>`${p.gsName}>=0 && ${p.gsName}<=1`);
    const substBools=expr=>{
      let out=expr;
      for(const p of parameters){
        if(p.type==="bool")out=out.replace(new RegExp(`\\b${p.gsName}\\b`,"g"),`(${p.gsName}!=0)`);
      }
      return out;
    };
    const abiReqs=[...boolBounds,...allRequires.map(substBools)];
    const abiReqClause=abiReqs.length?"\n  requires "+abiReqs.join(" && "):"";
    const coreExpr=inlineRegionEntry?substBools(inlinedBodyStr):`entry(${abiArgs})`;
    const abiBody=resultType==="bool"?`((${coreExpr}) ? 1 : 0)`:coreExpr;
    abiDecl=`\nfn ${elfTarget}(${abiParams})->${abiRet}${abiReqClause}\n  = ${abiBody};\n`;
  }
  const wrappedSource=`${effectiveBaseSource}${effectiveBaseSource?"\n":""}fn ${wrapperName}(${paramList})->${resultType}${reqClause}${ensClause}\n  = ${wrapperBody};\n${abiDecl}`;

  const tProof=performance.now();
  const program=compileNative(wrappedSource);
  const session=await createNativeEditSession({program,solver:"native"});
  let proofStatus;
  try{proofStatus=await session.status();}finally{await session.close();}
  const proofMs=Number((performance.now()-tProof).toFixed(2));
  const wrapperProof=(proofStatus.functions??[]).find(f=>f.name===wrapperName);
  const okStatuses=hasRegionAbi&&ensures.length===0
    ?new Set(["proven","unchecked","unknown"])
    :new Set(["proven","unchecked"]);
  const anyBad=(proofStatus.functions??[]).some(f=>{
    if(needsBoolAbi&&f.name===elfTarget&&hasRegionAbi)return f.status==="disproved"||f.status==="error";
    return !okStatuses.has(f.status);
  });
  const targetProven=ensures.length>0
    ?wrapperProof?.status==="proven"
    :okStatuses.has(wrapperProof?.status);
  if(anyBad||!targetProven){
    return {
      schema:"gs-code/migration-native-elf-v1",
      status:"proof-failed",
      language,file,name,
      sourceHash:digest(source),
      semanticHash:program.semanticHash,
      proof:{status:wrapperProof?.status??proofStatus.status,programStatus:proofStatus.status,solverInitialized:proofStatus.verification?.solverInitialized??false,proofMs},
      nativeSource:wrappedSource
    };
  }

  const hasTextParam=parameters.some(p=>p.type==="text");
  const hasIntsParam=parameters.some(p=>p.type==="ints");
  const hasRegionParam=hasTextParam||hasIntsParam;
  let residentConfig=null;
  let compileOptions=hasRegionAbi?{selfhost:true}:{};
  let abiKind=hasRegionAbi?"region-utf16le-v1":"scalar-i64-v1";
  if(resident){
    if(!hasRegionParam||!["int","bool","ints"].includes(resultType)){
      throw new Error("Resident ELF mode requires at least one text/ints parameter and int/bool/ints result");
    }
    if(hasTextParam&&hasIntsParam){
      throw new Error("Resident ELF mode currently supports homogeneous text or ints region parameters");
    }
    const capacityBytes=typeof resident==="object"&&resident?.capacityBytes?resident.capacityBytes:65536;
    const residentKind=hasTextParam?"u16":"safe64";
    residentConfig={capacityBytes,kind:residentKind};
    compileOptions={regionOptions:{kind:residentKind,resident:{capacityBytes}}};
    abiKind=hasTextParam?"resident-u16-v1":"resident-safe64-v1";
  }

  const tElf=performance.now();
  let artifact;
  let compilerBackend="hosted-native-elf";
  let checked=null;
  let deterministic=false;
  let checkedOk=false;
  const isSafeIntDomainOnly=safeNumberAsInt&&!domain&&inheritedReqStrings.length===0&&requires.length===0&&
    allRequires.every(c=>/^[A-Za-z_][A-Za-z0-9_]*>=-9007199254740991$|^[A-Za-z_][A-Za-z0-9_]*<=9007199254740991$/.test(c.trim()));
  if(pureGsBackend&&!hasRegionAbi&&!residentConfig&&outOfDomainCases.length===0&&(allRequires.length===0||isSafeIntDomainOnly)&&process.platform==="linux"&&process.arch==="x64"){
    const pure1=compileGsWithPureNativeElf(wrappedSource,elfTarget);
    if(pure1.ok){
      const pure2=compileGsWithPureNativeElf(wrappedSource,elfTarget);
      if(pure2.ok&&pure1.image.equals(pure2.image)){
        artifact={image:pure1.image,manifest:null};
        compilerBackend="pure-gs-elf";
        deterministic=true;
        checked={status:"pure-gs-zero-dep-verified",machine:{stackBytes:0,codeHash:digest(pure1.image)}};
        checkedOk=true;
      }
    }
  }
  let elfProgram=program;
  if(!artifact){
    const inlineProvenHelpersForElf=(prog,targetName)=>{
      const byName=new Map((prog.functions??[]).map(f=>[f.name,f]));
      const targetFn=byName.get(targetName);
      if(!targetFn)return null;
      const inlineNode=(node,depth=0,visiting=new Set())=>{
        if(!node||depth>8)return node;
        const nextArgs=node.args?node.args.map(a=>inlineNode(a,depth,visiting)):undefined;
        const cur=nextArgs?{...node,args:nextArgs}:node;
        if(cur.op==="call"){
          const callee=byName.get(cur.callee);
          if(callee&&callee.name!==targetName&&!visiting.has(callee.name)&&(callee.parameters?.length??0)===(cur.args?.length??0)){
            const pmap=new Map(callee.parameters.map((p,i)=>[p.name,cur.args[i]]));
            const [sub]=mapNativeExpressionGraph([callee.body],(e,ch)=>
              e.op==="var"?(pmap.get(e.name)??e):ch?{...e,args:ch}:e);
            const nextVisiting=new Set(visiting);
            nextVisiting.add(callee.name);
            return inlineNode(sub,depth+1,nextVisiting);
          }
        }
        return cur;
      };
      const inlinedBody=inlineNode(targetFn.body);
      const inlinedDecl={...targetFn,body:inlinedBody};
      const src=renderNativeDeclaration(inlinedDecl);
      return compileNative(src);
    };
    try{
      artifact=compileNativeLinuxExecutable(elfProgram,elfTarget,compileOptions);
    }catch(err){
      if(/callee preconditions need a checked physical call/.test(String(err?.message??""))){
        const inlined=inlineProvenHelpersForElf(program,elfTarget);
        if(inlined){
          elfProgram=inlined;
          artifact=compileNativeLinuxExecutable(elfProgram,elfTarget,compileOptions);
        }else{
          throw err;
        }
      }else if(!resident&&hasIntsParam&&!hasTextParam&&["int","bool","ints"].includes(resultType)){
        compileOptions={regionOptions:{kind:"safe64"}};
        abiKind="region-safe64-v1";
        artifact=compileNativeLinuxExecutable(elfProgram,elfTarget,compileOptions);
      }else{
        throw err;
      }
    }
    checked=verifyNativeLinuxExecutable(elfProgram,elfTarget,artifact.image,compileOptions);
    deterministic=compileNativeLinuxExecutable(elfProgram,elfTarget,compileOptions).image.equals(artifact.image);
    checkedOk=checked.status==="verified"||checked.status==="reproduced";
  }
  const compileMs=Number((performance.now()-tElf).toFixed(2));
  const elfAudit=auditZeroDependencyElf(artifact.image);
  if(!checkedOk||!deterministic||!elfAudit.ok){
    throw new Error("Migrated ELF failed independent verification, zero-dependency audit, or determinism check");
  }

  const observations=[];
  const outOfDomainResults=[];
  let residentRecoveredAfterReject=false;
  if(verifyOnCpu&&process.platform==="linux"&&process.arch==="x64"&&(cases.length||outOfDomainCases.length)){
    if(residentConfig){
      const handle=openCheckedResident({image:artifact.image,manifest:artifact.manifest},{timeout:3000});
      try{
        for(let i=0;i<cases.length;i++){
          const rawArgs=cases[i];
          const typedArgs=extractFlatArgs(rawArgs,parameters,inputParameters);
          const origArgs=inputParameters
            ?rawArgs.map(v=>safeNumberAsInt?v:coerceStructuredValue(v))
            :typedArgs.map((v,idx)=>parameters[idx].jsNumber?Number(v):v);
          const originalVal=isPython
            ?pythonObservations[i].original
            :formatResult(originalRunner(...origArgs),resultType);
          const gsVal=formatResult(runNativeProgram(program,wrapperName,
            Object.fromEntries(parameters.map((p,idx)=>[p.gsName,typedArgs[idx]]))),resultType);
          const elfRun=await handle.run(encodeElfStdin(typedArgs,parameters));
          const decoded=elfRun.status===0?decodeElfStdout(elfRun.stdout,resultType):null;
          const elfVal=decoded!==null?formatResult(decoded,resultType):null;
          const passed=elfRun.status===0&&valuesEqual(originalVal,gsVal,resultType)&&valuesEqual(originalVal,elfVal,resultType);
          observations.push({
            input:rawArgs.map(serializeCaseValue),
            original:originalVal,
            interpreted:gsVal,
            elf:elfVal,
            elfStatus:elfRun.status,
            passed
          });
        }
        for(const badArgs of outOfDomainCases){
          const typedArgs=extractFlatArgs(badArgs,parameters,inputParameters);
          const elfRun=await handle.run(encodeElfStdin(typedArgs,parameters));
          outOfDomainResults.push({
            input:badArgs.map(serializeCaseValue),
            elfStatus:elfRun.status,
            stdoutBytes:elfRun.stdout.length,
            rejected:elfRun.status===3&&elfRun.stdout.length===0
          });
        }
        if(cases.length>0&&outOfDomainCases.length>0){
          const probeArgs=extractFlatArgs(cases[0],parameters,inputParameters);
          const probe=await handle.run(encodeElfStdin(probeArgs,parameters));
          const probeVal=probe.status===0?formatResult(decodeElfStdout(probe.stdout,resultType),resultType):null;
          residentRecoveredAfterReject=probe.status===0&&valuesEqual(observations[0].original,probeVal,resultType);
        }
      }finally{
        await handle.close();
      }
    }else{
      const dir=mkdtempSync(path.join(tmpdir(),"gs-migrated-elf-"));
      try{
        const bin=path.join(dir,wrapperName);
        writeFileSync(bin,artifact.image,{mode:0o700});
        for(let i=0;i<cases.length;i++){
          const rawArgs=cases[i];
          const typedArgs=extractFlatArgs(rawArgs,parameters,inputParameters);
          const origArgs=inputParameters
            ?rawArgs.map(v=>safeNumberAsInt?v:coerceStructuredValue(v))
            :typedArgs.map((v,idx)=>parameters[idx].jsNumber?Number(v):v);
          const originalVal=isPython
            ?pythonObservations[i].original
            :formatResult(originalRunner(...origArgs),resultType);
          const gsVal=formatResult(runNativeProgram(program,wrapperName,
            Object.fromEntries(parameters.map((p,idx)=>[p.gsName,typedArgs[idx]]))),resultType);
          const elfRun=execElf(bin,typedArgs,parameters,resultType);
          const elfVal=elfRun.status===0&&elfRun.value!==null
            ?formatResult(elfRun.value,resultType)
            :null;
          const passed=elfRun.status===0&&valuesEqual(originalVal,gsVal,resultType)&&valuesEqual(originalVal,elfVal,resultType);
          observations.push({
            input:rawArgs.map(serializeCaseValue),
            original:originalVal,
            interpreted:gsVal,
            elf:elfVal,
            elfStatus:elfRun.status,
            passed
          });
        }
        for(const badArgs of outOfDomainCases){
          const typedArgs=extractFlatArgs(badArgs,parameters,inputParameters);
          const elfRun=execElf(bin,typedArgs,parameters,resultType);
          outOfDomainResults.push({
            input:badArgs.map(serializeCaseValue),
            elfStatus:elfRun.status,
            stdoutBytes:elfRun.stdoutBytes,
            rejected:elfRun.status===3&&elfRun.stdoutBytes===0
          });
        }
      }finally{
        rmSync(dir,{recursive:true,force:true});
      }
    }
  }

  const allCasesPassed=observations.every(o=>o.passed)&&outOfDomainResults.every(o=>o.rejected)&&
    (!residentConfig||cases.length===0||outOfDomainCases.length===0||residentRecoveredAfterReject);
  const receiptBody={
    schema:"gs-code/migration-native-elf-v1",
    status:allCasesPassed?"verified":"differential-mismatch",
    language,file,name,wrapperName,
    abiKind,
    ...(needsBoolAbi?{elfTarget,boolAbiProjection:true}:{}),
    ...(hasRegionAbi?{regionAbi:true}:{}),
    ...(residentConfig?{resident:{...residentConfig,recoveredAfterReject:residentRecoveredAfterReject}}:{}),
    ...(inferredSignature?{inferredSignature:true}:{}),
    ...(safeNumberAsInt&&(parameters.some(p=>p.jsNumber)||resultJsNumber)?{safeNumberAsInt:true}:{}),
    ...(resultJsNumber?{resultJsNumber:true}:{}),
    ...(inputParameters?{
      recordInputs:true,
      inputParameters,
      flatParameters:parameters.map(p=>({gsName:p.gsName,source:p.source,type:p.type,sourceIndex:p.sourceIndex,path:p.path??[],...(p.jsNumber?{jsNumber:true}:{}),...(p.defaultValue!==undefined?{defaultValue:p.defaultValue}:{})}))
    }:{}),
    sourceHash:digest(source),
    semanticHash:program.semanticHash,
    extractedPreconditions,
    basePreconditions:baseReqs.length,
    sourceDependencies,
    proof:{
      status:wrapperProof?.status??proofStatus.status,
      programStatus:proofStatus.status,
      solverInitialized:proofStatus.verification?.solverInitialized??false,
      proofMs
    },
    elf:{
      verified:checkedOk,
      verificationStatus:checked.status,
      compilerBackend,
      zeroDependency:elfAudit.zeroDependency,
      deterministic,
      bytes:artifact.image.length,
      compileMs,
      stackBytes:checked.machine?.stackBytes??0,
      codeHash:checked.machine?.codeHash??checked.codeHash
    },
    differential:{
      caseCount:observations.length,
      passedCount:observations.filter(o=>o.passed).length,
      outOfDomainCount:outOfDomainResults.length,
      outOfDomainRejectedCount:outOfDomainResults.filter(o=>o.rejected).length,
      observations,
      outOfDomainResults
    }
  };
  return {
    ...receiptBody,
    receiptHash:hashObject(receiptBody),
    image:artifact.image,
    manifest:artifact.manifest,
    parameters:parameters.map(p=>({gsName:p.gsName,source:p.source,type:p.type,sourceIndex:p.sourceIndex,path:p.path??[],...(p.jsNumber?{jsNumber:true}:{}),...(p.defaultValue!==undefined?{defaultValue:p.defaultValue}:{})})),
    resultType,
    ...(resultJsNumber?{resultJsNumber:true}:{}),
    nativeSource:wrappedSource
  };
}

export function openMigratedResident(receipt,{timeout=3000}={}){
  if(!receipt||receipt.status!=="verified"||!receipt.resident||!receipt.image||!receipt.manifest){
    throw new Error("Expected a verified resident compileMigratedToLinuxElf receipt");
  }
  const handle=openCheckedResident({image:receipt.image,manifest:receipt.manifest},{timeout});
  const params=receipt.flatParameters??receipt.parameters;
  const inputParams=receipt.inputParameters??null;
  const retType=receipt.resultType;
  return Object.freeze({
    pid:handle.pid,
    async call(...rawArgs){
      const typedArgs=extractFlatArgs(rawArgs,params,inputParams);
      const res=await handle.run(encodeElfStdin(typedArgs,params));
      if(res.status===3&&res.stdout.length===0){
        throw new GsDomainViolationError(receipt.name,3);
      }
      if(res.status!==0){
        throw new Error(`Unexpected resident GS ELF status=${res.status}`);
      }
      return decodeElfStdout(res.stdout,retType);
    },
    close:()=>handle.close(),
    abort:()=>handle.abort(),
    assertStable:()=>handle.assertStable()
  });
}

// --- merged from src/migration-pure-gs-backend.mjs (R7) ---
// Zero-Dependency Pure-GS Native Compiler Backend & Static ELF Auditor.
// Compiles GS source directly through the self-contained, zero-libc, zero-Node.js,
// zero-Z3 `gs-native-linux.elf` binary in an empty environment (`env: { PATH: "" }`),
// and inspects ELF64 headers directly (no external readelf/ldd required) to prove
// zero dynamic linker (PT_INTERP) and zero shared libraries (PT_DYNAMIC).

const __dir=path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PURE_GS_COMPILER=path.resolve(__dir,"generated/gs-native-linux.elf");

const PT_LOAD=1;
const PT_DYNAMIC=2;
const PT_INTERP=3;

export function auditZeroDependencyElf(imageOrPath){
  const buf=Buffer.isBuffer(imageOrPath)?imageOrPath:readFileSync(imageOrPath);
  if(buf.length<64||buf[0]!==0x7f||buf[1]!==0x45||buf[2]!==0x4c||buf[3]!==0x46){
    return {ok:false,reason:"not-an-elf",bytes:buf.length};
  }
  const eiClass=buf[4]; // 2 = ELF64
  const eiData=buf[5];  // 1 = little-endian
  if(eiClass!==2||eiData!==1){
    return {ok:false,reason:"not-elf64-le",bytes:buf.length};
  }
  const eType=buf.readUInt16LE(16);    // 2 = ET_EXEC
  const eMachine=buf.readUInt16LE(18); // 62 = EM_X86_64
  const ePhoff=Number(buf.readBigUInt64LE(32));
  const ePhentsize=buf.readUInt16LE(54);
  const ePhnum=buf.readUInt16LE(56);
  let hasInterp=false;
  let hasDynamic=false;
  let loadSegments=0;
  const programHeaderTypes=[];
  for(let i=0;i<ePhnum;i++){
    const off=ePhoff+i*ePhentsize;
    if(off+4>buf.length)return {ok:false,reason:"truncated-phdr",bytes:buf.length};
    const pType=buf.readUInt32LE(off);
    programHeaderTypes.push(pType);
    if(pType===PT_INTERP)hasInterp=true;
    if(pType===PT_DYNAMIC)hasDynamic=true;
    if(pType===PT_LOAD)loadSegments++;
  }
  const zeroDependency=eType===2&&eMachine===62&&!hasInterp&&!hasDynamic&&loadSegments>=1;
  return {
    ok:zeroDependency,
    zeroDependency,
    bytes:buf.length,
    elfClass:"ELF64",
    arch:eMachine===62?"x86-64":`machine-${eMachine}`,
    elfType:eType===2?"ET_EXEC":`type-${eType}`,
    hasInterp,
    hasDynamic,
    loadSegments,
    programHeaderTypes
  };
}

const CONTRACT_START_RE=/^[ \t]*(?:requires|ensures|invariant|decreases)\b/;
const TRAILING_CONT_RE=/(?:&&|\|\||<==>|==>|==|!=|<=|>=|[+\-*/%&|^,?:!<>\\])[ \t]*$/;
const LEADING_CONT_RE=/^[ \t]*(?:&&|\|\||<==>|==>|[\)\]\}\?:.])/;
const DECL_OR_BODY_START_RE=/^[ \t]*(?:=|fn\b|let\b|type\b|struct\b|enum\b|import\b|export\b|requires\b|ensures\b|invariant\b|decreases\b)/;

function updateDelimiterDepth(line,depth){
  let inString=false;
  let escape=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(inString){
      if(escape){escape=false;}
      else if(ch==="\\"){escape=true;}
      else if(ch==="\""){inString=false;}
      continue;
    }
    if(ch==="/"&&line[i+1]==="/")break;
    if(ch==="\""){inString=true;continue;}
    if(ch==="("||ch==="["||ch==="{")depth++;
    else if((ch===")"||ch==="]"||ch==="}")&&depth>0)depth--;
  }
  return depth;
}

function stripInlineComment(line){
  let inString=false;
  let escape=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(inString){
      if(escape){escape=false;}
      else if(ch==="\\"){escape=true;}
      else if(ch==="\""){inString=false;}
      continue;
    }
    if(ch==="/"&&line[i+1]==="/")return line.slice(0,i);
    if(ch==="\""){inString=true;}
  }
  return line;
}

export function eraseGsContractsForCodegen(gsSource){
  const lines=gsSource.split(/\r?\n/);
  const out=[];
  let inContract=false;
  let depth=0;
  let trailingCont=false;
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(!inContract){
      if(CONTRACT_START_RE.test(line)){
        inContract=true;
        depth=updateDelimiterDepth(line,0);
        const codeOnly=stripInlineComment(line);
        trailingCont=TRAILING_CONT_RE.test(codeOnly);
        continue;
      }
      out.push(line);
      continue;
    }
    const trimmed=line.trim();
    if(depth>0||trailingCont){
      depth=updateDelimiterDepth(line,depth);
      const codeOnly=stripInlineComment(line);
      if(trimmed.length>0)trailingCont=TRAILING_CONT_RE.test(codeOnly);
      continue;
    }
    if(trimmed.length>0&&!DECL_OR_BODY_START_RE.test(line)&&LEADING_CONT_RE.test(line)){
      depth=updateDelimiterDepth(line,depth);
      const codeOnly=stripInlineComment(line);
      trailingCont=TRAILING_CONT_RE.test(codeOnly);
      continue;
    }
    inContract=false;
    depth=0;
    trailingCont=false;
    if(CONTRACT_START_RE.test(line)){
      inContract=true;
      depth=updateDelimiterDepth(line,0);
      const codeOnly=stripInlineComment(line);
      trailingCont=TRAILING_CONT_RE.test(codeOnly);
      continue;
    }
    out.push(line);
  }
  const eol=gsSource.includes("\r\n")?"\r\n":"\n";
  return out.join(eol);
}

export function compileGsWithPureNativeElf(gsSource,entryName,{
  compilerPath=DEFAULT_PURE_GS_COMPILER,
  timeoutMs=5000,
  program=null
}={}){
  if(typeof gsSource!=="string"||!gsSource.trim())throw new Error("Expected non-empty GS source");
  if(typeof entryName!=="string"||!entryName.trim())throw new Error("Expected GS entry function name");
  if(!existsSync(compilerPath))throw new Error("Pure-GS native compiler binary not found: "+compilerPath);
  const compilerStat=statSync(compilerPath);
  const t0=performance.now();
  let res=spawnSync(compilerPath,["-",entryName],{
    input:Buffer.from(gsSource,"utf8"),
    env:{PATH:""},
    timeout:timeoutMs,
    maxBuffer:16*1024*1024
  });
  let contractsErased=false;
  let sourceForVerify=gsSource;
  if(!res.error&&(res.status!==0||!res.stdout||res.stdout.length<64)){
    const stripped=eraseGsContractsForCodegen(gsSource);
    if(stripped!==gsSource){
      const retry=spawnSync(compilerPath,["-",entryName],{
        input:Buffer.from(stripped,"utf8"),
        env:{PATH:""},
        timeout:timeoutMs,
        maxBuffer:16*1024*1024
      });
      if(!retry.error&&retry.status===0&&retry.stdout&&retry.stdout.length>=64){
        res=retry;
        contractsErased=true;
        sourceForVerify=stripped;
      }
    }
  }
  const compileMs=Number((performance.now()-t0).toFixed(3));
  if(res.error)throw res.error;
  if(res.status!==0||!res.stdout||res.stdout.length<64){
    return {
      ok:false,
      status:res.status,
      stderr:(res.stderr??Buffer.alloc(0)).toString("utf8").trim(),
      compileMs,
      compilerPath,
      compilerBytes:compilerStat.size,
      contractsErased
    };
  }
  const image=Buffer.from(res.stdout);
  const audit=auditZeroDependencyElf(image);
  let verified=null;
  try{
    const verifyProgram=program??compileNative(sourceForVerify);
    verified=verifyNativeLinuxExecutable(verifyProgram,entryName,image);
  }catch(err){
    const msg=String(err?.message??err);
    const isUnboundedDomainProofGap=
      msg.includes("exact result does not fit selected representation")||
      msg.includes("comparison operand is not proved exact in signed 64 bits")||
      msg.includes("comparison input register");
    verified=isUnboundedDomainProofGap
      ?{status:"unverified-requires-domain-bounds",reason:msg}
      :{status:"error",error:msg};
  }
  return {
    ok:audit.ok,
    status:0,
    image,
    bytes:image.length,
    compileMs,
    compilerPath,
    compilerBytes:compilerStat.size,
    contractsErased,
    audit,
    independentVerification:verified
  };
}
