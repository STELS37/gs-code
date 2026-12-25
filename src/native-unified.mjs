import path from "node:path";
import { compileNative, parseNativeCompositionSource, validateNativeProgram, nativeArguments, evaluateNative, runNativeProgram, parseNativePhysicalSource, validateNativeExpression } from "./native-language.mjs";
import { compileNativeState, verifyNativeState, NativeEffectAuthorityError } from "./native-state.mjs";
import { compileNativeApplicationModel, linkNativeApplicationComposition } from "./native-projection.mjs";
import { compileNativeTensor } from "./native-tensor.mjs";
import { compileNativeRelations } from "./native-relations.mjs";
import { diagnoseNativeSource, summarizeNativeSource, offsetToLocation, splitTopLevelDeclarations } from "./native-diagnostics.mjs";
import { readdirSync, readFileSync, statSync, existsSync, mkdirSync, writeFileSync, realpathSync } from "node:fs";
import { createHash } from "node:crypto";
import { lexNative } from "./native-parser-graph.mjs";
import { Worker } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { createNativeWorkCoordinator } from "./evolution.mjs";
import { nativeResources, quoteNativeWorkspace, reserveNativeWorkspace } from "./native-resources.mjs";
import { compileNativeModule } from "./native-codegen.mjs";
import { synthesizeAffineFold, affineFoldFactor, summarizeAffineFold, composeAffineTransfers, applyAffineTransfer, executeAffineFold } from "./native-collection-opt.mjs";
import { synthesizeVectorFold, summarizeVectorFold, applyVectorFold, executeVectorFold, exactMatrixRuntime, multiplyExactMatrices } from "./native-sequence-demand.mjs";
import { isNativeArithmeticRegion } from "./native-polynomial.mjs";
import { mps2An385, machineMemoryAuthorityHash, machineMemoryAuthorityCovers } from "./native-machine-verify.mjs";
import { hashObject } from "./snapshot.mjs";
import { planStorageLifetimes, verifyStorageLifetimes } from "./native-storage-lifetime.mjs";
import { machinePolynomial, polynomialIdentity } from "./native-machine-domain.mjs";

// Unified multi-sublanguage GS Code authoring kernel:
//   - Sublanguage auto-detection (pure, presentation, state, tensor, relations, physical, compose)
//   - Multi-file prelude composition (`preludeSources` / `--with`) with local line:column mapping
//   - Universal contract-preserving outlining across ALL GS sublanguages (0 skipped files)
//   - Exact semantic context slicing (`sliceNativeSource`) for minimal-token targeted edits

function autoFixStatePresentationSource(source){
  // Safely normalize unambiguous cross-language dialect idioms outside strings & comments
  const applied=[];
  let out="";
  let i=0;
  const n=source.length;
  function replaceOutside(text){
    let t=text;
    const rules=[
      {kind:"strict-equality",re:/===/g,to:"=="},
      {kind:"strict-inequality",re:/!==/g,to:"!="},
      {kind:"type-alias",re:/(:\s*)(?:number|integer|i64|i32)\b/g,to:"$1int"},
      {kind:"type-alias",re:/(:\s*)(?:string|str)\b/g,to:"$1text"},
      {kind:"type-alias",re:/(:\s*)boolean\b/g,to:"$1bool"},
      {kind:"boolean-keyword",re:/\band\b/g,to:"&&"},
      {kind:"boolean-keyword",re:/\bor\b/g,to:"||"},
      {kind:"boolean-keyword",re:/\bnot\s+/g,to:"!"}
    ];
    for(const r of rules){
      const next=t.replace(r.re,r.to);
      if(next!==t){
        applied.push({kind:r.kind,description:`Normalized ${r.kind} in state/presentation source`});
        t=next;
      }
    }
    return t;
  }
  let buf="";
  while(i<n){
    if(source[i]==="/"&&source[i+1]==="/"){
      out+=replaceOutside(buf);buf="";
      const start=i;
      while(i<n&&source[i]!=="\n")i++;
      out+=source.slice(start,i);
    }else if(source[i]==='"'){
      out+=replaceOutside(buf);buf="";
      const start=i;i++;
      while(i<n){
        if(source[i]==="\\"&&i+1<n){i+=2;continue;}
        if(source[i]==='"'){i++;break;}
        i++;
      }
      out+=source.slice(start,i);
    }else{
      buf+=source[i++];
    }
  }
  if(buf)out+=replaceOutside(buf);
  return {source:out,applied};
}

function autoFixTensorSource(source){
  const applied=[];
  let out=source;
  const rules=[
    {kind:"tensor-dtype-alias",re:/(:\s*)(?:float32|float)\b/g,to:"$1f32"},
    {kind:"tensor-dtype-alias",re:/(:\s*)(?:float64|double)\b/g,to:"$1f64"},
    {kind:"tensor-dtype-alias",re:/(:\s*)(?:int32|int)\b/g,to:"$1i32"},
    {kind:"tensor-op-alias",re:/\bmm\s*\(/g,to:"matmul("},
    {kind:"tensor-op-alias",re:/\bT\s*\(/g,to:"transpose("}
  ];
  for(const r of rules){
    const next=out.replace(r.re,r.to);
    if(next!==out){
      applied.push({kind:r.kind,description:`Normalized ${r.kind} in tensor source`});
      out=next;
    }
  }
  return {source:out,applied};
}

function autoFixRelationsSource(source){
  const fixed=autoFixStatePresentationSource(source);
  let out=fixed.source;
  const applied=[...fixed.applied];
  const next=out.replace(/\btable\s+([A-Za-z_][A-Za-z_0-9]*\s*\()/g,"relation $1");
  if(next!==out){
    applied.push({kind:"relations-keyword",description:"Normalized table keyword to relation"});
    out=next;
  }
  return {source:out,applied};
}

function autoFixPhysicalSource(source){
  const applied=[];
  let out=source;
  const rules=[
    {kind:"physical-word-alias",re:/->\s*(?:u32|uint32|i32)\b/g,to:"->word32"},
    {kind:"physical-word-alias",re:/->\s*(?:u64|uint64|i64)\b/g,to:"->word64"}
  ];
  for(const r of rules){
    const next=out.replace(r.re,r.to);
    if(next!==out){
      applied.push({kind:r.kind,description:`Normalized ${r.kind} in physical source`});
      out=next;
    }
  }
  return {source:out,applied};
}

function stripCommentsAndStrings(source){
  const chars=[...source];
  let i=0;
  while(i<chars.length){
    if(chars[i]==="/"&&chars[i+1]==="/"){
      while(i<chars.length&&chars[i]!=="\n"){chars[i]=" ";i++;}
    }else if(chars[i]==='"'){
      chars[i]=" ";i++;
      while(i<chars.length){
        if(chars[i]==="\\"&&i+1<chars.length){chars[i]=" ";chars[i+1]=" ";i+=2;continue;}
        const end=chars[i]==='"';
        chars[i]=" ";i++;
        if(end)break;
      }
    }else i++;
  }
  return chars.join("");
}

export function detectNativeSublanguage(source){
  const clean=stripCommentsAndStrings(source);
  if(/^\s*compose\s*;/m.test(clean))return "compose";
  if(/^\s*relation\s+[A-Za-z_]/m.test(clean)||/^\s*table\s+[A-Za-z_][A-Za-z_0-9]*\s*\([^)]*\)\s*key\s*\(/m.test(clean))return "relations";
  if(/^\s*(?:cell|physical)\s+[A-Za-z_]/m.test(clean))return "physical";
  if(/^\s*input\s+[A-Za-z_][A-Za-z_0-9]*\s*:/m.test(clean)&&/^\s*output\s+[A-Za-z_]/m.test(clean))return "tensor";
  if(/^\s*state\s+[A-Za-z_]/m.test(clean)){
    if(/^\s*(?:screen|grid|section|vector|canvas|composition)\b/m.test(clean))return "presentation";
    return "state";
  }
  return "pure";
}

function formatSublanguageError(sublanguage,source,error){
  const raw=String(error?.message??error);
  const offMatch=/at offset (\d+)/.exec(raw);
  const offset=offMatch?Number(offMatch[1]):0;
  return {
    severity:"error",
    code:`${sublanguage}_error`,
    message:raw,
    location:offsetToLocation(source,offset)
  };
}

export async function diagnoseAnyNativeSource(source,{
  cursor,
  autoFix=false,
  verify=false,
  repair=false,
  allErrors=true,
  solver="auto",
  schema,
  preludeSources=[],
  autoResolve=false,
  targetFile=null,
  moduleIndex=null,
  cache=true,
  proofCache=defaultUnifiedProofCache
}={}){
  const sublanguage=detectNativeSublanguage(source);

  // Pure GS with optional multi-file preludes or automatic symbol-graph resolution
  if(sublanguage==="pure"){
    let resolvedPreludes=preludeSources;
    let resolvedFiles=[];
    let unresolvedSymbols=[];
    if(autoResolve&&!preludeSources.length){
      const resolved=resolveModulePreludes(source,{targetFile,index:moduleIndex});
      resolvedPreludes=resolved.preludeSources;
      resolvedFiles=resolved.preludeFiles.map(f=>f.path);
      unresolvedSymbols=resolved.unresolvedSymbols;
    }
    if(!resolvedPreludes.length){
      if(verify&&!repair&&!autoFix&&cursor===undefined&&cache&&proofCache){
        try{
          const compiled=compileNative(source);
          const key=makeUnifiedProofCacheKey({sublanguage:"pure",semanticHash:compiled.semanticHash,solver});
          const hit=proofCache.get(key);
          if(hit){
            const ok=hit.verification?.status==="proven";
            return {
              schema:"gs-code/native-diagnostics-v1",
              sublanguage:"pure",
              ok,
              semanticHash:compiled.semanticHash,
              cacheHit:true,
              verification:hit.verification,
              diagnostics:ok?[]:hit.verification?.diagnostics??[],
              ...(autoResolve?{autoResolved:{preludes:resolvedFiles,unresolvedSymbols}}:{})
            };
          }
          const t0=performance.now();
          const res=await diagnoseNativeSource(source,{cursor,autoFix,verify,repair,allErrors,solver,schema});
          const dt=performance.now()-t0;
          if(res.verification&&compiled.semanticHash){
            proofCache.set(key,{sublanguage:"pure",semanticHash:compiled.semanticHash,solver,verification:{...res.verification,diagnostics:res.diagnostics??[]},verifyMs:dt});
          }
          return {sublanguage:"pure",cacheHit:false,...(autoResolve?{autoResolved:{preludes:resolvedFiles,unresolvedSymbols}}:{}),...res};
        }catch{}
      }
      const res=await diagnoseNativeSource(source,{cursor,autoFix,verify,repair,allErrors,solver,schema});
      return {sublanguage:"pure",...(verify?{cacheHit:false}:{}),...(autoResolve?{autoResolved:{preludes:resolvedFiles,unresolvedSymbols}}:{}),...res};
    }
    const prefix=resolvedPreludes.map(s=>s.trimEnd()).join("\n")+"\n";
    const prefixLen=prefix.length;
    const prefixLines=prefix.split("\n").length-1;
    const combined=prefix+source;
    const combinedCursor=cursor===undefined?undefined:prefixLen+cursor;
    const res=await diagnoseNativeSource(combined,{
      cursor:combinedCursor,autoFix,verify,repair,allErrors,solver,schema
    });
    // Remap diagnostic locations back to target source coordinates
    const remapLoc=loc=>{
      if(!loc)return loc;
      if(loc.offset>=prefixLen){
        return offsetToLocation(source,loc.offset-prefixLen);
      }
      return {...loc,inPrelude:true};
    };
    const diagnostics=(res.diagnostics??[]).map(d=>({
      ...d,
      location:remapLoc(d.location)
    }));
    const targetSource=res.autoFix?.source&&res.autoFix.source.startsWith(prefix)
      ?res.autoFix.source.slice(prefixLen)
      :undefined;
    const repairedTargetSource=res.repair?.source&&res.repair.source.startsWith(prefix)
      ?res.repair.source.slice(prefixLen)
      :undefined;
    return {
      ...res,
      sublanguage:"pure",
      preludeCount:resolvedPreludes.length,
      preludeLines:prefixLines,
      ...(autoResolve?{autoResolved:{preludes:resolvedFiles,unresolvedSymbols}}:{}),
      diagnostics,
      ...(res.autoFix?{autoFix:{...res.autoFix,...(targetSource!==undefined?{source:targetSource}:{})}}:{}),
      ...(res.repair?{repair:{...res.repair,...(repairedTargetSource!==undefined?{source:repairedTargetSource}:{})}}:{})
    };
  }

  if(sublanguage==="presentation"||sublanguage==="state"){
    let activeSource=source;
    let stateAutoFix=null;
    if(autoFix){
      const fixed=autoFixStatePresentationSource(source);
      if(fixed.applied.length){
        try{
          if(sublanguage==="presentation")compileNativeApplicationModel(fixed.source);
          else compileNativeState(fixed.source);
          activeSource=fixed.source;
          stateAutoFix={applied:fixed.applied,source:fixed.source};
        }catch{
          // Keep original source if dialect normalization didn't produce valid state/presentation syntax
        }
      }
    }
    try{
      let compiled;
      let stateModel;
      if(sublanguage==="presentation"){
        compiled=compileNativeApplicationModel(activeSource);
        stateModel=compiled.state;
      }else{
        try{
          compiled=compileNativeState(activeSource);
          stateModel=compiled;
        }catch(stateErr){
          if(/^\s*view\s+[A-Za-z_]/m.test(stripCommentsAndStrings(activeSource))){
            compiled=compileNativeApplicationModel(activeSource);
            stateModel=compiled.state;
          }else throw stateErr;
        }
      }
      let verification;
      let cacheHit=false;
      if(verify){
        const cKey=cache&&proofCache?makeUnifiedProofCacheKey({sublanguage,semanticHash:stateModel.modelHash,solver}):null;
        const hit=cKey?proofCache.get(cKey):null;
        if(hit){
          verification=hit.verification;
          cacheHit=true;
        }else{
          const t0=performance.now();
          verification=await verifyNativeState(stateModel,{solver});
          const dt=performance.now()-t0;
          if(cKey)proofCache.set(cKey,{sublanguage,semanticHash:stateModel.modelHash,solver,verification,verifyMs:dt});
        }
      }
      const ok=!verify||verification?.status==="proven";
      const failedOps=[];
      if(!ok&&verification?.operations){
        for(const opRes of verification.operations){
          if(opRes.status!=="proven"){
            const opPattern=new RegExp(`\\bop\\s+${opRes.name}\\b`);
            const match=opPattern.exec(activeSource);
            failedOps.push({
              severity:"error",
              code:"state_contract_violation",
              operation:opRes.name,
              status:opRes.status,
              message:`Operation \`${opRes.name}\` failed state verification (${opRes.status})`,
              location:offsetToLocation(activeSource,match?match.index:0),
              ...(opRes.counterexample?{counterexample:opRes.counterexample}:{}),
              hint:`Check \`requires\`, \`set\`, and \`ensures\` on operation \`${opRes.name}\` against all state invariants.`
            });
          }
        }
      }
      let repairResult;
      if(!ok&&repair){
        repairResult=await repairNativeStateSource(activeSource,{sublanguage,solver});
      }
      return {
        schema:"gs-code/native-diagnostics-v1",
        sublanguage,
        ok,
        semanticHash:stateModel.modelHash,
        summary:{
          fields:stateModel.fields?.map(f=>`${f.name}:${f.type}`)??[],
          invariants:stateModel.invariants?.length??0,
          operations:stateModel.operations?.map(o=>o.name)??[],
          hasPresentation:sublanguage==="presentation"
        },
        ...(stateAutoFix?{autoFix:stateAutoFix}:{}),
        ...(verify?{cacheHit}:{}),
        ...(verification?{verification}:{}),
        ...(repairResult?{repair:repairResult}:{}),
        diagnostics:ok?[]:(failedOps.length?failedOps:[{
          severity:"error",
          code:"state_contract_violation",
          message:`State verification status: ${verification?.status}`,
          location:offsetToLocation(activeSource,0)
        }])
      };
    }catch(error){
      return {
        schema:"gs-code/native-diagnostics-v1",
        sublanguage,
        ok:false,
        diagnostics:[formatSublanguageError(sublanguage,source,error)]
      };
    }
  }

  if(sublanguage==="tensor"){
    let activeSource=source;
    let tensorAutoFix=null;
    if(autoFix){
      const fixed=autoFixTensorSource(source);
      if(fixed.applied.length){
        try{
          compileNativeTensor(fixed.source);
          activeSource=fixed.source;
          tensorAutoFix={applied:fixed.applied,source:fixed.source};
        }catch{}
      }
    }
    try{
      const ir=compileNativeTensor(activeSource);
      return {
        schema:"gs-code/native-diagnostics-v1",
        sublanguage:"tensor",
        ok:true,
        semanticHash:ir.semanticHash,
        summary:{
          inputs:ir.inputs?.map(i=>`${i.name}:${i.dtype}(${(i.shape??[]).join(",")})`)??[],
          outputs:ir.outputs?.map(o=>`${o.name}:${o.dtype}(${(o.shape??[]).join(",")})`)??[]
        },
        ...(tensorAutoFix?{autoFix:tensorAutoFix}:{}),
        diagnostics:[]
      };
    }catch(error){
      return {
        schema:"gs-code/native-diagnostics-v1",
        sublanguage:"tensor",
        ok:false,
        diagnostics:[formatSublanguageError("tensor",source,error)]
      };
    }
  }

  if(sublanguage==="relations"){
    let activeSource=source;
    let relAutoFix=null;
    if(autoFix){
      const fixed=autoFixRelationsSource(source);
      if(fixed.applied.length){
        try{
          compileNativeRelations(fixed.source);
          activeSource=fixed.source;
          relAutoFix={applied:fixed.applied,source:fixed.source};
        }catch{}
      }
    }
    try{
      const ir=compileNativeRelations(activeSource);
      return {
        schema:"gs-code/native-diagnostics-v1",
        sublanguage:"relations",
        ok:true,
        semanticHash:ir.modelHash,
        summary:{
          relations:ir.relations?.map(r=>r.name)??[],
          views:ir.views?.map(v=>v.name)??[]
        },
        ...(relAutoFix?{autoFix:relAutoFix}:{}),
        diagnostics:[]
      };
    }catch(error){
      return {
        schema:"gs-code/native-diagnostics-v1",
        sublanguage:"relations",
        ok:false,
        diagnostics:[formatSublanguageError("relations",source,error)]
      };
    }
  }

  if(sublanguage==="compose"){
    const fixed=autoFix?autoFixStatePresentationSource(source):{source,applied:[]};
    if(targetFile){
      try{
        const appSrc=readNativeApplicationSource(targetFile);
        const compiled=compileNativeApplicationModel(appSrc);
        const effectiveSolver=solver==="auto"?"native":solver;
        let verification=null;
        let cacheHit=false;
        if(verify){
          const cKey=cache&&proofCache?makeUnifiedProofCacheKey({sublanguage:"compose",semanticHash:compiled.state?.modelHash,solver:effectiveSolver}):null;
          const hit=cKey?proofCache.get(cKey):null;
          if(hit){
            verification=hit.verification;
            cacheHit=true;
          }else{
            const t0=performance.now();
            verification=await verifyNativeState(compiled.state,{solver:effectiveSolver});
            const dt=performance.now()-t0;
            if(cKey)proofCache.set(cKey,{sublanguage:"compose",semanticHash:compiled.state?.modelHash,solver:effectiveSolver,verification,verifyMs:dt});
          }
        }
        const ok=!verify||verification?.status==="proven";
        let repairResult=null;
        if(!ok&&repair){
          repairResult=await repairNativeComposeSource(fixed.source,{targetFile,solver:effectiveSolver});
        }
        const failedOps=[];
        if(!ok&&verification?.operations){
          for(const opRes of verification.operations){
            if(opRes.status!=="proven"){
              failedOps.push({
                severity:"error",
                code:"compose_contract_violation",
                operation:opRes.name,
                status:opRes.status,
                message:`Composed operation \`${opRes.name}\` failed verification (${opRes.status})`,
                location:offsetToLocation(source,0)
              });
            }
          }
        }
        return {
          schema:"gs-code/native-diagnostics-v1",
          sublanguage:"compose",
          ok,
          semanticHash:compiled.state?.modelHash??null,
          ...(verify?{cacheHit}:{}),
          summary:{
            logicalFields:compiled.composition?.logicalFields??(compiled.state?.fields?.length??0),
            physicalFields:compiled.composition?.physicalFields??(compiled.state?.fields?.length??0),
            invariants:(compiled.state?.invariants??[]).length,
            operations:(compiled.state?.operations??[]).map(o=>o.name)
          },
          ...(fixed.applied.length?{autoFix:{applied:fixed.applied,source:fixed.source}}:{}),
          ...(verification?{verification}:{}),
          ...(repairResult?{repair:repairResult}:{}),
          diagnostics:ok?[]:failedOps
        };
      }catch(error){
        return {
          schema:"gs-code/native-diagnostics-v1",
          sublanguage:"compose",
          ok:false,
          diagnostics:[formatSublanguageError("compose",source,error)]
        };
      }
    }
    const outline=structuralComposeOutline(fixed.source,Buffer.byteLength(fixed.source,"utf8"));
    return {
      schema:"gs-code/native-diagnostics-v1",
      sublanguage:"compose",
      ok:outline.ok,
      semanticHash:null,
      summary:outline.summary,
      ...(fixed.applied.length?{autoFix:{applied:fixed.applied,source:fixed.source}}:{}),
      diagnostics:[]
    };
  }

  if(sublanguage==="physical"){
    const fixed=autoFix?autoFixPhysicalSource(source):{source,applied:[]};
    try{
      const ir=compileNativePhysical(fixed.source);
      return {schema:"gs-code/native-diagnostics-v1",sublanguage:"physical",ok:true,appliedFixes:fixed.applied,diagnostics:[],summary:{cells:(ir.cells??[]).length,steps:(ir.steps??[]).length,width:ir.width??32},semanticHash:ir.semanticHash,source:fixed.source};
    }catch(error){
      return {schema:"gs-code/native-diagnostics-v1",sublanguage:"physical",ok:false,appliedFixes:fixed.applied,diagnostics:[formatSublanguageError("physical",fixed.source,error)],source:fixed.source};
    }
  }

  // physical
  try{
    const ir=compileNativePhysical(source);
    return {
      schema:"gs-code/native-diagnostics-v1",
      sublanguage:"physical",
      ok:true,
      semanticHash:ir.semanticHash,
      summary:{
        name:ir.name,
        width:ir.width,
        cells:ir.cells?.map(c=>`${c.name}:${c.access??c.kind??"cell"}`)??[],
        parameters:ir.parameterNames??[]
      },
      diagnostics:[]
    };
  }catch(error){
    return {
      schema:"gs-code/native-diagnostics-v1",
      sublanguage:"physical",
      ok:false,
      diagnostics:[formatSublanguageError("physical",source,error)]
    };
  }
}

// Token/declaration-level fallback outline for multi-module pure GS files whose
// dependencies were not passed in `preludeSources`.
function structuralPureOutline(source){
  const decls=splitTopLevelDeclarations(source);
  const functions=[];
  const declaredNames=new Set();
  for(const d of decls){
    const clean=stripCommentsAndStrings(d.text);
    const m=/^\s*fn\s+([A-Za-z_][A-Za-z_0-9]*)\s*\(([^)]*)\)\s*->\s*([^=;\n]+?)(?:\s+requires|\s+ensures|\s*=|\s*;)/.exec(clean);
    if(!m)continue;
    const name=m[1];
    declaredNames.add(name);
    // Extract signature + contracts up to top-level `=`
    let depth=0,eqIdx=-1;
    for(let i=0;i<clean.length;i++){
      const ch=clean[i];
      if(ch==="(")depth++;
      else if(ch===")"&&depth>0)depth--;
      else if(ch==="="&&depth===0&&clean[i+1]!=="="&&clean[i-1]!=="!"&&clean[i-1]!=="<"&&clean[i-1]!==">"&&clean[i-1]!=="="){
        eqIdx=i;break;
      }
    }
    const header=eqIdx!==-1?d.text.slice(0,eqIdx).replace(/\s+/g," ").trim()+";":d.text.replace(/\s+/g," ").trim();
    const bodyText=eqIdx!==-1?clean.slice(eqIdx+1):"";
    functions.push({name,header,bodyText,raw:d.text});
  }
  const byName=new Map(functions.map(f=>[f.name,f]));
  const calledBy=new Map(functions.map(f=>[f.name,new Set()]));
  const items=functions.map(f=>{
    const calls=new Set();
    const re=/\b([A-Za-z_][A-Za-z_0-9]*)\s*\(/g;
    let cm;
    while((cm=re.exec(f.bodyText))!==null){
      if(cm[1]!==f.name&&byName.has(cm[1])){
        calls.add(cm[1]);
        calledBy.get(cm[1]).add(f.name);
      }
    }
    return {name:f.name,signature:f.header,calls:[...calls].sort()};
  });
  for(const item of items)item.calledBy=[...(calledBy.get(item.name)??[])].sort();
  const outlineText=items.map(i=>i.signature).join("\n");
  const sourceBytes=Buffer.byteLength(source,"utf8");
  const outlineBytes=Buffer.byteLength(outlineText,"utf8");
  return {
    schema:"gs-code/native-outline-v1",
    sublanguage:"pure",
    ok:items.length>0,
    partial:true,
    structuralFallback:true,
    functionCount:items.length,
    functions:items,
    outline:outlineText,
    metrics:{
      sourceBytes,
      outlineBytes,
      savedBytes:Math.max(0,sourceBytes-outlineBytes),
      compressionPct:sourceBytes?Number(((1-outlineBytes/sourceBytes)*100).toFixed(1)):0
    }
  };
}

function structuralStatePresentationOutline(source,sublanguage,sourceBytes){
  const clean=stripCommentsAndStrings(source);
  const lines=[];
  let fields=0,invariants=0,views=0,ops=0;
  for(const m of clean.matchAll(/^\s*state\s+([A-Za-z_][A-Za-z_0-9]*)\s*:\s*([A-Za-z_][A-Za-z_0-9]*)/gm)){
    lines.push(`state ${m[1]}:${m[2]};`);
    fields++;
  }
  for(const _ of clean.matchAll(/^\s*invariant\b/gm))invariants++;
  if(invariants>0)lines.push(`// invariants: ${invariants}`);
  for(const m of clean.matchAll(/^\s*view\s+([A-Za-z_][A-Za-z_0-9]*)\s*:\s*([A-Za-z_][A-Za-z_0-9]*)/gm)){
    lines.push(`view ${m[1]}:${m[2]};`);
    views++;
  }
  for(const m of clean.matchAll(/^\s*op\s+([A-Za-z_][A-Za-z_0-9]*)\s*\(([^)]*)\)/gm)){
    lines.push(`op ${m[1]}(${m[2].trim().replace(/\s+/g," ")});`);
    ops++;
  }
  if(sublanguage==="presentation"){
    const sm=/^\s*screen\s+"([^"]*)"/m.exec(source);
    lines.push(`// presentation: ${sm?sm[1]:"screen"}`);
  }
  const outlineText=lines.join("\n");
  const outlineBytes=Buffer.byteLength(outlineText,"utf8");
  return {
    schema:"gs-code/native-outline-v1",
    sublanguage,
    ok:lines.length>0,
    partial:true,
    semanticHash:null,
    functionCount:ops+views,
    summary:{fields,invariants,views,operations:ops},
    outline:outlineText,
    metrics:{
      sourceBytes,
      outlineBytes,
      savedBytes:Math.max(0,sourceBytes-outlineBytes),
      compressionPct:sourceBytes?Number(((1-outlineBytes/sourceBytes)*100).toFixed(1)):0
    }
  };
}

