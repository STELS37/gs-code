// Constructive Weakest-Precondition (WP) guard synthesis for GS `state` and `presentation` models.
// When an operation violates a state invariant or `ensures` postcondition, substitutes the operation's
// `set` RHS expressions into affected invariants/postconditions, splits conditional (`c ? t : e`)
// expressions into clean linear branch guards, simplifies algebraic/Boolean forms, injects them into
// the source, prunes redundant guards, and independently re-verifies with `verifyNativeState`.
import {compileNativeState,verifyNativeState} from "./native-state.mjs";
import {compileNativeApplicationModel} from "./native-projection.mjs";

const BIN_OPS={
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

function collectVars(expr,out=new Set()){
  if(!expr||typeof expr!=="object")return out;
  if(expr.op==="var")out.add(expr.name);
  for(const a of expr.args??[])collectVars(a,out);
  return out;
}

function substExpr(expr,substMap){
  if(!expr||typeof expr!=="object")return expr;
  if(expr.op==="var"&&substMap.has(expr.name))return substMap.get(expr.name);
  if(!expr.args)return expr;
  return {...expr,args:expr.args.map(a=>substExpr(a,substMap))};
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
  const sym=BIN_OPS[expr.op];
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
      const invVars=collectVars(inv);
      const touchesWritten=[...invVars].some(v=>writtenSlots.has(v));
      if(!touchesWritten)continue;
      pushGuard(substExpr(inv,substMap),"invariant-wp");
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
      const wp=substExpr(ens,postSubst);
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
