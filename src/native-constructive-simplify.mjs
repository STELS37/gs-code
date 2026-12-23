// Pure, BigInt-exact algebraic, structural, lattice (min/max), and path-sensitive
// simplifier for synthesized GS expressions. Preserves DAG sharing via
// mapNativeExpressionGraph and shareNativeExpressionRoots. Never alters semantics;
// every simplified candidate is independently verified by src/native-proof.mjs.
import {mapNativeExpressionGraph,nativeExpressionObjectHash,shareNativeExpressionRoots} from "./native-expression-graph.mjs";

const YES={op:"literal",type:"bool",value:true};
const NO={op:"literal",type:"bool",value:false};
const ZERO={op:"literal",type:"int",value:"0"};
const litInt=n=>({op:"literal",type:"int",value:String(n)});
const isIntLit=e=>e?.op==="literal"&&e.type==="int";
const isBoolLit=e=>e?.op==="literal"&&e.type==="bool";
const intVal=e=>BigInt(e.value);
const hash=e=>nativeExpressionObjectHash(e);
const same=(a,b)=>a===b||hash(a)===hash(b);
const opposite={eq:"ne",ne:"eq",lt:"gte",lte:"gt",gt:"lte",gte:"lt"};
const MAX_ENV=32;
const MAX_PATH_VISITS=512;

function evalIntCmp(op,c){
  if(op==="eq")return c===0n;
  if(op==="ne")return c!==0n;
  if(op==="lt")return c<0n;
  if(op==="lte")return c<=0n;
  if(op==="gt")return c>0n;
  if(op==="gte")return c>=0n;
  return undefined;
}

// Recognize integer max(a, b) / min(a, b) encoded as conditional comparisons.
function matchExtremum(node){
  if(!node||node.op!=="if"||node.type!=="int")return null;
  const [c,t,f]=node.args;
  if(!c||!c.args||c.args.length!==2||c.args[0].type!=="int"||c.args[1].type!=="int")return null;
  const [ca,cb]=c.args;
  const sameTF=(same(ca,t)&&same(cb,f));
  const swapTF=(same(ca,f)&&same(cb,t));
  if(!sameTF&&!swapTF)return null;
  if(c.op==="gte"||c.op==="gt")return {kind:sameTF?"max":"min",a:t,b:f};
  if(c.op==="lte"||c.op==="lt")return {kind:sameTF?"min":"max",a:t,b:f};
  return null;
}

function makeExtremum(kind,a,b){
  if(same(a,b))return a;
  if(isIntLit(a)&&isIntLit(b)){
    const va=intVal(a),vb=intVal(b);
    return kind==="max"?(va>=vb?a:b):(va<=vb?a:b);
  }
  return {op:"if",type:"int",args:[{op:kind==="max"?"gte":"lte",type:"bool",args:[a,b]},a,b]};
}

// Flatten associative/commutative/idempotent max/min nests and fold constants.
function simplifyExtremum(kind,t,f){
  const items=[];
  let lit=null,changed=false,count=0;
  const stack=[t,f];
  while(stack.length){
    const cur=stack.pop();
    if(++count>32)return null;
    const m=matchExtremum(cur);
    if(m&&m.kind===kind){
      changed=true;
      stack.push(m.b,m.a);
      continue;
    }
    if(isIntLit(cur)){
      const v=intVal(cur);
      if(lit===null){lit=v;}
      else{
        changed=true;
        lit=kind==="max"?(v>lit?v:lit):(v<lit?v:lit);
      }
      continue;
    }
    items.push(cur);
  }
  const seen=new Set(),unique=[];
  for(const item of items){
    const k=hash(item);
    if(seen.has(k)){changed=true;continue;}
    seen.add(k);
    unique.push(item);
  }
  // Constant-offset dominance: max(E + c1, E + c2) -> E + max(c1, c2), min -> min.
  const dominated=new Set();
  if(unique.length>1&&unique.length<=16){
    for(let i=0;i<unique.length;i++){
      if(dominated.has(i))continue;
      for(let j=i+1;j<unique.length;j++){
        if(dominated.has(j))continue;
        const diff=affineDifference(unique[i],unique[j],32);
        if(diff&&diff.terms.size===0){
          // unique[i] - unique[j] === diff.constant
          const c=diff.constant;
          if(kind==="max"){
            if(c>=0n)dominated.add(j);
            else{dominated.add(i);break;}
          }else{
            if(c<=0n)dominated.add(j);
            else{dominated.add(i);break;}
          }
          changed=true;
        }
      }
    }
  }
  // Lattice absorption: max(a, min(a, b)) -> a, min(a, max(a, b)) -> a.
  const dual=kind==="max"?"min":"max";
  const filtered=[];
  for(let i=0;i<unique.length;i++){
    if(dominated.has(i))continue;
    const item=unique[i];
    const m=matchExtremum(item);
    if(m&&m.kind===dual&&(seen.has(hash(m.a))||seen.has(hash(m.b)))){
      changed=true;
      continue;
    }
    filtered.push(item);
  }
  if(!changed)return null;
  if(lit!==null)filtered.push(litInt(lit));
  if(!filtered.length)return litInt(0n);
  let cur=filtered;
  while(cur.length>1){
    const next=[];
    for(let i=0;i<cur.length;i+=2)next.push(i+1<cur.length?makeExtremum(kind,cur[i],cur[i+1]):cur[i]);
    cur=next;
  }
  return cur[0];
}

