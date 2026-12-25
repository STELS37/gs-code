import {createRequire} from "node:module";
import fs from "node:fs";
import path from "node:path";
import {digest, hashObject, fragmentRecords, fragmentBindingHash, lexicalPort, interfaceFacts, createFlowBuilder, flowPortId} from "../snapshot.mjs";
import {performance} from "node:perf_hooks";
import {mergeOrderedRecordRuns} from "../cli.mjs";
import {nativeResourceClient} from "../evolution.mjs";


// === MERGED FROM src/adapters/typescript-fragments.mjs ===
// Recover file-owned record runs from a verified persisted provider graph.
// No compiler AST objects, second graph or duplicate record payloads are
// stored. Declaration and flow layouts are rebound to the new AST separately.
const cmp__typescript_fragments=(a,b)=>a<b?-1:a>b?1:0;
const orderedOwned=e=>({owner:e.owner,kind:e.kind,detail:e.detail,file:e.file,start:e.start,end:e.end,
  line:e.line,column:e.column,endLine:e.endLine,endColumn:e.endColumn});
const sortOwned=records=>records.sort((a,b)=>cmp__typescript_fragments(JSON.stringify(a),JSON.stringify(b)));

export function projectTypeScriptFragments(access,sources,relative){
  if(access?.summary?.producer?.id!=="typescript"||!access.hasFlow||access.identity!=="merkle")
    throw Error("Expected verified TypeScript Merkle snapshot");
  const byFile=new Map(sources.map(source=>[relative(source.fileName),{
    source,nodes:[],edges:[],effects:[],boundaries:[],flow:{ports:[],edges:[],boundaries:[]}
  }]));
  if(byFile.size!==sources.length)throw Error("Duplicate restored source identity");
  for(const n of access.scan("nodes"))byFile.get(n.file)?.nodes.push(n);
  for(const e of access.scan("edges")){
    const file=e.evidence[0]?.file,fragment=byFile.get(file);
    if(fragment){
      if(!e.evidence.every(at=>at.file===file))throw Error("Nonlocal declaration evidence");
      fragment.edges.push(e);
    }
  }
  for(const field of ["effects","boundaries"])
    for(const e of access.scan(field)){
      const fragment=byFile.get(e.file);
      if(fragment)fragment[field].push(orderedOwned(e));
    }
  for(const p of access.scan("flow.ports"))byFile.get(p.file)?.flow.ports.push(p);
  for(const e of access.scan("flow.edges")){
    // An edge may have observations from several callers/files. Partition
    // the evidence, not the endpoints; the canonical merge restores order.
    const file=e.evidence[0]?.file;
    if(e.evidence.every(at=>at.file===file)){
      byFile.get(file)?.flow.edges.push(e);continue;
    }
    const parts=new Map();
    for(const at of e.evidence)if(byFile.has(at.file)){
      if(!parts.has(at.file))parts.set(at.file,[]);
      parts.get(at.file).push(at);
    }
    for(const [name,evidence] of parts)byFile.get(name).flow.edges.push({...e,evidence});
  }
  for(const e of access.scan("flow.boundaries")){
    const fragment=byFile.get(e.file);
    if(fragment)fragment.flow.boundaries.push(orderedOwned(e));
  }
  for(const fragment of byFile.values()){
    sortOwned(fragment.effects);sortOwned(fragment.boundaries);sortOwned(fragment.flow.boundaries);
    if(!fragment.nodes.some(n=>n.id==="file:"+relative(fragment.source.fileName)))
      throw Error("Missing persisted file declaration");
  }
  return new Map([...byFile.values()].map(f=>[f.source,f]));
}

// === MERGED FROM src/adapters/typescript-diagnostics.mjs ===
// Reuse a verified absence of semantic diagnostics, not serialized compiler
// objects. This is an exact empty-result cache over the same compiler input
// domain used for semantic fragment reuse. Every positive diagnostic still
// comes from the official whole-program diagnostic path.
let _ts__typescript_diagnostics;
const _tsRequire__typescript_diagnostics=createRequire(import.meta.url);
function _loadTs__typescript_diagnostics(){if(!_ts__typescript_diagnostics)_ts__typescript_diagnostics=_tsRequire__typescript_diagnostics("typescript");return _ts__typescript_diagnostics;}
const ts__typescript_diagnostics=new Proxy({},{get(_t,p){const m=_loadTs__typescript_diagnostics(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs__typescript_diagnostics();},ownKeys(){return Reflect.ownKeys(_loadTs__typescript_diagnostics());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs__typescript_diagnostics(),p);}});

