// Construct integer product witnesses from coupled affine linear equalities
// and inequalities via unimodular Bezout-Hermite Diophantine reduction,
// exact unit-pivot Fourier-Motzkin elimination, and division-free
// back-substitution (including one-sided unbounded scaled witnesses).
// The ordinary typed isolator owns arithmetic normalization. This module
// only schedules exact integer projection; it is NOT a proof authority.
import {mapNativeExpressionGraph,nativeExpressionObjectHash,shareNativeExpressionRoots} from "./native-expression-graph.mjs";

function gcdBigInt(a,b){
  a=a<0n?-a:a;b=b<0n?-b:b;
  while(b){const r=a%b;a=b;b=r;}
  return a;
}
function extGcdBigInt(a,b){
  // Returns {g, u, v} with g >= 0 and u*a + v*b === g
  let oldR=a,r=b,oldS=1n,s=0n,oldT=0n,t=1n;
  while(r!==0n){
    const q=oldR/r;
    [oldR,r]=[r,oldR-q*r];
    [oldS,s]=[s,oldS-q*s];
    [oldT,t]=[t,oldT-q*t];
  }
  if(oldR<0n)return {g:-oldR,u:-oldS,v:-oldT};
  return {g:oldR,u:oldS,v:oldT};
}
function floorDivBigInt(a,b){
  const q=a/b,r=a%b;
  return r<0n?q-1n:q;
}

