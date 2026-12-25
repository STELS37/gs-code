import path from "node:path";
import { machineTargets } from './native-machine-control-codegen.mjs';
import { nativeKnowledgeSchema, nativeTheoremSchema, sparseTheoremRow } from './native-knowledge.mjs';
import { linearRefutationSchema } from './native-condition-opt.mjs';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, lstatSync, openSync, closeSync, fstatSync, readFileSync, writeFileSync, linkSync, unlinkSync, readdirSync, constants, renameSync } from 'node:fs';
import { createRequire } from 'node:module';
import { selfhostModules } from './selfhost/modules.mjs';
import { nativeResourceClient } from './native-resources.mjs';

// Local, disposable authenticated memo of definitive verifier results.
// This is not a portable proof certificate and is never read from a project database.

const require=createRequire(import.meta.url);
const hash=/^[a-f0-9]{64}$/;
const reusable=new Set(["proven","failed","unreachable"]);
const MAX_RESULT_BYTES=64*1024;
const MAX_CACHE_BYTES=8*1024*1024;
const MAX_ENTRIES=4096;
function privateFile(file){
  const fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0));
  try{
    const s=fstatSync(fd);
    if(!s.isFile()||(process.getuid&&(s.uid!==process.getuid()||(s.mode&0o077)!==0)))
      throw new Error("Proof cache key must be a private local file");
    const key=readFileSync(fd);
    if(key.length!==32)throw new Error("Invalid proof cache key");
    return key;
  }finally{closeSync(fd);}
}
function localKey(dir){
  const file=path.join(dir,"key");
  try{return privateFile(file);}catch(e){if(e.code!=="ENOENT")throw e;}
  const temporary=path.join(dir,"key-"+randomBytes(12).toString("hex"));
  try{
    writeFileSync(temporary,randomBytes(32),{flag:"wx",mode:0o600});
    try{linkSync(temporary,file);}catch(e){if(e.code!=="EEXIST")throw e;}
  }finally{try{unlinkSync(temporary);}catch(e){if(e.code!=="ENOENT")throw e;}}
  return privateFile(file);
}

