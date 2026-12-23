// Reuse a verified absence of semantic diagnostics, not serialized compiler
// objects. This is an exact empty-result cache over the same compiler input
// domain used for semantic fragment reuse. Every positive diagnostic still
// comes from the official whole-program diagnostic path.
import {createRequire} from "node:module";
let _ts;
const _tsRequire=createRequire(import.meta.url);
function _loadTs(){if(!_ts)_ts=_tsRequire("typescript");return _ts;}
const ts=new Proxy({},{get(_t,p){const m=_loadTs(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs();},ownKeys(){return Reflect.ownKeys(_loadTs());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs(),p);}});
import path from "node:path";
import {performance} from "node:perf_hooks";

export function captureTypeScriptDiagnostics(program,semantic,previous){
  if(!semantic?.state)return {diagnostics:ts.getPreEmitDiagnostics(program),stats:{}};
  const all=program.getSourceFiles(),prior=previous?.zeroSemanticDiagnostics,
    clean=semantic.clean??new Set(),zero=new Set(),checked=new Set();
  const key=sf=>path.resolve(sf.fileName);
  let mode="full",fallback=false,attemptedReuse=0,reused=0;
  const start=performance.now();
  // Let TypeScript itself compose, sort and deduplicate config, option,
  // syntax, global, semantic and declaration diagnostics. Only the
  // semantic phase can use a previously established empty result.
  const view=Object.create(program);
  view.getSemanticDiagnostics=(sourceFile,cancellationToken)=>{
    if(sourceFile)return program.getSemanticDiagnostics(sourceFile,cancellationToken);
    const eligible=all.filter(sf=>clean.has(key(sf))&&prior?.has(key(sf)));
    attemptedReuse=eligible.length;
    if(attemptedReuse){
      const skip=new Set(eligible);
      let empty=true;
      for(const sf of all){
        if(skip.has(sf))continue;
        checked.add(sf);
        if(program.getSemanticDiagnostics(sf,cancellationToken).length){empty=false;break;}
      }
      if(empty){
        mode="dependency-empty-reuse";reused=attemptedReuse;
        for(const sf of all)zero.add(key(sf));
        return [];
      }
      // Do not attempt to reproduce nonempty compiler messages, their
      // canonical heads, related locations or deduplication ourselves.
      // A positive result invokes the unmodified whole-program phase.
      fallback=true;
    }
    const diagnostics=program.getSemanticDiagnostics(undefined,cancellationToken);
    for(const sf of all)checked.add(sf);
    if(!diagnostics.length)for(const sf of all)zero.add(key(sf));
    else for(const sf of all)if(!program.getSemanticDiagnostics(sf,cancellationToken).length)zero.add(key(sf));
    return diagnostics;
  };
  const diagnostics=ts.getPreEmitDiagnostics(view);
  // Incomplete domains are never reusable across captures. The compiler
  // still returned its ordinary complete diagnostics for this capture.
  semantic.state.zeroSemanticDiagnostics=semantic.state.complete?zero:new Set();
  return {diagnostics,stats:{
    semanticDiagnosticMode:mode,checkedDiagnosticFiles:checked.size,
    reusedDiagnosticFiles:reused,attemptedDiagnosticReuse:attemptedReuse,
    semanticDiagnosticFallback:fallback,zeroSemanticDiagnosticFiles:zero.size,
    diagnosticsMs:Math.round((performance.now()-start)*100)/100
  }};
}