export function captureTypeScriptDiagnostics(program,semantic,previous){
  if(!semantic?.state)return {diagnostics:ts__typescript_diagnostics.getPreEmitDiagnostics(program),stats:{}};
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
  const diagnostics=ts__typescript_diagnostics.getPreEmitDiagnostics(view);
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

// === MERGED FROM src/adapters/typescript-types.mjs ===
// TypeScript's printed union order depends on checker-internal type IDs
// and the order in which queries cause those types to be allocated.
// Canonicalize union syntax in observation strings, not compiler types.
// Ordered constructs (intersections, overloads, tuples, fields) retain
// their original ordering and all non-union text is preserved.
// Zero-dependency implementation: no `typescript` compiler package required.

function isIdentChar(ch){
  if(!ch)return false;
  const c=ch.charCodeAt(0);
  return (c>=65&&c<=90)||(c>=97&&c<=122)||(c>=48&&c<=57)||c===95||c===36;
}

function scanType(src,start,end){
  const spans=[];
  let i=start;
  while(i<end){
    const ch=src[i];
    if(ch==="/"&&src[i+1]==="/"){
      i+=2;while(i<end&&src[i]!=="\n"&&src[i]!=="\r")i++;
      continue;
    }
    if(ch==="/"&&src[i+1]==="*"){
      i+=2;while(i<end&&!(src[i]==="*"&&src[i+1]==="/"))i++;
      if(i>=end)return null;
      i+=2;continue;
    }
    if(ch==='"'||ch==="'"){
      const q=ch;i++;
      while(i<end){
        if(src[i]==="\\"){i+=2;continue;}
        if(src[i]===q){i++;break;}
        i++;
      }
      if(src[i-1]!==q)return null;
      continue;
    }
    if(ch==="`"){
      i++;
      while(i<end){
        if(src[i]==="\\"){i+=2;continue;}
        if(src[i]==="$"&&src[i+1]==="{"){
          const exprStart=i+2;
          let depth=1;i+=2;
          while(i<end&&depth>0){
            if(src[i]==="\\"){i+=2;continue;}
            if(src[i]==='"'||src[i]==="'"){
              const q=src[i++];
              while(i<end){if(src[i]==="\\"){i+=2;continue;}if(src[i]===q){i++;break;}i++;}
              continue;
            }
            if(src[i]==="{")depth++;
            else if(src[i]==="}")depth--;
            if(depth>0)i++;
          }
          if(depth!==0)return null;
          spans.push({kind:"template-expr",start:exprStart,end:i});
          i++;
          continue;
        }
        if(src[i]==="`"){i++;break;}
        i++;
      }
      continue;
    }
    if(ch==="="&&src[i+1]===">"){
      spans.push({kind:"=>",start:i,end:i+2});
      i+=2;continue;
    }
    if(ch==="("||ch==="["||ch==="{"||ch==="<"){
      const open=ch,close=ch==="("?")":ch==="["?"]":ch==="{"?"}":">";
      const openIdx=i++;
      let depth=1;
      while(i<end&&depth>0){
        const c=src[i];
        if(c==="/"&&src[i+1]==="/"){i+=2;while(i<end&&src[i]!=="\n"&&src[i]!=="\r")i++;continue;}
        if(c==="/"&&src[i+1]==="*"){i+=2;while(i<end&&!(src[i]==="*"&&src[i+1]==="/"))i++;if(i>=end)return null;i+=2;continue;}
        if(c==='"'||c==="'"){const q=c;i++;while(i<end){if(src[i]==="\\"){i+=2;continue;}if(src[i]===q){i++;break;}i++;}continue;}
        if(c==="`"){
          i++;
          while(i<end){
            if(src[i]==="\\"){i+=2;continue;}
            if(src[i]==="$"&&src[i+1]==="{"){
              let d2=1;i+=2;
              while(i<end&&d2>0){if(src[i]==="{")d2++;else if(src[i]==="}")d2--;i++;}
              continue;
            }
            if(src[i]==="`"){i++;break;}
            i++;
          }
          continue;
        }
        if(c==="="&&src[i+1]===">"){i+=2;continue;}
        if(c===open)depth++;
        else if(c===close)depth--;
        if(depth>0)i++;
      }
      if(depth!==0)return null;
      spans.push({kind:"group",open,start:openIdx,innerStart:openIdx+1,innerEnd:i,end:i+1});
      i++;continue;
    }
    if(ch===")"||ch==="]"||ch==="}"||ch===">")return null;
    if(ch==="e"&&src.slice(i,i+7)==="extends"&&!isIdentChar(src[i-1])&&!isIdentChar(src[i+7])){
      spans.push({kind:"extends",start:i,end:i+7});
      i+=7;continue;
    }
    if(ch==="i"&&src[i+1]==="n"&&!isIdentChar(src[i-1])&&!isIdentChar(src[i+2])){
      spans.push({kind:"in",start:i,end:i+2});
      i+=2;continue;
    }
    if(ch==="|"||ch==="&"||ch==="?"||ch===":"||ch===","||ch===";"||ch==="="){
      spans.push({kind:ch,start:i,end:i+1});
      i++;continue;
    }
    i++;
  }
  return spans;
}

function trimSpan(src,start,end){
  while(start<end&&/\s/.test(src[start]))start++;
  while(end>start&&/\s/.test(src[end-1]))end--;
  return [start,end];
}

function rewriteType(src,start,end){
  [start,end]=trimSpan(src,start,end);
  if(start>=end)return {ok:true,text:""};
  const slice=src.slice(start,end);
  if(!slice.includes("|"))return {ok:true,text:slice};

  const spans=scanType(src,start,end);
  if(!spans)return {ok:false,text:slice};

  const applyInside=(s,e)=>{
    const innerSpans=spans.filter(sp=>sp.start>=s&&sp.end<=e);
    let out="",at=s;
    for(const sp of innerSpans){
      if(sp.kind==="template-expr"){
        const r=rewriteType(src,sp.start,sp.end);
        if(!r.ok)return null;
        out+=src.slice(at,sp.start)+r.text;
        at=sp.end;
      }else if(sp.kind==="group"){
        const gMode=sp.open==="{"?"object":sp.open==="("?"paren":sp.open==="["?"tuple":"generic";
        const r=rewriteGroup(src,sp.innerStart,sp.innerEnd,gMode);
        if(!r.ok)return null;
        out+=src.slice(at,sp.innerStart)+r.text;
        at=sp.innerEnd;
      }
    }
    out+=src.slice(at,e);
    return out;
  };

  // 1. Conditional type: CheckType extends ExtendsType ? TrueType : FalseType
  const extIdx=spans.findIndex(sp=>sp.kind==="extends");
  if(extIdx!==-1){
    let qIdx=-1,cIdx=-1,qDepth=0;
    for(let k=extIdx+1;k<spans.length;k++){
      if(spans[k].kind==="?"){
        if(qIdx===-1)qIdx=k;
        qDepth++;
      }else if(spans[k].kind===":"){
        qDepth--;
        if(qDepth===0){cIdx=k;break;}
      }
    }
    if(qIdx!==-1&&cIdx!==-1){
      const checkR=rewriteType(src,start,spans[extIdx].start);
      const extR=rewriteType(src,spans[extIdx].end,spans[qIdx].start);
      const trueR=rewriteType(src,spans[qIdx].end,spans[cIdx].start);
      const falseR=rewriteType(src,spans[cIdx].end,end);
      if(!checkR.ok||!extR.ok||!trueR.ok||!falseR.ok)return {ok:false,text:slice};
      const [cs,ce]=trimSpan(src,start,spans[extIdx].start);
      const [es,ee]=trimSpan(src,spans[extIdx].end,spans[qIdx].start);
      const [ts,te]=trimSpan(src,spans[qIdx].end,spans[cIdx].start);
      const [fs,fe]=trimSpan(src,spans[cIdx].end,end);
      return {
        ok:true,
        text:src.slice(start,cs)+checkR.text+src.slice(ce,es)+extR.text+src.slice(ee,ts)+trueR.text+src.slice(te,fs)+falseR.text+src.slice(fe,end)
      };
    }
  }

  // 2. Function/constructor type arrow `=>` at top level
  const arrowIdx=spans.findIndex(sp=>sp.kind==="=>");
  if(arrowIdx!==-1){
    const arrow=spans[arrowIdx];
    const leftOut=applyInside(start,arrow.start);
    if(leftOut===null)return {ok:false,text:slice};
    const [rs,re]=trimSpan(src,arrow.end,end);
    const rightR=rewriteType(src,rs,re);
    if(!rightR.ok)return {ok:false,text:slice};
    return {ok:true,text:leftOut+src.slice(arrow.start,rs)+rightR.text+src.slice(re,end)};
  }

  // 3. Top-level union `|`
  const pipes=spans.filter(sp=>sp.kind==="|");
  if(pipes.length>0){
    const parts=[];
    let segStart=start;
    for(const p of pipes){
      parts.push([segStart,p.start]);
      segStart=p.end;
    }
    parts.push([segStart,end]);
    const trimmedParts=parts.map(([s,e])=>trimSpan(src,s,e)).filter(([s,e],idx)=>!(idx===0&&s>=e));
    const alts=[];
    for(const [s,e] of trimmedParts){
      if(s>=e)return {ok:false,text:slice};
      const r=rewriteType(src,s,e);
      if(!r.ok)return {ok:false,text:slice};
      alts.push(r.text);
    }
    alts.sort();
    return {ok:true,text:alts.join(" | ")};
  }

  // 4. No top-level union: rewrite inside nested groups/template-exprs
  const res=applyInside(start,end);
  if(res===null)return {ok:false,text:slice};
  return {ok:true,text:res};
}

function rewriteGroup(src,start,end,gMode){
  const slice=src.slice(start,end);
  if(!slice.includes("|"))return {ok:true,text:slice};
  const spans=scanType(src,start,end);
  if(!spans)return {ok:false,text:slice};

  if(gMode==="object"){
    const seps=spans.filter(sp=>sp.kind===";"||sp.kind===",");
    const segs=[];
    let s=start;
    for(const sep of seps){segs.push([s,sep.start,sep.end]);s=sep.end;}
    segs.push([s,end,end]);
    let out="";
    for(const [ms,me,nextStart] of segs){
      const mSpans=spans.filter(sp=>sp.start>=ms&&sp.end<=me);
      const colon=mSpans.find(sp=>sp.kind===":");
      if(colon){
        let before="",at=ms;
        for(const sp of mSpans){
          if(sp.start>=colon.start)break;
          if(sp.kind==="group"){
            const gm=sp.open==="{"?"object":sp.open==="("?"paren":sp.open==="["?"tuple":"generic";
            const r=rewriteGroup(src,sp.innerStart,sp.innerEnd,gm);
            if(!r.ok)return {ok:false,text:slice};
            before+=src.slice(at,sp.innerStart)+r.text;
            at=sp.innerEnd;
          }
        }
        before+=src.slice(at,colon.end);
        const [vs,ve]=trimSpan(src,colon.end,me);
        const vr=rewriteType(src,vs,ve);
        if(!vr.ok)return {ok:false,text:slice};
        out+=before+src.slice(colon.end,vs)+vr.text+src.slice(ve,nextStart);
      }else{
        const [ts,te]=trimSpan(src,ms,me);
        if(ts<te){
          const r=rewriteType(src,ts,te);
          if(!r.ok)return {ok:false,text:slice};
          out+=src.slice(ms,ts)+r.text+src.slice(te,nextStart);
        }else{
          out+=src.slice(ms,nextStart);
        }
      }
    }
    return {ok:true,text:out};
  }

  // Mapped type key inside `[K in A | B]` or `[K in A | B as C | D]`
  if(gMode==="tuple"){
    const inTok=spans.find(sp=>sp.kind==="in");
    if(inTok){
      const [vs,ve]=trimSpan(src,inTok.end,end);
      const vr=rewriteType(src,vs,ve);
      if(!vr.ok)return {ok:false,text:slice};
      return {ok:true,text:src.slice(start,vs)+vr.text+src.slice(ve,end)};
    }
  }

  const commas=spans.filter(sp=>sp.kind===",");
  const isParamOrLabeled=commas.length>0||spans.some(sp=>sp.kind===":");
  if(gMode==="paren"&&!isParamOrLabeled){
    const [ts,te]=trimSpan(src,start,end);
    const r=rewriteType(src,ts,te);
    if(!r.ok)return {ok:false,text:slice};
    return {ok:true,text:src.slice(start,ts)+r.text+src.slice(te,end)};
  }
  const segs=[];
  let s=start;
  for(const c of commas){segs.push([s,c.start,c.end]);s=c.end;}
  segs.push([s,end,end]);
  let out="";
  for(const [ms,me,nextStart] of segs){
    const mSpans=spans.filter(sp=>sp.start>=ms&&sp.end<=me);
    if(gMode==="generic"){
      const ext=mSpans.find(sp=>sp.kind==="extends");
      const eq=mSpans.find(sp=>sp.kind==="=");
      if(ext||eq){
        let pts=[ms];
        if(ext)pts.push(ext.start,ext.end);
        if(eq)pts.push(eq.start,eq.end);
        pts.push(me);
        let segOut="";
        for(let p=0;p<pts.length;p+=2){
          const [ps,pe]=trimSpan(src,pts[p],pts[p+1]);
          const r=ps<pe?rewriteType(src,ps,pe):{ok:true,text:""};
          if(!r.ok)return {ok:false,text:slice};
          segOut+=src.slice(pts[p],ps)+r.text+src.slice(pe,p+2<pts.length?pts[p+2]:nextStart);
        }
        out+=segOut;
        continue;
      }
    }
    const hasExt=mSpans.some(sp=>sp.kind==="extends");
    const colon=!hasExt?mSpans.find(sp=>sp.kind===":"):null;
    if(colon&&(gMode==="paren"||gMode==="tuple")){
      const [vs,ve]=trimSpan(src,colon.end,me);
      const vr=rewriteType(src,vs,ve);
      if(!vr.ok)return {ok:false,text:slice};
      out+=src.slice(ms,vs)+vr.text+src.slice(ve,nextStart);
    }else{
      const [ts,te]=trimSpan(src,ms,me);
      const r=ts<te?rewriteType(src,ts,te):{ok:true,text:""};
      if(!r.ok)return {ok:false,text:slice};
      out+=src.slice(ms,ts)+r.text+src.slice(te,nextStart);
    }
  }
  return {ok:true,text:out};
}

export function canonicalTypeDisplay(text){
  if(!text.includes("|"))return text;
  const r=rewriteType(text,0,text.length);
  return r.ok?r.text:text;
}
export function createTypeDisplayCache(){
  const values=new Map();
  return text=>{
    if(!text.includes("|"))return text;
    if(!values.has(text))values.set(text,canonicalTypeDisplay(text));
    return values.get(text);
  };
}

// === MERGED FROM src/adapters/typescript-http.mjs ===
let _ts__typescript_http;
const _tsRequire__typescript_http=createRequire(import.meta.url);
function _loadTs__typescript_http(){if(!_ts__typescript_http)_ts__typescript_http=_tsRequire__typescript_http("typescript");return _ts__typescript_http;}
const ts__typescript_http=new Proxy({},{get(_t,p){const m=_loadTs__typescript_http(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs__typescript_http();},ownKeys(){return Reflect.ownKeys(_loadTs__typescript_http());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs__typescript_http(),p);}});

const methods=new Set(["GET","HEAD","POST","PUT","PATCH","DELETE","OPTIONS","TRACE","CONNECT"]);
const text=n=>n&&ts__typescript_http.isStringLiteralLike(n)?n.text:null;
function propertyName(n) {
  return n&&(ts__typescript_http.isIdentifier(n)||ts__typescript_http.isStringLiteralLike(n))?n.text:null;
}
function requestMethod(args) {
  if(args.length===1)return "GET";
  const options=args[1];
  if(args.length!==2||!options||!ts__typescript_http.isObjectLiteralExpression(options))return null;
  let method="GET";
  for(const prop of options.properties) {
    // An unmodeled spread/computed property can override the HTTP method.
    if(ts__typescript_http.isShorthandPropertyAssignment(prop)&&prop.name.text!=="method")continue;
    if(!ts__typescript_http.isPropertyAssignment(prop)||propertyName(prop.name)===null)return null;
    if(propertyName(prop.name)==="method") {
      const value=text(prop.initializer);
      try {
        const normalized=value===null?null:new Request("http://gs-code.invalid",{method:value}).method;
        method=methods.has(normalized)?normalized:null;
      } catch {method=null;}
    }
  }
  return method;
}
function unwrap(n) {
  while(n&&(ts__typescript_http.isParenthesizedExpression(n)||ts__typescript_http.isAwaitExpression(n)))n=n.expression;
  return n;
}
function primitive(type) {
  if(type.flags&ts__typescript_http.TypeFlags.StringLike)return "string";
  if(type.flags&ts__typescript_http.TypeFlags.NumberLike)return "number";
  if(type.flags&ts__typescript_http.TypeFlags.BooleanLike)return "boolean";
  if(type.flags&ts__typescript_http.TypeFlags.Null)return "null";
  return "unknown";
}
function expectedObject(node,checker,loc) {
  const type=checker.getTypeFromTypeNode(node);
  if(!(type.flags&ts__typescript_http.TypeFlags.Object)||type.isUnionOrIntersection()||
     checker.getIndexInfosOfType(type).length||checker.getSignaturesOfType(type,ts__typescript_http.SignatureKind.Call).length||
     checker.isArrayType(type)||checker.isTupleType(type))return null;
  const fields=[];
  for(const property of checker.getPropertiesOfType(type)) {
    if(!property.declarations?.length||property.getName().startsWith("__@")||
      property.declarations.some(d=>!(ts__typescript_http.isPropertySignature(d)||ts__typescript_http.isPropertyDeclaration(d))))return null;
    const optional=!!(property.flags&ts__typescript_http.SymbolFlags.Optional);
    let value=checker.getTypeOfSymbolAtLocation(property,node);
    if(optional&&value.isUnion()) {
      const possible=value.types.filter(t=>!(t.flags&ts__typescript_http.TypeFlags.Undefined));
      if(possible.length===1)value=possible[0];
    }
    fields.push({name:property.getName(),required:!optional,type:primitive(value)});
  }
  if(!fields.length)return null;
  fields.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  return {fields,evidence:loc(node)};
}
// Gather syntax while the lexical declaration walk already visits every
// node. Candidates contain no checker state and remain valid with reused
// resident ASTs; portable fragments regenerate them during rebinding.
export function createTypeScriptHttpSyntax(){
  return {calls:[],bindings:[],assertions:[]};
}
export function observeTypeScriptHttpSyntax(syntax,n,owner){
  if(ts__typescript_http.isCallExpression(n)&&ts__typescript_http.isIdentifier(n.expression)&&n.expression.text==="fetch")
    syntax.calls.push([n,owner]);
  if(ts__typescript_http.isVariableDeclaration(n)&&ts__typescript_http.isIdentifier(n.name)&&n.initializer&&
    ts__typescript_http.isVariableDeclarationList(n.parent)&&(n.parent.flags&ts__typescript_http.NodeFlags.Const))
    syntax.bindings.push(n);
  if(ts__typescript_http.isAsExpression(n)||ts__typescript_http.isTypeAssertionExpression(n)){
    const json=unwrap(n.expression);
    if(json&&ts__typescript_http.isCallExpression(json)&&ts__typescript_http.isPropertyAccessExpression(json.expression)&&
      json.expression.name.text==="json")syntax.assertions.push([n,json]);
  }
}
export function buildTypeScriptHttp({syntax,loc,checker,program,flow,responsePort,stats}){
  const facts=[],calls=new Map(),bindings=new Map();
  let ports;
  const responseAt=at=>{
    if(responsePort)return responsePort(at);
    ports??=new Map(flow.ports.filter(p=>p.kind==="call-result").map(p=>
      [JSON.stringify([p.file,p.start,p.end]),p]));
    return ports.get(JSON.stringify([at.file,at.start,at.end]));
  };
  const platform=symbol=>symbol?.declarations?.length>0&&
    symbol.declarations.every(d=>program.isSourceFileDefaultLibrary(d.getSourceFile()));
  let bindingQueries=0,fetchCandidates=0,jsonCandidates=0,constCandidates=0;
  for(const index of syntax){
    fetchCandidates+=index.calls.length;jsonCandidates+=index.assertions.length;constCandidates+=index.bindings.length;
    for(const [n,owner] of index.calls){
      if(!platform(checker.getSymbolAtLocation(n.expression)))continue;
      const at=loc(n),address=text(n.arguments[0])||null,method=requestMethod(n.arguments);
      const response=responseAt(at);
      const fact={owner:response?.owner??owner,protocol:"http",role:"consume",address,method,certainty:"candidate",
        detail:"Platform fetch call; deployment, serialization and runtime behavior are not inferred",
        ...at,...(response?{responsePort:response.id}:{})};
      facts.push(fact);calls.set(n,fact);
    }
  }
  // No fetch observation means no possible response shape. In particular,
  // do not query the checker for thousands of unrelated const bindings.
  if(calls.size){
    const assertions=[],receiverNames=new Set();
    for(const index of syntax)for(const [assertion,json] of index.assertions){
      if(!platform(checker.getSymbolAtLocation(json.expression.name)))continue;
      const receiver=unwrap(json.expression.expression);
      assertions.push({assertion,receiver});
      if(receiver&&ts__typescript_http.isIdentifier(receiver))receiverNames.add(receiver.text);
    }
    // A binding with the same checker symbol has the same identifier
    // spelling. Retain the original compiler-file/preorder last binding
    // rule even for erroneous programs with duplicate const declarations.
    if(receiverNames.size)for(const index of syntax)for(const n of index.bindings){
      if(!receiverNames.has(n.name.text))continue;
      bindingQueries++;
      const symbol=checker.getSymbolAtLocation(n.name);
      if(symbol)bindings.set(symbol,unwrap(n.initializer));
    }
    for(const {assertion,receiver} of assertions){
      const source=receiver&&ts__typescript_http.isIdentifier(receiver)?
        bindings.get(checker.getSymbolAtLocation(receiver)):receiver;
      const fact=calls.get(source);
      if(!fact)continue;
      const shapes=fact.responseShapes??={schema:"gs-code/http-shapes-v1",kind:"expected",complete:true,objects:[]};
      const object=expectedObject(assertion.type,checker,loc);
      if(object)shapes.objects.push(object);
      else shapes.complete=false;
    }
  }
  if(stats)Object.assign(stats,{httpFetchCandidates:fetchCandidates,httpJsonCandidates:jsonCandidates,httpConstCandidates:constCandidates,httpBindingQueries:bindingQueries});
  return interfaceFacts(facts,[{protocol:"http",role:"consume",status:"partial"}]);
}

// === MERGED FROM src/adapters/typescript-lexical.mjs ===
// Share immutable, path-independent lexical traversal plans, never
// compiler-owned AST objects, binders, or checker symbols across projects.
let _ts__typescript_lexical;
const _tsRequire__typescript_lexical=createRequire(import.meta.url);
function _loadTs__typescript_lexical(){if(!_ts__typescript_lexical)_ts__typescript_lexical=_tsRequire__typescript_lexical("typescript");return _ts__typescript_lexical;}
const ts__typescript_lexical=new Proxy({},{get(_t,p){const m=_loadTs__typescript_lexical(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs__typescript_lexical();},ownKeys(){return Reflect.ownKeys(_loadTs__typescript_lexical());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs__typescript_lexical(),p);}});

const versions=new WeakMap(),caches=new WeakMap();
export function typeScriptSourceHash(sf){
  const known=versions.get(sf);
  if(known?.text===sf.text)return known.hash;
  const hash=digest(sf.text);versions.set(sf,{text:sf.text,hash});return hash;
}
function syntaxKey(sf){
  return JSON.stringify([ts__typescript_lexical.version,typeScriptSourceHash(sf),sf.text.length,sf.scriptKind,
    sf.languageVersion,sf.languageVariant,sf.impliedNodeFormat,sf.jsDocParsingMode,sf.isDeclarationFile,sf.flags]);
}
export function createTypeScriptLexicalCache(resources){
  const entries=new Map();
  let bytes=0,hits=0,misses=0,evictions=0,builds=0,rejections=0,closed=false;
  function remove(key){
    const old=entries.get(key);
    if(old){entries.delete(key);bytes-=old.bytes;return true;}
    return false;
  }
  const resource=nativeResourceClient(resources,"capture-lexical-plan",target=>{
    while(bytes>target&&entries.size){remove(entries.keys().next().value);evictions++;}
    return bytes;
  },{priority:1});
  const internal={
    get(key){
      if(closed)throw Error("Lexical cache closed");
      return resource.run(()=>{
        const entry=entries.get(key);
        if(!entry){misses++;return undefined;}
        hits++;entries.delete(key);entries.set(key,entry);
        resource.update(bytes);return entry.plan;
      });
    },
    put(key,plan){
      if(closed)throw Error("Lexical cache closed");
      resource.run(()=>{
        remove(key);builds++;
        // Count retained packed integers and a conservative object/key
        // allowance. This is a resource weight, not a V8 heap measurement.
        const weight=plan.words.length*4+key.length*2+256;
        entries.set(key,{plan,bytes:weight});bytes+=weight;
        resource.update(bytes);
      });
    },
    reject(key){
      if(closed)throw Error("Lexical cache closed");
      rejections++;remove(key);resource.update(bytes);
    }
  };
  const api=Object.freeze({
    stats:()=>({entries:entries.size,estimatedBytes:bytes,hits,misses,builds,evictions,rejections}),
    close(){if(!closed){closed=true;entries.clear();bytes=0;resource.close();}}
  });
  caches.set(api,internal);return api;
}
// One packed tree per file. Each retained branch is
// [childOrdinal, kind, pos, end, selected, subtreeWordCount, ...children].
// Branches with no declaration or HTTP syntax candidates do not exist in
// the plan. No absolute path, declaration ID, or compiler object is stored.
export function enumerateTypeScriptLexical(sf,rootId,visit,{declaration,label,cache,stats}){
  const start=performance.now();
  if(cache!==undefined){
    cache=caches.get(cache);
    if(!cache)throw Error("Expected a TypeScript lexical cache");
  }
  const key=cache?syntaxKey(sf):undefined;
  function run(plan,build){
    const declarations=[],ordinals=new Map(),httpSyntax=createTypeScriptHttpSyntax();
    let visited=0,retained=0;
    const words=[];
    function observe(n,owner){
      let selected=false;
      if(declaration(n)){
        const kind=ts__typescript_lexical.SyntaxKind[n.kind],name=label(n),key=JSON.stringify([owner,kind,name]);
        const ordinal=ordinals.get(key)??0;ordinals.set(key,ordinal+1);
        const id="decl:"+digest(JSON.stringify([owner,kind,name,ordinal]));
        declarations.push([n,{id,owner,kind,name,ordinal}]);owner=id;selected=true;
      }
      const before=httpSyntax.calls.length+httpSyntax.bindings.length+httpSyntax.assertions.length;
      observeTypeScriptHttpSyntax(httpSyntax,n,owner);
      if(before!==httpSyntax.calls.length+httpSyntax.bindings.length+httpSyntax.assertions.length)selected=true;
      return {owner,selected};
    }
    function scan(n,owner,index){
      visited++;
      const at=words.length,{owner:next,selected}=observe(n,owner);
      if(build)words.push(index,n.kind,n.pos,n.end,Number(selected),0);
      let i=0;
      ts__typescript_lexical.forEachChild(n,child=>{scan(child,next,i++);});
      if(build){
        if(!selected&&words.length===at+6)words.length=at;
        else{words[at+5]=words.length-at;retained++;}
      }
    }
    if(plan){
      const data=plan.words;
      function bind(n,owner,at){
        visited++;
        if(n.kind!==data[at+1]||n.pos!==data[at+2]||n.end!==data[at+3])throw Error("Lexical plan node mismatch");
        let next=owner;
        if(data[at+4]){
          const observed=observe(n,owner);
          if(!observed.selected)throw Error("Lexical plan selection mismatch");
          next=observed.owner;
        }
        let child=at+6,index=0;const end=at+data[at+5];
        if(child<end)ts__typescript_lexical.forEachChild(n,node=>{
          if(index++===data[child]){
            bind(node,next,child);child+=data[child+5];
            if(child===end)return true;
          }
        });
        if(child!==end)throw Error("Lexical plan child mismatch");
      }
      let at=0,index=0;
      if(data.length)ts__typescript_lexical.forEachChild(sf,n=>{
        if(index++===data[at]){
          bind(n,rootId,at);at+=data[at+5];
          if(at===data.length)return true;
        }
      });
      if(at!==data.length)throw Error("Lexical plan source mismatch");
    }else{
      let index=0;
      ts__typescript_lexical.forEachChild(sf,n=>{scan(n,rootId,index++);});
    }
    return {declarations,httpSyntax,visited,retained,words};
  }
  let prior=cache?.get(key),result;
  if(prior)try{
    result=run(prior,false);
  }catch{
    cache.reject(key);prior=undefined;
    if(stats)stats.lexicalPlanFallbacks++;
  }
  if(!result){
    result=run(undefined,!!cache);
    if(cache){
      // The typed array is private to this cache and never mutated by the
      // traversal. The plan is returned only to this internal extractor.
      cache.put(key,Object.freeze({words:Int32Array.from(result.words),visited:result.visited,retained:result.retained}));
    }
  }
  if(stats){
    stats.lexicalMs+=performance.now()-start;
    stats.lexicalNodesVisited+=result.visited;
    if(prior){stats.lexicalPlanHits++;stats.lexicalNodesAvoided+=prior.visited-result.visited;}
    else stats.lexicalPlanBuilds+=Number(!!cache);
  }
  for(const [n,identity] of result.declarations)visit(n,identity);
  return result.httpSyntax;
}

// === MERGED FROM src/adapters/typescript-cache.mjs ===
// Reuse the compiler's syntax trees within a capture session. The Program,
// module resolution and type checker remain fresh. Semantic fragments and
// empty semantic-diagnostic results share one observed dependency domain.
// Compiler trees belong to one capture owner (which can serve many agent
// sessions). They are not serialized to disk.
let _ts__typescript_cache;
const _tsRequire__typescript_cache=createRequire(import.meta.url);
function _loadTs__typescript_cache(){if(!_ts__typescript_cache)_ts__typescript_cache=_tsRequire__typescript_cache("typescript");return _ts__typescript_cache;}
const ts__typescript_cache=new Proxy({},{get(_t,p){const m=_loadTs__typescript_cache(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs__typescript_cache();},ownKeys(){return Reflect.ownKeys(_loadTs__typescript_cache());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs__typescript_cache(),p);}});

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
    const file=local?current.file:hit?cached.file:ts__typescript_cache.createSourceFile(fileName,text,options,false);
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
  const sourceRead=({name,args})=>name==="ts__typescript_cache.readFile"&&previous.paths.has(path.resolve(args[0]));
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
    if(!project.has(sf)||!ts__typescript_cache.isExternalModule(sf)||sf.moduleAugmentations?.length||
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

// === MERGED FROM src/adapters/typescript-flow.mjs ===
let _ts__typescript_flow;
const _tsRequire__typescript_flow=createRequire(import.meta.url);
function _loadTs__typescript_flow(){if(!_ts__typescript_flow)_ts__typescript_flow=_tsRequire__typescript_flow("typescript");return _ts__typescript_flow;}
const ts__typescript_flow=new Proxy({},{get(_t,p){const m=_loadTs__typescript_flow(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs__typescript_flow();},ownKeys(){return Reflect.ownKeys(_loadTs__typescript_flow());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs__typescript_flow(),p);}});

// The same lexical port-layout rule is used for extraction and durable
// rebinding; no checker or expression traversal is needed for the latter.
function declareLayout(declarations,{port,gap}){
  const storage=[],functions=[];
  for(const [n,owner] of declarations){
    if(ts__typescript_flow.isFunctionLike(n)&&n.body){
      const params=n.parameters.map((p,i)=>{
        const name=p.name.getText(),id=port(owner,"parameter",name,i,p);
        if(ts__typescript_flow.isIdentifier(p.name))storage.push([p,id]);
        if(!ts__typescript_flow.isIdentifier(p.name)||p.dotDotDotToken)
          gap(owner,p,"parameter","Destructuring or rest parameter requires a richer binding model");
        return {id,rest:!!p.dotDotDotToken,destructured:!ts__typescript_flow.isIdentifier(p.name)};
      });
      functions.push([n,{owner,params,returns:port(owner,"return","return","return",n)}]);
    }
    if(ts__typescript_flow.isVariableDeclaration(n)||ts__typescript_flow.isPropertyDeclaration(n)||ts__typescript_flow.isPropertyAssignment(n)){
      const id=port(owner,"storage",n.name.getText(),"storage",n);
      if(ts__typescript_flow.isIdentifier(n.name)||ts__typescript_flow.isStringLiteral(n.name)||ts__typescript_flow.isNumericLiteral(n.name))
        storage.push([n,id]);
      else gap(owner,n,"binding","Computed or destructured storage is not resolved");
    }
  }
  return {storage,functions};
}
export function lexicalTypeScriptLayout(declarations){
  const ids=[];
  const layout=declareLayout(declarations,{port(owner,kind,name,identity){
    const id=flowPortId(owner,kind,identity);ids.push(id);return id;
  },gap(){}});
  return {layout,ids};
}
export function rebindTypeScriptFlowLayout(fragment,loc){
  const ports=new Map(fragment.flow.ports.filter(p=>["parameter","return","storage"].includes(p.kind)).map(p=>[p.id,p]));
  const layout=declareLayout(fragment.declarations,{
    port(owner,kind,name,identity,n){
      const id=flowPortId(owner,kind,identity),p=ports.get(id),at=loc(n);
      if(!p||p.owner!==owner||p.kind!==kind||p.name!==name||p.file!==at.file||p.start!==at.start||p.end!==at.end)
        throw Error("Persisted flow port does not bind");
      ports.delete(id);return id;
    },gap(){}
  });
  if(ports.size)throw Error("Unbound persisted flow port");
  return layout;
}

// A deliberately flow-insensitive candidate analysis based on compiler symbols.
// The extraction is independent of the declaration graph's traversal algorithms.
export function buildTypeScriptFlow({sources,declIds,fileId,loc,checker,fragments,reuse=new Map(),fragmentMode=false}) {
  let flow=createFlowBuilder();
  const declarationPorts=new Map(),functions=new Map(),functionsByOwner=new Map();
  let expressionPorts,visitedFunctions;
  const builders=new Map();
  const at=n=>({...loc(n),contentHash:digest(n.getText(n.getSourceFile()))});
  const site=n=>{const p=loc(n);return [p.file,p.start,p.end];};
  const connect=(from,to,kind,n)=>flow.edge(from,to,kind,loc(n));
  const guard=(guards,to,n)=>guards.forEach(p=>connect(p,to,"control",n));
  const gap=(owner,n,kind,detail)=>flow.boundary(owner,kind,detail,loc(n));
  // Cross-file references use declaration port layouts, whether newly
  // extracted, resident or rebound from a durable semantic fragment.
  for(const sf of sources){
    const fragment=fragments.get(sf);
    if(!reuse.has(sf)){
      flow=createFlowBuilder();builders.set(sf,flow);
      fragment.layout=declareLayout(fragment.declarations,{
        port:(owner,kind,name,identity,n)=>flow.port(owner,kind,name,identity,at(n)),gap});
    }
    for(const [n,id] of fragment.layout.storage)declarationPorts.set(n,id);
    for(const [n,info] of fragment.layout.functions){
      functions.set(n,info);functionsByOwner.set(info.owner,info);
    }
  }
  function portsOfSymbol(symbol) {
    if(symbol&&(symbol.flags&ts__typescript_flow.SymbolFlags.Alias)) {
      try{symbol=checker.getAliasedSymbol(symbol);}catch{return [];}
    }
    return [...new Set((symbol?.declarations??[]).map(d=>declarationPorts.get(d)).filter(Boolean))];
  }
  const symbolPorts=n=>portsOfSymbol(checker.getSymbolAtLocation(n));
  function storageTargets(n,owner) {
    if(ts__typescript_flow.isIdentifier(n))return symbolPorts(n);
    if(ts__typescript_flow.isPropertyAccessExpression(n)) {
      gap(owner,n,"alias","Property storage is a candidate; object identity is not modeled");
      return symbolPorts(n.name);
    }
    gap(owner,n,"binding","Computed or destructured storage target is not modeled");
    return [];
  }
  function read(n,owner,guards=[]) {
    if(!n)return undefined;
    if(expressionPorts.has(n))return expressionPorts.get(n);
    const call=ts__typescript_flow.isCallExpression(n)||ts__typescript_flow.isNewExpression(n);
    const id=flow.port(owner,call?"call-result":"expression",
      ts__typescript_flow.isIdentifier(n)?n.text:ts__typescript_flow.SyntaxKind[n.kind],site(n),at(n));
    expressionPorts.set(n,id);
    const value=child=>connect(read(child,owner,guards),id,"value",n);
    if(ts__typescript_flow.isIdentifier(n)) {
      const ports=symbolPorts(n);
      ports.forEach(p=>connect(p,id,"read",n));
      if(!ports.length)gap(owner,n,"read","Value origin not resolved to a modeled storage or parameter");
    } else if(ts__typescript_flow.isBinaryExpression(n)) {
      const op=n.operatorToken.kind;
      if(op>=ts__typescript_flow.SyntaxKind.FirstAssignment&&op<=ts__typescript_flow.SyntaxKind.LastAssignment) {
        const rhs=read(n.right,owner,guards);
        connect(rhs,id,"value",n);
        if(op!==ts__typescript_flow.SyntaxKind.EqualsToken)value(n.left);
        if(ts__typescript_flow.isPropertyAccessExpression(n.left))value(n.left.expression);
        if(ts__typescript_flow.isElementAccessExpression(n.left)){value(n.left.expression);value(n.left.argumentExpression);}
        const targets=storageTargets(n.left,owner);
        if(!targets.length)gap(owner,n,"write","Assignment storage is unresolved");
        targets.forEach(p=>{connect(id,p,"write",n);guard(guards,p,n);});
      } else {
        value(n.left);value(n.right);
        if([ts__typescript_flow.SyntaxKind.AmpersandAmpersandToken,ts__typescript_flow.SyntaxKind.BarBarToken,ts__typescript_flow.SyntaxKind.QuestionQuestionToken].includes(op))
          connect(read(n.left,owner,guards),id,"control",n);
      }
    } else if(ts__typescript_flow.isTemplateExpression(n)) {
      for(const span of n.templateSpans)value(span.expression);
    } else if(ts__typescript_flow.isArrayLiteralExpression(n)) {
      for(const element of n.elements) {
        if(ts__typescript_flow.isOmittedExpression(element))continue;
        value(element);
        if(ts__typescript_flow.isSpreadElement(element))gap(owner,element,"spread","Array spread element identity is not modeled");
      }
    } else if(ts__typescript_flow.isObjectLiteralExpression(n)) {
      for(const property of n.properties) {
        if(ts__typescript_flow.isPropertyAssignment(property)) {
          const rhs=read(property.initializer,owner,guards);
          connect(rhs,id,"value",property);
          const storage=declarationPorts.get(property);
          if(storage){connect(rhs,storage,"write",property);guard(guards,storage,property);}
          if(ts__typescript_flow.isComputedPropertyName(property.name))value(property.name.expression);
        } else if(ts__typescript_flow.isShorthandPropertyAssignment(property)) {
          const ports=portsOfSymbol(checker.getShorthandAssignmentValueSymbol(property));
          ports.forEach(p=>connect(p,id,"read",property));
          if(!ports.length)gap(owner,property,"read","Shorthand value origin is unresolved");
          if(property.objectAssignmentInitializer)value(property.objectAssignmentInitializer);
        } else if(ts__typescript_flow.isSpreadAssignment(property)) {
          value(property.expression);
          gap(owner,property,"spread","Object spread field identity is not modeled");
        } else gap(owner,property,"member","Object method, accessor or other member is only partially modeled");
      }
      gap(owner,n,"alias","Object construction has candidate aggregate value dependencies, not field-sensitive heap identity");
    } else if(ts__typescript_flow.isConditionalExpression(n)) {
      const condition=read(n.condition,owner,guards);
      connect(condition,id,"control",n);
      for(const branch of [n.whenTrue,n.whenFalse])
        connect(read(branch,owner,[...guards,condition]),id,"value",n);
    } else if(call) {
      const args=(n.arguments??[]).map(a=>read(a,owner,guards));
      const info=ts__typescript_flow.isCallExpression(n)?functions.get(checker.getResolvedSignature(n)?.declaration):undefined;
      const spread=(n.arguments??[]).some(ts__typescript_flow.isSpreadElement);
      const simple=info&&!spread&&!info.params.some(p=>p.rest||p.destructured)&&args.length<=info.params.length;
      if(simple) {
        args.forEach((arg,i)=>connect(arg,info.params[i].id,"argument",n));
        connect(info.returns,id,"result",n);
        // Method dispatch may reach a different implementation.
        if(!ts__typescript_flow.isIdentifier(n.expression))
          gap(owner,n,"dispatch","Call links describe the compiler candidate, not all dynamic targets");
      } else {
        args.forEach(arg=>connect(arg,id,"opaque",n));
        gap(owner,n,"call","Unmodeled call, construction, spread or signature; argument/result relation is opaque");
      }
      if(ts__typescript_flow.isPropertyAccessExpression(n.expression)||ts__typescript_flow.isElementAccessExpression(n.expression))
        connect(read(n.expression.expression,owner,guards),id,"opaque",n);
      if(ts__typescript_flow.isElementAccessExpression(n.expression))
        connect(read(n.expression.argumentExpression,owner,guards),id,"opaque",n);
      guard(guards,id,n);
    } else if(ts__typescript_flow.isPropertyAccessExpression(n)||ts__typescript_flow.isElementAccessExpression(n)) {
      value(n.expression);
      if(ts__typescript_flow.isPropertyAccessExpression(n))symbolPorts(n.name).forEach(p=>connect(p,id,"read",n));
      else value(n.argumentExpression);
      gap(owner,n,"alias","Field/element access has unresolved object identity");
    } else if((ts__typescript_flow.isPrefixUnaryExpression(n)||ts__typescript_flow.isPostfixUnaryExpression(n))&&
      [ts__typescript_flow.SyntaxKind.PlusPlusToken,ts__typescript_flow.SyntaxKind.MinusMinusToken].includes(n.operator)) {
      value(n.operand);
      const targets=storageTargets(n.operand,owner);
      if(!targets.length)gap(owner,n,"write","Update storage is unresolved");
      targets.forEach(p=>{connect(id,p,"write",n);guard(guards,p,n);});
    } else if(ts__typescript_flow.isFunctionLike(n)) {
      walk(n,owner,[]);
      gap(owner,n,"closure","Function value and captured environment are not modeled");
    } else if(ts__typescript_flow.isLiteralExpression(n)||[ts__typescript_flow.SyntaxKind.TrueKeyword,ts__typescript_flow.SyntaxKind.FalseKeyword,
      ts__typescript_flow.SyntaxKind.NullKeyword].includes(n.kind)) {
      // Literal is a source, not a dependency on a name.
    } else {
      ts__typescript_flow.forEachChild(n,c=>{if(ts__typescript_flow.isExpression(c))value(c);});
      if(!(ts__typescript_flow.isParenthesizedExpression(n)||ts__typescript_flow.isAsExpression(n)||ts__typescript_flow.isTypeAssertionExpression(n)||
        ts__typescript_flow.isNonNullExpression(n)||ts__typescript_flow.isPrefixUnaryExpression(n)||ts__typescript_flow.isAwaitExpression(n)))
        gap(owner,n,"expression","Expression semantics only partially modeled: "+ts__typescript_flow.SyntaxKind[n.kind]);
    }
    return id;
  }
  function walk(n,owner,guards=[]) {
    if(!n||ts__typescript_flow.isTypeNode(n)||ts__typescript_flow.isImportDeclaration(n)||ts__typescript_flow.isExportDeclaration(n)||
      ts__typescript_flow.isInterfaceDeclaration(n)||ts__typescript_flow.isTypeAliasDeclaration(n))return;
    if(ts__typescript_flow.isFunctionLike(n)) {
      const f=functions.get(n);
      if(!f||visitedFunctions.has(n))return;
      visitedFunctions.add(n);
      for(let i=0;i<n.parameters.length;i++) {
        const p=n.parameters[i];
        if(p.initializer) {
          connect(read(p.initializer,f.owner),f.params[i].id,"value",p);
          gap(f.owner,p,"default","Default evaluation depends on argument presence");
        }
      }
      if(ts__typescript_flow.isBlock(n.body))walk(n.body,f.owner,[]);
      else connect(read(n.body,f.owner),f.returns,"value",n.body);
      return;
    }
    if(ts__typescript_flow.isVariableDeclaration(n)||ts__typescript_flow.isPropertyDeclaration(n)||ts__typescript_flow.isPropertyAssignment(n)) {
      const target=declarationPorts.get(n);
      if(n.initializer) {
        const rhs=read(n.initializer,owner,guards);
        if(target){connect(rhs,target,"write",n);guard(guards,target,n);}
        else gap(owner,n,"binding","Initializer storage is unresolved");
      }
      return;
    }
    if(ts__typescript_flow.isReturnStatement(n)||ts__typescript_flow.isThrowStatement(n)) {
      const isReturn=ts__typescript_flow.isReturnStatement(n);
      const output=isReturn?functionsByOwner.get(owner)?.returns:
        flow.port(owner,"throw","throw",site(n),at(n));
      if(output){connect(read(n.expression,owner,guards),output,"value",n);guard(guards,output,n);}
      return;
    }
    if(ts__typescript_flow.isIfStatement(n)) {
      const condition=read(n.expression,owner,guards);
      walk(n.thenStatement,owner,[...guards,condition]);
      walk(n.elseStatement,owner,[...guards,condition]);
      return;
    }
    if(ts__typescript_flow.isWhileStatement(n)||ts__typescript_flow.isDoStatement(n)) {
      const condition=read(n.expression,owner,guards);
      gap(owner,n,"control","Loop iterations and reaching definitions are not modeled");
      walk(n.statement,owner,[...guards,condition]);return;
    }
    if(ts__typescript_flow.isForStatement(n)) {
      walk(n.initializer,owner,guards);
      const condition=read(n.condition,owner,guards);
      const loopGuards=condition?[...guards,condition]:guards;
      gap(owner,n,"control","Loop iterations and reaching definitions are not modeled");
      walk(n.statement,owner,loopGuards);read(n.incrementor,owner,loopGuards);return;
    }
    if(ts__typescript_flow.isForOfStatement(n)||ts__typescript_flow.isForInStatement(n)||ts__typescript_flow.isSwitchStatement(n)||ts__typescript_flow.isTryStatement(n))
      gap(owner,n,"control","Complex control flow only partially modeled");
    if(ts__typescript_flow.isExpression(n)){read(n,owner,guards);return;}
    ts__typescript_flow.forEachChild(n,c=>walk(c,owner,guards));
  }
  for(const sf of sources) {
    if(reuse.has(sf))continue;
    const fragment=fragments.get(sf);
    flow=builders.get(sf);builders.delete(sf);
    expressionPorts=new Map();visitedFunctions=new Set();
    gap(fileId(sf),sf,"coverage","Flow-insensitive, context-insensitive candidate graph; heap, runtime dispatch and complete control flow are not modeled");
    ts__typescript_flow.forEachChild(sf,n=>walk(n,fileId(sf),[]));
    // Function expressions inside unmodeled expression shapes still get a body analysis.
    for(const [n,f] of fragment.layout.functions)walk(n,f.owner,[]);
    fragment.flow=flow.finish();
  }
  if(fragmentMode)return;
  const runs=[...fragments.values()].map(f=>f.flow);
  const combineEdges=(a,b)=>{
    // Keep immutable prior evidence and the original observation order.
    const evidence=a.evidence.slice();
    for(const at of b.evidence)
      if(!evidence.some(p=>p.file===at.file&&p.start===at.start&&p.end===at.end))evidence.push(at);
    return {...a,evidence};
  };
  return {schema:"gs-code/flow-v1",
    ports:mergeOrderedRecordRuns(runs.map(f=>f.ports),p=>p.id),
    edges:mergeOrderedRecordRuns(runs.map(f=>f.edges),e=>JSON.stringify([e.from,e.kind,e.to]),combineEdges),
    boundaries:mergeOrderedRecordRuns(runs.map(f=>f.boundaries),b=>JSON.stringify(b),(a)=>a)};
}

// === MERGED FROM src/adapters/typescript-zero-provider.mjs ===
// Zero-dependency native TypeScript/JavaScript static graph provider for GS Code.
// Produces the exact `gs-code/graph-v1` + `gs-code/flow-v1` schema (nodes, edges,
// effects, boundaries, diagnostics, interfaces, flow, fragments) with ZERO external
// npm packages (no `typescript` compiler dependency).

const slash__typescript_zero_provider=p=>p.split(path.sep).join("/");
const cmp__typescript_zero_provider=(a,b)=>a<b?-1:a>b?1:0;
const edgeKey__typescript_zero_provider=e=>JSON.stringify([e.from,e.kind,e.to]);

function stripJsonComments(src){
  let out="",i=0,inStr=false,quote="",esc=false;
  while(i<src.length){
    const ch=src[i],next=src[i+1];
    if(inStr){
      out+=ch;
      if(esc)esc=false;
      else if(ch==="\\")esc=true;
      else if(ch===quote)inStr=false;
      i++;continue;
    }
    if(ch==="\""||ch==="'"){inStr=true;quote=ch;out+=ch;i++;continue;}
    if(ch==="/"&&next==="/"){while(i<src.length&&src[i]!=="\n")i++;continue;}
    if(ch==="/"&&next==="*"){
      i+=2;
      while(i<src.length&&!(src[i]==="*"&&src[i+1]==="/"))i++;
      i+=2;continue;
    }
    out+=ch;i++;
  }
  return out.replace(/,\s*([}\]])/g,"$1");
}