function structuralComposeOutline(source,sourceBytes){
  const clean=stripCommentsAndStrings(source);
  const lines=["compose;"];
  let uses=0,shares=0,views=0,flows=0;
  for(const m of source.matchAll(/^\s*use\s+([A-Za-z_][A-Za-z_0-9]*)\s+"([^"]+)"/gm)){
    lines.push(`use ${m[1]} "${m[2]}";`);
    uses++;
  }
  for(const m of clean.matchAll(/^\s*share\s+([A-Za-z_][A-Za-z_0-9]*)\s*=/gm)){
    lines.push(`share ${m[1]};`);
    shares++;
  }
  for(const m of clean.matchAll(/^\s*view\s+([A-Za-z_][A-Za-z_0-9]*)\s*:\s*([A-Za-z_][A-Za-z_0-9]*)/gm)){
    lines.push(`view ${m[1]}:${m[2]};`);
    views++;
  }
  for(const m of clean.matchAll(/^\s*flow\s+([A-Za-z_][A-Za-z_0-9]*)\s*\(([^)]*)\)/gm)){
    lines.push(`flow ${m[1]}(${m[2].trim().replace(/\s+/g," ")});`);
    flows++;
  }
  const sm=/^\s*screen\s+"([^"]*)"/m.exec(source);
  if(sm)lines.push(`// presentation: ${sm[1]}`);
  const outlineText=lines.join("\n");
  const outlineBytes=Buffer.byteLength(outlineText,"utf8");
  return {
    schema:"gs-code/native-outline-v1",
    sublanguage:"compose",
    ok:true,
    partial:false,
    semanticHash:null,
    functionCount:flows,
    summary:{uses,shares,views,flows},
    outline:outlineText,
    metrics:{
      sourceBytes,
      outlineBytes,
      savedBytes:Math.max(0,sourceBytes-outlineBytes),
      compressionPct:sourceBytes?Number(((1-outlineBytes/sourceBytes)*100).toFixed(1)):0
    }
  };
}

function structuralFallbackOutline(source,sublanguage,sourceBytes){
  const clean=stripCommentsAndStrings(source);
  const lines=[];
  let fnCount=0;
  if(sublanguage==="relations"){
    for(const m of clean.matchAll(/^\s*(relation|group|join)\s+([A-Za-z_][A-Za-z_0-9]*)\b/gm)){
      lines.push(`${m[1]} ${m[2]};`);
      if(m[1]!=="relation")fnCount++;
    }
  }else if(sublanguage==="tensor"){
    for(const m of clean.matchAll(/^\s*(input|output)\s+([A-Za-z_][A-Za-z_0-9]*)\s*:([^;=\n]+)/gm)){
      lines.push(`${m[1]} ${m[2]}:${m[3].trim()};`);
      if(m[1]==="output")fnCount++;
    }
  }else if(sublanguage==="physical"){
    for(const m of clean.matchAll(/^\s*cell\s+([A-Za-z_][A-Za-z_0-9]*)\s*:\s*([A-Za-z_][A-Za-z_0-9]*)/gm)){
      lines.push(`cell ${m[1]}: ${m[2]};`);
    }
    for(const m of clean.matchAll(/^\s*physical\s+([A-Za-z_][A-Za-z_0-9]*)\s*\(([^)]*)\)/gm)){
      lines.push(`physical ${m[1]}(${m[2].trim().replace(/\s+/g," ")});`);
      fnCount++;
    }
  }
  const outlineText=lines.join("\n");
  const outlineBytes=Buffer.byteLength(outlineText,"utf8");
  return {
    schema:"gs-code/native-outline-v1",
    sublanguage,
    ok:lines.length>0,
    partial:true,
    semanticHash:null,
    functionCount:fnCount,
    outline:outlineText,
    metrics:{
      sourceBytes,
      outlineBytes,
      savedBytes:Math.max(0,sourceBytes-outlineBytes),
      compressionPct:sourceBytes?Number(((1-outlineBytes/sourceBytes)*100).toFixed(1)):0
    }
  };
}

