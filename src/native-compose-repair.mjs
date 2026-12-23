// Cross-Component Weakest-Precondition (WP) Auto-Repair & Minimal Guard Pruning for GS `compose;` Applications.
// Compiles a `compose;` application with its imported component files in memory, identifies failing
// component operations (directly or via failing composed `flow`s), synthesizes minimal WP guards
// in the owning component's local field vocabulary, prunes redundant guards via greedy backward
// elimination, and independently re-verifies the entire composed model via `verifyNativeState`.
import {readFileSync,realpathSync} from "node:fs";
import path from "node:path";
import {parseNativeCompositionSource} from "./native-language.mjs";
import {linkNativeApplicationComposition} from "./native-application-composition.mjs";
import {compileNativeApplicationModel} from "./native-projection.mjs";
import {verifyNativeState} from "./native-state.mjs";
import {readNativeApplicationSource} from "./native-application-source.mjs";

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