function readTsConfig(configPath,seen=new Set()){
  const abs=path.resolve(configPath);
  if(seen.has(abs))return {compilerOptions:{},files:null,include:null,exclude:null,references:[]};
  seen.add(abs);
  const raw=fs.readFileSync(abs,"utf8");
  const json=JSON.parse(stripJsonComments(raw));
  let base={compilerOptions:{},files:null,include:null,exclude:null,references:[]};
  if(typeof json.extends==="string"){
    const basePath=path.resolve(path.dirname(abs),json.extends.endsWith(".json")?json.extends:json.extends+".json");
    if(fs.existsSync(basePath))base=readTsConfig(basePath,seen);
  }
  return {
    compilerOptions:{...base.compilerOptions,...(json.compilerOptions??{})},
    files:json.files??base.files,
    include:json.include??base.include,
    exclude:json.exclude??base.exclude,
    references:json.references??base.references??[]
  };
}

function globToRegex(pattern){
  let p=slash__typescript_zero_provider(pattern).replace(/^\.\//,"");
  if(!p.includes("*")&&!p.includes("?")&&!/\.(?:ts|tsx|mts|cts|js|mjs|cjs)$/.test(p)){
    p=p.replace(/\/+$/,"")+"/**/*";
  }
  let re="^";
  for(let i=0;i<p.length;i++){
    if(p[i]==="*"&&p[i+1]==="*"){
      if(p[i+2]==="/"){re+="(?:.*/)?";i+=2;}
      else{re+=".*";i++;}
    }else if(p[i]==="*")re+="[^/]*";
    else if(p[i]==="?")re+="[^/]";
    else re+=p[i].replace(/[.+^${}()|[\]\\]/g,"\\$&");
  }
  return new RegExp(re+"$");
}

const TS_EXT_RE=/\.(?:ts|tsx|mts|cts)$/;
const JS_EXT_RE=/\.(?:js|jsx|mjs|cjs)$/;
const DEFAULT_EXCLUDE=new Set(["node_modules",".git","dist","build","out",".next","coverage"]);

function discoverProjectFiles(root,cfg){
  const allowJs=Boolean(cfg.compilerOptions?.allowJs);
  const isDts=f=>f.endsWith(".d.ts")||f.endsWith(".d.mts")||f.endsWith(".d.cts");
  const extOk=f=>!isDts(f)&&(TS_EXT_RE.test(f)||(allowJs&&JS_EXT_RE.test(f)));
  const found=new Set();
  const externalDts=new Set();
  if(Array.isArray(cfg.files)){
    for(const f of cfg.files){
      const abs=path.resolve(root,f);
      if(fs.existsSync(abs)&&fs.statSync(abs).isFile()){
        if(isDts(abs))externalDts.add(abs);
        else found.add(abs);
      }
    }
  }
  const hasExplicitFiles=Array.isArray(cfg.files)&&!Array.isArray(cfg.include);
  if(!hasExplicitFiles){
    const incRes=Array.isArray(cfg.include)?cfg.include.map(globToRegex):[/.*/];
    const excRes=Array.isArray(cfg.exclude)?cfg.exclude.map(globToRegex):[];
    const walk=dir=>{
      let entries;
      try{entries=fs.readdirSync(dir,{withFileTypes:true});}catch{return;}
      for(const e of entries){
        if(DEFAULT_EXCLUDE.has(e.name))continue;
        const full=path.join(dir,e.name);
        const rel=slash__typescript_zero_provider(path.relative(root,full));
        if(excRes.some(r=>r.test(rel)))continue;
        if(e.isDirectory())walk(full);
        else if(e.isFile()&&incRes.some(r=>r.test(rel))){
          if(isDts(e.name))externalDts.add(full);
          else if(extOk(e.name))found.add(full);
        }
      }
    };
    walk(root);
  }
  return {sources:[...found].sort(cmp__typescript_zero_provider),externalDts:[...externalDts].sort(cmp__typescript_zero_provider)};
}

function buildLineStarts(text){
  const starts=[0];
  for(let i=0;i<text.length;i++){
    if(text.charCodeAt(i)===10)starts.push(i+1);
  }
  return starts;
}

function posToLineCol(starts,pos){
  let lo=0,hi=starts.length-1;
  while(lo<=hi){
    const mid=(lo+hi)>>1;
    if(starts[mid]<=pos)lo=mid+1;
    else hi=mid-1;
  }
  const line=Math.max(0,hi);
  return {line:line+1,column:pos-starts[line]+1};
}

// Lightweight zero-dep TS/JS tokenizer preserving exact UTF-16 offsets.
function tokenize(src){
  const toks=[];
  let i=0,n=src.length;
  const isIdStart=c=>(c>=65&&c<=90)||(c>=97&&c<=122)||c===95||c===36;
  const isIdPart=c=>isIdStart(c)||(c>=48&&c<=57);
  while(i<n){
    const c=src.charCodeAt(i);
    if(c===32||c===9||c===10||c===13){i++;continue;}
    if(c===47&&src.charCodeAt(i+1)===47){i+=2;while(i<n&&src.charCodeAt(i)!==10)i++;continue;}
    if(c===47&&src.charCodeAt(i+1)===42){i+=2;while(i+1<n&&!(src.charCodeAt(i)===42&&src.charCodeAt(i+1)===47))i++;i+=2;continue;}
    const start=i;
    if(c===34||c===39||c===96){
      const q=c;i++;
      let val="";
      while(i<n){
        const ch=src.charCodeAt(i);
        if(ch===92){if(i+1<n)val+=src[i+1];i+=2;continue;}
        if(ch===q){i++;break;}
        val+=src[i++];
      }
      toks.push({type:"string",value:val,raw:src.slice(start,i),start,end:i});
      continue;
    }
    if((c>=48&&c<=57)||(c===46&&src.charCodeAt(i+1)>=48&&src.charCodeAt(i+1)<=57)){
      i++;
      while(i<n&&(isIdPart(src.charCodeAt(i))||src.charCodeAt(i)===46))i++;
      toks.push({type:"number",value:src.slice(start,i),start,end:i});
      continue;
    }
    if(isIdStart(c)){
      i++;
      while(i<n&&isIdPart(src.charCodeAt(i)))i++;
      toks.push({type:"id",value:src.slice(start,i),start,end:i});
      continue;
    }
    const three=src.slice(i,i+3);
    if(three==="==="||three==="!=="||three==="..."||three===">>>"||three==="??="||three==="&&="||three==="||="||three==="<<="||three===">>="||three==="**="){
      toks.push({type:"punct",value:three,start,end:i+3});i+=3;continue;
    }
    const two=src.slice(i,i+2);
    if(two==="=>"||two==="=="||two==="!="||two==="<="||two===">="||two==="&&"||two==="||"||two==="??"||two==="++"||two==="--"||two==="+="||two==="-="||two==="*="||two==="/="||two==="%="||two==="|="||two==="&="||two==="^="||two==="<<"||two===">>"||two==="**"||two==="?."){
      toks.push({type:"punct",value:two,start,end:i+2});i+=2;continue;
    }
    toks.push({type:"punct",value:src[i],start,end:i+1});i++;
  }
  return toks;
}

const ASSIGN_OPS=new Set(["=","+=","-=","*=","/=","%=","|=","&=","^=","<<=",">>=","??=","&&=","||=","**="]);
const HTTP_METHODS=new Set(["GET","HEAD","POST","PUT","PATCH","DELETE","OPTIONS","TRACE","CONNECT"]);

function resolveImportSpecifier(fromRel,spec,sourceFileSet){
  if(!spec.startsWith("."))return null;
  const baseDir=path.posix.dirname(fromRel);
  const joined=path.posix.normalize(path.posix.join(baseDir,spec));
  const candidates=[];
  if(/\.(?:js|mjs|cjs)$/.test(joined)){
    const stem=joined.replace(/\.(?:js|mjs|cjs)$/,"");
    candidates.push(stem+".ts",stem+".tsx",stem+".mts",stem+".cts",joined);
  }else if(/\.(?:ts|tsx|mts|cts)$/.test(joined)){
    candidates.push(joined);
  }else{
    candidates.push(
      joined+".ts",joined+".tsx",joined+".mts",joined+".cts",
      joined+"/index.ts",joined+"/index.tsx",joined+"/index.mts",joined+"/index.cts",
      joined+".js",joined+".mjs",joined+"/index.js"
    );
  }
  for(const c of candidates)if(sourceFileSet.has(c))return c;
  return null;
}

function findMatching(toks,idx,openCh,closeCh){
  let depth=0;
  for(let i=idx;i<toks.length;i++){
    if(toks[i].value===openCh)depth++;
    else if(toks[i].value===closeCh){depth--;if(depth===0)return i;}
  }
  return toks.length-1;
}

export function analyzeZeroTypeScript(configPath,options={},context={}){
  const config=path.resolve(configPath);
  const root=path.dirname(config);
  const rel=p=>slash__typescript_zero_provider(path.relative(root,p));
  const cfg=readTsConfig(config);
  const {sources:absFiles,externalDts}=discoverProjectFiles(root,cfg);

  const fileInfos=absFiles.map(absFile=>{
    const relPath=rel(absFile);
    const text=fs.readFileSync(absFile,"utf8");
    return {
      absFile,
      relPath,
      fileId:"file:"+relPath,
      text,
      hash:digest(text),
      lineStarts:buildLineStarts(text),
      toks:tokenize(text)
    };
  });
  const externalInputs=externalDts.map(absFile=>({
    file:rel(absFile),
    kind:"external",
    hash:digest(fs.readFileSync(absFile,"utf8"))
  }));

  const sourceFileSet=new Set(fileInfos.map(f=>f.relPath));
  const fileExports=new Map(); // relPath -> Map(exportName -> declId)
  const fileFragments=new Map(); // relPath -> {nodes, edges, effects, boundaries, declarations, flow}
  const objectProps=new Map(); // varDeclId -> Map(propName -> propDeclId)
  const diagnostics=[];
  const allFlowPorts=[];
  const allFlowEdges=[];
  const allFlowGaps=[];
  const httpCalls=[];

  const locOf=(info,start,end)=>{
    const s=posToLineCol(info.lineStarts,start);
    const e=posToLineCol(info.lineStarts,end);
    return {file:info.relPath,start,end,line:s.line,column:s.column,endLine:e.line,endColumn:e.column};
  };

  // Pass 1: Discover top-level declarations and exports per file.
  for(const info of fileInfos){
    const nodes=new Map();
    const edges=new Map();
    const effects=new Map();
    const boundaries=new Map();
    const declarations=[];
    const ordinals=new Map();
    const localDecls=new Map(); // name -> {id, kind, start, end, bodyStart, bodyEnd, params}
    const exportsMap=new Map();
    const importsList=[]; // {spec, specTok, names:[{imported, local}], targetRel}

    const finish=posToLineCol(info.lineStarts,info.text.length);
    nodes.set(info.fileId,{
      id:info.fileId,kind:"SourceFile",category:"file",name:info.relPath,file:info.relPath,
      start:0,end:info.text.length,line:1,column:1,endLine:finish.line,endColumn:finish.column,
      contentHash:info.hash
    });

    const addEdge=(from,to,kind,at)=>{
      if(!from||!to||(from===to&&kind!=="calls"))return;
      const key=edgeKey__typescript_zero_provider({from,to,kind});
      if(!edges.has(key))edges.set(key,{from,to,kind,certainty:"static-observation",evidence:[]});
      if(at){
        const ev=edges.get(key).evidence;
        if(!ev.some(e=>e.file===at.file&&e.start===at.start))ev.push(at);
      }
    };

    const registerDecl=(owner,kind,category,name,start,end,extra={})=>{
      const key=JSON.stringify([owner,kind,name]);
      const ordinal=ordinals.get(key)??0;
      ordinals.set(key,ordinal+1);
      const id="decl:"+digest(JSON.stringify([owner,kind,name,ordinal]));
      const at=locOf(info,start,end);
      nodes.set(id,{id,owner,kind,category,name,ordinal,...at,contentHash:digest(info.text.slice(start,end))});
      addEdge(owner,id,"contains",at);
      declarations.push({id,owner,kind,category,name,start,end,...extra});
      if(!localDecls.has(name))localDecls.set(name,{id,kind,start,end,...extra});
      return id;
    };

    const toks=info.toks;
    let depth=0;
    for(let i=0;i<toks.length;i++){
      const t=toks[i];
      if(t.value==="{"){depth++;continue;}
      if(t.value==="}"){depth=Math.max(0,depth-1);continue;}
      if(depth!==0)continue;

      const isExported=t.type==="id"&&t.value==="export";
      let j=i;
      if(isExported){
        j++;
        if(toks[j]?.value==="default")j++;
      }

      // import ... from "spec"
      if(t.type==="id"&&t.value==="import"){
        const names=[];
        let k=i+1;
        if(toks[k]?.value==="type")k++;
        if(toks[k]?.value==="{"){
          k++;
          while(k<toks.length&&toks[k].value!=="}"){
            if(toks[k].value==="type"){k++;continue;}
            if(toks[k].type==="id"){
              const imp=toks[k].value;let locName=imp;k++;
              if(toks[k]?.value==="as"&&toks[k+1]?.type==="id"){locName=toks[k+1].value;k+=2;}
              names.push({imported:imp,local:locName});
            }
            if(toks[k]?.value===",")k++;else break;
          }
        }else if(toks[k]?.type==="id"&&toks[k].value!=="from"){
          names.push({imported:"default",local:toks[k].value});
        }
        while(k<toks.length&&toks[k].value!=="from"&&toks[k].value!==";")k++;
        if(toks[k]?.value==="from"&&toks[k+1]?.type==="string"){
          const specTok=toks[k+1];
          const targetRel=resolveImportSpecifier(info.relPath,specTok.value,sourceFileSet);
          importsList.push({spec:specTok.value,specTok,names,targetRel});
        }
        continue;
      }

      // export ... from "spec"
      if(isExported&&(toks[j]?.value==="{"||toks[j]?.value==="*")){
        let k=j;
        while(k<toks.length&&toks[k].value!=="from"&&toks[k].value!==";")k++;
        if(toks[k]?.value==="from"&&toks[k+1]?.type==="string"){
          const specTok=toks[k+1];
          const targetRel=resolveImportSpecifier(info.relPath,specTok.value,sourceFileSet);
          importsList.push({spec:specTok.value,specTok,names:[],targetRel});
        }
        continue;
      }

      // [export] [async] function name(...) { ... }
      let fj=j;
      if(toks[fj]?.value==="async")fj++;
      if(toks[fj]?.type==="id"&&toks[fj].value==="function"&&toks[fj+1]?.type==="id"){
        const name=toks[fj+1].value;
        const start=toks[i].start;
        let k=fj+2;
        if(toks[k]?.value==="<")k=findMatching(toks,k,"<",">")+1;
        const params=[];
        if(toks[k]?.value==="("){
          const pEnd=findMatching(toks,k,"(",")");
          for(let p=k+1;p<pEnd;p++){
            if(toks[p].type==="id"&&(p===k+1||toks[p-1].value===","||toks[p-1].value==="...")){
              params.push({name:toks[p].value,tok:toks[p]});
            }
          }
          k=pEnd+1;
        }
        while(k<toks.length&&toks[k].value!=="{"&&toks[k].value!==";")k++;
        let endIdx=k;
        let bodyStart=null,bodyEnd=null;
        if(toks[k]?.value==="{"){
          endIdx=findMatching(toks,k,"{","}");
          bodyStart=k;bodyEnd=endIdx;
        }
        const id=registerDecl(info.fileId,"FunctionDeclaration","function",name,start,toks[endIdx].end,{bodyStart,bodyEnd,params});
        if(isExported)exportsMap.set(name,id);
        i=endIdx;
        continue;
      }

      // [export] class Name { ... }
      if(toks[j]?.type==="id"&&toks[j].value==="class"&&toks[j+1]?.type==="id"){
        const name=toks[j+1].value;
        let k=j+2;
        while(k<toks.length&&toks[k].value!=="{")k++;
        const endIdx=toks[k]?.value==="{"?findMatching(toks,k,"{","}"):k;
        const id=registerDecl(info.fileId,"ClassDeclaration","type",name,toks[i].start,toks[endIdx].end,{bodyStart:k,bodyEnd:endIdx});
        if(isExported)exportsMap.set(name,id);
        i=endIdx;
        continue;
      }

      // [export] interface / type / enum Name
      if(toks[j]?.type==="id"&&(toks[j].value==="interface"||toks[j].value==="type"||toks[j].value==="enum")&&toks[j+1]?.type==="id"){
        const kw=toks[j].value;
        const name=toks[j+1].value;
        const kind=kw==="interface"?"InterfaceDeclaration":kw==="type"?"TypeAliasDeclaration":"EnumDeclaration";
        let k=j+2;
        if(kw==="type"){
          let b=0,p=0;
          while(k<toks.length){
            if(toks[k].value==="{")b++;
            else if(toks[k].value==="}")b=Math.max(0,b-1);
            else if(toks[k].value==="(")p++;
            else if(toks[k].value===")")p=Math.max(0,p-1);
            else if(toks[k].value===";"&&b===0&&p===0)break;
            k++;
          }
        }else{
          while(k<toks.length&&toks[k].value!=="{")k++;
          if(toks[k]?.value==="{")k=findMatching(toks,k,"{","}");
        }
        const endIdx=Math.min(k,toks.length-1);
        const id=registerDecl(info.fileId,kind,"type",name,toks[i].start,toks[endIdx].end);
        if(isExported)exportsMap.set(name,id);
        i=endIdx;
        continue;
      }

      // [export] const/let/var name = ...
      if(toks[j]?.type==="id"&&(toks[j].value==="const"||toks[j].value==="let"||toks[j].value==="var")&&toks[j+1]?.type==="id"){
        const name=toks[j+1].value;
        let k=j+2;
        let declaredType=null,eqIdx=-1;
        let b=0,p=0,br=0,isArrow=false,arrowBodyStart=null,arrowBodyEnd=null;
        const params=[];
        if(toks[k]?.value===":"&&toks[k+1]?.type==="id"){declaredType=toks[k+1].value;}
        while(k<toks.length){
          const v=toks[k].value;
          if(v==="="&&eqIdx===-1&&b===0&&p===0&&br===0){eqIdx=k;}
          if(v==="=>"&&b===0&&p===0&&br===0){
            isArrow=true;
            if(toks[k+1]?.value==="{"){
              arrowBodyStart=k+1;
              arrowBodyEnd=findMatching(toks,k+1,"{","}");
              k=arrowBodyEnd;
              break;
            }
          }
          if(v==="{")b++;
          else if(v==="}"){if(b===0)break;b--;}
          else if(v==="(")p++;
          else if(v===")")p=Math.max(0,p-1);
          else if(v==="[")br++;
          else if(v==="]")br=Math.max(0,br-1);
          else if(v===";"&&b===0&&p===0&&br===0)break;
          k++;
        }
        const endIdx=Math.min(k,toks.length-1);
        const id=registerDecl(info.fileId,"VariableDeclaration","state",name,toks[i].start,toks[endIdx].end,
          isArrow?{bodyStart:arrowBodyStart,bodyEnd:arrowBodyEnd,params}:{});
        if(isExported)exportsMap.set(name,id);
        // Check scalar literal type annotation mismatch (e.g. `const wrong: number = 'x'`)
        if(declaredType&&eqIdx!==-1&&eqIdx+1<=endIdx){
          const rhs=toks[eqIdx+1];
          const isSingleRhs=(eqIdx+1===endIdx||(eqIdx+2===endIdx&&toks[endIdx].value===";"));
          if(isSingleRhs&&rhs){
            let rhsType=null;
            if(rhs.type==="string")rhsType="string";
            else if(rhs.type==="number")rhsType=rhs.value.endsWith("n")?"bigint":"number";
            else if(rhs.type==="id"&&(rhs.value==="true"||rhs.value==="false"))rhsType="boolean";
            if(rhsType&&["number","string","boolean","bigint"].includes(declaredType)&&rhsType!==declaredType){
              diagnostics.push({
                category:"Error",code:2322,
                message:`Type '${rhsType}' is not assignable to type '${declaredType}'.`,
                ...locOf(info,toks[j+1].start,rhs.end)
              });
            }
          }
        }
        // Record top-level object literal properties as child PropertyAssignment nodes
        if(eqIdx!==-1&&toks[eqIdx+1]?.value==="{"){
          const objEnd=findMatching(toks,eqIdx+1,"{","}");
          const propsMap=new Map();
          let pb=0,pp=0,pbr=0;
          for(let m=eqIdx+2;m<objEnd;m++){
            const mv=toks[m].value;
            if(pb===0&&pp===0&&pbr===0&&toks[m].type==="id"&&toks[m+1]?.value===":"){
              const pname=toks[m].value;
              let pe=m+2;
              let sb=0,sp=0,sbr=0;
              while(pe<objEnd){
                const sv=toks[pe].value;
                if(sv==="{")sb++;else if(sv==="}")sb=Math.max(0,sb-1);
                else if(sv==="(")sp++;else if(sv===")")sp=Math.max(0,sp-1);
                else if(sv==="[")sbr++;else if(sv==="]")sbr=Math.max(0,sbr-1);
                else if(sv===","&&sb===0&&sp===0&&sbr===0)break;
                pe++;
              }
              const propId=registerDecl(id,"PropertyAssignment","state",pname,toks[m].start,toks[Math.max(m,pe-1)].end);
              propsMap.set(pname,propId);
              m=pe;
              continue;
            }
            if(mv==="{")pb++;else if(mv==="}")pb=Math.max(0,pb-1);
            else if(mv==="(")pp++;else if(mv===")")pp=Math.max(0,pp-1);
            else if(mv==="[")pbr++;else if(mv==="]")pbr=Math.max(0,pbr-1);
          }
          if(propsMap.size)objectProps.set(id,propsMap);
        }
        i=endIdx;
        continue;
      }
    }

    fileExports.set(info.relPath,exportsMap);
    fileFragments.set(info.relPath,{info,nodes,edges,effects,boundaries,declarations,localDecls,importsList});
  }

  // Pass 2: Resolve cross-file imports, calls, references, effects, HTTP fetch, and flow ports.
  for(const info of fileInfos){
    const frag=fileFragments.get(info.relPath);
    const {nodes,edges,effects,boundaries,declarations,localDecls,importsList}=frag;
    const importedSymbols=new Map(); // localName -> targetDeclId

    const addEdge=(from,to,kind,at)=>{
      if(!from||!to||(from===to&&kind!=="calls"))return;
      const key=edgeKey__typescript_zero_provider({from,to,kind});
      if(!edges.has(key))edges.set(key,{from,to,kind,certainty:"static-observation",evidence:[]});
      if(at){
        const ev=edges.get(key).evidence;
        if(!ev.some(e=>e.file===at.file&&e.start===at.start))ev.push(at);
      }
    };
    const addEffect=(owner,tok,kind,detail)=>{
      const e={owner,kind,detail,...locOf(info,tok.start,tok.end)};
      effects.set(JSON.stringify(e),e);
    };
    const addBoundary=(owner,tok,kind,detail)=>{
      const b={owner,kind,detail,...locOf(info,tok.start,tok.end)};
      boundaries.set(JSON.stringify(b),b);
    };

    for(const imp of importsList){
      const at=locOf(info,imp.specTok.start,imp.specTok.end);
      if(imp.targetRel){
        addEdge(info.fileId,"file:"+imp.targetRel,"imports",at);
        const targetExports=fileExports.get(imp.targetRel);
        if(targetExports){
          for(const {imported,local} of imp.names){
            const tid=targetExports.get(imported);
            if(tid)importedSymbols.set(local,tid);
          }
        }
      }else{
        addBoundary(info.fileId,imp.specTok,"external","module");
      }
    }

    const resolveName=name=>localDecls.get(name)?.id??importedSymbols.get(name)??null;
    const toks=info.toks;

    const STATIC_GLOBALS=new Set(["Math","Object","Array","Number","String","JSON","console","Promise","Set","Map","BigInt","Buffer","Error","Date","RegExp","Symbol","Reflect","URL","process","fs","path","Intl","WeakMap","WeakSet","Uint8Array","DataView","ArrayBuffer"]);
    const scanRange=(owner,startIdx,endIdx)=>{
      for(let i=startIdx;i<=endIdx&&i<toks.length;i++){
        const t=toks[i];
        if(t.type==="id"&&t.value==="await"){addEffect(owner,t,"await","await expression");continue;}
        if(t.type==="id"&&t.value==="throw"){addEffect(owner,t,"throw","throw statement");continue;}
        if(t.type==="id"&&t.value==="delete"){
          addEffect(owner,t,"delete","delete expression");
          addBoundary(owner,t,"state","property deletion / aliasing not modeled");
          continue;
        }
        if(t.type==="id"&&t.value==="new"){
          addEffect(owner,t,"construct","new expression");
          if(toks[i+1]?.type==="id"){
            const tid=resolveName(toks[i+1].value);
            if(tid)addEdge(owner,tid,"calls",locOf(info,t.start,toks[i+1].end));
          }
          continue;
        }
        if(t.type==="punct"&&ASSIGN_OPS.has(t.value)){
          addEffect(owner,t,"write",t.value);
          if(toks[i-1]?.type==="id"){
            if(toks[i-2]?.value==="."&&toks[i-3]?.type==="id"){
              const objId=resolveName(toks[i-3].value);
              const propId=objId?objectProps.get(objId)?.get(toks[i-1].value):null;
              if(propId){
                addEdge(owner,propId,"writes",locOf(info,toks[i-3].start,toks[i-1].end));
              }else if(objId){
                addEdge(owner,objId,"writes",locOf(info,toks[i-3].start,toks[i-1].end));
              }else{
                addBoundary(owner,t,"state","indirect property write");
              }
            }else{
              const tid=resolveName(toks[i-1].value);
              if(tid)addEdge(owner,tid,"writes",locOf(info,toks[i-1].start,toks[i-1].end));
            }
          }
          continue;
        }
        if(t.type==="punct"&&(t.value==="++"||t.value==="--")){
          addEffect(owner,t,"write","increment/decrement");
          if(toks[i-1]?.type==="id"){
            if(toks[i-2]?.value==="."&&toks[i-3]?.type==="id"){
              const objId=resolveName(toks[i-3].value);
              const propId=objId?objectProps.get(objId)?.get(toks[i-1].value):null;
              if(propId)addEdge(owner,propId,"writes",locOf(info,toks[i-3].start,toks[i-1].end));
              else if(objId)addEdge(owner,objId,"writes",locOf(info,toks[i-3].start,toks[i-1].end));
              else addBoundary(owner,t,"state","indirect property mutation");
            }else{
              const tid=resolveName(toks[i-1].value);
              if(tid)addEdge(owner,tid,"writes",locOf(info,toks[i-1].start,toks[i-1].end));
            }
          }
          continue;
        }
        // Dynamic method dispatch: obj.method(...)
        if(t.value==="."&&toks[i+1]?.type==="id"&&toks[i+2]?.value==="("){
          const recv=toks[i-1];
          if(!(recv?.type==="id"&&STATIC_GLOBALS.has(recv.value))){
            addBoundary(owner,toks[i+1],"dispatch","dynamic method dispatch");
          }
          continue;
        }
        // Property read on module-level object: state.balance
        if(t.value==="."&&toks[i+1]?.type==="id"&&toks[i-1]?.type==="id"){
          const objId=resolveName(toks[i-1].value);
          const propId=objId?objectProps.get(objId)?.get(toks[i+1].value):null;
          if(propId&&propId!==owner)addEdge(owner,propId,"references",locOf(info,toks[i-1].start,toks[i+1].end));
          continue;
        }
        // Call expression: id(...)
        if(t.type==="id"&&toks[i+1]?.value==="("&&toks[i-1]?.value!=="function"&&toks[i-1]?.value!=="."){
          if(t.value==="fetch"&&toks[i+2]?.type==="string"){
            let method="GET";
            const callEnd=findMatching(toks,i+1,"(",")");
            for(let k=i+2;k<callEnd;k++){
              if(toks[k].type==="id"&&toks[k].value==="method"&&toks[k+1]?.value===":"&&toks[k+2]?.type==="string"){
                const m=toks[k+2].value.toUpperCase();
                if(HTTP_METHODS.has(m))method=m;
              }
            }
            httpCalls.push({
              owner,
              method,
              url:toks[i+2].value,
              at:locOf(info,t.start,toks[callEnd].end)
            });
          }
          const tid=resolveName(t.value);
          if(tid)addEdge(owner,tid,"calls",locOf(info,t.start,toks[i+1].end));
          continue;
        }
        // Identifier reference
        if(t.type==="id"&&toks[i-1]?.value!=="."){
          const tid=resolveName(t.value);
          if(tid&&tid!==owner)addEdge(owner,tid,"references",locOf(info,t.start,t.end));
        }
      }
    };

    const flowBuilder=createFlowBuilder();
    for(const decl of declarations){
      if(decl.kind==="FunctionDeclaration"||decl.kind==="VariableDeclaration"){
        if(decl.params?.length){
          for(let pi=0;pi<decl.params.length;pi++){
            const p=decl.params[pi];
            flowBuilder.port(decl.id,"parameter",p.name,pi,locOf(info,p.tok.start,p.tok.end));
          }
        }
        if(decl.kind==="FunctionDeclaration"){
          flowBuilder.port(decl.id,"return","return","return",locOf(info,decl.start,decl.end));
        }
        if(decl.kind==="VariableDeclaration"){
          flowBuilder.port(decl.id,"storage",decl.name,"storage",locOf(info,decl.start,decl.end));
        }
        if(decl.bodyStart!==null&&decl.bodyEnd!==null){
          scanRange(decl.id,decl.bodyStart,decl.bodyEnd);
        }
      }
    }
    const flowBuilt=flowBuilder.finish();
    frag.flow=flowBuilt;
    allFlowPorts.push(...flowBuilt.ports);
    allFlowEdges.push(...flowBuilt.edges);
    allFlowGaps.push(...flowBuilt.boundaries);
  }

  const allNodes=[];
  const allEdges=[];
  const allEffects=[];
  const allBoundaries=[];
  for(const info of fileInfos){
    const f=fileFragments.get(info.relPath);
    f.nodesList=[...f.nodes.keys()].sort(cmp__typescript_zero_provider).map(k=>f.nodes.get(k));
    f.edgesList=[...f.edges.keys()].sort(cmp__typescript_zero_provider).map(k=>f.edges.get(k));
    f.effectsList=[...f.effects.keys()].sort(cmp__typescript_zero_provider).map(k=>f.effects.get(k));
    f.boundariesList=[...f.boundaries.keys()].sort(cmp__typescript_zero_provider).map(k=>f.boundaries.get(k));
    allNodes.push(...f.nodesList);
    allEdges.push(...f.edgesList);
    allEffects.push(...f.effectsList);
    allBoundaries.push(...f.boundariesList);
  }

  const inputs=[...fileInfos.map(f=>({file:f.relPath,kind:"source",hash:f.hash})),...externalInputs].sort((a,b)=>cmp__typescript_zero_provider(a.file,b.file)||cmp__typescript_zero_provider(a.kind,b.kind));
  const configHash=hashObject({options:cfg.compilerOptions??{},references:cfg.references??[]});
  const interfaces=interfaceFacts(httpCalls.map(c=>({
    protocol:"http",role:"consume",owner:c.owner,method:c.method,address:c.url,certainty:"candidate",detail:"fetch HTTP call",...c.at
  })));
  const flow={schema:"gs-code/flow-v1",ports:allFlowPorts.sort((a,b)=>cmp__typescript_zero_provider(a.id,b.id)),edges:allFlowEdges.sort((a,b)=>cmp__typescript_zero_provider(edgeKey__typescript_zero_provider(a),edgeKey__typescript_zero_provider(b))),boundaries:allFlowGaps.sort((a,b)=>cmp__typescript_zero_provider(JSON.stringify(a),JSON.stringify(b)))};

  const common={
    schema:"gs-code/graph-v1",
    compiler:"typescript-zero-dep-v1",
    configHash,
    inputs,
    diagnostics,
    interfaces,
    ...(context.fragmentMode?{fragmentOrder:fileInfos.map(f=>f.relPath)}:{}),
    ...(context.captureSources?{sourceTexts:Object.fromEntries(fileInfos.map(f=>[f.relPath,f.text]))}:{})
  };

  if(context.fragmentMode==="directory"){
    return {
      ...common,
      flow:{schema:"gs-code/flow-v1"},
      fragments:fileInfos.map(info=>{
        const f=fileFragments.get(info.relPath);
        return {
          file:info.relPath,
          records:fragmentRecords({
            nodes:f.nodesList,
            edges:f.edgesList,
            effects:f.effectsList,
            boundaries:f.boundariesList,
            flow:f.flow
          })
        };
      })
    };
  }

  return {
    ...common,
    nodes:allNodes.sort((a,b)=>cmp__typescript_zero_provider(a.id,b.id)),
    edges:allEdges.sort((a,b)=>cmp__typescript_zero_provider(edgeKey__typescript_zero_provider(a),edgeKey__typescript_zero_provider(b))),
    effects:allEffects.sort((a,b)=>cmp__typescript_zero_provider(JSON.stringify(a),JSON.stringify(b))),
    boundaries:allBoundaries.sort((a,b)=>cmp__typescript_zero_provider(JSON.stringify(a),JSON.stringify(b))),
    flow
  };
}

export const typescriptZeroProvider={
  descriptor:{
    id:"typescript",
    version:"4-zero",
    title:"GS Zero-Dependency TypeScript Analyzer",
    tool:"GS Zero-Dependency TypeScript Frontend",
    capabilities:[
      {id:"source-graph",status:"experimental",description:"Zero-dependency lexical declarations, source spans and identities."},
      {id:"imports",status:"experimental",description:"Resolved relative import and export dependencies."},
      {id:"calls",status:"partial",description:"Static lexical call and construction resolution."},
      {id:"effects",status:"partial",description:"Syntactic state writes, await, throw, construction and deletion."},
      {id:"value-flow",status:"partial",description:"Parameter, storage and return ports."},
      {id:"http-client",status:"partial",description:"Platform fetch calls with literal HTTP addresses and methods."}
    ],
    limitations:["Zero-dependency lexical/structural analysis without external TypeScript type checker."]
  },
  analyze:analyzeZeroTypeScript
};

let _ts,_tsChecked=false,_tsAvailable=false;
const _tsRequire=createRequire(import.meta.url);
function _hasTs(){
  if(!_tsChecked){
    _tsChecked=true;
    try{_ts=_tsRequire("typescript");_tsAvailable=true;}catch{_tsAvailable=false;}
  }
  return _tsAvailable;
}
function _loadTs(){if(!_ts)_ts=_tsRequire("typescript");return _ts;}
const _zeroSys={
  readFile:(p)=>{try{return fs.readFileSync(p,"utf8");}catch{return undefined;}},
  fileExists:(p)=>{try{return fs.statSync(p).isFile();}catch{return false;}},
  directoryExists:(p)=>{try{return fs.statSync(p).isDirectory();}catch{return false;}},
  getDirectories:(p)=>{try{return fs.readdirSync(p,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name).sort();}catch{return [];}},
  readDirectory:(p)=>{try{return fs.readdirSync(p).sort();}catch{return [];}},
  realpath:(p)=>{try{return fs.realpathSync(p);}catch{return p;}},
  getCurrentDirectory:()=>process.cwd(),
  getEnvironmentVariable:(k)=>process.env[k]??""
};
const ts=new Proxy({},{get(_t,p){const m=_loadTs(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs();},ownKeys(){return Reflect.ownKeys(_loadTs());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs(),p);}});

const io=["readFile","fileExists","directoryExists","getDirectories","readDirectory",
  "realpath","getCurrentDirectory","getEnvironmentVariable"];
let _persistentReaders;
function getPersistentReaders(){
  if(!_persistentReaders){
    const sys=(process.env.GS_TS_FRONTEND==="zero"||!_hasTs())?_zeroSys:ts.sys;
    _persistentReaders=Object.freeze(Object.fromEntries(io.filter(name=>typeof sys[name]==="function")
      .map(name=>["ts."+name,sys[name]])));
  }
  return _persistentReaders;
}
const edgeKey = e => JSON.stringify([e.from,e.kind,e.to]);

const slash = p => p.split(path.sep).join("/");
const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;

// A retained structure program owns its compiler host. The observation
// closures must not retain an entire preceding analysis or its checker.
function observedSystem(observe){
  const sys={...ts.sys};
  if(observe)for(const name of io)if(typeof ts.sys[name]==="function")
    sys[name]=(...args)=>{
      if(!observe)throw Error("Compiler observation scope closed");
      return observe("ts."+name,args,ts.sys[name]);
    };
  return {sys,close(){observe=undefined;}};
}

function analyze(configPath,options={},context={}) {
  if(process.env.GS_TS_FRONTEND==="zero"||!_hasTs()){
    return analyzeZeroTypeScript(configPath,options,context);
  }
  const config = path.resolve(configPath);
  const root = path.dirname(config);
  const rel = p => slash(path.relative(root, p));
  // Use the public compiler host so the observation log includes both source
  // contents and resolution decisions, not only previously discovered files.
  const observed=observedSystem(context.observe),{sys}=observed;
  const loaded = ts.readConfigFile(config, sys.readFile);
  if (loaded.error) throw new Error(ts.flattenDiagnosticMessageText(loaded.error.messageText, "\n"));
  const parsed = ts.parseJsonConfigFileContent(loaded.config, sys, root, undefined, config);
  if (parsed.errors.length) throw new Error(parsed.errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n")).join("\n"));
  const host=ts.createCompilerHost(parsed.options);
  for(const name of io)if(typeof host[name]==="function"&&typeof sys[name]==="function")
    host[name]=sys[name];
  const saveSyntaxCache=installSyntaxCache(host,parsed,context.incremental);
  const programStart=performance.now();
  let program = ts.createProgram(parsed.fileNames, parsed.options, host,saveSyntaxCache.oldProgram);
  if(saveSyntaxCache.oldProgram){
    if(program.structureIsReused===2)saveSyntaxCache.usedOldProgram=true;
    else{
      // A topology change may still reuse individual old resolutions.
      // Rebuild the resolution domain without oldProgram so historical
      // negative lookups cannot accumulate across unrelated import edits.
      // The host retains the freshly parsed syntax for this capture.
      const attempted=program.structureIsReused;
      saveSyntaxCache.dropInherited();
      program=ts.createProgram(parsed.fileNames,parsed.options,host);
      saveSyntaxCache.counts.compilerProgramFallback=attempted===1?"structure-changed":"structure-not-reusable";
    }
  }
  if(saveSyntaxCache.counts)saveSyntaxCache.counts.compilerProgramMs=Math.round((performance.now()-programStart)*100)/100;
  if(context.incremental?.inherit){
    // The retained Program is deliberately never asked for a type checker.
    // A second official Program reuses its source trees and resolutions
    // for this capture's checking/extraction, and is then discarded.
    const structure=program,started=performance.now();
    program=ts.createProgram(parsed.fileNames,parsed.options,host,structure);
    const before=structure.getSourceFiles(),after=program.getSourceFiles();
    if(program.structureIsReused===2&&before.length===after.length&&before.every((sf,i)=>sf===after[i]))
      saveSyntaxCache.structure=structure;
    Object.assign(saveSyntaxCache.counts,{compilerStructureRetained:!!saveSyntaxCache.structure,
      compilerStructureHandoffMs:Math.round((performance.now()-started)*100)/100});
  }
  const checker = program.getTypeChecker();
  const canonicalType=createTypeDisplayCache();
  const sources = program.getSourceFiles().filter(sf => {
    const p = rel(sf.fileName);
    return !sf.isDeclarationFile && !p.startsWith("../") && !path.isAbsolute(p) && !p.split("/").includes("node_modules");
  });
  const sourceSet = new Set(sources);
  const semantic=context.incremental?planSemanticReuse(program,sources,saveSyntaxCache.previous,{versionOf:saveSyntaxCache.versionOf,relative:rel}):
    {reuse:new Map()};
  const fragments=new Map(),declIds=new Map();
  let nodes,edges,boundaries,effects;
  function activate(fragment){
    ({nodes,edges,boundaries,effects}=fragment);
  }
  function newFragment(source){
    return {source,nodes:new Map(),edges:new Map(),effects:new Map(),boundaries:new Map(),declarations:[]};
  }
  const loc = n => {
    const sf = n.getSourceFile();
    const start = n.getStart(sf);
    const {line, character} = sf.getLineAndCharacterOfPosition(start);
    const end=n.getEnd();
    const finish=sf.getLineAndCharacterOfPosition(end);
    return {file: rel(sf.fileName), start, end, line: line+1, column: character+1,
      endLine:finish.line+1,endColumn:finish.character+1};
  };
  const fileId = sf => "file:" + rel(sf.fileName);
  function edge(from,to,kind,n) {
    if (!from || !to || (from===to && kind!=="calls")) return;
    const key=edgeKey({from,to,kind});
    if (!edges.has(key)) edges.set(key,{from,to,kind,certainty:"static-observation",evidence:[]});
    if (n) {
      const at=loc(n);
      const evidence=edges.get(key).evidence;
      if (!evidence.some(e=>e.file===at.file && e.start===at.start)) evidence.push(at);
    }
  }
  function effect(owner,n,kind,detail) {
    const e={owner,kind,detail,...loc(n)};
    effects.set(JSON.stringify(e),e);
  }
  function boundary(owner,n,kind,detail) {
    const b={owner,kind,detail,...loc(n)};
    boundaries.set(JSON.stringify(b), b);
  }
  function declaration(n) {
    return ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) ||
      ts.isConstructorDeclaration(n) || ts.isGetAccessorDeclaration(n) ||
      ts.isSetAccessorDeclaration(n) || ts.isFunctionExpression(n) ||
      ts.isArrowFunction(n) || ts.isClassDeclaration(n) ||
      ts.isVariableDeclaration(n) || ts.isInterfaceDeclaration(n) ||
      ts.isTypeAliasDeclaration(n) || ts.isEnumDeclaration(n) || ts.isPropertyDeclaration(n) ||
      ts.isPropertyAssignment(n) || ts.isShorthandPropertyAssignment(n) ||
      ts.isPropertySignature(n) || ts.isMethodSignature(n);
  }
  function label(n) {
    if (n.name) return n.name.getText(n.getSourceFile());
    if (ts.isConstructorDeclaration(n)) return "constructor";
    if (n.parent && ts.isVariableDeclaration(n.parent)) return n.parent.name.getText();
    return "<anonymous>";
  }
  // The lexical identity rule is shared by extraction and persistent
  // rebinding. An unchanged file is rebound without querying its types.
  const lexicalStats={lexicalPlanHits:0,lexicalPlanBuilds:0,lexicalPlanFallbacks:0,lexicalNodesVisited:0,lexicalNodesAvoided:0,lexicalMs:0};
  function enumerateDeclarations(sf,visit){
    return enumerateTypeScriptLexical(sf,fileId(sf),visit,{declaration,label,cache:context.lexicalCache,stats:lexicalStats});
  }
  if(semantic.stats?.semanticMode==="persisted-dependency-fragments"){
    try{
      for(const [sf,fragment] of semantic.reuse){
        if(fragment.reference){
          if(context.fragmentMode!=="directory")throw Error("Fragment reference requires directory capture");
          fragment.declarations=[];
          fragment.httpSyntax=enumerateDeclarations(sf,(n,{id})=>fragment.declarations.push([n,id]));
          const {layout,ids}=lexicalTypeScriptLayout(fragment.declarations);
          if(fragmentBindingHash([fileId(sf),...fragment.declarations.map(d=>d[1])],ids)!==fragment.reference.bindingHash)
            throw Error("Persisted lexical binding mismatch");
          fragment.layout=layout;fragment.lexicalIds=ids;
          continue;
        }
        const priorNodes=new Map(fragment.nodes.map(n=>[n.id,n]));
        const file=priorNodes.get(fileId(sf));
        if(file?.contentHash!==typeScriptSourceHash(sf))throw Error("Persisted file content mismatch");
        priorNodes.delete(file.id);fragment.declarations=[];
        fragment.httpSyntax=enumerateDeclarations(sf,(n,identity)=>{
          const old=priorNodes.get(identity.id),at=loc(n);
          if(!old||Object.entries(identity).some(([key,value])=>old[key]!==value)||
            old.file!==at.file||old.start!==at.start||old.end!==at.end)
            throw Error("Persisted declaration does not bind");
          priorNodes.delete(identity.id);fragment.declarations.push([n,identity.id]);
        });
        if(priorNodes.size)throw Error("Unbound persisted declarations");
        fragment.layout=rebindTypeScriptFlowLayout(fragment,loc);
      }
    }catch{
      semantic.reuse.clear();semantic.clean.clear();
      Object.assign(semantic.stats,{semanticMode:"full",reusedSemanticFiles:0,analyzedSemanticFiles:sources.length});
      semantic.stats.semanticReasons.push("persisted-layout-unavailable");
    }
  }
  for (const sf of sources) {
    const prior=semantic.reuse.get(sf);
    if(prior){
      fragments.set(sf,prior);
      for(const [node,id] of prior.declarations)declIds.set(node,id);
      continue;
    }
    const fragment=newFragment(sf);
    fragments.set(sf,fragment);activate(fragment);
    const id=fileId(sf);
    const finish=sf.getLineAndCharacterOfPosition(sf.text.length);
    nodes.set(id,{id,kind:"SourceFile",category:"file",name:rel(sf.fileName),file:rel(sf.fileName),
      start:0,end:sf.text.length,line:1,column:1,endLine:finish.line+1,endColumn:finish.character+1,
      contentHash:typeScriptSourceHash(sf)});
    fragment.httpSyntax=enumerateDeclarations(sf,(n,{id,owner,kind,name,ordinal})=>{
      const at=loc(n);
      declIds.set(n,id);fragment.declarations.push([n,id]);
      let type;
      if(n.name||ts.isFunctionExpression(n)||ts.isArrowFunction(n)){
        type=checker.typeToString(checker.getTypeAtLocation(n.name??n),n,ts.TypeFormatFlags.NoTruncation);
        type=canonicalType(type.replaceAll(slash(root)+"/","./"));
      }
      const category=ts.isFunctionLike(n)?"function":
        ts.isClassDeclaration(n)||ts.isInterfaceDeclaration(n)||ts.isTypeAliasDeclaration(n)||ts.isEnumDeclaration(n)?"type":
        ts.isVariableDeclaration(n)?"state":"member";
      nodes.set(id,{id,owner,kind,category,name,ordinal,...at,contentHash:digest(n.getText(sf)),...(type===undefined?{}:{type})});
      edge(owner,id,"contains",n);
    });
  }
  function targetOfDeclaration(d) {
    if (!d) return undefined;
    if (ts.isSourceFile(d) && sourceSet.has(d)) return fileId(d);
    if (declIds.has(d)) return declIds.get(d);
    // Binding elements and parameters may resolve to their own enclosing declaration.
    // Do not invent a dependency on the whole file for unsupported declaration kinds.
    if (ts.isBindingElement(d)) {
      for (let p=d.parent;p && !ts.isSourceFile(p);p=p.parent) if (declIds.has(p)) return declIds.get(p);
    }
    return undefined;
  }
  function resolveSymbol(s) {
    if (!s) return {ids:[],kind:"unresolved"};
    if (s.flags & ts.SymbolFlags.Alias) {
      try { s=checker.getAliasedSymbol(s); } catch { return {ids:[],kind:"unresolved"}; }
    }
    const declarations=s.declarations ?? [];
    const ids=[...new Set(declarations.map(targetOfDeclaration).filter(Boolean))];
    const kind=declarations.length && declarations.every(d=>!sourceSet.has(d.getSourceFile())) ? "external" : "unresolved";
    return {ids,kind};
  }
  function resolve(n) { return resolveSymbol(checker.getSymbolAtLocation(n)); }
  function use(owner,n,kind,detail) {
    const {ids,kind:unknown}=resolve(n);
    if (ids.length) for (const id of ids) edge(owner,id,kind,n);
    else boundary(owner,n,unknown,detail);
  }
  for (const sf of sources) {
    if(semantic.reuse.has(sf))continue;
    activate(fragments.get(sf));
    function visit(n,owner) {
      owner=declIds.get(n) ?? owner;
      if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier) {
        use(owner,n.moduleSpecifier,"imports","module");
      }
      if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
        const d=checker.getResolvedSignature(n)?.declaration;
        const direct=targetOfDeclaration(d);
        const expr=n.expression;
        if (direct) edge(owner,direct,"calls",n);
        else use(owner,expr,"calls","call target");
        if (ts.isPropertyAccessExpression(expr) || ts.isElementAccessExpression(expr) ||
            expr.kind===ts.SyntaxKind.ImportKeyword || !direct) {
          boundary(owner,n,"dispatch","runtime target may differ or be unknown");
        }
      }
      // These are syntactic effect observations, not a complete effect system.
      if (ts.isAwaitExpression(n)) effect(owner,n,"await","await expression");
      if (ts.isThrowStatement(n)) effect(owner,n,"throw","throw statement");
      if (ts.isNewExpression(n)) effect(owner,n,"construct","new expression");
      if (ts.isDeleteExpression(n)) {
        effect(owner,n,"delete","delete expression");
        boundary(owner,n,"state","property deletion / aliasing not modeled");
      }
      if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
          n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
        const lhs=n.left;
        effect(owner,n,"write",ts.tokenToString(n.operatorToken.kind) ?? "assignment");
        const {ids}=resolve(ts.isPropertyAccessExpression(lhs)?lhs.name:lhs);
        for (const id of ids) edge(owner,id,"writes",lhs);
        if (ts.isPropertyAccessExpression(lhs) || ts.isElementAccessExpression(lhs) || !ts.isIdentifier(lhs))
          boundary(owner,lhs,"state","indirect or destructured write; aliasing not modeled");
      }
      if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) &&
          [ts.SyntaxKind.PlusPlusToken,ts.SyntaxKind.MinusMinusToken].includes(n.operator)) {
        effect(owner,n,"write","increment/decrement");
        const operand=n.operand;
        const {ids}=resolve(ts.isPropertyAccessExpression(operand)?operand.name:operand);
        for (const id of ids) edge(owner,id,"writes",operand);
        if (!ts.isIdentifier(operand)) boundary(owner,operand,"state","indirect write; aliasing not modeled");
      }
      if (ts.isElementAccessExpression(n) && !ts.isStringLiteralLike(n.argumentExpression) && !ts.isNumericLiteral(n.argumentExpression))
        boundary(owner,n,"dispatch","computed property access");
      if (ts.isPropertyAccessExpression(n)) {
        const {ids,kind}=resolve(n.name);
        if (!ids.length) boundary(owner,n,kind,"member access not resolved to a project declaration");
      }
      if ((ts.isForInStatement(n)||ts.isForOfStatement(n)) && !ts.isVariableDeclarationList(n.initializer)) {
        effect(owner,n,"write","loop assignment");
        const target=n.initializer;
        const {ids}=resolve(ts.isPropertyAccessExpression(target)?target.name:target);
        for (const id of ids) edge(owner,id,"writes",target);
        if(!ts.isIdentifier(target)) boundary(owner,target,"state","indirect loop assignment");
      }
      if (ts.isIdentifier(n) && !(n.parent && n.parent.name===n && (declaration(n.parent) || ts.isParameter(n.parent) || ts.isBindingElement(n.parent) || ts.isImportSpecifier(n.parent) || ts.isImportClause(n.parent)))) {
        const s=checker.getSymbolAtLocation(n);
        // Local parameters are not cross-declaration dependencies.
        if (!(s?.declarations?.length && s.declarations.every(ts.isParameter))) {
          const {ids,kind}=resolveSymbol(s);
          if (ids.length) for (const id of ids) edge(owner,id,"references",n);
          else if (s?.declarations?.length && s.declarations.some(d=>sourceSet.has(d.getSourceFile()))) {
            boundary(owner,n,kind,"unsupported project declaration");
          }
        }
      }
      ts.forEachChild(n,child=>visit(child,owner));
    }
    ts.forEachChild(sf,n=>visit(n,fileId(sf)));
  }
  const checked=captureTypeScriptDiagnostics(program,semantic,saveSyntaxCache.previous);
  if(saveSyntaxCache.counts)Object.assign(saveSyntaxCache.counts,checked.stats);
  const diagnostics=checked.diagnostics.map(d=>({
    category:ts.DiagnosticCategory[d.category],code:d.code,
    ...(d.file ? {file:rel(d.file.fileName),start:d.start??0}:{}),
    message:ts.flattenDiagnosticMessageText(d.messageText,"\n")
  })).sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b)));
  const normalizeOption = value => {
    if (typeof value === "string" && path.isAbsolute(value)) return rel(value);
    if (Array.isArray(value)) return value.map(normalizeOption);
    if (value && typeof value === "object") return Object.fromEntries(
      Object.entries(value).filter(([k])=>k!=="configFile").map(([k,v])=>[k,normalizeOption(v)]));
    return value;
  };
  const inputs=program.getSourceFiles().map(sf=>({
    file:rel(sf.fileName),kind:sourceSet.has(sf)?"source":"external",hash:typeScriptSourceHash(sf)
  })).sort((a,b)=>cmp(a.file,b.file));
  const configHash=hashObject({options:normalizeOption(parsed.options),
    references:normalizeOption(parsed.projectReferences??[])});
  const directoryMode=context.fragmentMode==="directory";
  const flow=buildTypeScriptFlow({sources,declIds,fileId,loc,checker,fragments,reuse:semantic.reuse,fragmentMode:directoryMode});
  const syntax=[...fragments.values()].map(f=>f.httpSyntax);
  const httpStart=performance.now();
  let responsePort;
  if(directoryMode&&syntax.some(index=>index.calls.length)){
    const ports=new Map();
    for(const fragment of fragments.values()){
      if(fragment.reference){
        for(const p of fragment.http)ports.set(JSON.stringify([p.file,p.start,p.end]),p);
      }else for(const p of fragment.flow.ports)
        if(p.kind==="call-result")ports.set(JSON.stringify([p.file,p.start,p.end]),p);
    }
    responsePort=at=>ports.get(JSON.stringify([at.file,at.start,at.end]));
  }
  const interfaces=buildTypeScriptHttp({syntax,loc,checker,program,flow,responsePort,stats:saveSyntaxCache.counts});
  if(saveSyntaxCache.counts)saveSyntaxCache.counts.httpExtractionMs=Math.round((performance.now()-httpStart)*100)/100;
  // Finalize each edited fragment once, then merge its ordered records
  // with the unchanged runs. No graph-wide duplicate map is constructed.
  const fields={nodes:n=>n.id,edges:edgeKey,effects:e=>JSON.stringify(e),boundaries:b=>JSON.stringify(b)};
  for(const [sf,fragment] of fragments)if(!semantic.reuse.has(sf))
    for(const field of Object.keys(fields)){
      const records=fragment[field];
      fragment[field]=[...records.keys()].sort(cmp).map(k=>records.get(k));
    }
  function assemble(field){
    return mergeOrderedRecordRuns([...fragments.values()].map(f=>f[field]),fields[field]);
  }
  const common={schema:"gs-code/graph-v1",compiler:ts.version,configHash,inputs,diagnostics,interfaces,
    ...(context.fragmentMode?{fragmentOrder:sources.map(sf=>rel(sf.fileName))}:{}),
    ...(context.captureSources?{sourceTexts:Object.fromEntries(sources.map(sf=>[rel(sf.fileName),sf.text]))}:{})};
  let result;
  if(directoryMode){
    result={...common,flow:{schema:"gs-code/flow-v1"},
      fragments:[...fragments].map(([sf,f])=>({file:rel(sf.fileName),
        ...(f.reference?{reference:f.reference,bindings:{nodes:[fileId(sf),...f.declarations.map(d=>d[1])],ports:f.lexicalIds}}:
          {records:fragmentRecords(f)})}))};
  }else result={...common,nodes:assemble("nodes"),edges:assemble("edges"),effects:assemble("effects"),
    boundaries:assemble("boundaries"),flow};
  if(semantic.state){
    semantic.state.fragments=new Map([...fragments].map(([sf,f])=>[path.resolve(sf.fileName),f]));
    Object.assign(saveSyntaxCache.counts,semantic.stats,lexicalStats,{
      lexicalMs:Math.round(lexicalStats.lexicalMs*100)/100,
      reusedSemanticNodes:[...semantic.reuse.values()].reduce((n,f)=>n+(f.reference?.counts.nodes??f.nodes.length),0),
      reusedSemanticFlowPorts:[...semantic.reuse.values()].reduce((n,f)=>n+(f.reference?.counts["flow.ports"]??f.flow.ports.length),0)
    });
  }
  saveSyntaxCache(program,sources,semantic.state);
  observed.close();
  return result;
}