const toolchains=new Map();
function fingerprint(solver){
  if(toolchains.has(solver))return toolchains.get(solver);
  const digest=createHash("sha256");
  const add=(label,data)=>{digest.update(JSON.stringify([label,data.length]));digest.update(data);};
  const sourceFiles=["native-language.mjs","native-expression-graph.mjs","native-program-codec.mjs","native-lexer.mjs","native-syntax.mjs","native-semantics.mjs","native-parser.mjs","native-append.mjs","native-values.mjs","native-proof.mjs","native-verification-economy.mjs","native-computation.mjs","native-linear.mjs","native-polynomial.mjs","native-recurrence.mjs","native-recurrence-state.mjs","native-recurrence-event.mjs","native-recurrence-cycle.mjs","native-recurrence-scaled.mjs","native-quadratic.mjs","native-difference.mjs","native-linear-certificate.mjs","native-proof-cache.mjs","native-memo.mjs","native-work.mjs","native-knowledge.mjs","native-theorem-pattern.mjs","native-theorem-canonical.mjs","native-state.mjs","snapshot.mjs","selfhost/modules.mjs"];
  if(solver==="machine")sourceFiles.push("native-machine-domain.mjs","native-machine-verify.mjs","native-machine-values.mjs","native-machine-thumb-verify.mjs","native-machine-memory.mjs","native-machine-targets.mjs","native-machine-riscv-verify.mjs","native-machine-control.mjs","native-machine-control-verify.mjs","native-machine-quotient.mjs","native-machine-observation.mjs");
  for(const name of sourceFiles)add(name,readFileSync(new URL(name,import.meta.url)));
  // A registered bootstrap target may not yet be materialized. The
  // toolchain fingerprint distinguishes absence from every published seed,
  // without treating the future artifact as a verified dependency.
  for(const {output:name} of selfhostModules){
    let bytes;
    try{bytes=readFileSync(new URL(name,import.meta.url));}
    catch(error){if(error.code!=="ENOENT")throw error;add("seed-absent:"+name,Buffer.alloc(0));continue;}
    add("seed-present:"+name,bytes);
  }
  // Bind to actual installed solver JavaScript and WebAssembly bytes, not just
  // a version string that might stay the same after a patched installation.
  let build=null;
  if(solver==="z3"){
    try{build=path.dirname(require.resolve("z3-solver"));}
    catch(e){if(e?.code!=="MODULE_NOT_FOUND")throw e;add("z3-absent",Buffer.alloc(0));}
  }
  function walk(dir){
    for(const e of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
      const file=path.join(dir,e.name);
      if(e.isDirectory())walk(file);
      else if(e.isFile()&&/\.(?:js|wasm)$/.test(e.name))add(path.relative(build,file),readFileSync(file));
    }
  }
  if(build)walk(build);
  add("solver-mode",Buffer.from(solver));
  add("runtime",Buffer.from(JSON.stringify({node:process.versions.node,v8:process.versions.v8,platform:process.platform,arch:process.arch})));
  const toolchain=digest.digest("hex");toolchains.set(solver,toolchain);
  return toolchain;
}
function signature(key,namespace,proofHash,body){
  return createHmac("sha256",key).update(JSON.stringify([namespace,proofHash,body])).digest("hex");
}
function validResult(result){
  if(!result||!Number.isSafeInteger(result.postconditions)||result.postconditions<0)return false;
  if(!reusable.has(result.status)&&!(result.status==="unchecked"&&result.postconditions===0&&result.callSafety==="proven"))return false;
  if(result.status==="failed")return !!result.counterexample&&typeof result.counterexample.arguments==="object"&&Array.isArray(result.counterexample.failedPostconditions);
  return result.counterexample===undefined;
}
export function openNativeProofCache(directory,{solver="native",resources}={}){
  if(typeof directory!=="string"||!directory)throw new Error("Expected local proof cache directory");
  if(solver==="auto")solver="native";
  if(!["native","z3","machine"].includes(solver))throw new Error("Unknown proof cache backend "+solver);
  const dir=path.resolve(directory);
  mkdirSync(dir,{recursive:true,mode:0o700});
  const info=lstatSync(dir);
  if(!info.isDirectory()||info.isSymbolicLink()||
    (process.getuid&&(info.uid!==process.getuid()||(info.mode&0o077)!==0)))
    throw new Error("Proof cache directory must be private and locally owned");
  const key=localKey(dir),namespace=fingerprint(solver);
  const memo=openNativeMemo(dir,{maxEntries:MAX_ENTRIES,maxBytes:MAX_CACHE_BYTES,maxValueBytes:MAX_RESULT_BYTES,resources});
  function readValue(proofHash,validate,options){
    if(typeof proofHash!=="string"||!hash.test(proofHash))throw new Error("Invalid proof cache identity");
    const row=memo.read(namespace,proofHash,options);
    if(row.status!=="hit")return row;
    if(!timingSafeEqual(Buffer.from(row.tag,"hex"),Buffer.from(signature(key,namespace,proofHash,row.body),"hex")))
      return {status:"invalid"};
    try{const result=JSON.parse(row.body);return validate(result)?{status:"hit",result}:{status:"invalid"};}
    catch{return {status:"invalid"};}
  }
  function prepareValues(entries,validate){
    const prepared=[];
    for(const [proofHash,result] of entries){
      if(typeof proofHash!=="string"||!hash.test(proofHash)||!validate(result))continue;
      const body=JSON.stringify(result);
      if(Buffer.byteLength(body)>MAX_RESULT_BYTES)continue;
      prepared.push({namespace,key:proofHash,body,tag:signature(key,namespace,proofHash,body)});
    }
    return prepared;
  }
  const writeValues=(entries,validate)=>memo.write(prepareValues(entries,validate));
  const relationKey=(kind,id)=>createHash("sha256").update(JSON.stringify(["gs-code/relation-evidence-v1",kind,id])).digest("hex");
  // One authenticated family row per exact executable semantics. Facts
  // are conjunction atoms with independently established nonempty domain
  // and body call safety; they are not a whole-function success report.
  const propertyKey=id=>relationKey("contract-properties",id);
  const validProperties=r=>r?.schema==="gs-code/contract-property-facts-v1"&&
    Array.isArray(r.facts)&&r.facts.length>0&&r.facts.length<=512&&
    r.facts.every(id=>typeof id==="string"&&hash.test(id))&&new Set(r.facts).size===r.facts.length;
  function validRelation(kind,result){
    const statuses=kind==="goal"?["proven","failed","unreachable"]:
      kind==="behavior"?["preserved","changed","unreachable"]:[];
    if(!result||typeof result!=="object"||Array.isArray(result)||!statuses.includes(result.status))return false;
    const witness=result.status==="failed"||result.status==="changed";
    return witness?!!result.arguments&&typeof result.arguments==="object"&&!Array.isArray(result.arguments):
      result.arguments===undefined;
  }
  const validKnowledge=r=>r?.schema===nativeKnowledgeSchema&&(r.status==="unsat"?
    r.certificate?.schema===linearRefutationSchema&&Array.isArray(r.certificate.branches):
    r.status==="sat"&&Array.isArray(r.witness)&&r.witness.every(v=>typeof v==="string"||typeof v==="boolean"));
  const knowledgeKey=id=>createHash("sha256").update(JSON.stringify([nativeKnowledgeSchema,id])).digest("hex");
  const validTheorem=r=>r?.schema===nativeTheoremSchema&&typeof r.reference==="string"&&hash.test(r.reference)&&
    (r.references===undefined||Array.isArray(r.references)&&r.references.length<=6&&
      r.references.every(id=>typeof id==="string"&&hash.test(id))&&r.references[0]===r.reference);
  // Factoring an odd residue class into an interval can replace a
  // source decision with two simpler comparisons. Authenticate the
  // transformed graph's extent using its actual observation accounting,
  // not the old assumption that every optimization only removes nodes.
  const natural=n=>Number.isSafeInteger(n)&&n>=0;
  function validMachineControl(r){
    const c=r.control;
    if(!c||!natural(c.decisions)||!natural(c.leaves)||!c.leaves||
      !natural(c.maxPathInstructions)||!c.maxPathInstructions||c.maxPathInstructions>r.instructions||
      !natural(c.sourceDecisions)||!natural(c.sourceLeaves)||c.sourceLeaves<c.leaves)return false;
    if(c.sharedObservations===undefined)
      return c.observationInstructions===undefined&&c.reusedGuardComputations===undefined&&c.decisions<=c.sourceDecisions;
    const n=c.sharedObservations,i=c.observationInstructions,s=c.reusedGuardComputations,
      g=c.guardObservations??n,a=c.arithmeticObservations??0,l=c.observedLeaves??0,u=c.leafObservationUses??0;
    return natural(n)&&n>0&&n<=machineTargets[r.target].arguments.length&&natural(i)&&i>=n&&i<r.instructions&&natural(c.deferredObservations??0)&&(c.deferredObservations??0)<=n&&
      natural(g)&&natural(a)&&g+a===n&&natural(l)&&l<=c.leaves&&natural(u)&&u>=l&&u<=l*n&&
      natural(c.unusedArithmeticObservations??0)&&(c.unusedArithmeticObservations??0)<=a&&
      natural(s)&&s>=g&&s<=c.sourceDecisions-g&&c.decisions<=c.sourceDecisions+g+s;
  }
  const validMachine=r=>r?.status==="verified"&&Object.hasOwn(machineTargets,r.target)&&["integer-polynomial-congruence-and-conservative-exact-range-v1","conditional-dag-and-integer-polynomial-refinement-v1"].includes(r.proof)&&
    hash.test(r.functionHash??"")&&hash.test(r.codeHash??"")&&[32,64].includes(r.width)&&["signed","unsigned"].includes(r.interpretation)&&
    Number.isSafeInteger(r.instructions)&&r.instructions>0&&Number.isSafeInteger(r.bytes)&&r.bytes>0&&
    Number.isSafeInteger(r.stackBytes)&&r.stackBytes>=0&&r.stackBytes<=machineTargets[r.target].maxStackBytes&&r.stackBytes%machineTargets[r.target].stackAlignment===0&&
    Number.isSafeInteger(r.stackReads)&&r.stackReads>=0&&Number.isSafeInteger(r.stackWrites)&&r.stackWrites>=0&&
    (r.proof==="integer-polynomial-congruence-and-conservative-exact-range-v1"?r.control===undefined:validMachineControl(r))&&
    Array.isArray(r.range)&&r.range.length===2&&r.range.every(v=>typeof v==="string"&&/^-?\d+$/.test(v))&&r.domain&&typeof r.domain==="object";
  return {
    namespace,
    readMachine(id,options){return readValue(relationKey("machine",id),validMachine,options);},
    writeMachine(id,result){return writeValues([[relationKey("machine",id),result]],validMachine);},
    readKnowledge(id,options){return readValue(knowledgeKey(id),validKnowledge,options);},
    readTheorem(id,options){return readValue(id,validTheorem,options);},
    writeKnowledge(entries,references){
      const values=prepareValues([...entries].map(([id,value])=>[knowledgeKey(id),value]),validKnowledge);
      if(references===undefined)return memo.write(values);
      // Writers already hold the common publication claim. Preserve a
      // bounded set of alternative derivations for a shared row anchor.
      const aliases=prepareValues([...references].map(([id,reference])=>{
        const old=readValue(id,validTheorem,{fresh:true}).result;
        const current=Array.isArray(reference)?reference:[reference];
        const ids=[...new Set([...current,...(old?.references??(old?[old.reference]:[]))])].slice(0,6);
        return [id,{schema:nativeTheoremSchema,reference:ids[0],references:ids}];
      }),validTheorem);
      memo.write([...values,...aliases]);
      return {writes:values.length,theorems:aliases.length};
    },
    group:(key,kind)=>nativeMemoGroup(namespace,kind===undefined?key:relationKey(kind,key)),
    refreshGroup:group=>memo.refreshGroup(group),
    beginRead:()=>memo.beginRead(),
    endRead:()=>memo.endRead(),
    read:(proofHash,options)=>readValue(proofHash,validResult,options),
    write:entries=>writeValues(entries,validResult),
    readProperties(id,options){return readValue(propertyKey(id),validProperties,options);},
    writeProperties(entries){
      // Called under the existing publication claim. Union facts of the
      // same executable identity instead of retaining a row per clause.
      const changed=[];
      for(const [id,facts] of entries){
        const key=propertyKey(id),old=readValue(key,validProperties,{fresh:true}).result;
        const merged=[...new Set([...facts,...(old?.facts??[])])].slice(0,512).sort();
        if(merged.length&&JSON.stringify(merged)!==JSON.stringify(old?.facts))
          changed.push([key,{schema:"gs-code/contract-property-facts-v1",facts:merged}]);
      }
      return writeValues(changed,validProperties);
    },
    readRelation(kind,id,options){return readValue(relationKey(kind,id),r=>validRelation(kind,r),options);},
    writeRelations(kind,entries){return writeValues([...entries].map(([id,result])=>[relationKey(kind,id),result]),r=>validRelation(kind,r));},
    stats:()=>memo.stats(),
    close:()=>memo.close()
  };
}

