// Interprocedural Weakest-Precondition (WP) precondition synthesis for pure GS functions.
// Supports:
//  - Multi-hop bottom-up call-chain propagation (A -> B -> C -> ...)
//  - Pure-helper inlining for postcondition (`ensures`) WP synthesis
//  - Piecewise conditional (`c ? t : e`) branch-splitting WP synthesis
//  - Algebraic & Boolean simplification (constant folding, linear shift, De Morgan, double negation)
//  - Safe multi-`requires` source injection and greedy backward minimal guard pruning
//  - Independent re-verification via `createNativeVerifier`
import {compileNative} from "./native-language.mjs";
import {createNativeVerifier} from "./native-proof.mjs";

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

function substExpr(expr,substMap){
  if(!expr||typeof expr!=="object")return expr;
  if(expr.op==="var"&&substMap.has(expr.name))return substMap.get(expr.name);
  if(!expr.args)return expr;
  return {...expr,args:expr.args.map(a=>substExpr(a,substMap))};
}

function inlinePureCalls(expr,fnMap,depth=6){
  if(!expr||typeof expr!=="object"||depth<=0)return expr;
  const args=expr.args?expr.args.map(a=>inlinePureCalls(a,fnMap,depth)):undefined;
  const cur=args?{...expr,args}:expr;
  if(cur.op==="call"){
    const callee=fnMap.get(cur.callee??cur.name);
    if(callee&&callee.body&&callee.parameters?.length===(cur.args?.length??0)){
      const substMap=new Map();
      for(let i=0;i<callee.parameters.length;i++)substMap.set(callee.parameters[i].name,cur.args[i]);
      const inlined=substExpr(callee.body,substMap);
      return inlinePureCalls(inlined,fnMap,depth-1);
    }
  }
  return cur;
}

function exprUsesOnlyParams(expr,paramSet){
  if(!expr||typeof expr!=="object")return true;
  if(expr.op==="var")return paramSet.has(expr.name);
  if(expr.op==="let")return false;
  return (expr.args??[]).every(a=>exprUsesOnlyParams(a,paramSet));
}

function simplifyPureExpr(expr){
  if(!expr||typeof expr!=="object")return expr;
  const args=expr.args?expr.args.map(simplifyPureExpr):undefined;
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
    if(bv!==null&&bv<0n)return simplifyPureExpr({op:"sub",type:"int",args:[a,makeIntLit(-bv)]});
    if(a.op==="add"&&a.args?.length===2){
      const a2=intLitValue(a.args[1]);
      if(a2!==null&&bv!==null)return simplifyPureExpr({op:"add",type:"int",args:[a.args[0],makeIntLit(a2+bv)]});
    }
    if(a.op==="sub"&&a.args?.length===2){
      const a2=intLitValue(a.args[1]);
      if(a2!==null&&bv!==null)return simplifyPureExpr({op:"add",type:"int",args:[a.args[0],makeIntLit(bv-a2)]});
    }
    return cur;
  }

  if(cur.op==="sub"&&cur.args?.length===2){
    const [a,b]=cur.args;
    const av=intLitValue(a),bv=intLitValue(b);
    if(av!==null&&bv!==null)return makeIntLit(av-bv);
    if(bv===0n)return a;
    if(av===0n)return simplifyPureExpr({op:"neg",type:"int",args:[b]});
    if(bv!==null&&bv<0n)return simplifyPureExpr({op:"add",type:"int",args:[a,makeIntLit(-bv)]});
    if(a.op==="sub"&&a.args?.length===2){
      const a2=intLitValue(a.args[1]);
      if(a2!==null&&bv!==null)return simplifyPureExpr({op:"sub",type:"int",args:[a.args[0],makeIntLit(a2+bv)]});
    }
    if(a.op==="add"&&a.args?.length===2){
      const a2=intLitValue(a.args[1]);
      if(a2!==null&&bv!==null)return simplifyPureExpr({op:"add",type:"int",args:[a.args[0],makeIntLit(a2-bv)]});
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
      return simplifyPureExpr({op:FLIP_CMP_OP[child.op],type:"bool",args:child.args});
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
    if(renderPureExpr(t)===renderPureExpr(e))return t;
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
    // Identical operands: A == A, A >= A, A <= A -> true; A < A, A > A, A != A -> false
    if(renderPureExpr(lhs)===renderPureExpr(rhs)){
      if(cur.op==="eq"||cur.op==="ge"||cur.op==="gte"||cur.op==="le"||cur.op==="lte")return makeBoolLit(true);
      if(cur.op==="ne"||cur.op==="neq"||cur.op==="lt"||cur.op==="gt")return makeBoolLit(false);
    }
    // Linear shift: (A - B) op 0 ==> A op B
    if(lhs.op==="sub"&&lhs.args?.length===2&&rv===0n){
      // ((A - B) - c) op 0 ==> A op (B + c)
      if(lhs.args[0]?.op==="sub"&&lhs.args[0].args?.length===2){
        return simplifyPureExpr({
          op:cur.op,type:"bool",
          args:[lhs.args[0].args[0],simplifyPureExpr({op:"add",type:"int",args:[lhs.args[0].args[1],lhs.args[1]]})]
        });
      }
      return simplifyPureExpr({op:cur.op,type:"bool",args:[lhs.args[0],lhs.args[1]]});
    }
    // Linear shift: (A - c1) op c2 ==> A op (c2 + c1)
    if(lhs.op==="sub"&&lhs.args?.length===2&&rv!==null){
      const c1=intLitValue(lhs.args[1]);
      if(c1!==null)return simplifyPureExpr({op:cur.op,type:"bool",args:[lhs.args[0],makeIntLit(rv+c1)]});
    }
    // Linear shift: (A + c1) op c2 ==> A op (c2 - c1)
    if(lhs.op==="add"&&lhs.args?.length===2&&rv!==null){
      const c1=intLitValue(lhs.args[1]);
      if(c1!==null)return simplifyPureExpr({op:cur.op,type:"bool",args:[lhs.args[0],makeIntLit(rv-c1)]});
      const c0=intLitValue(lhs.args[0]);
      if(c0!==null)return simplifyPureExpr({op:cur.op,type:"bool",args:[lhs.args[1],makeIntLit(rv-c0)]});
    }
  }
  return cur;
}