// Collect exact affine normal form of an integer expression (bounded to avoid
// blowing up on huge shared graphs; returns null if budget exceeded).
function affineDifference(left,right,limit=64){
  const terms=new Map();
  let constant=0n,steps=0,rawAtoms=0;
  function addTerm(node,scale){
    if(scale===0n)return true;
    if(++steps>limit)return false;
    if(isIntLit(node)){constant+=intVal(node)*scale;rawAtoms++;return true;}
    if(node.op==="neg")return addTerm(node.args[0],-scale);
    if(node.op==="add")return addTerm(node.args[0],scale)&&addTerm(node.args[1],scale);
    if(node.op==="sub")return addTerm(node.args[0],scale)&&addTerm(node.args[1],-scale);
    if(node.op==="mul"){
      const [a,b]=node.args;
      if(isIntLit(a))return addTerm(b,scale*intVal(a));
      if(isIntLit(b))return addTerm(a,scale*intVal(b));
    }
    rawAtoms++;
    const key=hash(node);
    const prev=terms.get(key);
    const next=(prev?prev.coeff:0n)+scale;
    if(next===0n)terms.delete(key);
    else terms.set(key,{node:prev?prev.node:node,coeff:next});
    return true;
  }
  if(!addTerm(left,1n))return null;
  if(right!==null&&!addTerm(right,-1n))return null;
  return {constant,terms,rawAtoms};
}

function simplifyNeg(a){
  if(isIntLit(a))return litInt(-intVal(a));
  if(a.op==="neg")return a.args[0];
  return {op:"neg",type:"int",args:[a]};
}

function scaleAtom(node,coeff){
  if(coeff===0n)return ZERO;
  if(coeff===1n)return node;
  if(coeff===-1n)return simplifyNeg(node);
  return {op:"mul",type:"int",args:[litInt(coeff),node]};
}

function rebuildAffine(form){
  const list=[...form.terms.values()];
  if(!list.length)return litInt(form.constant);
  list.sort((a,b)=>(b.coeff>0n?1:0)-(a.coeff>0n?1:0));
  let acc=null;
  for(const {node,coeff} of list){
    if(acc===null)acc=scaleAtom(node,coeff);
    else if(coeff>0n)acc={op:"add",type:"int",args:[acc,scaleAtom(node,coeff)]};
    else acc={op:"sub",type:"int",args:[acc,scaleAtom(node,-coeff)]};
  }
  if(form.constant>0n)acc={op:"add",type:"int",args:[acc,litInt(form.constant)]};
  else if(form.constant<0n)acc={op:"sub",type:"int",args:[acc,litInt(-form.constant)]};
  return acc;
}

