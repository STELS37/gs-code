import { compileNativeCohortTrace, validateNativeProgram, nativeDependencies, compileNative, runNativeProgram } from './native-language.mjs';
import { admissionPath, carriedModuleOwners, partitionNativeModules, compileNativeModules, validateNativeModuleLayout, validateNativeModuleAdmission, renderNativeDeclaration, selectNativeModuleProgram } from './native-source.mjs';
import { nativeGraphSchema } from './native-program-codec.mjs';
import { readFileSync } from 'node:fs';

// Versioned opt-in planner. Programs and storage still use the existing
// native schemas. A cohort is a single expected-revision publication, not
// a module-recursion prohibition: all peer signatures are visible together.

const lex=(a,b)=>a<b?-1:a>b?1:0;
function fail(code,message,details){const e=new Error('GS module cohort: '+message);e.code=code;e.details=details;throw e;}
const oldLayoutSchema='gs-code/native-module-layout-v1';
export const nativeModuleCohortSchema='gs-code/native-module-cohort-v1';
function sorted(input,existing){
  if(!Array.isArray(input)||!input.length)fail('GS_COHORT_INPUT','expected nonempty module declarations');
  const names=new Set(existing);
  for(const m of input){
    if(!m||!admissionPath(m.path)||typeof m.source!=='string'||!Array.isArray(m.dependsOn)||
      Object.keys(m).some(k=>!['path','source','dependsOn'].includes(k)))
      fail('GS_COHORT_INPUT','expected {path,source,dependsOn}');
    if(names.has(m.path))fail('GS_COHORT_DUPLICATE','module path already owned: '+m.path);
    names.add(m.path);
  }
  for(const m of input){
    const deps=new Set();
    for(const path of m.dependsOn){
      if(typeof path!=='string'||!names.has(path))fail('GS_COHORT_UNKNOWN_MODULE','unknown dependency '+path+' in '+m.path,{module:m.path,dependency:path});
      if(path===m.path||deps.has(path))fail('GS_COHORT_INPUT','self or duplicate dependency '+path+' in '+m.path);
      deps.add(path);
    }
  }
  return input.map(m=>({...m,dependsOn:[...m.dependsOn].sort(lex)})).sort((a,b)=>lex(a.path,b.path));
}
// A clean first cohort and a hot subsequent cohort go through the same
// normalization. The immutable prior function vector is always a prefix.
export function prepareNativeModuleCohort(input,{baseline,moduleLayout:prior,anchorProgram,schema=nativeGraphSchema}={}){
  if(!!prior!==!!baseline)fail('GS_COHORT_INPUT','baseline and pinned module layout must be supplied together');
  if(baseline)baseline=validateNativeProgram(baseline);
  const carried=prior?carriedModuleOwners(prior,baseline):[],paths=new Map(carried.map(m=>[m.path,m.declarations]));
  const rows=sorted(input,paths.keys()),parse=compileNativeCohortTrace(rows.map(m=>m.source).join('\n'),{baseline,schema});
  const policy=cohortPolicyAt(prior,anchorProgram??baseline,baseline);
  const priorLength=baseline?.functions.length??0, newFns=parse.program.functions.slice(priorLength),byName=new Map(parse.program.functions.map(f=>[f.name,f]));
  const owners=new Map(carried.flatMap(m=>m.declarations.map(n=>[n,m.path]))),explicit=new Set(),uses=new Map();
  const indexed=partitionNativeModules(rows,parse.declarations);
  for(const m of indexed){
    const names=m.index.declarations.map(d=>d.name);
    if(!names.length)fail('GS_COHORT_EMPTY','module contains no source declarations: '+m.path);
    paths.set(m.path,names);
    for(const n of names){owners.set(n,m.path);explicit.add(n);}
    uses.set(m.path,new Set());
  }
  // Only parser-emitted live helpers are eligible for sharing. A function
  // merely named gs_step_* is not sufficient. Expand a lexical helper when
  // accounting for source-level imports; otherwise implementation sharing
  // would make an identical anonymous expression require a spurious import.
  const generated=new Set(newFns.filter(f=>!explicit.has(f.name)).map(f=>f.name)),helpers=new Map();
  const orderedPaths=[...paths.keys()],ord=new Map(orderedPaths.map((p,i)=>[p,i]));
  // Resolve all newly lowered owners before checking imports. A source can
  // explicitly refer to the true generated name from a different module;
  // that direct reference must not accidentally become its owner or depend
  // on whether its declaration precedes the lexical expander.
  for(const m of indexed)for(const d of m.index.declarations){
    const trace=parse.steps.get(d.name);if(!trace)continue;
    const todo=[d.name],seen=new Set();
    while(todo.length){
      const name=todo.pop();if(seen.has(name))continue;seen.add(name);
      for(const dep of nativeDependencies(byName.get(name)))if(trace.has(dep)){
        if(!owners.has(dep)&&!generated.has(dep))fail('GS_COHORT_PROVENANCE','unknown lowered function '+dep);
        if(!helpers.has(dep))helpers.set(dep,{name:dep,owner:owners.get(dep),introduced:generated.has(dep),usedBy:new Set()});
        helpers.get(dep).usedBy.add(m.path);todo.push(dep);
      }
    }
  }
  for(const h of helpers.values()){
    const owner=executeCohortPolicy(policy,'gsc_owner',{pinned:ord.get(h.owner)??-1,users:[...h.usedBy].map(p=>ord.get(p))});
    if(owner<0||!orderedPaths[owner])fail('GS_COHORT_PROVENANCE','native policy found no owner for '+h.name);
    h.owner=orderedPaths[owner];owners.set(h.name,h.owner);
  }
  const edges=new Map(rows.map(m=>[m.path,[]]));
  for(const m of indexed)for(const d of m.index.declarations){
    const trace=parse.steps.get(d.name)??new Set(),seen=new Set(),todo=[d.name];
    while(todo.length){
      const name=todo.pop();if(seen.has(name))continue;seen.add(name);
      for(const dep of nativeDependencies(byName.get(name))){
        if(trace.has(dep)){
          todo.push(dep);continue;
        }
        const owner=owners.get(dep);
        if(owner===undefined&&generated.has(dep))
          fail('GS_COHORT_PROVENANCE','no parser provenance for '+dep+' reached by '+d.name);
        if(owner!==m.path&&owner!==undefined){
          uses.get(m.path).add(owner);
          edges.get(m.path).push({module:m.path,dependency:owner,caller:d.name,callee:dep});
        }
      }
    }
  }
  for(const m of rows){
    const list=edges.get(m.path);if(!list.length)continue;
    const flags=orderedPaths.map(()=>0);
    for(const p of m.dependsOn)flags[ord.get(p)]=1;
    const bad=executeCohortPolicy(policy,'gsc_first_missing',{used:list.map(e=>ord.get(e.dependency)),allow:flags});
    if(bad>=0){const e=list[bad];fail('GS_COHORT_IMPORT_MISSING',e.module+' must declare dependency '+e.dependency+' ('+e.caller+' calls '+e.callee+')',e);}
  }
  for(const fn of newFns)if(generated.has(fn.name)){
    const owner=owners.get(fn.name);if(owner===undefined)fail('GS_COHORT_PROVENANCE','unowned generated function '+fn.name);
    paths.get(owner).push(fn.name);
  }
  const previousFunctions=baseline?.functions??[], ordered=previousFunctions.slice();
  for(const {path} of rows)for(const n of paths.get(path))ordered.push(byName.get(n));
  const program=validateNativeProgram({schema:parse.program.schema,functions:ordered},baseline?{prior:baseline}:{});
  const moduleLayout={schema:prior?.schema??oldLayoutSchema,semanticHash:program.semanticHash,
    modules:[...paths].map(([path,declarations])=>({path,declarations}))};
  if(prior){
    const before=new Map(carried.flatMap(m=>m.declarations.map(n=>[n,ord.get(m.path)])));
    const after=new Map(moduleLayout.modules.flatMap(m=>m.declarations.map(n=>[n,ord.get(m.path)])));
    const changed=executeCohortPolicy(policy,'gsc_prefix_change',{before:previousFunctions.map(f=>before.get(f.name)),
      after:program.functions.map(f=>after.get(f.name))});
    if(changed>=0)fail('GS_COHORT_OWNER_CHANGE','historical declaration owner changed at '+changed,{index:changed});
  }
  if(prior)validateNativeModuleAdmission(prior,baseline,program,moduleLayout);else validateNativeModuleLayout(moduleLayout,program);
  const plan={schema:nativeModuleCohortSchema,policy:{semanticHash:policy.program.semanticHash,source:policy.source},pathOrder:rows.map(m=>m.path),imports:rows.map(m=>({
    path:m.path,declared:m.dependsOn,observed:[...uses.get(m.path)].sort(lex)})),helpers:[...helpers.values()].map(h=>
    ({...h,usedBy:[...h.usedBy].sort(lex)})),priorHash:baseline?.semanticHash??null,semanticHash:program.semanticHash};
  return {program,moduleLayout,plan};
}
export function publishNativeModuleCohort(store,expectedRevision,input,{expectedRoot}={}){
  const current=store.head();
  if(!current||expectedRevision!==current.revision)fail('GS_NATIVE_STALE_REVISION','expected '+expectedRevision+' but head is '+(current?.revision??'empty'));
  if(expectedRoot!==undefined&&current.root!==expectedRoot)fail('GS_COHORT_BASE_MISMATCH','expected root differs from pinned checkout',{expectedRoot,actual:current.root,revision:expectedRevision});
  const anchor=store.moduleLayoutRevision(expectedRevision);
  const candidate=prepareNativeModuleCohort(input,{baseline:current.program,moduleLayout:store.moduleLayout(expectedRevision),
    anchorProgram:anchor===expectedRevision?current.program:anchor===undefined?undefined:store.checkout(anchor).program});
  const accepted=store.commit(expectedRevision,candidate.program,undefined,{moduleLayout:candidate.moduleLayout});
  return {accepted,plan:{...candidate.plan,priorRevision:expectedRevision,priorRoot:current.root,priorLayoutRevision:anchor}};
}
// An audit compares complete named declarations, not sample evaluations.
// With order-only differences never pretend that an old graph has a new ID.
export function compareNativeCohortGraphs(a,b){
  a=validateNativeProgram(a);b=validateNativeProgram(b);
  if(a.schema===b.schema&&a.semanticHash===b.semanticHash)return {relation:'same-identity',semanticHash:a.semanticHash};
  const left=new Map(a.functions.map(f=>[f.name,f.semanticHash])),right=new Map(b.functions.map(f=>[f.name,f.semanticHash]));
  const different=[...new Set([...left.keys(),...right.keys()])].filter(n=>left.get(n)!==right.get(n)).sort(lex);
  return {relation:!different.length&&a.schema===b.schema?'same-declarations-different-order':'different-declarations-or-schema',
    leftHash:a.semanticHash,rightHash:b.semanticHash,different};
}
// Reproducible clean rebuild of a PINNED owned graph without its source or
// original authoring recipe. Keep declared function order to keep identity,
// including shared lowered steps, and do not invent owners for legacy edits.
export function reconstructNativeCohortSnapshot(layout,input){
  const program=validateNativeProgram(input),owned=carriedModuleOwners(layout,program),byName=new Map(program.functions.map(f=>[f.name,f]));
  const modules=owned.map(m=>({path:m.path,source:m.declarations.map(n=>renderNativeDeclaration(byName.get(n),{
    bindings:program.schema===nativeGraphSchema,inferReturn:false})).join('\n\n')+'\n'}));
  const fresh=compileNativeModules(modules,{schema:program.schema});
  if(fresh.program.semanticHash!==program.semanticHash)fail('GS_COHORT_RECONSTRUCTION','reconstructed program differs from pinned history');
  return {modules,...fresh};
}

