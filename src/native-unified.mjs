import path from "node:path";
import { compileNative, parseNativeCompositionSource } from './native-language.mjs';
import { compileNativeState, verifyNativeState } from './native-state.mjs';
import { compileNativeApplicationModel, linkNativeApplicationComposition } from './native-projection.mjs';
import { readNativeApplicationSource } from './native-application-source.mjs';
import { compileNativeTensor } from './native-tensor.mjs';
import { compileNativeRelations } from './native-relations.mjs';
import { compileNativePhysical } from './native-physical.mjs';
import { diagnoseNativeSource, summarizeNativeSource, offsetToLocation, splitTopLevelDeclarations } from './native-diagnostics.mjs';
import { readdirSync, readFileSync, statSync, existsSync, mkdirSync, writeFileSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';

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