function simplifyNode(node,args){
  if(args===undefined)return node;
  const op=node.op;

  // Structural beta-reductions (record, ints, choice/variant)
  if(op==="field"&&args[0].op==="record"&&args[1].op==="literal"){
    const rec=args[0],name=args[1].value;
    for(let i=0;i<rec.args.length;i+=2)if(rec.args[i].value===name)return rec.args[i+1];
  }
  if(op==="ints_get"&&args[0].op==="ints"&&isIntLit(args[1])){
    const idx=intVal(args[1]),elems=args[0].args;
    if(idx>=0n&&idx<BigInt(elems.length))return elems[Number(idx)];
    return args[2];
  }
  if(op==="ints_len"&&args[0].op==="ints")return litInt(BigInt(args[0].args.length));
  if(op==="is_case"&&args[0].op==="variant"&&args[1].op==="literal"){
    return args[0].args[1].value===args[1].value?YES:NO;
  }
  if(op==="case_get"&&args[0].op==="variant"&&args[1].op==="literal"){
    return args[0].args[1].value===args[1].value?args[0].args[2]:args[2];
  }

  // Integer ring simplifications + bounded affine atom cancellation
  if(node.type==="int"){
    if(op==="neg"){
      if(args[0].op==="if"&&isIntLit(args[0].args[1])&&isIntLit(args[0].args[2])){
        return simplifyNode({op:"if",type:"int",args:[args[0].args[0],litInt(-intVal(args[0].args[1])),litInt(-intVal(args[0].args[2]))]},
          [args[0].args[0],litInt(-intVal(args[0].args[1])),litInt(-intVal(args[0].args[2]))]);
      }
      return simplifyNeg(args[0]);
    }
    if(op==="add"){
      const [a,b]=args;
      if(isIntLit(a)&&isIntLit(b))return litInt(intVal(a)+intVal(b));
      if(isIntLit(a)&&intVal(a)===0n)return b;
      if(isIntLit(b)&&intVal(b)===0n)return a;
      if(b.op==="neg"&&same(a,b.args[0]))return ZERO;
      if(a.op==="neg"&&same(b,a.args[0]))return ZERO;
      if(a.op==="if"&&isIntLit(a.args[1])&&isIntLit(a.args[2])&&isIntLit(b)){
        const bv=intVal(b);
        const t=litInt(intVal(a.args[1])+bv),f=litInt(intVal(a.args[2])+bv);
        return simplifyNode({op:"if",type:"int",args:[a.args[0],t,f]},[a.args[0],t,f]);
      }
      if(b.op==="if"&&isIntLit(b.args[1])&&isIntLit(b.args[2])&&isIntLit(a)){
        const av=intVal(a);
        const t=litInt(av+intVal(b.args[1])),f=litInt(av+intVal(b.args[2]));
        return simplifyNode({op:"if",type:"int",args:[b.args[0],t,f]},[b.args[0],t,f]);
      }
      const form=affineDifference({op:"add",type:"int",args:[a,b]},null,48);
      if(form&&form.terms.size+(form.constant!==0n?1:0)<form.rawAtoms)return rebuildAffine(form);
    }
    if(op==="sub"){
      const [a,b]=args;
      if(isIntLit(a)&&isIntLit(b))return litInt(intVal(a)-intVal(b));
      if(isIntLit(b)&&intVal(b)===0n)return a;
      if(isIntLit(a)&&intVal(a)===0n)return simplifyNeg(b);
      if(same(a,b))return ZERO;
      if(a.op==="if"&&isIntLit(a.args[1])&&isIntLit(a.args[2])&&isIntLit(b)){
        const bv=intVal(b);
        const t=litInt(intVal(a.args[1])-bv),f=litInt(intVal(a.args[2])-bv);
        return simplifyNode({op:"if",type:"int",args:[a.args[0],t,f]},[a.args[0],t,f]);
      }
      if(b.op==="if"&&isIntLit(b.args[1])&&isIntLit(b.args[2])&&isIntLit(a)){
        const av=intVal(a);
        const t=litInt(av-intVal(b.args[1])),f=litInt(av-intVal(b.args[2]));
        return simplifyNode({op:"if",type:"int",args:[b.args[0],t,f]},[b.args[0],t,f]);
      }
      const form=affineDifference(a,b,48);
      if(form&&form.terms.size+(form.constant!==0n?1:0)<form.rawAtoms)return rebuildAffine(form);
    }
    if(op==="mul"){
      const [a,b]=args;
      if(isIntLit(a)&&isIntLit(b))return litInt(intVal(a)*intVal(b));
      if((isIntLit(a)&&intVal(a)===0n)||(isIntLit(b)&&intVal(b)===0n))return ZERO;
      if(isIntLit(a)&&intVal(a)===1n)return b;
      if(isIntLit(b)&&intVal(b)===1n)return a;
      if(isIntLit(a)&&intVal(a)===-1n)return simplifyNeg(b);
      if(isIntLit(b)&&intVal(b)===-1n)return simplifyNeg(a);
      if(a.op==="if"&&isIntLit(a.args[1])&&isIntLit(a.args[2])&&isIntLit(b)){
        const bv=intVal(b);
        const t=litInt(intVal(a.args[1])*bv),f=litInt(intVal(a.args[2])*bv);
        return simplifyNode({op:"if",type:"int",args:[a.args[0],t,f]},[a.args[0],t,f]);
      }
      if(b.op==="if"&&isIntLit(b.args[1])&&isIntLit(b.args[2])&&isIntLit(a)){
        const av=intVal(a);
        const t=litInt(av*intVal(b.args[1])),f=litInt(av*intVal(b.args[2]));
        return simplifyNode({op:"if",type:"int",args:[b.args[0],t,f]},[b.args[0],t,f]);
      }
    }
  }

  // Exact integer comparison folding (including symbolic affine cancellation & indicator if-folding)
  if(node.type==="bool"&&Object.hasOwn(opposite,op)&&args.length===2&&args[0].type==="int"){
    const [a,b]=args;
    if(isIntLit(a)&&isIntLit(b))return evalIntCmp(op,intVal(a)-intVal(b))?YES:NO;
    if(same(a,b))return evalIntCmp(op,0n)?YES:NO;
    if(a.op==="if"&&isIntLit(a.args[1])&&isIntLit(a.args[2])&&isIntLit(b)){
      const tv=evalIntCmp(op,intVal(a.args[1])-intVal(b));
      const fv=evalIntCmp(op,intVal(a.args[2])-intVal(b));
      if(tv&&fv)return YES;
      if(!tv&&!fv)return NO;
      return tv?a.args[0]:simplifyNode({op:"not",type:"bool",args:[a.args[0]]},[a.args[0]]);
    }
    if(b.op==="if"&&isIntLit(b.args[1])&&isIntLit(b.args[2])&&isIntLit(a)){
      const tv=evalIntCmp(op,intVal(a)-intVal(b.args[1]));
      const fv=evalIntCmp(op,intVal(a)-intVal(b.args[2]));
      if(tv&&fv)return YES;
      if(!tv&&!fv)return NO;
      return tv?b.args[0]:simplifyNode({op:"not",type:"bool",args:[b.args[0]]},[b.args[0]]);
    }
    const diff=affineDifference(a,b);
    if(diff){
      if(diff.terms.size===0)return evalIntCmp(op,diff.constant)?YES:NO;
      const simplifiedAtoms=diff.terms.size+(diff.constant!==0n?1:0);
      if(simplifiedAtoms===1&&diff.rawAtoms>=3){
        return {op,type:"bool",args:[rebuildAffine(diff),ZERO]};
      }
    }
  }

  // Boolean simplifications
  if(node.type==="bool"){
    if(op==="not"){
      if(isBoolLit(args[0]))return args[0].value?NO:YES;
      if(args[0].op==="not")return args[0].args[0];
      if(Object.hasOwn(opposite,args[0].op)&&args[0].args?.length===2&&args[0].args[0].type==="int"){
        return {op:opposite[args[0].op],type:"bool",args:args[0].args};
      }
    }
    if(op==="and"){
      const [a,b]=args;
      if(isBoolLit(a))return a.value?b:NO;
      if(isBoolLit(b))return b.value?a:NO;
      if(same(a,b))return a;
      if((a.op==="not"&&same(a.args[0],b))||(b.op==="not"&&same(b.args[0],a)))return NO;
    }
    if(op==="or"){
      const [a,b]=args;
      if(isBoolLit(a))return a.value?YES:b;
      if(isBoolLit(b))return b.value?YES:a;
      if(same(a,b))return a;
      if((a.op==="not"&&same(a.args[0],b))||(b.op==="not"&&same(b.args[0],a)))return YES;
    }
    if(op==="eq"&&args.length===2&&args[0].type==="bool"){
      const [a,b]=args;
      if(isBoolLit(a)&&isBoolLit(b))return a.value===b.value?YES:NO;
      if(same(a,b))return YES;
    }
  }

  // Sequence literal projection folding
  if(op==="ints_len"&&args.length===1){
    if(args[0].op==="ints"){
      return {op:"literal",type:"int",value:String(args[0].args.length)};
    }
    if(args[0].op==="if"&&args[0].args[1].op==="ints"&&args[0].args[2].op==="ints"&&
      args[0].args[1].args.length===args[0].args[2].args.length){
      return {op:"literal",type:"int",value:String(args[0].args[1].args.length)};
    }
  }
  if(op==="ints_get"&&args.length===3&&isIntLit(args[1])){
    if(args[0].op==="ints"){
      const idx=Number(BigInt(args[1].value));
      if(idx>=0&&idx<args[0].args.length)return args[0].args[idx];
      return args[2];
    }
    if(args[0].op==="if"&&(args[0].args[1].op==="ints"||args[0].args[2].op==="ints")){
      const tEl=simplifyNode({op:"ints_get",type:node.type,args:[args[0].args[1],args[1],args[2]]},[args[0].args[1],args[1],args[2]]);
      const fEl=simplifyNode({op:"ints_get",type:node.type,args:[args[0].args[2],args[1],args[2]]},[args[0].args[2],args[1],args[2]]);
      return simplifyNode({op:"if",type:node.type,args:[args[0].args[0],tEl,fEl]},[args[0].args[0],tEl,fEl]);
    }
  }

  // Variant / choice projection folding
  if(op==="is_case"&&args.length===2&&args[1].op==="literal"){
    const [target,tagNode]=args;
    if(target.op==="variant"){
      return target.args[1].value===tagNode.value?YES:NO;
    }
    if(target.op==="if"&&(target.args[1].op==="variant"||target.args[2].op==="variant")){
      const tCase=simplifyNode({op:"is_case",type:"bool",args:[target.args[1],tagNode]},[target.args[1],tagNode]);
      const fCase=simplifyNode({op:"is_case",type:"bool",args:[target.args[2],tagNode]},[target.args[2],tagNode]);
      return simplifyNode({op:"if",type:"bool",args:[target.args[0],tCase,fCase]},[target.args[0],tCase,fCase]);
    }
  }
  if(op==="case_get"&&args.length===3&&args[1].op==="literal"){
    const [target,tagNode,defVal]=args;
    if(target.op==="variant"){
      return target.args[1].value===tagNode.value?target.args[2]:defVal;
    }
    if(target.op==="if"&&(target.args[1].op==="variant"||target.args[2].op==="variant")){
      const tGet=simplifyNode({op:"case_get",type:node.type,args:[target.args[1],tagNode,defVal]},[target.args[1],tagNode,defVal]);
      const fGet=simplifyNode({op:"case_get",type:node.type,args:[target.args[2],tagNode,defVal]},[target.args[2],tagNode,defVal]);
      return simplifyNode({op:"if",type:node.type,args:[target.args[0],tGet,fGet]},[target.args[0],tGet,fGet]);
    }
  }
  if((op==="eq"||op==="ne")&&args.length===2&&args[0].op==="variant"&&args[1].op==="variant"){
    const isEq=op==="eq";
    if(args[0].args[1].value!==args[1].args[1].value)return isEq?NO:YES;
    return simplifyNode({op,type:"bool",args:[args[0].args[2],args[1].args[2]]},[args[0].args[2],args[1].args[2]]);
  }
  // Structural equality/disequality folding on record and ints literals
  if((op==="eq"||op==="ne")&&args.length===2&&args[0].op==="record"&&args[1].op==="record"){
    const isEq=op==="eq",aMap=new Map(),bMap=new Map();
    for(let i=0;i<args[0].args.length;i+=2)aMap.set(args[0].args[i].value,args[0].args[i+1]);
    for(let i=0;i<args[1].args.length;i+=2)bMap.set(args[1].args[i].value,args[1].args[i+1]);
    if(aMap.size===bMap.size&&[...aMap.keys()].every(k=>bMap.has(k))){
      const parts=[];
      for(const [k,av] of aMap){
        const bv=bMap.get(k);
        parts.push(simplifyNode({op,type:"bool",args:[av,bv]},[av,bv]));
      }
      if(!parts.length)return isEq?YES:NO;
      const combOp=isEq?"and":"or";
      return parts.reduce((acc,cur)=>simplifyNode({op:combOp,type:"bool",args:[acc,cur]},[acc,cur]));
    }
  }
  if((op==="eq"||op==="ne")&&args.length===2&&args[0].op==="ints"&&args[1].op==="ints"){
    const isEq=op==="eq";
    if(args[0].args.length!==args[1].args.length)return isEq?NO:YES;
    if(!args[0].args.length)return isEq?YES:NO;
    const parts=args[0].args.map((av,i)=>simplifyNode({op,type:"bool",args:[av,args[1].args[i]]},[av,args[1].args[i]]));
    const combOp=isEq?"and":"or";
    return parts.reduce((acc,cur)=>simplifyNode({op:combOp,type:"bool",args:[acc,cur]},[acc,cur]));
  }

  // Record field projection folding
  if(op==="field"&&args.length===2&&args[1].op==="literal"){
    const [target,keyNode]=args;
    const fieldName=keyNode.value;
    if(target.op==="record"){
      for(let i=0;i<target.args.length;i+=2){
        if(target.args[i].value===fieldName)return target.args[i+1];
      }
    }
    if(target.op==="if"&&(target.args[1].op==="record"||target.args[2].op==="record")){
      const tField=simplifyNode({op:"field",type:node.type,args:[target.args[1],keyNode]},[target.args[1],keyNode]);
      const fField=simplifyNode({op:"field",type:node.type,args:[target.args[2],keyNode]},[target.args[2],keyNode]);
      return simplifyNode({op:"if",type:node.type,args:[target.args[0],tField,fField]},[target.args[0],tField,fField]);
    }
  }

  // Conditional & min/max lattice simplifications
  if(op==="if"){
    const [c,t,f]=args;
    if(isBoolLit(c))return c.value?t:f;
    if(same(t,f))return t;
    if(node.type==="bool"){
      if(isBoolLit(t)&&isBoolLit(f))return t.value?c:simplifyNode({op:"not",type:"bool",args:[c]},[c]);
      if(isBoolLit(t)&&t.value)return {op:"or",type:"bool",args:[c,f]};
      if(isBoolLit(f)&&!f.value)return {op:"and",type:"bool",args:[c,t]};
      if(isBoolLit(t)&&!t.value)return {op:"and",type:"bool",args:[simplifyNode({op:"not",type:"bool",args:[c]},[c]),f]};
      if(isBoolLit(f)&&f.value)return {op:"or",type:"bool",args:[simplifyNode({op:"not",type:"bool",args:[c]},[c]),t]};
    }
    if(node.type==="int"){
      const ext=matchExtremum({op:"if",type:"int",args:[c,t,f]});
      if(ext){
        const flat=simplifyExtremum(ext.kind,ext.a,ext.b);
        if(flat)return flat;
      }
    }
    // Merge duplicate branches in non-extremum nested conditionals:
    //   if(a, t, if(b, t, f)) -> if(a || b, t, f)
    //   if(a, if(b, t, f), f) -> if(a && b, t, f)
    if(f.op==="if"&&same(t,f.args[1])){
      return {op:"if",type:node.type,args:[{op:"or",type:"bool",args:[c,f.args[0]]},t,f.args[2]]};
    }
    if(t.op==="if"&&same(f,t.args[2])){
      return {op:"if",type:node.type,args:[{op:"and",type:"bool",args:[c,t.args[0]]},t.args[1],f]};
    }
    // Factor common leading conjunction guard across else-chain:
    //   if(G && A, T, if(G && B, U, E)) -> if(G, if(A, T, if(B, U, E)), E)
    //   if(G && A, T, if(G, U, E))      -> if(G, if(A, T, U), E)
    if(c.op==="and"&&f.op==="if"){
      const G=c.args[0],A=c.args[1],fc=f.args[0];
      if(fc.op==="and"&&same(G,fc.args[0])){
        const rest={op:"if",type:node.type,args:[fc.args[1],f.args[1],f.args[2]]};
        const inner=simplifyNode({op:"if",type:node.type,args:[A,t,rest]},[A,t,rest]);
        return {op:"if",type:node.type,args:[G,inner,f.args[2]]};
      }
      if(same(G,fc)){
        const inner=simplifyNode({op:"if",type:node.type,args:[A,t,f.args[1]]},[A,t,f.args[1]]);
        return {op:"if",type:node.type,args:[G,inner,f.args[2]]};
      }
    }
  }

  if(args.every((a,i)=>a===node.args[i]))return node;
  return {...node,args};
}