// --- Merged from src/native-proof-cache.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Canonical weighted incidence forests. Integer columns and inequality
// rows are differently colored vertices; nonzero coefficients label edges.
// A tree has a canonical center and a rooted, sorted subtree encoding.
// Bounds deliberately do not participate in this retrieval identity.
// A matched key supplies a direct transport, never a proof of sufficiency.
const schema="gs-code/theorem-canonical-tree-v1";
const cmp=(a,b)=>a<b?-1:a>b?1:0;

function canonicalTree(vertices,tick){
  const degree=new Map(vertices.map(v=>[v,v.edges.length]));
  let layer=vertices.filter(v=>v.edges.length<=1),remaining=vertices.length;
  while(remaining>2){
    remaining-=layer.length;
    const next=[];
    for(const v of layer){
      tick();
      degree.set(v,0);
      for(const [other] of v.edges){
        const d=degree.get(other)-1;degree.set(other,d);
        if(d===1)next.push(other);
      }
    }
    layer=next;
    if(!layer.length)return;
  }
  // The two centers of a bipartite tree have different colors.
  const root=layer.find(v=>v.kind==="r")??layer[0];
  if(!root)return;
  const order=[root],parents=new Map([[root,null]]),children=new Map();
  for(let i=0;i<order.length;i++){
    const v=order[i],out=[];
    for(const [other,label] of v.edges){
      tick();
      if(other===parents.get(v))continue;
      if(parents.has(other))throw new Error("Non-tree incidence component");
      parents.set(other,v);order.push(other);out.push({vertex:other,label});
    }
    children.set(v,out);
  }
  const codes=new Map();
  for(let i=order.length-1;i>=0;i--){
    const v=order[i],out=children.get(v);
    for(const edge of out)edge.code=edge.label+":"+codes.get(edge.vertex);
    out.sort((a,b)=>cmp(a.code,b.code));
    const length=3+out.reduce((n,e)=>n+e.code.length+1,0);
    tick(1+Math.ceil(length/64));
    if(length>65536)throw new Error("Canonical theorem tree too large");
    codes.set(v,v.kind+"("+out.map(e=>e.code).join(",")+")");
  }
  const rows=[],columns=[],stack=[root];
  while(stack.length){
    tick();
    const v=stack.pop();
    (v.kind==="r"?rows:columns).push(v.id);
    const out=children.get(v);
    for(let i=out.length-1;i>=0;i--)stack.push(out[i].vertex);
  }
  const key=createHash("sha256").update(schema).update("\0").update(codes.get(root)).digest("hex");
  return {key,rows,columns};
}