function splitConditionalWP(expr,depth=4){
  const s=simplifyPureExpr(expr);
  if(!s||typeof s!=="object"||depth<=0)return [s];
  if(s.op==="and"&&s.args?.length===2){
    return [...splitConditionalWP(s.args[0],depth),...splitConditionalWP(s.args[1],depth)];
  }
  if(s.op==="if"&&s.args?.length===3){
    const [c,t,e]=s.args;
    const negC=simplifyPureExpr({op:"not",type:"bool",args:[c]});
    const tParts=splitConditionalWP(t,depth-1).map(p=>simplifyPureExpr({op:"or",type:"bool",args:[negC,p]}));
    const eParts=splitConditionalWP(e,depth-1).map(p=>simplifyPureExpr({op:"or",type:"bool",args:[c,p]}));
    return [...tParts,...eParts];
  }
  if(CMP_OPS.has(s.op)&&s.args?.length===2){
    const [lhs,rhs]=s.args;
    if(lhs.op==="if"&&lhs.args?.length===3){
      const [c,t,e]=lhs.args;
      const negC=simplifyPureExpr({op:"not",type:"bool",args:[c]});
      const tPred={op:s.op,type:"bool",args:[t,rhs]};
      const ePred={op:s.op,type:"bool",args:[e,rhs]};
      const tParts=splitConditionalWP(tPred,depth-1).map(p=>simplifyPureExpr({op:"or",type:"bool",args:[negC,p]}));
      const eParts=splitConditionalWP(ePred,depth-1).map(p=>simplifyPureExpr({op:"or",type:"bool",args:[c,p]}));
      return [...tParts,...eParts];
    }
    if(rhs.op==="if"&&rhs.args?.length===3){
      const [c,t,e]=rhs.args;
      const negC=simplifyPureExpr({op:"not",type:"bool",args:[c]});
      const tPred={op:s.op,type:"bool",args:[lhs,t]};
      const ePred={op:s.op,type:"bool",args:[lhs,e]};
      const tParts=splitConditionalWP(tPred,depth-1).map(p=>simplifyPureExpr({op:"or",type:"bool",args:[negC,p]}));
      const eParts=splitConditionalWP(ePred,depth-1).map(p=>simplifyPureExpr({op:"or",type:"bool",args:[c,p]}));
      return [...tParts,...eParts];
    }
  }
  return [s];
}