export function nativeLinearProduct({fields,entries,base,isolate,preserveBaseline=true}){
  if(fields.length<2)return;
  // Never invoke the graph interner during ES module initialization.
  const share=node=>shareNativeExpressionRoots([node])[0];
  const literal=value=>share({op:"literal",type:"int",value:String(value)});
  const zero=literal(0),one=literal(1);
  const integer=node=>node.op==="literal"&&node.type==="int";
  const operation=(op,type,...args)=>share({op,type,args});
  const neg=value=>integer(value)?literal(-BigInt(value.value)):
    value.op==="neg"?value.args[0]:operation("neg","int",value);
  const add=(a,b)=>integer(a)&&integer(b)?literal(BigInt(a.value)+BigInt(b.value)):
    a===zero?b:b===zero?a:operation("add","int",a,b);
  const sub=(a,b)=>integer(a)&&integer(b)?literal(BigInt(a.value)-BigInt(b.value)):
    b===zero?a:a===zero?neg(b):operation("sub","int",a,b);
  const scale=(value,k)=>k===0n?zero:k===1n?value:k===-1n?neg(value):
    integer(value)?literal(BigInt(value.value)*k):operation("mul","int",literal(k),value);
  const minimum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    (BigInt(a.value)<=BigInt(b.value)?a:b):
    operation("if","int",operation("lte","bool",a,b),a,b);
  const maximum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    (BigInt(a.value)>=BigInt(b.value)?a:b):
    operation("if","int",operation("gte","bool",a,b),a,b);
  const reduce=(list,combine)=>{
    let cur=list.slice();
    while(cur.length>1){
      const next=[];
      for(let i=0;i<cur.length;i+=2)next.push(i+1<cur.length?combine(cur[i],cur[i+1]):cur[i]);
      cur=next;
    }
    return cur[0];
  };

  // Lightweight affine collector: combines identical additive atoms and folds
  // bounded integer constants without expanding nonlinear or branching nodes.
  function simplifyAffine(root){
    const atoms=new Map();
    let constant=0n,steps=0,aborted=false;
    function collect(node,mult){
      if(aborted||++steps>256){aborted=true;return;}
      if(integer(node)){
        if(node.value.length>128){aborted=true;return;}
        constant+=BigInt(node.value)*mult;
        return;
      }
      if(node.type==="int"&&node.op==="neg"){collect(node.args[0],-mult);return;}
      if(node.type==="int"&&node.op==="add"){collect(node.args[0],mult);collect(node.args[1],mult);return;}
      if(node.type==="int"&&node.op==="sub"){collect(node.args[0],mult);collect(node.args[1],-mult);return;}
      if(node.type==="int"&&node.op==="mul"){
        const [a,b]=node.args;
        if(integer(a)&&a.value.length<=128){collect(b,mult*BigInt(a.value));return;}
        if(integer(b)&&b.value.length<=128){collect(a,mult*BigInt(b.value));return;}
      }
      const key=nativeExpressionObjectHash(node);
      const prev=atoms.get(key);
      if(prev)prev.coeff+=mult;
      else atoms.set(key,{node:share(node),coeff:mult});
    }
    collect(root,1n);
    if(aborted)return share(root);
    const terms=[];
    for(const {node,coeff} of atoms.values()){
      if(coeff===0n)continue;
      terms.push({node,coeff});
    }
    if(!terms.length)return literal(constant);
    let acc=null;
    terms.sort((a,b)=>(b.coeff>0n?1:0)-(a.coeff>0n?1:0));
    for(const {node,coeff} of terms){
      if(acc===null){
        acc=scale(node,coeff);
      }else if(coeff>0n){
        acc=add(acc,scale(node,coeff));
      }else{
        acc=sub(acc,scale(node,-coeff));
      }
    }
    if(constant>0n)acc=add(acc,literal(constant));
    else if(constant<0n)acc=sub(acc,literal(-constant));
    return share(acc);
  }

  const indices=new Map(fields.map((f,i)=>[f.name,i])),parent=fields.map((_,i)=>i);
  function findRoot(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const relevant=[];
  for(const entry of entries){
    const coordinates=[...entry.deps].filter(name=>indices.has(name)).map(name=>indices.get(name));
    if(!coordinates.length)continue;
    for(let i=1;i<coordinates.length;i++)parent[findRoot(coordinates[i])]=findRoot(coordinates[0]);
    relevant.push({...entry,coordinates});
  }
  const components=new Map();
  for(const [i,field] of fields.entries()){
    const key=findRoot(i);
    let group=components.get(key);
    if(!group){group={fields:[],entries:[]};components.set(key,group);}
    group.fields.push({field,index:i});
  }
  for(const entry of relevant)components.get(findRoot(entry.coordinates[0])).entries.push(entry);

  const values=new Map();
  const MAX_VARS=16,MAX_ROWS=128,MAX_DIOPH_STEPS=32;
  const dummyName="$__gs_linear_gcd_dummy",dummyVar={op:"var",type:"int",name:dummyName};

  for(const component of components.values()){
    const local=component.fields,rawRows=component.entries;
    if(local.length<2||local.length>MAX_VARS||local.some(({field})=>field.type!=="int")||
      !rawRows.some(e=>!e.contract&&e.coordinates.length>1)||
      rawRows.some(e=>e.guard.op!=="literal"||e.guard.value!==true))continue;

    const localSet=new Set(local.map(({field})=>field.name));
    const localBaseIndex=new Map(local.map(({field,index})=>[field.name,index]));
    const dependencies=expr=>{
      const set=new Set();
      mapNativeExpressionGraph([expr],node=>{
        if(node.op==="var"&&localSet.has(node.name))set.add(node.name);
      });
      return set;
    };

    // Exact division of an affine expression by positive BigInt g without a div operator:
    // if every non-constant atom coefficient is divisible by g:
    //   mode="exact": requires constant % g === 0n (else returns "infeasible")
    //   mode="floor": divides each atom by g and takes floorDivBigInt(constant, g)
    //   mode="ceil":  divides each atom by g and takes -floorDivBigInt(-constant, g)
    function exactAffineDiv(expr,g,mode){
      if(g<=1n)return simplifyAffine(expr);
      const atoms=new Map();
      let constant=0n,steps=0,aborted=false;
      function collect(node,mult){
        if(aborted||++steps>128){aborted=true;return;}
        if(integer(node)){
          if(node.value.length>128){aborted=true;return;}
          constant+=BigInt(node.value)*mult;
          return;
        }
        if(node.type==="int"&&node.op==="neg"){collect(node.args[0],-mult);return;}
        if(node.type==="int"&&node.op==="add"){collect(node.args[0],mult);collect(node.args[1],mult);return;}
        if(node.type==="int"&&node.op==="sub"){collect(node.args[0],mult);collect(node.args[1],-mult);return;}
        if(node.type==="int"&&node.op==="mul"){
          const [a,b]=node.args;
          if(integer(a)&&a.value.length<=128){collect(b,mult*BigInt(a.value));return;}
          if(integer(b)&&b.value.length<=128){collect(a,mult*BigInt(b.value));return;}
        }
        const key=nativeExpressionObjectHash(node);
        const prev=atoms.get(key);
        if(prev)prev.coeff+=mult;
        else atoms.set(key,{node:share(node),coeff:mult});
      }
      collect(expr,1n);
      if(aborted)return null;
      const terms=[];
      for(const {node,coeff} of atoms.values()){
        if(coeff===0n)continue;
        if(coeff%g!==0n)return null;
        terms.push({node,coeff:coeff/g});
      }
      let qConst;
      if(mode==="exact"){
        if(constant%g!==0n)return "infeasible";
        qConst=constant/g;
      }else if(mode==="floor"){
        qConst=floorDivBigInt(constant,g);
      }else{
        qConst=-floorDivBigInt(-constant,g);
      }
      if(!terms.length)return literal(qConst);
      terms.sort((a,b)=>(b.coeff>0n?1:0)-(a.coeff>0n?1:0));
      let acc=null;
      for(const {node,coeff} of terms){
        if(acc===null)acc=scale(node,coeff);
        else if(coeff>0n)acc=add(acc,scale(node,coeff));
        else acc=sub(acc,scale(node,-coeff));
      }
      if(qConst>0n)acc=add(acc,literal(qConst));
      else if(qConst<0n)acc=sub(acc,literal(-qConst));
      return share(acc);
    }

    function reduceIneqRow(coeffs,rhs){
      for(const [k,v] of coeffs)if(v===0n)coeffs.delete(k);
      rhs=simplifyAffine(rhs);
      if(!coeffs.size){
        if(integer(rhs)&&BigInt(rhs.value)<0n)return "infeasible";
        return null;
      }
      let g=0n;
      for(const v of coeffs.values()){g=gcdBigInt(g,v);if(g===1n)break;}
      if(g>1n){
        const divRhs=exactAffineDiv(rhs,g,"floor");
        if(divRhs&&divRhs!=="infeasible"){
          const next=new Map();
          for(const [k,v] of coeffs)next.set(k,v/g);
          return {coeffs:next,rhs:divRhs};
        }
        const scaled=isolate({op:"lte",type:"bool",args:[operation("mul","int",literal(g),dummyVar),rhs]},dummyName);
        if(scaled?.kind==="upper"){
          const next=new Map();
          for(const [k,v] of coeffs)next.set(k,v/g);
          return {coeffs:next,rhs:simplifyAffine(scaled.expression)};
        }
      }
      return {coeffs,rhs};
    }

    function reduceEqRow(coeffs,rhs){
      for(const [k,v] of coeffs)if(v===0n)coeffs.delete(k);
      rhs=simplifyAffine(rhs);
      if(!coeffs.size){
        if(integer(rhs)&&BigInt(rhs.value)!==0n)return "infeasible";
        return null;
      }
      let g=0n;
      for(const v of coeffs.values()){g=gcdBigInt(g,v);if(g===1n)break;}
      if(g>1n){
        const divRhs=exactAffineDiv(rhs,g,"exact");
        if(divRhs==="infeasible")return "infeasible";
        if(divRhs){
          const next=new Map();
          for(const [k,v] of coeffs)next.set(k,v/g);
          return {coeffs:next,rhs:divRhs};
        }
        const scaled=isolate({op:"eq",type:"bool",args:[operation("mul","int",literal(g),dummyVar),rhs]},dummyName);
        if(scaled?.kind==="exact"){
          const next=new Map();
          for(const [k,v] of coeffs)next.set(k,v/g);
          return {coeffs:next,rhs:simplifyAffine(scaled.expression)};
        }
        return "unsupported";
      }
      return {coeffs,rhs};
    }

    function rowKey(row){
      const parts=[...row.coeffs.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+":"+v).join(",");
      return parts+"<="+nativeExpressionObjectHash(row.rhs);
    }

    // Split an affine expression into (non-constant base node hash, BigInt constant).
    // Returns null if too large or malformed. Used to prune parallel dominated rows:
    //   c.x <= E + k1  and  c.x <= E + k2  with k1 <= k2  ==>  keep only k1.
    function rhsBaseAndConst(expr){
      const atoms=new Map();
      let constant=0n,steps=0,aborted=false;
      function collect(node,mult){
        if(aborted||++steps>64){aborted=true;return;}
        if(integer(node)){
          if(node.value.length>128){aborted=true;return;}
          constant+=BigInt(node.value)*mult;
          return;
        }
        if(node.type==="int"&&node.op==="neg"){collect(node.args[0],-mult);return;}
        if(node.type==="int"&&node.op==="add"){collect(node.args[0],mult);collect(node.args[1],mult);return;}
        if(node.type==="int"&&node.op==="sub"){collect(node.args[0],mult);collect(node.args[1],-mult);return;}
        if(node.type==="int"&&node.op==="mul"){
          const [a,b]=node.args;
          if(integer(a)&&a.value.length<=128){collect(b,mult*BigInt(a.value));return;}
          if(integer(b)&&b.value.length<=128){collect(a,mult*BigInt(b.value));return;}
        }
        const key=nativeExpressionObjectHash(node);
        atoms.set(key,(atoms.get(key)??0n)+mult);
      }
      collect(expr,1n);
      if(aborted)return null;
      const baseParts=[];
      for(const [k,v] of atoms)if(v!==0n)baseParts.push(k+":"+v);
      baseParts.sort();
      return {baseKey:baseParts.join(";"),constant};
    }

    function pruneDominated(rows){
      const best=new Map();
      const kept=[];
      for(const row of rows){
        const bc=rhsBaseAndConst(row.rhs);
        if(!bc){kept.push(row);continue;}
        const cPart=[...row.coeffs.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+":"+v).join(",");
        const gKey=cPart+"|"+bc.baseKey;
        const prev=best.get(gKey);
        if(!prev){
          best.set(gKey,{index:kept.length,constant:bc.constant});
          kept.push(row);
        }else if(bc.constant<prev.constant){
          prev.constant=bc.constant;
          kept[prev.index]=row;
        }
      }
      return kept;
    }

    function extractAffine(L,R){
      let diff=sub(L,R);
      const coeffs=new Map();
      for(;;){
        const deps=[...dependencies(diff)];
        if(!deps.length)break;
        const v=deps[0];
        const form=isolate({op:"eq",type:"bool",args:[diff,zero]},v,{affine:true});
        if(!form?.coefficient||dependencies(form.expression).has(v))return null;
        coeffs.set(v,(coeffs.get(v)??0n)+form.coefficient);
        diff=neg(form.expression);
      }
      if(dependencies(diff).size)return null;
      return {coeffs,rhs:neg(diff)};
    }

    const eqRows=[],ineqRows=[],neRows=[],seenKeys=new Set();
    let supported=true,infeasible=false;
    function reduceNeRow(coeffs,rhs){
      for(const [k,v] of coeffs)if(v===0n)coeffs.delete(k);
      rhs=simplifyAffine(rhs);
      if(!coeffs.size){
        if(integer(rhs)&&BigInt(rhs.value)===0n)return "infeasible";
        return null;
      }
      let g=0n;
      for(const v of coeffs.values()){g=gcdBigInt(g,v);if(g===1n)break;}
      if(g>1n){
        const divRhs=exactAffineDiv(rhs,g,"exact");
        if(divRhs==="infeasible")return null; // g*(...) != rhs is tautologically true
        if(divRhs){
          const next=new Map();
          for(const [k,v] of coeffs)next.set(k,v/g);
          return {coeffs:next,rhs:divRhs};
        }
      }
      return {coeffs,rhs};
    }
    const coeffSig=m=>[...m.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+":"+v).join(",");
    const negCoeffSig=m=>[...m.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+":"+(-v)).join(",");
    function tightenWithNe(ineqList,neList){
      if(!neList.length||!ineqList.length)return {ineqs:ineqList,nes:neList};
      let curIneq=ineqList.slice(),curNe=neList.slice();
      for(let pass=0;pass<4&&curNe.length&&curIneq.length;pass++){
        let changed=false;
        const satNe=new Set();
        for(let ni=0;ni<curNe.length;ni++){
          const nr=curNe[ni];
          const pSig=coeffSig(nr.coeffs),nSig=negCoeffSig(nr.coeffs);
          for(let ii=0;ii<curIneq.length;ii++){
            const ir=curIneq[ii];
            if(!ir)continue;
            const iSig=coeffSig(ir.coeffs);
            if(iSig===pSig){
              const diff=simplifyAffine(sub(ir.rhs,nr.rhs));
              if(integer(diff)&&BigInt(diff.value)===0n){
                const tight=reduceIneqRow(new Map(ir.coeffs),sub(ir.rhs,one));
                if(tight==="infeasible")return "infeasible";
                curIneq[ii]=tight;
                satNe.add(ni);changed=true;
              }
            }else if(iSig===nSig){
              const sum=simplifyAffine(add(ir.rhs,nr.rhs));
              if(integer(sum)&&BigInt(sum.value)===0n){
                const tight=reduceIneqRow(new Map(ir.coeffs),sub(ir.rhs,one));
                if(tight==="infeasible")return "infeasible";
                curIneq[ii]=tight;
                satNe.add(ni);changed=true;
              }
            }
          }
        }
        if(!changed)break;
        curIneq=curIneq.filter(Boolean);
        curNe=curNe.filter((_,idx)=>!satNe.has(idx));
      }
      return {ineqs:curIneq,nes:curNe};
    }

    for(const entry of rawRows){
      const pred=entry.predicate;
      if(!["lte","lt","gte","gt","eq","ne"].includes(pred.op)||pred.args?.length!==2||
        pred.args.some(a=>a.type!=="int")){supported=false;break;}
      if(["eq","lte","gte"].includes(pred.op)&&
        nativeExpressionObjectHash(pred.args[0])===nativeExpressionObjectHash(pred.args[1]))continue;
      if(pred.op==="ne"&&
        nativeExpressionObjectHash(pred.args[0])===nativeExpressionObjectHash(pred.args[1])){infeasible=true;break;}
      const [a,b]=pred.args;
      if(pred.op==="eq"){
        const aff=extractAffine(a,b);
        if(!aff){supported=false;break;}
        const reduced=reduceEqRow(aff.coeffs,aff.rhs);
        if(reduced==="infeasible"){infeasible=true;break;}
        if(reduced==="unsupported"){supported=false;break;}
        if(reduced)eqRows.push(reduced);
        continue;
      }
      if(pred.op==="ne"){
        const aff=extractAffine(a,b);
        if(!aff){supported=false;break;}
        const reduced=reduceNeRow(aff.coeffs,aff.rhs);
        if(reduced==="infeasible"){infeasible=true;break;}
        if(reduced)neRows.push(reduced);
        continue;
      }
      const [L,R]=pred.op==="lte"?[a,b]:
        pred.op==="lt"?[add(a,one),b]:
        pred.op==="gte"?[b,a]:
        [add(b,one),a];
      const aff=extractAffine(L,R);
      if(!aff){supported=false;break;}
      const reduced=reduceIneqRow(aff.coeffs,aff.rhs);
      if(reduced==="infeasible"){infeasible=true;break;}
      if(!reduced)continue;
      const key=rowKey(reduced);
      if(!seenKeys.has(key)){seenKeys.add(key);ineqRows.push(reduced);}
    }
    if(!supported||infeasible||(!eqRows.length&&!ineqRows.length&&!neRows.length))continue;

    // Tighten inequalities using matching disequalities before anti-parallel promotion.
    let activeNeInit=neRows.slice();
    if(activeNeInit.length&&ineqRows.length){
      const t=tightenWithNe(ineqRows,activeNeInit);
      if(t==="infeasible")continue;
      ineqRows.length=0;for(const r of t.ineqs)ineqRows.push(r);
      activeNeInit=t.nes;
    }

    // Promote anti-parallel tight inequality pairs (c.x <= E and -c.x <= -E) to
    // exact equalities c.x == E before Phase 1, and catch constant contradictions.
    if(ineqRows.length>=2){
      const byNegCoeffs=new Map();
      const promoted=new Set();
      for(let i=0;i<ineqRows.length;i++){
        const sig=coeffSig(ineqRows[i].coeffs);
        if(!byNegCoeffs.has(sig))byNegCoeffs.set(sig,[]);
        byNegCoeffs.get(sig).push(i);
      }
      for(let i=0;i<ineqRows.length;i++){
        if(promoted.has(i))continue;
        const mates=byNegCoeffs.get(negCoeffSig(ineqRows[i].coeffs));
        if(!mates)continue;
        for(const j of mates){
          if(j<=i||promoted.has(j))continue;
          const sumRhs=simplifyAffine(add(ineqRows[i].rhs,ineqRows[j].rhs));
          if(integer(sumRhs)){
            const sv=BigInt(sumRhs.value);
            if(sv<0n){infeasible=true;break;}
            if(sv===0n){
              const eq=reduceEqRow(new Map(ineqRows[i].coeffs),ineqRows[i].rhs);
              if(eq==="infeasible"){infeasible=true;break;}
              if(eq&&eq!=="unsupported"){
                eqRows.push(eq);
                promoted.add(i);promoted.add(j);
                break;
              }
            }
          }
        }
        if(infeasible)break;
      }
      if(infeasible)continue;
      if(promoted.size){
        const kept=ineqRows.filter((_,idx)=>!promoted.has(idx));
        ineqRows.length=0;
        for(const r of kept)ineqRows.push(r);
      }
    }

    // Phase 1: Unimodular Bezout-Hermite Diophantine reduction for exact equalities.
    // Every substitution is an exact integer ring map without division.
    const activeVars=new Set(local.map(({field})=>field.name));
    // Track how each eliminated/transformed variable is expressed in terms of later vars:
    // list of {target, coeffs: Map(var -> BigInt), rhs: Expr}
    const backSubst=[];
    let freshId=0,diophSteps=0,diophOk=true;

    function substInRow(row,varName,subCoeffs,subRhs){
      const c=row.coeffs.get(varName);
      if(!c)return row;
      const coeffs=new Map(row.coeffs);
      coeffs.delete(varName);
      for(const [u,cu] of subCoeffs)coeffs.set(u,(coeffs.get(u)??0n)+c*cu);
      const rhs=simplifyAffine(sub(row.rhs,scale(subRhs,c)));
      return {coeffs,rhs};
    }

    let curEqs=eqRows.slice(),curIneqs=ineqRows.slice(),curNes=activeNeInit.slice();
    while(curEqs.length&&diophOk){
      if(++diophSteps>MAX_DIOPH_STEPS){diophOk=false;break;}
      // Normalize and pick an equation with a unit coefficient if available.
      const nextEqs=[];
      for(const eq of curEqs){
        const r=reduceEqRow(new Map(eq.coeffs),eq.rhs);
        if(r==="infeasible"||r==="unsupported"){diophOk=false;break;}
        if(r)nextEqs.push(r);
      }
      if(!diophOk)break;
      curEqs=nextEqs;
      if(!curEqs.length)break;

      // Look for any equation with a unit coefficient +-1 (prefer shortest row,
      // then lowest total variable degree across active equations + inequalities).
      let pivotIdx=-1,pivotVar=null,pivotCoeff=0n,pivotSize=Infinity,pivotDeg=Infinity;
      const eqDeg=new Map();
      for(const r of curEqs)for(const v of r.coeffs.keys())eqDeg.set(v,(eqDeg.get(v)??0)+1);
      for(const r of curIneqs)for(const v of r.coeffs.keys())eqDeg.set(v,(eqDeg.get(v)??0)+1);
      for(let i=0;i<curEqs.length;i++){
        const sz=curEqs[i].coeffs.size;
        for(const [v,c] of curEqs[i].coeffs){
          if(c===1n||c===-1n){
            const dg=eqDeg.get(v)??0;
            if(sz<pivotSize||(sz===pivotSize&&dg<pivotDeg)){
              pivotIdx=i;pivotVar=v;pivotCoeff=c;pivotSize=sz;pivotDeg=dg;
            }
          }
        }
      }

      if(pivotIdx!==-1){
        // Exact elimination: pivotVar = pivotCoeff * (rhs - sum_{u!=v} c_u * u)
        const eq=curEqs.splice(pivotIdx,1)[0];
        const subCoeffs=new Map();
        for(const [u,cu] of eq.coeffs)if(u!==pivotVar)subCoeffs.set(u,-pivotCoeff*cu);
        const subRhs=simplifyAffine(scale(eq.rhs,pivotCoeff));
        backSubst.push({target:pivotVar,coeffs:subCoeffs,rhs:subRhs});
        activeVars.delete(pivotVar);
        curEqs=curEqs.map(r=>substInRow(r,pivotVar,subCoeffs,subRhs));
        const rebuilt=[];
        const rk=new Set();
        for(const r of curIneqs){
          const sr=substInRow(r,pivotVar,subCoeffs,subRhs);
          const rr=reduceIneqRow(sr.coeffs,sr.rhs);
          if(rr==="infeasible"){diophOk=false;break;}
          if(!rr)continue;
          const k=rowKey(rr);
          if(!rk.has(k)){rk.add(k);rebuilt.push(rr);}
        }
        curIneqs=rebuilt;
        if(diophOk&&curNes.length){
          const rebuiltNe=[];
          for(const r of curNes){
            const sr=substInRow(r,pivotVar,subCoeffs,subRhs);
            const rr=reduceNeRow(sr.coeffs,sr.rhs);
            if(rr==="infeasible"){diophOk=false;break;}
            if(rr)rebuiltNe.push(rr);
          }
          curNes=rebuiltNe;
        }
        continue;
      }

      // No unit coefficient in any equation: scan all equations with >= 2 variables
      // and perform a unimodular Bezout step on the best pair ranked by
      // (gcd, degSum, |c1|+|c2|).
      let bestPair=null;
      for(const eq of curEqs){
        const entriesArr=[...eq.coeffs.entries()];
        if(entriesArr.length<2)continue;
        for(let i=0;i<entriesArr.length;i++){
          for(let j=i+1;j<entriesArr.length;j++){
            const [v1,c1]=entriesArr[i],[v2,c2]=entriesArr[j];
            const g=gcdBigInt(c1,c2);
            const a1=c1<0n?-c1:c1,a2=c2<0n?-c2:c2;
            const degSum=(eqDeg.get(v1)??0)+(eqDeg.get(v2)??0);
            const score=a1+a2;
            if(!bestPair||g<bestPair.g||(g===bestPair.g&&(degSum<bestPair.degSum||(degSum===bestPair.degSum&&score<bestPair.score)))){
              bestPair={v1,c1,v2,c2,g,degSum,score};
            }
          }
        }
      }
      if(!bestPair){diophOk=false;break;} // single var with |c|>=2 and non-divisible rhs
      const {v1,c1,v2,c2,g}=bestPair;
      const a=c1/g,b=c2/g;
      const {u,v:w}=extGcdBigInt(a,b); // u*a + w*b === 1
      const sVar="$__gs_ds_"+(++freshId),kVar="$__gs_dk_"+(++freshId);
      // Unimodular change of variables (det = -(u*a + w*b) = -1):
      //   v1 = u*s + b*k
      //   v2 = w*s - a*k
      // Then c1*v1 + c2*v2 = g*(a*v1 + b*v2) = g*s.
      const sub1=new Map([[sVar,u],[kVar,b]]);
      const sub2=new Map([[sVar,w],[kVar,-a]]);
      backSubst.push({target:v1,coeffs:sub1,rhs:zero});
      backSubst.push({target:v2,coeffs:sub2,rhs:zero});
      activeVars.delete(v1);activeVars.delete(v2);
      activeVars.add(sVar);activeVars.add(kVar);
      if(activeVars.size>MAX_VARS+4){diophOk=false;break;}
      curEqs=curEqs.map(r=>substInRow(substInRow(r,v1,sub1,zero),v2,sub2,zero));
      const rebuilt=[],rk=new Set();
      for(const r of curIneqs){
        const sr=substInRow(substInRow(r,v1,sub1,zero),v2,sub2,zero);
        const rr=reduceIneqRow(sr.coeffs,sr.rhs);
        if(rr==="infeasible"){diophOk=false;break;}
        if(!rr)continue;
        const k=rowKey(rr);
        if(!rk.has(k)){rk.add(k);rebuilt.push(rr);}
      }
      curIneqs=rebuilt;
      if(diophOk&&curNes.length){
        const rebuiltNe=[];
        for(const r of curNes){
          const sr=substInRow(substInRow(r,v1,sub1,zero),v2,sub2,zero);
          const rr=reduceNeRow(sr.coeffs,sr.rhs);
          if(rr==="infeasible"){diophOk=false;break;}
          if(rr)rebuiltNe.push(rr);
        }
        curNes=rebuiltNe;
      }
    }
    if(!diophOk)continue;

    // Re-tighten inequalities with any residual disequalities after Phase 1 elimination.
    if(curNes.length&&curIneqs.length){
      const t=tightenWithNe(curIneqs,curNes);
      if(t==="infeasible")continue;
      curIneqs=t.ineqs;curNes=t.nes;
    }

    // Phase 2: Symbolic Fourier-Motzkin elimination over remaining activeVars.
    // Record both elimination steps and unimodular Bezout substitutions in ONE
    // unified trace so LIFO Phase 3 always resolves variables in dependency order.
    let currentRows=pruneDominated(curIneqs);
    let activeNes=curNes.slice();
    const trace=[];
    let eliminatedOk=true,unimodSteps=0;

    while(activeVars.size>1){
      let best=null;
      for(const v of activeVars){
        const pos=[],negRows=[],zeroRows=[];
        for(const r of currentRows){
          const c=r.coeffs.get(v)??0n;
          if(c>0n)pos.push(r);
          else if(c<0n)negRows.push(r);
          else zeroRows.push(r);
        }
        const posUnit=pos.every(r=>r.coeffs.get(v)===1n);
        const negUnit=negRows.every(r=>r.coeffs.get(v)===-1n);
        if(!posUnit&&!negUnit)continue;
        const tier=posUnit&&negUnit?0:1;
        const cost=pos.length*negRows.length;
        const deg=pos.length+negRows.length;
        if(!best||tier<best.tier||(tier===best.tier&&(cost<best.cost||(cost===best.cost&&deg<best.deg)))){
          best={v,pos,neg:negRows,zero:zeroRows,tier,cost,deg};
        }
      }
      if(!best){
        let bestPair=null;
        if(unimodSteps<8){
          const varDeg=new Map();
          for(const r of currentRows){
            for(const v of r.coeffs.keys())varDeg.set(v,(varDeg.get(v)??0)+1);
          }
          for(const r of currentRows){
            if(r.coeffs.size<2)continue;
            const arr=[...r.coeffs.entries()];
            for(let i=0;i<arr.length;i++){
              for(let j=i+1;j<arr.length;j++){
                const [v1,c1]=arr[i],[v2,c2]=arr[j];
                const a1=c1<0n?-c1:c1,a2=c2<0n?-c2:c2;
                if(a1<2n||a2<2n)continue;
                const d=gcdBigInt(a1,a2);
                if(d>=a1&&d>=a2)continue;
                // Prefer pairs involving free / lower-degree variables to avoid
                // coupling extra bound rows into the Bezout substitution.
                const degSum=(varDeg.get(v1)??0)+(varDeg.get(v2)??0);
                const score=a1+a2;
                if(!bestPair||d<bestPair.d||(d===bestPair.d&&(degSum<bestPair.degSum||(degSum===bestPair.degSum&&score<bestPair.score)))){
                  bestPair={v1,c1,v2,c2,d,degSum,score};
                }
              }
            }
          }
        }
        if(!bestPair){eliminatedOk=false;break;}
        unimodSteps++;
        const {v1,c1,v2,c2,d}=bestPair;
        const a=c1/d,b=c2/d;
        const {u,v:w}=extGcdBigInt(a,b);
        const sVar="$__gs_us_"+(++freshId),kVar="$__gs_uk_"+(++freshId);
        const sub1=new Map([[sVar,u],[kVar,b]]);
        const sub2=new Map([[sVar,w],[kVar,-a]]);
        trace.push({kind:"subst",target:v1,coeffs:sub1,rhs:zero});
        trace.push({kind:"subst",target:v2,coeffs:sub2,rhs:zero});
        activeVars.delete(v1);activeVars.delete(v2);
        activeVars.add(sVar);activeVars.add(kVar);
        const rebuilt=[],rk=new Set();
        for(const r of currentRows){
          const sr=substInRow(substInRow(r,v1,sub1,zero),v2,sub2,zero);
          const rr=reduceIneqRow(sr.coeffs,sr.rhs);
          if(rr==="infeasible"){eliminatedOk=false;break;}
          if(!rr)continue;
          const k=rowKey(rr);
          if(!rk.has(k)){rk.add(k);rebuilt.push(rr);}
        }
        if(!eliminatedOk)break;
        if(activeNes.length){
          const rebuiltNe=[];
          for(const r of activeNes){
            const sr=substInRow(substInRow(r,v1,sub1,zero),v2,sub2,zero);
            const rr=reduceNeRow(sr.coeffs,sr.rhs);
            if(rr==="infeasible"){eliminatedOk=false;break;}
            if(rr)rebuiltNe.push(rr);
          }
          if(!eliminatedOk)break;
          activeNes=rebuiltNe;
        }
        currentRows=pruneDominated(rebuilt);
        continue;
      }
      const {v,pos,neg:negRows,zero:zeroRows}=best;
      const nextRows=zeroRows.slice();
      const nextKeys=new Set(nextRows.map(rowKey));
      for(const p of pos){
        const b=p.coeffs.get(v);
        for(const q of negRows){
          const a=-q.coeffs.get(v);
          const coeffs=new Map();
          for(const [u,cu] of p.coeffs)if(u!==v)coeffs.set(u,(coeffs.get(u)??0n)+a*cu);
          for(const [u,cu] of q.coeffs)if(u!==v)coeffs.set(u,(coeffs.get(u)??0n)+b*cu);
          const rhs=add(scale(p.rhs,a),scale(q.rhs,b));
          const reduced=reduceIneqRow(coeffs,rhs);
          if(reduced==="infeasible"){eliminatedOk=false;break;}
          if(!reduced)continue;
          const key=rowKey(reduced);
          if(!nextKeys.has(key)){
            nextKeys.add(key);nextRows.push(reduced);
            if(nextRows.length>MAX_ROWS){eliminatedOk=false;break;}
          }
        }
        if(!eliminatedOk)break;
      }
      if(!eliminatedOk)break;
      const vNes=[],restNes=[];
      for(const nr of activeNes){
        if(nr.coeffs.has(v))vNes.push(nr);
        else restNes.push(nr);
      }
      activeNes=restNes;
      trace.push({kind:"elim",v,pos,neg:negRows,nes:vNes});
      activeVars.delete(v);
      currentRows=pruneDominated(nextRows);
    }
    if(!eliminatedOk)continue;

    if(activeVars.size===1){
      const lastVar=[...activeVars][0];
      const lastPos=[],lastNeg=[];
      for(const r of currentRows){
        const c=r.coeffs.get(lastVar)??0n;
        if(c>0n)lastPos.push(r);
        else if(c<0n)lastNeg.push(r);
      }
      trace.push({kind:"elim",v:lastVar,pos:lastPos,neg:lastNeg,nes:activeNes});
    }

    // Phase 3: Unified LIFO back-substitution (interleaving FM eliminations
    // and Phase 2 unimodular substitutions in exact reverse dependency order).
    function solveBackSubst(allowKeepBase){
      const vals=new Map();
      let ok=true,usedScaled=false;
      for(let idx=trace.length-1;idx>=0;idx--){
        const step=trace[idx];
        if(step.kind==="subst"){
          let val=step.rhs;
          for(const [u,cu] of step.coeffs){
            const uv=vals.get(u);
            if(!uv){ok=false;break;}
            val=add(val,scale(uv,cu));
          }
          if(!ok)break;
          vals.set(step.target,simplifyAffine(val));
          continue;
        }
        const {v,pos,neg:negRows}=step;
        const vNode={op:"var",type:"int",name:v};
        const lowers=[],uppers=[],lowerKeys=new Set(),upperKeys=new Set();
        let nonUnitLower=false,nonUnitUpper=false;
        const rawLowerChecks=[],rawUpperChecks=[];

        function substOther(row){
          let sum=zero;
          for(const [u,cu] of row.coeffs){
            if(u===v)continue;
            const uv=vals.get(u);
            if(!uv){ok=false;return zero;}
            sum=add(sum,scale(uv,cu));
          }
          return simplifyAffine(sum);
        }

        for(const p of pos){
          const b=p.coeffs.get(v);
          const boundExpr=simplifyAffine(sub(p.rhs,substOther(p)));
          if(!ok)break;
          if(b===1n){
            const k=nativeExpressionObjectHash(boundExpr);
            if(!upperKeys.has(k)){upperKeys.add(k);uppers.push(boundExpr);}
          }else{
            const divExpr=exactAffineDiv(boundExpr,b,"floor");
            if(divExpr&&divExpr!=="infeasible"){
              const k=nativeExpressionObjectHash(divExpr);
              if(!upperKeys.has(k)){upperKeys.add(k);uppers.push(divExpr);}
            }else{
              const scaled=isolate({op:"lte",type:"bool",args:[operation("mul","int",literal(b),vNode),boundExpr]},v);
              if(scaled?.kind==="upper"){
                const expr=simplifyAffine(scaled.expression);
                const k=nativeExpressionObjectHash(expr);
                if(!upperKeys.has(k)){upperKeys.add(k);uppers.push(expr);}
              }else{
                nonUnitUpper=true;
                rawUpperChecks.push({coeff:b,rhs:boundExpr});
              }
            }
          }
        }
        if(!ok)break;
        for(const q of negRows){
          const a=-q.coeffs.get(v);
          const boundExpr=simplifyAffine(sub(substOther(q),q.rhs));
          if(!ok)break;
          if(a===1n){
            const k=nativeExpressionObjectHash(boundExpr);
            if(!lowerKeys.has(k)){lowerKeys.add(k);lowers.push(boundExpr);}
          }else{
            const divExpr=exactAffineDiv(boundExpr,a,"ceil");
            if(divExpr&&divExpr!=="infeasible"){
              const k=nativeExpressionObjectHash(divExpr);
              if(!lowerKeys.has(k)){lowerKeys.add(k);lowers.push(divExpr);}
            }else{
              const scaled=isolate({op:"gte",type:"bool",args:[operation("mul","int",literal(a),vNode),boundExpr]},v);
              if(scaled?.kind==="lower"){
                const expr=simplifyAffine(scaled.expression);
                const k=nativeExpressionObjectHash(expr);
                if(!lowerKeys.has(k)){lowerKeys.add(k);lowers.push(expr);}
              }else{
                nonUnitLower=true;
                rawLowerChecks.push({coeff:a,rhs:boundExpr});
              }
            }
          }
        }
        if(!ok)break;

        // One-sided unbounded scaled witness theorem:
        // If a*v >= E (a >= 1) and v has NO upper bounds, v = max(E, 0) satisfies a*v >= v >= E.
        // Dually, if b*v <= F (b >= 1) and v has NO lower bounds, v = min(F, 0) satisfies b*v <= v <= F.
        const hasAnyUpper=uppers.length>0||nonUnitUpper;
        const hasAnyLower=lowers.length>0||nonUnitLower;
        if(nonUnitLower&&!hasAnyUpper){
          usedScaled=true;
          const zk=nativeExpressionObjectHash(zero);
          if(!lowerKeys.has(zk)){lowerKeys.add(zk);lowers.push(zero);}
          for(const {rhs} of rawLowerChecks){
            const k=nativeExpressionObjectHash(rhs);
            if(!lowerKeys.has(k)){lowerKeys.add(k);lowers.push(rhs);}
          }
          nonUnitLower=false;
        }else if(nonUnitUpper&&!hasAnyLower){
          usedScaled=true;
          const zk=nativeExpressionObjectHash(zero);
          if(!upperKeys.has(zk)){upperKeys.add(zk);uppers.push(zero);}
          for(const {rhs} of rawUpperChecks){
            const k=nativeExpressionObjectHash(rhs);
            if(!upperKeys.has(k)){upperKeys.add(k);uppers.push(rhs);}
          }
          nonUnitUpper=false;
        }

        const L=lowers.length?reduce(lowers,maximum):null;
        const U=uppers.length?reduce(uppers,minimum):null;
        const isOrig=localBaseIndex.has(v);
        const b0=isOrig?simplifyAffine(base(localBaseIndex.get(v))):zero;
        const keepBase=allowKeepBase&&isOrig;
        let chosen=null;

        if(!nonUnitLower&&!nonUnitUpper){
          if(keepBase){
            chosen=L&&U?minimum(maximum(b0,L),U):L?maximum(b0,L):U?minimum(b0,U):b0;
          }else{
            chosen=L&&U?(lowers.length<=uppers.length?L:U):L?L:U?U:b0;
          }
        }else if(!nonUnitLower&&nonUnitUpper&&L){
          if(keepBase){
            const conds=rawUpperChecks.map(c=>operation("lte","bool",scale(b0,c.coeff),c.rhs));
            if(L)conds.push(operation("gte","bool",b0,L));
            if(U)conds.push(operation("lte","bool",b0,U));
            const okCond=reduce(conds,(x,y)=>operation("and","bool",x,y));
            chosen=operation("if","int",okCond,b0,L);
          }else{
            chosen=L;
          }
        }else if(nonUnitLower&&!nonUnitUpper&&U){
          if(keepBase){
            const conds=rawLowerChecks.map(c=>operation("gte","bool",scale(b0,c.coeff),c.rhs));
            if(L)conds.push(operation("gte","bool",b0,L));
            if(U)conds.push(operation("lte","bool",b0,U));
            const okCond=reduce(conds,(x,y)=>operation("and","bool",x,y));
            chosen=operation("if","int",okCond,b0,U);
          }else{
            chosen=U;
          }
        }else{
          ok=false;break;
        }
        // Unit-Shift Disequality Witness: if residual affine disequalities c*v != E remain on v,
        // shift monotonically by +1 (from L or unbounded) or -1 (from U) whenever c*chosen == E.
        if(step.nes&&step.nes.length){
          if(nonUnitLower||nonUnitUpper){ok=false;break;}
          const activeChecks=[];
          for(const nr of step.nes){
            const c=nr.coeffs.get(v);
            if(!c)continue;
            const rhsExpr=simplifyAffine(sub(nr.rhs,substOther(nr)));
            if(!ok)break;
            const absC=c<0n?-c:c;
            if(absC>1n){
              const divE=exactAffineDiv(rhsExpr,absC,"exact");
              if(divE==="infeasible")continue; // c*v != rhsExpr holds for all integers v
            }
            activeChecks.push({c,rhs:rhsExpr});
          }
          if(!ok)break;
          if(activeChecks.length>2){ok=false;break;}
          if(activeChecks.length){
            const pickedUpper=U&&chosen===U&&!L;
            const pickedUpperOfBoth=U&&L&&chosen===U&&lowers.length>uppers.length;
            const delta=(pickedUpper||pickedUpperOfBoth)?literal(-1n):one;
            let cur=simplifyAffine(chosen);
            for(let stepIdx=0;stepIdx<activeChecks.length;stepIdx++){
              const eqConds=[];
              for(const chk of activeChecks){
                const lhs=simplifyAffine(scale(cur,chk.c));
                const diff=simplifyAffine(sub(lhs,chk.rhs));
                if(integer(diff)){
                  if(BigInt(diff.value)===0n){eqConds.length=0;eqConds.push({op:"literal",type:"bool",value:true});break;}
                  continue;
                }
                eqConds.push(operation("eq","bool",lhs,chk.rhs));
              }
              if(!eqConds.length)break;
              const hit=eqConds.length===1&&eqConds[0].op==="literal"&&eqConds[0].value===true
                ?null
                :reduce(eqConds,(a,b)=>operation("or","bool",a,b));
              const shifted=simplifyAffine(add(cur,delta));
              cur=hit===null?shifted:operation("if","int",hit,shifted,cur);
            }
            chosen=cur;
          }
        }
        vals.set(v,simplifyAffine(chosen));
      }
      return {ok,vals,usedScaled};
    }

    const hadUnimod=backSubst.length>0||trace.some(s=>s.kind==="subst")||neRows.length>0;
    let solved=solveBackSubst(preserveBaseline&&!hadUnimod);
    if(!solved.ok)continue;
    let usedGuard=hadUnimod;
    // When guarded repair hits one-sided scaled bounds (e.g. 2*x + y >= b, x + 2*y >= a),
    // clamping each variable individually explodes verifier branches. Instead guard the
    // branch-minimal witness with a single baseOk predicate (identical baseline preservation).
    if(preserveBaseline&&!hadUnimod&&solved.usedScaled){
      const minimal=solveBackSubst(false);
      if(minimal.ok){solved=minimal;usedGuard=true;}
    }
    const localValues=solved.vals;
    let backOk=true;

    // Replay Phase 1 Diophantine / equality substitutions in reverse LIFO order.
    for(let i=backSubst.length-1;i>=0;i--){
      const {target,coeffs,rhs}=backSubst[i];
      let val=rhs;
      for(const [u,cu] of coeffs){
        const uv=localValues.get(u);
        if(!uv){backOk=false;break;}
        val=add(val,scale(uv,cu));
      }
      if(!backOk)break;
      localValues.set(target,simplifyAffine(val));
    }
    if(!backOk)continue;

    let baseOk=null;
    if(preserveBaseline&&usedGuard){
      const checks=[];
      const evalAtBase=row=>{
        let sum=zero;
        for(const [u,cu] of row.coeffs){
          const idx=localBaseIndex.get(u);
          if(idx===undefined)return null;
          sum=add(sum,scale(simplifyAffine(base(idx)),cu));
        }
        return simplifyAffine(sum);
      };
      for(const r of eqRows){
        const lhs=evalAtBase(r);
        if(lhs)checks.push(operation("eq","bool",lhs,r.rhs));
      }
      for(const r of ineqRows){
        const lhs=evalAtBase(r);
        if(lhs)checks.push(operation("lte","bool",lhs,r.rhs));
      }
      for(const r of neRows){
        const lhs=evalAtBase(r);
        if(lhs)checks.push(operation("ne","bool",lhs,r.rhs));
      }
      if(checks.length)baseOk=reduce(checks,(a,b)=>operation("and","bool",a,b));
    }

    for(const {field,index} of local){
      if(!localValues.has(field.name)){backOk=false;break;}
      const synth=localValues.get(field.name);
      values.set(field.name,baseOk?operation("if","int",baseOk,simplifyAffine(base(index)),synth):synth);
    }
  }

  if(values.size)return values;
}
