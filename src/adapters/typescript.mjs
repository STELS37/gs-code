import {createRequire} from "node:module";
import fs from "node:fs";
import {analyzeZeroTypeScript} from "./typescript-zero-provider.mjs";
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
import path from "node:path";
import {digest,hashObject} from "../snapshot.mjs";
import {buildTypeScriptFlow,rebindTypeScriptFlowLayout,lexicalTypeScriptLayout} from "./typescript-flow.mjs";
import {buildTypeScriptHttp} from "./typescript-http.mjs";
import {enumerateTypeScriptLexical,typeScriptSourceHash} from "./typescript-lexical.mjs";
import {captureTypeScriptDiagnostics} from "./typescript-diagnostics.mjs";
import {performance} from "node:perf_hooks";
import {installSyntaxCache,planSemanticReuse,exportTypeScriptDomain,restoreTypeScriptDomain} from "./typescript-cache.mjs";
import {mergeOrderedRecordRuns} from "../ordered-records.mjs";
import {createTypeDisplayCache} from "./typescript-types.mjs";
import {fragmentRecords,fragmentBindingHash,lexicalPort} from "../fragment-snapshot.mjs";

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
    const files=["typescript.mjs","typescript-cache.mjs","typescript-flow.mjs","typescript-http.mjs","typescript-diagnostics.mjs","typescript-types.mjs","typescript-fragments.mjs","typescript-lexical.mjs"]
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