function renderPureExpr(expr,parentPrec=0){
  if(!expr)return "true";
  if(expr.op==="literal"){
    if(expr.type==="int")return String(expr.value);
    if(typeof expr.value==="boolean")return expr.value?"true":"false";
    if(typeof expr.value==="string")return JSON.stringify(expr.value);
    return String(expr.value);
  }
  if(expr.op==="var")return expr.name;
  if(expr.op==="not"){
    const child=expr.args[0];
    const flip={lt:">=",le:">",lte:">",gt:"<=",ge:"<",gte:"<",eq:"!=",ne:"==",neq:"=="};
    if(child&&flip[child.op]&&child.args?.length===2){
      const out=`${renderPureExpr(child.args[0],4)} ${flip[child.op]} ${renderPureExpr(child.args[1],4)}`;
      return parentPrec>3?`(${out})`:out;
    }
    const inner=renderPureExpr(child,7);
    return `!${inner}`;
  }
  if(expr.op==="neg"){
    const inner=renderPureExpr(expr.args[0],7);
    return `-${inner}`;
  }
  if(expr.op==="if"){
    const c=renderPureExpr(expr.args[0],1);
    const t=renderPureExpr(expr.args[1],1);
    const e=renderPureExpr(expr.args[2],1);
    const s=`${c} ? ${t} : ${e}`;
    return parentPrec>1?`(${s})`:s;
  }
  if(expr.op==="call"){
    const args=(expr.args??[]).map(a=>renderPureExpr(a,0)).join(", ");
    return `${expr.callee??expr.name}(${args})`;
  }
  // Idiomatic simplification: (A - B) >= 0 ==> A >= B, (A - B) > 0 ==> A > B
  if((expr.op==="ge"||expr.op==="gte"||expr.op==="gt")&&expr.args?.[0]?.op==="sub"&&expr.args?.[1]?.op==="literal"&&(expr.args[1].value===0||expr.args[1].value===0n||expr.args[1].value==="0")){
    const lhs=renderPureExpr(expr.args[0].args[0],4);
    const rhs=renderPureExpr(expr.args[0].args[1],4);
    const sym=(expr.op==="ge"||expr.op==="gte")?">=":">";
    const s=`${lhs} ${sym} ${rhs}`;
    return parentPrec>3?`(${s})`:s;
  }
  const sym=BIN_OPS[expr.op];
  if(sym){
    const prec=expr.op==="or"?1:expr.op==="and"?2:["eq","ne","neq","lt","le","lte","gt","ge","gte"].includes(expr.op)?3:["add","sub"].includes(expr.op)?4:5;
    const lhs=renderPureExpr(expr.args[0],prec);
    const rhs=renderPureExpr(expr.args[1],prec+1);
    const s=`${lhs} ${sym} ${rhs}`;
    return parentPrec>prec?`(${s})`:s;
  }
  const args=(expr.args??[]).map(a=>renderPureExpr(a,0)).join(", ");
  return `${expr.op}(${args})`;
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

function collectCallSites(expr,pathConds=[],out=[]){
  if(!expr||typeof expr!=="object")return out;
  if(expr.op==="call"){
    out.push({name:expr.callee??expr.name,args:expr.args??[],pathConds});
    for(const a of expr.args??[])collectCallSites(a,pathConds,out);
    return out;
  }
  if(expr.op==="if"&&expr.args?.length===3){
    collectCallSites(expr.args[0],pathConds,out);
    collectCallSites(expr.args[1],[...pathConds,expr.args[0]],out);
    collectCallSites(expr.args[2],[...pathConds,{op:"not",type:"bool",args:[expr.args[0]]}],out);
    return out;
  }
  if(expr.op==="and"&&expr.args?.length===2){
    collectCallSites(expr.args[0],pathConds,out);
    collectCallSites(expr.args[1],[...pathConds,expr.args[0]],out);
    return out;
  }
  if(expr.op==="or"&&expr.args?.length===2){
    collectCallSites(expr.args[0],pathConds,out);
    collectCallSites(expr.args[1],[...pathConds,{op:"not",type:"bool",args:[expr.args[0]]}],out);
    return out;
  }
  for(const a of expr.args??[])collectCallSites(a,pathConds,out);
  return out;
}

// Topological sort: callees before callers so multi-hop preconditions propagate bottom-up.
function topologicalSortTargets(targets,fnMap){
  const targetSet=new Set(targets);
  const visited=new Set();
  const visiting=new Set();
  const ordered=[];

  function visit(name){
    if(visited.has(name)||visiting.has(name))return;
    visiting.add(name);
    const fn=fnMap.get(name);
    if(fn?.body){
      const calls=collectCallSites(fn.body);
      for(const site of calls){
        if(targetSet.has(site.name)&&site.name!==name)visit(site.name);
      }
    }
    visiting.delete(name);
    visited.add(name);
    ordered.push(name);
  }

  for(const name of targets)visit(name);
  return ordered;
}

function injectRequiresIntoFn(source,fnName,guards){
  if(!guards.length)return source;
  const escaped=fnName.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const fnRe=new RegExp(`(\\bfn\\s+${escaped}\\s*\\([^)]*\\)(?:\\s*->\\s*[A-Za-z_][A-Za-z_0-9()<>,\\s]*?)?)(?=\\s+(?:requires\\b|ensures\\b|=))([\\s\\S]*?)(;)`);
  const match=fnRe.exec(source);
  if(!match)return source;
  const header=match[1];
  const body=match[2];
  const semi=match[3];

  const isMultiline=/\n/.test(body);
  const indentMatch=/\n([ \t]+)(?:requires|ensures|=)/.exec(body);
  const indent=indentMatch?indentMatch[1]:"  ";
  const injected=isMultiline
    ?guards.map(g=>`\n${indent}requires ${g}`).join("")
    :guards.map(g=>` requires ${g}`).join("");

  // Insert cleanly right before the first `ensures` or `=` (after all existing `requires` clauses).
  // This avoids ever corrupting multi-`requires` functions or `||` clauses.
  const insertAt=isMultiline
    ?/\n[ \t]*(?:ensures\b|=)/.exec(body)
    :/\s+(?:ensures\b|=)/.exec(body);
  const newBody=insertAt
    ?body.slice(0,insertAt.index)+injected+body.slice(insertAt.index)
    :body+injected;
  return source.slice(0,match.index)+header+newBody+semi+source.slice(match.index+match[0].length);
}

function synthesizeGuardsForFn(fn,fnMap,effectiveRequires,mode){
  const paramSet=new Set((fn.parameters??[]).map(p=>p.name));
  const existingAtoms=new Set();
  for(const req of effectiveRequires.get(fn.name)??fn.requires??[]){
    for(const c of collectSplitConjuncts(simplifyPureExpr(req))){
      existingAtoms.add(renderPureExpr(c));
    }
  }
  const guards=[];
  const pushGuard=(rawExpr,origin)=>{
    const simplified=simplifyPureExpr(rawExpr);
    // Sound branch-discharge: if guard is `A || B` and `!A` is already in `existingAtoms`,
    // then under existing requires, `A || B` is logically equivalent to `B` alone!
    let expr=simplified;
    if(expr.op==="or"&&expr.args?.length===2){
      const negA=renderPureExpr(simplifyPureExpr({op:"not",type:"bool",args:[expr.args[0]]}));
      if(existingAtoms.has(negA)){
        expr=simplifyPureExpr(expr.args[1]);
      }
    }
    if(!exprUsesOnlyParams(expr,paramSet))return;
    const rendered=renderPureExpr(expr);
    if(rendered==="true"||existingAtoms.has(rendered)||guards.some(g=>g.guard===rendered))return;
    guards.push({guard:rendered,ast:expr,origin});
  };

  if(mode==="callee"||mode==="both"){
    const sites=collectCallSites(fn.body);
    for(const site of sites){
      const callee=fnMap.get(site.name);
      const calleeReqs=effectiveRequires.get(site.name)??callee?.requires??[];
      if(!callee||!calleeReqs.length)continue;
      const substMap=new Map();
      for(let i=0;i<(callee.parameters??[]).length;i++){
        substMap.set(callee.parameters[i].name,site.args[i]);
      }
      for(const req of calleeReqs){
        for(const atom of collectSplitConjuncts(req)){
          const wpRaw=inlinePureCalls(substExpr(atom,substMap),fnMap);
          for(const wp of splitConditionalWP(wpRaw)){
            if(site.pathConds.length){
              const guarded=site.pathConds.reduceRight(
                (acc,c)=>simplifyPureExpr({op:"or",type:"bool",args:[{op:"not",type:"bool",args:[c]},acc]}),
                wp
              );
              pushGuard(guarded,`callee:${callee.name}`);
            }else{
              pushGuard(wp,`callee:${callee.name}`);
            }
          }
        }
      }
    }
  }

  if(mode==="ensures"||mode==="both"){
    const inlinedBody=inlinePureCalls(fn.body,fnMap);
    if(exprUsesOnlyParams(inlinedBody,paramSet)){
      const substMap=new Map([["result",inlinedBody]]);
      for(const ens of fn.ensures??[]){
        for(const atom of collectSplitConjuncts(ens)){
          const wpRaw=substExpr(atom,substMap);
          for(const wp of splitConditionalWP(wpRaw)){
            pushGuard(wp,"ensures-wp");
          }
        }
      }
    }
  }
  return guards;
}

export async function repairNativePurePreconditions(source,{program,failedFunctions=[],solver="auto",schema}={}) {
  const compiled=program??compileNative(source,{schema});
  const fnMap=new Map(compiled.functions.map(f=>[f.name,f]));
  const rawTargets=failedFunctions.length
    ?failedFunctions
    :compiled.functions.map(f=>f.name);
  const targets=topologicalSortTargets(rawTargets,fnMap);

  for(const mode of ["callee","ensures","both"]){
    let candidateSource=source;
    const repairedFunctions=[];
    const injectedGuards=[];
    const effectiveRequires=new Map(
      compiled.functions.map(f=>[f.name,[...(f.requires??[])]])
    );
    for(const name of targets){
      const fn=fnMap.get(name);
      if(!fn)continue;
      const synth=synthesizeGuardsForFn(fn,fnMap,effectiveRequires,mode);
      if(synth.length){
        candidateSource=injectRequiresIntoFn(candidateSource,name,synth.map(s=>s.guard));
        repairedFunctions.push(name);
        const reqList=effectiveRequires.get(name)??[];
        for(const s of synth){
          reqList.push(s.ast);
          injectedGuards.push({function:name,guard:s.guard,origin:s.origin});
        }
        effectiveRequires.set(name,reqList);
      }
    }
    if(!repairedFunctions.length)continue;
    try{
      const repairedProgram=compileNative(candidateSource,{schema});
      const verifier=await createNativeVerifier({solver});
      let report;
      try{
        report=await verifier.checkProgram(repairedProgram);
      }finally{
        await verifier.close();
      }
      const allSafe=(report.functions??[]).every(f=>f.status==="proven"||f.status==="unchecked");
      if(allSafe&&(report.status==="proven"||report.status==="unchecked")){
        // Greedy backward pruning: eliminate any synthesized guard already implied by remaining guards
        let bestSource=candidateSource;
        let bestProgram=repairedProgram;
        let bestReport=report;
        let keptGuards=[...injectedGuards];
        const prunedGuards=[];
        if(keptGuards.length>1){
          const pruneVerifier=await createNativeVerifier({solver});
          try{
            for(let idx=keptGuards.length-1;idx>=0;idx--){
              const trialGuards=keptGuards.filter((_,j)=>j!==idx);
              let trialSource=source;
              const byFn=new Map();
              for(const g of trialGuards){
                if(!byFn.has(g.function))byFn.set(g.function,[]);
                byFn.get(g.function).push(g.guard);
              }
              for(const [fnName,gs] of byFn.entries()){
                trialSource=injectRequiresIntoFn(trialSource,fnName,gs);
              }
              try{
                const tp=compileNative(trialSource,{schema});
                const tr=await pruneVerifier.checkProgram(tp);
                const tSafe=(tr.functions??[]).every(f=>f.status==="proven"||f.status==="unchecked");
                if(tSafe&&(tr.status==="proven"||tr.status==="unchecked")){
                  prunedGuards.push(keptGuards[idx]);
                  keptGuards=trialGuards;
                  bestSource=trialSource;
                  bestProgram=tp;
                  bestReport=tr;
                }
              }catch{}
            }
          }finally{
            await pruneVerifier.close();
          }
        }
        return {
          status:"repaired",
          strategy:"pure-wp-precondition-synthesis",
          method:mode==="callee"
            ?"interprocedural-callee-precondition-wp"
            :mode==="ensures"
              ?"pure-postcondition-wp-guard-synthesis"
              :"interprocedural-and-postcondition-wp",
          editedFunctions:[...new Set(keptGuards.map(g=>g.function))],
          injectedGuards:keptGuards,
          prunedGuards,
          semanticHash:bestProgram.semanticHash,
          source:bestSource,
          verification:{
            status:bestReport.status,
            solver:bestReport.solver??solver,
            provenFunctions:(bestReport.functions??[]).filter(f=>f.status==="proven").map(f=>f.name)
          }
        };
      }
    }catch{
      // Try next synthesis mode
    }
  }
  return {status:"unrepaired",strategy:"pure-wp-precondition-synthesis"};
}