function affineTermsKey(terms,sign=1n){
  const parts=[];
  for(const [k,{coeff}] of terms){
    const c=coeff*sign;
    if(c!==0n)parts.push(k+":"+c);
  }
  parts.sort();
  return parts.join(";");
}

function recordAffineLower(affMap,key,k){
  const prev=affMap.get(key);
  if(prev===undefined||k>prev)affMap.set(key,k);
}

const ZERO_NODE="$0";
const MAX_DIFF_NODES=16;

function cloneDiffs(diffs){
  const next=new Map();
  for(const [u,m] of diffs)next.set(u,new Map(m));
  return next;
}

function diffEdgeKey(u,v){
  if(u===ZERO_NODE)return v+":-1";
  if(v===ZERO_NODE)return u+":1";
  return u<v?u+":1;"+v+":-1":v+":-1;"+u+":1";
}

function addDiffEdge(diffs,aff,u,v,k){
  if(u===v)return k>0n;
  if(!diffs.has(u)&&diffs.size>=MAX_DIFF_NODES)return false;
  if(!diffs.has(v)&&diffs.size>=MAX_DIFF_NODES)return false;
  let mu=diffs.get(u);
  if(!mu){mu=new Map();diffs.set(u,mu);}
  const prev=mu.get(v);
  if(prev!==undefined&&prev>=k)return false;
  mu.set(v,k);
  recordAffineLower(aff,diffEdgeKey(u,v),k);
  const revDirect=diffs.get(v)?.get(u);
  if(revDirect!==undefined&&k+revDirect>0n)return true;
  // Incremental transitive closure through edge (u -> v, weight k):
  // If x - u >= d1 and v - y >= d2, then x - y >= d1 + k + d2.
  const incoming=[[u,0n]];
  for(const [x,mx] of diffs){
    const d1=mx.get(u);
    if(d1!==undefined&&x!==u)incoming.push([x,d1]);
  }
  const outgoing=[[v,0n]];
  const mv=diffs.get(v);
  if(mv){
    for(const [y,d2] of mv)if(y!==v)outgoing.push([y,d2]);
  }
  for(const [x,d1] of incoming){
    let mx=diffs.get(x);
    if(!mx){mx=new Map();diffs.set(x,mx);}
    for(const [y,d2] of outgoing){
      const w=d1+k+d2;
      if(x===y){
        if(w>0n)return true;
        continue;
      }
      const old=mx.get(y);
      if(old===undefined||w>old){
        mx.set(y,w);
        if(aff.size<MAX_ENV*4)recordAffineLower(aff,diffEdgeKey(x,y),w);
        const rev=diffs.get(y)?.get(x);
        if(rev!==undefined&&w+rev>0n)return true;
      }
    }
  }
  return false;
}