// entries: [original row index, sparse coefficient pairs]. Independent
// components are kept separate, so unrelated rows do not perturb a key.
// Cyclic components fall back to the general incidence matcher.
export function canonicalNativeComponents(entries,tick){
  const rows=[],columns=new Map(),vertices=[];
  for(const [id,pairs] of entries){
    tick(1+pairs.length);
    const row={kind:"r",id,edges:[]};rows.push(row);vertices.push(row);
    for(const [column,label] of pairs){
      let v=columns.get(column);
      if(!v){v={kind:"v",id:column,edges:[]};columns.set(column,v);vertices.push(v);}
      row.edges.push([v,label]);v.edges.push([row,label]);
    }
    if(vertices.length>1024)throw new Error("Canonical theorem graph too large");
  }
  const seen=new Set(),result=[];
  for(const row of rows){
    if(seen.has(row))continue;
    const component=[row];seen.add(row);
    let edges=0;
    for(let i=0;i<component.length;i++){
      const v=component[i];tick(1+v.edges.length);edges+=v.edges.length;
      for(const [other] of v.edges)if(!seen.has(other)){seen.add(other);component.push(other);}
    }
    if(edges!==2*(component.length-1))continue;
    const canonical=canonicalTree(component,tick);
    if(canonical)result.push(canonical);
  }
  return result;
}
export function canonicalNativeCore(inputs,tick){
  try{
    const entries=inputs.map(([id,signature])=>[id,sparseTheoremRow(signature)]);
    const components=canonicalNativeComponents(entries,tick);
    if(components.length===1&&components[0].rows.length===inputs.length)return components[0];
  }catch{}
}
export function canonicalNativeBranch(best,tick){
  try{return canonicalNativeComponents([...best].map(([signature,id])=>[id,sparseTheoremRow(signature)]),tick);}
  catch{return [];}
}
// Canonical traversal supplies the map in linear time, including pivot
// columns. Metadata can be absent or malformed; the caller still uses
// the ordinary independent checker for the transported derivation.
export function canonicalNativeEmbedding(source,target,tick){
  if(source?.key!==target.key||!Array.isArray(source.rows)||!Array.isArray(source.columns)||
    source.rows.length!==target.rows.length||source.columns.length!==target.columns.length)return;
  tick(source.rows.length+source.columns.length+1);
  const inputs=new Map(),columns=new Map();
  for(let i=0;i<source.rows.length;i++){
    const id=source.rows[i];
    if(!Number.isSafeInteger(id)||id<0||inputs.has(id))return;
    inputs.set(id,target.rows[i]);
  }
  for(let i=0;i<source.columns.length;i++){
    const id=source.columns[i];
    if(!Number.isSafeInteger(id)||id<0||columns.has(id))return;
    columns.set(id,target.columns[i]);
  }
  return {inputs,columns};
}