// --- merged from src/native-cohort-kernel.mjs (R8) ---
// This adapter interns external coordinates and invokes GS. Decisions about
// helper ownership, missing imports and immutable owner prefixes are made by
// the same verified-identity GS program during bootstrap and resident runs.
export const cohortPolicyPath='selfhost/module-cohort-policy.gs';
export const cohortPolicyHash='70550af04fd3c942de691a1bcb2ef3505e3d33640e78090c71f018a0f76dfa0a';
let seed;
const certified=program=>{
  if(program.semanticHash!==cohortPolicyHash)throw new Error('GS module cohort: pinned GS policy identity differs');
  return program;
};
export function bootstrapNativeModuleCohortPolicy(){
  return seed??=certified(compileNative(readFileSync(new URL('./selfhost/module-cohort-policy.gs',import.meta.url),'utf8'),{schema:nativeGraphSchema}));
}
export function cohortPolicyAt(layout,anchor,current){
  if(!layout?.modules.some(m=>m.path===cohortPolicyPath))return {program:bootstrapNativeModuleCohortPolicy(),source:'bootstrap-projection'};
  return {program:certified(selectNativeModuleProgram(layout,anchor,current,[cohortPolicyPath],{schema:nativeGraphSchema})),source:'pinned-native-store'};
}
export function executeCohortPolicy(policy,fn,args){
  return Number(runNativeProgram(policy.program,fn,args));
}