function gcdBigInt(a,b){
  let x=a<0n?-a:a,y=b<0n?-b:b;
  while(y!==0n){const t=x%y;x=y;y=t;}
  return x;
}
function ceilDivBigInt(a,b){
  if(b<=0n)throw new RangeError("ceilDivBigInt requires positive divisor");
  const q=a/b,r=a%b;
  return r>0n?q+1n:q;
}
function normalizeAffineLower(terms,k){
  let g=0n;
  for(const {coeff} of terms.values()){g=gcdBigInt(g,coeff);if(g===1n)return {terms,k};}
  if(g<=1n)return {terms,k};
  const next=new Map();
  for(const [tk,tv] of terms)next.set(tk,{node:tv.node,coeff:tv.coeff/g});
  return {terms:next,k:ceilDivBigInt(k,g)};
}
function normalizeAffineEq(terms,k){
  let g=0n;
  for(const {coeff} of terms.values()){g=gcdBigInt(g,coeff);if(g===1n)return {terms,k};}
  if(g<=1n)return {terms,k};
  if(k%g!==0n)return null;
  const next=new Map();
  for(const [tk,tv] of terms)next.set(tk,{node:tv.node,coeff:tv.coeff/g});
  return {terms:next,k:k/g};
}

function recordDiffFromTerms(diffs,aff,terms,k){
  if(terms.size===1){
    const [[u,{coeff}]]=[...terms.entries()];
    if(coeff===1n)return addDiffEdge(diffs,aff,u,ZERO_NODE,k);
    if(coeff===-1n)return addDiffEdge(diffs,aff,ZERO_NODE,u,k);
  }else if(terms.size===2){
    const [[a,{coeff:ca}],[b,{coeff:cb}]]=[...terms.entries()];
    if(ca===1n&&cb===-1n)return addDiffEdge(diffs,aff,a,b,k);
    if(ca===-1n&&cb===1n)return addDiffEdge(diffs,aff,b,a,k);
  }
  return false;
}