export function summarizeAnyNativeSource(source,{preludeSources=[],autoResolve=false,targetFile=null,moduleIndex=null}={}){
  const sublanguage=detectNativeSublanguage(source);
  const sourceBytes=Buffer.byteLength(source,"utf8");

  if(sublanguage==="pure"){
    let resolvedPreludes=preludeSources;
    let autoResolved=null;
    if(autoResolve&&!preludeSources.length){
      const resolved=resolveModulePreludes(source,{targetFile,index:moduleIndex});
      resolvedPreludes=resolved.preludeSources;
      autoResolved={
        preludes:resolved.preludeFiles.map(f=>f.path),
        unresolvedSymbols:resolved.unresolvedSymbols
      };
    }
    if(resolvedPreludes.length){
      const prefix=resolvedPreludes.map(s=>s.trimEnd()).join("\n")+"\n";
      const combined=prefix+source;
      try{
        const preludeProg=compileNative(prefix);
        const preludeNames=new Set(preludeProg.functions.map(f=>f.name));
        const full=summarizeNativeSource(combined);
        if(full.ok){
          const ownFns=full.functions.filter(f=>!preludeNames.has(f.name));
          const outlineText=ownFns.map(f=>f.signature).join("\n");
          const outlineBytes=Buffer.byteLength(outlineText,"utf8");
          return {
            schema:"gs-code/native-outline-v1",
            sublanguage:"pure",
            ok:true,
            partial:false,
            semanticHash:full.semanticHash,
            ...(autoResolved?{autoResolved}:{}),
            functionCount:ownFns.length,
            functions:ownFns,
            outline:outlineText,
            metrics:{
              sourceBytes,
              outlineBytes,
              savedBytes:Math.max(0,sourceBytes-outlineBytes),
              compressionPct:sourceBytes?Number(((1-outlineBytes/sourceBytes)*100).toFixed(1)):0
            }
          };
        }
      }catch{}
    }
    const base=summarizeNativeSource(source);
    if(base.ok&&!base.partial)return {sublanguage:"pure",...(autoResolved?{autoResolved}:{}),...base};
    const structural=structuralPureOutline(source);
    if(structural.ok&&(!base.ok||structural.functionCount>base.functionCount)){
      return {...structural,...(autoResolved?{autoResolved}:{})};
    }
    return {sublanguage:"pure",...(autoResolved?{autoResolved}:{}),...base};
  }

  if(sublanguage==="compose"){
    return structuralComposeOutline(source,sourceBytes);
  }

  if(sublanguage==="presentation"||sublanguage==="state"){
    let compiled;
    try{
      compiled=sublanguage==="presentation"
        ?compileNativeApplicationModel(source)
        :compileNativeState(source);
    }catch{
      return structuralStatePresentationOutline(source,sublanguage,sourceBytes);
    }
    const st=sublanguage==="presentation"?compiled.state:compiled;
    const lines=[];
    for(const f of st.fields??[])lines.push(`state ${f.name}:${f.type};`);
    if((st.invariants?.length??0)>0)lines.push(`// invariants: ${st.invariants.length}`);
    for(const op of st.operations??[]){
      const params=(op.parameters??[]).map(p=>`${p.name}:${p.type}`).join(", ");
      const writes=(op.assignments??[]).map(a=>a.field).join(", ");
      lines.push(`op ${op.name}(${params})${writes?` // writes: ${writes}`:""};`);
    }
    if(sublanguage==="presentation"){
      const screenTitle=compiled.presentation?.title??compiled.presentation?.screen?.title??"screen";
      lines.push(`// presentation: ${screenTitle}`);
    }
    const outlineText=lines.join("\n");
    const outlineBytes=Buffer.byteLength(outlineText,"utf8");
    return {
      schema:"gs-code/native-outline-v1",
      sublanguage,
      ok:true,
      partial:false,
      semanticHash:st.modelHash,
      functionCount:(st.operations?.length??0),
      summary:{
        fields:(st.fields??[]).length,
        invariants:(st.invariants??[]).length,
        operations:(st.operations??[]).length
      },
      outline:outlineText,
      metrics:{
        sourceBytes,
        outlineBytes,
        savedBytes:Math.max(0,sourceBytes-outlineBytes),
        compressionPct:sourceBytes?Number(((1-outlineBytes/sourceBytes)*100).toFixed(1)):0
      }
    };
  }

  if(sublanguage==="tensor"){
    let ir;try{ir=compileNativeTensor(source);}catch{return structuralFallbackOutline(source,"tensor",sourceBytes);}
    const lines=[
      ...(ir.inputs??[]).map(i=>`input ${i.name}:${i.dtype}(${(i.shape??[]).join(",")});`),
      ...(ir.outputs??[]).map(o=>`output ${o.name}:${o.dtype}(${(o.shape??[]).join(",")});`)
    ];
    const outlineText=lines.join("\n");
    const outlineBytes=Buffer.byteLength(outlineText,"utf8");
    return {
      schema:"gs-code/native-outline-v1",
      sublanguage:"tensor",
      ok:true,
      partial:false,
      semanticHash:ir.semanticHash,
      functionCount:(ir.outputs?.length??0),
      outline:outlineText,
      metrics:{
        sourceBytes,
        outlineBytes,
        savedBytes:Math.max(0,sourceBytes-outlineBytes),
        compressionPct:sourceBytes?Number(((1-outlineBytes/sourceBytes)*100).toFixed(1)):0
      }
    };
  }

  if(sublanguage==="relations"){
    let ir;try{ir=compileNativeRelations(source);}catch{return structuralFallbackOutline(source,"relations",sourceBytes);}
    const lines=[
      ...(ir.relations??[]).map(r=>`relation ${r.name}(${(r.columns??[]).map(c=>`${c.name}:${c.type}`).join(", ")});`),
      ...(ir.views??[]).map(v=>`view ${v.name} (${v.kind??"derived"});`)
    ];
    const outlineText=lines.join("\n");
    const outlineBytes=Buffer.byteLength(outlineText,"utf8");
    return {
      schema:"gs-code/native-outline-v1",
      sublanguage:"relations",
      ok:true,
      partial:false,
      semanticHash:ir.modelHash,
      functionCount:(ir.views?.length??0),
      outline:outlineText,
      metrics:{
        sourceBytes,
        outlineBytes,
        savedBytes:Math.max(0,sourceBytes-outlineBytes),
        compressionPct:sourceBytes?Number(((1-outlineBytes/sourceBytes)*100).toFixed(1)):0
      }
    };
  }

  // physical
  let ir;try{ir=compileNativePhysical(source);}catch{return structuralFallbackOutline(source,"physical",sourceBytes);}
  const lines=[
    ...(ir.cells??[]).map(c=>`cell ${c.name}: ${c.access??c.kind??"cell"};`),
    `physical ${ir.name}(${(ir.parameterNames??[]).join(", ")}) -> word${ir.width??32}; // steps: ${(ir.steps??[]).length}`
  ];
  const outlineText=lines.join("\n");
  const outlineBytes=Buffer.byteLength(outlineText,"utf8");
  return {
    schema:"gs-code/native-outline-v1",
    sublanguage:"physical",
    ok:true,
    partial:false,
    semanticHash:ir.semanticHash,
    functionCount:1,
    outline:outlineText,
    metrics:{
      sourceBytes,
      outlineBytes,
      savedBytes:Math.max(0,sourceBytes-outlineBytes),
      compressionPct:sourceBytes?Number(((1-outlineBytes/sourceBytes)*100).toFixed(1)):0
    }
  };
}

// Exact minimal semantic context slice for targeted AI edits:
// Returns full source ONLY for `targets`, and contract-only signatures (bodies stripped)
// for callees/callers up to `depth`, omitting all unrelated functions.
// When `autoResolve: true`, also attaches ONLY the direct external contract signatures
// called by the sliced functions, avoiding full multi-file prelude ingestion.
// Exact minimal semantic context slice for `state` and `presentation` apps:
// Uses the compiled effect graph (`reads`, `writes`) to include ONLY the `state` fields
// read/written by the target `op`(s), the `invariant`s referencing written fields,
// and the target `op`(s) themselves — omitting unrelated fields, invariants, views, ops, and UI screens.
function sliceStatePresentationSource(source,targetSet,sublanguage){
  try{
    const compiled=sublanguage==="presentation"
      ?compileNativeApplicationModel(source)
      :compileNativeState(source);
    const st=sublanguage==="presentation"?compiled.state:compiled;
    const opMap=new Map((st.operations??[]).map(o=>[o.name,o]));
    const missing=[...targetSet].filter(t=>!opMap.has(t));
    if(missing.length){
      return {
        schema:"gs-code/native-slice-v1",
        ok:false,
        sublanguage,
        error:`Target operation(s) not found: ${missing.join(", ")}`,
        availableOperations:(st.operations??[]).map(o=>o.name)
      };
    }
    const usedFields=new Set();
    const writtenFields=new Set();
    for(const t of targetSet){
      const op=opMap.get(t);
      for(const w of op.effects?.writes??[]){usedFields.add(w);writtenFields.add(w);}
    }

    // Split top-level semicolon-terminated declarations (ignoring `screen { ... }` blocks)
    const clean=stripCommentsAndStrings(source);
    const decls=[];
    let start=0,braceDepth=0;
    for(let i=0;i<source.length;i++){
      const c=clean[i];
      if(c==="{")braceDepth++;
      else if(c==="}"&&braceDepth>0){
        braceDepth--;
        if(braceDepth===0){start=i+1;}
      }else if(c===";"&&braceDepth===0){
        decls.push({text:source.slice(start,i+1).trim(),clean:clean.slice(start,i+1).trim()});
        start=i+1;
      }
    }

    // Collect exact fields referenced by target operations and affected invariants
    const allFieldNames=new Set((st.fields??[]).map(f=>f.name));
    const addRefs=text=>{
      for(const m of text.matchAll(/\b(?:before|after)\.([A-Za-z_][A-Za-z_0-9]*)\b/g)){
        if(allFieldNames.has(m[1]))usedFields.add(m[1]);
      }
    };
    for(const d of decls){
      const om=/^(?:\/\/[^\n]*\n|\s)*op\s+([A-Za-z_][A-Za-z_0-9]*)\s*\(/.exec(d.clean);
      if(om&&targetSet.has(om[1]))addRefs(d.clean);
    }
    for(const d of decls){
      const im=/^(?:\/\/[^\n]*\n|\s)*invariant\b/.exec(d.clean);
      if(im&&[...writtenFields].some(f=>new RegExp(`\\bbefore\\.${f}\\b`).test(d.clean))){
        addRefs(d.clean);
      }
    }

    const sections=[];
    const includedFields=[];
    let includedInvariants=0;
    for(const d of decls){
      const sm=/^(?:\/\/[^\n]*\n|\s)*state\s+([A-Za-z_][A-Za-z_0-9]*)\s*:/.exec(d.clean);
      if(sm){
        if(usedFields.has(sm[1])){
          sections.push(d.text.replace(/^(?:\/\/[^\n]*\n|\s)+/,""));
          includedFields.push(sm[1]);
        }
        continue;
      }
      const im=/^(?:\/\/[^\n]*\n|\s)*invariant\b/.exec(d.clean);
      if(im){
        const touches=[...writtenFields].some(f=>new RegExp(`\\bbefore\\.${f}\\b`).test(d.clean));
        if(touches){
          sections.push(d.text.replace(/^(?:\/\/[^\n]*\n|\s)+/,""));
          includedInvariants++;
        }
        continue;
      }
      const om=/^(?:\/\/[^\n]*\n|\s)*op\s+([A-Za-z_][A-Za-z_0-9]*)\s*\(/.exec(d.clean);
      if(om){
        if(targetSet.has(om[1])){
          sections.push(d.text.replace(/^(?:\/\/[^\n]*\n|\s)+/,""));
        }
      }
    }

    const sliceText=sections.join("\n\n");
    const sourceBytes=Buffer.byteLength(source,"utf8");
    const sliceBytes=Buffer.byteLength(sliceText,"utf8");
    return {
      schema:"gs-code/native-slice-v1",
      ok:true,
      sublanguage,
      targets:[...targetSet],
      includedFields,
      includedInvariants,
      totalInvariants:(st.invariants??[]).length,
      omittedOperations:(st.operations??[]).length-targetSet.size,
      totalOperations:(st.operations??[]).length,
      slice:sliceText,
      metrics:{
        sourceBytes,
        sliceBytes,
        savedBytes:Math.max(0,sourceBytes-sliceBytes),
        compressionPct:sourceBytes?Number(((1-sliceBytes/sourceBytes)*100).toFixed(1)):0
      }
    };
  }catch(error){
    return {
      schema:"gs-code/native-slice-v1",
      ok:false,
      sublanguage,
      error:error.message
    };
  }
}

function sliceRelationsSource(source,targetSet){
  try{
    const ir=compileNativeRelations(source);
    const decls=splitTopLevelDeclarations(source).map(d=>({text:d.text.trim(),clean:stripCommentsAndStrings(d.text).trim()}));
    const byName=new Map();
    const deps=new Map();
    const order=[];
    for(const d of decls){
      const m=/^(?:\/\/[^\n]*\n|\s)*(relation|group|join)\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(d.clean);
      if(!m)continue;
      const kind=m[1],name=m[2];
      byName.set(name,{kind,name,text:d.text.replace(/^(?:\/\/[^\n]*\n|\s)+/,"")});
      order.push(name);
      const depSet=new Set();
      if(kind==="group"){
        const fm=/\bfrom\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(d.clean);
        if(fm)depSet.add(fm[1]);
      }else if(kind==="join"){
        const jm=/\bfrom\s+([A-Za-z_][A-Za-z_0-9]*)\s*,\s*([A-Za-z_][A-Za-z_0-9]*)\b/.exec(d.clean);
        if(jm){depSet.add(jm[1]);depSet.add(jm[2]);}
      }
      deps.set(name,depSet);
    }
    const missing=[...targetSet].filter(t=>!byName.has(t));
    if(missing.length){
      return {schema:"gs-code/native-slice-v1",ok:false,sublanguage:"relations",error:`Target relation/view(s) not found: ${missing.join(", ")}`,availableTargets:order};
    }
    const needed=new Set(targetSet);
    const queue=[...targetSet];
    while(queue.length){
      const cur=queue.shift();
      for(const dep of deps.get(cur)??[]){
        if(!needed.has(dep)&&byName.has(dep)){needed.add(dep);queue.push(dep);}
      }
    }
    const sections=[];
    const includedRelations=[],includedViews=[];
    for(const name of order){
      if(!needed.has(name))continue;
      const item=byName.get(name);
      sections.push(item.text);
      if(item.kind==="relation")includedRelations.push(name);
      else includedViews.push(name);
    }
    const sliceText=sections.join("\n\n");
    const sourceBytes=Buffer.byteLength(source,"utf8");
    const sliceBytes=Buffer.byteLength(sliceText,"utf8");
    return {
      schema:"gs-code/native-slice-v1",
      ok:true,
      sublanguage:"relations",
      targets:[...targetSet],
      includedRelations,
      includedViews,
      totalRelations:(ir.relations??[]).length,
      totalViews:(ir.views??[]).length,
      omittedDeclarations:order.length-needed.size,
      slice:sliceText,
      metrics:{
        sourceBytes,
        sliceBytes,
        savedBytes:Math.max(0,sourceBytes-sliceBytes),
        compressionPct:sourceBytes?Number(((1-sliceBytes/sourceBytes)*100).toFixed(1)):0
      }
    };
  }catch(error){
    return {schema:"gs-code/native-slice-v1",ok:false,sublanguage:"relations",error:error.message};
  }
}

function sliceTensorSource(source,targetSet){
  try{
    const ir=compileNativeTensor(source);
    const decls=splitTopLevelDeclarations(source).map(d=>({text:d.text.trim(),clean:stripCommentsAndStrings(d.text).trim()}));
    const byName=new Map();
    const order=[];
    for(const d of decls){
      const m=/^(?:\/\/[^\n]*\n|\s)*(input|let|output)\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(d.clean);
      if(!m)continue;
      const kind=m[1],name=m[2];
      const eqIdx=d.clean.indexOf("=");
      const rhs=eqIdx!==-1?d.clean.slice(eqIdx+1):"";
      byName.set(name,{kind,name,rhs,text:d.text.replace(/^(?:\/\/[^\n]*\n|\s)+/,"")});
      order.push(name);
    }
    const missing=[...targetSet].filter(t=>!byName.has(t));
    if(missing.length){
      return {schema:"gs-code/native-slice-v1",ok:false,sublanguage:"tensor",error:`Target tensor node(s) not found: ${missing.join(", ")}`,availableTargets:order};
    }
    const needed=new Set(targetSet);
    const queue=[...targetSet];
    while(queue.length){
      const cur=queue.shift();
      const item=byName.get(cur);
      if(!item||!item.rhs)continue;
      const idRe=/\b([A-Za-z_][A-Za-z_0-9]*)\b/g;
      let m;
      while((m=idRe.exec(item.rhs))!==null){
        const id=m[1];
        if(id!==cur&&byName.has(id)&&!needed.has(id)){needed.add(id);queue.push(id);}
      }
    }
    const sections=[];
    const includedInputs=[],includedLets=[],includedOutputs=[];
    for(const name of order){
      if(!needed.has(name))continue;
      const item=byName.get(name);
      sections.push(item.text);
      if(item.kind==="input")includedInputs.push(name);
      else if(item.kind==="let")includedLets.push(name);
      else includedOutputs.push(name);
    }
    const sliceText=sections.join("\n");
    const sourceBytes=Buffer.byteLength(source,"utf8");
    const sliceBytes=Buffer.byteLength(sliceText,"utf8");
    return {
      schema:"gs-code/native-slice-v1",
      ok:true,
      sublanguage:"tensor",
      targets:[...targetSet],
      includedInputs,
      includedLets,
      includedOutputs,
      totalInputs:(ir.inputs??[]).length,
      totalOutputs:(ir.outputs??[]).length,
      omittedDeclarations:order.length-needed.size,
      slice:sliceText,
      metrics:{
        sourceBytes,
        sliceBytes,
        savedBytes:Math.max(0,sourceBytes-sliceBytes),
        compressionPct:sourceBytes?Number(((1-sliceBytes/sourceBytes)*100).toFixed(1)):0
      }
    };
  }catch(error){
    return {schema:"gs-code/native-slice-v1",ok:false,sublanguage:"tensor",error:error.message};
  }
}

function slicePhysicalSource(source,targetSet){
  try{
    const lines=source.split("\n");
    const cells=new Map();
    const routines=new Map();
    const order=[];
    let cur=null;
    const flush=()=>{
      if(!cur)return;
      const raw=cur.lines.join("\n").trimEnd();
      const clean=stripCommentsAndStrings(raw);
      if(cur.kind==="cell"){cells.set(cur.name,raw);order.push({kind:"cell",name:cur.name});}
      else if(cur.kind==="physical"){routines.set(cur.name,{raw,clean});order.push({kind:"physical",name:cur.name});}
      cur=null;
    };
    for(const line of lines){
      const cl=stripCommentsAndStrings(line);
      const cm=/^\s*cell\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(cl);
      const pm=/^\s*physical\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(cl);
      if(cm){flush();cur={kind:"cell",name:cm[1],lines:[line]};continue;}
      if(pm){flush();cur={kind:"physical",name:pm[1],lines:[line]};continue;}
      if(cur){cur.lines.push(line);}
    }
    flush();
    const missing=[...targetSet].filter(t=>!routines.has(t)&&!cells.has(t));
    if(missing.length){
      return {schema:"gs-code/native-slice-v1",ok:false,sublanguage:"physical",error:`Target physical routine/cell(s) not found: ${missing.join(", ")}`,availableTargets:[...routines.keys(),...cells.keys()]};
    }
    const usedCells=new Set();
    const usedRoutines=new Set();
    for(const t of targetSet){
      if(cells.has(t))usedCells.add(t);
      if(routines.has(t)){
        usedRoutines.add(t);
        const body=routines.get(t).clean;
        for(const cName of cells.keys()){
          if(new RegExp(`\\b${cName}\\b`).test(body))usedCells.add(cName);
        }
      }
    }
    const sections=[];
    for(const o of order){
      if(o.kind==="cell"&&usedCells.has(o.name))sections.push(cells.get(o.name));
      else if(o.kind==="physical"&&usedRoutines.has(o.name))sections.push(routines.get(o.name).raw);
    }
    const sliceText=sections.join("\n");
    const sourceBytes=Buffer.byteLength(source,"utf8");
    const sliceBytes=Buffer.byteLength(sliceText,"utf8");
    return {
      schema:"gs-code/native-slice-v1",
      ok:true,
      sublanguage:"physical",
      targets:[...targetSet],
      includedCells:[...usedCells],
      includedRoutines:[...usedRoutines],
      totalCells:cells.size,
      totalRoutines:routines.size,
      omittedDeclarations:(cells.size+routines.size)-(usedCells.size+usedRoutines.size),
      slice:sliceText,
      metrics:{
        sourceBytes,
        sliceBytes,
        savedBytes:Math.max(0,sourceBytes-sliceBytes),
        compressionPct:sourceBytes?Number(((1-sliceBytes/sourceBytes)*100).toFixed(1)):0
      }
    };
  }catch(error){
    return {schema:"gs-code/native-slice-v1",ok:false,sublanguage:"physical",error:error.message};
  }
}

function sliceComposeSource(source,targetSet){
  try{
    const decls=splitTopLevelDeclarations(source).map(d=>({text:d.text.trim(),clean:stripCommentsAndStrings(d.text).trim()}));
    const items=[];
    const flows=new Map();
    const uses=new Map();
    const shares=new Map();
    const views=new Map();
    for(const d of decls){
      const raw=d.text.replace(/^(?:\/\/[^\n]*\n|\s)+/,"");
      let m;
      if((m=/^(?:\/\/[^\n]*\n|\s)*compose\s*;/.exec(d.clean))){items.push({kind:"compose",name:"compose",raw});continue;}
      if((m=/^(?:\/\/[^\n]*\n|\s)*use\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(d.clean))){uses.set(m[1],raw);items.push({kind:"use",name:m[1],raw});continue;}
      if((m=/^(?:\/\/[^\n]*\n|\s)*share\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(d.clean))){shares.set(m[1],{raw,clean:d.clean});items.push({kind:"share",name:m[1],raw});continue;}
      if((m=/^(?:\/\/[^\n]*\n|\s)*view\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(d.clean))){views.set(m[1],{raw,clean:d.clean});items.push({kind:"view",name:m[1],raw});continue;}
      if((m=/^(?:\/\/[^\n]*\n|\s)*flow\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(d.clean))){flows.set(m[1],{raw,clean:d.clean});items.push({kind:"flow",name:m[1],raw});continue;}
    }
    const missing=[...targetSet].filter(t=>!flows.has(t)&&!views.has(t));
    if(missing.length){
      return {schema:"gs-code/native-slice-v1",ok:false,sublanguage:"compose",error:`Target flow/view(s) not found: ${missing.join(", ")}`,availableTargets:[...flows.keys(),...views.keys()]};
    }
    const usedUses=new Set();
    const usedShares=new Set();
    const usedViews=new Set();
    const usedFlows=new Set();
    const scanDeps=text=>{
      for(const u of uses.keys())if(new RegExp(`\\b${u}(?:\\.|__)`).test(text))usedUses.add(u);
      for(const sh of shares.keys())if(new RegExp(`\\b${sh}\\b`).test(text))usedShares.add(sh);
      for(const v of views.keys())if(new RegExp(`\\b${v}\\b`).test(text))usedViews.add(v);
    };
    for(const t of targetSet){
      if(flows.has(t)){usedFlows.add(t);scanDeps(flows.get(t).clean);}
      if(views.has(t)){usedViews.add(t);scanDeps(views.get(t).clean);}
    }
    const sections=[];
    for(const it of items){
      if(it.kind==="compose")sections.push(it.raw);
      else if(it.kind==="use"&&usedUses.has(it.name))sections.push(it.raw);
      else if(it.kind==="share"&&usedShares.has(it.name))sections.push(it.raw);
      else if(it.kind==="view"&&usedViews.has(it.name))sections.push(it.raw);
      else if(it.kind==="flow"&&usedFlows.has(it.name))sections.push(it.raw);
    }
    const sliceText=sections.join("\n");
    const sourceBytes=Buffer.byteLength(source,"utf8");
    const sliceBytes=Buffer.byteLength(sliceText,"utf8");
    return {
      schema:"gs-code/native-slice-v1",
      ok:true,
      sublanguage:"compose",
      targets:[...targetSet],
      includedUses:[...usedUses],
      includedShares:[...usedShares],
      includedViews:[...usedViews],
      includedFlows:[...usedFlows],
      omittedFlows:flows.size-usedFlows.size,
      slice:sliceText,
      metrics:{
        sourceBytes,
        sliceBytes,
        savedBytes:Math.max(0,sourceBytes-sliceBytes),
        compressionPct:sourceBytes?Number(((1-sliceBytes/sourceBytes)*100).toFixed(1)):0
      }
    };
  }catch(error){
    return {schema:"gs-code/native-slice-v1",ok:false,sublanguage:"compose",error:error.message};
  }
}

export function sliceNativeSource(source,targets,{
  depth=1,
  includeCallers=true,
  preludeSources=[],
  autoResolve=false,
  targetFile=null,
  moduleIndex=null
}={}){
  const targetList=Array.isArray(targets)?targets:[targets];
  const targetSet=new Set(targetList.filter(Boolean));
  const sublanguage=detectNativeSublanguage(source);
  if(sublanguage==="state"||sublanguage==="presentation"){
    return sliceStatePresentationSource(source,targetSet,sublanguage);
  }
  if(sublanguage==="relations"){
    return sliceRelationsSource(source,targetSet);
  }
  if(sublanguage==="tensor"){
    return sliceTensorSource(source,targetSet);
  }
  if(sublanguage==="physical"){
    return slicePhysicalSource(source,targetSet);
  }
  if(sublanguage==="compose"){
    return sliceComposeSource(source,targetSet);
  }
  let resolved=null;
  let effectivePreludes=preludeSources;
  if(autoResolve&&!preludeSources.length){
    resolved=resolveModulePreludes(source,{targetFile,index:moduleIndex});
    effectivePreludes=resolved.preludeSources;
  }
  const outline=summarizeAnyNativeSource(source,{preludeSources:effectivePreludes});
  if(!outline.ok||outline.sublanguage!=="pure"||!outline.functions?.length){
    return {
      schema:"gs-code/native-slice-v1",
      ok:false,
      error:"Slicing requires a pure GS module with function declarations",
      sublanguage:outline.sublanguage
    };
  }

  const decls=splitTopLevelDeclarations(source);
  const rawByName=new Map();
  for(const d of decls){
    const m=/^\s*fn\s+([A-Za-z_][A-Za-z_0-9]*)\b/.exec(stripCommentsAndStrings(d.text));
    if(m)rawByName.set(m[1],d.text.trim());
  }

  const fnMap=new Map(outline.functions.map(f=>[f.name,f]));
  const missing=[...targetSet].filter(t=>!fnMap.has(t));
  if(missing.length){
    return {
      schema:"gs-code/native-slice-v1",
      ok:false,
      error:`Target function(s) not found: ${missing.join(", ")}`,
      availableFunctions:outline.functions.map(f=>f.name)
    };
  }

  // Augment compiled IR call graph with source-level calls (captures functions inlined by compileNative and contract calls)
  const srcCalls=new Map(outline.functions.map(f=>[f.name,new Set(f.calls??[])]));
  const srcCalledBy=new Map(outline.functions.map(f=>[f.name,new Set(f.calledBy??[])]));
  const externalCallsByFn=new Map(outline.functions.map(f=>[f.name,new Set()]));
  const directExtMap=new Map((resolved?.directExternalSignatures??[]).map(e=>[e.symbol,e]));
  for(const [fnName,rawDecl] of rawByName.entries()){
    if(!fnMap.has(fnName))continue;
    const clean=stripCommentsAndStrings(rawDecl);
    const re=/\b([A-Za-z_][A-Za-z_0-9]*)\s*\(/g;
    let m;
    while((m=re.exec(clean))!==null){
      const callee=m[1];
      if(callee!==fnName&&fnMap.has(callee)){
        srcCalls.get(fnName).add(callee);
        srcCalledBy.get(callee).add(fnName);
      }else if(callee!==fnName&&directExtMap.has(callee)){
        externalCallsByFn.get(fnName).add(callee);
      }
    }
  }

  // BFS for callees and (optionally) callers up to `depth`
  const contextSignatures=new Set();
  let frontier=[...targetSet];
  const visited=new Set(targetSet);
  for(let d=0;d<depth;d++){
    const next=[];
    for(const name of frontier){
      const neighbors=[
        ...(srcCalls.get(name)??[]),
        ...(includeCallers?(srcCalledBy.get(name)??[]):[])
      ];
      for(const nb of neighbors){
        if(!visited.has(nb)&&fnMap.has(nb)){
          visited.add(nb);
          contextSignatures.add(nb);
          next.push(nb);
        }
      }
    }
    frontier=next;
    if(!frontier.length)break;
  }

  // Collect minimal external contract signatures directly referenced by targets (and depth-1 context)
  const usedExternal=[];
  const seenExternal=new Set();
  const extInspectNames=depth>0?[...targetSet,...contextSignatures]:[...targetSet];
  for(const fnName of extInspectNames){
    for(const sym of externalCallsByFn.get(fnName)??[]){
      if(!seenExternal.has(sym)&&directExtMap.has(sym)){
        seenExternal.add(sym);
        usedExternal.push(directExtMap.get(sym));
      }
    }
  }

  // Preserve original module declaration order, with external contract stubs first
  const sections=[];
  for(const ext of usedExternal){
    sections.push(`// external contract from ${ext.from}\n${ext.signature}`);
  }
  for(const fn of outline.functions){
    if(targetSet.has(fn.name)){
      sections.push(rawByName.get(fn.name)??fn.signature);
    }else if(contextSignatures.has(fn.name)){
      sections.push(`// contract-only dependency\n${fn.signature}`);
    }
  }
  const sliceText=sections.join("\n\n");
  const sourceBytes=Buffer.byteLength(source,"utf8");
  const preludeBytes=(resolved?.preludeFiles??[]).reduce((acc,f)=>acc+Buffer.byteLength(f.source,"utf8"),0);
  const fullContextBytes=sourceBytes+preludeBytes;
  const sliceBytes=Buffer.byteLength(sliceText,"utf8");
  return {
    schema:"gs-code/native-slice-v1",
    ok:true,
    targets:[...targetSet],
    contextFunctions:[...contextSignatures],
    ...(autoResolve?{
      externalDependencies:usedExternal.map(e=>({symbol:e.symbol,from:e.from})),
      resolvedPreludes:(resolved?.preludeFiles??[]).map(f=>f.path)
    }:{}),
    omittedFunctions:outline.functions.length-targetSet.size-contextSignatures.size,
    totalFunctions:outline.functions.length,
    depth,
    slice:sliceText,
    metrics:{
      sourceBytes,
      ...(preludeBytes?{preludeBytes,fullContextBytes}:{}),
      sliceBytes,
      savedBytes:Math.max(0,sourceBytes-sliceBytes),
      compressionPct:sourceBytes?Number(((1-sliceBytes/sourceBytes)*100).toFixed(1)):0,
      ...(preludeBytes?{
        crossModuleSavedBytes:Math.max(0,fullContextBytes-sliceBytes),
        crossModuleCompressionPct:fullContextBytes?Number(((1-sliceBytes/fullContextBytes)*100).toFixed(1)):0
      }:{})
    }
  };
}


function collectGsFiles(target,out=[]){
  const st=statSync(target);
  if(st.isFile()){
    if(target.endsWith(".gs"))out.push(target);
    return out;
  }
  for(const entry of readdirSync(target,{withFileTypes:true})){
    if(entry.name==="node_modules"||entry.name===".git")continue;
    const full=path.join(target,entry.name);
    if(entry.isDirectory())collectGsFiles(full,out);
    else if(entry.isFile()&&entry.name.endsWith(".gs"))out.push(full);
  }
  return out;
}

// Multi-file batch project verification & health engine powered by the semantic-hash proof cache.
export async function verifyNativeProject(rootOrFiles,{
  verify=true,
  solver="native",
  cache=true,
  proofCache=defaultUnifiedProofCache,
  maxFiles=500
}={}){
  const t0=performance.now();
  const files=Array.isArray(rootOrFiles)
    ?rootOrFiles.slice(0,maxFiles)
    :collectGsFiles(rootOrFiles).sort().slice(0,maxFiles);

  const bySublanguage={};
  const results=[];
  let totalSourceBytes=0;
  let totalOutlineBytes=0;
  let passedCount=0;
  let provenCount=0;
  let cacheHits=0;
  const failures=[];

  for(const file of files){
    const source=readFileSync(file,"utf8");
    const outline=summarizeAnyNativeSource(source);
    const sub=outline.sublanguage??detectNativeSublanguage(source);
    bySublanguage[sub]=(bySublanguage[sub]??0)+1;
    totalSourceBytes+=outline.metrics?.sourceBytes??Buffer.byteLength(source,"utf8");
    totalOutlineBytes+=outline.metrics?.outlineBytes??0;

    const shouldVerify=verify&&["pure","state","presentation","compose"].includes(sub);
    const diag=await diagnoseAnyNativeSource(source,{
      verify:shouldVerify,
      solver,
      targetFile:file,
      cache,
      proofCache
    });
    if(diag.cacheHit)cacheHits++;
    if(diag.ok)passedCount++;
    const isProven=diag.verification?.status==="proven";
    if(isProven)provenCount++;
    if(!diag.ok){
      failures.push({
        file,
        sublanguage:sub,
        diagnostics:(diag.diagnostics??[]).slice(0,3)
      });
    }
    results.push({
      file,
      sublanguage:sub,
      ok:diag.ok,
      proven:isProven,
      cacheHit:Boolean(diag.cacheHit),
      semanticHash:diag.semanticHash??null,
      compressionPct:outline.metrics?.compressionPct??0
    });
  }

  const totalMs=Number((performance.now()-t0).toFixed(2));
  return {
    schema:"gs-code/native-project-audit-v1",
    totalFiles:files.length,
    passedCount,
    failedCount:files.length-passedCount,
    provenCount,
    cacheHits,
    bySublanguage,
    compression:{
      sourceBytes:totalSourceBytes,
      outlineBytes:totalOutlineBytes,
      compressionPct:totalSourceBytes?Number(((1-totalOutlineBytes/totalSourceBytes)*100).toFixed(1)):0
    },
    elapsedMs:totalMs,
    cacheStats:proofCache?.getStats?.()??null,
    failures,
    results
  };
}

// --- Merged from src/native-unified.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Content-addressed semantic-hash proof cache for the unified GS Code authoring kernel
// (covers `pure`, `state`, `presentation`, and `compose` sublanguages).
// Keys are derived from cryptographic SHA-256 of (schema, sublanguage, solver, semanticHash/modelHash),
// so any semantic change to AST, types, invariants, or component composition automatically invalidates the entry.

const CACHE_SCHEMA="gs-code/native-unified-proof-cache-v1";
const DEFAULT_MAX_ENTRIES=2048;

export function makeUnifiedProofCacheKey({sublanguage,semanticHash,solver="auto"}){
  if(!semanticHash||typeof semanticHash!=="string")return null;
  return createHash("sha256")
    .update(`${CACHE_SCHEMA}|${sublanguage}|${solver}|${semanticHash}`)
    .digest("hex");
}

export class UnifiedProofCache{
  constructor({maxEntries=DEFAULT_MAX_ENTRIES}={}){
    this.maxEntries=maxEntries;
    this.entries=new Map();
    this.stats={hits:0,misses:0,stores:0,savedMs:0};
  }

  get(key){
    if(!key||!this.entries.has(key)){
      this.stats.misses++;
      return null;
    }
    const entry=this.entries.get(key);
    this.entries.delete(key);
    this.entries.set(key,entry);
    this.stats.hits++;
    this.stats.savedMs+=entry.verifyMs??0;
    return {
      ...entry,
      verification:structuredClone(entry.verification),
      cacheHit:true
    };
  }

  set(key,{sublanguage,semanticHash,solver,verification,verifyMs=0}){
    if(!key||!verification)return;
    if(this.entries.has(key))this.entries.delete(key);
    else if(this.entries.size>=this.maxEntries){
      const oldest=this.entries.keys().next().value;
      if(oldest!==undefined)this.entries.delete(oldest);
    }
    this.entries.set(key,{
      sublanguage,
      semanticHash,
      solver,
      verification:structuredClone(verification),
      verifyMs:Number(verifyMs.toFixed(3)),
      cachedAt:new Date().toISOString()
    });
    this.stats.stores++;
  }

  clear(){
    this.entries.clear();
    this.stats={hits:0,misses:0,stores:0,savedMs:0};
  }

  getStats(){
    const total=this.stats.hits+this.stats.misses;
    return {
      schema:CACHE_SCHEMA,
      entries:this.entries.size,
      maxEntries:this.maxEntries,
      hits:this.stats.hits,
      misses:this.stats.misses,
      stores:this.stats.stores,
      hitRatePct:total?Number(((this.stats.hits/total)*100).toFixed(1)):0,
      savedMs:Number(this.stats.savedMs.toFixed(2))
    };
  }

  saveToFile(filePath){
    const dir=path.dirname(filePath);
    if(!existsSync(dir))mkdirSync(dir,{recursive:true});
    const payload={
      schema:CACHE_SCHEMA,
      savedAt:new Date().toISOString(),
      entries:[...this.entries.entries()]
    };
    writeFileSync(filePath,JSON.stringify(payload,null,2),"utf8");
    return {ok:true,filePath,entries:this.entries.size};
  }

  loadFromFile(filePath){
    if(!existsSync(filePath))return {ok:false,loaded:0};
    const parsed=JSON.parse(readFileSync(filePath,"utf8"));
    if(parsed?.schema!==CACHE_SCHEMA||!Array.isArray(parsed.entries)){
      return {ok:false,loaded:0};
    }
    let loaded=0;
    for(const [k,v] of parsed.entries){
      if(typeof k==="string"&&v&&typeof v==="object"&&v.verification){
        this.entries.set(k,v);
        loaded++;
      }
    }
    return {ok:true,loaded};
  }
}

export const defaultUnifiedProofCache=new UnifiedProofCache();

export function getUnifiedProofCacheStats(cache=defaultUnifiedProofCache){
  return cache.getStats();
}

export function clearUnifiedProofCache(cache=defaultUnifiedProofCache){
  cache.clear();
}

// --- Merged from src/native-unified.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Automatic symbol-graph module dependency resolver for GS Code.
// Indexes top-level `fn` definitions across repository roots (`src/selfhost`, `src/stdlib`, `examples`)
// and computes minimal topologically ordered prelude files (or contract-only external signatures)
// for any target `.gs` source without requiring manual `--with` flags.

const BUILTIN_CALLS=new Set([
  "text_len","text_at","text_slice","text_concat","text_index","text_eq",
  "ints","ints_len","ints_get","ints_set","ints_push","ints_slice","ints_concat","ints_eq",
  "seq","seq_len","seq_get","seq_set","seq_concat","seq_slice",
  "map","map_ints","fold","fold_ints","iterate","record","choice","is","as",
  "if","let","in","requires","ensures","fn","true","false","int","bool","text"
]);

function _r12g1_stripCommentsAndStrings(src){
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
    const clean=_r12g1_stripCommentsAndStrings(d.text);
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

// --- Merged from src/native-unified.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Cross-Component Weakest-Precondition (WP) Auto-Repair & Minimal Guard Pruning for GS `compose;` Applications.
// Compiles a `compose;` application with its imported component files in memory, identifies failing
// component operations (directly or via failing composed `flow`s), synthesizes minimal WP guards
// in the owning component's local field vocabulary, prunes redundant guards via greedy backward
// elimination, and independently re-verifies the entire composed model via `verifyNativeState`.

const BIN_OPS={
  add:"+",sub:"-",mul:"*",
  eq:"==",ne:"!=",neq:"!=",lt:"<",le:"<=",lte:"<=",gt:">",ge:">=",gte:">=",
  and:"&&",or:"||"
};

function substExpr(expr,substMap){
  if(!expr||typeof expr!=="object")return expr;
  if(expr.op==="var"&&substMap.has(expr.name))return substMap.get(expr.name);
  if(!expr.args)return expr;
  return {...expr,args:expr.args.map(a=>substExpr(a,substMap))};
}

function collectVars(expr,out=new Set()){
  if(!expr||typeof expr!=="object")return out;
  if(expr.op==="var")out.add(expr.name);
  for(const a of expr.args??[])collectVars(a,out);
  return out;
}

function renderExpr(expr,varNames,parentPrec=0){
  if(!expr)return "true";
  if(expr.op==="literal"){
    if(expr.type==="int")return String(expr.value);
    if(typeof expr.value==="boolean")return expr.value?"true":"false";
    if(typeof expr.value==="string")return JSON.stringify(expr.value);
    return String(expr.value);
  }
  if(expr.op==="var")return varNames.get(expr.name)??expr.name;
  if(expr.op==="not"){
    const child=expr.args[0];
    const flip={lt:">=",le:">",lte:">",gt:"<=",ge:"<",gte:"<",eq:"!=",ne:"==",neq:"=="};
    if(child&&flip[child.op]&&child.args?.length===2){
      const lhs=renderExpr(child.args[0],varNames,4);
      const rhs=renderExpr(child.args[1],varNames,4);
      const out=`${lhs} ${flip[child.op]} ${rhs}`;
      return parentPrec>3?`(${out})`:out;
    }
    return `!${renderExpr(child,varNames,7)}`;
  }
  if(expr.op==="neg")return `-${renderExpr(expr.args[0],varNames,7)}`;
  if(expr.op==="if"){
    const c=renderExpr(expr.args[0],varNames,1);
    const t=renderExpr(expr.args[1],varNames,1);
    const e=renderExpr(expr.args[2],varNames,1);
    const s=`${c} ? ${t} : ${e}`;
    return parentPrec>1?`(${s})`:s;
  }
  if((expr.op==="ge"||expr.op==="gte"||expr.op==="gt")&&expr.args[0]?.op==="sub"&&expr.args[1]?.op==="literal"&&(expr.args[1].value===0||expr.args[1].value===0n||expr.args[1].value==="0")){
    const lhs=renderExpr(expr.args[0].args[0],varNames,4);
    const rhs=renderExpr(expr.args[0].args[1],varNames,4);
    const sym=(expr.op==="ge"||expr.op==="gte")?">=":">";
    const s=`${lhs} ${sym} ${rhs}`;
    return parentPrec>3?`(${s})`:s;
  }
  const sym=BIN_OPS[expr.op];
  if(sym){
    const prec=expr.op==="or"?1:expr.op==="and"?2:["eq","ne","neq","lt","le","lte","gt","ge","gte"].includes(expr.op)?3:["add","sub"].includes(expr.op)?4:5;
    const lhs=renderExpr(expr.args[0],varNames,prec);
    const rhs=renderExpr(expr.args[1],varNames,prec+1);
    const s=`${lhs} ${sym} ${rhs}`;
    return parentPrec>prec?`(${s})`:s;
  }
  const args=(expr.args??[]).map(a=>renderExpr(a,varNames,0)).join(", ");
  return `${expr.op}(${args})`;
}

function injectRequiresIntoComponentOp(source,opName,guards){
  if(!guards.length)return source;
  const opRe=new RegExp(`(\\bop\\s+${opName}\\s*\\([^)]*\\))([\\s\\S]*?)(;)`);
  const match=opRe.exec(source);
  if(!match)return source;
  const header=match[1],body=match[2],semi=match[3];
  const indentMatch=/\n([ \t]+)(?:requires|set|ensures)\b/.exec(body);
  const indent=indentMatch?indentMatch[1]:"  ";
  const injected=guards.map(g=>`\n${indent}requires ${g}`).join("");
  const insertAt=/\n[ \t]*(?:set|ensures)\b/.exec(body);
  const newBody=insertAt
    ?body.slice(0,insertAt.index)+injected+body.slice(insertAt.index)
    :body+injected;
  return source.slice(0,match.index)+header+newBody+semi+source.slice(match.index+match[0].length);
}

// Parse `use alias "file.gs";` and `share sharedField = alias.localField, ...;` from compose source
function parseComposeMetadata(source){
  const uses=new Map();
  for(const m of source.matchAll(/\buse\s+([A-Za-z_][A-Za-z_0-9]*)\s+"([^"]+)"\s*;/g)){
    uses.set(m[1],m[2]);
  }
  // Map composedField -> Map<alias, localField>
  const shareToLocal=new Map();
  for(const m of source.matchAll(/\bshare\s+([A-Za-z_][A-Za-z_0-9]*)\s*=\s*([^;]+);/g)){
    const shared=m[1];
    const members=m[2].split(",").map(s=>s.trim()).filter(Boolean);
    const map=new Map();
    for(const mem of members){
      const parts=mem.split(".");
      if(parts.length===2)map.set(parts[0].trim(),parts[1].trim());
    }
    shareToLocal.set(shared,map);
  }
  return {uses,shareToLocal};
}

function compileComposeWithOverrides(composeSource,baseDir,overrides){
  const parsed=parseNativeCompositionSource(composeSource,{
    resolve:relative=>{
      const abs=realpathSync(path.resolve(baseDir,relative));
      if(overrides.has(abs))return overrides.get(abs);
      return readNativeApplicationSource(abs);
    },
    describe:base=>linkNativeApplicationComposition(base).model
  });
  return compileNativeApplicationModel(parsed);
}

export async function repairNativeComposeSource(composeSource,{targetFile,baseDir,solver="native"}={}){
  const effectiveDir=baseDir||(targetFile?path.dirname(path.resolve(targetFile)):null);
  if(!effectiveDir){
    return {status:"error",error:"compose repair requires targetFile or baseDir to resolve imported components"};
  }
  const effectiveSolver=solver==="auto"?"native":solver;
  const {uses,shareToLocal}=parseComposeMetadata(composeSource);
  const overrides=new Map();

  let compiled;
  try{
    compiled=compileComposeWithOverrides(composeSource,effectiveDir,overrides);
  }catch(err){
    return {status:"error",error:`Failed to compile compose model: ${err.message}`};
  }

  const initialVerification=await verifyNativeState(compiled.state,{solver:effectiveSolver});
  if(initialVerification.status==="proven"){
    return {
      status:"already-proven",
      source:composeSource,
      componentPatches:{},
      verification:initialVerification
    };
  }

  const stateModel=compiled.state;
  const fieldIndex=new Map(stateModel.fields.map((f,i)=>[f.name,i]));
  const componentPatches={};
  const repairedOperations=[];
  const crossComponentUnrepaired=[];

  // Find failing component operations (`${alias}__${opName}`) and composed flows
  for(const opRes of initialVerification.operations??[]){
    if(opRes.status==="proven")continue;
    const op=stateModel.operations.find(o=>o.name===opRes.name);
    if(!op)continue;
    const sepIdx=opRes.name.indexOf("__");
    if(sepIdx===-1){
      // Composed `flow` failed: synthesize minimal composed-vocabulary WP guards across all invariants
      const fSubst=new Map();
      const fWritten=new Set();
      for(const a of op.updates??op.assignments??[]){
        const idx=fieldIndex.get(a.field);
        if(idx!==undefined){fSubst.set("s"+idx,a.expression);fWritten.add(a.field);}
      }
      const fVarNames=new Map(stateModel.fields.map((f,i)=>["s"+i,`before.${f.name}`]));
      for(let j=0;j<(op.parameters??[]).length;j++)fVarNames.set("a"+j,`arg.${op.parameters[j].name}`);
      const seenF=new Set();
      for(const inv of stateModel.invariants??[]){
        const vars=collectVars(inv);
        if(![...fWritten].some(f=>vars.has("s"+fieldIndex.get(f))))continue;
        const rendered=renderExpr(substExpr(inv,fSubst),fVarNames);
        if(rendered&&rendered!=="true"&&!seenF.has(rendered)){
          seenF.add(rendered);
          crossComponentUnrepaired.push({operation:opRes.name,alias:null,kind:"flow",requiredGuard:rendered});
        }
      }
      continue;
    }
    const alias=opRes.name.slice(0,sepIdx);
    const localOpName=opRes.name.slice(sepIdx+2);
    const relFile=uses.get(alias);
    if(!relFile)continue;
    const absFile=realpathSync(path.resolve(effectiveDir,relFile));
    const currentCompSource=overrides.get(absFile)??readFileSync(absFile,"utf8");

    // Build substitution map: s{i} -> assignment RHS for fields modified by this op
    const substMap=new Map();
    const writtenFields=new Set();
    for(const a of op.updates??op.assignments??[]){
      const idx=fieldIndex.get(a.field);
      if(idx!==undefined){
        substMap.set("s"+idx,a.expression);
        writtenFields.add(a.field);
      }
    }

    // Build varNames mapped into THIS component's local field vocabulary
    const varNames=new Map();
    const localKnownVars=new Set();
    for(let i=0;i<stateModel.fields.length;i++){
      const cf=stateModel.fields[i].name;
      let localName=null;
      if(shareToLocal.has(cf)&&shareToLocal.get(cf).has(alias)){
        localName=shareToLocal.get(cf).get(alias);
      }else if(cf.startsWith(alias+"__")){
        localName=cf.slice(alias.length+2);
      }
      if(localName){
        varNames.set("s"+i,`before.${localName}`);
        localKnownVars.add("s"+i);
      }else{
        varNames.set("s"+i,`before.${cf}`);
      }
    }
    for(let j=0;j<(op.parameters??[]).length;j++){
      varNames.set("a"+j,`arg.${op.parameters[j].name}`);
      localKnownVars.add("a"+j);
    }

    const candidateGuards=[];
    const seen=new Set();
    let hasCrossComponentOnly=false;

    for(const inv of stateModel.invariants??[]){
      const vars=collectVars(inv);
      const touchesWritten=[...writtenFields].some(f=>vars.has("s"+fieldIndex.get(f)));
      if(!touchesWritten)continue;
      const wp=substExpr(inv,substMap);
      const wpVars=collectVars(wp);
      const allLocal=[...wpVars].every(v=>localKnownVars.has(v));
      const rendered=renderExpr(wp,varNames);
      if(!allLocal){
        hasCrossComponentOnly=true;
        crossComponentUnrepaired.push({operation:opRes.name,alias,requiredGuard:rendered});
        continue;
      }
      if(rendered&&rendered!=="true"&&!seen.has(rendered)){
        seen.add(rendered);
        candidateGuards.push(rendered);
      }
    }

    if(!candidateGuards.length&&hasCrossComponentOnly)continue;
    if(!candidateGuards.length)continue;

    // Greedy backward minimal guard pruning: drop any guard whose removal still keeps opRes.name proven!
    const keptGuards=[...candidateGuards];
    const prunedGuards=[];
    const testCandidate=async(guards)=>{
      const patched=injectRequiresIntoComponentOp(currentCompSource,localOpName,guards);
      const trialOverrides=new Map(overrides);
      trialOverrides.set(absFile,patched);
      const trialCompiled=compileComposeWithOverrides(composeSource,effectiveDir,trialOverrides);
      const trialVer=await verifyNativeState(trialCompiled.state,{solver:effectiveSolver});
      const opCheck=(trialVer.operations??[]).find(o=>o.name===opRes.name);
      return {ok:opCheck?.status==="proven",patched,trialVer};
    };

    const fullCheck=await testCandidate(keptGuards);
    if(!fullCheck.ok)continue;

    for(let idx=keptGuards.length-1;idx>=0;idx--){
      if(keptGuards.length<=1)break;
      const without=keptGuards.filter((_,i)=>i!==idx);
      const check=await testCandidate(without);
      if(check.ok){
        prunedGuards.push(keptGuards[idx]);
        keptGuards.splice(idx,1);
      }
    }

    const finalPatched=injectRequiresIntoComponentOp(currentCompSource,localOpName,keptGuards);
    overrides.set(absFile,finalPatched);
    repairedOperations.push(opRes.name);
    componentPatches[alias]={
      file:relFile,
      absolutePath:absFile,
      operation:localOpName,
      addedGuards:keptGuards,
      prunedGuards,
      source:finalPatched
    };
  }

  // Final independent full verification of the composed application
  const finalCompiled=compileComposeWithOverrides(composeSource,effectiveDir,overrides);
  const finalVerification=await verifyNativeState(finalCompiled.state,{solver:effectiveSolver});

  return {
    status:finalVerification.status==="proven"?"repaired":"unrepaired",
    source:composeSource,
    repairedOperations,
    componentPatches,
    ...(crossComponentUnrepaired.length?{crossComponentDiagnostics:crossComponentUnrepaired}:{}),
    verification:finalVerification
  };
}

// --- Merged from src/native-unified.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Constructive Weakest-Precondition (WP) guard synthesis for GS `state` and `presentation` models.
// When an operation violates a state invariant or `ensures` postcondition, substitutes the operation's
// `set` RHS expressions into affected invariants/postconditions, splits conditional (`c ? t : e`)
// expressions into clean linear branch guards, simplifies algebraic/Boolean forms, injects them into
// the source, prunes redundant guards, and independently re-verifies with `verifyNativeState`.

const _r13g2_BIN_OPS={
  add:"+",sub:"-",mul:"*",
  eq:"==",ne:"!=",neq:"!=",lt:"<",le:"<=",lte:"<=",gt:">",ge:">=",gte:">=",
  and:"&&",or:"||"
};

const CMP_OPS=new Set(["eq","ne","neq","lt","le","lte","gt","ge","gte"]);
const FLIP_CMP_OP={lt:"gte",le:"gt",lte:"gt",gt:"lte",ge:"lt",gte:"lt",eq:"ne",ne:"eq",neq:"eq"};

function intLitValue(expr){
  if(!expr||expr.op!=="literal"||expr.type!=="int")return null;
  try{return BigInt(expr.value);}catch{return null;}
}

function makeIntLit(v){
  return {op:"literal",type:"int",value:String(v)};
}

function makeBoolLit(v){
  return {op:"literal",type:"bool",value:Boolean(v)};
}

function _r13g2_collectVars(expr,out=new Set()){
  if(!expr||typeof expr!=="object")return out;
  if(expr.op==="var")out.add(expr.name);
  for(const a of expr.args??[])_r13g2_collectVars(a,out);
  return out;
}

function _r13g2_substExpr(expr,substMap){
  if(!expr||typeof expr!=="object")return expr;
  if(expr.op==="var"&&substMap.has(expr.name))return substMap.get(expr.name);
  if(!expr.args)return expr;
  return {...expr,args:expr.args.map(a=>_r13g2_substExpr(a,substMap))};
}

function simplifyStateExpr(expr,varNames){
  if(!expr||typeof expr!=="object")return expr;
  const args=expr.args?expr.args.map(a=>simplifyStateExpr(a,varNames)):undefined;
  let cur=args?{...expr,args}:expr;

  if(cur.op==="neg"&&cur.args?.length===1){
    const a=cur.args[0];
    const av=intLitValue(a);
    if(av!==null)return makeIntLit(-av);
    if(a.op==="neg"&&a.args?.length===1)return a.args[0];
    return cur;
  }

  if(cur.op==="add"&&cur.args?.length===2){
    const [a,b]=cur.args;
    const av=intLitValue(a),bv=intLitValue(b);
    if(av!==null&&bv!==null)return makeIntLit(av+bv);
    if(bv===0n)return a;
    if(av===0n)return b;
    if(bv!==null&&bv<0n)return simplifyStateExpr({op:"sub",type:"int",args:[a,makeIntLit(-bv)]},varNames);
    if(a.op==="add"&&a.args?.length===2){
      const a2=intLitValue(a.args[1]);
      if(a2!==null&&bv!==null)return simplifyStateExpr({op:"add",type:"int",args:[a.args[0],makeIntLit(a2+bv)]},varNames);
    }
    if(a.op==="sub"&&a.args?.length===2){
      const a2=intLitValue(a.args[1]);
      if(a2!==null&&bv!==null)return simplifyStateExpr({op:"add",type:"int",args:[a.args[0],makeIntLit(bv-a2)]},varNames);
    }
    return cur;
  }

  if(cur.op==="sub"&&cur.args?.length===2){
    const [a,b]=cur.args;
    const av=intLitValue(a),bv=intLitValue(b);
    if(av!==null&&bv!==null)return makeIntLit(av-bv);
    if(bv===0n)return a;
    if(av===0n)return simplifyStateExpr({op:"neg",type:"int",args:[b]},varNames);
    if(bv!==null&&bv<0n)return simplifyStateExpr({op:"add",type:"int",args:[a,makeIntLit(-bv)]},varNames);
    if(a.op==="sub"&&a.args?.length===2){
      const a2=intLitValue(a.args[1]);
      if(a2!==null&&bv!==null)return simplifyStateExpr({op:"sub",type:"int",args:[a.args[0],makeIntLit(a2+bv)]},varNames);
    }
    if(a.op==="add"&&a.args?.length===2){
      const a2=intLitValue(a.args[1]);
      if(a2!==null&&bv!==null)return simplifyStateExpr({op:"add",type:"int",args:[a.args[0],makeIntLit(a2-bv)]},varNames);
    }
    return cur;
  }

  if(cur.op==="mul"&&cur.args?.length===2){
    const [a,b]=cur.args;
    const av=intLitValue(a),bv=intLitValue(b);
    if(av!==null&&bv!==null)return makeIntLit(av*bv);
    if(av===0n||bv===0n)return makeIntLit(0n);
    if(av===1n)return b;
    if(bv===1n)return a;
    return cur;
  }

  if(cur.op==="not"&&cur.args?.length===1){
    const child=cur.args[0];
    if(child.op==="literal"&&typeof child.value==="boolean")return makeBoolLit(!child.value);
    if(child.op==="not"&&child.args?.length===1)return child.args[0];
    if(FLIP_CMP_OP[child.op]&&child.args?.length===2){
      return simplifyStateExpr({op:FLIP_CMP_OP[child.op],type:"bool",args:child.args},varNames);
    }
    return cur;
  }

  if(cur.op==="and"&&cur.args?.length===2){
    const [a,b]=cur.args;
    if(a.op==="literal"&&a.value===true)return b;
    if(b.op==="literal"&&b.value===true)return a;
    if((a.op==="literal"&&a.value===false)||(b.op==="literal"&&b.value===false))return makeBoolLit(false);
    return cur;
  }

  if(cur.op==="or"&&cur.args?.length===2){
    const [a,b]=cur.args;
    if(a.op==="literal"&&a.value===false)return b;
    if(b.op==="literal"&&b.value===false)return a;
    if((a.op==="literal"&&a.value===true)||(b.op==="literal"&&b.value===true))return makeBoolLit(true);
    return cur;
  }

  if(cur.op==="if"&&cur.args?.length===3){
    const [c,t,e]=cur.args;
    if(c.op==="literal"&&c.value===true)return t;
    if(c.op==="literal"&&c.value===false)return e;
    if(renderStateExpr(t,varNames)===renderStateExpr(e,varNames))return t;
    return cur;
  }

  if(CMP_OPS.has(cur.op)&&cur.args?.length===2){
    const [lhs,rhs]=cur.args;
    const lv=intLitValue(lhs),rv=intLitValue(rhs);
    if(lv!==null&&rv!==null){
      if(cur.op==="eq")return makeBoolLit(lv===rv);
      if(cur.op==="ne"||cur.op==="neq")return makeBoolLit(lv!==rv);
      if(cur.op==="lt")return makeBoolLit(lv<rv);
      if(cur.op==="le"||cur.op==="lte")return makeBoolLit(lv<=rv);
      if(cur.op==="gt")return makeBoolLit(lv>rv);
      if(cur.op==="ge"||cur.op==="gte")return makeBoolLit(lv>=rv);
    }
    if(renderStateExpr(lhs,varNames)===renderStateExpr(rhs,varNames)){
      if(cur.op==="eq"||cur.op==="ge"||cur.op==="gte"||cur.op==="le"||cur.op==="lte")return makeBoolLit(true);
      if(cur.op==="ne"||cur.op==="neq"||cur.op==="lt"||cur.op==="gt")return makeBoolLit(false);
    }
    if(lhs.op==="sub"&&lhs.args?.length===2&&rv===0n){
      if(lhs.args[0]?.op==="sub"&&lhs.args[0].args?.length===2){
        return simplifyStateExpr({
          op:cur.op,type:"bool",
          args:[lhs.args[0].args[0],simplifyStateExpr({op:"add",type:"int",args:[lhs.args[0].args[1],lhs.args[1]]},varNames)]
        },varNames);
      }
      return simplifyStateExpr({op:cur.op,type:"bool",args:[lhs.args[0],lhs.args[1]]},varNames);
    }
    if(lhs.op==="sub"&&lhs.args?.length===2&&rv!==null){
      const c1=intLitValue(lhs.args[1]);
      if(c1!==null)return simplifyStateExpr({op:cur.op,type:"bool",args:[lhs.args[0],makeIntLit(rv+c1)]},varNames);
    }
    if(lhs.op==="add"&&lhs.args?.length===2&&rv!==null){
      const c1=intLitValue(lhs.args[1]);
      if(c1!==null)return simplifyStateExpr({op:cur.op,type:"bool",args:[lhs.args[0],makeIntLit(rv-c1)]},varNames);
      const c0=intLitValue(lhs.args[0]);
      if(c0!==null)return simplifyStateExpr({op:cur.op,type:"bool",args:[lhs.args[1],makeIntLit(rv-c0)]},varNames);
    }
  }
  return cur;
}

function splitConditionalStateWP(expr,varNames,depth=4){
  const s=simplifyStateExpr(expr,varNames);
  if(!s||typeof s!=="object"||depth<=0)return [s];
  if(s.op==="and"&&s.args?.length===2){
    return [...splitConditionalStateWP(s.args[0],varNames,depth),...splitConditionalStateWP(s.args[1],varNames,depth)];
  }
  if(s.op==="if"&&s.args?.length===3){
    const [c,t,e]=s.args;
    const negC=simplifyStateExpr({op:"not",type:"bool",args:[c]},varNames);
    const tParts=splitConditionalStateWP(t,varNames,depth-1).map(p=>simplifyStateExpr({op:"or",type:"bool",args:[negC,p]},varNames));
    const eParts=splitConditionalStateWP(e,varNames,depth-1).map(p=>simplifyStateExpr({op:"or",type:"bool",args:[c,p]},varNames));
    return [...tParts,...eParts];
  }
  if(CMP_OPS.has(s.op)&&s.args?.length===2){
    const [lhs,rhs]=s.args;
    if(lhs.op==="if"&&lhs.args?.length===3){
      const [c,t,e]=lhs.args;
      const negC=simplifyStateExpr({op:"not",type:"bool",args:[c]},varNames);
      const tPred={op:s.op,type:"bool",args:[t,rhs]};
      const ePred={op:s.op,type:"bool",args:[e,rhs]};
      const tParts=splitConditionalStateWP(tPred,varNames,depth-1).map(p=>simplifyStateExpr({op:"or",type:"bool",args:[negC,p]},varNames));
      const eParts=splitConditionalStateWP(ePred,varNames,depth-1).map(p=>simplifyStateExpr({op:"or",type:"bool",args:[c,p]},varNames));
      return [...tParts,...eParts];
    }
    if(rhs.op==="if"&&rhs.args?.length===3){
      const [c,t,e]=rhs.args;
      const negC=simplifyStateExpr({op:"not",type:"bool",args:[c]},varNames);
      const tPred={op:s.op,type:"bool",args:[lhs,t]};
      const ePred={op:s.op,type:"bool",args:[lhs,e]};
      const tParts=splitConditionalStateWP(tPred,varNames,depth-1).map(p=>simplifyStateExpr({op:"or",type:"bool",args:[negC,p]},varNames));
      const eParts=splitConditionalStateWP(ePred,varNames,depth-1).map(p=>simplifyStateExpr({op:"or",type:"bool",args:[c,p]},varNames));
      return [...tParts,...eParts];
    }
  }
  return [s];
}

function collectSplitConjuncts(expr,out=[]){
  if(!expr)return out;
  if(expr.op==="and"&&expr.args?.length===2){
    collectSplitConjuncts(expr.args[0],out);
    collectSplitConjuncts(expr.args[1],out);
  }else{
    out.push(expr);
  }
  return out;
}

// Render a typed GS native expression back to readable surface syntax for `state` preconditions.
function renderStateExpr(expr,varNames,parentPrec=0){
  if(!expr)return "true";
  if(expr.op==="literal"){
    if(expr.type==="int")return String(expr.value);
    if(typeof expr.value==="boolean")return expr.value?"true":"false";
    if(typeof expr.value==="string")return JSON.stringify(expr.value);
    return String(expr.value);
  }
  if(expr.op==="var")return varNames.get(expr.name)??expr.name;
  if(expr.op==="not"){
    const child=expr.args[0];
    const flip={lt:">=",le:">",lte:">",gt:"<=",ge:"<",gte:"<",eq:"!=",ne:"==",neq:"=="};
    if(child&&flip[child.op]&&child.args?.length===2){
      const lhs=renderStateExpr(child.args[0],varNames,4);
      const rhs=renderStateExpr(child.args[1],varNames,4);
      const out=`${lhs} ${flip[child.op]} ${rhs}`;
      return parentPrec>3?`(${out})`:out;
    }
    const inner=renderStateExpr(child,varNames,7);
    return `!${inner}`;
  }
  if(expr.op==="neg"){
    const inner=renderStateExpr(expr.args[0],varNames,7);
    return `-${inner}`;
  }
  if(expr.op==="if"){
    const c=renderStateExpr(expr.args[0],varNames,1);
    const t=renderStateExpr(expr.args[1],varNames,1);
    const e=renderStateExpr(expr.args[2],varNames,1);
    const s=`${c} ? ${t} : ${e}`;
    return parentPrec>1?`(${s})`:s;
  }
  // Idiomatic simplification: (A - B) >= 0  ==>  A >= B,  (A - B) > 0 ==> A > B
  if((expr.op==="ge"||expr.op==="gte"||expr.op==="gt")&&expr.args[0]?.op==="sub"&&expr.args[1]?.op==="literal"&&(expr.args[1].value===0||expr.args[1].value===0n||expr.args[1].value==="0")){
    const lhs=renderStateExpr(expr.args[0].args[0],varNames,4);
    const rhs=renderStateExpr(expr.args[0].args[1],varNames,4);
    const sym=(expr.op==="ge"||expr.op==="gte")?">=":">";
    const s=`${lhs} ${sym} ${rhs}`;
    return parentPrec>3?`(${s})`:s;
  }
  const sym=_r13g2_BIN_OPS[expr.op];
  if(sym){
    const prec=expr.op==="or"?1:expr.op==="and"?2:["eq","ne","neq","lt","le","lte","gt","ge","gte"].includes(expr.op)?3:["add","sub"].includes(expr.op)?4:5;
    const lhs=renderStateExpr(expr.args[0],varNames,prec);
    const rhs=renderStateExpr(expr.args[1],varNames,prec+1);
    const s=`${lhs} ${sym} ${rhs}`;
    return parentPrec>prec?`(${s})`:s;
  }
  // Fallback for builtin calls like text_len, ints_len, etc.
  const args=(expr.args??[]).map(a=>renderStateExpr(a,varNames,0)).join(", ");
  return `${expr.op}(${args})`;
}

function injectRequiresIntoOp(source,opName,guards){
  if(!guards.length)return source;
  const escaped=opName.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const opRe=new RegExp(`(\\bop\\s+${escaped}\\s*\\([^)]*\\))([\\s\\S]*?)(;)`);
  const match=opRe.exec(source);
  if(!match)return source;
  const header=match[1];
  const body=match[2];
  const semi=match[3];
  const indentMatch=/\n([ \t]+)(?:requires|set|ensures)\b/.exec(body);
  const indent=indentMatch?indentMatch[1]:"  ";
  const injected=guards.map(g=>`\n${indent}requires ${g}`).join("");
  // Insert right before the first `set ` or `ensures ` clause so guards stay grouped cleanly
  const insertAt=/\n[ \t]*(?:set|ensures)\b/.exec(body);
  const newBody=insertAt
    ?body.slice(0,insertAt.index)+injected+body.slice(insertAt.index)
    :body+injected;
  return source.slice(0,match.index)+header+newBody+semi+source.slice(match.index+match[0].length);
}

export async function repairNativeStateSource(source,{sublanguage="state",solver="native"}={}) {
  const compile=src=>sublanguage==="presentation"?compileNativeApplicationModel(src):compileNativeState(src);
  const compiled=compile(source);
  const stateModel=sublanguage==="presentation"?compiled.state:compiled;
  const initialVerification=await verifyNativeState(stateModel,{solver});
  if(initialVerification.status==="proven"){
    return {status:"already-proven",source,verification:initialVerification};
  }

  const fieldIndex=new Map(stateModel.fields.map((f,i)=>[f.name,i]));
  const baseVarNames=new Map(stateModel.fields.map((f,i)=>["s"+i,`before.${f.name}`]));

  let candidateSource=source;
  const repairedOperations=[];
  const injectedGuards=[];

  for(const opRes of initialVerification.operations??[]){
    if(opRes.status==="proven")continue;
    const op=stateModel.operations.find(o=>o.name===opRes.name);
    if(!op)continue;

    const varNames=new Map(baseVarNames);
    for(let i=0;i<op.parameters.length;i++)varNames.set("a"+i,`arg.${op.parameters[i].name}`);

    const substMap=new Map();
    const writtenSlots=new Set();
    for(const u of op.updates){
      const idx=fieldIndex.get(u.field);
      if(idx!==undefined){
        substMap.set("s"+idx,u.expression);
        writtenSlots.add("s"+idx);
      }
    }

    const existingRendered=new Set();
    for(const req of op.requires??[]){
      for(const c of collectSplitConjuncts(simplifyStateExpr(req,varNames))){
        existingRendered.add(renderStateExpr(c,varNames));
      }
    }
    const newGuards=[];
    const pushGuard=(rawExpr,kind)=>{
      for(const part of splitConditionalStateWP(rawExpr,varNames)){
        let expr=simplifyStateExpr(part,varNames);
        // Sound branch-discharge: if `!A` is already in op.requires, `A || B` simplifies to `B`
        if(expr.op==="or"&&expr.args?.length===2){
          const negA=renderStateExpr(simplifyStateExpr({op:"not",type:"bool",args:[expr.args[0]]},varNames),varNames);
          if(existingRendered.has(negA)){
            expr=simplifyStateExpr(expr.args[1],varNames);
          }
        }
        const rendered=renderStateExpr(expr,varNames);
        if(rendered==="true"||existingRendered.has(rendered)||newGuards.includes(rendered))continue;
        newGuards.push(rendered);
        injectedGuards.push({operation:op.name,kind,guard:rendered});
      }
    };

    // 1. Synthesize WP guards from affected state invariants
    for(const inv of stateModel.invariants??[]){
      const invVars=_r13g2_collectVars(inv);
      const touchesWritten=[...invVars].some(v=>writtenSlots.has(v));
      if(!touchesWritten)continue;
      pushGuard(_r13g2_substExpr(inv,substMap),"invariant-wp");
    }

    // 2. Synthesize WP guards from failing operation `ensures` postconditions
    // In state IR, `ensures` references `s0..sk` (before) and `n0..nk` (after).
    // Substitute `n_i` -> updated expression (or `s_i` if field was unchanged).
    const postSubst=new Map();
    for(let i=0;i<stateModel.fields.length;i++){
      const sKey="s"+i,nKey="n"+i;
      postSubst.set(nKey,substMap.has(sKey)?substMap.get(sKey):{op:"var",type:stateModel.fields[i].type,name:sKey});
    }
    for(const ens of op.ensures??[]){
      const wp=_r13g2_substExpr(ens,postSubst);
      if(wp?.op==="eq"&&renderStateExpr(wp.args[0],varNames)===renderStateExpr(wp.args[1],varNames))continue;
      pushGuard(wp,"ensures-wp");
    }

    if(newGuards.length){
      candidateSource=injectRequiresIntoOp(candidateSource,op.name,newGuards);
      repairedOperations.push(op.name);
    }
  }

  if(!repairedOperations.length){
    return {
      status:"unrepaired",
      reason:"No affected state invariants could be synthesized into preconditions",
      verification:initialVerification
    };
  }

  try{
    const repairedCompiled=compile(candidateSource);
    const repairedState=sublanguage==="presentation"?repairedCompiled.state:repairedCompiled;
    const repairedVerification=await verifyNativeState(repairedState,{solver});
    if(repairedVerification.status==="proven"){
      // Greedy backward pruning: drop any injected guard already implied by remaining guards + invariants
      let bestSource=candidateSource;
      let bestVerification=repairedVerification;
      let keptGuards=[...injectedGuards];
      const prunedGuards=[];
      if(keptGuards.length>1){
        for(let idx=keptGuards.length-1;idx>=0;idx--){
          const trialGuards=keptGuards.filter((_,j)=>j!==idx);
          let trialSource=source;
          const byOp=new Map();
          for(const g of trialGuards){
            if(!byOp.has(g.operation))byOp.set(g.operation,[]);
            byOp.get(g.operation).push(g.guard);
          }
          for(const [opName,gs] of byOp.entries()){
            trialSource=injectRequiresIntoOp(trialSource,opName,gs);
          }
          try{
            const tc=compile(trialSource);
            const ts=sublanguage==="presentation"?tc.state:tc;
            const tv=await verifyNativeState(ts,{solver});
            if(tv.status==="proven"){
              prunedGuards.push(keptGuards[idx]);
              keptGuards=trialGuards;
              bestSource=trialSource;
              bestVerification=tv;
            }
          }catch{}
        }
      }
      return {
        status:"repaired",
        method:"weakest-precondition-guard-synthesis",
        repairedOperations:[...new Set(keptGuards.map(g=>g.operation))],
        injectedGuards:keptGuards,
        prunedGuards,
        source:bestSource,
        verification:bestVerification
      };
    }
    return {
      status:"unrepaired",
      reason:`Synthesized weakest preconditions but verification returned ${repairedVerification.status}`,
      injectedGuards,
      verification:repairedVerification
    };
  }catch(error){
    return {
      status:"unrepaired",
      reason:`Repaired source failed compilation: ${error.message}`,
      injectedGuards,
      verification:initialVerification
    };
  }
}

// --- Merged from src/native-application-source.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Resolve explicit application imports once at the authoring boundary.
// The portable model contains captured sources, not live file references;
// the publication journal can recover it without consulting those files.

export function readNativeApplicationSource(file){
  const active=new Set(),captured=new Map();
  function read(filename){
    const absolute=realpathSync(filename);
    if(active.has(absolute))throw new Error("GS application import cycle: "+absolute);
    if(captured.has(absolute))return captured.get(absolute);
    active.add(absolute);
    try{
      const source=readFileSync(absolute,"utf8");
      const value=!source.trimStart().startsWith("{")&&lexNative(source)[0]?.s==="compose"?
        parseNativeCompositionSource(source,{
          resolve:relative=>read(path.resolve(path.dirname(absolute),relative)),
          describe:base=>linkNativeApplicationComposition(base).model
        }):source;
      captured.set(absolute,value);return value;
    }finally{active.delete(absolute);}
  }
  return read(file);
}

// --- Merged from src/native-fold-parallel.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Hosted parallel execution of the exact ordered affine fold algebra.
// Each worker receives only its own contiguous input chunk. The generated
// step is the same portable compiler output used for ordinary execution.

const fail=message=>{throw new Error("GS affine fold: "+message);};
const foldWork=createNativeWorkCoordinator();
// Account cloned numerical/text payload, array references and copied
// worker configuration, not the V8 isolate's complete physical heap.
function copiedValueBytes(value){
  if(typeof value==="bigint")return 24+Math.ceil((value<0n?-value:value).toString(16).length/2);
  if(typeof value==="string")return 24+value.length*2;
  if(Array.isArray(value))return 24+value.reduce((n,v)=>n+8+copiedValueBytes(v),0);
  return 8;
}
function foldWorkspace(values,captures,source,vectorPlan,config){
  const inputBytes=copiedValueBytes(values);
  const perWorker=4096+source.length*4+copiedValueBytes(captures)+
    (vectorPlan?JSON.stringify(vectorPlan,(_,v)=>typeof v==="bigint"?v.toString():v).length*2:
      copiedValueBytes(config?.factor)+copiedValueBytes(config?.offset));
  return workers=>Math.min(Number.MAX_SAFE_INTEGER,inputBytes*2+perWorker*workers);
}
const asProgram=input=>typeof input==="string"?compileNative(input):validateNativeProgram(input);
export function describeNativeAffineFold(input,name){
  const program=asProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn)fail("unknown function "+name);
  const step=fn.body.op==="fold"?program.functions.find(f=>f.name===fn.body.callee):undefined,plan=synthesizeAffineFold(step)??synthesizeVectorFold(step);
  if(!plan)return {status:"not-applicable",semanticHash:program.semanticHash,function:name};
  return {status:"verified",semanticHash:program.semanticHash,function:name,step:step.name,
    evidence:plan.evidence,...(plan.rows?{width:plan.width,rows:plan.rows}:{multiplier:plan.multiplier,offset:plan.offset}),
    reduction:"ordered contiguous block summaries; no accumulator dependency between blocks"};
}
const moduleCache=new WeakMap();
function compiledStep(program,step){
  if(!moduleCache.has(step)){
    // The proved ring step has no callable dependencies. Compile only
    // that canonical declaration, not the user's whole program per worker.
    const unit=validateNativeProgram({schema:program.schema,functions:[step]});
    const source=compileNativeModule(unit,{collections:false}).source;
    const module=Promise.resolve(new Function(source.replace(/\bexport const nativeFunctions=/,"const nativeFunctions=")+"\nreturn {nativeFunctions};")());
    moduleCache.set(step,{source,module});
  }
  return moduleCache.get(step);
}
function workerEntry(source,step,vector){
  // The portable generated module is already compiler-validated.
  // Add the same summary algebra; avoid loading the compiler per worker.
  const runtime=vector?[...Object.values(exactMatrixRuntime),summarizeVectorFold]:[composeAffineTransfers,summarizeAffineFold];
  const code=source+"\nimport {parentPort,workerData} from 'node:worker_threads';\n"+
    runtime.map(fn=>fn.toString()).join("\n")+"\n"+
    "const {values,captures,config,flags,indexBase,plan}=workerData,metrics={};\n"+
    "const summary="+(vector?"summarizeVectorFold":"summarizeAffineFold")+"(nativeFunctions["+JSON.stringify(step)+"],values,captures,"+
    (vector?"plan,indexBase,0,metrics":"config,flags,indexBase,metrics")+");\n"+
    "parentPort.postMessage({summary,metrics});";
  return code;
}
function launch(entry,data){
  const worker=new Worker(entry,{eval:true,
    workerData:data,execArgv:process.execArgv.filter(s=>!s.startsWith("--input-type"))
  });
  const promise=new Promise((resolve,reject)=>{
    let completed=false;
    worker.once("message",message=>{completed=true;resolve(message);});
    worker.once("error",reject);
    worker.once("exit",code=>{if(!completed)reject(new Error("GS fold worker exited before producing a summary: "+code));});
  });
  return {worker,promise};
}
export async function runNativeAffineFold(input,name,args,{workers="auto",resources=nativeResources,work=foldWork}={}){
  if(workers!=="auto"&&(!Number.isSafeInteger(workers)||workers<1))fail("invalid worker count");
  const program=asProgram(input),functions=new Map(program.functions.map(f=>[f.name,f])),fn=functions.get(name);
  if(!fn)fail("unknown function "+name);
  const step=fn.body.op==="fold"?functions.get(fn.body.callee):undefined,plan=synthesizeAffineFold(step)??synthesizeVectorFold(step);
  if(!plan)return {result:runNativeProgram(program,name,args),execution:{strategy:"reference",workers:1},status:"not-applicable"};
  const env=nativeArguments(fn,args),memo=new Map();
  // Match the canonical eager call boundary. No worker begins before all
  // outer contracts and fold operands (including ignored ones) succeed.
  if(!fn.requires.every(e=>evaluateNative(e,env,functions,memo)))throw new Error("GS precondition failed for "+name);
  let [values,seed,...captures]=fn.body.args.map(e=>evaluateNative(e,env,functions,memo));
  const n=values.length;
  if(!n)return {status:"verified",result:seed,evidence:plan.evidence,execution:{strategy:"local",workers:1,inputLength:0}};
  const compiled=compiledStep(program,step),stepFn=(await compiled.module).nativeFunctions[step.name],
    vector=Boolean(plan.rows),flags=Number(plan.fixedMultiplier)+2*Number(plan.zeroOffset),config=vector?undefined:affineFoldFactor(stepFn,captures,flags);
  // Worker startup and cloning arbitrary BigInts are not free. Until a
  // workload-specific calibration exists, auto uses the optimized local
  // algorithm. An explicit worker count opts into the parallel plan.
  let limit=Math.min(workers==="auto"?1:workers,availableParallelism(),Math.max(n,1));
  const local=(extra={})=>{
    const metrics={},result=vector?executeVectorFold(stepFn,values,seed,captures,plan,metrics):executeAffineFold(stepFn,values,seed,captures,flags);
    return {status:"verified",result,evidence:plan.evidence,execution:{strategy:"local",workers:1,inputLength:n,...metrics,...extra}};
  };
  if(limit<=1||(vector?(plan.constantTransfer||plan.zeroMultiplier):(config.factor===0n||plan.zeroOffset&&plan.fixedMultiplier))){
    return (await work.computeGroup(1,(_,permit)=>local({permit}),{kind:"affine-fold"})).value;
  }
  // Check memory before acquiring a large worker set. No speculative
  // cache eviction just to discover whether the worker plan fits.
  const workspace=foldWorkspace(values,captures,compiled.source,vector?plan:undefined,config);
  const requested=limit;
  // No calibrated wall-time saving is available for this worker plan.
  // Prefer the local exact algorithm over displacing measured useful
  // resident data. Unmeasured disposable state may still be reclaimed.
  const parallelFits=count=>{
    const quote=quoteNativeWorkspace(resources,workspace(count));
    return quote.feasible&&quote.evictedUtilityNs===0;
  };
  while(limit>1&&!parallelFits(limit))limit=Math.floor(limit/2);
  if(limit<=1)return (await work.computeGroup(1,(_,permit)=>local({permit,parallelDeferred:"workspace-economy"}),
    {kind:"affine-fold"})).value;
  return (await work.computeGroup(limit,async(granted,permit)=>{
  limit=granted;
  if(limit<=1)return local({permit,parallelDeferred:"compute-capacity"});
  const lease=reserveNativeWorkspace(resources,"parallel-fold-workspace",workspace(limit),{maxEvictedUtilityNs:0});
  if(lease.status!=="reserved")return local({permit,parallelDeferred:lease.reason});
  try{
  let prefix=0;
  if(vector){
    const text=typeof values==="string";
    while(prefix<n&&seed.length!==plan.width){
      seed=stepFn(seed,text?BigInt(values.charCodeAt(prefix)):values[prefix],BigInt(prefix),...captures);
      prefix++;
    }
    limit=Math.min(limit,n-prefix);
    if(limit<=1){
      for(let i=prefix;i<n;i++)seed=stepFn(seed,text?BigInt(values.charCodeAt(i)):values[i],BigInt(i),...captures);
      return {status:"verified",result:seed,evidence:plan.evidence,execution:{strategy:"local",workers:1,inputLength:n,initialSteps:prefix,permit}};
    }
  }
  const jobs=[],chunks=[],entry=workerEntry(compiled.source,step.name,vector);
  try{
    for(let w=0;w<limit;w++){
      const start=prefix+Math.floor((n-prefix)*w/limit),end=prefix+Math.floor((n-prefix)*(w+1)/limit);
      chunks.push({start,end});
      jobs.push(launch(entry,{values:values.slice(start,end),captures,config,flags,indexBase:start,...(vector?{plan}:{})}));
    }
    const received=await Promise.all(jobs.map(j=>j.promise));
    let summaries=received.map(r=>r.summary),mergeDepth=0;
    while(summaries.length>1){
      const next=[];
      for(let i=0;i<summaries.length;i+=2)next.push(i+1<summaries.length?(vector?multiplyExactMatrices(summaries[i+1],summaries[i]):composeAffineTransfers(summaries[i],summaries[i+1])):summaries[i]);
      summaries=next;mergeDepth++;
    }
    return {status:"verified",result:vector?applyVectorFold(summaries[0],seed):applyAffineTransfer(summaries[0],seed),evidence:plan.evidence,
      execution:{strategy:"ordered-affine-workers",workers:limit,inputLength:n,chunks,mergeDepth,
        requestedWorkers:requested,permit,workspace:lease.quote,
        ...(vector?{stateWidth:plan.width,initialSteps:prefix}:{}),
        copiedInputElements:n-prefix,blockSummaries:received.reduce((v,r)=>v+(r.metrics.blocks??0),0),
        maxWorkerLiveSummaries:Math.max(...received.map(r=>r.metrics.maxLiveSummaries??0)),
        scope:"Actual worker threads; exact arithmetic, contiguous source order, no associative assumption about the original fold step."}};
  }finally{await Promise.allSettled(jobs.map(j=>j.worker.terminate()));}
  }finally{lease.release();}
  },{kind:"affine-fold"})).value;
}

// --- Merged from src/native-physical.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Physical word/effect graph: reuse the typed native expression interner,
// canonicalize physical aliases and SSA bindings before deriving identity.
export const physicalSchema="gs-code/native-physical-v1";
export const indexedPhysicalSchema="gs-code/native-physical-v2";
export const allocatedPhysicalSchema="gs-code/native-physical-v3";
const models=new WeakMap(),word=machineWord(32);
const _r14_2_fail=reason=>{throw new Error("GS physical: "+reason);};
const identifier=x=>typeof x==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(x);
const shape=(x,keys,optional=[])=>{if(!x||typeof x!=="object"||Array.isArray(x)||keys.some(k=>!Object.hasOwn(x,k))||Object.keys(x).some(k=>!keys.includes(k)&&!optional.includes(k)))_r14_2_fail("invalid physical declaration");};
const array=x=>{if(!Array.isArray(x))_r14_2_fail("expected physical array");return x;};
const variable=name=>({op:"var",type:"int",name});
const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};

export function compileNativePhysical(input,{memory=mps2An385.memory,placement}={}){
  if(models.has(input)){
    if(models.get(input)!==memory)_r14_2_fail("physical memory map differs");
    if(placement!==undefined&&input.allocation?.mode!==placement)_r14_2_fail("physical placement differs");
    return input;
  }
  if(typeof input==="string")input=input.trimStart().startsWith("{")?JSON.parse(input):parseNativePhysicalSource(input);
  const allocated=input?.schema===allocatedPhysicalSchema,indexed=allocated||input?.schema===indexedPhysicalSchema;
  shape(input,["schema","name","parameters","cells","steps","result",...(allocated?["arena","locals"]:[])]);
  if(![physicalSchema,indexedPhysicalSchema,allocatedPhysicalSchema].includes(input.schema)||!identifier(input.name))_r14_2_fail("invalid physical program");
  if(placement!==undefined&&(!allocated||!["reuse","separate"].includes(placement)))_r14_2_fail("invalid placement mode");
  const parameterNames=[],parameterLimits=[],bindings=new Map(),types=new Map();
  function bind(name,id){if(!identifier(name)||bindings.has(name))_r14_2_fail("invalid or duplicate binding "+name);bindings.set(name,id);types.set(name,"int");}
  for(const raw of array(input.parameters)){
    let name=raw,limit=4294967296;
    if(indexed&&typeof raw==="object"){shape(raw,["name","limit"]);({name,limit}=raw);}
    if(!Number.isSafeInteger(limit)||limit<1||limit>4294967296)_r14_2_fail("invalid index domain");
    bind(name,"p"+parameterNames.length);parameterNames.push(name);parameterLimits.push(limit);
  }
  const parameters=parameterNames.map((_,i)=>"p"+i);
  const aliases=new Map(),cells=new Map();
  for(const c of array(input.cells)){
    shape(c,["name","mode","address"],indexed?["count"]:[]);
    if(!identifier(c.name)||aliases.has(c.name)||!["exclusive","observable"].includes(c.mode))_r14_2_fail("invalid physical cell");
    const address=typeof c.address==="string"?memory.registers.find(r=>r.name===c.address)?.address:c.address;
    const count=c.count??1,bytes=count*4;
    if(!Number.isSafeInteger(address)||address<0||address%4)_r14_2_fail("unknown or unaligned word cell "+c.name);
    if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(bytes)||!Number.isSafeInteger(address+bytes)||
      indexed&&address+bytes>4294967296)_r14_2_fail("invalid word array extent");
    const region=memory.regions.find(r=>address>=r.base&&address+bytes<=r.end);
    if(!region)_r14_2_fail("unmapped physical cell");
    const reg=region.kind==="device"?memory.registers.find(r=>r.address===address&&r.bytes===4):undefined;
    if(region.kind==="device"&&(!reg||c.mode!=="observable"||count!==1))_r14_2_fail("device word must be observable and mapped");
    const descriptor={address,mode:c.mode,region:region.name,kind:region.kind,...(indexed?{count}:{}),...(reg?{register:reg.name}:{})};
    const key=indexed?address+":"+count:address,previous=cells.get(key);
    if(previous&&previous.mode!==c.mode)_r14_2_fail("physical aliases disagree about ownership");
    cells.set(key,descriptor);aliases.set(c.name,descriptor);
  }
  const objects=[],localAliases=new Map();let arena;
  if(allocated){
    shape(input.arena,["address","count"]);
    const {address,count}=input.arena,bytes=count*4;
    if(!Number.isSafeInteger(address)||address<0||address%4||!Number.isSafeInteger(count)||count<1||
       !Number.isSafeInteger(bytes)||address+bytes>4294967296)_r14_2_fail("invalid local arena");
    const region=memory.range(address,bytes,"r",4);
    if(region.kind!=="ram"||region.permissions.includes("x"))_r14_2_fail("local arena needs nonexecutable RAM");
    memory.range(address,bytes,"w",4);
    for(const c of cells.values())if(address<c.address+physicalCellExtent(c)&&c.address<address+bytes)_r14_2_fail("local arena overlaps external memory");
    arena={address,count,region:region.name,kind:region.kind};
    for(const l of array(input.locals)){
      shape(l,["name","count"]);
      if(!identifier(l.name)||aliases.has(l.name)||localAliases.has(l.name)||!Number.isSafeInteger(l.count)||l.count<1||l.count>1073741824)
        _r14_2_fail("invalid local object");
      localAliases.set(l.name,{count:l.count,initialized:new Map()});
    }
  }
  function expression(raw){
    const checked=validateNativeExpression(raw,types,"int");
    if(!isNativeArithmeticRegion(checked))_r14_2_fail("physical word arithmetic currently uses total integer ring operators");
    const seen=new Map();
    function rename(e){
      if(seen.has(e))return seen.get(e);
      const r=e.op==="var"?variable(bindings.get(e.name)):e.op==="literal"?e:{op:e.op,type:"int",args:e.args.map(rename)};
      seen.set(e,r);return r;
    }
    return validateNativeExpression(rename(checked),new Map([...bindings.values()].map(id=>[id,"int"])),"int");
  }
  const steps=[];
  for(const s of array(input.steps)){
    if(s?.op==="load"||s?.op==="store"){
      shape(s,s.op==="load"?["op","cell","bind"]:["op","cell","value"],indexed?["index"]:[]);
      const local=localAliases.get(s.cell),c=local??aliases.get(s.cell);if(!c)_r14_2_fail("unknown physical cell "+s.cell);
      const count=c.count??1,mode=s.op==="load"?"r":"w";
      if(!Object.hasOwn(s,"index")&&count!==1)_r14_2_fail("array access requires an index");
      const base=local?0:c.address;
      const address=Object.hasOwn(s,"index")?indexedPhysicalAddress(base,count,expression(s.index),parameters,parameterLimits):base;
      if(local){
        if(local.id===undefined){local.id="o"+objects.length;local.start=steps.length;objects.push(local);}
        local.end=steps.length+1;
        if(s.op==="load"){
          if(!local.initialized.has(addressKey(address)))_r14_2_fail("local read has no definite initialization: "+s.cell);
          const id="v"+steps.length;bind(s.bind,id);steps.push({op:"load",object:local.id,address,bind:id});
        }else{
          steps.push({op:"store",object:local.id,address,value:expression(s.value)});
          local.initialized.set(addressKey(address),address);
        }
        continue;
      }
      const [lo,hi]=addressBounds(address);
      // The full inferred span stays within the declared mapping. Device
      // arrays are not inferred from adjacent addresses or registers.
      const access=typeof address==="number"?memory.access(address,4,mode):
        memory.range(lo,hi-lo+4,mode,4);
      // Executable memory mutation needs a different instruction-fetch
      // model. Ordinary data words and mapped devices are modeled here.
      if(s.op==="store"&&memory.regions.find(r=>r.name===c.region).permissions.includes("x"))_r14_2_fail("self-modifying code is not represented by this memory refinement");
      if(s.op==="load"){const id="v"+steps.length;bind(s.bind,id);steps.push({op:s.op,address,bind:id});}
      else steps.push({op:s.op,address,value:expression(s.value)});
      if(access.volatile&&c.mode!=="observable")_r14_2_fail("volatile cell cannot be exclusive");
    }else if(s?.op==="let"){
      shape(s,["op","bind","value"]);const value=expression(s.value),id="v"+steps.length;
      bind(s.bind,id);steps.push({op:"let",bind:id,value});
    }else _r14_2_fail("unknown physical step");
  }
  const result=expression(input.result);
  const physicalCells=[];
  for(const c of [...cells.values()].sort((a,b)=>a.address-b.address||physicalCellExtent(b)-physicalCellExtent(a))){
    const previous=physicalCells.at(-1);
    if(previous&&c.address<previous.address+physicalCellExtent(previous)&&c.mode!==previous.mode)_r14_2_fail("physical aliases disagree about ownership");
    if(indexed&&previous&&c.kind!=="device"&&c.region===previous.region&&c.mode===previous.mode&&c.address<=previous.address+physicalCellExtent(previous)){
      previous.count=(Math.max(previous.address+physicalCellExtent(previous),c.address+physicalCellExtent(c))-previous.address)/4;
    }else physicalCells.push({...c});
  }
  const memoryHash=hashObject({addressBits:memory.addressBits,regions:memory.regions,registers:memory.registers});
  // Identity is based on object-relative effects. Concrete storage
  // offsets and allocator strategy are a separate verified refinement.
  const logicalObjects=objects.map(o=>({id:o.id,bytes:o.count*4,start:o.start,end:o.end}));
  const semantics={schema:input.schema,width:32,memoryHash,parameters,...(indexed?{parameterLimits}:{}),cells:physicalCells,steps,result,
    ...(allocated?{arena,objects:logicalObjects}:{})};
  const hashes=new Map();
  function expressionHash(e){
    if(!hashes.has(e))hashes.set(e,hashObject(e.op==="literal"?[e.op,e.type,e.value]:e.op==="var"?[e.op,e.type,e.name]:[e.op,e.type,e.args.map(expressionHash)]));
    return hashes.get(e);
  }
  const identity={...semantics,result:expressionHash(result),steps:steps.map(s=>s.value?{...s,value:expressionHash(s.value)}:s)};
  const semanticHash=hashObject(identity);
  let concrete=semantics;
  if(allocated){
    const mode=placement??"reuse",plan=planStorageLifetimes(logicalObjects,{capacity:arena.count*4,reuse:mode==="reuse"});
    const certificate=verifyStorageLifetimes(logicalObjects,plan.placements,{capacity:arena.count*4});
    const offsets=new Map(plan.placements.map(p=>[p.id,p.offset]));
    const mapped=steps.map(s=>{
      if(!s.object)return s;
      const {object,...rest}=s;
      return {...rest,address:relocatePhysicalAddress(s.address,arena.address+offsets.get(object),parameterLimits)};
    });
    // The whole caller-owned arena is private; only actual accesses
    // survive into the machine graph. Final contents are not observations.
    const mappedCells=[...physicalCells,...(certificate.requiredBytes?[{address:arena.address,count:certificate.requiredBytes/4,mode:"scratch",region:arena.region,kind:arena.kind}]:[])].sort((a,b)=>a.address-b.address);
    concrete={...semantics,cells:mappedCells,steps:mapped,logicalSteps:steps,
      allocation:{mode,strategy:plan.strategy,placements:plan.placements,evidence:certificate}};
    concrete.allocation.evidence=verifyPhysicalObjectLayout(concrete);
  }
  const model=freeze({...concrete,name:input.name,parameterNames:[...parameterNames],semanticHash});
  models.set(model,memory);return model;
}
// Explicit value dependencies, per-address memory versions and one
// observable effect chain are derived from the canonical typed graph.
export function describeNativePhysical(input,{memory=mps2An385.memory,placement}={}){
  const model=compileNativePhysical(input,{memory,placement}),indexed=Boolean(model.parameterLimits),
    versions=new Map(model.cells.filter(c=>c.mode!=="observable").map(c=>[c.address,"m"+c.address])),nodes=[];
  let external="entry";
  for(let index=0;index<model.steps.length;index++){
    const s=model.steps[index],id="s"+index,node={id,op:s.op,...(s.bind?{bind:s.bind}:{}),
      valueDependencies:s.value?[...physicalDependencies(s.value)].sort():[]};
    if(s.op!=="let"){
      node.address=s.address;
      const cell=physicalAddressCell(model,s.address);
      if(indexed){node.addressKey=addressKey(s.address);node.addressDependencies=addressDependencies(s.address,model.parameters);node.addressBounds=addressBounds(s.address);}
      if(cell.mode!=="observable"){
        if(model.logicalSteps?.[index]?.object)node.object=model.logicalSteps[index].object;
        node.memoryIn=versions.get(cell.address);
        if(s.op==="store"){node.memoryOut=id;versions.set(cell.address,id);}
      }else{node.observableIn=external;node.observableOut=id;external=id;}
    }
    nodes.push(node);
  }
  return {schema:"gs-code/physical-effect-graph-v1",name:model.name,semanticHash:model.semanticHash,memoryHash:model.memoryHash,width:32,
    parameters:model.parameterNames.map((name,i)=>({name,id:model.parameters[i],...(indexed?{limit:model.parameterLimits[i]}:{})})),cells:model.cells,nodes,
    resultDependencies:[...physicalDependencies(model.result)].sort(),finalMemory:Object.fromEntries([...versions].filter(([address])=>physicalAddressCell(model,address).mode==="exclusive")),observableTail:external,
    ...(model.allocation?{objects:model.objects,arena:model.arena,allocation:model.allocation}:{})};
}
export function physicalMemory(model){const memory=models.get(model);if(!memory)_r14_2_fail("expected canonical physical model");return memory;}
export function physicalWord(value){
  if(typeof value!=="bigint"&&!(typeof value==="number"&&Number.isSafeInteger(value))&&!(typeof value==="string"&&/^-?\d+$/.test(value)))_r14_2_fail("invalid word value");
  const n=BigInt(value);if(n<0n||n>word.mask)_r14_2_fail("word32 input out of range");return n;
}
export function physicalArguments(model,args){
  if(!args||typeof args!=="object"||Array.isArray(args)||Object.keys(args).length!==model.parameters.length)_r14_2_fail("physical argument shape");
  return model.parameterNames.map((name,i)=>{
    if(!Object.hasOwn(args,name))_r14_2_fail("missing physical argument "+name);
    const value=physicalWord(args[name]);
    if(model.parameterLimits&&value>=BigInt(model.parameterLimits[i]))_r14_2_fail("physical index argument out of admitted bounds: "+name);
    return value;
  });
}
export function physicalDependencies(e,out=new Set(),seen=new Set()){
  if(seen.has(e))return out;seen.add(e);
  if(e.op==="var")out.add(e.name);else for(const a of e.args??[])physicalDependencies(a,out,seen);
  return out;
}
export function evaluatePhysicalExpression(e,env,algebra,memo=new Map()){
  if(memo.has(e))return memo.get(e);
  let value;
  if(e.op==="literal")value=algebra.literal(BigInt(e.value));
  else if(e.op==="var"){if(!env.has(e.name))_r14_2_fail("unbound physical SSA value "+e.name);value=env.get(e.name);}
  else value=algebra[e.op](...e.args.map(a=>evaluatePhysicalExpression(a,env,algebra,memo)));
  memo.set(e,value);return value;
}
// Reference execution observes all final exclusive words and the complete
// ordered external trace. Every observable read obtains a fresh word;
// RAM ownership is an explicit caller obligation, not guessed by address.
export function createPhysicalState(model,initial,readObservable){
  const memory=physicalMemory(model),state=new Map(initial),trace=[];
  let loads=0,stores=0;
  const access=(op,address,value)=>{
    const cell=physicalAddressCell(model,address);
    memory.access(address,4,op==="load"?"r":"w");
    if(op==="store"&&memory.regions.find(r=>r.name===cell.region).permissions.includes("x"))_r14_2_fail("self-modifying physical access");
    if(op==="load")loads++;else stores++;
    if(cell.mode!=="observable"){
      if(op==="load"){if(!state.has(address))_r14_2_fail("missing initial word");return state.get(address);}
      state.set(address,value);
    }else if(op==="load"){
      const actual=readObservable(trace.length,address);trace.push({op,address,value:actual});return actual;
    }else trace.push({op,address,value});
  };
  return {load:address=>access("load",address),store:(address,value)=>access("store",address,value),
    snapshot:()=>({state:new Map([...state].filter(([a])=>physicalAddressCell(model,a).mode==="exclusive")),trace:trace.slice(),loads,stores})};
}
export function executePhysical(model,steps,{parameters,initial,readObservable,algebra,physical=createPhysicalState(model,initial,readObservable),resolveAddress=address=>evaluateAddress(address,parameters)}){
  const env=new Map(model.parameters.map((p,i)=>[p,parameters[i]]));
  const expression=e=>evaluatePhysicalExpression(e,env,algebra);
  for(const s of steps){
    if(s.op==="load")env.set(s.bind,physical.load(resolveAddress(s.address)));
    else if(s.op==="let")env.set(s.bind,expression(s.value));
    else if(s.op==="store")physical.store(resolveAddress(s.address),expression(s.value));
    else _r14_2_fail("invalid physical execution step");
  }
  return {result:expression(model.result),...physical.snapshot()};
}
// Without arguments, a covered affine hull is a sufficient universal
// certificate. Sparse grants can instead use exact concrete admission.
export function physicalEffectsAuthorized(model,steps,authority,parameters){
  if(authority===undefined)return true;
  const memory=physicalMemory(model);
  machineMemoryAuthorityHash(memory,authority);
  for(const s of steps){
    if(s.op==="let")continue;
    const address=parameters===undefined?s.address:evaluateAddress(s.address,parameters);
    const [lo,hi]=addressBounds(address);
    if(!machineMemoryAuthorityCovers(memory,authority,lo,hi-lo+4,s.op==="load"?"r":"w"))return false;
  }
  return true;
}
export function runNativePhysical(input,args,{initial={},reads=[],memory=mps2An385.memory,placement,authority}={}){
  const model=compileNativePhysical(input,{memory,placement}),parameters=physicalArguments(model,args);
  if(!physicalEffectsAuthorized(model,model.steps,authority,parameters))throw new NativeEffectAuthorityError();
  let state;
  if(model.parameterLimits){
    // Sparse concrete initial memory: only words actually read before a
    // write need values. The symbolic proof still covers the entire array.
    state=new Map(Object.entries(initial).map(([key,value])=>{
      const address=Number(key);
      if(!Number.isSafeInteger(address)||String(address)!==key||physicalAddressCell(model,address).mode!=="exclusive")_r14_2_fail("invalid initial physical word "+key);
      return [address,physicalWord(value)];
    }));
  }else state=new Map(model.cells.filter(c=>c.mode==="exclusive").map(c=>{
    if(!Object.hasOwn(initial,String(c.address)))_r14_2_fail("missing initial physical word "+c.address);
    return [c.address,physicalWord(initial[c.address])];
  }));
  let index=0;
  const r=executePhysical(model,model.steps,{parameters,initial:state,readObservable:()=>{if(index>=reads.length)_r14_2_fail("missing observable read value");return physicalWord(reads[index++]);},
    algebra:{literal:word.unsigned,add:word.add,sub:word.sub,mul:word.mul,neg:word.neg}});
  if(index!==reads.length)_r14_2_fail("unused observable read values");
  return {result:r.result.toString(),state:Object.fromEntries([...r.state].map(([a,v])=>[a,v.toString()])),
    trace:r.trace.map(e=>({...e,value:e.value.toString()}))};
}

// --- merged from src/native-machine-values.mjs (R9) ---
// Fixed-width machine values are distinct from GS mathematical integers.
// Operations use SMT-LIB bit-vector shift/overflow semantics.
export function machineWord(width){
  if(!Number.isSafeInteger(width)||width<1||width>65536)throw new Error("Invalid machine word width");
  const w=BigInt(width),modulus=1n<<w,mask=modulus-1n,sign=modulus>>1n;
  const unsigned=x=>BigInt(x)&mask;
  const signed=x=>{const n=unsigned(x);return n>=sign?n-modulus:n;};
  const count=x=>unsigned(x);
  const resize=(target,extend)=>{if(extend?target<width:target>width)throw new Error("Invalid machine conversion width");return machineWord(target);};
  return Object.freeze({width,modulus,mask,unsigned,signed,
    fitsUnsigned:x=>BigInt(x)>=0n&&BigInt(x)<=mask,
    fitsSigned:x=>BigInt(x)>=-sign&&BigInt(x)<sign,
    add:(a,b)=>unsigned(unsigned(a)+unsigned(b)),
    sub:(a,b)=>unsigned(unsigned(a)-unsigned(b)),
    mul:(a,b)=>unsigned(unsigned(a)*unsigned(b)),
    neg:a=>unsigned(-unsigned(a)),
    not:a=>unsigned(~unsigned(a)),
    and:(a,b)=>unsigned(unsigned(a)&unsigned(b)),
    or:(a,b)=>unsigned(unsigned(a)|unsigned(b)),
    xor:(a,b)=>unsigned(unsigned(a)^unsigned(b)),
    shl:(a,b)=>count(b)>=w?0n:unsigned(unsigned(a)<<count(b)),
    lshr:(a,b)=>count(b)>=w?0n:unsigned(a)>>count(b),
    ashr:(a,b)=>count(b)>=w?(signed(a)<0n?mask:0n):unsigned(signed(a)>>count(b)),
    ult:(a,b)=>unsigned(a)<unsigned(b),
    slt:(a,b)=>signed(a)<signed(b),
    zeroExtend:(a,target)=>resize(target,true).unsigned(unsigned(a)),
    signExtend:(a,target)=>resize(target,true).unsigned(signed(a)),
    truncate:(a,target)=>resize(target,false).unsigned(unsigned(a))
  });
}

// --- Merged from src/native-physical.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Canonical bounded addresses. Exact affine coefficients are derived from
// the common polynomial kernel, not from a separate expression language.
// Address arithmetic is exact at the source boundary; word lowering is
// accepted only when its modular address agrees with a proved address.
const _r12g1_fail=reason=>{throw new Error("GS physical address: "+reason);};
const literal=value=>({op:"literal",type:"int",value:String(value)});
const _r12g1_variable=name=>({op:"var",type:"int",name});
const op=(name,...args)=>({op:name,type:"int",args});
const maxWord=4294967295n;
const signature=names=>({parameters:names.map(name=>({name}))});

function affine(names,expression){
  const [terms]=machinePolynomial(signature(names),[expression]);
  let constant=0n;const coefficients=names.map(()=>0n);
  for(const {powers,coefficient} of terms){
    if(!powers.length)constant+=coefficient;
    else if(powers.length===2&&powers[1]===1)coefficients[powers[0]]+=coefficient;
    else _r12g1_fail("address expression is not affine over bounded input indices");
  }
  return {constant,coefficients};
}
function bounds(form,limits){
  let lo=form.constant,hi=form.constant;
  form.coefficients.forEach((c,i)=>{const v=c*(BigInt(limits[i])-1n);if(v<0n)lo+=v;else hi+=v;});
  return [lo,hi];
}
function reduce(form,limits){
  return {constant:form.constant,coefficients:form.coefficients.map((c,i)=>limits[i]===1?0n:c)};
}
function fromAddress(address,n){
  return typeof address==="number"?{constant:BigInt(address),coefficients:Array(n).fill(0n)}:
    {constant:BigInt(address.constant),coefficients:address.coefficients.map(BigInt)};
}
function canonical(form,limits){
  const reduced=reduce(form,limits),[lo,hi]=bounds(reduced,limits);
  if(lo<0n||hi>maxWord)_r12g1_fail("address is outside the 32-bit address space");
  if(reduced.coefficients.every(c=>c===0n))return Number(reduced.constant);
  return {constant:String(reduced.constant),coefficients:reduced.coefficients.map(String),min:Number(lo),max:Number(hi)};
}
export function indexedPhysicalAddress(base,count,index,names,limits){
  if(!Number.isSafeInteger(count)||count<1)_r12g1_fail("invalid array extent");
  const form=reduce(affine(names,index),limits),[lo,hi]=bounds(form,limits);
  if(lo<0n||hi>=BigInt(count))_r12g1_fail("cannot establish index bounds [0,"+count+"): inferred ["+lo+","+hi+"]");
  return canonical({constant:BigInt(base)+4n*form.constant,coefficients:form.coefficients.map(c=>4n*c)},limits);
}
// Translate an already proved object-relative address into an allocated
// region. Canonical exact bounds are recomputed, not copied from metadata.
export function relocatePhysicalAddress(address,base,limits){
  if(!Number.isSafeInteger(base)||base<0||base%4)_r12g1_fail("invalid object placement base");
  const form=fromAddress(address,limits.length);
  return canonical({constant:form.constant+BigInt(base),coefficients:form.coefficients},limits);
}
export function addressBounds(address){return typeof address==="number"?[address,address]:[address.min,address.max];}
export function addressKey(address){return typeof address==="number"?"c:"+address:"a:"+address.constant+":"+address.coefficients.join(",");}
export function addressExpression(address,names){
  if(typeof address==="number")return literal(address);
  let root=literal(address.constant);
  address.coefficients.forEach((c,i)=>{if(c!=="0")root=op("add",root,c==="1"?_r12g1_variable(names[i]):op("mul",literal(c),_r12g1_variable(names[i])));});
  return root;
}
export function addressDependencies(address,names){
  return typeof address==="number"?[]:names.filter((_,i)=>address.coefficients[i]!=="0");
}
export function evaluateAddress(address,values){
  if(typeof address==="number")return address;
  return Number(address.coefficients.reduce((v,c,i)=>v+BigInt(c)*values[i],BigInt(address.constant)));
}
// All cells are aligned 32-bit words, so unequal addresses cannot overlap.
// A constant difference, interval separation, and the affine gcd test are
// independent sufficient conditions for disjointness; otherwise may-alias.
function gcd(a,b){a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a;}
export function addressRelation(a,b,limits){
  if(addressKey(a)===addressKey(b))return "same";
  const [al,ah]=addressBounds(a),[bl,bh]=addressBounds(b);
  if(ah<bl||bh<al)return "disjoint";
  const x=fromAddress(a,limits.length),y=fromAddress(b,limits.length);
  const difference=reduce({constant:x.constant-y.constant,coefficients:x.coefficients.map((c,i)=>c-y.coefficients[i])},limits);
  const [lo,hi]=bounds(difference,limits);
  if(lo===0n&&hi===0n)return "same";
  if(lo>0n||hi<0n)return "disjoint";
  const divisor=difference.coefficients.reduce(gcd,0n);
  return divisor!==0n&&difference.constant%divisor!==0n?"disjoint":"may-alias";
}
export function physicalCellExtent(cell){return (cell.count??1)*4;}
export function physicalAddressCell(model,address){
  const [lo,hi]=addressBounds(address);
  // Canonical cells are disjoint sorted ranges, including merged views.
  // Locate a range without walking or expanding its declared words.
  let left=0,right=model.cells.length;
  while(left<right){const mid=(left+right)>>>1;if(model.cells[mid].address<=lo)left=mid+1;else right=mid;}
  const cell=model.cells[left-1];
  if(!cell||lo<cell.address||hi+4>cell.address+physicalCellExtent(cell)||lo%4||hi%4)_r12g1_fail("access outside declared word range");
  return cell;
}
// Decode actual arithmetic into the same modular normal form. Only an
// address congruent to a source-validated access obtains that provenance.
// A decoded value depending on a load, rather than an admitted index,
// cannot enter this proof through an invented symbolic parameter.
export function createPhysicalAddressResolver(model){
  const fn=signature(model.parameters),limits=model.parameterLimits;
  const key=e=>{
    const form=reduce(affine(model.parameters,e),limits);
    const root=addressExpression({constant:String(form.constant),coefficients:form.coefficients.map(String)},model.parameters);
    return polynomialIdentity(machinePolynomial(fn,[root])[0],32);
  };
  const known=new Map();
  for(const s of model.steps)if(s.op!=="let"){
    const k=key(addressExpression(s.address,model.parameters));known.set(k,s.address);
  }
  return expression=>{
    const k=key(expression);
    if(!known.has(k))_r12g1_fail("machine address has no proved source provenance");
    return known.get(k);
  };
}
// Polynomial keys for symbolic array reads contain names, not temporary
// basis coordinate numbers, so equal values share across proof roots.
export function physicalValueKey(root){
  const names=new Set(),seen=new Set(),pending=[root];
  while(pending.length){const e=pending.pop();if(seen.has(e))continue;seen.add(e);if(e.op==="var")names.add(e.name);else pending.push(...(e.args??[]));}
  const coordinates=[...names].sort(),[terms]=machinePolynomial(signature(coordinates),[root]);
  const normalized=terms.map(({powers,coefficient})=>[
    Array.from({length:powers.length/2},(_,i)=>[coordinates[powers[i*2]],powers[i*2+1]]),String(BigInt.asUintN(32,coefficient))
  ]).filter(([,coefficient])=>coefficient!=="0");
  normalized.sort((a,b)=>{const x=JSON.stringify(a[0]),y=JSON.stringify(b[0]);return x<y?-1:x>y?1:0;});
  return hashObject(normalized);
}

// Check object-relative effects against concrete placement. Lifetimes
// and initialization are rederived from the logical program, not from
// the allocation strategy's annotations.
export function verifyPhysicalObjectLayout(model){
  const {objects,logicalSteps,steps,arena,allocation,parameterLimits}=model;
  if(!objects||!logicalSteps||!arena||!allocation||logicalSteps.length!==steps.length)_r12g1_fail("invalid object layout");
  const declarations=new Map(objects.map(o=>[o.id,o])),observed=new Map(),offsets=new Map(allocation.placements.map(p=>[p.id,p.offset]));
  let initializedReads=0;
  for(let i=0;i<logicalSteps.length;i++){
    const source=logicalSteps[i],actual=steps[i];
    if(!source.object){if(source!==actual)_r12g1_fail("placement changed an external effect");continue;}
    const object=declarations.get(source.object);
    if(!object||!offsets.has(source.object)||!["load","store"].includes(source.op))_r12g1_fail("unknown logical object");
    let life=observed.get(object.id);
    if(!life){life={id:object.id,bytes:object.bytes,start:i,end:i+1,initialized:new Set()};observed.set(object.id,life);}
    life.end=i+1;
    const relative=relocatePhysicalAddress(source.address,0,parameterLimits);
    const [lo,hi]=addressBounds(relative),key=addressKey(relative);
    if(hashObject(relative)!==hashObject(source.address)||lo<0||hi+4>object.bytes||lo%4||hi%4)
      _r12g1_fail("object-relative access outside allocation");
    if(source.op==="load"){if(!life.initialized.has(key))_r12g1_fail("object read before initialization");initializedReads++;}
    else life.initialized.add(key);
    const expected=relocatePhysicalAddress(source.address,arena.address+offsets.get(object.id),parameterLimits);
    if(actual.op!==source.op||actual.bind!==source.bind||actual.value!==source.value||
       hashObject(expected)!==hashObject(actual.address))_r12g1_fail("incorrect logical-to-physical address refinement");
  }
  if(observed.size!==objects.length||objects.some(o=>{
    const life=observed.get(o.id);return !life||o.start!==life.start||o.end!==life.end;
  }))_r12g1_fail("object lifetime annotation differs from actual effects");
  const certificate=verifyStorageLifetimes([...observed.values()].map(({initialized,...o})=>o),allocation.placements,{capacity:arena.count*4});
  return {...certificate,initializedReads};
}