// Keep only the compiler-owned syntax and lexical indexes, not the
// immutable graph payload. Rebind every reference to the newly committed
// directory. This keeps resident and cross-process capture on one store.
function retainFragmentState(state,access){
  if(!state?.semantic?.complete||!state.semantic.fragments||access.identity!=="fragment")return false;
  const retained=new Map();
  for(const [key,f] of state.semantic.fragments){
    const file=f.reference?.file??f.nodes?.find(n=>n.category==="file")?.file;
    const reference=access.fragment(file);
    const lexicalIds=f.lexicalIds??f.flow?.ports.filter(lexicalPort).map(p=>p.id);
    if(!reference||!lexicalIds||!f.declarations||!f.layout||!f.httpSyntax||
      fragmentBindingHash(["file:"+file,...f.declarations.map(d=>d[1])],lexicalIds)!==reference.bindingHash)return false;
    retained.set(key,{source:f.source,declarations:f.declarations,layout:f.layout,httpSyntax:f.httpSyntax,
      lexicalIds,reference,http:access.httpPorts(file)});
  }
  state.semantic.fragments=retained;
  return true;
}

export const typescriptProvider={
  observedInputs:true,
  get persistentReaders(){return getPersistentReaders();},
  get persistentFiles(){
    const files=["typescript.mjs"]
      .map(file=>new URL(file,import.meta.url).href);
    try{files.push(import.meta.resolve("typescript"));}catch{}
    return files;
  },
  incrementalState:true,fragmentCapture:true,
  exportPersistentState:exportTypeScriptDomain,restorePersistentState:restoreTypeScriptDomain,retainFragmentState,
  descriptor:{
    id:"typescript",version:"4",title:"TypeScript compiler",tool:"TypeScript Compiler API",
    capabilities:[
      {id:"source-graph",status:"experimental",description:"Compiler declarations, source spans, lexical identities and types."},
      {id:"imports",status:"experimental",description:"Compiler-resolved import and export dependencies."},
      {id:"calls",status:"partial",description:"Static signature resolution and explicit runtime dispatch boundaries."},
      {id:"effects",status:"partial",description:"Syntactic state writes, await, throw, construction and deletion."},
      {id:"value-flow",status:"partial",description:"Candidate parameter, storage, result and control dependencies from compiler symbols and expressions."},
      {id:"http-client",status:"partial",description:"Platform fetch calls with literal HTTP addresses and methods."}
    ],
    limitations:["No complete alias or interprocedural effect analysis.","Value-flow is flow-insensitive and context-insensitive; unknown calls and heap identity remain opaque.","Runtime, cross-service, database and UI behavior not proved."]
  },
  analyze
};