function assumeFact(env,cond,truth){
  if(!cond||env.unsat)return env;
  if(isBoolLit(cond))return cond.value===truth?env:{...env,unsat:true};
  if(env.bools.size>=MAX_ENV)return env;
  if(cond.op==="not")return assumeFact(env,cond.args[0],!truth);
  if(cond.op==="and"&&truth){
    let next=env;
    for(const a of cond.args){next=assumeFact(next,a,true);if(next.unsat)return next;}
    return next;
  }
  if(cond.op==="or"&&!truth){
    let next=env;
    for(const a of cond.args){next=assumeFact(next,a,false);if(next.unsat)return next;}
    return next;
  }
  const key=hash(cond);
  const existing=env.bools.get(key);
  if(existing!==undefined){
    if(existing!==truth)return {...env,unsat:true};
    return env;
  }
  if(env.aff.size){
    const implied=checkAffineImplied(env.aff,cond);
    if(implied!==undefined&&implied!==truth)return {...env,unsat:true};
  }
  const bools=new Map(env.bools);
  const aff=new Map(env.aff);
  const diffs=cloneDiffs(env.diffs);
  let unsat=false;
  bools.set(key,truth);
  if(Object.hasOwn(opposite,cond.op)&&cond.args?.length===2&&cond.args[0].type==="int"){
    const effOp=truth?cond.op:opposite[cond.op];
    const negCond={op:opposite[cond.op],type:"bool",args:cond.args};
    bools.set(hash(negCond),!truth);
    // Also record flipped comparison forms (a >= b  <==>  b <= a)
    const flip={lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq",ne:"ne"}[cond.op];
    const [la,lb]=cond.args;
    bools.set(hash({op:flip,type:"bool",args:[lb,la]}),truth);
    bools.set(hash({op:opposite[flip],type:"bool",args:[lb,la]}),!truth);
    // Record affine lower bound: terms(la - lb) >= k + GCD tightening + transitive difference closure
    if(aff.size<MAX_ENV*4){
      const diff=affineDifference(la,lb,32);
      if(diff&&diff.terms.size===0){
        const res=evalIntCmp(effOp,diff.constant);
        if(res===false)unsat=true;
      }else if(diff&&diff.terms.size>0){
        const negTerms=new Map([...diff.terms.entries()].map(([tk,tv])=>[tk,{node:tv.node,coeff:-tv.coeff}]));
        const c=diff.constant; // la - lb = terms + c
        const recordLower=(ts,k)=>{
          const norm=normalizeAffineLower(ts,k);
          const pKey=affineTermsKey(norm.terms,1n);
          const nKey=affineTermsKey(norm.terms,-1n);
          recordAffineLower(aff,pKey,norm.k);
          const hiNeg=aff.get(nKey);
          if(hiNeg!==undefined&&aff.get(pKey)+hiNeg>0n)unsat=true;
          if(recordDiffFromTerms(diffs,aff,norm.terms,norm.k))unsat=true;
        };
        if(effOp==="gte")recordLower(diff.terms,-c);
        else if(effOp==="gt")recordLower(diff.terms,1n-c);
        else if(effOp==="lte")recordLower(negTerms,c);
        else if(effOp==="lt")recordLower(negTerms,1n+c);
        else if(effOp==="eq"){
          const norm=normalizeAffineEq(diff.terms,-c);
          if(!norm){
            unsat=true;
          }else{
            const negNorm=new Map([...norm.terms.entries()].map(([tk,tv])=>[tk,{node:tv.node,coeff:-tv.coeff}]));
            const pKey=affineTermsKey(norm.terms,1n);
            const nKey=affineTermsKey(negNorm,1n);
            recordAffineLower(aff,pKey,norm.k);
            recordAffineLower(aff,nKey,-norm.k);
            if(aff.get(pKey)+aff.get(nKey)>0n)unsat=true;
            if(recordDiffFromTerms(diffs,aff,norm.terms,norm.k))unsat=true;
            if(recordDiffFromTerms(diffs,aff,negNorm,-norm.k))unsat=true;
          }
        }else if(effOp==="ne"){
          // Integer boundary tightening: (terms >= -c && terms != -c) => terms >= 1 - c,
          // including GCD-normalized equalities (e.g. 2*x >= 6 && 2*x != 6 => x >= 4).
          const normEq=normalizeAffineEq(diff.terms,-c);
          if(normEq){
            const pKey=affineTermsKey(normEq.terms,1n);
            const nKey=affineTermsKey(normEq.terms,-1n);
            const negNorm=new Map([...normEq.terms.entries()].map(([tk,tv])=>[tk,{node:tv.node,coeff:-tv.coeff}]));
            const lo=aff.get(pKey),hiNeg=aff.get(nKey);
            if(lo!==undefined&&hiNeg!==undefined&&lo===normEq.k&&hiNeg===-normEq.k){
              unsat=true;
            }else{
              if(lo===normEq.k){
                recordAffineLower(aff,pKey,normEq.k+1n);
                if(hiNeg!==undefined&&normEq.k+1n+hiNeg>0n)unsat=true;
                if(recordDiffFromTerms(diffs,aff,normEq.terms,normEq.k+1n))unsat=true;
              }
              if(hiNeg===-normEq.k){
                recordAffineLower(aff,nKey,1n-normEq.k);
                if(lo!==undefined&&lo+1n-normEq.k>0n)unsat=true;
                if(recordDiffFromTerms(diffs,aff,negNorm,1n-normEq.k))unsat=true;
              }
            }
          }
        }
      }
    }
  }
  return {bools,aff,diffs,unsat};
}

function checkAffineImplied(aff,node){
  if(!aff.size||!Object.hasOwn(opposite,node.op)||node.args?.length!==2||node.args[0].type!=="int")return undefined;
  const diff=affineDifference(node.args[0],node.args[1],32);
  if(!diff||!diff.terms.size)return undefined;
  const op=node.op;
  let terms=diff.terms,target=-diff.constant;
  let g=0n;
  for(const {coeff} of terms.values()){g=gcdBigInt(g,coeff);if(g===1n)break;}
  if(g>1n){
    const divTerms=new Map();
    for(const [tk,tv] of terms)divTerms.set(tk,{node:tv.node,coeff:tv.coeff/g});
    terms=divTerms;
    if(op==="gte"||op==="lt")target=ceilDivBigInt(target,g);
    else if(op==="lte"||op==="gt"){
      const q=target/g,r=target%g;
      target=r<0n?q-1n:q;
    }else if(op==="eq"||op==="ne"){
      if(target%g!==0n)return op==="ne";
      target=target/g;
    }
  }
  const posKey=affineTermsKey(terms,1n);
  const negKey=affineTermsKey(terms,-1n);
  const lo=aff.get(posKey); // terms >= lo
  const hiNeg=aff.get(negKey); // -terms >= hiNeg  <==>  terms <= -hiNeg
  const hi=hiNeg!==undefined?-hiNeg:undefined;
  if(op==="gte"){
    if(lo!==undefined&&lo>=target)return true;
    if(hi!==undefined&&hi<target)return false;
  }else if(op==="gt"){
    if(lo!==undefined&&lo>target)return true;
    if(hi!==undefined&&hi<=target)return false;
  }else if(op==="lte"){
    if(hi!==undefined&&hi<=target)return true;
    if(lo!==undefined&&lo>target)return false;
  }else if(op==="lt"){
    if(hi!==undefined&&hi<target)return true;
    if(lo!==undefined&&lo>=target)return false;
  }else if(op==="eq"){
    if(lo!==undefined&&hi!==undefined&&lo===target&&hi===target)return true;
    if((lo!==undefined&&lo>target)||(hi!==undefined&&hi<target))return false;
  }else if(op==="ne"){
    if(lo!==undefined&&hi!==undefined&&lo===target&&hi===target)return false;
    if((lo!==undefined&&lo>target)||(hi!==undefined&&hi<target))return true;
  }
  return undefined;
}

function pathSimplify(root,initialEnv){
  let visits=0;
  function walk(node,env){
    if(!node||++visits>MAX_PATH_VISITS)return node;
    if(node.op==="var"&&node.type==="int"&&env.aff.size){
      const k=hash(node);
      const lo=env.aff.get(k+":1");
      if(lo!==undefined&&env.aff.get(k+":-1")===-lo)return litInt(lo);
    }
    if(node.type==="bool"&&(env.bools.size||env.aff.size)){
      const known=env.bools.get(hash(node));
      if(known!==undefined)return known?YES:NO;
      if(node.op==="not"){
        const inner=env.bools.get(hash(node.args[0]));
        if(inner!==undefined)return inner?NO:YES;
      }
      const implied=checkAffineImplied(env.aff,node);
      if(implied!==undefined)return implied?YES:NO;
    }
    if(!node.args)return node;
    const op=node.op;
    if(op==="if"){
      const c=walk(node.args[0],env);
      if(isBoolLit(c))return c.value?walk(node.args[1],env):walk(node.args[2],env);
      const envT=assumeFact(env,c,true);
      if(!env.unsat&&envT.unsat)return walk(node.args[2],env);
      const envF=assumeFact(env,c,false);
      if(!env.unsat&&envF.unsat)return walk(node.args[1],env);
      const t=walk(node.args[1],envT);
      const f=walk(node.args[2],envF);
      return simplifyNode(node,[c,t,f]);
    }
    if(op==="and"&&node.type==="bool"){
      const a=walk(node.args[0],env);
      if(isBoolLit(a))return a.value?walk(node.args[1],env):NO;
      const envT=assumeFact(env,a,true);
      if(!env.unsat&&envT.unsat)return NO;
      const b=walk(node.args[1],envT);
      return simplifyNode(node,[a,b]);
    }
    if(op==="or"&&node.type==="bool"){
      const a=walk(node.args[0],env);
      if(isBoolLit(a))return a.value?YES:walk(node.args[1],env);
      const envF=assumeFact(env,a,false);
      if(!env.unsat&&envF.unsat)return YES;
      const b=walk(node.args[1],envF);
      return simplifyNode(node,[a,b]);
    }
    let changed=false;
    const nextArgs=node.args.map(a=>{
      const s=walk(a,env);
      if(s!==a)changed=true;
      return s;
    });
    return changed?simplifyNode(node,nextArgs):node;
  }
  return walk(root,initialEnv);
}

export function areGuardsMutuallyExclusive(a,b,assumptions=null,depth=0){
  if(!a||!b||depth>4)return false;
  if(a.op==="or")return areGuardsMutuallyExclusive(a.args[0],b,assumptions,depth+1)&&areGuardsMutuallyExclusive(a.args[1],b,assumptions,depth+1);
  if(b.op==="or")return areGuardsMutuallyExclusive(a,b.args[0],assumptions,depth+1)&&areGuardsMutuallyExclusive(a,b.args[1],assumptions,depth+1);
  let env={bools:new Map(),aff:new Map(),diffs:new Map(),unsat:false};
  if(Array.isArray(assumptions)){
    for(const fact of assumptions){
      if(fact)env=assumeFact(env,fact,true);
    }
    if(env.unsat)return false;
  }
  env=assumeFact(env,a,true);
  if(env.unsat)return true;
  env=assumeFact(env,b,true);
  return env.unsat;
}

export function simplifyConstructiveExpression(root,options={}){
  if(!root)return root;
  let current=root;
  // Pass 1: bottom-up DAG structural + ring + affine + min/max lattice simplification.
  const [p1]=mapNativeExpressionGraph([current],simplifyNode);
  current=p1;
  // Pass 2: bounded top-down path-sensitive dead-guard & affine-offset elimination.
  let env={bools:new Map(),aff:new Map(),diffs:new Map(),unsat:false};
  if(options?.assumptions){
    for(const fact of options.assumptions)env=assumeFact(env,fact,true);
  }
  current=pathSimplify(current,env);
  // Pass 3: bottom-up cleanup after path-sensitive folding + DAG sharing.
  const [p3]=mapNativeExpressionGraph([current],simplifyNode);
  return shareNativeExpressionRoots([p3])[0];
}