// --- Merged from src/native-proof-cache.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Bounded, disposable semantic memo. Independent fixed-size shards permit
// atomic replacement without a database, lock service, or growing history.
// Cache loss (including a concurrent replacement) is a miss, never evidence.

const count=32,_r12g1_hash=/^[a-f0-9]{64}$/,_r12g1_schema="gs-code/native-memo-pack-v1";
const missing=error=>error?.code==="ENOENT";
const slot=(namespace,key)=>(parseInt(namespace.slice(0,2),16)^parseInt(key.slice(0,2),16)^parseInt(key.slice(-2),16))&(count-1);
// Four physical packs per coordination group. The same semantic key
// always selects the same group, independent of the enclosing program.
export const nativeMemoGroup=(namespace,key)=>slot(namespace,key)&7;
const identity=(namespace,key)=>namespace+key;
const equalStamp=(a,b)=>a&&b&&a.ino===b.ino&&a.dev===b.dev&&a.size===b.size&&a.ctimeNs===b.ctimeNs&&a.mtimeNs===b.mtimeNs;
const privateRegular=s=>s.isFile()&&(!process.getuid||(s.uid===BigInt(process.getuid())&&(s.mode&0o077n)===0n));
export function openNativeMemo(directory,{maxEntries,maxBytes,maxValueBytes,resources}){
  if(!Number.isSafeInteger(maxEntries)||maxEntries<count||maxEntries%count||
    !Number.isSafeInteger(maxBytes)||maxBytes<count||maxBytes%count||
    !Number.isSafeInteger(maxValueBytes)||maxValueBytes<1||maxValueBytes>maxBytes/count)
    throw new Error("Invalid native memo capacity");
  const entryLimit=maxEntries/count,byteLimit=maxBytes/count;
  // A value is already serialized JSON. Quoting it again can at most double
  // its encoded bytes; metadata is bounded by fixed-size hexadecimal keys.
  const fileLimit=2*byteLimit+entryLimit*224+256;
  const shards=new Map();
  const fileFor=i=>path.join(directory,"memo-"+i.toString(16).padStart(2,"0")+".pack");
  let closed=false,readPass,residentBytes=0;
  const estimate=shard=>shard?256+2*shard.bytes+384*shard.rows.size:0;
  function removeShard(index){
    residentBytes-=estimate(shards.get(index));shards.delete(index);
    readPass?.delete(index);
  }
  function keepShard(index,shard){
    removeShard(index);shards.set(index,shard);residentBytes+=estimate(shard);
  }
  const resource=nativeResourceClient(resources,"proof-pack-decode",target=>{
    while(residentBytes>target&&shards.size)removeShard(shards.keys().next().value);
    return residentBytes;
  });
  function operation(run){
    return resource.run(()=>{try{return run();}finally{resource.update(residentBytes);}});
  }
  const ensure=()=>{if(closed)throw new Error("Native memo closed");};
  const empty=stamp=>({stamp,rows:new Map(),bytes:0,invalid:false});
  function parse(data,index,stamp){
    try{
      const pack=JSON.parse(data);
      if(!pack||pack.schema!==_r12g1_schema||!Array.isArray(pack.rows)||pack.rows.length>entryLimit)throw new Error();
      const result=empty(stamp);
      for(const row of pack.rows){
        if(!Array.isArray(row)||row.length!==4)throw new Error();
        const [namespace,key,body,tag]=row;
        if(typeof namespace!=="string"||!_r12g1_hash.test(namespace)||typeof key!=="string"||!_r12g1_hash.test(key)||
          slot(namespace,key)!==index||typeof body!=="string"||typeof tag!=="string"||!_r12g1_hash.test(tag))throw new Error();
        const bytes=Buffer.byteLength(body),id=identity(namespace,key);
        if(bytes>maxValueBytes||result.rows.has(id))throw new Error();
        result.rows.set(id,{namespace,key,body,tag,bytes});result.bytes+=bytes;
        if(result.bytes>byteLimit)throw new Error();
      }
      return result;
    }catch{return {...empty(stamp),invalid:true};}
  }
  function load(index){
    const file=fileFor(index);let stamp;
    try{stamp=lstatSync(file,{bigint:true});}
    catch(error){
      if(!missing(error))throw error;
      const result=empty();keepShard(index,result);return result;
    }
    const old=shards.get(index);
    if(equalStamp(old?.stamp,stamp)){shards.delete(index);shards.set(index,old);return old;}
    let result;
    if(!privateRegular(stamp)||stamp.size>BigInt(fileLimit))result={...empty(stamp),invalid:true};
    else{
      let fd;
      try{
        fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0));
        const actual=fstatSync(fd,{bigint:true});
        result=!privateRegular(actual)||actual.size>BigInt(fileLimit)?{...empty(actual),invalid:true}:
          parse(readFileSync(fd,"utf8"),index,actual);
      }catch(error){
        if(!missing(error)&&error.code!=="ELOOP")throw error;
        result=missing(error)?empty():{...empty(stamp),invalid:true};
      }finally{if(fd!==undefined)closeSync(fd);}
    }
    keepShard(index,result);return result;
  }
  function save(index,rows){
    const file=fileFor(index),temporary=path.join(directory,".memo-stage-"+process.pid+"-"+randomBytes(10).toString("hex"));
    const data=JSON.stringify({_r12g1_schema,rows:[...rows.values()].map(r=>[r.namespace,r.key,r.body,r.tag])});
    if(Buffer.byteLength(data)>fileLimit)throw new Error("Native memo pack exceeds capacity");
    // The memo is disposable: an interrupted write need not survive a
    // power loss. Readers see either the previous complete pack or this one.
    // Authenticate results independently of pack publication.
    try{
      writeFileSync(temporary,data,{flag:"wx",mode:0o600});
      renameSync(temporary,file);
    }finally{try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}}
    // Do not label our rows with a path stat: a competing writer may have
    // replaced them already. The next read will load the actual file.
    removeShard(index);
  }
  // Retire interrupted staging files from processes which no longer exist.
  // This touches only this memo's generated temporary names.
  for(const name of readdirSync(directory)){
    const match=/^\.memo-stage-(\d+)-[a-f0-9]{20}$/.exec(name);
    if(!match)continue;
    const pid=Number(match[1]);
    if(!Number.isSafeInteger(pid)||pid<1)continue;
    let dead=false;
    try{process.kill(pid,0);}catch(error){if(error.code==="ESRCH")dead=true;}
    if(dead)try{unlinkSync(path.join(directory,name));}catch(error){if(!missing(error))throw error;}
  }
  return {
    beginRead(){ensure();if(!readPass)resource.begin();readPass=new Set();},
    endRead(){if(readPass){readPass=undefined;resource.end();}},
    refreshGroup(group){for(const index of readPass??[])if((index&7)===group)readPass.delete(index);},
    read(namespace,key,{fresh=false}={}){
      ensure();
      return operation(()=>{
      const index=slot(namespace,key);
      const shard=!fresh&&readPass?.has(index)?shards.get(index):load(index);
      readPass?.add(index);
      const row=shard.rows.get(identity(namespace,key));
      if(shard.invalid)return {status:"invalid"};
      return row?{status:"hit",body:row.body,tag:row.tag}:{status:"miss"};
      });
    },
    write(entries){
      ensure();
      return operation(()=>{
      const changes=new Map();
      for(const row of entries){
        const index=slot(row.namespace,row.key);
        if(!changes.has(index))changes.set(index,[]);
        changes.get(index).push(row);
      }
      for(const [index,updates] of changes){
        // Merge from the latest visible pack, not from an earlier read.
        // Concurrent writers to this same shard may replace each other's
        // memo additions; there is no correctness dependency on retention.
        const previous=load(index),rows=new Map(previous.rows);
        let bytes=previous.bytes,changed=previous.invalid;
        for(const row of updates){
          const id=identity(row.namespace,row.key),old=rows.get(id);
          if(old?.body===row.body&&old.tag===row.tag)continue;
          if(old){bytes-=old.bytes;rows.delete(id);}
          const entry={...row,bytes:Buffer.byteLength(row.body)};
          rows.set(id,entry);bytes+=entry.bytes;changed=true;
        }
        while(rows.size>entryLimit||bytes>byteLimit){
          const [id,row]=rows.entries().next().value;
          rows.delete(id);bytes-=row.bytes;changed=true;
        }
        if(changed)save(index,rows);
      }
      return entries.length;
      });
    },
    stats(){
      ensure();
      return operation(()=>{
      let entries=0,bytes=0;
      for(let i=0;i<count;i++){const shard=load(i);entries+=shard.rows.size;bytes+=shard.bytes;}
      return {entries,bytes};
      });
    },
    close(){closed=true;readPass=undefined;shards.clear();residentBytes=0;resource.close();}
  };
}
