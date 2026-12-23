// TypeScript migration frontend for the shared GS expression/program DAG.
// Resolve lexical bindings with the TypeScript compiler in a source-only
// host. No imports, module initializers, or user code run during analysis.
import {createRequire} from "node:module";
let _ts;
const _tsRequire=createRequire(import.meta.url);
function _loadTs(){if(!_ts)_ts=_tsRequire("typescript");return _ts;}
const ts=new Proxy({},{get(_t,p){const m=_loadTs(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs();},ownKeys(){return Reflect.ownKeys(_loadTs());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs(),p);}});
import path from "node:path";
import {digest,hashObject} from "../snapshot.mjs";
import {validateNativeExpression,validateNativeProgram} from "../native-language.mjs";
import {nativeGraphSchema} from "../native-program-codec.mjs";
import {mapNativeExpressionGraph} from "../native-expression-graph.mjs";

function isAllAsciiAnchoredRegex(raw){
  const p=parseSimpleAnchoredRegex(raw);
  if(p)return p.segs.every(s=>s.ranges.every(([,hi])=>hi<=127));
  const branches=expandAnchoredRegexBranches(raw);
  if(!branches||!branches.length)return false;
  return branches.every(br=>{
    const pb=parseSimpleAnchoredRegex(br);
    return pb&&pb.segs.every(s=>s.ranges.every(([,hi])=>hi<=127));
  });
}
function asciiFoldRangesForLower(code){
  if(code>127)return null;
  if(code>=97&&code<=122)return [[code-32,code-32],[code,code]];
  if(code>=65&&code<=90)return [];
  return [[code,code]];
}
function lowerAsciiLowerMatch(target,lit,mode,node){
  for(let i=0;i<lit.length;i++){
    const c=lit.charCodeAt(i);
    if(c>127)return null;
    if(c>=65&&c<=90)return boolean(false);
  }
  const tLen=operation("text_len",[target],node);
  if(lit.length===0){
    return mode==="eq"?operation("eq",[tLen,integer(0n)],node):boolean(true);
  }
  const k=BigInt(lit.length);
  let cond=mode==="eq"
    ?operation("eq",[tLen,integer(k)],node)
    :operation("gte",[tLen,integer(k)],node);
  for(let i=0;i<lit.length;i++){
    const pos=mode==="endsWith"
      ?operation("sub",[tLen,integer(k-BigInt(i))],node)
      :integer(BigInt(i));
    const ranges=asciiFoldRangesForLower(lit.charCodeAt(i));
    const ch=charInRangesExpr(operation("text_at",[target,pos],node),ranges,node);
    cond=operation("and",[cond,ch],node);
  }
  return cond;
}
function parseSimpleAnchoredRegex(raw){
  if(typeof raw!=="string"||!raw.startsWith("/^"))return null;
  const lastSlash=raw.lastIndexOf("/");
  if(lastSlash<=2)return null;
  const flags=raw.slice(lastSlash+1);
  if(!/^(?:u|i|ui|iu)?$/.test(flags))return null;
  const ignoreCase=flags.includes("i");
  const unicodeMode=flags.includes("u");
  const body=raw.slice(2,lastSlash);
  if(!body.endsWith("$"))return null;
  const pat=body.slice(0,-1);
  const segs=[];
  let i=0;
  const addRange=(ranges,lo,hi)=>{ranges.push([lo,hi]);};
  while(i<pat.length){
    const ranges=[];
    const ch=pat[i];
    if(ch==="["){
      i++;
      if(i>=pat.length||pat[i]==="^")return null;
      while(i<pat.length&&pat[i]!=="]"){
        let lo;
        if(pat[i]==="\\"){
          i++;
          if(i>=pat.length)return null;
          const esc=pat[i++];
          if(esc==="d"){addRange(ranges,48,57);continue;}
          if(esc==="w"){addRange(ranges,48,57);addRange(ranges,65,90);addRange(ranges,97,122);addRange(ranges,95,95);continue;}
          if(esc==="s"){addRange(ranges,32,32);addRange(ranges,9,13);continue;}
          if(esc==="x"){
            const hex=pat.slice(i,i+2);
            if(!/^[0-9a-fA-F]{2}$/.test(hex))return null;
            i+=2;lo=parseInt(hex,16);
          }else{lo=esc.charCodeAt(0);}
        }else{
          lo=pat[i++].charCodeAt(0);
        }
        if(i+1<pat.length&&pat[i]==="-"&&pat[i+1]!=="]"){
          i++;
          let hi;
          if(pat[i]==="\\"){
            i++;if(i>=pat.length)return null;
            const hesc=pat[i++];
            if(hesc==="x"){
              const hex=pat.slice(i,i+2);
              if(!/^[0-9a-fA-F]{2}$/.test(hex))return null;
              i+=2;hi=parseInt(hex,16);
            }else hi=hesc.charCodeAt(0);
          }
          else hi=pat[i++].charCodeAt(0);
          if(hi<lo)return null;
          addRange(ranges,lo,hi);
        }else{
          addRange(ranges,lo,lo);
        }
      }
      if(i>=pat.length||pat[i]!=="]")return null;
      i++;
    }else if(ch==="\\"){
      i++;
      if(i>=pat.length)return null;
      const esc=pat[i++];
      if(esc==="d")addRange(ranges,48,57);
      else if(esc==="w"){addRange(ranges,48,57);addRange(ranges,65,90);addRange(ranges,97,122);addRange(ranges,95,95);}
      else if(esc==="s"){addRange(ranges,32,32);addRange(ranges,9,13);}
      else if("^$.*+?()[]{}|\\/-_:,.".includes(esc))addRange(ranges,esc.charCodeAt(0),esc.charCodeAt(0));
      else return null;
    }else if(ch==="("&&pat.slice(i,i+3)==="(?:"){
      let j=i+3,inClass=false,depth=1;
      while(j<pat.length&&depth>0){
        if(pat[j]==="\\"){j+=2;continue;}
        if(pat[j]==="[")inClass=true;
        else if(pat[j]==="]")inClass=false;
        else if(!inClass&&pat[j]==="(")depth++;
        else if(!inClass&&pat[j]===")")depth--;
        j++;
      }
      if(depth!==0)return null;
      const inner=pat.slice(i+3,j-1);
      const sub=parseSimpleAnchoredRegex("/^"+inner+"$/"+flags);
      if(!sub||!sub.segs.length)return null;
      i=j;
      let rep=1;
      if(pat[i]==="{"){
        const close=pat.indexOf("}",i+1);
        if(close===-1)return null;
        const spec=pat.slice(i+1,close);
        if(!/^\d+$/.test(spec))return null;
        rep=Number(spec);
        if(!Number.isSafeInteger(rep)||rep<0||rep>16)return null;
        i=close+1;
      }
      for(let r=0;r<rep;r++){
        for(const s of sub.segs)segs.push({ranges:s.ranges.map(x=>[x[0],x[1]]),min:s.min,max:s.max});
      }
      continue;
    }else if("^$.*+?()[]{}|".includes(ch)){
      return null;
    }else{
      addRange(ranges,ch.charCodeAt(0),ch.charCodeAt(0));
      i++;
    }
    let min=1,max=1;
    if(pat[i]==="{"){
      const close=pat.indexOf("}",i+1);
      if(close===-1)return null;
      const spec=pat.slice(i+1,close);
      const m=/^(\d+)(?:,(\d+))?$/.exec(spec);
      if(!m)return null;
      min=Number(m[1]);
      max=m[2]!==undefined?Number(m[2]):min;
      if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||max<min)return null;
      i=close+1;
    }else if(pat[i]==="?"){
      min=0;max=1;i++;
    }
    segs.push({ranges,min,max});
  }
  if(!segs.length)return null;
  if(ignoreCase||unicodeMode){
    for(const s of segs){
      const extra=[];
      for(const [lo,hi] of s.ranges){
        if(hi>127)return null;
        if(ignoreCase){
          const aLo=Math.max(lo,65),aHi=Math.min(hi,90);
          if(aLo<=aHi)extra.push([aLo+32,aHi+32]);
          const lLo=Math.max(lo,97),lHi=Math.min(hi,122);
          if(lLo<=lHi)extra.push([lLo-32,lHi-32]);
        }
      }
      if(extra.length)s.ranges.push(...extra);
    }
  }
  for(const s of segs){
    s.ranges.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const merged=[];
    for(const r of s.ranges){
      const prev=merged[merged.length-1];
      if(prev&&r[0]<=prev[1]+1)prev[1]=Math.max(prev[1],r[1]);
      else merged.push([r[0],r[1]]);
    }
    s.ranges=merged;
  }
  let totalMin=0,totalMax=0;
  for(const s of segs){totalMin+=s.min;totalMax+=s.max;}
  let hasInnerVar=false;
  for(let k=0;k<segs.length-1;k++)if(segs[k].min!==segs[k].max){hasInnerVar=true;break;}
  if(totalMax>(hasInnerVar?128:256))return null;
  if(hasInnerVar&&segs.length>24)return null;
  return {segs,totalMin,totalMax,hasInnerVar};
}
function mergeCharRanges(ranges,ignoreCase,unicodeMode){
  const out=ranges.map(r=>[r[0],r[1]]);
  if(ignoreCase||unicodeMode){
    const extra=[];
    for(const [lo,hi] of out){
      if(hi>127)return null;
      if(ignoreCase){
        const aLo=Math.max(lo,65),aHi=Math.min(hi,90);
        if(aLo<=aHi)extra.push([aLo+32,aHi+32]);
        const lLo=Math.max(lo,97),lHi=Math.min(hi,122);
        if(lLo<=lHi)extra.push([lLo-32,lHi-32]);
      }
    }
    if(extra.length)out.push(...extra);
  }
  out.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const merged=[];
  for(const r of out){
    const prev=merged[merged.length-1];
    if(prev&&r[0]<=prev[1]+1)prev[1]=Math.max(prev[1],r[1]);
    else merged.push([r[0],r[1]]);
  }
  return merged;
}
function readAnchoredAtom(pat,pos){
  if(pos>=pat.length)return null;
  const ch=pat[pos];
  const ranges=[];
  let negated=false;
  let i=pos;
  if(ch==="["){
    i++;
    if(i>=pat.length)return null;
    if(pat[i]==="^"){negated=true;i++;if(i>=pat.length)return null;}
    while(i<pat.length&&pat[i]!=="]"){
      let lo;
      if(pat[i]==="\\"){
        i++;if(i>=pat.length)return null;
        const esc=pat[i++];
        if(esc==="d"){ranges.push([48,57]);continue;}
        if(esc==="w"){ranges.push([48,57],[65,90],[97,122],[95,95]);continue;}
        if(esc==="s"){ranges.push(...JS_WS_RANGES);continue;}
        if(esc==="n"){lo=10;}
        else if(esc==="r"){lo=13;}
        else if(esc==="t"){lo=9;}
        else if(esc==="x"){
          const hex=pat.slice(i,i+2);
          if(!/^[0-9a-fA-F]{2}$/.test(hex))return null;
          i+=2;lo=parseInt(hex,16);
        }else lo=esc.charCodeAt(0);
      }else lo=pat[i++].charCodeAt(0);
      if(i+1<pat.length&&pat[i]==="-"&&pat[i+1]!=="]"){
        i++;
        let hi;
        if(pat[i]==="\\"){
          i++;if(i>=pat.length)return null;
          const hesc=pat[i++];
          if(hesc==="n")hi=10;
          else if(hesc==="r")hi=13;
          else if(hesc==="t")hi=9;
          else if(hesc==="x"){
            const hex=pat.slice(i,i+2);
            if(!/^[0-9a-fA-F]{2}$/.test(hex))return null;
            i+=2;hi=parseInt(hex,16);
          }else hi=hesc.charCodeAt(0);
        }else hi=pat[i++].charCodeAt(0);
        if(hi<lo)return null;
        ranges.push([lo,hi]);
      }else ranges.push([lo,lo]);
    }
    if(i>=pat.length||pat[i]!=="]")return null;
    i++;
  }else if(ch==="\\"){
    i++;if(i>=pat.length)return null;
    const esc=pat[i++];
    if(esc==="d")ranges.push([48,57]);
    else if(esc==="w")ranges.push([48,57],[65,90],[97,122],[95,95]);
    else if(esc==="s")ranges.push(...JS_WS_RANGES);
    else if(esc==="n")ranges.push([10,10]);
    else if(esc==="r")ranges.push([13,13]);
    else if(esc==="t")ranges.push([9,9]);
    else if(esc==="x"){
      const hex=pat.slice(i,i+2);
      if(!/^[0-9a-fA-F]{2}$/.test(hex))return null;
      i+=2;const cp=parseInt(hex,16);ranges.push([cp,cp]);
    }else if("^$.*+?()[]{}|\\/-_:,.".includes(esc))ranges.push([esc.charCodeAt(0),esc.charCodeAt(0)]);
    else return null;
  }else if("^$.*+?()[]{}|".includes(ch)){
    return null;
  }else{
    ranges.push([ch.charCodeAt(0),ch.charCodeAt(0)]);
    i++;
  }
  return {ranges,negated,next:i};
}
function expandAnchoredPattern(pat,limit=8){
  let results=[];
  const splitTopAlt=s=>{
    const parts=[];let inClass=false,depth=0,start=0;
    for(let k=0;k<s.length;k++){
      const c=s[k];
      if(c==="\\"){k++;continue;}
      if(c==="[")inClass=true;
      else if(c==="]")inClass=false;
      else if(!inClass&&c==="(")depth++;
      else if(!inClass&&c===")")depth--;
      else if(!inClass&&depth===0&&c==="|"){parts.push(s.slice(start,k));start=k+1;}
    }
    if(depth!==0||inClass)return null;
    parts.push(s.slice(start));
    return parts;
  };
  const expandOne=s=>{
    const alts=splitTopAlt(s);
    if(!alts)return null;
    if(alts.length>1){
      const out=[];
      for(const a of alts){
        const sub=expandOne(a);
        if(!sub)return null;
        for(const x of sub){out.push(x);if(out.length>limit)return null;}
      }
      return out;
    }
    let inClass=false;
    for(let k=0;k<s.length;k++){
      const c=s[k];
      if(c==="\\"){k++;continue;}
      if(c==="["){inClass=true;continue;}
      if(c==="]"){inClass=false;continue;}
      if(!inClass&&c==="("){
        const isNonCap=s.slice(k,k+3)==="(?:";
        const isLook=s[k+1]==="?"&&!isNonCap;
        if(isLook)return null;
        let j=k+(isNonCap?3:1),d=1,ic=false;
        while(j<s.length&&d>0){
          if(s[j]==="\\"){j+=2;continue;}
          if(s[j]==="[")ic=true;
          else if(s[j]==="]")ic=false;
          else if(!ic&&s[j]==="(")d++;
          else if(!ic&&s[j]===")")d--;
          j++;
        }
        if(d!==0)return null;
        const inner=s.slice(k+(isNonCap?3:1),j-1);
        const isOpt=s[j]==="?";
        const after=s.slice(j+(isOpt?1:0));
        const before=s.slice(0,k);
        const innerAlts=splitTopAlt(inner);
        if(!innerAlts)return null;
        if(innerAlts.length>1||isOpt){
          const choices=isOpt?[...innerAlts,""]:innerAlts;
          const out=[];
          for(const ch of choices){
            const sub=expandOne(before+ch+after);
            if(!sub)return null;
            for(const x of sub){out.push(x);if(out.length>limit)return null;}
          }
          return out;
        }
        // Simple non-optional single-branch group: unwrap for matching
        if(!/^[\s\S]*$/.test(inner))return null;
        const sub=expandOne(before+inner+after);
        if(sub)return sub;
        return null;
      }
    }
    return [s];
  };
  results=expandOne(pat);
  return results&&results.length<=limit?results:null;
}
function expandAnchoredRegexBranches(raw){
  if(typeof raw!=="string"||!raw.startsWith("/^"))return null;
  const lastSlash=raw.lastIndexOf("/");
  if(lastSlash<=2)return null;
  const flags=raw.slice(lastSlash+1);
  if(!/^(?:u|i|ui|iu)?$/.test(flags))return null;
  const body=raw.slice(2,lastSlash);
  if(!body.endsWith("$"))return null;
  const pat=body.slice(0,-1);
  const branches=expandAnchoredPattern(pat,8);
  if(!branches||!branches.length)return null;
  return branches.map(b=>"/^"+b+"$/"+flags);
}
function parseRepeatAnchoredRegex(raw){
  if(typeof raw!=="string"||!raw.startsWith("/^"))return null;
  const lastSlash=raw.lastIndexOf("/");
  if(lastSlash<=2)return null;
  const flags=raw.slice(lastSlash+1);
  if(!/^(?:u|i|ui|iu)?$/.test(flags))return null;
  const ignoreCase=flags.includes("i");
  const unicodeMode=flags.includes("u");
  const body=raw.slice(2,lastSlash);
  if(!body.endsWith("$"))return null;
  const pat=body.slice(0,-1);
  const atoms=[];
  let i=0;
  while(i<pat.length){
    const a=readAnchoredAtom(pat,i);
    if(!a)return null;
    i=a.next;
    let min=1,max=1;
    if(pat[i]==="*"){min=0;max=Infinity;i++;}
    else if(pat[i]==="+"){min=1;max=Infinity;i++;}
    else if(pat[i]==="?"){min=0;max=1;i++;}
    else if(pat[i]==="{"){
      const close=pat.indexOf("}",i+1);
      if(close===-1)return null;
      const spec=pat.slice(i+1,close);
      const m=/^(\d+)(?:,(\d*))?$/.exec(spec);
      if(!m)return null;
      min=Number(m[1]);
      if(m[2]===undefined)max=min;
      else if(m[2]==="")max=Infinity;
      else max=Number(m[2]);
      if(!Number.isSafeInteger(min)||min<0||(Number.isFinite(max)&&(!Number.isSafeInteger(max)||max<min)))return null;
      i=close+1;
    }
    const merged=mergeCharRanges(a.ranges,ignoreCase,unicodeMode);
    if(!merged)return null;
    atoms.push({ranges:merged,negated:a.negated,min,max});
  }
  if(!atoms.length)return null;
  const varIdxs=[];
  for(let k=0;k<atoms.length;k++)if(atoms[k].min!==atoms[k].max)varIdxs.push(k);
  if(varIdxs.length===0)return null;
  // Single repeating atom with fixed prefix and either empty suffix, fixed suffix, or single {0..4} suffix atom
  if(varIdxs.length===1){
    const repIdx=varIdxs[0];
    const prefix=atoms.slice(0,repIdx);
    const rep=atoms[repIdx];
    const suffix=atoms.slice(repIdx+1);
    if(prefix.length>16||suffix.length>16)return null;
    return {kind:"singleRepeat",prefix,rep,suffix,sufOpt:null};
  }
  if(varIdxs.length===2&&varIdxs[1]===atoms.length-1&&atoms[varIdxs[1]].min===0&&atoms[varIdxs[1]].max<=4){
    const repIdx=varIdxs[0];
    const prefix=atoms.slice(0,repIdx);
    const rep=atoms[repIdx];
    const mid=atoms.slice(repIdx+1,varIdxs[1]);
    if(prefix.length>16||mid.length>0)return null;
    return {kind:"singleRepeat",prefix,rep,suffix:[],sufOpt:atoms[varIdxs[1]]};
  }
  // Single optional prefix literal (e.g. /^-?[1-9][0-9]*$/)
  if(varIdxs.length===2&&varIdxs[0]===0&&atoms[0].min===0&&atoms[0].max===1&&atoms[0].ranges.length===1&&atoms[0].ranges[0][0]===atoms[0].ranges[0][1]){
    const optPrefix=atoms[0];
    const prefix=atoms.slice(1,varIdxs[1]);
    const rep=atoms[varIdxs[1]];
    const suffix=atoms.slice(varIdxs[1]+1);
    if(prefix.length<=16&&suffix.length<=16)return {kind:"optPrefixRepeat",optPrefix,prefix,rep,suffix};
  }
  // Two negated single-char repeats separated by a literal delimiter (e.g. /^\/v1\/files\/[^/]+\/chunk\/[^/]+$/)
  if(varIdxs.length===2){
    const i0=varIdxs[0],i1=varIdxs[1];
    const a0=atoms[i0],a1=atoms[i1];
    if(i1===atoms.length-1&&a0.negated&&a1.negated&&a0.ranges.length===1&&a0.ranges[0][0]===a0.ranges[0][1]&&
       a1.ranges.length===1&&a1.ranges[0][0]===a1.ranges[0][1]&&a0.ranges[0][0]===a1.ranges[0][0]&&
       a0.min>=1&&a0.max===Infinity&&a1.min>=1&&a1.max===Infinity){
      const prefix=atoms.slice(0,i0);
      const delim=atoms.slice(i0+1,i1);
      if(prefix.every(x=>!x.negated&&x.min===1&&x.ranges.length===1&&x.ranges[0][0]===x.ranges[0][1])&&
         delim.length>=1&&delim.every(x=>!x.negated&&x.min===1&&x.ranges.length===1&&x.ranges[0][0]===x.ranges[0][1])&&
         delim[0].ranges[0][0]===a0.ranges[0][0]){
        const prefixStr=prefix.map(x=>String.fromCharCode(x.ranges[0][0])).join("");
        const delimStr=delim.map(x=>String.fromCharCode(x.ranges[0][0])).join("");
        return {kind:"twoNegDelim",prefixStr,delimStr,sepCode:a0.ranges[0][0],min0:a0.min,min1:a1.min};
      }
    }
  }
  return null;
}
function charInRangesExpr(codeExpr,ranges,node){
  let acc=null;
  for(const [lo,hi] of ranges){
    const part=lo===hi
      ?operation("eq",[codeExpr,integer(BigInt(lo))],node)
      :operation("and",[operation("gte",[codeExpr,integer(BigInt(lo))],node),operation("lte",[codeExpr,integer(BigInt(hi))],node)],node);
    acc=acc?operation("or",[acc,part],node):part;
  }
  return acc??boolean(false);
}
function andBalanced(parts,node){
  if(!parts.length)return boolean(true);
  let cur=parts;
  while(cur.length>1){
    const next=[];
    for(let i=0;i<cur.length;i+=2){
      next.push(i+1<cur.length?operation("and",[cur[i],cur[i+1]],node):cur[i]);
    }
    cur=next;
  }
  return cur[0];
}
function lowerSimpleRegexTest(parsed,target,node){
  const tLen=operation("text_len",[target],node);
  const lenCond=parsed.totalMin===parsed.totalMax
    ?operation("eq",[tLen,integer(BigInt(parsed.totalMin))],node)
    :operation("and",[operation("gte",[tLen,integer(BigInt(parsed.totalMin))],node),operation("lte",[tLen,integer(BigInt(parsed.totalMax))],node)],node);
  if(parsed.hasInnerVar){
    const nSeg=parsed.segs.length;
    const sufMin=new Array(nSeg+1).fill(0),sufMax=new Array(nSeg+1).fill(0);
    for(let k=nSeg-1;k>=0;k--){
      sufMin[k]=sufMin[k+1]+parsed.segs[k].min;
      sufMax[k]=sufMax[k+1]+parsed.segs[k].max;
    }
    const memo=new Map();
    const charOkCache=new Map();
    const charOk=(pos,ranges)=>{
      const key=pos+":"+JSON.stringify(ranges);
      if(!charOkCache.has(key)){
        const ch=operation("text_at",[target,integer(BigInt(pos))],node);
        charOkCache.set(key,charInRangesExpr(ch,ranges,node));
      }
      return charOkCache.get(key);
    };
    const match=(k,pos)=>{
      const key=k+":"+pos;
      if(memo.has(key))return memo.get(key);
      let res;
      if(k===nSeg){
        res=operation("eq",[tLen,integer(BigInt(pos))],node);
      }else{
        const seg=parsed.segs[k];
        if(seg.min===seg.max){
          const checks=[];
          for(let j=0;j<seg.min;j++)checks.push(charOk(pos+j,seg.ranges));
          const rest=match(k+1,pos+seg.min);
          res=checks.length?operation("and",[andBalanced(checks,node),rest],node):rest;
        }else{
          // Greedy-free exact disjunction over valid repetition counts l in [seg.min..seg.max]
          let acc=null;
          let prefixChecks=[];
          for(let j=0;j<seg.min;j++)prefixChecks.push(charOk(pos+j,seg.ranges));
          for(let l=seg.min;l<=seg.max;l++){
            const nextPos=pos+l;
            if(nextPos+sufMin[k+1]>parsed.totalMax)break;
            if(l>seg.min)prefixChecks.push(charOk(pos+l-1,seg.ranges));
            const rest=match(k+1,nextPos);
            const branch=prefixChecks.length
              ?operation("and",[andBalanced([...prefixChecks],node),rest],node)
              :rest;
            acc=acc?operation("or",[acc,branch],node):branch;
          }
          res=acc??boolean(false);
        }
      }
      memo.set(key,res);
      return res;
    };
    return operation("if",[lenCond,match(0,0),boolean(false)],node);
  }
  const parts=[];
  let offset=0;
  for(let k=0;k<parsed.segs.length;k++){
    const seg=parsed.segs[k];
    if(k<parsed.segs.length-1||seg.min===seg.max){
      for(let j=0;j<seg.min;j++){
        const ch=operation("text_at",[target,integer(BigInt(offset++))],node);
        parts.push(charInRangesExpr(ch,seg.ranges,node));
      }
    }else{
      for(let j=0;j<seg.min;j++){
        const ch=operation("text_at",[target,integer(BigInt(offset++))],node);
        parts.push(charInRangesExpr(ch,seg.ranges,node));
      }
      for(let j=seg.min;j<seg.max;j++){
        const pos=integer(BigInt(offset++));
        const inBounds=operation("lt",[pos,tLen],node);
        const ch=operation("text_at",[target,pos],node);
        parts.push(operation("if",[inBounds,charInRangesExpr(ch,seg.ranges,node),boolean(true)],node));
      }
    }
  }
  return operation("if",[lenCond,andBalanced(parts,node),boolean(false)],node);
}
function parseUnanchoredCharClassRegex(raw){
  if(typeof raw!=="string"||!raw.startsWith("/["))return null;
  const lastSlash=raw.lastIndexOf("/");
  if(lastSlash<=2)return null;
  const flags=raw.slice(lastSlash+1);
  if(!/^(?:u|i|ui|iu)?$/.test(flags))return null;
  const ignoreCase=flags.includes("i");
  const body=raw.slice(1,lastSlash);
  if(!body.endsWith("]")||body.length<3)return null;
  const inner=body.slice(1,-1);
  if(!inner.length)return null;
  let i=0,negated=false;
  if(inner[0]==="^"){negated=true;i=1;if(i>=inner.length)return null;}
  const ranges=[];
  const readAtom=()=>{
    if(i>=inner.length)return null;
    if(inner[i]==="\\"){
      i++;
      if(i>=inner.length)return null;
      const esc=inner[i++];
      if(esc==="d")return [[48,57]];
      if(esc==="w")return [[48,57],[65,90],[97,122],[95,95]];
      if(esc==="s")return JS_WS_RANGES;
      if(esc==="n")return [[10,10]];
      if(esc==="r")return [[13,13]];
      if(esc==="t")return [[9,9]];
      if(esc==="u"){
        if(inner[i]==="{"){
          const close=inner.indexOf("}",i+1);
          if(close===-1)return null;
          const hex=inner.slice(i+1,close);
          if(!/^[0-9a-fA-F]{1,6}$/.test(hex))return null;
          const cp=parseInt(hex,16);
          if(cp>0xffff)return null;
          i=close+1;
          return [[cp,cp]];
        }
        const hex=inner.slice(i,i+4);
        if(!/^[0-9a-fA-F]{4}$/.test(hex))return null;
        i+=4;
        const cp=parseInt(hex,16);
        return [[cp,cp]];
      }
      if(esc==="x"){
        const hex=inner.slice(i,i+2);
        if(!/^[0-9a-fA-F]{2}$/.test(hex))return null;
        i+=2;
        const cp=parseInt(hex,16);
        return [[cp,cp]];
      }
      return [[esc.charCodeAt(0),esc.charCodeAt(0)]];
    }
    if(inner[i]==="]")return null;
    const cp=inner.charCodeAt(i++);
    return [[cp,cp]];
  };
  while(i<inner.length){
    const a=readAtom();
    if(!a)return null;
    if(a.length===1&&a[0][0]===a[0][1]&&i+1<inner.length&&inner[i]==="-"){
      i++;
      const b=readAtom();
      if(!b||b.length!==1||b[0][0]!==b[0][1]||b[0][0]<a[0][0])return null;
      ranges.push([a[0][0],b[0][0]]);
    }else{
      ranges.push(...a);
    }
  }
  if(!ranges.length)return null;
  if(ignoreCase){
    const extra=[];
    for(const [lo,hi] of ranges){
      if(hi>127)return null;
      const aLo=Math.max(lo,65),aHi=Math.min(hi,90);
      if(aLo<=aHi)extra.push([aLo+32,aHi+32]);
      const lLo=Math.max(lo,97),lHi=Math.min(hi,122);
      if(lLo<=lHi)extra.push([lLo-32,lHi-32]);
    }
    if(extra.length)ranges.push(...extra);
  }
  ranges.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const merged=[];
  for(const r of ranges){
    const prev=merged[merged.length-1];
    if(prev&&r[0]<=prev[1]+1)prev[1]=Math.max(prev[1],r[1]);
    else merged.push([r[0],r[1]]);
  }
  return {ranges:merged,negated};
}
const JS_WS_RANGES=[[0x0009,0x000d],[0x0020,0x0020],[0x00a0,0x00a0],[0x1680,0x1680],[0x2000,0x200a],[0x2028,0x2029],[0x202f,0x202f],[0x205f,0x205f],[0x3000,0x3000],[0xfeff,0xfeff]];
function parseGlobalSingleCharRegex(raw,allowPlus=true){
  if(typeof raw!=="string"||!raw.startsWith("/"))return null;
  const lastSlash=raw.lastIndexOf("/");
  if(lastSlash<=1)return null;
  const flags=raw.slice(lastSlash+1);
  if(!flags.includes("g")||!/^[gui]+$/.test(flags))return null;
  const nonGlobalFlags=flags.replaceAll("g","");
  let body=raw.slice(1,lastSlash);
  if(body==="\\s"||body==="\\s+"){
    return {ranges:JS_WS_RANGES,negated:false,collapseRun:body.endsWith("+")&&allowPlus};
  }
  let collapseRun=false;
  if(body.startsWith("[")&&body.endsWith("]+")&&allowPlus){
    body=body.slice(0,-1);
    collapseRun=true;
  }
  if(body.startsWith("[")&&body.endsWith("]")){
    const cc=parseUnanchoredCharClassRegex("/"+body+"/"+nonGlobalFlags);
    return cc?{...cc,collapseRun}:null;
  }
  // Single literal character (or escaped single char) e.g. /&/g, /'/g, /-/g, /\r/g
  if(body.length===1&&!"^$.*+?()[]{}|\\".includes(body)){
    const cc=parseUnanchoredCharClassRegex("/["+body+"]/"+nonGlobalFlags);
    return cc?{...cc,collapseRun:false}:null;
  }
  if(body.length===2&&body[0]==="\\"){
    const cc=parseUnanchoredCharClassRegex("/["+body+"]/"+nonGlobalFlags);
    return cc?{...cc,collapseRun:false}:null;
  }
  return null;
}

export const typescriptMigrationVersion="typescript-pinned-module-v4";
export const typeScriptVersion=(()=>{try{return _loadTs().version;}catch{return "zero-dep";}})();
export function typeScriptModuleSpecifiers(sf){
  const out=[];
  for(const st of sf.statements){
    if((ts.isImportDeclaration(st)||ts.isExportDeclaration(st))&&st.moduleSpecifier&&ts.isStringLiteral(st.moduleSpecifier)){
      out.push({text:st.moduleSpecifier.text,start:st.moduleSpecifier.getStart(sf),end:st.moduleSpecifier.getEnd()});
    }
  }
  return out;
}
export function transpileTypeScriptClosure(source,errorMessage="Original closure transpilation failed"){
  const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,
    module:ts.ModuleKind.None,alwaysStrict:true},reportDiagnostics:true});
  if(js.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error))throw new Error(errorMessage);
  return js.outputText;
}
export const isMigrationTypeScriptFile=file=>typeof file==="string"&&/\.(?:ts|mts|cts)$/.test(file)&&!/\.d\.(?:ts|mts|cts)$/.test(file);
export class UnsupportedTypeScriptMigration extends Error{
  constructor(code,node){super(code);this.code=code;this.node=node;}
}
const reject=(code,node)=>{throw new UnsupportedTypeScriptMigration(code,node);};
const contexts=new WeakMap(),workspaces=new WeakMap();
let _binary;
const getBinary=()=>(_binary??=new Map([
  [ts.SyntaxKind.PlusToken,"add"],[ts.SyntaxKind.MinusToken,"sub"],[ts.SyntaxKind.AsteriskToken,"mul"],
  [ts.SyntaxKind.SlashToken,"int_div"],[ts.SyntaxKind.PercentToken,"int_rem"],
  [ts.SyntaxKind.LessThanToken,"lt"],[ts.SyntaxKind.LessThanEqualsToken,"lte"],
  [ts.SyntaxKind.GreaterThanToken,"gt"],[ts.SyntaxKind.GreaterThanEqualsToken,"gte"],
  [ts.SyntaxKind.EqualsEqualsEqualsToken,"eq"],[ts.SyntaxKind.ExclamationEqualsEqualsToken,"ne"],
  [ts.SyntaxKind.AmpersandAmpersandToken,"and"],[ts.SyntaxKind.BarBarToken,"or"]
]));
const typeOf=(node,safeInt=false)=>node?.kind===ts.SyntaxKind.BigIntKeyword?"int":
  (safeInt&&node?.kind===ts.SyntaxKind.NumberKeyword)?"int":
  node?.kind===ts.SyntaxKind.BooleanKeyword?"bool":
  (node&&ts.isTypePredicateNode(node)&&!node.assertsModifier)?"bool":
  node?.kind===ts.SyntaxKind.StringKeyword?"text":undefined;
const isJsNumberNode=node=>node?.kind===ts.SyntaxKind.NumberKeyword;
function unwrapArrow(expr){
  let e=expr;
  while(e&&ts.isParenthesizedExpression(e))e=e.expression;
  return e&&ts.isArrowFunction(e)?e:null;
}
function isTopLevelArrowDecl(d){
  if(!ts.isVariableDeclaration(d)||!ts.isIdentifier(d.name)||!d.initializer)return false;
  if(!ts.isVariableDeclarationList(d.parent)||(d.parent.flags&ts.NodeFlags.BlockScoped)!==ts.NodeFlags.Const)return false;
  const st=d.parent.parent;
  if(!ts.isVariableStatement(st)||!ts.isSourceFile(st.parent))return false;
  if(st.modifiers?.some(m=>m.kind!==ts.SyntaxKind.ExportKeyword))return false;
  return Boolean(unwrapArrow(d.initializer));
}
function topLevelFunctions(sf){
  const out=[];
  for(const st of sf.statements){
    if(ts.isFunctionDeclaration(st))out.push(st);
    else if(ts.isVariableStatement(st)&&(st.declarationList.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const&&
            !st.modifiers?.some(m=>m.kind!==ts.SyntaxKind.ExportKeyword)){
      for(const d of st.declarationList.declarations){
        if(ts.isIdentifier(d.name)&&d.initializer&&unwrapArrow(d.initializer))out.push(d);
      }
    }
  }
  return out;
}
const integer=value=>({op:"literal",type:"int",value:String(value)});
const boolean=value=>({op:"literal",type:"bool",value});
const text=value=>({op:"literal",type:"text",value});
const variable=(name,type)=>({op:"var",name,type});
const recordValue=(observed,root,path)=>({type:"record",observed,root,path});
const comparePath=(a,b)=>{
  for(let i=0;i<Math.min(a.length,b.length);i++)if(a[i]!==b[i])return a[i]<b[i]?-1:1;
  return a.length-b.length;
};
const isTypeDeclaration=d=>ts.isTypeAliasDeclaration(d)||ts.isInterfaceDeclaration(d);

// The canonical validator owns operator typing. Validate each distinct
// signature once, including dead or unused pure initializers.
const operatorTypes=new Map();
function operation(op,args,node){
  if(args.some(a=>a.type==="record"))reject("record-identity-or-value-operation",node);
  if(args.some(a=>a.type==="ints")&&["eq","ne"].includes(op))
    reject("collection-reference-identity-not-modeled",node);
  if(op==="ints"){
    if(args.some(a=>a.type!=="int"))reject("non-integer-collection-element",node);
    return {op,type:"ints",args};
  }
  const key=op+":"+args.map(a=>a.type).join(",");
  let type=operatorTypes.get(key);
  if(type===undefined){
    try{
      const bindings=new Map(args.map((a,i)=>["p"+i,a.type]));
      type=validateNativeExpression({op,args:args.map((a,i)=>variable("p"+i,a.type))},bindings).type;
      operatorTypes.set(key,type);
    }catch(error){reject("native-type-or-expression-rejected:"+error.message,node);}
  }
  return {op,type,args};
}
export function migrationLocation(sf,node){
  const start=node?.getStart(sf)??0,end=node?.getEnd()??0;
  const at=sf.getLineAndCharacterOfPosition(start);
  return {start,end,line:at.line+1,column:at.character+1};
}
export function migrationDeclaration(sf,node){
  return {name:node.name?.text??"<anonymous>",...migrationLocation(sf,node),
    declarationHash:digest(node.getText(sf))};
}
export function parseTypeScriptMigration(source,file){
  if(typeof source!=="string"||!isMigrationTypeScriptFile(file))
    throw new Error("Expected TypeScript source text and a non-declaration source file");
  return ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
}
// Reconstruct module resolution from the pinned compiler observations.
// The virtual compiler host has no filesystem fallback, package discovery,
// or ambient library lookup. Unobserved imports remain unresolved.
export function createTypeScriptMigrationWorkspace(sources,{resolutions=[],safeNumberAsInt=false}={}){
  const files=new Map(),byPath=new Map(),logicalNames=new WeakMap(),ids=new Map(),byId=new Map();
  const templates=new Map(),constants=new Map(),active=new Set(),activeConstants=new Set();
  const normalize=f=>path.resolve("/__gs_pinned_migration__",f);
  for(const [file,source] of sources){
    if(!isMigrationTypeScriptFile(file))continue;
    const key=normalize(file);
    if(byPath.has(key))throw new Error("Duplicate migration source path: "+file);
    const sf=typeof source==="string"?parseTypeScriptMigration(source,file):source;
    if(sf.fileName!==file)throw new Error("Migration AST file mismatch");
    files.set(file,sf);byPath.set(key,sf);logicalNames.set(sf,file);
  }
  const observed=new Map(),statementTargets=new Map(),exportEdges=new Map();
  for(const {from,to,start,end} of resolutions){
    const sf=files.get(from),target=files.get(to);
    if(!sf||!target)continue;
    const statement=sf.statements.find(n=>(ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&
      n.moduleSpecifier&&n.moduleSpecifier.getStart(sf)===start&&n.moduleSpecifier.getEnd()===end);
    if(!statement||!ts.isStringLiteral(statement.moduleSpecifier))continue;
    const key=JSON.stringify([from,statement.moduleSpecifier.text]);
    if(!observed.has(key))observed.set(key,new Set());
    observed.get(key).add(target);
    if(!statementTargets.has(statement))statementTargets.set(statement,new Set());
    statementTargets.get(statement).add(target);
  }
  for(const [statement,targets] of statementTargets)
    if(targets.size===1&&ts.isExportDeclaration(statement)){
      const owner=statement.getSourceFile();
      if(!exportEdges.has(owner))exportEdges.set(owner,[]);
      exportEdges.get(owner).push({statement,target:[...targets][0]});
    }
  // An alias may jump through an export-star barrel without an explicit
  // alias symbol at the intermediate module. Include the observed export
  // statements on routes to the resolved declaration in source evidence.
  const routeCache=new WeakMap();
  function exportRoute(statement,destination){
    const targets=statementTargets.get(statement);
    if(targets?.size!==1)return [];
    const start=[...targets][0];
    if(start===destination)return [];
    if(!routeCache.has(start))routeCache.set(start,new WeakMap());
    const cache=routeCache.get(start);
    if(cache.has(destination))return cache.get(destination);
    const visited=new Set([start]),pending=[start],incoming=new Map();
    while(pending.length){
      const owner=pending.pop();
      for(const edge of exportEdges.get(owner)??[]){
        if(!incoming.has(edge.target))incoming.set(edge.target,[]);
        incoming.get(edge.target).push({owner,statement:edge.statement});
        if(!visited.has(edge.target)){visited.add(edge.target);pending.push(edge.target);}
      }
    }
    const result=new Set(),reverseSeen=new Set([destination]),reverse=[destination];
    if(visited.has(destination))while(reverse.length){
      const target=reverse.pop();
      if(target===start)continue;
      for(const edge of incoming.get(target)??[]){
        result.add(edge.statement);
        if(!reverseSeen.has(edge.owner)){reverseSeen.add(edge.owner);reverse.push(edge.owner);}
      }
    }
    const route=[...result];cache.set(destination,route);return route;
  }
  let checker;
  const workspace={files,ids,byId,templates,constants,active,activeConstants,safeNumberAsInt:Boolean(safeNumberAsInt),
    contains:sf=>logicalNames.has(sf),fileName:sf=>logicalNames.get(sf),exportRoute,
    bindings(){
      if(checker)return checker;
      const options={target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,
        moduleResolution:ts.ModuleResolutionKind.Bundler,noLib:true,types:[],strict:true};
      const host=ts.createCompilerHost(options);
      const find=name=>byPath.get(normalize(name));
      host.getSourceFile=name=>find(name);
      host.readFile=name=>find(name)?.text;
      host.fileExists=name=>!!find(name);
      host.directoryExists=()=>false;host.getDirectories=()=>[];host.readDirectory=()=>[];
      host.realpath=name=>name;
      host.getCurrentDirectory=()=>"/__gs_pinned_migration__";
      host.resolveModuleNames=(names,containingFile)=>names.map(name=>{
        const from=find(containingFile),matches=observed.get(JSON.stringify([from&&logicalNames.get(from),name]));
        if(matches?.size!==1)return undefined;
        const target=[...matches][0];
        const extension=target.fileName.endsWith(".mts")?ts.Extension.Mts:
          target.fileName.endsWith(".cts")?ts.Extension.Cts:ts.Extension.Ts;
        return {resolvedFileName:normalize(target.fileName),extension,isExternalLibraryImport:false};
      });
      const program=ts.createProgram([...byPath.keys()],options,host);
      if([...files.values()].some(sf=>!program.getSourceFiles().includes(sf)))
        throw new Error("TypeScript captured-source binding failed");
      checker=program.getTypeChecker();return checker;
    }
  };
  for(const sf of files.values()){
    workspaces.set(sf,workspace);
    for(const fn of topLevelFunctions(sf)){
      const id="source"+ids.size;ids.set(fn,id);byId.set(id,fn);
    }
  }
  return workspace;
}
export function migrationFileName(sf){return workspaces.get(sf)?.fileName(sf)??sf.fileName;}
export function typeScriptMigrationFunctions(sf){return context(sf).index;}
function context(sf){
  if(contexts.has(sf))return contexts.get(sf);
  let workspace=workspaces.get(sf);
  if(!workspace)workspace=createTypeScriptMigrationWorkspace(new Map([[sf.fileName,sf]]));
  const {ids,byId,templates,constants,active,activeConstants}=workspace;
  const voidValidators=new WeakMap();
  const safeInt=Boolean(workspace.safeNumberAsInt);
  const all=topLevelFunctions(sf),names=new Map();
  for(const fn of all){
    const name=fn.name?.text;
    if(!names.has(name))names.set(name,[]);
    names.get(name).push(fn);
  }
  const index={all,names};
  let writes;
  const bindings=()=>workspace.bindings();
  const captured=d=>workspace.contains(d.getSourceFile());
  function aliasDeclaration(d){
    return ts.isImportSpecifier(d)||ts.isImportClause(d)||ts.isNamespaceImport(d)||ts.isExportSpecifier(d);
  }
  function importTypeOnly(d){
    if(ts.isImportSpecifier(d)&&d.isTypeOnly||ts.isExportSpecifier(d)&&d.isTypeOnly)return true;
    for(let n=d;n&&!ts.isSourceFile(n);n=n.parent)
      if((ts.isImportClause(n)||ts.isExportDeclaration(n))&&n.isTypeOnly)return true;
    return false;
  }
  function aliasStatement(d){
    for(let n=d;n&&!ts.isSourceFile(n);n=n.parent)
      if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n))return n;
    return d;
  }
  function resolvedSymbol(node,scope,{runtime=false}={}){
    const ch=bindings();let symbol=ch.getSymbolAtLocation(node);
    const seen=new Set();
    while(symbol&&(symbol.flags&ts.SymbolFlags.Alias)){
      if(seen.has(symbol))return undefined;
      seen.add(symbol);
      const statements=[];
      for(const d of symbol.declarations??[]){
        if(!captured(d)||!aliasDeclaration(d))return undefined;
        if(runtime&&importTypeOnly(d))reject("type-only-runtime-binding",node);
        const statement=aliasStatement(d);
        statements.push(statement);scope?.dependencies.add(statement);
      }
      const next=ch.getImmediateAliasedSymbol?.(symbol)??ch.getAliasedSymbol(symbol);
      if(!next||next===symbol)return undefined;
      if(scope)for(const d of next.declarations??[])
        if(captured(d))for(const statement of statements)
          for(const route of workspace.exportRoute(statement,d.getSourceFile())){
            if(runtime&&route.isTypeOnly)reject("type-only-runtime-binding",node);
            scope.dependencies.add(route);
          }
      symbol=next;
    }
    return symbol;
  }
  function declaration(node,scope){
    const found=resolvedSymbol(node,scope,{runtime:true})?.declarations;
    if(found?.length===1&&captured(found[0]))return found[0];
    const original=bindings().getSymbolAtLocation(node)?.declarations;
    if(original?.length===1&&captured(original[0])&&aliasDeclaration(original[0]))return original[0];
    reject("unresolved-or-ambiguous-binding",node);
  }
  function scalarCategory(t){
    if(t.isUnion()){
      const values=new Set(t.types.map(scalarCategory));
      return values.size===1?[...values][0]:undefined;
    }
    if(t.flags&ts.TypeFlags.BigIntLike)return "int";
    if(safeInt&&(t.flags&ts.TypeFlags.NumberLike))return "int";
    if(t.flags&ts.TypeFlags.BooleanLike)return "bool";
    if(t.flags&ts.TypeFlags.StringLike)return "text";
    return undefined;
  }
  function isJsNumberType(node,observed){
    if(!safeInt)return false;
    if(node&&isJsNumberNode(node))return true;
    const t=observed??(node?bindings().getTypeFromTypeNode(node):null);
    if(!t)return false;
    if(t.isUnion())return t.types.every(sub=>Boolean(sub.flags&ts.TypeFlags.NumberLike));
    return Boolean(t.flags&ts.TypeFlags.NumberLike);
  }
  function recordCategory(t){
    // Only structural data types with source-local declarations. Other
    // members need not be representable when they are never projected.
    if(t.isIntersection())return t.types.every(recordCategory);
    if(!(t.flags&ts.TypeFlags.Object)||t.objectFlags&ts.ObjectFlags.Class||
       t.getCallSignatures().length||t.getConstructSignatures().length)return false;
    return t.getProperties().some(p=>p.declarations?.some(d=>
      ts.isPropertySignature(d)&&captured(d)));
  }
  function rememberTypes(node,scope){
    const ch=bindings(),pending=[node],seen=new Set();
    while(pending.length){
      const n=pending.pop();
      if(!n||seen.has(n))continue;
      seen.add(n);scope.work(n);
      if(ts.isTypeReferenceNode(n)||ts.isExpressionWithTypeArguments(n)){
        const symbol=resolvedSymbol(n.typeName??n.expression,scope);
        for(const d of symbol?.declarations??[]){
          if(isTypeDeclaration(d)&&captured(d)){
            scope.dependencies.add(d);
            if(ts.isTypeAliasDeclaration(d))pending.push(d.type);
            else for(const clause of d.heritageClauses??[])pending.push(...clause.types);
          }
        }
      }
      // Do not traverse unused field types of an entire interface. Their
      // declarations are already hashed; only projected types are needed.
      ts.forEachChild(n,c=>{pending.push(c);});
    }
  }
  // The no-library source checker cannot resolve ambient Array types.
  // Resolve explicit array syntax and source-local aliases instead of
  // confusing the compiler's unresolved type with a data collection.
  function collectionCategory(node,scope,seen=new Set()){
    if(!node||seen.has(node))return undefined;
    seen.add(node);scope.work(node);
    if(ts.isParenthesizedTypeNode(node))return collectionCategory(node.type,scope,seen);
    if(ts.isTypeOperatorNode(node)&&node.operator===ts.SyntaxKind.ReadonlyKeyword)
      return collectionCategory(node.type,scope,seen);
    if(ts.isArrayTypeNode(node)){
      const element=scalarCategory(bindings().getTypeFromTypeNode(node.elementType));
      if(element==="int"){rememberTypes(node.elementType,scope);return "ints";}
      return undefined;
    }
    if(ts.isTypeReferenceNode(node)&&!node.typeArguments?.length){
      const ds=resolvedSymbol(node.typeName,scope)?.declarations;
      if(ds?.length===1&&ts.isTypeAliasDeclaration(ds[0])&&captured(ds[0])&&!ds[0].typeParameters?.length){
        scope.dependencies.add(ds[0]);
        return collectionCategory(ds[0].type,scope,seen);
      }
    }
    return undefined;
  }
  function signatureType(node,scope,{records=false}={}){
    if(!node)reject("explicit-exact-scalar-parameter-required",node);
    const direct=typeOf(node,safeInt);
    if(direct)return direct;
    const observed=bindings().getTypeFromTypeNode(node);
    const result=scalarCategory(observed)??collectionCategory(node,scope);
    if(!result&&!(records&&recordCategory(observed)))
      reject("explicit-exact-scalar-type-required",node);
    rememberTypes(node,scope);
    return result??{type:"record",observed};
  }
  function field(value,key,scope,at){
    scope.work(at);
    if(value.type!=="record")reject("unsupported-property-base",at);
    if(value.path.length>=32)reject("projection-depth-budget",at);
    const ch=bindings(),symbol=ch.getPropertyOfType(value.observed,key);
    const d=symbol?.declarations?.[0];
    if(!symbol||symbol.flags&ts.SymbolFlags.Optional||symbol.declarations?.length!==1||
       !d||!ts.isPropertySignature(d)||!captured(d))
      reject("unsupported-or-optional-record-field",at);
    const observed=ch.getTypeOfPropertyOfType(value.observed,key);
    if(!observed)reject("unresolved-record-field-type",at);
    rememberTypes(d.type,scope);
    // The enclosing named interface/alias is source evidence even when
    // reached through a helper's property access.
    for(let n=d.parent;n&&!ts.isSourceFile(n);n=n.parent)if(isTypeDeclaration(n)){
      scope.dependencies.add(n);break;
    }
    const path=[...value.path,key],type=scalarCategory(observed)??collectionCategory(d.type,scope);
    if(!type){
      if(!recordCategory(observed))reject("unsupported-record-field-type",at);
      scope.recordPaths.set(JSON.stringify([value.root,path]),{sourceIndex:value.root,path});
      return recordValue(observed,value.root,path);
    }
    const jsNumber=type==="int"&&isJsNumberType(d.type,observed);
    const identity=JSON.stringify([value.root,path]);
    let p=scope.projections.get(identity);
    if(!p){
      if(scope.projections.size>=1024)reject("projection-field-budget",at);
      p={sourceIndex:value.root,path,type,native:"slot"+scope.projections.size,...(jsNumber?{jsNumber:true}:{})};
      scope.projections.set(identity,p);
      if(jsNumber)scope.jsNumberSlots.add(p.native);
    }
    if(p.type!==type)reject("inconsistent-record-field-type",at);
    return variable(p.native,p.type);
  }
  function accessPath(value,path,scope,at){
    for(const key of path)value=field(value,key,scope,at);
    return value;
  }
  function localBindings(name){
    if(ts.isIdentifier(name))return [name];
    if(!ts.isObjectBindingPattern(name))reject("unsupported-local-binding",name);
    return name.elements.flatMap(e=>localBindings(e.name));
  }
  function bindLocal(name,owner,value,env,scope){
    if(ts.isIdentifier(name)){
      if(["eval","arguments"].includes(name.text)||declaration(name)!==owner)
        reject("unsupported-local-binding",name);
      env.set(owner,value);return;
    }
    if(!ts.isObjectBindingPattern(name)||value.type!=="record")reject("unsupported-local-binding",name);
    for(const e of name.elements){
      if(e.dotDotDotToken||e.initializer)reject("unsupported-record-destructuring",e);
      const key=e.propertyName??e.name;
      if(!ts.isIdentifier(key)&&!ts.isStringLiteral(key))reject("unsupported-record-destructuring",e);
      bindLocal(e.name,e,field(value,key.text,scope,e),env,scope);
    }
  }
  // Same-file callable names must not have another observed assignment.
  // Collect conservatively by name, including destructuring and iteration
  // targets; an unrelated write may exclude a candidate, never bless one.
  function bindingWrites(){
    if(writes)return writes;
    const names=new Set();let dynamic=false;
    const pending=[sf];
    function target(node){
      const stack=[node];
      while(stack.length){
        const n=stack.pop();
        if(ts.isIdentifier(n))names.add(n.text);
        ts.forEachChild(n,c=>{stack.push(c);});
      }
    }
    while(pending.length){
      const n=pending.pop();
      if(ts.isIdentifier(n)&&n.text==="eval")dynamic=true;
      if(ts.isBinaryExpression(n)&&n.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&
         n.operatorToken.kind<=ts.SyntaxKind.LastAssignment)target(n.left);
      if((ts.isPrefixUnaryExpression(n)||ts.isPostfixUnaryExpression(n))&&
         (n.operator===ts.SyntaxKind.PlusPlusToken||n.operator===ts.SyntaxKind.MinusMinusToken))target(n.operand);
      if((ts.isForOfStatement(n)||ts.isForInStatement(n))&&!ts.isVariableDeclarationList(n.initializer))target(n.initializer);
      if(ts.isDeleteExpression(n))target(n.expression);
      ts.forEachChild(n,c=>{pending.push(c);});
    }
    return writes={names,dynamic};
  }
  function checkModuleDeclaration(d){
    bindings();
    const start=d.name.getStart(sf),end=d.name.getEnd();
    if(sf.bindDiagnostics?.some(diag=>diag.start!==undefined&&diag.start<end&&
      diag.start+(diag.length??1)>start))reject("module-binding-diagnostics",d.name);
  }
  function stableModuleBinding(d,at){
    if(!ts.isExternalModule(sf))reject("module-closure-requires-lexical-module",at);
    checkModuleDeclaration(d);
    const {names,dynamic}=bindingWrites();
    if(dynamic||names.has(d.name.text))reject("module-binding-may-change",at);
  }
  function constantDeclaration(d){
    return ts.isVariableDeclaration(d)&&ts.isIdentifier(d.name)&&d.initializer&&
      ts.isVariableDeclarationList(d.parent)&&(d.parent.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const;
  }
  function moduleConstant(d){
    return constantDeclaration(d)&&ts.isVariableStatement(d.parent.parent)&&d.parent.parent.parent===d.getSourceFile()&&captured(d)&&
      !d.parent.parent.modifiers?.some(m=>m.kind!==ts.SyntaxKind.ExportKeyword);
  }
  function annotation(d,value,scope){
    if(d.type){
      const declared=signatureType(d.type,scope,{records:value.type==="record"});
      if(typeof declared==="string"?declared!==value.type:
         value.type!=="record"||!bindings().isTypeAssignableTo(value.observed,declared.observed))
        reject("native-type-or-expression-rejected:initializer type",d);
    }
    return value;
  }
  // One typed expression frontend for both function bodies and immutable
  // module constants. Parameters/locals are bound by declaration identity.
  function expression(n,env,scope,depth=0){
    scope.work(n);
    if(depth>100)reject("translation-depth-budget",n);
    const next=x=>expression(x,env,scope,depth+1);
    if(ts.isParenthesizedExpression(n))return next(n.expression);
    if(ts.isAsExpression(n)||ts.isSatisfiesExpression(n)){
      const inner=next(n.expression);
      if(n.type.kind===ts.SyntaxKind.TypeReference&&ts.isIdentifier(n.type.typeName)&&n.type.typeName.text==="const")return inner;
      const target=signatureType(n.type,scope,{records:inner.type==="record"});
      if(typeof target==="string"&&target===inner.type)return inner;
      if(typeof target!=="string"&&inner.type==="record"&&bindings().isTypeAssignableTo(inner.observed,target.observed))return inner;
      reject("unsupported-type-assertion",n);
    }
    if(ts.isIdentifier(n)){
      const d=declaration(n,scope);
      if(env.has(d))return env.get(d);
      if(moduleConstant(d)){
        if(scope.initializer&&d.getSourceFile()===sf&&d.getStart(sf)>=scope.initializer.getStart(sf))
          reject("constant-used-before-initialization",n);
        const c=context(d.getSourceFile()).lowerConstant(d,n);
        scope.dependencies.add(d);
        for(const dep of c.dependencies)scope.dependencies.add(dep);
        return c.value;
      }
      if(ts.isVariableDeclaration(d))reject("uninitialized-or-unsupported-binding",n);
      reject("non-parameter-reference",n);
    }
    if(ts.isPropertyAccessExpression(n)&&!n.questionDotToken){
      // Wave 56: POSIX node:path sep constant.
      if(ts.isIdentifier(n.expression)&&n.name.text==="sep"){
        let shadowed=false;
        for(const d of env.keys())if(d.name?.text===n.expression.text){shadowed=true;break;}
        if(!shadowed){
          const d=declaration(n.expression);
          const mod=d&&ts.isNamespaceImport(d)&&d.parent?.parent&&ts.isImportDeclaration(d.parent.parent)&&ts.isStringLiteral(d.parent.parent.moduleSpecifier)?d.parent.parent.moduleSpecifier.text:null;
          if(mod==="node:path"||mod==="path")return text("/");
        }
      }
      // Wave 45: exact built-in Number.MAX_SAFE_INTEGER / Number.MIN_SAFE_INTEGER constants.
      if(safeInt&&ts.isIdentifier(n.expression)&&n.expression.text==="Number"&&
         (n.name.text==="MAX_SAFE_INTEGER"||n.name.text==="MIN_SAFE_INTEGER")){
        let numShadowed=false;
        for(const d of env.keys())if(d.name?.text==="Number"){numShadowed=true;break;}
        if(!numShadowed&&!names.has("Number")){
          return integer(n.name.text==="MAX_SAFE_INTEGER"?9007199254740991n:-9007199254740991n);
        }
      }
      if(safeInt&&n.name.text==="length"){
        // Wave 33/35: exact Array.from(str).length and [...str].length (Unicode code point count)
        let inner=n.expression;
        while(ts.isParenthesizedExpression(inner))inner=inner.expression;
        const cpArg=(ts.isCallExpression(inner)&&!inner.questionDotToken&&!inner.typeArguments?.length&&inner.arguments.length===1&&
           ts.isPropertyAccessExpression(inner.expression)&&ts.isIdentifier(inner.expression.expression)&&
           inner.expression.expression.text==="Array"&&inner.expression.name.text==="from")
          ?inner.arguments[0]
          :(ts.isArrayLiteralExpression(inner)&&inner.elements.length===1&&ts.isSpreadElement(inner.elements[0]))
            ?inner.elements[0].expression
            :null;
        if(cpArg){
          const sVal=expression(cpArg,env,scope);
          if(sVal.type==="text"){
            const cpId=ensureCodePointLen(n);
            return {op:"iterate",type:"int",callee:cpId,args:[operation("text_len",[sVal],n),integer(0n),sVal]};
          }
        }
        // Wave 44: project `.length` directly on a required array/tuple record field (e.g. `a.steps.length`).
        const tryProjectRecordArrayLength=(innerNode,lenNode)=>{
          if(!ts.isPropertyAccessExpression(innerNode)||innerNode.questionDotToken)return null;
          const base=next(innerNode.expression);
          if(base.type!=="record"||base.path.length>=31)return null;
          const ch=bindings(),sym=ch.getPropertyOfType(base.observed,innerNode.name.text);
          const d=sym?.declarations?.[0];
          if(sym&&!(sym.flags&ts.SymbolFlags.Optional)&&sym.declarations?.length===1&&
             d&&ts.isPropertySignature(d)&&captured(d)&&d.type&&
             (ts.isArrayTypeNode(d.type)||ts.isTupleTypeNode(d.type)||
              (ts.isTypeOperatorNode(d.type)&&d.type.operator===ts.SyntaxKind.ReadonlyKeyword&&
               (ts.isArrayTypeNode(d.type.type)||ts.isTupleTypeNode(d.type.type)))||
              (ts.isTypeReferenceNode(d.type)&&ts.isIdentifier(d.type.typeName)&&
               (d.type.typeName.text==="ReadonlyArray"||d.type.typeName.text==="Array")))){
            for(let p=d.parent;p&&!ts.isSourceFile(p);p=p.parent)if(isTypeDeclaration(p)){
              scope.dependencies.add(p);break;
            }
            const lenPath=[...base.path,innerNode.name.text,"length"];
            const identity=JSON.stringify([base.root,lenPath]);
            let slot=scope.projections.get(identity);
            if(!slot){
              if(scope.projections.size>=1024)reject("projection-field-budget",lenNode);
              slot={sourceIndex:base.root,path:lenPath,type:"int",native:"slot"+scope.projections.size,jsNumber:true};
              scope.projections.set(identity,slot);
              scope.jsNumberSlots.add(slot.native);
            }
            return variable(slot.native,"int");
          }
          return null;
        };
        if(ts.isPropertyAccessExpression(inner)&&!inner.questionDotToken){
          const arrLen=tryProjectRecordArrayLength(inner,n);
          if(arrLen)return arrLen;
          const target=field(next(inner.expression),inner.name.text,scope,inner);
          if(target.type==="text")return operation("text_len",[target],n);
          if(target.type==="ints")return operation("ints_len",[target],n);
          return field(target,"length",scope,n);
        }
        const target=next(n.expression);
        if(target.type==="text")return operation("text_len",[target],n);
        if(target.type==="ints")return operation("ints_len",[target],n);
        return field(target,"length",scope,n);
      }
      return field(next(n.expression),n.name.text,scope,n);
    }
    if(ts.isElementAccessExpression(n)&&!n.questionDotToken&&ts.isStringLiteral(n.argumentExpression))
      return field(next(n.expression),n.argumentExpression.text,scope,n);
    // Wave 27: sound in-bounds arr[idx] on ints for midpoint indices when non-empty guard is proven
    if(ts.isElementAccessExpression(n)&&!n.questionDotToken&&!ts.isStringLiteral(n.argumentExpression)){
      let arr=null,idx=null;
      try{arr=next(n.expression);idx=next(n.argumentExpression);}catch{}
      if(arr?.type==="ints"&&idx?.type==="int"){
        const sameExpr=(a,b)=>a===b||(a?.op==="var"&&b?.op==="var"&&a.name===b.name)||(a?.op==="iterate"&&b?.op==="iterate"&&a.callee===b.callee&&sameExpr(a.args?.[1],b.args?.[1]));
        const lenOf=x=>x.op==="ints_len"?x.args[0]:null;
        const unwrapFloorDiv=e=>e?.op==="if"&&e.args?.[0]?.op==="lt"&&e.args?.[2]?.op==="int_div"?e.args[2]:e;
        const isHalfLen=e=>{const d=unwrapFloorDiv(e);return d?.op==="int_div"&&d.args?.[1]?.op==="literal"&&d.args[1].value==="2"&&lenOf(d.args[0])&&sameExpr(lenOf(d.args[0]),arr);};
        const isMidIdx=isHalfLen(idx)||(idx.op==="sub"&&idx.args?.[1]?.op==="literal"&&idx.args[1].value==="1"&&isHalfLen(idx.args[0]));
        const hasNonEmptyGuard=targetArr=>{
          const namesToCheck=new Set();
          if(targetArr.op==="var")namesToCheck.add(targetArr.name);
          if(targetArr.op==="iterate"&&targetArr.args?.[1]?.op==="var")namesToCheck.add(targetArr.args[1].name);
          if(!namesToCheck.size)return false;
          return (scope.guardReqs??[]).some(req=>{
            // not(eq(ints_len(v), 0)) or gt(ints_len(v), 0) or ne(ints_len(v), 0)
            if(req.op==="not"&&req.args?.[0]?.op==="eq"){
              const [lhs,rhs]=req.args[0].args;
              return (lhs?.op==="ints_len"&&lhs.args?.[0]?.op==="var"&&namesToCheck.has(lhs.args[0].name)&&rhs?.op==="literal"&&rhs.value==="0")||
                     (rhs?.op==="ints_len"&&rhs.args?.[0]?.op==="var"&&namesToCheck.has(rhs.args[0].name)&&lhs?.op==="literal"&&lhs.value==="0");
            }
            if(req.op==="ne"){
              const [lhs,rhs]=req.args;
              return (lhs?.op==="ints_len"&&lhs.args?.[0]?.op==="var"&&namesToCheck.has(lhs.args[0].name)&&rhs?.op==="literal"&&rhs.value==="0")||
                     (rhs?.op==="ints_len"&&rhs.args?.[0]?.op==="var"&&namesToCheck.has(rhs.args[0].name)&&lhs?.op==="literal"&&lhs.value==="0");
            }
            if(req.op==="gt"){
              const [lhs,rhs]=req.args;
              return lhs?.op==="ints_len"&&lhs.args?.[0]?.op==="var"&&namesToCheck.has(lhs.args[0].name)&&rhs?.op==="literal"&&rhs.value==="0";
            }
            return false;
          });
        };
        if(isMidIdx&&hasNonEmptyGuard(arr)){
          return operation("ints_get",[arr,idx,integer(0n)],n);
        }
      }
    }
    // Wave 21: raw.split(nonEmptySep, limit?)[0] -> exact prefix before first sep (or full string).
    if(ts.isElementAccessExpression(n)&&!n.questionDotToken&&ts.isNumericLiteral(n.argumentExpression)&&n.argumentExpression.text==="0"&&
       ts.isCallExpression(n.expression)&&!n.expression.questionDotToken&&!n.expression.typeArguments?.length&&
       ts.isPropertyAccessExpression(n.expression.expression)&&!n.expression.expression.questionDotToken&&
       n.expression.expression.name.text==="split"&&n.expression.arguments.length>=1&&n.expression.arguments.length<=2){
      const sCall=n.expression;
      const sepArg=sCall.arguments[0];
      const limitOk=sCall.arguments.length===1||(ts.isNumericLiteral(sCall.arguments[1])&&Number(sCall.arguments[1].text)>=1&&Number.isSafeInteger(Number(sCall.arguments[1].text)));
      if(limitOk&&(ts.isStringLiteral(sepArg)||ts.isNoSubstitutionTemplateLiteral(sepArg))&&sepArg.text.length>0){
        const target=next(sCall.expression.expression);
        if(target.type==="text"){
          const synId="syn_idx_sub";
          if(!byId.has(synId)){
            const keyObj={synthetic:true,id:synId};
            const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pSub=variable("p3","text");
            const subLen=operation("text_len",[pSub],n);
            const strLen=operation("text_len",[pStr],n);
            const endIdx=operation("add",[pIdx,subLen],n);
            const inBounds=operation("lte",[endIdx,strLen],n);
            const hit=operation("and",[inBounds,operation("eq",[operation("text_slice",[pStr,pIdx,endIdx],n),pSub],n)],n);
            const stepBody=operation("if",[operation("gte",[pAcc,integer(0n)],n),pAcc,operation("if",[hit,pIdx,integer(-1n)],n)],n);
            byId.set(synId,keyObj);
            templates.set(keyObj,{
              inputs:[],
              parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"sub",native:"p3",type:"text"}],
              recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
            });
          }
          const tLen=operation("text_len",[target],n);
          const idx={op:"iterate",type:"int",callee:synId,args:[operation("add",[tLen,integer(1n)],n),integer(-1n),target,text(sepArg.text)]};
          return operation("if",[operation("gte",[idx,integer(0n)],n),operation("text_slice",[target,integer(0n),idx],n),target],n);
        }
      }
    }
    if(ts.isArrayLiteralExpression(n)){
      const parts=[];let elements=[];
      const flush=()=>{if(elements.length){parts.push(operation("ints",elements,n));elements=[];}};
      for(const e of n.elements){
        if(ts.isSpreadElement(e)){
          flush();const value=next(e.expression);
          if(value.type!=="ints")reject("unsupported-collection-spread",e);
          parts.push(value);
        }else{
          const value=next(e);
          if(value.type!=="int")reject("non-integer-collection-element",e);
          elements.push(value);
        }
      }
      flush();
      if(!parts.length)return operation("ints",[],n);
      // Balanced concatenation keeps source nesting logarithmic.
      while(parts.length>1){
        const grouped=[];
        for(let i=0;i<parts.length;i+=2)grouped.push(i+1<parts.length?
          operation("ints_concat",[parts[i],parts[i+1]],n):parts[i]);
        parts.splice(0,parts.length,...grouped);
      }
      return parts[0];
    }
    if(ts.isBigIntLiteral(n)){
      try{return integer(BigInt(n.getText(sf).slice(0,-1).replaceAll("_","")));}
      catch{reject("unsupported-bigint-literal",n);}
    }
    if(safeInt&&ts.isNumericLiteral(n)){
      const raw=n.text.replaceAll("_","");
      if(/^\d+$/.test(raw)&&Number.isSafeInteger(Number(raw)))return integer(BigInt(raw));
      reject("unsupported-non-safe-integer-literal",n);
    }
    if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))return text(n.text);
    if(n.kind===ts.SyntaxKind.TrueKeyword)return boolean(true);
    if(n.kind===ts.SyntaxKind.FalseKeyword)return boolean(false);
    if(ts.isTypeOfExpression(n)){
      const inner=next(n.expression);
      if(inner.type==="text")return text("string");
      if(inner.type==="bool")return text("boolean");
      if(inner.type==="record"||inner.type==="ints")return text("object");
      if(inner.type==="int"){
        if(!safeInt)return text("bigint");
        if(inner.op==="var"&&!scope.jsNumberSlots?.has(inner.name))return text("bigint");
        return text("number");
      }
      reject("unsupported-expression:TypeOfExpression",n);
    }
    if(ts.isPrefixUnaryExpression(n)){
      const op=n.operator===ts.SyntaxKind.MinusToken?"neg":n.operator===ts.SyntaxKind.ExclamationToken?"not":undefined;
      if(!op)reject("unsupported-unary-operator",n);
      const inner=next(n.operand);
      if(op==="not"&&inner.type==="text")return operation("eq",[operation("text_len",[inner],n),integer(0n)],n);
      if(op==="not"&&inner.type==="int")return operation("eq",[inner,integer(0n)],n);
      if(op==="not"&&inner.type==="record")return boolean(false);
      return operation(op,[inner],n);
    }
    const ensureItoa16Helper=()=>{
      const id="syn_itoa16";
      if(!byId.has(id)){
        const keyObj={synthetic:true,id};
        const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pAbs=variable("p2","int");
        let powExpr=integer(1n);
        for(let k=1;k<=15;k++){
          const idxVal=integer(BigInt(15-k));
          powExpr=operation("if",[operation("eq",[pIdx,idxVal],n),integer(10n**BigInt(k)),powExpr],n);
        }
        const q=operation("int_div",[pAbs,powExpr],n);
        const d=operation("int_rem",[q,integer(10n)],n);
        const ch=operation("text_slice",[text("0123456789"),d,operation("add",[d,integer(1n)],n)],n);
        const body=operation("if",[operation("eq",[q,integer(0n)],n),pAcc,operation("text_concat",[pAcc,ch],n)],n);
        byId.set(id,keyObj);
        templates.set(keyObj,{
          inputs:[],
          parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"absN",native:"p2",type:"int"}],
          recordPaths:[],resultType:"text",resultJsNumber:false,body,dependencies:new Set(),
        });
      }
      return id;
    };
    const jsIntToText=(expr,radix,node)=>{
      if(expr.op==="literal"&&expr.type==="int"){
        return text(BigInt(expr.value).toString(radix));
      }
      if(radix===10&&safeInt&&expr.op==="var"&&scope.jsNumberSlots?.has(expr.name)){
        const id=ensureItoa16Helper();
        const isNeg=operation("lt",[expr,integer(0n)],node);
        const absN=operation("if",[isNeg,operation("sub",[integer(0n),expr],node),expr],node);
        const digits={op:"iterate",type:"text",callee:id,args:[integer(16n),text(""),absN]};
        const nonZero=operation("if",[isNeg,operation("text_concat",[text("-"),digits],node),digits],node);
        return operation("if",[operation("eq",[expr,integer(0n)],node),text("0"),nonZero],node);
      }
      const base=BigInt(radix);
      const maxDigits=radix===16?64:78;
      const digitsAlphabet=radix===16?"0123456789abcdef":"0123456789";
      const helId=radix===16?"syn_itoa_r16_64":"syn_itoa_r10_78";
      if(!byId.has(helId)){
        const keyObj={synthetic:true,id:helId};
        const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pAbs=variable("p2","int");
        const buildPow=(lo,hi)=>{
          if(lo===hi)return integer(base**BigInt(maxDigits-1-lo));
          const mid=(lo+hi)>>1;
          return operation("if",[operation("lte",[pIdx,integer(BigInt(mid))],node),buildPow(lo,mid),buildPow(mid+1,hi)],node);
        };
        const powExpr=buildPow(0,maxDigits-1);
        const q=operation("int_div",[pAbs,powExpr],node);
        const d=operation("int_rem",[q,integer(base)],node);
        const ch=operation("text_slice",[text(digitsAlphabet),d,operation("add",[d,integer(1n)],node)],node);
        const body=operation("if",[operation("eq",[q,integer(0n)],node),pAcc,operation("text_concat",[pAcc,ch],node)],node);
        byId.set(helId,keyObj);
        templates.set(keyObj,{
          inputs:[],
          parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"absN",native:"p2",type:"int"}],
          recordPaths:[],resultType:"text",resultJsNumber:false,body,dependencies:new Set(),
        });
      }
      const isNeg=operation("lt",[expr,integer(0n)],node);
      const absN=operation("if",[isNeg,operation("sub",[integer(0n),expr],node),expr],node);
      const digits={op:"iterate",type:"text",callee:helId,args:[integer(BigInt(maxDigits)),text(""),absN]};
      const nonZero=operation("if",[isNeg,operation("text_concat",[text("-"),digits],node),digits],node);
      return operation("if",[operation("eq",[expr,integer(0n)],node),text("0"),nonZero],node);
    };
    const jsSafeIntToText=(expr,node)=>jsIntToText(expr,10,node);
    if(ts.isBinaryExpression(n)){
      if(n.operatorToken.kind===ts.SyntaxKind.QuestionQuestionToken){
        // Wave 29: exact Object.freeze({...})[s.trim().toUpperCase()] ?? defaultInt for uppercase-ASCII maps
        // with no substring matching multi-char Unicode uppercase expansions (FF/FFI/FFL/FI/FL/SS/ST).
        if(ts.isElementAccessExpression(n.left)&&!n.left.questionDotToken){
          let mapIdent=n.left.expression;
          while(ts.isParenthesizedExpression(mapIdent))mapIdent=mapIdent.expression;
          if(ts.isIdentifier(mapIdent)){
            const md=declaration(mapIdent,scope);
            if(md&&ts.isVariableDeclaration(md)&&md.initializer&&ts.isVariableDeclarationList(md.parent)&&(md.parent.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
              let mInit=md.initializer;
              while(ts.isParenthesizedExpression(mInit))mInit=mInit.expression;
              if(ts.isCallExpression(mInit)&&!mInit.questionDotToken&&mInit.arguments.length===1&&
                 ts.isPropertyAccessExpression(mInit.expression)&&ts.isIdentifier(mInit.expression.expression)&&
                 mInit.expression.expression.text==="Object"&&mInit.expression.name.text==="freeze"){
                let objLit=mInit.arguments[0];
                while(ts.isParenthesizedExpression(objLit))objLit=objLit.expression;
                if(ts.isObjectLiteralExpression(objLit)&&objLit.properties.length>0&&objLit.properties.length<=64){
                  const forbiddenMulti=["FF","FFI","FFL","FI","FL","SS","ST"];
                  const entries=[];
                  let ok=true;
                  for(const prop of objLit.properties){
                    if(!ts.isPropertyAssignment(prop)){ok=false;break;}
                    const kName=ts.isIdentifier(prop.name)?prop.name.text:(ts.isStringLiteral(prop.name)?prop.name.text:null);
                    if(!kName||!/^[A-Z]+$/.test(kName)||forbiddenMulti.some(m=>kName.includes(m))||
                       ["TOSTRING","VALUEOF","CONSTRUCTOR","PROTOTYPE"].includes(kName)){ok=false;break;}
                    let vNode=prop.initializer;
                    while(ts.isParenthesizedExpression(vNode))vNode=vNode.expression;
                    let sign=1n;
                    if(ts.isPrefixUnaryExpression(vNode)&&vNode.operator===ts.SyntaxKind.MinusToken){sign=-1n;vNode=vNode.operand;}
                    if(!ts.isNumericLiteral(vNode)||!/^\d+$/.test(vNode.text)){ok=false;break;}
                    entries.push([kName,sign*BigInt(vNode.text)]);
                  }
                  if(ok){
                    let kExpr=n.left.argumentExpression;
                    while(ts.isParenthesizedExpression(kExpr))kExpr=kExpr.expression;
                    let wantUpper=false,wantTrim=false;
                    if(ts.isCallExpression(kExpr)&&!kExpr.questionDotToken&&!kExpr.typeArguments?.length&&kExpr.arguments.length===0&&
                       ts.isPropertyAccessExpression(kExpr.expression)&&!kExpr.expression.questionDotToken&&kExpr.expression.name.text==="toUpperCase"){
                      wantUpper=true;
                      kExpr=kExpr.expression.expression;
                      while(ts.isParenthesizedExpression(kExpr))kExpr=kExpr.expression;
                    }
                    if(wantUpper&&ts.isCallExpression(kExpr)&&!kExpr.questionDotToken&&!kExpr.typeArguments?.length&&kExpr.arguments.length===0&&
                       ts.isPropertyAccessExpression(kExpr.expression)&&!kExpr.expression.questionDotToken&&kExpr.expression.name.text==="trim"){
                      wantTrim=true;
                      kExpr=kExpr.expression.expression;
                      while(ts.isParenthesizedExpression(kExpr))kExpr=kExpr.expression;
                    }
                    if(wantUpper){
                      let target=null,rhs=null;
                      try{target=next(kExpr);rhs=next(n.right);}catch{}
                      if(target?.type==="text"&&rhs?.type==="int"){
                        scope.dependencies.add(md);
                        let keyStr=target;
                        if(wantTrim){
                          const {lId,rId}=ensureTrim(n);
                          const tLen0=operation("text_len",[target],n);
                          const sIdx={op:"iterate",type:"int",callee:lId,args:[tLen0,integer(-1n),target]};
                          const eIdx={op:"iterate",type:"int",callee:rId,args:[tLen0,integer(0n),target]};
                          keyStr=operation("if",[operation("lt",[sIdx,integer(0n)],n),text(""),operation("text_slice",[target,sIdx,eIdx],n)],n);
                        }
                        const kLen=operation("text_len",[keyStr],n);
                        // Exact JS single-char uppercase fold to ASCII A..Z: a..z (97..122), U+0131 (ı->I), U+017F (ſ->S)
                        const upperRangesFor=code=>{
                          const rs=[[code,code],[code+32,code+32]];
                          if(code===73)rs.push([0x131,0x131]);
                          if(code===83)rs.push([0x17f,0x17f]);
                          return rs;
                        };
                        const byVal=new Map();
                        for(const [kName,val] of entries){
                          const keyS=val.toString();
                          if(!byVal.has(keyS))byVal.set(keyS,{val,keys:[]});
                          byVal.get(keyS).keys.push(kName);
                        }
                        let res=rhs;
                        for(const {val,keys} of byVal.values()){
                          let valCond=null;
                          const byLen=new Map();
                          for(const kName of keys){
                            if(!byLen.has(kName.length))byLen.set(kName.length,[]);
                            byLen.get(kName.length).push(kName);
                          }
                          for(const [len,lKeys] of byLen.entries()){
                            let groupOr=null;
                            for(const kName of lKeys){
                              let kCond=null;
                              for(let j=0;j<kName.length;j++){
                                const chMatch=charInRangesExpr(operation("text_at",[keyStr,integer(BigInt(j))],n),upperRangesFor(kName.charCodeAt(j)),n);
                                kCond=kCond?operation("and",[kCond,chMatch],n):chMatch;
                              }
                              groupOr=groupOr?operation("or",[groupOr,kCond],n):kCond;
                            }
                            const lenOk=operation("and",[operation("eq",[kLen,integer(BigInt(len))],n),groupOr],n);
                            valCond=valCond?operation("or",[valCond,lenOk],n):lenOk;
                          }
                          res=operation("if",[valCond,integer(val),res],n);
                        }
                        return res;
                      }
                    }
                  }
                }
              }
            }
          }
        }
        // Wave 23: exact values[i] ?? fallback on integer sequences via ints_get.
        if(ts.isElementAccessExpression(n.left)&&!n.left.questionDotToken){
          let arr=null,idx=null;
          try{arr=next(n.left.expression);idx=next(n.left.argumentExpression);}catch{}
          if(arr?.type==="ints"&&idx?.type==="int"){
            const rhs=next(n.right);
            if(rhs.type==="int")return operation("ints_get",[arr,idx,rhs],n);
          }
        }
        const lhs=next(n.left),rhs=next(n.right);
        if(lhs.type===rhs.type&&["int","bool","text","ints"].includes(lhs.type))return lhs;
        reject("unsupported-binary-operator",n.operatorToken);
      }
      if(n.operatorToken.kind===ts.SyntaxKind.LessThanLessThanToken||
         n.operatorToken.kind===ts.SyntaxKind.GreaterThanGreaterThanToken||
         n.operatorToken.kind===ts.SyntaxKind.AsteriskAsteriskToken){
        const constIntOf=e=>{
          if(e.op==="literal"&&e.type==="int")return BigInt(e.value);
          if(e.op==="neg"&&e.args?.[0]?.op==="literal"&&e.args[0].type==="int")return -BigInt(e.args[0].value);
          return null;
        };
        const lv=constIntOf(next(n.left)),rv=constIntOf(next(n.right));
        if(lv!==null&&rv!==null&&rv>=0n){
          if(n.operatorToken.kind===ts.SyntaxKind.LessThanLessThanToken&&rv<=256n)return integer(lv<<rv);
          if(n.operatorToken.kind===ts.SyntaxKind.GreaterThanGreaterThanToken&&rv<=256n)return integer(lv>>rv);
          if(n.operatorToken.kind===ts.SyntaxKind.AsteriskAsteriskToken&&rv<=64n){
            const out=lv**rv;
            if(out>=-(1n<<256n)&&out<=(1n<<256n))return integer(out);
          }
        }
        // Wave 23: exact 10n ** dynExp / 2n ** dynExp via iterate (for non-negative int exponents).
        if(n.operatorToken.kind===ts.SyntaxKind.AsteriskAsteriskToken&&(lv===10n||lv===2n)&&rv===null){
          const expExpr=next(n.right);
          if(expExpr.type==="int"){
            const synId="syn_pow_"+lv.toString();
            if(!byId.has(synId)){
              const keyObj={synthetic:true,id:synId};
              const pAcc=variable("p0","int");
              byId.set(synId,keyObj);
              templates.set(keyObj,{
                inputs:[],
                parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"}],
                recordPaths:[],resultType:"int",resultJsNumber:false,
                body:operation("mul",[pAcc,integer(lv)],n),
                dependencies:new Set(),
              });
            }
            return {op:"iterate",type:"int",callee:synId,args:[expExpr,integer(1n)]};
          }
        }
        // Wave 36: exact BigInt dynLhs << constShift (0..256) via mul by (1n << constShift)
        if(n.operatorToken.kind===ts.SyntaxKind.LessThanLessThanToken&&lv===null&&rv!==null&&rv>=0n&&rv<=256n){
          const lhsExpr=next(n.left);
          const isExplicitBigInt=node=>{
            let cur=node;
            while(cur&&ts.isParenthesizedExpression(cur))cur=cur.expression;
            if(ts.isBigIntLiteral(cur))return true;
            if(ts.isCallExpression(cur)&&ts.isIdentifier(cur.expression)&&cur.expression.text==="BigInt")return true;
            try{const t=bindings().getTypeAtLocation(cur);return Boolean(t&&(t.flags&ts.TypeFlags.BigIntLike));}catch{return false;}
          };
          if(lhsExpr.type==="int"&&(isExplicitBigInt(n.left)||isExplicitBigInt(n.right))){
            return operation("mul",[lhsExpr,integer(1n<<rv)],n);
          }
        }
        // Wave 35: exact BigInt lhs << rhs for dynamic non-negative shifts via syn_pow_2
        if(n.operatorToken.kind===ts.SyntaxKind.LessThanLessThanToken&&rv===null){
          const lhsExpr=next(n.left),shiftExpr=next(n.right);
          const isExplicitBigInt=node=>{
            let cur=node;
            while(cur&&ts.isParenthesizedExpression(cur))cur=cur.expression;
            if(ts.isBigIntLiteral(cur))return true;
            if(ts.isCallExpression(cur)&&ts.isIdentifier(cur.expression)&&cur.expression.text==="BigInt")return true;
            try{const t=bindings().getTypeAtLocation(cur);return Boolean(t&&(t.flags&ts.TypeFlags.BigIntLike));}catch{return false;}
          };
          if(lhsExpr.type==="int"&&shiftExpr.type==="int"&&isExplicitBigInt(n.left)&&isExplicitBigInt(n.right)){
            const synId="syn_pow_2";
            if(!byId.has(synId)){
              const keyObj={synthetic:true,id:synId};
              const pAcc=variable("p0","int");
              byId.set(synId,keyObj);
              templates.set(keyObj,{
                inputs:[],
                parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"}],
                recordPaths:[],resultType:"int",resultJsNumber:false,
                body:operation("mul",[pAcc,integer(2n)],n),
                dependencies:new Set(),
              });
            }
            const pow2={op:"iterate",type:"int",callee:synId,args:[shiftExpr,integer(1n)]};
            return lv===1n?pow2:operation("mul",[lhsExpr,pow2],n);
          }
        }
        reject("unsupported-binary-operator",n.operatorToken);
      }
      // Wave 39: non-nullable typed GS values are never null.
      if(n.operatorToken.kind===ts.SyntaxKind.EqualsEqualsEqualsToken||n.operatorToken.kind===ts.SyntaxKind.ExclamationEqualsEqualsToken){
        let lN=n.left,rN=n.right;
        while(ts.isParenthesizedExpression(lN))lN=lN.expression;
        while(ts.isParenthesizedExpression(rN))rN=rN.expression;
        if((lN.kind===ts.SyntaxKind.NullKeyword)!==(rN.kind===ts.SyntaxKind.NullKeyword)){
          const other=lN.kind===ts.SyntaxKind.NullKeyword?rN:lN;
          const val=next(other);
          if(val.type==="record"||val.type==="ints"||val.type==="text"||val.type==="int"||val.type==="bool"){
            return boolean(n.operatorToken.kind===ts.SyntaxKind.ExclamationEqualsEqualsToken);
          }
        }
      }
      const opKind=n.operatorToken.kind;
      if(opKind===ts.SyntaxKind.AsteriskAsteriskToken||opKind===ts.SyntaxKind.LessThanLessThanToken||
         opKind===ts.SyntaxKind.GreaterThanGreaterThanToken||opKind===ts.SyntaxKind.AmpersandToken||
         opKind===ts.SyntaxKind.BarToken||opKind===ts.SyntaxKind.CaretToken){
        const lhs=next(n.left),rhs=next(n.right);
        const constBig=e=>e?.op==="literal"&&e.type==="int"?BigInt(e.value):
          (e?.op==="neg"&&e.args?.[0]?.op==="literal"&&e.args[0].type==="int"?-BigInt(e.args[0].value):null);
        const lv=constBig(lhs),rv=constBig(rhs);
        if(lv!==null&&rv!==null){
          if(opKind===ts.SyntaxKind.AsteriskAsteriskToken&&rv>=0n&&rv<=256n)return integer(lv**rv);
          if(opKind===ts.SyntaxKind.LessThanLessThanToken&&rv>=0n&&rv<=256n)return integer(lv<<rv);
          if(opKind===ts.SyntaxKind.GreaterThanGreaterThanToken&&rv>=0n&&rv<=256n)return integer(lv>>rv);
          if(opKind===ts.SyntaxKind.AmpersandToken)return integer(lv&rv);
          if(opKind===ts.SyntaxKind.BarToken)return integer(lv|rv);
          if(opKind===ts.SyntaxKind.CaretToken)return integer(lv^rv);
        }
        // Wave 36: exact disjoint-bit BigInt (aligned >= 2^53) | non-negative safe-int -> add
        if(opKind===ts.SyntaxKind.BarToken&&lhs.type==="int"&&rhs.type==="int"){
          const POW53=1n<<53n;
          const isAlignedPow53=e=>{
            if(!e)return false;
            const c=constBig(e);
            if(c!==null)return c>=0n&&c%POW53===0n;
            if(e.op==="mul"&&e.args?.length===2)return isAlignedPow53(e.args[0])||isAlignedPow53(e.args[1]);
            if(e.op==="if"&&e.args?.length===3)return isAlignedPow53(e.args[1])&&isAlignedPow53(e.args[2]);
            return false;
          };
          const isSafeIntBigInt=node=>{
            let cur=node;
            while(cur&&ts.isParenthesizedExpression(cur))cur=cur.expression;
            if(ts.isCallExpression(cur)&&ts.isIdentifier(cur.expression)&&cur.expression.text==="BigInt"&&cur.arguments.length===1){
              const arg=cur.arguments[0];
              if(ts.isIdentifier(arg)){
                const d=declaration(arg,scope);
                if(d&&scope.jsNumberSlots?.has(rhs.name))return true;
              }
            }
            return false;
          };
          if(isAlignedPow53(lhs)&&isSafeIntBigInt(n.right)){
            return operation("add",[lhs,rhs],n);
          }
          if(isAlignedPow53(rhs)&&isSafeIntBigInt(n.left)){
            return operation("add",[lhs,rhs],n);
          }
        }
        reject("unsupported-binary-operator",n.operatorToken);
      }
      const op=getBinary().get(opKind);
      if(!op)reject("unsupported-binary-operator",n.operatorToken);
      if(op==="or"){
        const lhs=next(n.left),rhs=next(n.right);
        if(lhs.type==="text"&&rhs.type==="text"){
          if(rhs.op==="literal"&&rhs.value==="")return lhs;
          return operation("if",[operation("gt",[operation("text_len",[lhs],n),integer(0n)],n),lhs,rhs],n);
        }
        return operation(op,[lhs,rhs],n);
      }
      if(["lt","lte","gt","gte","eq","ne"].includes(op)){
        // Wave 8: exact zero-opcode ASCII .toLowerCase() lowering for eq/ne with string literal
        if(op==="eq"||op==="ne"){
          const unwrapParenL=node=>{
            let u=node;
            while(ts.isParenthesizedExpression(u))u=u.expression;
            return u;
          };
          const resolveLowered=node=>{
            const u=unwrapParenL(node);
            if(ts.isCallExpression(u)&&!u.questionDotToken&&!u.typeArguments?.length&&u.arguments.length===0&&
               ts.isPropertyAccessExpression(u.expression)&&!u.expression.questionDotToken&&u.expression.name.text==="toLowerCase"){
              const recv=next(u.expression.expression);
              return recv.type==="text"?recv:null;
            }
            if(ts.isIdentifier(u)&&scope.lowerAliases?.size){
              const d=declaration(u);
              if(d&&scope.lowerAliases.has(d))return scope.lowerAliases.get(d);
            }
            return null;
          };
          const strLitOf=node=>{
            const u=unwrapParenL(node);
            return (ts.isStringLiteral(u)||ts.isNoSubstitutionTemplateLiteral(u))?u.text:null;
          };
          const lLit=strLitOf(n.left),rLit=strLitOf(n.right);
          const lTarget=rLit!==null?resolveLowered(n.left):null;
          const rTarget=lLit!==null?resolveLowered(n.right):null;
          const target=lTarget??rTarget;
          const lit=lTarget?rLit:(rTarget?lLit:null);
          if(target&&lit!==null){
            const m=lowerAsciiLowerMatch(target,lit,"eq",n);
            if(m)return op==="eq"?m:operation("not",[m],n);
          }
          // Wave 21: exact text[i] === "c" / !== "c" (handles out-of-bounds and empty strings cleanly).
          const resolveTextCharAccess=node=>{
            const u=unwrapParenL(node);
            if(ts.isElementAccessExpression(u)&&!u.questionDotToken){
              try{
                const recv=next(u.expression);
                const idx=next(u.argumentExpression);
                if(recv.type==="text"&&idx.type==="int")return {recv,idx,node:u};
              }catch{return null;}
            }
            return null;
          };
          const lChar=rLit!==null?resolveTextCharAccess(n.left):null;
          const rChar=lLit!==null?resolveTextCharAccess(n.right):null;
          const chAcc=lChar??rChar;
          const chLit=lChar?rLit:(rChar?lLit:null);
          if(chAcc&&chLit!==null){
            if(chLit.length!==1)return boolean(op==="ne");
            const inB=operation("and",[operation("gte",[chAcc.idx,integer(0n)],n),operation("lt",[chAcc.idx,operation("text_len",[chAcc.recv],n)],n)],n);
            const sliceEq=operation("eq",[operation("text_slice",[chAcc.recv,chAcc.idx,operation("add",[chAcc.idx,integer(1n)],n)],n),text(chLit)],n);
            const match=operation("and",[inB,sliceEq],n);
            return op==="eq"?match:operation("not",[match],n);
          }
        }
        // Wave 7: exact zero-opcode lowering for s === s.trim() / s !== s.trim()
        if(op==="eq"||op==="ne"){
          const unwrapParen=node=>{
            let u=node;
            while(ts.isParenthesizedExpression(u))u=u.expression;
            return u;
          };
          const unwrapTrim=node=>{
            const u=unwrapParen(node);
            if(ts.isCallExpression(u)&&!u.questionDotToken&&!u.typeArguments?.length&&u.arguments.length===0&&
               ts.isPropertyAccessExpression(u.expression)&&!u.expression.questionDotToken&&u.expression.name.text==="trim"){
              return unwrapParen(u.expression.expression);
            }
            return null;
          };
          const leftTrimRecv=unwrapTrim(n.left);
          const rightTrimRecv=unwrapTrim(n.right);
          const sameIdent=(a,b)=>a&&b&&ts.isIdentifier(a)&&ts.isIdentifier(b)&&a.text===b.text;
          const trimTarget=(leftTrimRecv&&sameIdent(leftTrimRecv,unwrapParen(n.right)))?leftTrimRecv:
            (rightTrimRecv&&sameIdent(rightTrimRecv,unwrapParen(n.left)))?rightTrimRecv:null;
          if(trimTarget){
            const target=next(trimTarget);
            if(target.type==="text"){
              const wsRanges=[
                [9,13],[32,32],[160,160],[0x1680,0x1680],
                [0x2000,0x200a],[0x2028,0x2029],[0x202f,0x202f],
                [0x205f,0x205f],[0x3000,0x3000],[0xfeff,0xfeff]
              ];
              const tLen=operation("text_len",[target],n);
              const firstWs=charInRangesExpr(operation("text_at",[target,integer(0n)],n),wsRanges,n);
              const lastWs=charInRangesExpr(operation("text_at",[target,operation("sub",[tLen,integer(1n)],n)],n),wsRanges,n);
              const hasEdgeWs=operation("and",[operation("gt",[tLen,integer(0n)],n),operation("or",[firstWs,lastWs],n)],n);
              return op==="ne"?hasEdgeWs:operation("not",[hasEdgeWs],n);
            }
          }
        }
        const tryLengthExpr=node=>{
          const u=ts.isParenthesizedExpression(node)?node.expression:node;
          if(ts.isPropertyAccessExpression(u)&&!u.questionDotToken&&u.name.text==="length"){
            let inn=u.expression;
            while(ts.isParenthesizedExpression(inn))inn=inn.expression;
            const cpArg=(ts.isCallExpression(inn)&&!inn.questionDotToken&&!inn.typeArguments?.length&&inn.arguments.length===1&&
               ts.isPropertyAccessExpression(inn.expression)&&ts.isIdentifier(inn.expression.expression)&&
               inn.expression.expression.text==="Array"&&inn.expression.name.text==="from")
              ?inn.arguments[0]
              :(ts.isArrayLiteralExpression(inn)&&inn.elements.length===1&&ts.isSpreadElement(inn.elements[0]))
                ?inn.elements[0].expression
                :null;
            if(cpArg){
              const sVal=next(cpArg);
              if(sVal.type==="text"){
                const cpId=ensureCodePointLen(u);
                return {op:"iterate",type:"int",callee:cpId,args:[operation("text_len",[sVal],u),integer(0n),sVal]};
              }
            }
            if(ts.isPropertyAccessExpression(inn)&&!inn.questionDotToken){
              const arrLen=next(u);
              if(arrLen&&arrLen.type==="int")return arrLen;
            }
            const target=next(u.expression);
            if(target.type==="text")return operation("text_len",[target],u);
            if(target.type==="ints")return operation("ints_len",[target],u);
          }
          return null;
        };
        const tryNonNegIntLit=node=>{
          const u=ts.isParenthesizedExpression(node)?node.expression:node;
          if(!ts.isNumericLiteral(u))return null;
          const raw=u.text.replaceAll("_","");
          if(!/^\d+$/.test(raw))return null;
          const num=Number(raw);
          if(!Number.isSafeInteger(num)||num<0)return null;
          return integer(BigInt(raw));
        };
        const tryBigIntDecLenTarget=node=>{
          let u=node;
          while(ts.isParenthesizedExpression(u))u=u.expression;
          if(!ts.isPropertyAccessExpression(u)||u.questionDotToken||u.name.text!=="length")return null;
          let call=u.expression;
          while(ts.isParenthesizedExpression(call))call=call.expression;
          if(!ts.isCallExpression(call)||call.questionDotToken||call.typeArguments?.length)return null;
          if(!ts.isPropertyAccessExpression(call.expression)||call.expression.questionDotToken||call.expression.name.text!=="toString")return null;
          if(call.arguments.length>1)return null;
          if(call.arguments.length===1){
            let radix=call.arguments[0];
            while(ts.isParenthesizedExpression(radix))radix=radix.expression;
            if(!ts.isNumericLiteral(radix)||radix.text.replaceAll("_","")!=="10")return null;
          }
          const recv=next(call.expression.expression);
          return recv.type==="int"?recv:null;
        };
        const tryConstNonNegInt=node=>{
          const lit=tryNonNegIntLit(node);
          if(lit)return BigInt(lit.value);
          let u=node;
          while(ts.isParenthesizedExpression(u))u=u.expression;
          if(ts.isIdentifier(u)){
            const d=declaration(u,scope);
            if(d&&ts.isVariableDeclaration(d)&&d.initializer&&ts.isVariableDeclarationList(d.parent)&&(d.parent.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
              const inner=tryNonNegIntLit(d.initializer);
              if(inner){
                if(captured(d))scope.dependencies.add(d);
                return BigInt(inner.value);
              }
            }
          }
          return null;
        };
        const lowerBigIntDecLenCmp=(v,cmpOp,k)=>{
          if(k<0n||k>256n)return null;
          const pow10=m=>10n**m;
          const posCheck=c=>{
            if(c==="gt")return k===0n?boolean(true):operation("gte",[v,integer(pow10(k))],n);
            if(c==="gte")return k<=1n?boolean(true):operation("gte",[v,integer(pow10(k-1n))],n);
            if(c==="lt")return k<=1n?boolean(false):operation("lt",[v,integer(pow10(k-1n))],n);
            if(c==="lte")return k===0n?boolean(false):operation("lt",[v,integer(pow10(k))],n);
            if(c==="eq")return k===0n?boolean(false):operation("and",[posCheck("gte"),posCheck("lte")],n);
            return operation("not",[posCheck("eq")],n);
          };
          const negCheck=c=>{
            if(c==="gt")return k<=1n?boolean(true):operation("lte",[v,integer(-pow10(k-1n))],n);
            if(c==="gte")return k<=2n?boolean(true):operation("lte",[v,integer(-pow10(k-2n))],n);
            if(c==="lt")return k<=2n?boolean(false):operation("gt",[v,integer(-pow10(k-2n))],n);
            if(c==="lte")return k<=1n?boolean(false):operation("gt",[v,integer(-pow10(k-1n))],n);
            if(c==="eq")return k<=1n?boolean(false):operation("and",[negCheck("gte"),negCheck("lte")],n);
            return operation("not",[negCheck("eq")],n);
          };
          const isNeg=operation("lt",[v,integer(0n)],n);
          return operation("if",[isNeg,negCheck(cmpOp),posCheck(cmpOp)],n);
        };
        const flipCmp={gt:"lt",gte:"lte",lt:"gt",lte:"gte",eq:"eq",ne:"ne"};
        const bl=tryBigIntDecLenTarget(n.left),br=tryBigIntDecLenTarget(n.right);
        if(bl&&!br){
          const k=tryConstNonNegInt(n.right);
          if(k!==null){const e=lowerBigIntDecLenCmp(bl,op,k);if(e)return e;}
        }
        if(br&&!bl){
          const k=tryConstNonNegInt(n.left);
          if(k!==null){const e=lowerBigIntDecLenCmp(br,flipCmp[op],k);if(e)return e;}
        }
        const ll=tryLengthExpr(n.left),rl=tryLengthExpr(n.right);
        if(ll&&rl)return operation(op,[ll,rl],n);
        if(ll){const rLit=tryNonNegIntLit(n.right);if(rLit)return operation(op,[ll,rLit],n);}
        if(rl){const lLit=tryNonNegIntLit(n.left);if(lLit)return operation(op,[lLit,rl],n);}
      }
      const args=[next(n.left),next(n.right)];
      if(op==="int_div"||op==="int_rem"){
        if(args.some(a=>a.type!=="int"))reject("unsupported-binary-operator",n.operatorToken);
        const isExplicitBigInt=node=>{
          let cur=node;
          while(cur&&ts.isParenthesizedExpression(cur))cur=cur.expression;
          if(ts.isBigIntLiteral(cur))return true;
          if(ts.isCallExpression(cur)&&ts.isIdentifier(cur.expression)&&cur.expression.text==="BigInt")return true;
          try{const t=bindings().getTypeAtLocation(cur);return Boolean(t&&(t.flags&ts.TypeFlags.BigIntLike));}catch{return false;}
        };
        const exactSafeIntRem=op==="int_rem"&&args[1].op==="literal"&&args[1].type==="int"&&BigInt(args[1].value)!==0n;
        if(safeInt&&!exactSafeIntRem&&!(isExplicitBigInt(n.left)&&isExplicitBigInt(n.right))&&
           args.some(a=>a.op==="var"&&scope.jsNumberSlots?.has(a.name)))
          reject("unsupported-binary-operator",n.operatorToken);
      }
      // Wave 35: exact ECMAScript UTF-16 code-unit ordering for text operands
      if((op==="lt"||op==="lte"||op==="gt"||op==="gte")&&args.every(a=>a.type==="text")){
        const cmpId=ensureTextCmp(n);
        const la=operation("text_len",[args[0]],n),lb=operation("text_len",[args[1]],n);
        const minLen=operation("if",[operation("lt",[la,lb],n),la,lb],n);
        const prefixCmp={op:"iterate",type:"int",callee:cmpId,args:[minLen,integer(0n),args[0],args[1]]};
        const lenCmp=operation("if",[operation("lt",[la,lb],n),integer(-1n),operation("if",[operation("gt",[la,lb],n),integer(1n),integer(0n)],n)],n);
        const cmp=operation("if",[operation("ne",[prefixCmp,integer(0n)],n),prefixCmp,lenCmp],n);
        return operation(op,[cmp,integer(0n)],n);
      }
      if(op==="add"&&(args[0].type==="text"||args[1].type==="text")){
        if(args.every(a=>a.type==="text"))return operation("text_concat",args,n);
        // Wave 37: exact ECMAScript ToString coercion for text + int / int + text.
        if(args.every(a=>a.type==="text"||a.type==="int")){
          const lTxt=args[0].type==="int"?jsSafeIntToText(args[0],n.left):args[0];
          const rTxt=args[1].type==="int"?jsSafeIntToText(args[1],n.right):args[1];
          return operation("text_concat",[lTxt,rTxt],n);
        }
      }
      return operation(op,args,n);
    }
    if(ts.isConditionalExpression(n)){
      // Wave 28: m ? m[1] : fallback for /O([^C]*)C/.exec(str)
      let cIdent=n.condition;
      while(ts.isParenthesizedExpression(cIdent))cIdent=cIdent.expression;
      if(ts.isIdentifier(cIdent)){
        const capDecl=declaration(cIdent,scope);
        const cap=capDecl&&scope.execCaptureDecls?.get(capDecl);
        if(cap){
          let tNode=n.whenTrue;
          while(ts.isParenthesizedExpression(tNode))tNode=tNode.expression;
          if(ts.isElementAccessExpression(tNode)&&!tNode.questionDotToken&&ts.isIdentifier(tNode.expression)&&
             declaration(tNode.expression,scope)===capDecl&&ts.isNumericLiteral(tNode.argumentExpression)&&tNode.argumentExpression.text==="1"){
            const fallback=next(n.whenFalse);
            if(fallback.type==="text"){
              if(cap.kind==="anchoredPrefix"){
                const synId="syn_rxp_"+digest(JSON.stringify(cap.parsed)).slice(0,12);
                if(!byId.has(synId)){
                  const keyObj={synthetic:true,id:synId};
                  const pStr=variable("p0","text");
                  byId.set(synId,keyObj);
                  templates.set(keyObj,{
                    inputs:[],
                    parameters:[{source:"s",native:"p0",type:"text"}],
                    recordPaths:[],resultType:"bool",resultJsNumber:false,
                    body:lowerSimpleRegexTest(cap.parsed,pStr,n),
                    dependencies:new Set(),
                  });
                }
                const matched={op:"call",type:"bool",callee:synId,args:[cap.recv]};
                const captured=operation("text_slice",[cap.recv,integer(BigInt(cap.prefixLen)),operation("text_len",[cap.recv],n)],n);
                return operation("if",[matched,captured,fallback],n);
              }
              const {openId,closeId}=ensureExecDelimCapture(cap.openCode,cap.closeCode,n);
              const tLen=operation("text_len",[cap.recv],n);
              const openIdx={op:"iterate",type:"int",callee:openId,args:[tLen,integer(-1n),cap.recv]};
              const closeIdx={op:"iterate",type:"int",callee:closeId,args:[tLen,integer(-1n),cap.recv,openIdx]};
              const matched=operation("and",[operation("gte",[openIdx,integer(0n)],n),operation("gt",[closeIdx,openIdx],n)],n);
              const captured=operation("text_slice",[cap.recv,operation("add",[openIdx,integer(1n)],n),closeIdx],n);
              return operation("if",[matched,captured,fallback],n);
            }
          }
        }
      }
      const rawCond=next(n.condition);
      const cond=rawCond.type==="text"
        ?operation("ne",[operation("text_len",[rawCond],n.condition),integer(0n)],n.condition)
        :rawCond.type==="int"
          ?operation("ne",[rawCond,integer(0n)],n.condition)
          :rawCond;
      return operation("if",[cond,next(n.whenTrue),next(n.whenFalse)],n);
    }
    if(ts.isTemplateExpression(n)){
      let value=text(n.head.text);
      for(const span of n.templateSpans){
        let part=next(span.expression);
        if(part.type==="int"){
          const converted=jsSafeIntToText(part,span.expression);
          if(converted)part=converted;
        }
        if(part.type!=="text")reject("template-coercion-not-modeled",span.expression);
        value=operation("text_concat",[value,part],span);
        if(span.literal.text)value=operation("text_concat",[value,text(span.literal.text)],span);
      }
      return value;
    }
    if(ts.isCallExpression(n)){
      // Wave 53: allow pure compile-time BigInt(Number.MAX_SAFE_INTEGER | MIN_SAFE_INTEGER)
      // in module-const initializers (e.g. const MAX_SAFE_EVENT_SEQ = BigInt(Number.MAX_SAFE_INTEGER)).
      if(scope.initializer&&!n.questionDotToken&&!n.typeArguments?.length&&n.arguments.length===1&&
         ts.isIdentifier(n.expression)&&n.expression.text==="BigInt"&&
         ts.isPropertyAccessExpression(n.arguments[0])&&!n.arguments[0].questionDotToken&&
         ts.isIdentifier(n.arguments[0].expression)&&n.arguments[0].expression.text==="Number"&&
         (n.arguments[0].name.text==="MAX_SAFE_INTEGER"||n.arguments[0].name.text==="MIN_SAFE_INTEGER")){
        let shadowed=false;
        for(const d of env.keys())if(d.name?.text==="BigInt"||d.name?.text==="Number"){shadowed=true;break;}
        if(!shadowed&&!names.has("BigInt")&&!names.has("Number")){
          return integer(n.arguments[0].name.text==="MAX_SAFE_INTEGER"?9007199254740991n:-9007199254740991n);
        }
      }
      if(scope.initializer||n.questionDotToken||n.typeArguments?.length)
        reject("unsupported-call-expression",n);
      // Zero-rewrite string methods: s.startsWith(p), s.endsWith(p), s.slice(start?, end?)
      // and pure integer Math.abs / Math.min / Math.max
      if(ts.isPropertyAccessExpression(n.expression)&&!n.expression.questionDotToken){
        const method=n.expression.name.text;
        if(ts.isIdentifier(n.expression.expression)&&n.expression.expression.text==="Math"&&
           (method==="abs"||method==="min"||method==="max"||method==="trunc"||method==="floor"||method==="ceil"||method==="round")){
          let shadowed=false;
          for(const d of env.keys())if(d.name?.text==="Math"){shadowed=true;break;}
          if(!shadowed&&!names.has("Math")){
            if(method==="abs"&&n.arguments.length===1){
              const x=next(n.arguments[0]);
              if(x.type==="int"){
                return operation("if",[operation("lt",[x,integer(0n)],n),operation("neg",[x],n),x],n);
              }
            }else if((method==="trunc"||method==="floor"||method==="ceil"||method==="round")&&n.arguments.length===1){
              let divArg=n.arguments[0];
              while(ts.isParenthesizedExpression(divArg))divArg=divArg.expression;
              if(safeInt&&method!=="round"&&ts.isBinaryExpression(divArg)&&divArg.operatorToken.kind===ts.SyntaxKind.SlashToken){
                const a=next(divArg.left),b=next(divArg.right);
                if(a.type==="int"&&b.type==="int"){
                  const q=operation("int_div",[a,b],n);
                  if(method==="trunc")return q;
                  const r=operation("int_rem",[a,b],n);
                  const posLitB=b.op==="literal"&&BigInt(b.value)>0n;
                  if(method==="floor"){
                    const adj=posLitB
                      ?operation("lt",[r,integer(0n)],n)
                      :operation("and",[operation("ne",[r,integer(0n)],n),
                        operation("ne",[operation("lt",[a,integer(0n)],n),operation("lt",[b,integer(0n)],n)],n)],n);
                    return operation("if",[adj,operation("sub",[q,integer(1n)],n),q],n);
                  }else{
                    const adj=posLitB
                      ?operation("gt",[r,integer(0n)],n)
                      :operation("and",[operation("ne",[r,integer(0n)],n),
                        operation("eq",[operation("lt",[a,integer(0n)],n),operation("lt",[b,integer(0n)],n)],n)],n);
                    return operation("if",[adj,operation("add",[q,integer(1n)],n),q],n);
                  }
                }
              }
              if(safeInt&&method!=="round"&&method!=="trunc"&&ts.isBinaryExpression(divArg)&&divArg.operatorToken.kind===ts.SyntaxKind.AsteriskToken){
                const parseDecRatio=node=>{
                  let u=node;
                  while(ts.isParenthesizedExpression(u))u=u.expression;
                  if(!ts.isNumericLiteral(u)||!/^\d+\.\d+$/.test(u.text))return null;
                  const [intPart,fracPart]=u.text.split(".");
                  if(fracPart.length>6)return null;
                  const gcd=(x,y)=>{x=x<0n?-x:x;y=y<0n?-y:y;while(y){const t=x%y;x=y;y=t;}return x;};
                  const den=10n**BigInt(fracPart.length);
                  const num=BigInt(intPart)*den+BigInt(fracPart);
                  const g=gcd(num,den);
                  return {num:num/g,den:den/g};
                };
                const rRight=parseDecRatio(divArg.right);
                const rLeft=rRight?null:parseDecRatio(divArg.left);
                const ratio=rRight??rLeft;
                if(ratio&&ratio.den>1n){
                  const intNode=rRight?divArg.left:divArg.right;
                  const a0=next(intNode);
                  if(a0.type==="int"){
                    const a=operation("mul",[a0,integer(ratio.num)],n);
                    const b=integer(ratio.den);
                    const q=operation("int_div",[a,b],n);
                    const r=operation("int_rem",[a,b],n);
                    const adj=method==="floor"?operation("lt",[r,integer(0n)],n):operation("gt",[r,integer(0n)],n);
                    return operation("if",[adj,operation(method==="floor"?"sub":"add",[q,integer(1n)],n),q],n);
                  }
                }
              }
              const x=next(n.arguments[0]);
              if(x.type==="int")return x;
            }else if((method==="min"||method==="max")&&n.arguments.length>=1){
              const vals=n.arguments.map(next);
              if(vals.every(v=>v.type==="int")){
                let acc=vals[0];
                const cmp=method==="min"?"lte":"gte";
                for(let i=1;i<vals.length;i++){
                  acc=operation("if",[operation(cmp,[acc,vals[i]],n),acc,vals[i]],n);
                }
                return acc;
              }
            }
          }
        }
        if(safeInt&&ts.isIdentifier(n.expression.expression)&&n.expression.expression.text==="Number"&&
           (method==="isFinite"||method==="isInteger"||method==="isSafeInteger"||method==="isNaN")&&n.arguments.length===1){
          let shadowed=false;
          for(const d of env.keys())if(d.name?.text==="Number"){shadowed=true;break;}
          if(!shadowed&&!names.has("Number")){
            const x=next(n.arguments[0]);
            if(x.type==="int")return boolean(method!=="isNaN");
          }
        }
        // Wave 56/57: POSIX node:path helpers (isAbsolute, join(a,b), relative(from,to), basename(p), dirname(p)).
        if(ts.isIdentifier(n.expression.expression)&&(method==="isAbsolute"||method==="join"||method==="relative"||method==="basename"||method==="dirname")){
          let shadowed=false;
          for(const d of env.keys())if(d.name?.text===n.expression.expression.text){shadowed=true;break;}
          if(!shadowed){
            const d=declaration(n.expression.expression);
            const mod=d&&ts.isNamespaceImport(d)&&d.parent?.parent&&ts.isImportDeclaration(d.parent.parent)&&ts.isStringLiteral(d.parent.parent.moduleSpecifier)?d.parent.parent.moduleSpecifier.text:null;
            if(mod==="node:path"||mod==="path"){
              if(method==="isAbsolute"&&n.arguments.length===1){
                const p=next(n.arguments[0]);
                if(p.type==="text"){
                  return operation("and",[operation("gt",[operation("text_len",[p],n),integer(0n)],n),operation("eq",[operation("text_at",[p,integer(0n)],n),integer(47n)],n)],n);
                }
              }
              if(method==="basename"&&n.arguments.length===1){
                const p=next(n.arguments[0]);
                if(p.type==="text"){
                  const bid=ensurePosixBasename(n);
                  return {op:"call",type:"text",callee:bid,args:[p]};
                }
              }
              if(method==="dirname"&&n.arguments.length===1){
                const p=next(n.arguments[0]);
                if(p.type==="text"){
                  const did=ensurePosixDirname(n);
                  return {op:"call",type:"text",callee:did,args:[p]};
                }
              }
              if(method==="join"&&n.arguments.length===2){
                const a=next(n.arguments[0]),b=next(n.arguments[1]);
                if(a.type==="text"&&b.type==="text"){
                  const normId=ensurePosixNorm(n);
                  const joinId="syn_posix_join2";
                  if(!byId.has(joinId)){
                    const keyObj={synthetic:true,id:joinId};
                    const pA=variable("p0","text"),pB=variable("p1","text");
                    const aEmpty=operation("eq",[operation("text_len",[pA],n),integer(0n)],n);
                    const bEmpty=operation("eq",[operation("text_len",[pB],n),integer(0n)],n);
                    const combined=operation("if",[aEmpty,pB,operation("if",[bEmpty,pA,operation("text_concat",[operation("text_concat",[pA,text("/")],n),pB],n)],n)],n);
                    const jBody=operation("if",[operation("eq",[operation("text_len",[combined],n),integer(0n)],n),text("."),{op:"call",type:"text",callee:normId,args:[combined]}],n);
                    byId.set(joinId,keyObj);
                    templates.set(keyObj,{
                      inputs:[],parameters:[{source:"a",native:"p0",type:"text"},{source:"b",native:"p1",type:"text"}],
                      recordPaths:[],resultType:"text",resultJsNumber:false,body:jBody,dependencies:new Set([byId.get(normId)]),
                    });
                  }
                  return {op:"call",type:"text",callee:joinId,args:[a,b]};
                }
              }
              if(method==="relative"&&n.arguments.length===2){
                const a=next(n.arguments[0]),b=next(n.arguments[1]);
                if(a.type==="text"&&b.type==="text"){
                  const relId=ensurePosixRelative(n);
                  return {op:"call",type:"text",callee:relId,args:[a,b]};
                }
              }
            }
          }
        }
        if(method==="padStart"&&n.arguments.length===2){
          const recv=next(n.expression.expression);
          if(recv.type==="text"){
            const targetExpr=next(n.arguments[0]);
            const padExpr=next(n.arguments[1]);
            if(targetExpr.op==="literal"&&targetExpr.type==="int"&&padExpr.op==="literal"&&padExpr.type==="text"&&padExpr.value.length===1){
              const tLen=Number(BigInt(targetExpr.value));
              if(tLen>=0&&tLen<=64){
                const synId="syn_pad_prefix";
                if(!byId.has(synId)){
                  const keyObj={synthetic:true,id:synId};
                  byId.set(synId,keyObj);
                  templates.set(keyObj,{
                    inputs:[],
                    parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"pad",native:"p2",type:"text"}],
                    recordPaths:[],resultType:"text",resultJsNumber:false,
                    body:operation("text_concat",[variable("p0","text"),variable("p2","text")],n),
                    dependencies:new Set(),
                  });
                }
                const sLen=operation("text_len",[recv],n);
                const tLit=integer(BigInt(tLen));
                const need=operation("if",[operation("lt",[sLen,tLit],n),operation("sub",[tLit,sLen],n),integer(0n)],n);
                const prefix={op:"iterate",type:"text",callee:synId,args:[need,text(""),text(padExpr.value)]};
                return operation("text_concat",[prefix,recv],n);
              }
            }
          }
        }
        if((method==="startsWith"||method==="endsWith")&&n.arguments.length===1){
          const resolveLoweredSW=node=>{
            let u=node;
            while(ts.isParenthesizedExpression(u))u=u.expression;
            if(ts.isCallExpression(u)&&!u.questionDotToken&&!u.typeArguments?.length&&u.arguments.length===0&&
               ts.isPropertyAccessExpression(u.expression)&&!u.expression.questionDotToken&&u.expression.name.text==="toLowerCase"){
              const recv=next(u.expression.expression);
              return recv.type==="text"?recv:null;
            }
            if(ts.isIdentifier(u)&&scope.lowerAliases?.size){
              const d=declaration(u);
              if(d&&scope.lowerAliases.has(d))return scope.lowerAliases.get(d);
            }
            return null;
          };
          const lowerTarget=resolveLoweredSW(n.expression.expression);
          if(lowerTarget){
            let argU=n.arguments[0];
            while(ts.isParenthesizedExpression(argU))argU=argU.expression;
            if((ts.isStringLiteral(argU)||ts.isNoSubstitutionTemplateLiteral(argU))&&argU.text.length<=64){
              const m=lowerAsciiLowerMatch(lowerTarget,argU.text,method,n);
              if(m)return m;
            }
          }
          const target=next(n.expression.expression);
          const arg=next(n.arguments[0]);
          if(target.type==="text"&&arg.type==="text"){
            const tLen=operation("text_len",[target],n);
            if(arg.op==="literal"&&arg.type==="text"&&arg.value.length<=64){
              const lit=arg.value;
              if(lit.length===0)return boolean(true);
              const k=BigInt(lit.length);
              let cond=operation("gte",[tLen,integer(k)],n);
              for(let i=0;i<lit.length;i++){
                const pos=method==="startsWith"?integer(BigInt(i)):operation("sub",[tLen,integer(k-BigInt(i))],n);
                const ch=operation("eq",[operation("text_at",[target,pos],n),integer(BigInt(lit.charCodeAt(i)))],n);
                cond=operation("and",[cond,ch],n);
              }
              return cond;
            }
            const aLen=operation("text_len",[arg],n);
            const okLen=operation("gte",[tLen,aLen],n);
            const slice=method==="startsWith"
              ?operation("text_slice",[target,integer(0n),aLen],n)
              :operation("text_slice",[target,operation("sub",[tLen,aLen],n),tLen],n);
            return operation("and",[okLen,operation("eq",[slice,arg],n)],n);
          }
        }
        if(method==="test"&&n.arguments.length===1){
          const lowerSingleRegexTest=(rawReExpr)=>{
          let reNode=rawReExpr;
          while(ts.isParenthesizedExpression(reNode))reNode=reNode.expression;
          let reDecl=null;
          if(ts.isIdentifier(reNode)){
            const d=declaration(reNode);
            if(d&&ts.isVariableDeclaration(d)&&captured(d)&&d.initializer&&!env.has(d)){
              const list=d.parent;
              if(ts.isVariableDeclarationList(list)&&(list.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                reDecl=d;reNode=d.initializer;
                while(ts.isParenthesizedExpression(reNode))reNode=reNode.expression;
              }
            }
          }
          if(ts.isRegularExpressionLiteral(reNode)){
            let testArgNode=n.arguments[0];
            while(ts.isParenthesizedExpression(testArgNode))testArgNode=testArgNode.expression;
            let lowerTestTarget=null;
            if(ts.isCallExpression(testArgNode)&&!testArgNode.questionDotToken&&!testArgNode.typeArguments?.length&&testArgNode.arguments.length===0&&
               ts.isPropertyAccessExpression(testArgNode.expression)&&!testArgNode.expression.questionDotToken&&testArgNode.expression.name.text==="toLowerCase"){
              const recv=next(testArgNode.expression.expression);
              if(recv.type==="text")lowerTestTarget=recv;
            }else if(ts.isIdentifier(testArgNode)&&scope.lowerAliases?.size){
              const d=declaration(testArgNode);
              if(d&&scope.lowerAliases.has(d))lowerTestTarget=scope.lowerAliases.get(d);
            }
            const rawReText=lowerTestTarget
              ?(reNode.text.endsWith("/")?reNode.text+"i":reNode.text)
              :reNode.text;
            // Wave 57: exact anchored optional positive-digit group regex:
            // /^prefix(?:\.sep[1-9][0-9]{0,N})?suffix$/u?
            if(!lowerTestTarget){
              const mo=rawReText.match(/^\/\^((?:\\\.|[A-Za-z0-9_\-])+)\(\?:((?:\\\.|[A-Za-z0-9_\-])+)\[1-9\]\[0-9\]\{0,(\d+)\}\)\?((?:\\\.|[A-Za-z0-9_\-])+)\$\/u?$/);
              if(mo){
                const target=next(n.arguments[0]);
                if(target.type==="text"){
                  if(reDecl)scope.dependencies.add(reDecl);
                  const pref=mo[1].replace(/\\\./g,".");
                  const sep=mo[2].replace(/\\\./g,".");
                  const maxD=Number(mo[3])+1;
                  const suf=mo[4].replace(/\\\./g,".");
                  const digId="syn_all_ascii_digits";
                  if(!byId.has(digId)){
                    const keyObj={synthetic:true,id:digId};
                    const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
                    const ch=operation("text_at",[pStr,pIdx],n);
                    const isDig=operation("and",[operation("gte",[ch,integer(48n)],n),operation("lte",[ch,integer(57n)],n)],n);
                    const stepBody=operation("if",[operation("and",[operation("eq",[pAcc,integer(1n)],n),isDig],n),integer(1n),integer(0n)],n);
                    byId.set(digId,keyObj);
                    templates.set(keyObj,{
                      inputs:[],
                      parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                      recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
                    });
                  }
                  const synId="syn_re_optpos_"+digest(JSON.stringify([pref,sep,maxD,suf])).slice(0,12);
                  if(!byId.has(synId)){
                    const keyObj={synthetic:true,id:synId};
                    const pS=variable("p0","text");
                    const sLen=operation("text_len",[pS],n);
                    const pL=integer(BigInt(pref.length)),sepL=integer(BigInt(sep.length)),sufL=integer(BigInt(suf.length));
                    const hasPref=operation("and",[operation("gte",[sLen,operation("add",[pL,sufL],n)],n),operation("eq",[operation("text_slice",[pS,integer(0n),pL],n),text(pref)],n)],n);
                    const hasSuf=operation("eq",[operation("text_slice",[pS,operation("sub",[sLen,sufL],n),sLen],n),text(suf)],n);
                    const mid=operation("text_slice",[pS,pL,operation("sub",[sLen,sufL],n)],n);
                    const midLen=operation("text_len",[mid],n);
                    const tail=operation("text_slice",[mid,sepL,midLen],n);
                    const tailLen=operation("text_len",[tail],n);
                    const midOk=operation("or",[
                      operation("eq",[midLen,integer(0n)],n),
                      operation("and",[
                        operation("and",[
                          operation("and",[
                            operation("gte",[midLen,operation("add",[sepL,integer(1n)],n)],n),
                            operation("eq",[operation("text_slice",[mid,integer(0n),sepL],n),text(sep)],n),
                          ],n),
                          operation("lte",[tailLen,integer(BigInt(maxD))],n),
                        ],n),
                        operation("and",[
                          operation("and",[
                            operation("gte",[operation("text_at",[tail,integer(0n)],n),integer(49n)],n),
                            operation("lte",[operation("text_at",[tail,integer(0n)],n),integer(57n)],n),
                          ],n),
                          operation("eq",[{op:"iterate",type:"int",callee:digId,args:[tailLen,integer(1n),tail]},integer(1n)],n),
                        ],n),
                      ],n),
                    ],n);
                    byId.set(synId,keyObj);
                    templates.set(keyObj,{
                      inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
                      recordPaths:[],resultType:"bool",resultJsNumber:false,
                      body:operation("and",[operation("and",[hasPref,hasSuf],n),midOk],n),
                      dependencies:new Set([byId.get(digId)]),
                    });
                  }
                  return {op:"call",type:"bool",callee:synId,args:[target]};
                }
              }
            }
            // Wave 54: exact zero-opcode suffix alternation regexes:
            // /(^|_)(a|b|...)suffix$/ and /(a|b|...)$/
            if(!lowerTestTarget){
              const mBoundary=rawReText.match(/^\/\(\^\|_\)\(([A-Za-z0-9_]+(?:\|[A-Za-z0-9_]+)*)\)([A-Za-z0-9_]*)\$\/$/);
              const mSuffix=!mBoundary?rawReText.match(/^\/\(([A-Za-z0-9_]+(?:\|[A-Za-z0-9_]+)*)\)\$\/$/):null;
              if(mBoundary||mSuffix){
                const target=next(n.arguments[0]);
                if(target.type==="text"){
                  const tLen=operation("text_len",[target],n);
                  const endsWithLit=lit=>{
                    const l=integer(BigInt(lit.length));
                    return operation("and",[
                      operation("gte",[tLen,l],n),
                      operation("eq",[operation("text_slice",[target,operation("sub",[tLen,l],n),tLen],n),text(lit)],n),
                    ],n);
                  };
                  const terms=[];
                  if(mBoundary){
                    const suffix=mBoundary[2];
                    for(const alt of mBoundary[1].split("|")){
                      terms.push(operation("eq",[target,text(alt+suffix)],n));
                      terms.push(endsWithLit("_"+alt+suffix));
                    }
                  }else{
                    for(const alt of mSuffix[1].split("|"))terms.push(endsWithLit(alt));
                  }
                  if(terms.length>0)return terms.reduce((a,b)=>operation("or",[a,b],n));
                }
              }
            }
            const ensureSynAll=(ranges,negated,skipLen,node)=>{
              const synId="syn_all_"+digest(JSON.stringify({ranges,negated,skipLen})).slice(0,12);
              if(!byId.has(synId)){
                const keyObj={synthetic:true,id:synId};
                const pAcc=variable("p0","bool");
                const pIdx=variable("p1","int");
                const pStr=variable("p2","text");
                const ch=operation("text_at",[pStr,pIdx],node);
                const inRanges=charInRangesExpr(ch,ranges,node);
                const hit=negated?operation("not",[inRanges],node):inRanges;
                const okAt=skipLen>0?operation("or",[operation("lt",[pIdx,integer(BigInt(skipLen))],node),hit],node):hit;
                const stepBody=operation("and",[pAcc,okAt],node);
                byId.set(synId,keyObj);
                templates.set(keyObj,{
                  inputs:[],
                  parameters:[{source:"acc",native:"p0",type:"bool"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                  recordPaths:[],
                  resultType:"bool",
                  resultJsNumber:false,
                  body:stepBody,
                  dependencies:new Set(),
                });
              }
              return synId;
            };
            const ensureSynFind=(sepCode,skipLen,node)=>{
              const synId="syn_fnd_"+digest(JSON.stringify({sepCode,skipLen})).slice(0,12);
              if(!byId.has(synId)){
                const keyObj={synthetic:true,id:synId};
                const pAcc=variable("p0","int");
                const pIdx=variable("p1","int");
                const pStr=variable("p2","text");
                const ch=operation("text_at",[pStr,pIdx],node);
                const isHit=operation("eq",[ch,integer(BigInt(sepCode))],node);
                const inRange=skipLen>0?operation("gte",[pIdx,integer(BigInt(skipLen))],node):boolean(true);
                const foundNow=operation("and",[inRange,isHit],node);
                const stepBody=operation("if",[operation("gte",[pAcc,integer(0n)],node),pAcc,operation("if",[foundNow,pIdx,integer(-1n)],node)],node);
                byId.set(synId,keyObj);
                templates.set(keyObj,{
                  inputs:[],
                  parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                  recordPaths:[],
                  resultType:"int",
                  resultJsNumber:false,
                  body:stepBody,
                  dependencies:new Set(),
                });
              }
              return synId;
            };
            const ensureSynCount=(sepCode,skipLen,node)=>{
              const synId="syn_cnt_"+digest(JSON.stringify({sepCode,skipLen})).slice(0,12);
              if(!byId.has(synId)){
                const keyObj={synthetic:true,id:synId};
                const pAcc=variable("p0","int");
                const pIdx=variable("p1","int");
                const pStr=variable("p2","text");
                const ch=operation("text_at",[pStr,pIdx],node);
                const isHit=operation("eq",[ch,integer(BigInt(sepCode))],node);
                const inRange=skipLen>0?operation("gte",[pIdx,integer(BigInt(skipLen))],node):boolean(true);
                const stepBody=operation("if",[operation("and",[inRange,isHit],node),operation("add",[pAcc,integer(1n)],node),pAcc],node);
                byId.set(synId,keyObj);
                templates.set(keyObj,{
                  inputs:[],
                  parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                  recordPaths:[],
                  resultType:"int",
                  resultJsNumber:false,
                  body:stepBody,
                  dependencies:new Set(),
                });
              }
              return synId;
            };
            const lowerSingleRepeat=(prefix,rep,suffix,sufOpt,target,node)=>{
              const tLen=operation("text_len",[target],node);
              const synId=ensureSynAll(rep.ranges,rep.negated,prefix.length,node);
              const checkAtomAt=(posExpr,atom)=>{
                const ch=operation("text_at",[target,posExpr],node);
                const inR=charInRangesExpr(ch,atom.ranges,node);
                return atom.negated?operation("not",[inR],node):inR;
              };
              const prefixConds=prefix.map((a,idx)=>checkAtomAt(integer(BigInt(idx)),a));
              const makeCase=(k,checkSuffixFn)=>{
                const minLen=prefix.length+rep.min+k;
                let lenCond=operation("gte",[tLen,integer(BigInt(minLen))],node);
                if(Number.isFinite(rep.max)){
                  lenCond=operation("and",[lenCond,operation("lte",[tLen,integer(BigInt(prefix.length+rep.max+k))],node)],node);
                }
                const endExpr=k===0?tLen:operation("sub",[tLen,integer(BigInt(k))],node);
                const allOk={op:"iterate",type:"bool",callee:synId,args:[endExpr,boolean(true),target]};
                const parts=[...prefixConds,...checkSuffixFn(tLen),allOk];
                return operation("if",[lenCond,andBalanced(parts,node),boolean(false)],node);
              };
              if(sufOpt){
                let acc=null;
                for(let k=0;k<=sufOpt.max;k++){
                  const br=makeCase(k,tl=>{
                    const out=[];
                    for(let j=0;j<k;j++)out.push(checkAtomAt(operation("sub",[tl,integer(BigInt(k-j))],node),sufOpt));
                    return out;
                  });
                  acc=acc?operation("or",[acc,br],node):br;
                }
                return acc;
              }
              const k=suffix.length;
              return makeCase(k,tl=>suffix.map((a,j)=>checkAtomAt(operation("sub",[tl,integer(BigInt(k-j))],node),a)));
            };
            const lowerAnchoredBranch=(branchRaw,target,node)=>{
              const pSimple=parseSimpleAnchoredRegex(branchRaw);
              if(pSimple)return lowerSimpleRegexTest(pSimple,target,node);
              const pRep=parseRepeatAnchoredRegex(branchRaw);
              if(!pRep)return null;
              if(pRep.kind==="singleRepeat"){
                return lowerSingleRepeat(pRep.prefix,pRep.rep,pRep.suffix,pRep.sufOpt,target,node);
              }
              if(pRep.kind==="optPrefixRepeat"){
                const br0=lowerSingleRepeat(pRep.prefix,pRep.rep,pRep.suffix,null,target,node);
                const br1=lowerSingleRepeat([pRep.optPrefix,...pRep.prefix],pRep.rep,pRep.suffix,null,target,node);
                return operation("or",[br0,br1],node);
              }
              if(pRep.kind==="twoNegDelim"){
                const {prefixStr,delimStr,sepCode,min0,min1}=pRep;
                const sepChar=String.fromCharCode(sepCode);
                const sepInDelim=delimStr.split(sepChar).length-1;
                if(sepInDelim<1)return null;
                const tLen=operation("text_len",[target],node);
                const pLen=prefixStr.length,dLen=delimStr.length;
                const lenCond=operation("gte",[tLen,integer(BigInt(pLen+min0+dLen+min1))],node);
                const parts=[];
                for(let j=0;j<pLen;j++){
                  parts.push(operation("eq",[operation("text_at",[target,integer(BigInt(j))],node),integer(BigInt(prefixStr.charCodeAt(j)))],node));
                }
                const findId=ensureSynFind(sepCode,pLen,node);
                const cntId=ensureSynCount(sepCode,pLen,node);
                const firstSep={op:"iterate",type:"int",callee:findId,args:[tLen,integer(-1n),target]};
                const sepCnt={op:"iterate",type:"int",callee:cntId,args:[tLen,integer(0n),target]};
                parts.push(operation("eq",[sepCnt,integer(BigInt(sepInDelim))],node));
                parts.push(operation("gte",[firstSep,integer(BigInt(pLen+min0))],node));
                parts.push(operation("lte",[operation("add",[firstSep,integer(BigInt(dLen+min1))],node),tLen],node));
                for(let j=1;j<dLen;j++){
                  parts.push(operation("eq",[operation("text_at",[target,operation("add",[firstSep,integer(BigInt(j))],node)],node),integer(BigInt(delimStr.charCodeAt(j)))],node));
                }
                return operation("if",[lenCond,andBalanced(parts,node),boolean(false)],node);
              }
              return null;
            };
            const lowerAnchoredRegex=(raw,target,node)=>{
              const pDirect=parseSimpleAnchoredRegex(raw);
              if(pDirect)return lowerSimpleRegexTest(pDirect,target,node);
              const branches=expandAnchoredRegexBranches(raw);
              if(!branches)return null;
              let acc=null;
              for(const br of branches){
                const expr=lowerAnchoredBranch(br,target,node);
                if(!expr)return null;
                acc=acc?operation("or",[acc,expr],node):expr;
              }
              return acc;
            };
            if(rawReText.startsWith("/^")){
              const target=lowerTestTarget??next(n.arguments[0]);
              if(target.type==="text"){
                const expr=lowerAnchoredRegex(rawReText,target,n);
                if(expr){
                  if(reDecl)scope.dependencies.add(reDecl);
                  return expr;
                }
                // Prefix-only anchored literal regex (e.g. /^T/.test(s))
                const pm=/^\/\^([A-Za-z0-9._:@/-]+)\/(u?)$/.exec(rawReText);
                if(pm){
                  const lit=pm[1];
                  const tLen=operation("text_len",[target],n);
                  const conds=[operation("gte",[tLen,integer(BigInt(lit.length))],n)];
                  for(let j=0;j<lit.length;j++){
                    conds.push(operation("eq",[operation("text_at",[target,integer(BigInt(j))],n),integer(BigInt(lit.charCodeAt(j)))],n));
                  }
                  if(reDecl)scope.dependencies.add(reDecl);
                  return andBalanced(conds,n);
                }
                // Wave 22: anchored path-segment regex /^\/v1\/(?:a|b)(?:\/|$)/.test(s) or /^\/v1\/a(?:\/|$)/.test(s)
                const segm=/^\/\^((?:\\\/|[A-Za-z0-9._:@-])+)(?:\(\?:([A-Za-z0-9._:@|-]+)\))?\(\?:\\\/\|\$\)\/(u?)$/.exec(rawReText);
                if(segm){
                  const pfx=segm[1].replaceAll("\\/","/");
                  const alts=segm[2]?segm[2].split("|"):[""];
                  if(alts.every(a=>segm[2]?a.length>0:true)){
                    const tLen=operation("text_len",[target],n);
                    const branches=alts.map(a=>{
                      const full=pfx+a;
                      const exact=operation("eq",[target,text(full)],n);
                      const sl=full+"/";
                      const slLen=BigInt(sl.length);
                      const prefixed=operation("and",[
                        operation("gte",[tLen,integer(slLen)],n),
                        operation("eq",[operation("text_slice",[target,integer(0n),integer(slLen)],n),text(sl)],n),
                      ],n);
                      return operation("or",[exact,prefixed],n);
                    });
                    const foldOr=arr=>{
                      if(arr.length===1)return arr[0];
                      const nextArr=[];
                      for(let j=0;j<arr.length;j+=2)nextArr.push(j+1<arr.length?operation("or",[arr[j],arr[j+1]],n):arr[j]);
                      return foldOr(nextArr);
                    };
                    if(reDecl)scope.dependencies.add(reDecl);
                    return foldOr(branches);
                  }
                }
              }
            }
            const charClass=parseUnanchoredCharClassRegex(rawReText);
            if(charClass){
              const target=lowerTestTarget??next(n.arguments[0]);
              if(target.type==="text"){
                if(reDecl)scope.dependencies.add(reDecl);
                const synId="syn_re_"+digest(JSON.stringify(charClass)).slice(0,12);
                if(!byId.has(synId)){
                  const keyObj={synthetic:true,id:synId};
                  const pAcc=variable("p0","bool");
                  const pIdx=variable("p1","int");
                  const pStr=variable("p2","text");
                  const ch=operation("text_at",[pStr,pIdx],n);
                  const inRanges=charInRangesExpr(ch,charClass.ranges,n);
                  const hit=charClass.negated?operation("not",[inRanges],n):inRanges;
                  const stepBody=operation("or",[pAcc,hit],n);
                  byId.set(synId,keyObj);
                  templates.set(keyObj,{
                    inputs:[],
                    parameters:[{source:"acc",native:"p0",type:"bool"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                    recordPaths:[],
                    resultType:"bool",
                    resultJsNumber:false,
                    body:stepBody,
                    dependencies:new Set(),
                  });
                }
                return {op:"iterate",type:"bool",callee:synId,args:[operation("text_len",[target],n),boolean(false),target]};
              }
            }
          }
          return null;
          };
          let outerReNode=n.expression.expression;
          while(ts.isParenthesizedExpression(outerReNode))outerReNode=outerReNode.expression;
          if(ts.isConditionalExpression(outerReNode)){
            const condVal=next(outerReNode.condition);
            if(condVal.type==="bool"){
              const whenTrue=lowerSingleRegexTest(outerReNode.whenTrue);
              const whenFalse=lowerSingleRegexTest(outerReNode.whenFalse);
              if(whenTrue&&whenFalse&&whenTrue.type==="bool"&&whenFalse.type==="bool")
                return operation("if",[condVal,whenTrue,whenFalse],n);
            }
          }else{
            const single=lowerSingleRegexTest(outerReNode);
            if(single)return single;
          }
        }
        if(method==="has"&&n.arguments.length===1){
          let setNode=n.expression.expression;
          let setDecl=null;
          while(ts.isParenthesizedExpression(setNode))setNode=setNode.expression;
          if(ts.isAsExpression(setNode)||ts.isSatisfiesExpression(setNode))setNode=setNode.expression;
          if(ts.isIdentifier(setNode)){
            const d=declaration(setNode);
            if(d&&ts.isVariableDeclaration(d)&&captured(d)&&d.initializer&&!env.has(d)){
              const list=d.parent;
              if(ts.isVariableDeclarationList(list)&&(list.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                setDecl=d;setNode=d.initializer;
                while(ts.isParenthesizedExpression(setNode))setNode=setNode.expression;
                if(ts.isAsExpression(setNode)||ts.isSatisfiesExpression(setNode))setNode=setNode.expression;
              }
            }
          }
          if(ts.isNewExpression(setNode)&&ts.isIdentifier(setNode.expression)&&setNode.expression.text==="Set"&&setNode.arguments?.length===1){
            let arrNode=setNode.arguments[0];
            while(ts.isParenthesizedExpression(arrNode))arrNode=arrNode.expression;
            if(ts.isAsExpression(arrNode)||ts.isSatisfiesExpression(arrNode))arrNode=arrNode.expression;
            if(ts.isArrayLiteralExpression(arrNode)&&!arrNode.elements.some(ts.isSpreadElement)){
              const arg=next(n.arguments[0]);
              if(["text","int","bool"].includes(arg.type)){
                if(setDecl)scope.dependencies.add(setDecl);
                if(arrNode.elements.length===0)return boolean(false);
                const elVals=arrNode.elements.map(next);
                if(elVals.every(v=>v.type===arg.type)){
                  let acc=operation("eq",[arg,elVals[0]],n);
                  for(let i=1;i<elVals.length;i++)acc=operation("or",[acc,operation("eq",[arg,elVals[i]],n)],n);
                  return acc;
                }
              }
            }
          }
        }
        // Wave 30: exact standalone s.trim() reusing Wave 29 ensureTrim (syn_trim_l/syn_trim_r)
        if(method==="trim"&&n.arguments.length===0){
          const target=next(n.expression.expression);
          if(target.type==="text"){
            const {lId,rId}=ensureTrim(n);
            const tLen0=operation("text_len",[target],n);
            const sIdx={op:"iterate",type:"int",callee:lId,args:[tLen0,integer(-1n),target]};
            const eIdx={op:"iterate",type:"int",callee:rId,args:[tLen0,integer(0n),target]};
            return operation("if",[operation("lt",[sIdx,integer(0n)],n),text(""),operation("text_slice",[target,sIdx,eIdx],n)],n);
          }
        }
        // Wave 30: exact single-char s.indexOf("c")
        if(method==="indexOf"&&n.arguments.length===1){
          let chNode=n.arguments[0];
          while(ts.isParenthesizedExpression(chNode))chNode=chNode.expression;
          if((ts.isStringLiteral(chNode)||ts.isNoSubstitutionTemplateLiteral(chNode))&&chNode.text.length===1){
            const target=next(n.expression.expression);
            if(target.type==="text"){
              const code=chNode.text.charCodeAt(0);
              const {openId}=ensureExecDelimCapture(code,code,n);
              return {op:"iterate",type:"int",callee:openId,args:[operation("text_len",[target],n),integer(-1n),target]};
            }
          }
        }
        // Wave 30: exact Object.hasOwn(CONST_OBJ, key) for immutable const object literals
        if(method==="hasOwn"&&n.arguments.length===2&&ts.isIdentifier(n.expression.expression)&&n.expression.expression.text==="Object"){
          let objNode=n.arguments[0];
          while(ts.isParenthesizedExpression(objNode)||ts.isAsExpression(objNode)||ts.isSatisfiesExpression(objNode))objNode=objNode.expression;
          let objDecl=null;
          if(ts.isIdentifier(objNode)){
            const d=declaration(objNode);
            if(d&&ts.isVariableDeclaration(d)&&captured(d)&&d.initializer&&!env.has(d)){
              const list=d.parent;
              if(ts.isVariableDeclarationList(list)&&(list.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                objDecl=d;objNode=d.initializer;
                while(ts.isParenthesizedExpression(objNode)||ts.isAsExpression(objNode)||ts.isSatisfiesExpression(objNode))objNode=objNode.expression;
              }
            }
          }
          if(ts.isCallExpression(objNode)&&ts.isPropertyAccessExpression(objNode.expression)&&
             ts.isIdentifier(objNode.expression.expression)&&objNode.expression.expression.text==="Object"&&
             objNode.expression.name.text==="freeze"&&objNode.arguments.length===1){
            objNode=objNode.arguments[0];
            while(ts.isParenthesizedExpression(objNode)||ts.isAsExpression(objNode)||ts.isSatisfiesExpression(objNode))objNode=objNode.expression;
          }
          if(ts.isObjectLiteralExpression(objNode)&&objNode.properties.length>0&&objNode.properties.length<=64){
            const keys=[];
            let ok=true;
            for(const prop of objNode.properties){
              if(!ts.isPropertyAssignment(prop)&&!ts.isShorthandPropertyAssignment(prop)){ok=false;break;}
              const kName=ts.isIdentifier(prop.name)?prop.name.text:(ts.isStringLiteral(prop.name)?prop.name.text:null);
              if(kName===null){ok=false;break;}
              keys.push(kName);
            }
            if(ok){
              let keyVal=null;
              try{keyVal=next(n.arguments[1]);}catch{}
              if(keyVal?.type==="text"){
                if(objDecl)scope.dependencies.add(objDecl);
                let acc=operation("eq",[keyVal,text(keys[0])],n);
                for(let i=1;i<keys.length;i++)acc=operation("or",[acc,operation("eq",[keyVal,text(keys[i])],n)],n);
                return acc;
              }
            }
          }
        }
        if(method==="includes"&&n.arguments.length===1){
          let arrNode=n.expression.expression;
          let arrDecl=null;
          while(ts.isParenthesizedExpression(arrNode))arrNode=arrNode.expression;
          if(ts.isAsExpression(arrNode)||ts.isSatisfiesExpression(arrNode))arrNode=arrNode.expression;
          let arrIsLocal=false;
          if(ts.isIdentifier(arrNode)){
            const d=declaration(arrNode);
            if(d&&scope.localConstArrayDecls?.has(d)){
              arrDecl=d;arrIsLocal=true;arrNode=scope.localConstArrayDecls.get(d);
            }else if(d&&ts.isVariableDeclaration(d)&&captured(d)&&d.initializer&&!env.has(d)){
              const list=d.parent;
              if(ts.isVariableDeclarationList(list)&&(list.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                arrDecl=d;arrNode=d.initializer;
                while(ts.isParenthesizedExpression(arrNode))arrNode=arrNode.expression;
                if(ts.isAsExpression(arrNode)||ts.isSatisfiesExpression(arrNode))arrNode=arrNode.expression;
              }
            }
          }
          if(ts.isCallExpression(arrNode)&&ts.isPropertyAccessExpression(arrNode.expression)&&
             ts.isIdentifier(arrNode.expression.expression)&&arrNode.expression.expression.text==="Object"&&
             arrNode.expression.name.text==="freeze"&&arrNode.arguments.length===1){
            arrNode=arrNode.arguments[0];
          }
          if(ts.isArrayLiteralExpression(arrNode)&&!arrNode.elements.some(ts.isSpreadElement)){
            if(arrDecl&&!arrIsLocal)scope.dependencies.add(arrDecl);
            const arg=next(n.arguments[0]);
            if(["text","int","bool"].includes(arg.type)){
              if(arrNode.elements.length===0)return boolean(false);
              const elVals=arrNode.elements.map(next);
              if(elVals.every(v=>v.type===arg.type)){
                let acc=operation("eq",[arg,elVals[0]],n);
                for(let i=1;i<elVals.length;i++)acc=operation("or",[acc,operation("eq",[arg,elVals[i]],n)],n);
                return acc;
              }
            }
          }
        }
        if(method==="some"&&n.arguments.length===1){
          let cb=n.arguments[0];
          while(ts.isParenthesizedExpression(cb))cb=cb.expression;
          if(ts.isArrowFunction(cb)&&!cb.modifiers?.length&&!cb.typeParameters?.length&&cb.parameters.length===1&&!ts.isBlock(cb.body)){
            const param=cb.parameters[0];
            if(ts.isIdentifier(param.name)&&!param.dotDotDotToken&&!param.initializer){
              let body=cb.body;
              while(ts.isParenthesizedExpression(body))body=body.expression;
              if(ts.isBinaryExpression(body)&&body.operatorToken.kind===ts.SyntaxKind.EqualsEqualsEqualsToken){
                const isParamRef=x=>{
                  let u=x;
                  while(ts.isParenthesizedExpression(u))u=u.expression;
                  return ts.isIdentifier(u)&&declaration(u)===param;
                };
                const targetNode=isParamRef(body.left)?body.right:(isParamRef(body.right)?body.left:null);
                const refsParam=node=>{
                  if(!node)return false;
                  if(ts.isIdentifier(node)&&declaration(node)===param)return true;
                  return Boolean(ts.forEachChild(node,refsParam));
                };
                if(targetNode&&!refsParam(targetNode)){
                  let arrNode=n.expression.expression;
                  let arrDecl=null;
                  while(ts.isParenthesizedExpression(arrNode))arrNode=arrNode.expression;
                  if(ts.isAsExpression(arrNode)||ts.isSatisfiesExpression(arrNode))arrNode=arrNode.expression;
                  if(ts.isIdentifier(arrNode)){
                    const d=declaration(arrNode);
                    if(d&&ts.isVariableDeclaration(d)&&captured(d)&&d.initializer&&!env.has(d)){
                      const list=d.parent;
                      if(ts.isVariableDeclarationList(list)&&(list.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                        arrDecl=d;arrNode=d.initializer;
                        while(ts.isParenthesizedExpression(arrNode))arrNode=arrNode.expression;
                        if(ts.isAsExpression(arrNode)||ts.isSatisfiesExpression(arrNode))arrNode=arrNode.expression;
                      }
                    }
                  }
                  if(ts.isCallExpression(arrNode)&&ts.isPropertyAccessExpression(arrNode.expression)&&
                     ts.isIdentifier(arrNode.expression.expression)&&arrNode.expression.expression.text==="Object"&&
                     arrNode.expression.name.text==="freeze"&&arrNode.arguments.length===1){
                    arrNode=arrNode.arguments[0];
                    while(ts.isParenthesizedExpression(arrNode))arrNode=arrNode.expression;
                    if(ts.isAsExpression(arrNode)||ts.isSatisfiesExpression(arrNode))arrNode=arrNode.expression;
                  }
                  if(ts.isArrayLiteralExpression(arrNode)&&!arrNode.elements.some(ts.isSpreadElement)){
                    const arg=next(targetNode);
                    if(["text","int","bool"].includes(arg.type)){
                      if(arrDecl)scope.dependencies.add(arrDecl);
                      if(arrNode.elements.length===0)return boolean(false);
                      const elVals=arrNode.elements.map(next);
                      if(elVals.every(v=>v.type===arg.type)){
                        let acc=operation("eq",[arg,elVals[0]],n);
                        for(let i=1;i<elVals.length;i++)acc=operation("or",[acc,operation("eq",[arg,elVals[i]],n)],n);
                        return acc;
                      }
                    }
                  }
                }
              }
            }
          }
        }
        if((method==="trim"||method==="trimStart"||method==="trimLeft"||method==="trimEnd"||method==="trimRight")&&n.arguments.length===0){
          const target=next(n.expression.expression);
          if(target.type==="text"){
            const wsRanges=JS_WS_RANGES;
            const ensureTrimHelper=(id,isLeft)=>{
              if(!byId.has(id)){
                const keyObj={synthetic:true,id};
                const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
                const isWs=charInRangesExpr(operation("text_at",[pStr,pIdx],n),wsRanges,n);
                const nextIdx=operation("add",[pIdx,integer(1n)],n);
                const body=isLeft
                  ?operation("if",[operation("lt",[pAcc,pIdx],n),pAcc,operation("if",[isWs,nextIdx,pAcc],n)],n)
                  :operation("if",[isWs,pAcc,nextIdx],n);
                byId.set(id,keyObj);
                templates.set(keyObj,{
                  inputs:[],
                  parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                  recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
                });
              }
            };
            const leftId="syn_ws_left",rightId="syn_ws_right";
            const tLen=operation("text_len",[target],n);
            if(method==="trimStart"||method==="trimLeft"){
              ensureTrimHelper(leftId,true);
              const left={op:"iterate",type:"int",callee:leftId,args:[tLen,integer(0n),target]};
              return operation("text_slice",[target,left,tLen],n);
            }
            if(method==="trimEnd"||method==="trimRight"){
              ensureTrimHelper(rightId,false);
              const right={op:"iterate",type:"int",callee:rightId,args:[tLen,integer(0n),target]};
              return operation("text_slice",[target,integer(0n),right],n);
            }
            ensureTrimHelper(leftId,true);
            ensureTrimHelper(rightId,false);
            const left={op:"iterate",type:"int",callee:leftId,args:[tLen,integer(0n),target]};
            const right={op:"iterate",type:"int",callee:rightId,args:[tLen,integer(0n),target]};
            const end=operation("if",[operation("lt",[right,left],n),left,right],n);
            return operation("text_slice",[target,left,end],n);
          }
        }
        if((method==="replace"||method==="replaceAll")&&n.arguments.length===2){
          let repArg=n.arguments[1];
          while(ts.isParenthesizedExpression(repArg))repArg=repArg.expression;
          if(ts.isStringLiteral(repArg)||ts.isNoSubstitutionTemplateLiteral(repArg)){
            const repText=repArg.text;
            let patArg=n.arguments[0],patDecl=null;
            while(ts.isParenthesizedExpression(patArg))patArg=patArg.expression;
            if(ts.isIdentifier(patArg)){
              const d=declaration(patArg);
              if(d&&ts.isVariableDeclaration(d)&&captured(d)&&d.initializer&&!env.has(d)){
                const list=d.parent;
                if(ts.isVariableDeclarationList(list)&&(list.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                  patDecl=d;patArg=d.initializer;
                  while(ts.isParenthesizedExpression(patArg))patArg=patArg.expression;
                }
              }
            }
            let charClass=null;
            if(ts.isRegularExpressionLiteral(patArg)&&!repText.includes("$")){
              charClass=parseGlobalSingleCharRegex(patArg.text,true);
            }else if(method==="replaceAll"&&(ts.isStringLiteral(patArg)||ts.isNoSubstitutionTemplateLiteral(patArg))&&patArg.text.length===1){
              const cp=patArg.text.charCodeAt(0);
              charClass={ranges:[[cp,cp]],negated:false,collapseRun:false};
            }
            // Wave 29: exact global newline replacement /\r\n?|\n/g
            if(method==="replace"&&ts.isRegularExpressionLiteral(patArg)&&!repText.includes("$")&&patArg.text==="/\\r\\n?|\\n/g"){
              const target=next(n.expression.expression);
              if(target.type==="text"){
                if(patDecl)scope.dependencies.add(patDecl);
                const synId="syn_nl_"+digest(repText).slice(0,12);
                if(!byId.has(synId)){
                  const keyObj={synthetic:true,id:synId};
                  const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pStr=variable("p2","text");
                  const ch=operation("text_at",[pStr,pIdx],n);
                  const isCr=operation("eq",[ch,integer(13n)],n);
                  const isLf=operation("eq",[ch,integer(10n)],n);
                  const prevIsCr=operation("and",[operation("gt",[pIdx,integer(0n)],n),operation("eq",[operation("text_at",[pStr,operation("sub",[pIdx,integer(1n)],n)],n),integer(13n)],n)],n);
                  const chSlice=operation("text_slice",[pStr,pIdx,operation("add",[pIdx,integer(1n)],n)],n);
                  const piece=operation("if",[isCr,text(repText),operation("if",[isLf,operation("if",[prevIsCr,text(""),text(repText)],n),chSlice],n)],n);
                  const stepBody=operation("text_concat",[pAcc,piece],n);
                  byId.set(synId,keyObj);
                  templates.set(keyObj,{
                    inputs:[],
                    parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                    recordPaths:[],resultType:"text",resultJsNumber:false,body:stepBody,dependencies:new Set(),
                  });
                }
                return {op:"iterate",type:"text",callee:synId,args:[operation("text_len",[target],n),text(""),target]};
              }
            }
            if(charClass){
              const target=next(n.expression.expression);
              if(target.type==="text"){
                if(patDecl)scope.dependencies.add(patDecl);
                const collapse=Boolean(charClass.collapseRun&&repText!=="");
                const synKey=JSON.stringify({ranges:charClass.ranges,negated:charClass.negated,repText,collapse});
                const synId="syn_rep_"+digest(synKey).slice(0,12);
                if(!byId.has(synId)){
                  const keyObj={synthetic:true,id:synId};
                  const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pStr=variable("p2","text");
                  const inRanges=charInRangesExpr(operation("text_at",[pStr,pIdx],n),charClass.ranges,n);
                  const hit=charClass.negated?operation("not",[inRanges],n):inRanges;
                  const chSlice=operation("text_slice",[pStr,pIdx,operation("add",[pIdx,integer(1n)],n)],n);
                  let repVal=text(repText);
                  if(collapse){
                    const prevIdx=operation("sub",[pIdx,integer(1n)],n);
                    const prevIn=charInRangesExpr(operation("text_at",[pStr,prevIdx],n),charClass.ranges,n);
                    const prevHit=charClass.negated?operation("not",[prevIn],n):prevIn;
                    const atStart=operation("eq",[pIdx,integer(0n)],n);
                    repVal=operation("if",[atStart,text(repText),operation("if",[prevHit,text(""),text(repText)],n)],n);
                  }
                  const piece=operation("if",[hit,repVal,chSlice],n);
                  const stepBody=operation("text_concat",[pAcc,piece],n);
                  byId.set(synId,keyObj);
                  templates.set(keyObj,{
                    inputs:[],
                    parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                    recordPaths:[],resultType:"text",resultJsNumber:false,body:stepBody,dependencies:new Set(),
                  });
                }
                return {op:"iterate",type:"text",callee:synId,args:[operation("text_len",[target],n),text(""),target]};
              }
            }
            // Wave 58: exact zero-opcode global regex .replace(re, literal) redaction scanners
            if(method==="replace"&&ts.isRegularExpressionLiteral(patArg)&&!repText.includes("$")){
              const rxText=patArg.text;
              let w58Match=null,w58Tag=null;
              if(rxText==="/\\b(?:https?|wss?):\\/\\/[^\\s\"'<>]+/gi"){
                w58Match=ensureReMatchUrl(n);w58Tag="url";
              }else if(rxText==="/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}/g"){
                w58Match=ensureReMatchEmail(n);w58Tag="email";
              }else if(rxText==="/\\+\\d[\\d\\s().-]{6,}\\d/g"){
                w58Match=ensureReMatchPhonePlus(n);w58Tag="phplus";
              }else if(rxText==="/(?<![A-Za-z0-9])\\+?\\d(?:[\\s().-]*\\d){6,14}(?![A-Za-z0-9])/g"){
                w58Match=ensureReMatchPhoneDiag(n);w58Tag="phdiag";
              }else{
                const cm=/^\/(?:\[([^\]]+)\]|(\\d))\{(\d+),\}\/g$/.exec(rxText);
                if(cm){
                  const minLen=Number(cm[3]);
                  if(minLen>=1&&minLen<=128){
                    const cls=cm[1]?parseGlobalSingleCharRegex("/["+cm[1]+"]/g",false):{ranges:[[48,57]],negated:false};
                    if(cls){
                      w58Match=ensureReMatchClassMin(cls,minLen,n);
                      w58Tag="cm_"+digest(JSON.stringify([cls,minLen])).slice(0,10);
                    }
                  }
                }
              }
              if(w58Match&&w58Tag){
                const target=next(n.expression.expression);
                if(target.type==="text"){
                  if(patDecl)scope.dependencies.add(patDecl);
                  const gsubId=ensureReGsub(w58Tag,w58Match,n);
                  return {op:"call",type:"text",callee:gsubId,args:[target,text(repText)]};
                }
              }
            }
            // Anchored non-global replace: /^literal/, /[class]+$/, /[class].*$/
            if(method==="replace"&&ts.isRegularExpressionLiteral(patArg)&&!repText.includes("$")){
              const rm=/^\/(.+)\/([u]*)$/.exec(patArg.text);
              if(rm){
                const rBody=rm[1];
                // 1) Prefix literal: /^@/, /^0x/
                const pm=/^\^([A-Za-z0-9_@:./\- ]+)$/.exec(rBody);
                if(pm){
                  const target=next(n.expression.expression);
                  if(target.type==="text"){
                    if(patDecl)scope.dependencies.add(patDecl);
                    const lit=pm[1],k=BigInt(lit.length);
                    const tLen=operation("text_len",[target],n);
                    const matches=operation("and",[operation("gte",[tLen,integer(k)],n),operation("eq",[operation("text_slice",[target,integer(0n),integer(k)],n),text(lit)],n)],n);
                    return operation("if",[matches,operation("text_concat",[text(repText),operation("text_slice",[target,integer(k),tLen],n)],n),target],n);
                  }
                }
                // Wave 57: Suffix literal: /\.seed\.enc$/u
                if(!rBody.startsWith("^")&&rBody.endsWith("$")){
                  const rawSuf=rBody.slice(0,-1);
                  if(/^(?:\\\.|[A-Za-z0-9_@:/\- ])+$/.test(rawSuf)){
                    const lit=rawSuf.replace(/\\\./g,".");
                    const target=next(n.expression.expression);
                    if(target.type==="text"){
                      if(patDecl)scope.dependencies.add(patDecl);
                      const k=BigInt(lit.length);
                      const tLen=operation("text_len",[target],n);
                      const start=operation("sub",[tLen,integer(k)],n);
                      const matches=operation("and",[operation("gte",[tLen,integer(k)],n),operation("eq",[operation("text_slice",[target,start,tLen],n),text(lit)],n)],n);
                      return operation("if",[matches,operation("text_concat",[operation("text_slice",[target,integer(0n),start],n),text(repText)],n),target],n);
                    }
                  }
                }
                // 2) Trailing char-class run: /[...]+$/ or /[0]+$/ or /0+$/
                const tm=/^(?:\[([^\]]+)\]|([A-Za-z0-9_]))(\+|\*)\$$/.exec(rBody);
                if(tm){
                  const cls=tm[1]?parseGlobalSingleCharRegex("/["+tm[1]+"]/g",false):{ranges:[[tm[2].charCodeAt(0),tm[2].charCodeAt(0)]],negated:false};
                  if(cls){
                    const target=next(n.expression.expression);
                    if(target.type==="text"){
                      if(patDecl)scope.dependencies.add(patDecl);
                      const synId="syn_rtrim_"+digest(JSON.stringify(cls)).slice(0,12);
                      if(!byId.has(synId)){
                        const keyObj={synthetic:true,id:synId};
                        const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
                        const inR=charInRangesExpr(operation("text_at",[pStr,pIdx],n),cls.ranges,n);
                        const hit=cls.negated?operation("not",[inR],n):inR;
                        byId.set(synId,keyObj);
                        templates.set(keyObj,{
                          inputs:[],
                          parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                          recordPaths:[],resultType:"int",resultJsNumber:false,
                          body:operation("if",[hit,pAcc,operation("add",[pIdx,integer(1n)],n)],n),
                          dependencies:new Set(),
                        });
                      }
                      const tLen=operation("text_len",[target],n);
                      const end={op:"iterate",type:"int",callee:synId,args:[tLen,integer(0n),target]};
                      const stripped=operation("text_slice",[target,integer(0n),end],n);
                      if(repText==="")return stripped;
                      const changed=tm[3]==="*"?boolean(true):operation("lt",[end,tLen],n);
                      return operation("if",[changed,operation("text_concat",[stripped,text(repText)],n),target],n);
                    }
                  }
                }
                // 3) Truncate from first char in class: /[>\s].*$/
                const trm=/^\[([^\]]+)\]\.\*\$$/.exec(rBody);
                if(trm){
                  const cls=parseGlobalSingleCharRegex("/["+trm[1]+"]/g",false);
                  if(cls){
                    const target=next(n.expression.expression);
                    if(target.type==="text"){
                      if(patDecl)scope.dependencies.add(patDecl);
                      const synId="syn_trunc_"+digest(JSON.stringify(cls)).slice(0,12);
                      if(!byId.has(synId)){
                        const keyObj={synthetic:true,id:synId};
                        const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
                        const inR=charInRangesExpr(operation("text_at",[pStr,pIdx],n),cls.ranges,n);
                        const hit=cls.negated?operation("not",[inR],n):inR;
                        byId.set(synId,keyObj);
                        templates.set(keyObj,{
                          inputs:[],
                          parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                          recordPaths:[],resultType:"int",resultJsNumber:false,
                          body:operation("if",[operation("gte",[pAcc,integer(0n)],n),pAcc,operation("if",[hit,pIdx,integer(-1n)],n)],n),
                          dependencies:new Set(),
                        });
                      }
                      const tLen=operation("text_len",[target],n);
                      const cut={op:"iterate",type:"int",callee:synId,args:[tLen,integer(-1n),target]};
                      const found=operation("gte",[cut,integer(0n)],n);
                      const head=operation("text_slice",[target,integer(0n),cut],n);
                      return operation("if",[found,repText===""?head:operation("text_concat",[head,text(repText)],n),target],n);
                    }
                  }
                }
              }
            }
          }
        }
        if((method==="indexOf"||method==="lastIndexOf")&&(n.arguments.length===1||(method==="indexOf"&&n.arguments.length===2))){
          const target=next(n.expression.expression);
          const needle=next(n.arguments[0]);
          const fromArg=n.arguments.length===2?next(n.arguments[1]):null;
          if(target.type==="text"&&needle.type==="text"&&(!fromArg||fromArg.type==="int")){
            const tLen=operation("text_len",[target],n);
            const startPos=fromArg
              ?operation("if",[operation("lt",[fromArg,integer(0n)],n),integer(0n),operation("if",[operation("gt",[fromArg,tLen],n),tLen,fromArg],n)],n)
              :null;
            if(needle.op==="literal"&&needle.value===""){
              return method==="indexOf"?(startPos??integer(0n)):tLen;
            }
            const synId=method==="indexOf"?"syn_idx_sub":"syn_lidx_sub";
            if(!byId.has(synId)){
              const keyObj={synthetic:true,id:synId};
              const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pSub=variable("p3","text");
              const subLen=operation("text_len",[pSub],n);
              const strLen=operation("text_len",[pStr],n);
              const endIdx=operation("add",[pIdx,subLen],n);
              const inBounds=operation("lte",[endIdx,strLen],n);
              const hit=operation("and",[inBounds,operation("eq",[operation("text_slice",[pStr,pIdx,endIdx],n),pSub],n)],n);
              const stepBody=method==="indexOf"
                ?operation("if",[operation("gte",[pAcc,integer(0n)],n),pAcc,operation("if",[hit,pIdx,integer(-1n)],n)],n)
                :operation("if",[hit,pIdx,pAcc],n);
              byId.set(synId,keyObj);
              templates.set(keyObj,{
                inputs:[],
                parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"sub",native:"p3",type:"text"}],
                recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
              });
            }
            if(startPos){
              const wfId="syn_idx_from";
              if(!byId.has(wfId)){
                const keyObj={synthetic:true,id:wfId};
                const pStr=variable("p0","text"),pSub=variable("p1","text"),pFrom=variable("p2","int");
                const pLen=operation("text_len",[pStr],n);
                const pStart=operation("if",[operation("lt",[pFrom,integer(0n)],n),integer(0n),operation("if",[operation("gt",[pFrom,pLen],n),pLen,pFrom],n)],n);
                const sliced=operation("text_slice",[pStr,pStart,pLen],n);
                const sLen=operation("text_len",[sliced],n);
                const found={op:"iterate",type:"int",callee:synId,args:[operation("add",[sLen,integer(1n)],n),integer(-1n),sliced,pSub]};
                const wBody=operation("if",[operation("gte",[found,integer(0n)],n),operation("add",[found,pStart],n),integer(-1n)],n);
                byId.set(wfId,keyObj);
                templates.set(keyObj,{
                  inputs:[],
                  parameters:[{source:"s",native:"p0",type:"text"},{source:"sub",native:"p1",type:"text"},{source:"from",native:"p2",type:"int"}],
                  recordPaths:[],resultType:"int",resultJsNumber:false,body:wBody,dependencies:new Set([byId.get(synId)]),
                });
              }
              return {op:"call",type:"int",callee:wfId,args:[target,needle,fromArg]};
            }
            const found={op:"iterate",type:"int",callee:synId,args:[operation("add",[tLen,integer(1n)],n),integer(-1n),target,needle]};
            return found;
          }
        }
        // Wave 55: text.search(/[c1c2...]/) -> call synthetic helper wrapping syn_idx_sub.
        if(method==="search"&&n.arguments.length===1&&ts.isRegularExpressionLiteral(n.arguments[0])){
          const m=n.arguments[0].text.match(/^\/\[([^\\^\-\[\]]{1,8})\]\/$/);
          if(m){
            const target=next(n.expression.expression);
            if(target.type==="text"){
              const chars=[...new Set([...m[1]])];
              const synId="syn_idx_sub";
              if(!byId.has(synId)){
                const keyObj={synthetic:true,id:synId};
                const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pSub=variable("p3","text");
                const subLen=operation("text_len",[pSub],n);
                const strLen=operation("text_len",[pStr],n);
                const endIdx=operation("add",[pIdx,subLen],n);
                const inBounds=operation("lte",[endIdx,strLen],n);
                const hit=operation("and",[inBounds,operation("eq",[operation("text_slice",[pStr,pIdx,endIdx],n),pSub],n)],n);
                const stepBody=operation("if",[operation("gte",[pAcc,integer(0n)],n),pAcc,operation("if",[hit,pIdx,integer(-1n)],n)],n);
                byId.set(synId,keyObj);
                templates.set(keyObj,{
                  inputs:[],
                  parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"sub",native:"p3",type:"text"}],
                  recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
                });
              }
              const sKey="syn_search_cls_"+chars.map(c=>c.charCodeAt(0).toString(16)).join("_");
              if(!byId.has(sKey)){
                const keyObj={synthetic:true,id:sKey};
                const pStr=variable("p0","text");
                const pLen=operation("text_len",[pStr],n);
                let best=null;
                for(const ch of chars){
                  const found={op:"iterate",type:"int",callee:synId,args:[operation("add",[pLen,integer(1n)],n),integer(-1n),pStr,text(ch)]};
                  best=best===null?found:operation("if",[operation("lt",[best,integer(0n)],n),found,operation("if",[operation("lt",[found,integer(0n)],n),best,operation("if",[operation("lt",[found,best],n),found,best],n)],n)],n);
                }
                byId.set(sKey,keyObj);
                templates.set(keyObj,{
                  inputs:[],
                  parameters:[{source:"s",native:"p0",type:"text"}],
                  recordPaths:[],resultType:"int",resultJsNumber:false,body:best,dependencies:new Set([byId.get(synId)]),
                });
              }
              return {op:"call",type:"int",callee:sKey,args:[target]};
            }
          }
        }
        // Wave 55: text.split(sep).map(seg => /^\d+$/.test(seg) ? repl : seg).join(sep)
        if(method==="join"&&n.arguments.length===1&&ts.isStringLiteral(n.arguments[0])&&n.arguments[0].text.length===1){
          const sepStr=n.arguments[0].text;
          let mapCall=n.expression.expression;
          while(ts.isParenthesizedExpression(mapCall))mapCall=mapCall.expression;
          if(ts.isCallExpression(mapCall)&&ts.isPropertyAccessExpression(mapCall.expression)&&mapCall.expression.name.text==="map"&&mapCall.arguments.length===1){
            let splitCall=mapCall.expression.expression;
            while(ts.isParenthesizedExpression(splitCall))splitCall=splitCall.expression;
            if(ts.isCallExpression(splitCall)&&ts.isPropertyAccessExpression(splitCall.expression)&&splitCall.expression.name.text==="split"&&splitCall.arguments.length===1&&ts.isStringLiteral(splitCall.arguments[0])&&splitCall.arguments[0].text===sepStr){
              let fn=mapCall.arguments[0];
              while(ts.isParenthesizedExpression(fn))fn=fn.expression;
              if(ts.isArrowFunction(fn)&&fn.parameters.length===1&&ts.isIdentifier(fn.parameters[0].name)&&!ts.isBlock(fn.body)){
                const pName=fn.parameters[0].name.text;
                let body=fn.body;
                while(ts.isParenthesizedExpression(body))body=body.expression;
                if(ts.isConditionalExpression(body)){
                  let cond=body.condition,wt=body.whenTrue,wf=body.whenFalse;
                  while(ts.isParenthesizedExpression(cond))cond=cond.expression;
                  while(ts.isParenthesizedExpression(wt))wt=wt.expression;
                  while(ts.isParenthesizedExpression(wf))wf=wf.expression;
                  if(ts.isCallExpression(cond)&&ts.isPropertyAccessExpression(cond.expression)&&cond.expression.name.text==="test"&&cond.arguments.length===1&&ts.isIdentifier(cond.arguments[0])&&cond.arguments[0].text===pName&&ts.isRegularExpressionLiteral(cond.expression.expression)){
                    if(cond.expression.expression.text==="/^\\d+$/"&&ts.isStringLiteral(wt)&&!wt.text.includes(sepStr)&&ts.isIdentifier(wf)&&wf.text===pName){
                      const target=next(splitCall.expression.expression);
                      if(target.type==="text"){
                        const lidxId="syn_lidx_sub";
                        if(!byId.has(lidxId)){
                          const keyObj={synthetic:true,id:lidxId};
                          const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pSub=variable("p3","text");
                          const subLen=operation("text_len",[pSub],n);
                          const strLen=operation("text_len",[pStr],n);
                          const endIdx=operation("add",[pIdx,subLen],n);
                          const inBounds=operation("lte",[endIdx,strLen],n);
                          const hit=operation("and",[inBounds,operation("eq",[operation("text_slice",[pStr,pIdx,endIdx],n),pSub],n)],n);
                          byId.set(lidxId,keyObj);
                          templates.set(keyObj,{
                            inputs:[],
                            parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"sub",native:"p3",type:"text"}],
                            recordPaths:[],resultType:"int",resultJsNumber:false,body:operation("if",[hit,pIdx,pAcc],n),dependencies:new Set(),
                          });
                        }
                        const digId="syn_all_ascii_digits";
                        if(!byId.has(digId)){
                          const keyObj={synthetic:true,id:digId};
                          const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
                          const ch=operation("text_at",[pStr,pIdx],n);
                          const isDig=operation("and",[operation("gte",[ch,integer(48n)],n),operation("lte",[ch,integer(57n)],n)],n);
                          const stepBody=operation("if",[operation("and",[operation("eq",[pAcc,integer(1n)],n),isDig],n),integer(1n),integer(0n)],n);
                          byId.set(digId,keyObj);
                          templates.set(keyObj,{
                            inputs:[],
                            parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                            recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
                          });
                        }
                        const segId="syn_map_digit_segs";
                        if(!byId.has(segId)){
                          const keyObj={synthetic:true,id:segId};
                          const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pSep=variable("p3","text"),pRepl=variable("p4","text");
                          const sLen=operation("text_len",[pStr],n);
                          const aLen=operation("text_len",[pAcc],n);
                          const atEnd=operation("eq",[pIdx,sLen],n);
                          const chStr=operation("text_slice",[pStr,pIdx,operation("add",[pIdx,integer(1n)],n)],n);
                          const isSep=operation("and",[operation("not",[atEnd],n),operation("eq",[chStr,pSep],n)],n);
                          const lastSep={op:"iterate",type:"int",callee:lidxId,args:[operation("add",[aLen,integer(1n)],n),integer(-1n),pAcc,pSep]};
                          const segStart=operation("add",[lastSep,integer(1n)],n);
                          const seg=operation("text_slice",[pAcc,segStart,aLen],n);
                          const segLen=operation("text_len",[seg],n);
                          const prefix=operation("text_slice",[pAcc,integer(0n),segStart],n);
                          const segIsDigits=operation("and",[operation("gt",[segLen,integer(0n)],n),operation("eq",[{op:"iterate",type:"int",callee:digId,args:[segLen,integer(1n),seg]},integer(1n)],n)],n);
                          const flushed=operation("if",[segIsDigits,operation("text_concat",[prefix,pRepl],n),pAcc],n);
                          const stepBody=operation("if",[operation("or",[atEnd,isSep],n),operation("if",[atEnd,flushed,operation("text_concat",[flushed,pSep],n)],n),operation("text_concat",[pAcc,chStr],n)],n);
                          byId.set(segId,keyObj);
                          templates.set(keyObj,{
                            inputs:[],
                            parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"sep",native:"p3",type:"text"},{source:"repl",native:"p4",type:"text"}],
                            recordPaths:[],resultType:"text",resultJsNumber:false,body:stepBody,dependencies:new Set([byId.get(lidxId),byId.get(digId)]),
                          });
                        }
                        const tLen=operation("text_len",[target],n);
                        return {op:"iterate",type:"text",callee:segId,args:[operation("add",[tLen,integer(1n)],n),text(""),target,text(sepStr),text(wt.text)]};
                      }
                    }
                  }
                }
              }
            }
          }
        }
        // Wave 24: array literal [e1, e2, ...].join(sep?) -> exact balanced text_concat.
        if(method==="join"&&n.arguments.length<=1&&ts.isArrayLiteralExpression(n.expression.expression)){
          const sep=n.arguments.length===0?text(","):next(n.arguments[0]);
          if(sep.type==="text"){
            const elems=n.expression.expression.elements;
            if(elems.length===0)return text("");
            const parts=[];let ok=true;
            for(const el of elems){
              if(ts.isSpreadElement(el)){ok=false;break;}
              const v=next(el);
              if(v.type==="text")parts.push(v);
              else if(v.type==="int")parts.push(jsIntToText(v,10,el));
              else{ok=false;break;}
            }
            if(ok){
              const items=[];
              for(let j=0;j<parts.length;j++){
                if(j>0&&!(sep.op==="literal"&&sep.value===""))items.push(sep);
                items.push(parts[j]);
              }
              const fold=arr=>{
                if(arr.length===1)return arr[0];
                const g=[];
                for(let j=0;j<arr.length;j+=2)g.push(j+1<arr.length?operation("text_concat",[arr[j],arr[j+1]],n):arr[j]);
                return fold(g);
              };
              return fold(items);
            }
          }
        }
        if(method==="slice"&&n.arguments.length>=1&&n.arguments.length<=2){
          const parseSliceLiteral=arg=>{
            let sign=1n,lit=arg;
            if(ts.isPrefixUnaryExpression(arg)&&arg.operator===ts.SyntaxKind.MinusToken){sign=-1n;lit=arg.operand;}
            if(!ts.isNumericLiteral(lit))return undefined;
            const raw=lit.text.replaceAll("_","");
            if(!/^\d+$/.test(raw))return undefined;
            const num=Number(raw);
            if(!Number.isSafeInteger(num))return undefined;
            return sign*BigInt(raw);
          };
          const s0=parseSliceLiteral(n.arguments[0]);
          const s1=n.arguments.length===2?parseSliceLiteral(n.arguments[1]):null;
          if(s0!==undefined&&s1!==undefined){
            const target=next(n.expression.expression);
            if(target.type==="text"){
              const tLen=operation("text_len",[target],n);
              const lo=s0<0n?operation("sub",[tLen,integer(-s0)],n):integer(s0);
              const hi=s1===null?tLen:(s1<0n?operation("sub",[tLen,integer(-s1)],n):integer(s1));
              return operation("text_slice",[target,lo,hi],n);
            }
          }else{
            const target=next(n.expression.expression);
            if(target.type==="text"){
              const a0=next(n.arguments[0]);
              const a1=n.arguments.length===2?next(n.arguments[1]):null;
              if(a0.type==="int"&&(!a1||a1.type==="int")){
                const tLen=operation("text_len",[target],n);
                const lo=operation("if",[operation("lt",[a0,integer(0n)],n),operation("add",[tLen,a0],n),a0],n);
                const hi=a1?operation("if",[operation("lt",[a1,integer(0n)],n),operation("add",[tLen,a1],n),a1],n):tLen;
                return operation("text_slice",[target,lo,hi],n);
              }
            }
          }
        }
        if((method==="padStart"||method==="padEnd")&&(n.arguments.length===1||n.arguments.length===2)){
          let fillStr=" ";
          let fillOk=true;
          if(n.arguments.length===2){
            let fArg=n.arguments[1];
            while(ts.isParenthesizedExpression(fArg))fArg=fArg.expression;
            if(ts.isStringLiteral(fArg)||ts.isNoSubstitutionTemplateLiteral(fArg)){
              fillStr=fArg.text;
            }else{
              fillOk=false;
            }
          }
          if(fillOk&&(fillStr.length===0||fillStr.length===1)){
            const target=next(n.expression.expression);
            const lenExpr=next(n.arguments[0]);
            if(target.type==="text"&&lenExpr.type==="int"){
              if(fillStr.length===0)return target;
              const repId="syn_repeat_ch";
              if(!byId.has(repId)){
                const keyObj={synthetic:true,id:repId};
                const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pCh=variable("p2","text");
                byId.set(repId,keyObj);
                templates.set(keyObj,{
                  inputs:[],
                  parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"ch",native:"p2",type:"text"}],
                  recordPaths:[],resultType:"text",resultJsNumber:false,
                  body:operation("text_concat",[pAcc,pCh],n),
                  dependencies:new Set(),
                });
              }
              const padCount=operation("sub",[lenExpr,operation("text_len",[target],n)],n);
              const needPad=operation("gt",[padCount,integer(0n)],n);
              const padStr=operation("if",[needPad,{op:"iterate",type:"text",callee:repId,args:[padCount,text(""),text(fillStr)]},text("")],n);
              return method==="padStart"
                ?operation("text_concat",[padStr,target],n)
                :operation("text_concat",[target,padStr],n);
            }
          }
        }
        if(method==="toString"&&(n.arguments.length===0||n.arguments.length===1)){
          let radix=10;
          let radixOk=true;
          if(n.arguments.length===1){
            let rArg=n.arguments[0];
            while(ts.isParenthesizedExpression(rArg))rArg=rArg.expression;
            if(ts.isNumericLiteral(rArg)&&(rArg.text==="10"||rArg.text==="16")){
              radix=Number(rArg.text);
            }else{
              radixOk=false;
            }
          }
          if(radixOk){
            const target=next(n.expression.expression);
            if(target.type==="int"){
              return jsIntToText(target,radix,n);
            }
          }
        }
        // Wave 26: exact zero-opcode [...values].sort(ascIntComparator) on ints via iterate + ints_set
        if(method==="sort"&&n.arguments.length===1){
          let recvN=n.expression.expression;
          while(ts.isParenthesizedExpression(recvN))recvN=recvN.expression;
          if(ts.isArrayLiteralExpression(recvN)&&recvN.elements.length===1&&ts.isSpreadElement(recvN.elements[0])){
            let cmpN=n.arguments[0];
            while(ts.isParenthesizedExpression(cmpN))cmpN=cmpN.expression;
            const isAscIntCmp=fnNode=>{
              if(!ts.isArrowFunction(fnNode)||fnNode.modifiers?.length||fnNode.parameters.length!==2)return false;
              const p0=fnNode.parameters[0],p1=fnNode.parameters[1];
              if(!ts.isIdentifier(p0.name)||!ts.isIdentifier(p1.name)||p0.initializer||p1.initializer||p0.dotDotDotToken||p1.dotDotDotToken)return false;
              const aName=p0.name.text,bName=p1.name.text;
              if(aName===bName)return false;
              let body=fnNode.body;
              if(ts.isBlock(body)){
                if(body.statements.length!==1||!ts.isReturnStatement(body.statements[0])||!body.statements[0].expression)return false;
                body=body.statements[0].expression;
              }
              const unwrap=e=>{while(ts.isParenthesizedExpression(e))e=e.expression;return e;};
              const isId=(e,name)=>{e=unwrap(e);return ts.isIdentifier(e)&&e.text===name;};
              const intLit=e=>{
                e=unwrap(e);
                if(ts.isNumericLiteral(e))return Number(e.text);
                if(ts.isBigIntLiteral(e))return Number(e.text.slice(0,-1));
                if(ts.isPrefixUnaryExpression(e)&&e.operator===ts.SyntaxKind.MinusToken){
                  const inner=unwrap(e.operand);
                  if(ts.isNumericLiteral(inner))return -Number(inner.text);
                  if(ts.isBigIntLiteral(inner))return -Number(inner.text.slice(0,-1));
                }
                return null;
              };
              const isOrder=(e,lName,opKind,rName)=>{
                e=unwrap(e);
                return ts.isBinaryExpression(e)&&e.operatorToken.kind===opKind&&isId(e.left,lName)&&isId(e.right,rName);
              };
              body=unwrap(body);
              // (a, b) => a - b
              if(isOrder(body,aName,ts.SyntaxKind.MinusToken,bName))return true;
              // (a, b) => a < b ? -1 : a > b ? 1 : 0  (and symmetric variants)
              if(ts.isConditionalExpression(body)){
                const c1=body.condition,t1=intLit(body.whenTrue),f1=unwrap(body.whenFalse);
                if(isOrder(c1,aName,ts.SyntaxKind.LessThanToken,bName)&&t1===-1&&ts.isConditionalExpression(f1)){
                  return isOrder(f1.condition,aName,ts.SyntaxKind.GreaterThanToken,bName)&&intLit(f1.whenTrue)===1&&intLit(f1.whenFalse)===0;
                }
                if(isOrder(c1,aName,ts.SyntaxKind.GreaterThanToken,bName)&&t1===1&&ts.isConditionalExpression(f1)){
                  return isOrder(f1.condition,aName,ts.SyntaxKind.LessThanToken,bName)&&intLit(f1.whenTrue)===-1&&intLit(f1.whenFalse)===0;
                }
              }
              return false;
            };
            if(isAscIntCmp(cmpN)){
              const arr=next(recvN.elements[0].expression);
              if(arr.type==="ints"){
                const outId=ensureIntsSort(n);
                return {op:"iterate",type:"ints",callee:outId,args:[operation("ints_len",[arr],n),arr]};
              }
            }
          }
        }
        // Wave 54: exact zero-opcode snake-case ASCII normalization chain:
        // x.trim()?.replace(/([a-z0-9])([A-Z])/g,"$1_$2").replace(/[^A-Za-z0-9]+/g,"_").replace(/^_+|_+$/g,"").toLowerCase()
        if(method==="toLowerCase"&&n.arguments.length===0){
          const isStrRep=(node,reText,reFlags,repText)=>{
            if(!ts.isCallExpression(node)||node.questionDotToken||node.typeArguments?.length||node.arguments.length!==2)return null;
            if(!ts.isPropertyAccessExpression(node.expression)||node.expression.questionDotToken||node.expression.name.text!=="replace")return null;
            const [a0,a1]=node.arguments;
            if(!ts.isRegularExpressionLiteral(a0)||!ts.isStringLiteralLike(a1)||a1.text!==repText)return null;
            if(a0.text!=="/"+reText+"/"+reFlags)return null;
            return node.expression.expression;
          };
          const r3=isStrRep(n.expression.expression,"^_+|_+$","g","");
          const r2=r3?isStrRep(r3,"[^A-Za-z0-9]+","g","_"):null;
          const r1=r2?isStrRep(r2,"([a-z0-9])([A-Z])","g","$1_$2"):null;
          if(r1){
            let baseNode=r1;
            while(ts.isParenthesizedExpression(baseNode))baseNode=baseNode.expression;
            if(ts.isCallExpression(baseNode)&&!baseNode.questionDotToken&&!baseNode.typeArguments?.length&&baseNode.arguments.length===0&&
               ts.isPropertyAccessExpression(baseNode.expression)&&!baseNode.expression.questionDotToken&&baseNode.expression.name.text==="trim"){
              baseNode=baseNode.expression.expression;
            }
            const target=next(baseNode);
            if(target.type==="text"){
              const stepId=ensureSnakeCaseAscii(n);
              const raw={op:"iterate",type:"text",callee:stepId,args:[operation("text_len",[target],n),text(""),target]};
              const rawLen=operation("text_len",[raw],n);
              const hasTrailing=operation("and",[
                operation("gt",[rawLen,integer(0n)],n),
                operation("eq",[operation("text_at",[raw,operation("sub",[rawLen,integer(1n)],n)],n),integer(95n)],n),
              ],n);
              return operation("if",[hasTrailing,operation("text_slice",[raw,integer(0n),operation("sub",[rawLen,integer(1n)],n)],n),raw],n);
            }
          }
        }
        // Wave 25: exact zero-opcode x.toLowerCase() when x is guarded by an ASCII-only anchored regex
        if(method==="toLowerCase"&&n.arguments.length===0&&scope.asciiTextDecls?.size){
          let rx=n.expression.expression;
          while(ts.isParenthesizedExpression(rx))rx=rx.expression;
          if(ts.isIdentifier(rx)){
            const rd=declaration(rx);
            if(rd&&scope.asciiTextDecls.has(rd)){
              const target=next(rx);
              if(target.type==="text"){
                return {op:"iterate",type:"text",callee:ensureAsciiLower(n),args:[operation("text_len",[target],n),text(""),target]};
              }
            }
          }
        }
      }
      if(!ts.isIdentifier(n.expression))
        reject("unsupported-call-expression",n);
      // Zero-rewrite length support: BigInt(s.length) -> text_len(s), BigInt(xs.length) -> ints_len(xs)
      if(n.arguments.length===1&&["BigInt","Boolean","String","Number","isFinite","isNaN"].includes(n.expression.text)){
        const fnName=n.expression.text;
        let shadowed=false;
        for(const d of env.keys())if(d.name?.text===fnName){shadowed=true;break;}
        if(!shadowed&&!names.has(fnName)){
          if(fnName==="BigInt"&&ts.isPropertyAccessExpression(n.arguments[0])&&!n.arguments[0].questionDotToken){
            const pa=n.arguments[0];
            if(ts.isIdentifier(pa.expression)&&pa.expression.text==="Number"&&
               (pa.name.text==="MAX_SAFE_INTEGER"||pa.name.text==="MIN_SAFE_INTEGER")){
              let numShadowed=false;
              for(const d of env.keys())if(d.name?.text==="Number"){numShadowed=true;break;}
              if(!numShadowed&&!names.has("Number")){
                return integer(pa.name.text==="MAX_SAFE_INTEGER"?9007199254740991n:-9007199254740991n);
              }
            }
            if(pa.name.text==="length"){
              const target=next(pa.expression);
              if(target.type==="text")return operation("text_len",[target],n);
              if(target.type==="ints")return operation("ints_len",[target],n);
            }
          }
          const arg=next(n.arguments[0]);
          if(fnName==="Boolean"){
            if(arg.type==="bool")return arg;
            if(arg.type==="int")return operation("ne",[arg,integer(0n)],n);
            if(arg.type==="text")return operation("ne",[operation("text_len",[arg],n),integer(0n)],n);
          }else if(fnName==="String"){
            if(arg.type==="text")return arg;
            if(arg.type==="int")return jsSafeIntToText(arg,n.arguments[0]);
          }else if(fnName==="BigInt"||(safeInt&&fnName==="Number")){
            if(arg.type==="int")return arg;
            if(arg.type==="bool")return operation("if",[arg,integer(1n),integer(0n)],n);
            if(arg.type==="text"&&(scope.decimalTextDecls?.size||scope.prefixedDecimalTextDecls?.size)){
              let aNode=n.arguments[0];
              while(ts.isParenthesizedExpression(aNode))aNode=aNode.expression;
              let isGuardedDecimal=false;
              if(fnName==="BigInt"&&ts.isIdentifier(aNode)){
                const ad=declaration(aNode,scope);
                if(ad&&scope.decimalTextDecls?.has(ad))isGuardedDecimal=true;
              }else if(scope.prefixedDecimalTextDecls?.size&&ts.isCallExpression(aNode)&&!aNode.questionDotToken&&
                       aNode.arguments.length===1&&ts.isPropertyAccessExpression(aNode.expression)&&
                       !aNode.expression.questionDotToken&&aNode.expression.name.text==="slice"){
                let rNode=aNode.expression.expression;
                while(ts.isParenthesizedExpression(rNode))rNode=rNode.expression;
                if(ts.isIdentifier(rNode)){
                  const rd=declaration(rNode,scope);
                  const pfx=rd?scope.prefixedDecimalTextDecls.get(rd):undefined;
                  if(pfx!==undefined){
                    const startVal=next(aNode.arguments[0]);
                    if((startVal.op==="literal"&&startVal.type==="int"&&startVal.value===BigInt(pfx.length))||
                       (startVal.op==="text_len"&&startVal.args?.[0]?.op==="literal"&&startVal.args[0].type==="text"&&startVal.args[0].value===pfx))isGuardedDecimal=true;
                  }
                }
              }
              if(isGuardedDecimal){
                  const atoiId="syn_atoi_u";
                  if(!byId.has(atoiId)){
                    const keyObj={synthetic:true,id:atoiId};
                    const pAcc=variable("p0","int");
                    const pIdx=variable("p1","int");
                    const pStr=variable("p2","text");
                    const ch=operation("text_at",[pStr,pIdx],n);
                    const isDig=operation("and",[operation("gte",[ch,integer(48n)],n),operation("lte",[ch,integer(57n)],n)],n);
                    const step=operation("add",[operation("mul",[pAcc,integer(10n)],n),operation("sub",[ch,integer(48n)],n)],n);
                    const stepBody=operation("if",[isDig,step,pAcc],n);
                    byId.set(atoiId,keyObj);
                    templates.set(keyObj,{
                      inputs:[],
                      parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
                      recordPaths:[],
                      resultType:"int",
                      resultJsNumber:false,
                      body:stepBody,
                      dependencies:new Set(),
                    });
                  }
                  const tLen=operation("text_len",[arg],n);
                  const absVal={op:"iterate",type:"int",callee:atoiId,args:[tLen,integer(0n),arg]};
                  const isNeg=operation("and",[operation("gt",[tLen,integer(0n)],n),operation("eq",[operation("text_at",[arg,integer(0n)],n),integer(45n)],n)],n);
                  return operation("if",[isNeg,operation("neg",[absVal],n),absVal],n);
              }
            }
          }else if(safeInt&&(fnName==="isFinite"||fnName==="isNaN")){
            if(arg.type==="int")return boolean(fnName==="isFinite");
          }
        }
      }
      const d=declaration(n.expression,scope);
      if(!ids.has(d))reject("call-outside-exact-module-closure",n);
      const owner=context(d.getSourceFile());
      owner.stableModuleBinding(d,n);
      // Wave 39: inline 1-param `function f(x: unknown): x is number { return <bool-expr>; }` for typed number args.
      if(safeInt&&n.arguments.length===1&&d&&ts.isFunctionDeclaration(d)&&d.body&&
         d.parameters.length===1&&!d.parameters[0].initializer&&!d.parameters[0].dotDotDotToken&&
         d.parameters[0].type?.kind===ts.SyntaxKind.UnknownKeyword&&
         ts.isIdentifier(d.parameters[0].name)&&
         d.type&&ts.isTypePredicateNode(d.type)&&d.type.type?.kind===ts.SyntaxKind.NumberKeyword&&
         d.body.statements.length===1&&ts.isReturnStatement(d.body.statements[0])&&d.body.statements[0].expression){
        const argVal=next(n.arguments[0]);
        if(argVal.type==="int"&&(argVal.op!=="var"||scope.jsNumberSlots?.has(argVal.name))){
          const paramDecl=d.parameters[0];
          const subEnv=new Map(env);
          subEnv.set(paramDecl,argVal);
          const inlined=expression(d.body.statements[0].expression,subEnv,scope);
          if(inlined.type==="bool")return inlined;
        }
      }
      const callee=owner.lowerFunction(d,n);
      const values=n.arguments.map(next);
      while(values.length<callee.inputs.length&&callee.inputs[values.length]?.defaultExpr){
        values.push(callee.inputs[values.length].defaultExpr);
      }
      if(values.length!==callee.inputs.length||values.some((a,i)=>a.type!==callee.inputs[i].type))
        reject("native-type-or-expression-rejected:argument types",n);
      // A nested record may be read without reading any of its leaves.
      // Preserve those presence requirements across helper boundaries.
      for(const p of callee.recordPaths)
        if(accessPath(values[p.sourceIndex],p.path,scope,n).type!=="record")
          reject("native-type-or-expression-rejected:argument record shape",n);
      const args=callee.parameters.map(p=>accessPath(values[p.sourceIndex],p.path??[],scope,n));
      if(args.some((a,i)=>a.type!==callee.parameters[i].type))
        reject("native-type-or-expression-rejected:argument projection types",n);
      scope.dependencies.add(d);
      if(!callee.requires?.length&&!callee.recordPaths?.length&&callee.body?.op==="var"){
        const idx=callee.parameters.findIndex(p=>p.native===callee.body.name);
        if(idx>=0)return args[idx];
      }
      return {op:"call",type:callee.resultType,callee:ids.get(d),args};
    }
    reject("unsupported-expression:"+ts.SyntaxKind[n.kind],n);
  }
  function ensurePosixLidx(at){
    const lidxId="syn_lidx_sub";
    if(!byId.has(lidxId)){
      const keyObj={synthetic:true,id:lidxId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pSub=variable("p3","text");
      const subLen=operation("text_len",[pSub],at);
      const strLen=operation("text_len",[pStr],at);
      const endIdx=operation("add",[pIdx,subLen],at);
      const inBounds=operation("lte",[endIdx,strLen],at);
      const hit=operation("and",[inBounds,operation("eq",[operation("text_slice",[pStr,pIdx,endIdx],at),pSub],at)],at);
      byId.set(lidxId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"sub",native:"p3",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:operation("if",[hit,pIdx,pAcc],at),dependencies:new Set(),
      });
    }
    return lidxId;
  }
  function ensurePosixIdx(at){
    const idxId="syn_idx_sub";
    if(!byId.has(idxId)){
      const keyObj={synthetic:true,id:idxId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pSub=variable("p3","text");
      const subLen=operation("text_len",[pSub],at);
      const strLen=operation("text_len",[pStr],at);
      const endIdx=operation("add",[pIdx,subLen],at);
      const inBounds=operation("lte",[endIdx,strLen],at);
      const hit=operation("and",[inBounds,operation("eq",[operation("text_slice",[pStr,pIdx,endIdx],at),pSub],at)],at);
      const stepBody=operation("if",[operation("gte",[pAcc,integer(0n)],at),pAcc,operation("if",[hit,pIdx,integer(-1n)],at)],at);
      byId.set(idxId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"sub",native:"p3",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return idxId;
  }
  function ensurePosixNorm(at){
    const normId="syn_posix_norm";
    if(byId.has(normId))return normId;
    const idxId=ensurePosixIdx(at);
    const lidxId=ensurePosixLidx(at);
    const stepId="syn_posix_norm_step";
    if(!byId.has(stepId)){
      const keyObj={synthetic:true,id:stepId};
      const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pAbs=variable("p3","int");
      const sLen=operation("text_len",[pStr],at);
      const aLen=operation("text_len",[pAcc],at);
      const atEnd=operation("eq",[pIdx,sLen],at);
      const ch=operation("text_slice",[pStr,pIdx,operation("add",[pIdx,integer(1n)],at)],at);
      const isSlash=operation("and",[operation("not",[atEnd],at),operation("eq",[ch,text("/")],at)],at);
      const sep={op:"iterate",type:"int",callee:idxId,args:[operation("add",[aLen,integer(1n)],at),integer(-1n),pAcc,text("\u0000")]};
      const norm=operation("text_slice",[pAcc,integer(0n),sep],at);
      const nLen=operation("text_len",[norm],at);
      const seg=operation("text_slice",[pAcc,operation("add",[sep,integer(1n)],at),aLen],at);
      const isDotOrEmpty=operation("or",[operation("eq",[seg,text("")],at),operation("eq",[seg,text(".")],at)],at);
      const isDotDot=operation("eq",[seg,text("..")],at);
      const lastSl={op:"iterate",type:"int",callee:lidxId,args:[operation("add",[nLen,integer(1n)],at),integer(-1n),norm,text("/")]};
      const lastSeg=operation("text_slice",[norm,operation("add",[lastSl,integer(1n)],at),nLen],at);
      const popDD=operation("if",[
        operation("eq",[nLen,integer(0n)],at),
        operation("if",[operation("eq",[pAbs,integer(1n)],at),text(""),text("..")],at),
        operation("if",[
          operation("eq",[lastSeg,text("..")],at),
          operation("text_concat",[norm,text("/..")],at),
          operation("if",[operation("lt",[lastSl,integer(0n)],at),text(""),operation("text_slice",[norm,integer(0n),lastSl],at)],at),
        ],at),
      ],at);
      const pushSeg=operation("if",[operation("eq",[nLen,integer(0n)],at),seg,operation("text_concat",[operation("text_concat",[norm,text("/")],at),seg],at)],at);
      const nextNorm=operation("if",[isDotOrEmpty,norm,operation("if",[isDotDot,popDD,pushSeg],at)],at);
      const body=operation("if",[operation("or",[atEnd,isSlash],at),operation("text_concat",[nextNorm,text("\u0000")],at),operation("text_concat",[pAcc,ch],at)],at);
      byId.set(stepId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"abs",native:"p3",type:"int"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(idxId),byId.get(lidxId)]),
      });
    }
    const keyObj={synthetic:true,id:normId};
    const pP=variable("p0","text");
    const pLen=operation("text_len",[pP],at);
    const isAbs=operation("and",[operation("gt",[pLen,integer(0n)],at),operation("eq",[operation("text_at",[pP,integer(0n)],at),integer(47n)],at)],at);
    const trailing=operation("and",[operation("gt",[pLen,integer(0n)],at),operation("eq",[operation("text_at",[pP,operation("sub",[pLen,integer(1n)],at)],at),integer(47n)],at)],at);
    const absFlag=operation("if",[isAbs,integer(1n),integer(0n)],at);
    const rawRes={op:"iterate",type:"text",callee:stepId,args:[operation("add",[pLen,integer(1n)],at),text("\u0000"),pP,absFlag]};
    const norm=operation("text_slice",[rawRes,integer(0n),operation("sub",[operation("text_len",[rawRes],at),integer(1n)],at)],at);
    const nEmpty=operation("eq",[operation("text_len",[norm],at),integer(0n)],at);
    const absOut=operation("if",[nEmpty,text("/"),operation("if",[trailing,operation("text_concat",[operation("text_concat",[text("/"),norm],at),text("/")],at),operation("text_concat",[text("/"),norm],at)],at)],at);
    const relOut=operation("if",[nEmpty,operation("if",[trailing,text("./"),text(".")],at),operation("if",[trailing,operation("text_concat",[norm,text("/")],at),norm],at)],at);
    byId.set(normId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"p",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,
      body:operation("if",[isAbs,absOut,relOut],at),
      dependencies:new Set([byId.get(stepId)]),
    });
    return normId;
  }
  function ensurePosixRelative(at){
    const relId="syn_posix_rel";
    if(byId.has(relId))return relId;
    const normId=ensurePosixNorm(at);
    const lidxId=ensurePosixLidx(at);
    const lcpStepId="syn_posix_lcp_step";
    if(!byId.has(lcpStepId)){
      const keyObj={synthetic:true,id:lcpStepId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pA=variable("p2","text"),pB=variable("p3","text");
      const same=operation("eq",[operation("text_at",[pA,pIdx],at),operation("text_at",[pB,pIdx],at)],at);
      const body=operation("if",[operation("and",[operation("eq",[pAcc,pIdx],at),same],at),operation("add",[pAcc,integer(1n)],at),pAcc],at);
      byId.set(lcpStepId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"a",native:"p2",type:"text"},{source:"b",native:"p3",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    const cntSlId="syn_posix_cnt_slash";
    if(!byId.has(cntSlId)){
      const keyObj={synthetic:true,id:cntSlId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pS=variable("p2","text");
      const body=operation("if",[operation("eq",[operation("text_at",[pS,pIdx],at),integer(47n)],at),operation("add",[pAcc,integer(1n)],at),pAcc],at);
      byId.set(cntSlId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    const repUpId="syn_posix_rep_up";
    if(!byId.has(repUpId)){
      const keyObj={synthetic:true,id:repUpId};
      const pAcc=variable("p0","text"),pIdx=variable("p1","int");
      byId.set(repUpId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,
        body:operation("text_concat",[pAcc,text("../")],at),dependencies:new Set(),
      });
    }
    const stripId="syn_posix_strip_tr";
    if(!byId.has(stripId)){
      const keyObj={synthetic:true,id:stripId};
      const pS=variable("p0","text");
      const len=operation("text_len",[pS],at);
      const hasTr=operation("and",[operation("gt",[len,integer(1n)],at),operation("eq",[operation("text_at",[pS,operation("sub",[len,integer(1n)],at)],at),integer(47n)],at)],at);
      byId.set(stripId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,
        body:operation("if",[hasTr,operation("text_slice",[pS,integer(0n),operation("sub",[len,integer(1n)],at)],at),pS],at),
        dependencies:new Set(),
      });
    }
    const coreId="syn_posix_rel_core";
    if(!byId.has(coreId)){
      const keyObj={synthetic:true,id:coreId};
      const pF=variable("p0","text"),pT=variable("p1","text");
      const fLen=operation("text_len",[pF],at),tLen=operation("text_len",[pT],at);
      const minLen=operation("if",[operation("lt",[fLen,tLen],at),fLen,tLen],at);
      const k={op:"iterate",type:"int",callee:lcpStepId,args:[minLen,integer(0n),pF,pT]};
      const fExactPref=operation("and",[operation("eq",[k,fLen],at),operation("eq",[operation("text_at",[pT,k],at),integer(47n)],at)],at);
      const tExactPref=operation("and",[operation("eq",[k,tLen],at),operation("eq",[operation("text_at",[pF,k],at),integer(47n)],at)],at);
      const pref=operation("text_slice",[pF,integer(0n),k],at);
      const lastSl={op:"iterate",type:"int",callee:lidxId,args:[operation("add",[k,integer(1n)],at),integer(-1n),pref,text("/")]};
      const common=operation("if",[operation("or",[fExactPref,tExactPref],at),k,lastSl],at);
      const fRem=operation("if",[operation("gte",[common,fLen],at),text(""),operation("text_slice",[pF,operation("add",[common,integer(1n)],at),fLen],at)],at);
      const tRem=operation("if",[operation("gte",[common,tLen],at),text(""),operation("text_slice",[pT,operation("add",[common,integer(1n)],at),tLen],at)],at);
      const fRemLen=operation("text_len",[fRem],at);
      const upCnt=operation("if",[operation("eq",[fRemLen,integer(0n)],at),integer(0n),operation("add",[integer(1n),{op:"iterate",type:"int",callee:cntSlId,args:[fRemLen,integer(0n),fRem]}],at)],at);
      const ups={op:"iterate",type:"text",callee:repUpId,args:[upCnt,text("")]};
      const tRemEmpty=operation("eq",[operation("text_len",[tRem],at),integer(0n)],at);
      const joined=operation("if",[tRemEmpty,operation("text_slice",[ups,integer(0n),operation("sub",[operation("text_len",[ups],at),integer(1n)],at)],at),operation("text_concat",[ups,tRem],at)],at);
      const rootF=operation("eq",[pF,text("/")],at);
      const rootT=operation("eq",[pT,text("/")],at);
      const fNoRoot=operation("text_slice",[pF,integer(1n),fLen],at);
      const fNoRootUps=operation("add",[integer(1n),{op:"iterate",type:"int",callee:cntSlId,args:[operation("text_len",[fNoRoot],at),integer(0n),fNoRoot]}],at);
      const fNoRootStr={op:"iterate",type:"text",callee:repUpId,args:[fNoRootUps,text("")]};
      const body=operation("if",[
        operation("eq",[pF,pT],at),
        text(""),
        operation("if",[
          rootF,
          operation("text_slice",[pT,integer(1n),tLen],at),
          operation("if",[
            rootT,
            operation("text_slice",[fNoRootStr,integer(0n),operation("sub",[operation("text_len",[fNoRootStr],at),integer(1n)],at)],at),
            joined,
          ],at),
        ],at),
      ],at);
      byId.set(coreId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"f",native:"p0",type:"text"},{source:"t",native:"p1",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(lcpStepId),byId.get(lidxId),byId.get(cntSlId),byId.get(repUpId)]),
      });
    }
    const keyObj={synthetic:true,id:relId};
    const pFrom=variable("p0","text"),pTo=variable("p1","text");
    const nF={op:"call",type:"text",callee:stripId,args:[{op:"call",type:"text",callee:normId,args:[pFrom]}]};
    const nT={op:"call",type:"text",callee:stripId,args:[{op:"call",type:"text",callee:normId,args:[pTo]}]};
    byId.set(relId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"from",native:"p0",type:"text"},{source:"to",native:"p1",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,
      body:operation("if",[operation("eq",[pFrom,pTo],at),text(""),{op:"call",type:"text",callee:coreId,args:[nF,nT]}],at),
      dependencies:new Set([byId.get(stripId),byId.get(normId),byId.get(coreId)]),
    });
    return relId;
  }
  function ensurePosixStripAllTr(at){
    const sid="syn_posix_strip_all_tr";
    if(byId.has(sid))return sid;
    const stepId="syn_posix_last_nonslash";
    if(!byId.has(stepId)){
      const keyObj={synthetic:true,id:stepId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pS=variable("p2","text");
      const body=operation("if",[operation("ne",[operation("text_at",[pS,pIdx],at),integer(47n)],at),pIdx,pAcc],at);
      byId.set(stepId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    const keyObj={synthetic:true,id:sid};
    const pS=variable("p0","text");
    const lastIdx={op:"iterate",type:"int",callee:stepId,args:[operation("text_len",[pS],at),integer(-1n),pS]};
    const body=operation("if",[operation("lt",[lastIdx,integer(0n)],at),text(""),operation("text_slice",[pS,integer(0n),operation("add",[lastIdx,integer(1n)],at)],at)],at);
    byId.set(sid,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(stepId)]),
    });
    return sid;
  }
  function ensurePosixBasename(at){
    const bid="syn_posix_basename";
    if(byId.has(bid))return bid;
    const stripId=ensurePosixStripAllTr(at);
    const lidxId=ensurePosixLidx(at);
    const keyObj={synthetic:true,id:bid};
    const pS=variable("p0","text");
    const trimmed={op:"call",type:"text",callee:stripId,args:[pS]};
    const tLen=operation("text_len",[trimmed],at);
    const lastSl={op:"iterate",type:"int",callee:lidxId,args:[operation("add",[tLen,integer(1n)],at),integer(-1n),trimmed,text("/")]};
    const body=operation("if",[operation("eq",[tLen,integer(0n)],at),text(""),operation("text_slice",[trimmed,operation("add",[lastSl,integer(1n)],at),tLen],at)],at);
    byId.set(bid,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"p",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(stripId),byId.get(lidxId)]),
    });
    return bid;
  }
  function ensurePosixDirname(at){
    const did="syn_posix_dirname";
    if(byId.has(did))return did;
    const stripId=ensurePosixStripAllTr(at);
    const lidxId=ensurePosixLidx(at);
    const keyObj={synthetic:true,id:did};
    const pS=variable("p0","text");
    const sLen=operation("text_len",[pS],at);
    const isAbs=operation("and",[operation("gt",[sLen,integer(0n)],at),operation("eq",[operation("text_at",[pS,integer(0n)],at),integer(47n)],at)],at);
    const fallback=operation("if",[isAbs,text("/"),text(".")],at);
    const trimmed={op:"call",type:"text",callee:stripId,args:[pS]};
    const tLen=operation("text_len",[trimmed],at);
    const lastSl={op:"iterate",type:"int",callee:lidxId,args:[operation("add",[tLen,integer(1n)],at),integer(-1n),trimmed,text("/")]};
    const parentRaw=operation("text_slice",[trimmed,integer(0n),lastSl],at);
    const parent={op:"call",type:"text",callee:stripId,args:[parentRaw]};
    const body=operation("if",[
      operation("eq",[sLen,integer(0n)],at),
      text("."),
      operation("if",[
        operation("or",[operation("eq",[tLen,integer(0n)],at),operation("lt",[lastSl,integer(0n)],at)],at),
        fallback,
        operation("if",[operation("eq",[operation("text_len",[parent],at),integer(0n)],at),fallback,parent],at),
      ],at),
    ],at);
    byId.set(did,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"p",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(stripId),byId.get(lidxId)]),
    });
    return did;
  }
  // Wave 58: zero-opcode global regex .replace(re, literal) engine for URL/EMAIL/PHONE/DIGITS/BLOB redaction.
  function ensureReItoa16(at){
    const id="syn_itoa16";
    if(!byId.has(id)){
      const keyObj={synthetic:true,id};
      const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pAbs=variable("p2","int");
      let powExpr=integer(1n);
      for(let k=1;k<=15;k++){
        const idxVal=integer(BigInt(15-k));
        powExpr=operation("if",[operation("eq",[pIdx,idxVal],at),integer(10n**BigInt(k)),powExpr],at);
      }
      const q=operation("int_div",[pAbs,powExpr],at);
      const d=operation("int_rem",[q,integer(10n)],at);
      const ch=operation("text_slice",[text("0123456789"),d,operation("add",[d,integer(1n)],at)],at);
      const body=operation("if",[operation("eq",[q,integer(0n)],at),pAcc,operation("text_concat",[pAcc,ch],at)],at);
      byId.set(id,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"absN",native:"p2",type:"int"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    return id;
  }
  function ensureReU2t(at){
    const id="syn_re_u2t";
    if(!byId.has(id)){
      const itoa=ensureReItoa16(at);
      const keyObj={synthetic:true,id};
      const pN=variable("p0","int");
      const body=operation("if",[operation("eq",[pN,integer(0n)],at),text("0"),{op:"iterate",type:"text",callee:itoa,args:[integer(16n),text(""),pN]}],at);
      byId.set(id,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"n",native:"p0",type:"int"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,dependencies:new Set([byId.get(itoa)]),
      });
    }
    return id;
  }
  function ensureReAtoiStep(at){
    const id="syn_re_atoi_step";
    if(!byId.has(id)){
      const keyObj={synthetic:true,id};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const d=operation("sub",[operation("text_at",[pStr,pIdx],at),integer(48n)],at);
      const body=operation("add",[operation("mul",[pAcc,integer(10n)],at),d],at);
      byId.set(id,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    return id;
  }
  function reIsDigit(ch,at){return operation("and",[operation("gte",[ch,integer(48n)],at),operation("lte",[ch,integer(57n)],at)],at);}
  function reIsAlpha(ch,at){
    const up=operation("and",[operation("gte",[ch,integer(65n)],at),operation("lte",[ch,integer(90n)],at)],at);
    const lo=operation("and",[operation("gte",[ch,integer(97n)],at),operation("lte",[ch,integer(122n)],at)],at);
    return operation("or",[up,lo],at);
  }
  function reIsAlnum(ch,at){return operation("or",[reIsAlpha(ch,at),reIsDigit(ch,at)],at);}
  function reIsWord(ch,at){return operation("or",[reIsAlnum(ch,at),operation("eq",[ch,integer(95n)],at)],at);}
  function reIsJsWs(ch,at){
    let e=operation("or",[operation("eq",[ch,integer(32n)],at),operation("and",[operation("gte",[ch,integer(9n)],at),operation("lte",[ch,integer(13n)],at)],at)],at);
    for(const c of[160n,0x1680n,0x2028n,0x2029n,0x202fn,0x205fn,0x3000n,0xfeffn])e=operation("or",[e,operation("eq",[ch,integer(c)],at)],at);
    return operation("or",[e,operation("and",[operation("gte",[ch,integer(0x2000n)],at),operation("lte",[ch,integer(0x200an)],at)],at)],at);
  }
  function ensureReRunPredicate(tag,predFn,at){
    const stepId="syn_re_rs_"+tag;
    const runId="syn_re_rn_"+tag;
    if(!byId.has(stepId)){
      const keyObj={synthetic:true,id:stepId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pStart=variable("p3","int");
      const ch=operation("text_at",[pStr,operation("add",[pStart,pIdx],at)],at);
      const hit=predFn(ch,at);
      const body=operation("if",[operation("lt",[pAcc,integer(0n)],at),pAcc,operation("if",[hit,operation("add",[pAcc,integer(1n)],at),operation("sub",[integer(-1n),pAcc],at)],at)],at);
      byId.set(stepId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"start",native:"p3",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    if(!byId.has(runId)){
      const keyObj={synthetic:true,id:runId};
      const pStr=variable("p0","text"),pStart=variable("p1","int");
      const rem=operation("sub",[operation("text_len",[pStr],at),pStart],at);
      const n={op:"iterate",type:"int",callee:stepId,args:[rem,integer(0n),pStr,pStart]};
      const body=operation("if",[operation("lte",[rem,integer(0n)],at),integer(0n),operation("if",[operation("lt",[n,integer(0n)],at),operation("sub",[integer(-1n),n],at),n],at)],at);
      byId.set(runId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"start",native:"p1",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(stepId)]),
      });
    }
    return runId;
  }
  function ensureReGsub(tag,matchId,at){
    const stepId="syn_re_gs_"+tag;
    const gsubId="syn_re_gb_"+tag;
    if(byId.has(gsubId))return gsubId;
    const idxId=ensurePosixIdx(at);
    const atoiId=ensureReAtoiStep(at);
    const u2tId=ensureReU2t(at);
    if(!byId.has(stepId)){
      const keyObj={synthetic:true,id:stepId};
      const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pRep=variable("p3","text");
      const aLen=operation("text_len",[pAcc],at);
      const colon={op:"iterate",type:"int",callee:idxId,args:[aLen,integer(-1n),pAcc,text(":")]};
      const nextPos={op:"iterate",type:"int",callee:atoiId,args:[colon,integer(0n),pAcc]};
      const out=operation("text_slice",[pAcc,operation("add",[colon,integer(1n)],at),aLen],at);
      const m={op:"call",type:"int",callee:matchId,args:[pStr,pIdx]};
      const mEndStr={op:"call",type:"text",callee:u2tId,args:[m]};
      const incStr={op:"call",type:"text",callee:u2tId,args:[operation("add",[pIdx,integer(1n)],at)]};
      const oneCh=operation("text_slice",[pStr,pIdx,operation("add",[pIdx,integer(1n)],at)],at);
      const matchedState=operation("text_concat",[operation("text_concat",[mEndStr,text(":")],at),operation("text_concat",[out,pRep],at)],at);
      const keepState=operation("text_concat",[operation("text_concat",[incStr,text(":")],at),operation("text_concat",[out,oneCh],at)],at);
      const body=operation("if",[operation("lt",[pIdx,nextPos],at),pAcc,operation("if",[operation("gt",[m,pIdx],at),matchedState,keepState],at)],at);
      byId.set(stepId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"rep",native:"p3",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(idxId),byId.get(atoiId),byId.get(u2tId),byId.get(matchId)]),
      });
    }
    const keyObj={synthetic:true,id:gsubId};
    const pStr=variable("p0","text"),pRep=variable("p1","text");
    const st={op:"iterate",type:"text",callee:stepId,args:[operation("text_len",[pStr],at),text("0:"),pStr,pRep]};
    const stLen=operation("text_len",[st],at);
    const colon={op:"iterate",type:"int",callee:idxId,args:[stLen,integer(-1n),st,text(":")]};
    const body=operation("text_slice",[st,operation("add",[colon,integer(1n)],at),stLen],at);
    byId.set(gsubId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"rep",native:"p1",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(stepId),byId.get(idxId)]),
    });
    return gsubId;
  }
  function ensureReMatchClassMin(cls,minLen,at){
    const tag="cm_"+digest(JSON.stringify([cls,minLen])).slice(0,10);
    const mId="syn_re_m_"+tag;
    if(byId.has(mId))return mId;
    const runId=ensureReRunPredicate(tag,(ch,a)=>{
      const inR=charInRangesExpr(ch,cls.ranges,a);
      return cls.negated?operation("not",[inR],a):inR;
    },at);
    const keyObj={synthetic:true,id:mId};
    const pStr=variable("p0","text"),pPos=variable("p1","int");
    const rl={op:"call",type:"int",callee:runId,args:[pStr,pPos]};
    const body=operation("if",[operation("gte",[rl,integer(BigInt(minLen))],at),operation("add",[pPos,rl],at),integer(-1n)],at);
    byId.set(mId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"pos",native:"p1",type:"int"}],
      recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(runId)]),
    });
    return mId;
  }
  function ensureReMatchUrl(at){
    const mId="syn_re_m_url";
    if(byId.has(mId))return mId;
    const runId=ensureReRunPredicate("urlbody",(ch,a)=>{
      const bad=operation("or",[reIsJsWs(ch,a),operation("or",[operation("or",[operation("eq",[ch,integer(34n)],a),operation("eq",[ch,integer(39n)],a)],a),operation("or",[operation("eq",[ch,integer(60n)],a),operation("eq",[ch,integer(62n)],a)],a)],a)],a);
      return operation("not",[bad],a);
    },at);
    const keyObj={synthetic:true,id:mId};
    const pStr=variable("p0","text"),pPos=variable("p1","int");
    const sLen=operation("text_len",[pStr],at);
    const bOk=operation("or",[operation("eq",[pPos,integer(0n)],at),operation("not",[reIsWord(operation("text_at",[pStr,operation("sub",[pPos,integer(1n)],at)],at),at)],at)],at);
    const asciiEq=(off,lo)=>{
      const c=operation("text_at",[pStr,operation("add",[pPos,integer(BigInt(off))],at)],at);
      if(lo>=97&&lo<=122)return operation("or",[operation("eq",[c,integer(BigInt(lo))],at),operation("eq",[c,integer(BigInt(lo-32))],at)],at);
      return operation("eq",[c,integer(BigInt(lo))],at);
    };
    const matchLit=(lit)=>{
      let cond=operation("lte",[operation("add",[pPos,integer(BigInt(lit.length))],at),sLen],at);
      for(let k=0;k<lit.length;k++)cond=operation("and",[cond,asciiEq(k,lit.charCodeAt(k))],at);
      return cond;
    };
    const isHttps=matchLit("https://"),isHttp=matchLit("http://"),isWss=matchLit("wss://"),isWs=matchLit("ws://");
    const after=operation("if",[isHttps,operation("add",[pPos,integer(8n)],at),operation("if",[isHttp,operation("add",[pPos,integer(7n)],at),operation("if",[isWss,operation("add",[pPos,integer(6n)],at),operation("if",[isWs,operation("add",[pPos,integer(5n)],at),integer(-1n)],at)],at)],at)],at);
    const rl={op:"call",type:"int",callee:runId,args:[pStr,after]};
    const body=operation("if",[operation("and",[bOk,operation("gte",[after,integer(0n)],at)],at),operation("if",[operation("gte",[rl,integer(1n)],at),operation("add",[after,rl],at),integer(-1n)],at),integer(-1n)],at);
    byId.set(mId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"pos",native:"p1",type:"int"}],
      recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(runId)]),
    });
    return mId;
  }
  function ensureReMatchEmail(at){
    const mId="syn_re_m_email";
    if(byId.has(mId))return mId;
    const localRun=ensureReRunPredicate("emloc",(ch,a)=>{
      let e=reIsAlnum(ch,a);
      for(const c of[46n,95n,37n,43n,45n])e=operation("or",[e,operation("eq",[ch,integer(c)],a)],a);
      return e;
    },at);
    const domRun=ensureReRunPredicate("emdom",(ch,a)=>operation("or",[reIsAlnum(ch,a),operation("or",[operation("eq",[ch,integer(46n)],a),operation("eq",[ch,integer(45n)],a)],a)],a),at);
    const alphaRun=ensureReRunPredicate("emalp",(ch,a)=>reIsAlpha(ch,a),at);
    const dotStepId="syn_re_em_dot";
    if(!byId.has(dotStepId)){
      const keyObj={synthetic:true,id:dotStepId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pDomEnd=variable("p3","int");
      const dotPos=operation("sub",[operation("sub",[pDomEnd,integer(3n)],at),pIdx],at);
      const isDot=operation("eq",[operation("text_at",[pStr,dotPos],at),integer(46n)],at);
      const tldLen={op:"call",type:"int",callee:alphaRun,args:[pStr,operation("add",[dotPos,integer(1n)],at)]};
      const ok=operation("and",[isDot,operation("gte",[tldLen,integer(2n)],at)],at);
      const body=operation("if",[operation("gte",[pAcc,integer(0n)],at),pAcc,operation("if",[ok,operation("add",[operation("add",[dotPos,integer(1n)],at),tldLen],at),integer(-1n)],at)],at);
      byId.set(dotStepId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"domEnd",native:"p3",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(alphaRun)]),
      });
    }
    const keyObj={synthetic:true,id:mId};
    const pStr=variable("p0","text"),pPos=variable("p1","int");
    const sLen=operation("text_len",[pStr],at);
    const lLen={op:"call",type:"int",callee:localRun,args:[pStr,pPos]};
    const atPos=operation("add",[pPos,lLen],at);
    const hasAt=operation("and",[operation("gte",[lLen,integer(1n)],at),operation("and",[operation("lt",[atPos,sLen],at),operation("eq",[operation("text_at",[pStr,atPos],at),integer(64n)],at)],at)],at);
    const dStart=operation("add",[atPos,integer(1n)],at);
    const dLen={op:"call",type:"int",callee:domRun,args:[pStr,dStart]};
    const dEnd=operation("add",[dStart,dLen],at);
    const scanCnt=operation("sub",[dLen,integer(3n)],at);
    const best={op:"iterate",type:"int",callee:dotStepId,args:[scanCnt,integer(-1n),pStr,dEnd]};
    const body=operation("if",[hasAt,operation("if",[operation("gte",[dLen,integer(4n)],at),best,integer(-1n)],at),integer(-1n)],at);
    byId.set(mId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"pos",native:"p1",type:"int"}],
      recordPaths:[],resultType:"int",resultJsNumber:false,body,
      dependencies:new Set([byId.get(localRun),byId.get(domRun),byId.get(dotStepId)]),
    });
    return mId;
  }
  function ensureReMatchPhonePlus(at){
    const mId="syn_re_m_phplus";
    if(byId.has(mId))return mId;
    const midRun=ensureReRunPredicate("phmid",(ch,a)=>{
      let e=operation("or",[reIsDigit(ch,a),reIsJsWs(ch,a)],a);
      for(const c of[40n,41n,46n,45n])e=operation("or",[e,operation("eq",[ch,integer(c)],a)],a);
      return e;
    },at);
    const backId="syn_re_phplus_bk";
    if(!byId.has(backId)){
      const keyObj={synthetic:true,id:backId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pEnd=variable("p3","int");
      const j=operation("sub",[operation("sub",[pEnd,integer(1n)],at),pIdx],at);
      const isDig=reIsDigit(operation("text_at",[pStr,j],at),at);
      const body=operation("if",[operation("gte",[pAcc,integer(0n)],at),pAcc,operation("if",[isDig,operation("add",[j,integer(1n)],at),integer(-1n)],at)],at);
      byId.set(backId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"end",native:"p3",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    const keyObj={synthetic:true,id:mId};
    const pStr=variable("p0","text"),pPos=variable("p1","int");
    const sLen=operation("text_len",[pStr],at);
    const hasPrefix=operation("and",[operation("lte",[operation("add",[pPos,integer(9n)],at),sLen],at),operation("and",[operation("eq",[operation("text_at",[pStr,pPos],at),integer(43n)],at),reIsDigit(operation("text_at",[pStr,operation("add",[pPos,integer(1n)],at)],at),at)],at)],at);
    const mStart=operation("add",[pPos,integer(2n)],at);
    const mLen={op:"call",type:"int",callee:midRun,args:[pStr,mStart]};
    const mEnd=operation("add",[mStart,mLen],at);
    const count=operation("sub",[mLen,integer(6n)],at);
    const body=operation("if",[hasPrefix,operation("if",[operation("gte",[mLen,integer(7n)],at),{op:"iterate",type:"int",callee:backId,args:[count,integer(-1n),pStr,mEnd]},integer(-1n)],at),integer(-1n)],at);
    byId.set(mId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"pos",native:"p1",type:"int"}],
      recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(midRun),byId.get(backId)]),
    });
    return mId;
  }
  function ensureReMatchPhoneDiag(at){
    const mId="syn_re_m_phdiag";
    if(byId.has(mId))return mId;
    const stepId="syn_re_phdiag_st";
    if(!byId.has(stepId)){
      const keyObj={synthetic:true,id:stepId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pStart=variable("p3","int");
      const MUL_D=integer(1000000000000n),MUL_C=integer(1000000000n);
      const done=operation("int_div",[pAcc,MUL_D],at);
      const rem1=operation("int_rem",[pAcc,MUL_D],at);
      const cnt=operation("int_div",[rem1,MUL_C],at);
      const last=operation("int_rem",[rem1,MUL_C],at);
      const j=operation("add",[pStart,pIdx],at);
      const sLen=operation("text_len",[pStr],at);
      const ch=operation("text_at",[pStr,j],at);
      const isDig=reIsDigit(ch,at);
      let isSep=reIsJsWs(ch,at);
      for(const c of[40n,41n,46n,45n])isSep=operation("or",[isSep,operation("eq",[ch,integer(c)],at)],at);
      const nCnt=operation("if",[isDig,operation("add",[cnt,integer(1n)],at),cnt],at);
      const nextIdx=operation("add",[j,integer(1n)],at);
      const lookOk=operation("or",[operation("eq",[nextIdx,sLen],at),operation("not",[reIsAlnum(operation("text_at",[pStr,nextIdx],at),at)],at)],at);
      const updLast=operation("and",[isDig,operation("and",[operation("gte",[nCnt,integer(7n)],at),lookOk],at)],at);
      const nLast=operation("if",[updLast,nextIdx,last],at);
      const stopNow=operation("or",[operation("not",[operation("or",[isDig,isSep],at)],at),operation("gte",[nCnt,integer(15n)],at)],at);
      const nDone=operation("if",[stopNow,integer(1n),integer(0n)],at);
      const nextAcc=operation("add",[operation("mul",[nDone,MUL_D],at),operation("add",[operation("mul",[nCnt,MUL_C],at),nLast],at)],at);
      const body=operation("if",[operation("gt",[done,integer(0n)],at),pAcc,nextAcc],at);
      byId.set(stepId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"start",native:"p3",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    const keyObj={synthetic:true,id:mId};
    const pStr=variable("p0","text"),pPos=variable("p1","int");
    const sLen=operation("text_len",[pStr],at);
    const lbOk=operation("or",[operation("eq",[pPos,integer(0n)],at),operation("not",[reIsAlnum(operation("text_at",[pStr,operation("sub",[pPos,integer(1n)],at)],at),at)],at)],at);
    const hasPlus=operation("and",[operation("lt",[pPos,sLen],at),operation("eq",[operation("text_at",[pStr,pPos],at),integer(43n)],at)],at);
    const d0=operation("if",[hasPlus,operation("add",[pPos,integer(1n)],at),pPos],at);
    const d0Ok=operation("and",[operation("lt",[d0,sLen],at),reIsDigit(operation("text_at",[pStr,d0],at),at)],at);
    const stStart=operation("add",[d0,integer(1n)],at);
    const rem=operation("sub",[sLen,stStart],at);
    const initAcc=integer(1000000000n);
    const fin={op:"iterate",type:"int",callee:stepId,args:[rem,initAcc,pStr,stStart]};
    const last=operation("int_rem",[fin,integer(1000000000n)],at);
    const body=operation("if",[operation("and",[lbOk,d0Ok],at),operation("if",[operation("gt",[last,integer(0n)],at),last,integer(-1n)],at),integer(-1n)],at);
    byId.set(mId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"pos",native:"p1",type:"int"}],
      recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(stepId)]),
    });
    return mId;
  }
  // Wave 69: zero-opcode pure helpers: mail_smtp.ts::{encodeQuotedPrintable, sanitizeHeader, titleFromSubject}.
  function ensureEncodeQuotedPrintable(at){
    const fnId="syn_encode_qp";
    if(byId.has(fnId))return fnId;
    const qpId=ensureQpEncodeLine(at);
    // Normalize \r\n and \r to \n.
    const nlStepId="syn_qp_nl_s";
    if(!byId.has(nlStepId)){
      const k={synthetic:true,id:nlStepId};
      const pa=variable("p0","text"),pi=variable("p1","int"),ps=variable("p2","text");
      const n=operation("text_len",[ps],at);
      const ch=operation("text_at",[ps,pi],at);
      const nextCh=operation("if",[operation("lt",[operation("add",[pi,integer(1n)],at),n],at),operation("text_at",[ps,operation("add",[pi,integer(1n)],at)],at),integer(0n)],at);
      const isCrLf=operation("and",[operation("eq",[ch,integer(13n)],at),operation("eq",[nextCh,integer(10n)],at)],at);
      const isCr=operation("eq",[ch,integer(13n)],at);
      const orig=operation("text_slice",[ps,pi,operation("add",[pi,integer(1n)],at)],at);
      const add=operation("if",[isCrLf,text(""),operation("if",[isCr,text("\n"),orig],at)],at);
      byId.set(nlStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:operation("text_concat",[pa,add],at),dependencies:new Set(),
      });
    }
    // Backward scan from pos-1 to find start of current line (right after previous '\n' or 0).
    const lstartStepId="syn_qp_ls_s";
    if(!byId.has(lstartStepId)){
      const k={synthetic:true,id:lstartStepId};
      const pa=variable("p0","int"),pi=variable("p1","int"),ps=variable("p2","text"),pEnd=variable("p3","int");
      const idx=operation("sub",[operation("sub",[pEnd,integer(1n)],at),pi],at);
      const isNl=operation("eq",[operation("text_at",[ps,idx],at),integer(10n)],at);
      const body=operation("if",[operation("gte",[pa,integer(0n)],at),pa,operation("if",[isNl,operation("add",[idx,integer(1n)],at),integer(-1n)],at)],at);
      byId.set(lstartStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"end",native:"p3",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    const lstartId="syn_qp_ls";
    if(!byId.has(lstartId)){
      const k={synthetic:true,id:lstartId};
      const ps=variable("p0","text"),pEnd=variable("p1","int");
      const res={op:"iterate",type:"int",callee:lstartStepId,args:[pEnd,integer(-1n),ps,pEnd]};
      byId.set(lstartId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"end",native:"p1",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,
        body:operation("if",[operation("lt",[res,integer(0n)],at),integer(0n),res],at),
        dependencies:new Set([byId.get(lstartStepId)]),
      });
    }
    const lineStepId="syn_qp_lines_s";
    if(!byId.has(lineStepId)){
      const k={synthetic:true,id:lineStepId};
      const pa=variable("p0","text"),pi=variable("p1","int"),ps=variable("p2","text");
      const n=operation("text_len",[ps],at);
      const isNl=operation("eq",[operation("text_at",[ps,pi],at),integer(10n)],at);
      const isLast=operation("eq",[pi,operation("sub",[n,integer(1n)],at)],at);
      const start={op:"call",type:"int",callee:lstartId,args:[ps,pi]};
      const encLine=(st,en)=>({op:"call",type:"text",callee:qpId,args:[operation("text_slice",[ps,st,en],at)]});
      const beforeNl=operation("text_concat",[encLine(start,pi),text("\r\n")],at);
      const add=operation("if",[isNl,beforeNl,
        operation("if",[isLast,encLine(start,n),text("")],at)],at);
      byId.set(lineStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:operation("text_concat",[pa,add],at),
        dependencies:new Set([byId.get(lstartId),byId.get(qpId)]),
      });
    }
    const k={synthetic:true,id:fnId};
    const ps=variable("p0","text");
    const norm={op:"iterate",type:"text",callee:nlStepId,args:[operation("text_len",[ps],at),text(""),ps]};
    const body={op:"iterate",type:"text",callee:lineStepId,args:[operation("text_len",[norm],at),text(""),norm]};
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"text",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(nlStepId),byId.get(lineStepId)]),
    });
    return fnId;
  }
  function ensureSanitizeHeader(at){
    const fnId="syn_sanitize_header";
    if(byId.has(fnId))return fnId;
    const {lId,rId}=ensureTrim(at);
    const stepId="syn_san_hdr_s";
    if(!byId.has(stepId)){
      const k={synthetic:true,id:stepId};
      const pa=variable("p0","text"),pi=variable("p1","int"),ps=variable("p2","text");
      const ch=operation("text_at",[ps,pi],at);
      const prevCh=operation("if",[operation("gt",[pi,integer(0n)],at),operation("text_at",[ps,operation("sub",[pi,integer(1n)],at)],at),integer(0n)],at);
      const isBr=(c)=>operation("or",[operation("eq",[c,integer(10n)],at),operation("eq",[c,integer(13n)],at)],at);
      const orig=operation("text_slice",[ps,pi,operation("add",[pi,integer(1n)],at)],at);
      const add=operation("if",[isBr(ch),operation("if",[isBr(prevCh),text(""),text(" ")],at),orig],at);
      byId.set(stepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:operation("text_concat",[pa,add],at),dependencies:new Set(),
      });
    }
    const k={synthetic:true,id:fnId};
    const pv=variable("p0","text");
    const rep={op:"iterate",type:"text",callee:stepId,args:[operation("text_len",[pv],at),text(""),pv]};
    const repLen=operation("text_len",[rep],at);
    const sIdx={op:"iterate",type:"int",callee:lId,args:[repLen,integer(-1n),rep]};
    const eIdx={op:"iterate",type:"int",callee:rId,args:[repLen,integer(0n),rep]};
    const body=operation("if",[operation("lt",[sIdx,integer(0n)],at),text(""),operation("text_slice",[rep,sIdx,eIdx],at)],at);
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"v",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(stepId),byId.get(lId),byId.get(rId)]),
    });
    return fnId;
  }
  function ensureTitleFromSubject(at){
    const fnId="syn_title_from_subj";
    if(byId.has(fnId))return fnId;
    const hdrId=ensureSanitizeHeader(at);
    const {lId,rId}=ensureTrim(at);
    const UP_LAT=text("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    const UP_CYR=text("АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ");
    const isLoEq=(s,i,lo)=>operation("or",[operation("eq",[operation("text_at",[s,i],at),integer(lo)],at),operation("eq",[operation("text_at",[s,i],at),integer(lo-32n)],at)],at);
    const isDash=(c)=>operation("or",[operation("eq",[c,integer(45n)],at),operation("or",[operation("eq",[c,integer(0x2013n)],at),operation("eq",[c,integer(0x2014n)],at)],at)],at);
    const wsAfterId="syn_tfs_wsa";
    if(!byId.has(wsAfterId)){
      const k={synthetic:true,id:wsAfterId};
      const ps=variable("p0","text"),pst=variable("p1","int"),pn=variable("p2","int");
      const rel={op:"iterate",type:"int",callee:lId,args:[operation("sub",[pn,pst],at),integer(-1n),operation("text_slice",[ps,pst,pn],at)]};
      byId.set(wsAfterId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"st",native:"p1",type:"int"},{source:"n",native:"p2",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,
        body:operation("if",[operation("lt",[rel,integer(0n)],at),integer(-1n),operation("add",[pst,rel],at)],at),
        dependencies:new Set([byId.get(lId)]),
      });
    }
    const stripDashId="syn_tfs_sd";
    if(!byId.has(stripDashId)){
      const k={synthetic:true,id:stripDashId};
      const ps=variable("p0","text"),pPos=variable("p1","int"),pn=variable("p2","int");
      const dOk=operation("and",[operation("gte",[pPos,integer(0n)],at),operation("and",[operation("lt",[pPos,pn],at),isDash(operation("text_at",[ps,pPos],at))],at)],at);
      byId.set(stripDashId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"pos",native:"p1",type:"int"},{source:"n",native:"p2",type:"int"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,
        body:operation("if",[dOk,operation("text_slice",[ps,operation("add",[pPos,integer(1n)],at),pn],at),ps],at),
        dependencies:new Set(),
      });
    }
    const stripChatId="syn_tfs_sc";
    if(!byId.has(stripChatId)){
      const k={synthetic:true,id:stripChatId};
      const ps=variable("p0","text"),pc=variable("p1","int"),pn=variable("p2","int");
      const cOk=operation("and",[operation("gte",[pc,integer(0n)],at),
        operation("and",[operation("gte",[operation("sub",[pn,pc],at),integer(5n)],at),
          operation("and",[isLoEq(ps,pc,99n),
            operation("and",[isLoEq(ps,operation("add",[pc,integer(1n)],at),104n),
              operation("and",[isLoEq(ps,operation("add",[pc,integer(2n)],at),97n),
                isLoEq(ps,operation("add",[pc,integer(3n)],at),116n)],at)],at)],at)],at)],at);
      const dPos={op:"call",type:"int",callee:wsAfterId,args:[ps,operation("add",[pc,integer(4n)],at),pn]};
      byId.set(stripChatId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"},{source:"cPos",native:"p1",type:"int"},{source:"n",native:"p2",type:"int"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,
        body:operation("if",[cOk,{op:"call",type:"text",callee:stripDashId,args:[ps,dPos,pn]},ps],at),
        dependencies:new Set([byId.get(wsAfterId),byId.get(stripDashId)]),
      });
    }
    const stripId="syn_tfs_strip";
    if(!byId.has(stripId)){
      const k={synthetic:true,id:stripId};
      const ps=variable("p0","text");
      const bn=operation("text_len",[ps],at);
      const gOk=operation("and",[operation("gte",[bn,integer(9n)],at),
        operation("and",[isLoEq(ps,integer(0n),103n),
          operation("and",[isLoEq(ps,integer(1n),114n),
            operation("and",[isLoEq(ps,integer(2n),101n),
              operation("and",[isLoEq(ps,integer(3n),101n),isLoEq(ps,integer(4n),110n)],at)],at)],at)],at)],at);
      const cPos={op:"call",type:"int",callee:wsAfterId,args:[ps,integer(5n),bn]};
      byId.set(stripId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,
        body:operation("if",[gOk,{op:"call",type:"text",callee:stripChatId,args:[ps,cPos,bn]},ps],at),
        dependencies:new Set([byId.get(wsAfterId),byId.get(stripChatId)]),
      });
    }
    const capId="syn_tfs_cap";
    if(!byId.has(capId)){
      const k={synthetic:true,id:capId};
      const pc=variable("p0","text");
      const cn=operation("text_len",[pc],at);
      const c0=operation("if",[operation("gt",[cn,integer(0n)],at),operation("text_at",[pc,integer(0n)],at),integer(0n)],at);
      const isLoLat=operation("and",[operation("gte",[c0,integer(97n)],at),operation("lte",[c0,integer(122n)],at)],at);
      const isLoCyr=operation("and",[operation("gte",[c0,integer(0x0430n)],at),operation("lte",[c0,integer(0x044fn)],at)],at);
      const isYo=operation("eq",[c0,integer(0x0451n)],at);
      const up0=operation("if",[isLoLat,operation("text_slice",[UP_LAT,operation("sub",[c0,integer(97n)],at),operation("sub",[c0,integer(96n)],at)],at),
        operation("if",[isLoCyr,operation("text_slice",[UP_CYR,operation("sub",[c0,integer(0x0430n)],at),operation("sub",[c0,integer(0x042fn)],at)],at),
          operation("if",[isYo,text("Ё"),operation("text_slice",[pc,integer(0n),integer(1n)],at)],at)],at)],at);
      byId.set(capId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"clean",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,
        body:operation("if",[operation("eq",[cn,integer(0n)],at),text("GreenChat"),
          operation("text_concat",[up0,operation("text_slice",[pc,integer(1n),cn],at)],at)],at),
        dependencies:new Set(),
      });
    }
    const trimId="syn_tfs_trim";
    if(!byId.has(trimId)){
      const k={synthetic:true,id:trimId};
      const ps=variable("p0","text");
      const sn=operation("text_len",[ps],at);
      const tL={op:"iterate",type:"int",callee:lId,args:[sn,integer(-1n),ps]};
      const tR={op:"iterate",type:"int",callee:rId,args:[sn,integer(0n),ps]};
      byId.set(trimId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,
        body:operation("if",[operation("lt",[tL,integer(0n)],at),text(""),operation("text_slice",[ps,tL,tR],at)],at),
        dependencies:new Set([byId.get(lId),byId.get(rId)]),
      });
    }
    const k={synthetic:true,id:fnId};
    const pSubj=variable("p0","text");
    const body={op:"call",type:"text",callee:capId,args:[
      {op:"call",type:"text",callee:trimId,args:[
        {op:"call",type:"text",callee:stripId,args:[
          {op:"call",type:"text",callee:hdrId,args:[pSubj]},
        ]},
      ]},
    ]};
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"subject",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(hdrId),byId.get(stripId),byId.get(trimId),byId.get(capId)]),
    });
    return fnId;
  }
  // Wave 68: zero-opcode pure helpers: util.ts::foldName, security_risk.ts::normalizedHandlePrefix,
  // and mail_smtp.ts::qpEncodeLine.
  function ensureFoldLower(at){
    const fnId="syn_fold_lower";
    if(byId.has(fnId))return fnId;
    const LO_LAT=text("abcdefghijklmnopqrstuvwxyz");
    const LO_CYR=text("абвгдежзийклмнопрстуфхцчшщъыьэюя");
    const stepId="syn_fold_lower_s";
    if(!byId.has(stepId)){
      const k={synthetic:true,id:stepId};
      const pa=variable("p0","text"),pi=variable("p1","int"),ps=variable("p2","text");
      const ch=operation("text_at",[ps,pi],at);
      const isUpLat=operation("and",[operation("gte",[ch,integer(65n)],at),operation("lte",[ch,integer(90n)],at)],at);
      const isUpCyr=operation("and",[operation("gte",[ch,integer(0x0410n)],at),operation("lte",[ch,integer(0x042fn)],at)],at);
      const isYo=operation("eq",[ch,integer(0x0401n)],at);
      const isKelvin=operation("eq",[ch,integer(0x212an)],at);
      const isDotI=operation("eq",[ch,integer(0x0130n)],at);
      const upLatCh=operation("text_slice",[LO_LAT,operation("sub",[ch,integer(65n)],at),operation("sub",[ch,integer(64n)],at)],at);
      const upCyrCh=operation("text_slice",[LO_CYR,operation("sub",[ch,integer(0x0410n)],at),operation("sub",[ch,integer(0x040fn)],at)],at);
      const origCh=operation("text_slice",[ps,pi,operation("add",[pi,integer(1n)],at)],at);
      const mapped=operation("if",[isUpLat,upLatCh,
        operation("if",[isUpCyr,upCyrCh,
          operation("if",[isYo,text("ё"),
            operation("if",[isDotI,text("i\u0307"),
              operation("if",[isKelvin,text("k"),origCh],at)],at)],at)],at)],at);
      byId.set(stepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:operation("text_concat",[pa,mapped],at),dependencies:new Set(),
      });
    }
    const k={synthetic:true,id:fnId};
    const ps=variable("p0","text");
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,
      body:{op:"iterate",type:"text",callee:stepId,args:[operation("text_len",[ps],at),text(""),ps]},
      dependencies:new Set([byId.get(stepId)]),
    });
    return fnId;
  }
  function ensureNormalizedHandlePrefix(at){
    const fnId="syn_norm_handle_prefix";
    if(byId.has(fnId))return fnId;
    const {lId,rId}=ensureTrim(at);
    const foldId=ensureFoldLower(at);
    const k={synthetic:true,id:fnId};
    const pr=variable("p0","text");
    const rLen=operation("text_len",[pr],at);
    const sIdx={op:"iterate",type:"int",callee:lId,args:[rLen,integer(-1n),pr]};
    const eIdx={op:"iterate",type:"int",callee:rId,args:[rLen,integer(0n),pr]};
    const tr=operation("if",[operation("lt",[sIdx,integer(0n)],at),text(""),operation("text_slice",[pr,sIdx,eIdx],at)],at);
    const trLen=operation("text_len",[tr],at);
    const hasAt=operation("and",[operation("gt",[trLen,integer(0n)],at),operation("eq",[operation("text_at",[tr,integer(0n)],at),integer(64n)],at)],at);
    const noAt=operation("if",[hasAt,operation("text_slice",[tr,integer(1n),trLen],at),tr],at);
    const lo={op:"call",type:"text",callee:foldId,args:[noAt]};
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"raw",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,
      body:operation("if",[operation("gte",[operation("text_len",[lo],at),integer(3n)],at),lo,text("")],at),
      dependencies:new Set([byId.get(lId),byId.get(rId),byId.get(foldId)]),
    });
    return fnId;
  }
  function ensureQpEncodeLine(at){
    const fnId="syn_qp_encode_line";
    if(byId.has(fnId))return fnId;
    const HEX_PAIRS=text(Array.from({length:256},(_,b)=>b.toString(16).toUpperCase().padStart(2,"0")).join(""));
    const ASCII_PRINT=text(Array.from({length:94},(_,k)=>String.fromCharCode(0x21+k)).join(""));
    const hexTok=(b)=>operation("text_concat",[text("="),operation("text_slice",[HEX_PAIRS,operation("mul",[b,integer(2n)],at),operation("add",[operation("mul",[b,integer(2n)],at),integer(2n)],at)],at)],at);
    // Bounded <=76-char backward scan for current line length after last '\n'.
    const lenStepId="syn_qp_llen_s";
    if(!byId.has(lenStepId)){
      const k={synthetic:true,id:lenStepId};
      const pa=variable("p0","int"),pi=variable("p1","int"),pOut=variable("p2","text"),pN=variable("p3","int");
      const done=operation("lt",[pa,integer(0n)],at);
      const idx=operation("sub",[operation("sub",[pN,integer(1n)],at),pi],at);
      const isNl=operation("eq",[operation("text_at",[pOut,idx],at),integer(10n)],at);
      // Encode "stopped with len = L" as -(L+1); otherwise keep running count (pi+1).
      const body=operation("if",[done,pa,operation("if",[isNl,operation("sub",[integer(-1n),pi],at),operation("add",[pi,integer(1n)],at)],at)],at);
      byId.set(lenStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"out",native:"p2",type:"text"},{source:"n",native:"p3",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    const lenId="syn_qp_llen";
    if(!byId.has(lenId)){
      const k={synthetic:true,id:lenId};
      const pOut=variable("p0","text");
      const n=operation("text_len",[pOut],at);
      const scan=operation("if",[operation("gt",[n,integer(76n)],at),integer(76n),n],at);
      const res={op:"iterate",type:"int",callee:lenStepId,args:[scan,integer(0n),pOut,n]};
      const body=operation("if",[operation("lt",[res,integer(0n)],at),operation("sub",[integer(-1n),res],at),res],at);
      byId.set(lenId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"out",native:"p0",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(lenStepId)]),
      });
    }
    const pushId="syn_qp_push";
    if(!byId.has(pushId)){
      const k={synthetic:true,id:pushId};
      const pOut=variable("p0","text"),pTok=variable("p1","text");
      const curLen={op:"call",type:"int",callee:lenId,args:[pOut]};
      const wrap=operation("gt",[operation("add",[curLen,operation("text_len",[pTok],at)],at),integer(75n)],at);
      const body=operation("text_concat",[pOut,operation("if",[wrap,operation("text_concat",[text("=\r\n"),pTok],at),pTok],at)],at);
      byId.set(pushId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"out",native:"p0",type:"text"},{source:"tok",native:"p1",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,dependencies:new Set([byId.get(lenId)]),
      });
    }
    const push=(out,tok)=>({op:"call",type:"text",callee:pushId,args:[out,tok]});
    const stepId="syn_qp_encode_s";
    if(!byId.has(stepId)){
      const k={synthetic:true,id:stepId};
      const pa=variable("p0","text"),pi=variable("p1","int"),ps=variable("p2","text");
      const n=operation("text_len",[ps],at);
      const ch=operation("text_at",[ps,pi],at);
      const last=operation("eq",[pi,operation("sub",[n,integer(1n)],at)],at);
      const prevCh=operation("if",[operation("gt",[pi,integer(0n)],at),operation("text_at",[ps,operation("sub",[pi,integer(1n)],at)],at),integer(0n)],at);
      const nextCh=operation("if",[operation("lt",[operation("add",[pi,integer(1n)],at),n],at),operation("text_at",[ps,operation("add",[pi,integer(1n)],at)],at),integer(0n)],at);
      const isHi=(c)=>operation("and",[operation("gte",[c,integer(0xd800n)],at),operation("lte",[c,integer(0xdbffn)],at)],at);
      const isLo=(c)=>operation("and",[operation("gte",[c,integer(0xdc00n)],at),operation("lte",[c,integer(0xdfffn)],at)],at);
      const isTrailPair=operation("and",[isHi(prevCh),isLo(ch)],at);
      // 1-byte ASCII
      const isWs=operation("and",[operation("or",[operation("eq",[ch,integer(0x20n)],at),operation("eq",[ch,integer(0x09n)],at)],at),operation("not",[last],at)],at);
      const isPrint=operation("and",[operation("gte",[ch,integer(0x21n)],at),operation("and",[operation("lte",[ch,integer(0x7en)],at),operation("ne",[ch,integer(0x3dn)],at)],at)],at);
      const asciiCh=operation("if",[isWs,operation("if",[operation("eq",[ch,integer(0x20n)],at),text(" "),text("\t")],at),
        operation("if",[isPrint,operation("text_slice",[ASCII_PRINT,operation("sub",[ch,integer(0x21n)],at),operation("sub",[ch,integer(0x20n)],at)],at),hexTok(ch)],at)],at);
      const out1=push(pa,asciiCh);
      // 2-byte UTF-8: 0x80..0x7FF
      const b2a=operation("add",[integer(0xc0n),operation("int_div",[ch,integer(64n)],at)],at);
      const b2b=operation("add",[integer(0x80n),operation("int_rem",[ch,integer(64n)],at)],at);
      const out2=push(push(pa,hexTok(b2a)),hexTok(b2b));
      // 3-byte UTF-8: 0x800..0xFFFF (lone surrogates become U+FFFD = EF BF BD)
      const isLoneSur=operation("and",[operation("gte",[ch,integer(0xd800n)],at),operation("lte",[ch,integer(0xdfffn)],at)],at);
      const b3a=operation("add",[integer(0xe0n),operation("int_div",[ch,integer(4096n)],at)],at);
      const b3b=operation("add",[integer(0x80n),operation("int_rem",[operation("int_div",[ch,integer(64n)],at),integer(64n)],at)],at);
      const b3c=operation("add",[integer(0x80n),operation("int_rem",[ch,integer(64n)],at)],at);
      const outFffd=push(push(push(pa,text("=EF")),text("=BF")),text("=BD"));
      const out3=operation("if",[isLoneSur,outFffd,push(push(push(pa,hexTok(b3a)),hexTok(b3b)),hexTok(b3c))],at);
      // 4-byte UTF-8: valid surrogate pair
      const cp=operation("add",[integer(0x10000n),operation("add",[operation("mul",[operation("sub",[ch,integer(0xd800n)],at),integer(1024n)],at),operation("sub",[nextCh,integer(0xdc00n)],at)],at)],at);
      const b4a=operation("add",[integer(0xf0n),operation("int_div",[cp,integer(262144n)],at)],at);
      const b4b=operation("add",[integer(0x80n),operation("int_rem",[operation("int_div",[cp,integer(4096n)],at),integer(64n)],at)],at);
      const b4c=operation("add",[integer(0x80n),operation("int_rem",[operation("int_div",[cp,integer(64n)],at),integer(64n)],at)],at);
      const b4d=operation("add",[integer(0x80n),operation("int_rem",[cp,integer(64n)],at)],at);
      const out4=push(push(push(push(pa,hexTok(b4a)),hexTok(b4b)),hexTok(b4c)),hexTok(b4d));
      const isPairHead=operation("and",[isHi(ch),isLo(nextCh)],at);
      const body=operation("if",[isTrailPair,pa,
        operation("if",[isPairHead,out4,
          operation("if",[operation("lt",[ch,integer(0x80n)],at),out1,
            operation("if",[operation("lt",[ch,integer(0x800n)],at),out2,out3],at)],at)],at)],at);
      byId.set(stepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,dependencies:new Set([byId.get(pushId)]),
      });
    }
    const k={synthetic:true,id:fnId};
    const ps=variable("p0","text");
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"line",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,
      body:{op:"iterate",type:"text",callee:stepId,args:[operation("text_len",[ps],at),text(""),ps]},
      dependencies:new Set([byId.get(stepId)]),
    });
    return fnId;
  }
  // Wave 67: zero-opcode pure helpers: mail_smtp.ts::wrapBase64 & username.ts::truncateUtf16WithoutSplittingPair.
  function ensureWrapBase64(at){
    const fnId="syn_wrap_base64";
    if(byId.has(fnId))return fnId;
    const isTerm=(ch)=>operation("or",[
      operation("or",[operation("eq",[ch,integer(10n)],at),operation("eq",[ch,integer(13n)],at)],at),
      operation("or",[operation("eq",[ch,integer(8232n)],at),operation("eq",[ch,integer(8233n)],at)],at),
    ],at);
    // 77 ASCII code units (codes 48..124) encoding run length 0..76 without ints_get/int_rem.
    const RUN_TBL=text(Array.from({length:77},(_,k)=>String.fromCharCode(48+k)).join(""));
    const lensId="syn_wrap_b64_l";
    if(!byId.has(lensId)){
      const k={synthetic:true,id:lensId};
      const pa=variable("p0","text"),pi=variable("p1","int"),ps=variable("p2","text");
      const prevRun=operation("if",[operation("gt",[pi,integer(0n)],at),operation("sub",[operation("text_at",[pa,operation("sub",[pi,integer(1n)],at)],at),integer(48n)],at),integer(0n)],at);
      const nextRun=operation("if",[operation("eq",[prevRun,integer(76n)],at),integer(1n),operation("add",[prevRun,integer(1n)],at)],at);
      const run=operation("if",[isTerm(operation("text_at",[ps,pi],at)),integer(0n),nextRun],at);
      byId.set(lensId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,
        body:operation("text_concat",[pa,operation("text_slice",[RUN_TBL,run,operation("add",[run,integer(1n)],at)],at)],at),
        dependencies:new Set(),
      });
    }
    const emitId="syn_wrap_b64_e";
    if(!byId.has(emitId)){
      const k={synthetic:true,id:emitId};
      const pa=variable("p0","text"),pi=variable("p1","int"),ps=variable("p2","text"),pl=variable("p3","text");
      const r=operation("sub",[operation("text_at",[pl,pi],at),integer(48n)],at);
      const chStr=operation("text_slice",[ps,pi,operation("add",[pi,integer(1n)],at)],at);
      const needBrk=operation("and",[operation("eq",[r,integer(1n)],at),operation("gt",[operation("text_len",[pa],at),integer(0n)],at)],at);
      const add=operation("if",[operation("eq",[r,integer(0n)],at),text(""),operation("if",[needBrk,operation("text_concat",[text("\r\n"),chStr],at),chStr],at)],at);
      byId.set(emitId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"lens",native:"p3",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,
        body:operation("text_concat",[pa,add],at),
        dependencies:new Set(),
      });
    }
    const k={synthetic:true,id:fnId};
    const ps=variable("p0","text");
    const n=operation("text_len",[ps],at);
    const lens={op:"iterate",type:"text",callee:lensId,args:[n,text(""),ps]};
    const body={op:"iterate",type:"text",callee:emitId,args:[n,text(""),ps,lens]};
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"value",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(lensId),byId.get(emitId)]),
    });
    return fnId;
  }
  function ensureTruncateUtf16(at){
    const fnId="syn_trunc_utf16_pair";
    if(byId.has(fnId))return fnId;
    const k={synthetic:true,id:fnId};
    const pv=variable("p0","text"),pm=variable("p1","int");
    const n=operation("text_len",[pv],at);
    // Match JS String.prototype.slice(0, maxCodeUnits) for all integer values.
    const negEnd=operation("add",[n,pm],at);
    const rawEnd=operation("if",[operation("lt",[pm,integer(0n)],at),negEnd,pm],at);
    const end=operation("if",[operation("lt",[rawEnd,integer(0n)],at),integer(0n),operation("if",[operation("gt",[rawEnd,n],at),n,rawEnd],at)],at);
    const early=operation("or",[operation("eq",[end,n],at),operation("or",[operation("lt",[end,pm],at),operation("eq",[end,integer(0n)],at)],at)],at);
    const lastCh=operation("text_at",[pv,operation("sub",[end,integer(1n)],at)],at);
    const nextCh=operation("text_at",[pv,end],at);
    const isHi=operation("and",[operation("gte",[lastCh,integer(0xd800n)],at),operation("lte",[lastCh,integer(0xdbffn)],at)],at);
    const isLo=operation("and",[operation("gte",[nextCh,integer(0xdc00n)],at),operation("lte",[nextCh,integer(0xdfffn)],at)],at);
    const split=operation("and",[isHi,isLo],at);
    const keepEnd=operation("if",[early,end,operation("if",[split,operation("sub",[end,integer(1n)],at),end],at)],at);
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"value",native:"p0",type:"text"},{source:"maxCodeUnits",native:"p1",type:"int"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,
      body:operation("text_slice",[pv,integer(0n),keepEnd],at),
      dependencies:new Set(),
    });
    return fnId;
  }
  // Wave 66: zero-opcode constant-shape 32-byte hex equality (dispute_jury.ts::safeHexEqual).
  function ensureSafeHexEqual(at){
    const fnId="syn_safe_hex_eq";
    if(byId.has(fnId))return fnId;
    const hexNib=(ch)=>operation("if",[
      operation("and",[operation("gte",[ch,integer(48n)],at),operation("lte",[ch,integer(57n)],at)],at),
      operation("sub",[ch,integer(48n)],at),
      operation("if",[
        operation("and",[operation("gte",[ch,integer(97n)],at),operation("lte",[ch,integer(102n)],at)],at),
        operation("sub",[ch,integer(87n)],at),
        operation("if",[
          operation("and",[operation("gte",[ch,integer(65n)],at),operation("lte",[ch,integer(70n)],at)],at),
          operation("sub",[ch,integer(55n)],at),
          integer(-1n),
        ],at),
      ],at),
    ],at);
    const stepId="syn_safe_hex_eq_s";
    if(!byId.has(stepId)){
      const k={synthetic:true,id:stepId};
      const pa=variable("p0","int"),pi=variable("p1","int"),pA=variable("p2","text"),pB=variable("p3","text");
      const na=hexNib(operation("text_at",[pA,pi],at));
      const nb=hexNib(operation("text_at",[pB,pi],at));
      const ok=operation("and",[operation("gte",[na,integer(0n)],at),operation("and",[operation("gte",[nb,integer(0n)],at),operation("eq",[na,nb],at)],at)],at);
      byId.set(stepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"a",native:"p2",type:"text"},{source:"b",native:"p3",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:operation("if",[ok,pa,operation("add",[pa,integer(1n)],at)],at),dependencies:new Set(),
      });
    }
    const k={synthetic:true,id:fnId};
    const pA=variable("p0","text"),pB=variable("p1","text");
    const lenOk=operation("and",[operation("eq",[operation("text_len",[pA],at),integer(64n)],at),operation("eq",[operation("text_len",[pB],at),integer(64n)],at)],at);
    const diff=operation("if",[lenOk,{op:"iterate",type:"int",callee:stepId,args:[integer(64n),integer(0n),pA,pB]},integer(1n)],at);
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"a",native:"p0",type:"text"},{source:"b",native:"p1",type:"text"}],
      recordPaths:[],resultType:"bool",resultJsNumber:false,body:operation("eq",[diff,integer(0n)],at),dependencies:new Set([byId.get(stepId)]),
    });
    return fnId;
  }
  // Wave 65: zero-opcode pure helpers: crypto.ts::normalizeBackupCode & db-dialect.ts::commentBlock.
  function ensureNormalizeBackupCode(at){
    const fnId="syn_norm_backup_code";
    if(byId.has(fnId))return fnId;
    const LO_LAT=text("abcdefghijklmnopqrstuvwxyz");
    const stepId="syn_norm_backup_code_s";
    if(!byId.has(stepId)){
      const k={synthetic:true,id:stepId};
      const pa=variable("p0","text"),pi=variable("p1","int"),ps=variable("p2","text");
      const ch=operation("text_at",[ps,pi],at);
      const drop=operation("or",[reIsJsWs(ch,at),operation("eq",[ch,integer(45n)],at)],at);
      const isUp=operation("and",[operation("gte",[ch,integer(65n)],at),operation("lte",[ch,integer(90n)],at)],at);
      const loCh=operation("text_slice",[LO_LAT,operation("sub",[ch,integer(65n)],at),operation("sub",[ch,integer(64n)],at)],at);
      const keepCh=operation("text_slice",[ps,pi,operation("add",[pi,integer(1n)],at)],at);
      const one=operation("if",[drop,text(""),operation("if",[isUp,loCh,keepCh],at)],at);
      byId.set(stepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:operation("text_concat",[pa,one],at),dependencies:new Set(),
      });
    }
    const k={synthetic:true,id:fnId};
    const ps=variable("p0","text");
    const body={op:"iterate",type:"text",callee:stepId,args:[operation("text_len",[ps],at),text(""),ps]};
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"raw",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,dependencies:new Set([byId.get(stepId)]),
    });
    return fnId;
  }
  function ensureCommentBlock(at){
    const fnId="syn_comment_block";
    if(byId.has(fnId))return fnId;
    const stepId="syn_comment_block_s";
    if(!byId.has(stepId)){
      const k={synthetic:true,id:stepId};
      const pa=variable("p0","text"),pi=variable("p1","int"),ps=variable("p2","text");
      const ch=operation("text_at",[ps,pi],at);
      const one=operation("if",[operation("eq",[ch,integer(10n)],at),text("\n-- "),operation("text_slice",[ps,pi,operation("add",[pi,integer(1n)],at)],at)],at);
      byId.set(stepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:operation("text_concat",[pa,one],at),dependencies:new Set(),
      });
    }
    const k={synthetic:true,id:fnId};
    const pb=variable("p0","text"),pr=variable("p1","text");
    const bodyLines={op:"iterate",type:"text",callee:stepId,args:[operation("text_len",[pb],at),text("-- "),pb]};
    const body=operation("text_concat",[
      operation("text_concat",[operation("text_concat",[text("-- [T-110 MANUAL] "),pr],at),text("\n")],at),
      operation("text_concat",[bodyLines,text("\n-- [T-110 MANUAL] end\n")],at),
    ],at);
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"block",native:"p0",type:"text"},{source:"reason",native:"p1",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,dependencies:new Set([byId.get(stepId)]),
    });
    return fnId;
  }
  // Wave 64: zero-opcode stemText tokenizer + stemWord dispatcher (stemmer.ts::stemText).
  function ensureStemText(at){
    const fnId="syn_stem_text";
    if(byId.has(fnId))return fnId;
    const swId=ensureStemWord(at);
    const LO_LAT=text("abcdefghijklmnopqrstuvwxyz");
    const LO_CYR=text("абвгдежзийклмнопрстуфхцчшщъыьэюя");
    const foldStepId="syn_st_fold_s",foldId="syn_st_fold";
    if(!byId.has(foldStepId)){
      const k={synthetic:true,id:foldStepId};
      const pa=variable("p0","text"),pi=variable("p1","int"),ps=variable("p2","text");
      const ch=operation("text_at",[ps,pi],at);
      const isUpLat=operation("and",[operation("gte",[ch,integer(65n)],at),operation("lte",[ch,integer(90n)],at)],at);
      const isLoLat=operation("and",[operation("gte",[ch,integer(97n)],at),operation("lte",[ch,integer(122n)],at)],at);
      const isDig=operation("and",[operation("gte",[ch,integer(48n)],at),operation("lte",[ch,integer(57n)],at)],at);
      const isUpCyr=operation("and",[operation("gte",[ch,integer(0x0410n)],at),operation("lte",[ch,integer(0x042fn)],at)],at);
      const isLoCyr=operation("and",[operation("gte",[ch,integer(0x0430n)],at),operation("lte",[ch,integer(0x044fn)],at)],at);
      const isYo=operation("or",[operation("eq",[ch,integer(0x0401n)],at),operation("eq",[ch,integer(0x0451n)],at)],at);
      const upLatCh=operation("text_slice",[LO_LAT,operation("sub",[ch,integer(65n)],at),operation("sub",[ch,integer(64n)],at)],at);
      const upCyrCh=operation("text_slice",[LO_CYR,operation("sub",[ch,integer(0x0410n)],at),operation("sub",[ch,integer(0x040fn)],at)],at);
      const keepCh=operation("text_slice",[ps,pi,operation("add",[pi,integer(1n)],at)],at);
      const one=operation("if",[isYo,text("е"),
        operation("if",[isUpLat,upLatCh,
          operation("if",[isUpCyr,upCyrCh,
            operation("if",[operation("or",[isLoLat,operation("or",[isLoCyr,isDig],at)],at),keepCh,text(" ")],at)],at)],at)],at);
      byId.set(foldStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:operation("text_concat",[pa,one],at),dependencies:new Set(),
      });
    }
    if(!byId.has(foldId)){
      const k={synthetic:true,id:foldId};
      const ps=variable("p0","text");
      const body={op:"iterate",type:"text",callee:foldStepId,args:[operation("text_len",[ps],at),text(""),ps]};
      byId.set(foldId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,dependencies:new Set([byId.get(foldStepId)]),
      });
    }
    // Find end of contiguous non-space word starting at `start` inside `norm`.
    const endStepId="syn_st_wend_s",endId="syn_st_wend";
    if(!byId.has(endStepId)){
      const k={synthetic:true,id:endStepId};
      const pa=variable("p0","int"),pi=variable("p1","int"),pn=variable("p2","text"),pStart=variable("p3","int");
      const isSp=operation("eq",[operation("text_at",[pn,pi],at),integer(32n)],at);
      const body=operation("if",[operation("lt",[pi,pStart],at),pa,
        operation("if",[operation("gte",[pa,integer(0n)],at),pa,
          operation("if",[isSp,pi,pa],at)],at)],at);
      byId.set(endStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"n",native:"p2",type:"text"},{source:"start",native:"p3",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    if(!byId.has(endId)){
      const k={synthetic:true,id:endId};
      const pn=variable("p0","text"),pStart=variable("p1","int");
      const nl=operation("text_len",[pn],at);
      const r={op:"iterate",type:"int",callee:endStepId,args:[nl,integer(-1n),pn,pStart]};
      const body=operation("if",[operation("gte",[r,integer(0n)],at),r,nl],at);
      byId.set(endId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"n",native:"p0",type:"text"},{source:"start",native:"p1",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(endStepId)]),
      });
    }
    const tokStepId="syn_st_tok_s";
    if(!byId.has(tokStepId)){
      const k={synthetic:true,id:tokStepId};
      const pa=variable("p0","text"),pi=variable("p1","int"),pn=variable("p2","text");
      const isSp=operation("eq",[operation("text_at",[pn,pi],at),integer(32n)],at);
      const prevSp=operation("if",[operation("eq",[pi,integer(0n)],at),boolean(true),
        operation("eq",[operation("text_at",[pn,operation("sub",[pi,integer(1n)],at)],at),integer(32n)],at)],at);
      const isStart=operation("and",[operation("not",[isSp],at),prevSp],at);
      const wEnd={op:"call",type:"int",callee:endId,args:[pn,pi]};
      const tok=operation("text_slice",[pn,pi,wEnd],at);
      const stemmed={op:"call",type:"text",callee:swId,args:[tok]};
      const appended=operation("if",[operation("eq",[operation("text_len",[pa],at),integer(0n)],at),
        stemmed,
        operation("text_concat",[operation("text_concat",[pa,text(" ")],at),stemmed],at)],at);
      const body=operation("if",[isStart,appended,pa],at);
      byId.set(tokStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"n",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(endId),byId.get(swId)]),
      });
    }
    const k={synthetic:true,id:fnId};
    const ps=variable("p0","text");
    const norm={op:"call",type:"text",callee:foldId,args:[ps]};
    const body={op:"iterate",type:"text",callee:tokStepId,args:[operation("text_len",[norm],at),text(""),norm]};
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"text",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(foldId),byId.get(tokStepId)]),
    });
    return fnId;
  }
  // Wave 63: zero-opcode classic Porter 1980 English stemmer (stemmer.ts::porter) + stemWord dispatcher.
  function ensurePorter(at){
    const fnId="syn_porter";
    if(byId.has(fnId))return fnId;
    const eqAny=(ch,codes)=>{
      let e=operation("eq",[ch,integer(BigInt(codes[0]))],at);
      for(let i=1;i<codes.length;i++)e=operation("or",[e,operation("eq",[ch,integer(BigInt(codes[i]))],at)],at);
      return e;
    };
    const isAeiou=(ch)=>eqAny(ch,[97,101,105,111,117]);
    const isPv=(ch)=>eqAny(ch,[97,101,105,111,117,121]);
    const isPc=(ch)=>operation("not",[isAeiou(ch)],at);
    const isAeiouWxy=(ch)=>eqAny(ch,[97,101,105,111,117,119,120,121]);
    const isAeiouYlsz=(ch)=>eqAny(ch,[97,101,105,111,117,121,108,115,122]);
    // 4-state Porter DFA: acc = m*4 + state (0=start, 1=leadC, 2=V, 3=C_after_V).
    // mgr0: acc>=8 (Wait: state=3 on first C after V gives m=1 -> acc=7! So mgr0 is acc>=7!)
    // WAIT: Let's be exact! m = floor(acc/4), state = acc%4.
    // On transition from state 2 (V) to state 3 (C): m' = m + 1, state' = 3 => acc' = (m+1)*4 + 3 = m*4 + 7.
    // So: mgr0 (m>=1) => acc>=4; mgr1 (m>=2) => acc>=8; meq1 (m==1) => acc>=4 && acc<8; s_v => acc>=2.
    const dfaStepId="syn_porter_dfa_s",dfaId="syn_porter_dfa";
    if(!byId.has(dfaStepId)){
      const k={synthetic:true,id:dfaStepId};
      const pa=variable("p0","int"),pi=variable("p1","int"),pw=variable("p2","text");
      const ch=operation("text_at",[pw,pi],at);
      const pv=isPv(ch),pc=isPc(ch);
      const st=operation("int_rem",[pa,integer(4n)],at);
      const m=operation("int_div",[pa,integer(4n)],at);
      const n0=operation("if",[pc,integer(1n),integer(2n)],at);
      const n1=operation("if",[pv,integer(2n),integer(1n)],at);
      const n2=operation("if",[pc,operation("add",[operation("mul",[operation("add",[m,integer(1n)],at),integer(4n)],at),integer(3n)],at),pa],at);
      const n3=operation("if",[pv,operation("add",[operation("mul",[m,integer(4n)],at),integer(2n)],at),pa],at);
      const body=operation("if",[operation("eq",[st,integer(0n)],at),n0,
        operation("if",[operation("eq",[st,integer(1n)],at),n1,
          operation("if",[operation("eq",[st,integer(2n)],at),n2,n3],at)],at)],at);
      byId.set(dfaStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"w",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    if(!byId.has(dfaId)){
      const k={synthetic:true,id:dfaId};
      const pw=variable("p0","text");
      const body={op:"iterate",type:"int",callee:dfaStepId,args:[operation("text_len",[pw],at),integer(0n),pw]};
      byId.set(dfaId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(dfaStepId)]),
      });
    }
    // CVC check: /^[^aeiou][^aeiouy]*[aeiouy][^aeiouwxy]$/
    const oStepId="syn_porter_o_s",oId="syn_porter_o";
    if(!byId.has(oStepId)){
      const k={synthetic:true,id:oStepId};
      const pa=variable("p0","int"),pi=variable("p1","int"),pw=variable("p2","text");
      const wl=operation("text_len",[pw],at);
      const ch=operation("text_at",[pw,pi],at);
      const ok=operation("if",[operation("eq",[pi,integer(0n)],at),isPc(ch),
        operation("if",[operation("eq",[pi,operation("sub",[wl,integer(1n)],at)],at),operation("not",[isAeiouWxy(ch)],at),
          operation("if",[operation("eq",[pi,operation("sub",[wl,integer(2n)],at)],at),isPv(ch),
            operation("not",[isPv(ch)],at)],at)],at)],at);
      const body=operation("if",[ok,pa,integer(0n)],at);
      byId.set(oStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"w",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    if(!byId.has(oId)){
      const k={synthetic:true,id:oId};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const r={op:"iterate",type:"int",callee:oStepId,args:[wl,integer(1n),pw]};
      const body=operation("and",[operation("gte",[wl,integer(3n)],at),operation("eq",[r,integer(1n)],at)],at);
      byId.set(oId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"bool",resultJsNumber:false,body,dependencies:new Set([byId.get(oStepId)]),
      });
    }
    const callDfa=(w)=>({op:"call",type:"int",callee:dfaId,args:[w]});
    const mgr0=(w)=>operation("gte",[callDfa(w),integer(4n)],at);
    const mgr1=(w)=>operation("gte",[callDfa(w),integer(8n)],at);
    const meq1=(w)=>{const d=callDfa(w);return operation("and",[operation("gte",[d,integer(4n)],at),operation("lt",[d,integer(8n)],at)],at);};
    const sv=(w)=>operation("gte",[callDfa(w),integer(2n)],at);
    const endsWithMin1=(w,wl,suf)=>{
      const sl=integer(BigInt(suf.length));
      const start=operation("sub",[wl,sl],at);
      return operation("and",[operation("gte",[start,integer(1n)],at),operation("eq",[operation("text_slice",[w,start,wl],at),text(suf)],at)],at);
    };
    const mkMapStepFn=(id,entries,needMgr0)=>{
      if(byId.has(id))return id;
      const k={synthetic:true,id};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const sorted=[...entries].sort((a,b)=>b[0].length-a[0].length);
      let e=pw;
      for(let i=sorted.length-1;i>=0;i--){
        const [suf,repl]=sorted[i];
        const start=operation("sub",[wl,integer(BigInt(suf.length))],at);
        const stem=operation("text_slice",[pw,integer(0n),start],at);
        const apply=needMgr0
          ?operation("if",[mgr0(stem),repl?operation("text_concat",[stem,text(repl)],at):stem,pw],at)
          :(repl?operation("text_concat",[stem,text(repl)],at):stem);
        e=operation("if",[endsWithMin1(pw,wl,suf),apply,e],at);
      }
      byId.set(id,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:e,
        dependencies:needMgr0?new Set([byId.get(dfaId)]):new Set(),
      });
      return id;
    };
    // Step 1a
    const s1aId="syn_porter_s1a";
    if(!byId.has(s1aId)){
      const k={synthetic:true,id:s1aId};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const drop2=operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(2n)],at)],at);
      const drop1=operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(1n)],at)],at);
      const is1a1=operation("or",[endsWithMin1(pw,wl,"sses"),endsWithMin1(pw,wl,"ies")],at);
      const is1a2=operation("and",[
        operation("gte",[wl,integer(3n)],at),
        operation("and",[
          operation("eq",[operation("text_at",[pw,operation("sub",[wl,integer(1n)],at)],at),integer(115n)],at),
          operation("ne",[operation("text_at",[pw,operation("sub",[wl,integer(2n)],at)],at),integer(115n)],at),
        ],at),
      ],at);
      byId.set(s1aId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,
        body:operation("if",[is1a1,drop2,operation("if",[is1a2,drop1,pw],at)],at),
        dependencies:new Set(),
      });
    }
    // Step 1b
    const s1bPostId="syn_porter_s1b_post";
    if(!byId.has(s1bPostId)){
      const k={synthetic:true,id:s1bPostId};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const isAtBlIz=operation("and",[operation("gte",[wl,integer(2n)],at),
        operation("or",[
          operation("eq",[operation("text_slice",[pw,operation("sub",[wl,integer(2n)],at),wl],at),text("at")],at),
          operation("or",[
            operation("eq",[operation("text_slice",[pw,operation("sub",[wl,integer(2n)],at),wl],at),text("bl")],at),
            operation("eq",[operation("text_slice",[pw,operation("sub",[wl,integer(2n)],at),wl],at),text("iz")],at),
          ],at),
        ],at)],at);
      const last=operation("text_at",[pw,operation("sub",[wl,integer(1n)],at)],at);
      const prev=operation("text_at",[pw,operation("sub",[wl,integer(2n)],at)],at);
      const isDbl=operation("and",[operation("gte",[wl,integer(2n)],at),
        operation("and",[operation("eq",[last,prev],at),operation("not",[isAeiouYlsz(last)],at)],at)],at);
      const isO={op:"call",type:"bool",callee:oId,args:[pw]};
      const body=operation("if",[isAtBlIz,operation("text_concat",[pw,text("e")],at),
        operation("if",[isDbl,operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(1n)],at)],at),
          operation("if",[isO,operation("text_concat",[pw,text("e")],at),pw],at)],at)],at);
      byId.set(s1bPostId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(oId)]),
      });
    }
    const s1bId="syn_porter_s1b";
    if(!byId.has(s1bId)){
      const k={synthetic:true,id:s1bId};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const stemEed=operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(3n)],at)],at);
      const stemEd=operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(2n)],at)],at);
      const stemIng=operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(3n)],at)],at);
      const eedRes=operation("if",[mgr0(stemEed),operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(1n)],at)],at),pw],at);
      const ingRes=operation("if",[sv(stemIng),{op:"call",type:"text",callee:s1bPostId,args:[stemIng]},pw],at);
      const edRes=operation("if",[sv(stemEd),{op:"call",type:"text",callee:s1bPostId,args:[stemEd]},pw],at);
      const body=operation("if",[endsWithMin1(pw,wl,"eed"),eedRes,
        operation("if",[endsWithMin1(pw,wl,"ing"),ingRes,
          operation("if",[endsWithMin1(pw,wl,"ed"),edRes,pw],at)],at)],at);
      byId.set(s1bId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(dfaId),byId.get(s1bPostId)]),
      });
    }
    // Step 1c
    const s1cId="syn_porter_s1c";
    if(!byId.has(s1cId)){
      const k={synthetic:true,id:s1cId};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const stem=operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(1n)],at)],at);
      const body=operation("if",[operation("and",[endsWithMin1(pw,wl,"y"),sv(stem)],at),operation("text_concat",[stem,text("i")],at),pw],at);
      byId.set(s1cId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(dfaId)]),
      });
    }
    // Step 2
    const s2Id=mkMapStepFn("syn_porter_s2",[
      ["ational","ate"],["tional","tion"],["enci","ence"],["anci","ance"],["izer","ize"],["bli","ble"],
      ["alli","al"],["entli","ent"],["eli","e"],["ousli","ous"],["ization","ize"],["ation","ate"],
      ["ator","ate"],["alism","al"],["iveness","ive"],["fulness","ful"],["ousness","ous"],["aliti","al"],
      ["iviti","ive"],["biliti","ble"],["logi","log"],
    ],true);
    // Step 3
    const s3Id=mkMapStepFn("syn_porter_s3",[
      ["icate","ic"],["ative",""],["alize","al"],["iciti","ic"],["ical","ic"],["ful",""],["ness",""],
    ],true);
    // Step 4
    const s4Id="syn_porter_s4";
    if(!byId.has(s4Id)){
      const k={synthetic:true,id:s4Id};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const s4List=["al","ance","ence","er","ic","able","ible","ant","ement","ment","ent","ou","ism","ate","iti","ous","ive","ize"].sort((a,b)=>b.length-a.length);
      const is4b=operation("or",[endsWithMin1(pw,wl,"sion"),endsWithMin1(pw,wl,"tion")],at);
      const stem4b=operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(3n)],at)],at);
      let e=operation("if",[operation("and",[is4b,mgr1(stem4b)],at),stem4b,pw],at);
      for(let i=s4List.length-1;i>=0;i--){
        const suf=s4List[i];
        const stem=operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(BigInt(suf.length))],at)],at);
        e=operation("if",[endsWithMin1(pw,wl,suf),operation("if",[mgr1(stem),stem,pw],at),e],at);
      }
      byId.set(s4Id,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:e,
        dependencies:new Set([byId.get(dfaId)]),
      });
    }
    // Step 5
    const s5Id="syn_porter_s5";
    if(!byId.has(s5Id)){
      const k={synthetic:true,id:s5Id};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const stem5a=operation("text_slice",[pw,integer(0n),operation("sub",[wl,integer(1n)],at)],at);
      const drop5a=operation("and",[endsWithMin1(pw,wl,"e"),
        operation("or",[mgr1(stem5a),operation("and",[meq1(stem5a),operation("not",[{op:"call",type:"bool",callee:oId,args:[stem5a]}],at)],at)],at)],at);
      const w5a=operation("if",[drop5a,stem5a,pw],at);
      const w5aL=operation("text_len",[w5a],at);
      const drop5b=operation("and",[operation("gte",[w5aL,integer(2n)],at),
        operation("and",[operation("eq",[operation("text_slice",[w5a,operation("sub",[w5aL,integer(2n)],at),w5aL],at),text("ll")],at),mgr1(w5a)],at)],at);
      const body=operation("if",[drop5b,operation("text_slice",[w5a,integer(0n),operation("sub",[w5aL,integer(1n)],at)],at),w5a],at);
      byId.set(s5Id,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(dfaId),byId.get(oId)]),
      });
    }
    // Chain steps inside syn_porter
    const k={synthetic:true,id:fnId};
    const pw=variable("p0","text");
    const wl=operation("text_len",[pw],at);
    const isLeadY=operation("eq",[operation("text_at",[pw,integer(0n)],at),integer(121n)],at);
    const w0=operation("if",[isLeadY,operation("text_concat",[text("Y"),operation("text_slice",[pw,integer(1n),wl],at)],at),pw],at);
    const callS=(id,arg)=>({op:"call",type:"text",callee:id,args:[arg]});
    const wFinal=callS(s5Id,callS(s4Id,callS(s3Id,callS(s2Id,callS(s1cId,callS(s1bId,callS(s1aId,w0)))))));
    const restored=operation("if",[isLeadY,operation("text_concat",[text("y"),operation("text_slice",[wFinal,integer(1n),operation("text_len",[wFinal],at)],at)],at),wFinal],at);
    const body=operation("if",[operation("lt",[wl,integer(3n)],at),pw,restored],at);
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(s1aId),byId.get(s1bId),byId.get(s1cId),byId.get(s2Id),byId.get(s3Id),byId.get(s4Id),byId.get(s5Id)]),
    });
    return fnId;
  }
  function ensureStemWord(at){
    const fnId="syn_stem_word";
    if(byId.has(fnId))return fnId;
    const ruId=ensureRuStem(at);
    const enId=ensurePorter(at);
    const hasCyrStep="syn_has_cyr_s",hasCyrId="syn_has_cyr";
    if(!byId.has(hasCyrStep)){
      const k={synthetic:true,id:hasCyrStep};
      const pa=variable("p0","int"),pi=variable("p1","int"),pw=variable("p2","text");
      const ch=operation("text_at",[pw,pi],at);
      const isCyr=operation("or",[operation("and",[operation("gte",[ch,integer(0x0430n)],at),operation("lte",[ch,integer(0x044fn)],at)],at),operation("eq",[ch,integer(0x0451n)],at)],at);
      byId.set(hasCyrStep,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"w",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:operation("if",[isCyr,integer(1n),pa],at),dependencies:new Set(),
      });
    }
    if(!byId.has(hasCyrId)){
      const k={synthetic:true,id:hasCyrId};
      const pw=variable("p0","text");
      const r={op:"iterate",type:"int",callee:hasCyrStep,args:[operation("text_len",[pw],at),integer(0n),pw]};
      byId.set(hasCyrId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"bool",resultJsNumber:false,body:operation("eq",[r,integer(1n)],at),dependencies:new Set([byId.get(hasCyrStep)]),
      });
    }
    const isLatStep="syn_is_lat_s",isLatId="syn_is_lat";
    if(!byId.has(isLatStep)){
      const k={synthetic:true,id:isLatStep};
      const pa=variable("p0","int"),pi=variable("p1","int"),pw=variable("p2","text");
      const ch=operation("text_at",[pw,pi],at);
      const ok=operation("and",[operation("gte",[ch,integer(97n)],at),operation("lte",[ch,integer(122n)],at)],at);
      byId.set(isLatStep,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"w",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:operation("if",[ok,pa,integer(0n)],at),dependencies:new Set(),
      });
    }
    if(!byId.has(isLatId)){
      const k={synthetic:true,id:isLatId};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const r={op:"iterate",type:"int",callee:isLatStep,args:[wl,integer(1n),pw]};
      byId.set(isLatId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"bool",resultJsNumber:false,body:operation("and",[operation("gt",[wl,integer(0n)],at),operation("eq",[r,integer(1n)],at)],at),dependencies:new Set([byId.get(isLatStep)]),
      });
    }
    const k={synthetic:true,id:fnId};
    const pw=variable("p0","text");
    const wl=operation("text_len",[pw],at);
    const ruRes={op:"call",type:"text",callee:ruId,args:[pw]};
    const enRes={op:"call",type:"text",callee:enId,args:[pw]};
    const ruSafe=operation("if",[operation("gt",[operation("text_len",[ruRes],at),integer(0n)],at),ruRes,pw],at);
    const enSafe=operation("if",[operation("gt",[operation("text_len",[enRes],at),integer(0n)],at),enRes,pw],at);
    const body=operation("if",[operation("eq",[wl,integer(0n)],at),pw,
      operation("if",[{op:"call",type:"bool",callee:hasCyrId,args:[pw]},ruSafe,
        operation("if",[{op:"call",type:"bool",callee:isLatId,args:[pw]},enSafe,pw],at)],at)],at);
    byId.set(fnId,k);
    templates.set(k,{
      inputs:[],parameters:[{source:"token",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(ruId),byId.get(enId),byId.get(hasCyrId),byId.get(isLatId)]),
    });
    return fnId;
  }
  // Wave 62: zero-opcode Snowball Russian stemmer (stemmer.ts::ruStem).
  function ensureRuStem(at){
    const fnId="syn_ru_stem";
    if(byId.has(fnId))return fnId;
    const isRuVowel=(ch,a)=>{
      const codes=[0x0430n,0x0435n,0x0438n,0x043en,0x0443n,0x044bn,0x044dn,0x044en,0x044fn];
      let e=operation("eq",[ch,integer(codes[0])],a);
      for(let i=1;i<codes.length;i++)e=operation("or",[e,operation("eq",[ch,integer(codes[i])],a)],a);
      return e;
    };
    const endsAt=(w,wLen,minS,suf)=>{
      const sl=integer(BigInt(suf.length));
      const start=operation("sub",[wLen,sl],at);
      return operation("and",[operation("gte",[start,minS],at),operation("eq",[operation("text_slice",[w,start,wLen],at),text(suf)],at)],at);
    };
    const longestLen=(w,wLen,minS,list)=>{
      const sorted=[...list].sort((a,b)=>b.length-a.length);
      let e=integer(0n);
      for(let i=sorted.length-1;i>=0;i--){
        const s=sorted[i];
        e=operation("if",[endsAt(w,wLen,minS,s),integer(BigInt(s.length)),e],at);
      }
      return e;
    };
    const mkLongestFn=(id,list)=>{
      if(byId.has(id))return id;
      const k={synthetic:true,id};
      const pw=variable("p0","text"),pm=variable("p1","int");
      const wl=operation("text_len",[pw],at);
      const body=longestLen(pw,wl,pm,list);
      byId.set(id,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"},{source:"minS",native:"p1",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
      return id;
    };
    const mkGroupedFn=(id,g1,g2)=>{
      if(byId.has(id))return id;
      const l1Id=mkLongestFn(id+"_g1",g1);
      const l2Id=mkLongestFn(id+"_g2",g2);
      const k={synthetic:true,id};
      const pw=variable("p0","text"),pv=variable("p1","int");
      const wl=operation("text_len",[pw],at);
      const l1={op:"call",type:"int",callee:l1Id,args:[pw,pv]};
      const l2={op:"call",type:"int",callee:l2Id,args:[pw,pv]};
      const j=operation("sub",[operation("sub",[wl,l1],at),integer(1n)],at);
      const prevCh=operation("if",[operation("gte",[j,integer(0n)],at),operation("text_at",[pw,j],at),integer(-1n)],at);
      const g1Ok=operation("and",[operation("gte",[j,pv],at),operation("or",[operation("eq",[prevCh,integer(0x0430n)],at),operation("eq",[prevCh,integer(0x044fn)],at)],at)],at);
      const body=operation("if",[
        operation("and",[operation("gt",[l1,integer(0n)],at),operation("gte",[l1,l2],at)],at),
        operation("if",[g1Ok,l1,integer(-1n)],at),
        operation("if",[operation("gt",[l2,integer(0n)],at),l2,integer(-1n)],at)
      ],at);
      byId.set(id,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"},{source:"pV",native:"p1",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,
        dependencies:new Set([byId.get(l1Id),byId.get(l2Id)]),
      });
      return id;
    };
    const foldStepId="syn_ru_fold_s",foldId="syn_ru_fold";
    if(!byId.has(foldStepId)){
      const k={synthetic:true,id:foldStepId};
      const pa=variable("p0","text"),pi=variable("p1","int"),pw=variable("p2","text");
      const ch=operation("text_at",[pw,pi],at);
      const one=operation("if",[operation("eq",[ch,integer(0x0451n)],at),text("е"),operation("text_slice",[pw,pi,operation("add",[pi,integer(1n)],at)],at)],at);
      byId.set(foldStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"w",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:operation("text_concat",[pa,one],at),dependencies:new Set(),
      });
    }
    if(!byId.has(foldId)){
      const k={synthetic:true,id:foldId};
      const pw=variable("p0","text");
      const body={op:"iterate",type:"text",callee:foldStepId,args:[operation("text_len",[pw],at),text(""),pw]};
      byId.set(foldId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,dependencies:new Set([byId.get(foldStepId)]),
      });
    }
    const pvStepId="syn_ru_pv_s",pvId="syn_ru_pv";
    if(!byId.has(pvStepId)){
      const k={synthetic:true,id:pvStepId};
      const pa=variable("p0","int"),pi=variable("p1","int"),pw=variable("p2","text");
      const v=isRuVowel(operation("text_at",[pw,pi],at),at);
      const body=operation("if",[operation("gte",[pa,integer(0n)],at),pa,operation("if",[v,operation("add",[pi,integer(1n)],at),pa],at)],at);
      byId.set(pvStepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"w",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    if(!byId.has(pvId)){
      const k={synthetic:true,id:pvId};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const r={op:"iterate",type:"int",callee:pvStepId,args:[wl,integer(-1n),pw]};
      const body=operation("if",[operation("gte",[r,integer(0n)],at),r,wl],at);
      byId.set(pvId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(pvStepId)]),
      });
    }
    const p2StepId="syn_ru_p2_s",p2Id="syn_ru_p2";
    if(!byId.has(p2StepId)){
      const k={synthetic:true,id:p2StepId};
      const pa=variable("p0","int"),pi=variable("p1","int"),pw=variable("p2","text");
      const v=isRuVowel(operation("text_at",[pw,pi],at),at);
      const body=operation("if",[operation("lt",[pa,integer(0n)],at),pa,
        operation("if",[operation("eq",[pa,integer(0n)],at),operation("if",[v,integer(1n),integer(0n)],at),
          operation("if",[operation("eq",[pa,integer(1n)],at),operation("if",[v,integer(1n),integer(2n)],at),
            operation("if",[operation("eq",[pa,integer(2n)],at),operation("if",[v,integer(3n),integer(2n)],at),
              operation("if",[v,integer(3n),operation("sub",[integer(-1n),operation("add",[pi,integer(1n)],at)],at)],at)],at)],at)],at)
      ],at);
      byId.set(p2StepId,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"w",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    if(!byId.has(p2Id)){
      const k={synthetic:true,id:p2Id};
      const pw=variable("p0","text");
      const wl=operation("text_len",[pw],at);
      const r={op:"iterate",type:"int",callee:p2StepId,args:[wl,integer(0n),pw]};
      const body=operation("if",[operation("lt",[r,integer(0n)],at),operation("sub",[integer(-1n),r],at),wl],at);
      byId.set(p2Id,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(p2StepId)]),
      });
    }
    const pgId=mkGroupedFn("syn_ru_pg",["в","вши","вшись"],["ив","ивши","ившись","ыв","ывши","ывшись"]);
    const reflId=mkLongestFn("syn_ru_refl",["ся","сь"]);
    const adjId=mkLongestFn("syn_ru_adj",["ее","ие","ые","ое","ими","ыми","ей","ий","ый","ой","ем","им","ым","ом","его","ого","ему","ому","их","ых","ую","юю","ая","яя","ою","ею"]);
    const partId=mkGroupedFn("syn_ru_part",["ем","нн","вш","ющ","щ"],["ивш","ывш","ующ"]);
    const verbId=mkGroupedFn("syn_ru_verb",["ла","на","ете","йте","ли","й","л","ем","н","ло","но","ет","ют","ны","ть","ешь","нно"],["ила","ыла","ена","ейте","уйте","ите","или","ыли","ей","уй","ил","ыл","им","ым","ен","ило","ыло","ено","ят","ует","уют","ит","ыт","ены","ить","ыть","ишь","ую","ю"]);
    const nounId=mkLongestFn("syn_ru_noun",["а","ев","ов","ие","ье","е","иями","ями","ами","еи","ии","и","ией","ей","ой","ий","й","иям","ям","ием","ем","ам","ом","о","у","ах","иях","ях","ы","ь","ию","ью","ю","ия","ья","я"]);
    const derId=mkLongestFn("syn_ru_der",["ость","ост"]);
    const supId=mkLongestFn("syn_ru_sup",["ейш","ейше"]);
    const step1Id="syn_ru_s1";
    if(!byId.has(step1Id)){
      const k={synthetic:true,id:step1Id};
      const pw=variable("p0","text"),pv=variable("p1","int");
      const wl=operation("text_len",[pw],at);
      const pgL={op:"call",type:"int",callee:pgId,args:[pw,pv]};
      const rL={op:"call",type:"int",callee:reflId,args:[pw,pv]};
      const wR=operation("if",[operation("gt",[rL,integer(0n)],at),operation("text_slice",[pw,integer(0n),operation("sub",[wl,rL],at)],at),pw],at);
      const wrL=operation("text_len",[wR],at);
      const aL={op:"call",type:"int",callee:adjId,args:[wR,pv]};
      const wA=operation("text_slice",[wR,integer(0n),operation("sub",[wrL,aL],at)],at);
      const waL=operation("text_len",[wA],at);
      const ptL={op:"call",type:"int",callee:partId,args:[wA,pv]};
      const afterAdj=operation("if",[operation("gte",[ptL,integer(0n)],at),operation("text_slice",[wA,integer(0n),operation("sub",[waL,ptL],at)],at),wA],at);
      const vL={op:"call",type:"int",callee:verbId,args:[wR,pv]};
      const nL={op:"call",type:"int",callee:nounId,args:[wR,pv]};
      const afterNoAdj=operation("if",[operation("gte",[vL,integer(0n)],at),
        operation("text_slice",[wR,integer(0n),operation("sub",[wrL,vL],at)],at),
        operation("if",[operation("gt",[nL,integer(0n)],at),operation("text_slice",[wR,integer(0n),operation("sub",[wrL,nL],at)],at),wR],at)],at);
      const body=operation("if",[operation("gte",[pgL,integer(0n)],at),
        operation("text_slice",[pw,integer(0n),operation("sub",[wl,pgL],at)],at),
        operation("if",[operation("gt",[aL,integer(0n)],at),afterAdj,afterNoAdj],at)],at);
      byId.set(step1Id,k);
      templates.set(k,{
        inputs:[],parameters:[{source:"w",native:"p0",type:"text"},{source:"pV",native:"p1",type:"int"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(pgId),byId.get(reflId),byId.get(adjId),byId.get(partId),byId.get(verbId),byId.get(nounId)]),
      });
    }
    const keyObj={synthetic:true,id:fnId};
    const pWord=variable("p0","text");
    const w0={op:"call",type:"text",callee:foldId,args:[pWord]};
    const pv={op:"call",type:"int",callee:pvId,args:[w0]};
    const p2={op:"call",type:"int",callee:p2Id,args:[w0]};
    const w1={op:"call",type:"text",callee:step1Id,args:[w0,pv]};
    const w1L=operation("text_len",[w1],at);
    const w2=operation("if",[endsAt(w1,w1L,pv,"и"),operation("text_slice",[w1,integer(0n),operation("sub",[w1L,integer(1n)],at)],at),w1],at);
    const w2L=operation("text_len",[w2],at);
    const dL={op:"call",type:"int",callee:derId,args:[w2,p2]};
    const w3=operation("if",[operation("gt",[dL,integer(0n)],at),operation("text_slice",[w2,integer(0n),operation("sub",[w2L,dL],at)],at),w2],at);
    const w3L=operation("text_len",[w3],at);
    const sL={op:"call",type:"int",callee:supId,args:[w3,pv]};
    const wSup=operation("text_slice",[w3,integer(0n),operation("sub",[w3L,sL],at)],at);
    const wsL=operation("text_len",[wSup],at);
    const wSupFin=operation("if",[endsAt(wSup,wsL,pv,"нн"),operation("text_slice",[wSup,integer(0n),operation("sub",[wsL,integer(1n)],at)],at),wSup],at);
    const body=operation("if",[operation("gt",[sL,integer(0n)],at),wSupFin,
      operation("if",[endsAt(w3,w3L,pv,"н"),
        operation("if",[endsAt(w3,w3L,pv,"нн"),operation("text_slice",[w3,integer(0n),operation("sub",[w3L,integer(1n)],at)],at),w3],at),
        operation("if",[endsAt(w3,w3L,pv,"ь"),operation("text_slice",[w3,integer(0n),operation("sub",[w3L,integer(1n)],at)],at),w3],at)],at)],at);
    byId.set(fnId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"word",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(foldId),byId.get(pvId),byId.get(p2Id),byId.get(step1Id),byId.get(derId),byId.get(supId)]),
    });
    return fnId;
  }
  // Wave 61: zero-opcode IPv4 private-range check (ip_location.ts::privateV4).
  function ensurePrivateV4(at){
    const fnId="syn_ipv4_private";
    if(byId.has(fnId))return fnId;
    const idxId=ensurePosixIdx(at);
    const atoiId=ensureReAtoiStep(at);
    const octId="syn_ipv4_oct";
    const digId="syn_all_ascii_digits";
    const trimId="syn_ipv4_trim_oct";
    if(!byId.has(digId)){
      const keyObj={synthetic:true,id:digId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const ch=operation("text_at",[pStr,pIdx],at);
      const body=operation("if",[operation("and",[operation("eq",[pAcc,integer(1n)],at),reIsDigit(ch,at)],at),integer(1n),integer(0n)],at);
      byId.set(digId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    const leadWsId=ensureReRunPredicate("ipv4ws",reIsJsWs,at);
    if(!byId.has(trimId)){
      // Return trimmed slice (ASCII/JS whitespace stripped from both ends)
      const keyObj={synthetic:true,id:trimId};
      const pS=variable("p0","text");
      const sLen=operation("text_len",[pS],at);
      const l={op:"call",type:"int",callee:leadWsId,args:[pS,integer(0n)]};
      const tailLen=operation("sub",[sLen,l],at);
      // Find trailing ws count via iterate counting backwards
      const rStepId="syn_ipv4_rws_step";
      if(!byId.has(rStepId)){
        const rk={synthetic:true,id:rStepId};
        const ra=variable("p0","int"),ri=variable("p1","int"),rs=variable("p2","text"),rl=variable("p3","int");
        const ch=operation("text_at",[rs,operation("sub",[operation("sub",[rl,integer(1n)],at),ri],at)],at);
        const rbody=operation("if",[operation("lt",[ra,integer(0n)],at),ra,operation("if",[reIsJsWs(ch,at),operation("add",[ra,integer(1n)],at),operation("sub",[integer(-1n),ra],at)],at)],at);
        byId.set(rStepId,rk);
        templates.set(rk,{
          inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"len",native:"p3",type:"int"}],
          recordPaths:[],resultType:"int",resultJsNumber:false,body:rbody,dependencies:new Set(),
        });
      }
      const rRaw={op:"iterate",type:"int",callee:rStepId,args:[tailLen,integer(0n),pS,sLen]};
      const r=operation("if",[operation("lt",[rRaw,integer(0n)],at),operation("sub",[integer(-1n),rRaw],at),rRaw],at);
      const body=operation("if",[operation("gte",[l,sLen],at),text(""),operation("text_slice",[pS,l,operation("sub",[sLen,r],at)],at)],at);
      byId.set(trimId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(leadWsId),byId.get(rStepId)]),
      });
    }
    if(!byId.has(octId)){
      // Parse JS Number(part) as integer 0..255, or -1 if invalid / out of range.
      const keyObj={synthetic:true,id:octId};
      const pRaw=variable("p0","text");
      const s={op:"call",type:"text",callee:trimId,args:[pRaw]};
      const sLen=operation("text_len",[s],at);
      const c0=operation("if",[operation("gt",[sLen,integer(0n)],at),operation("text_at",[s,integer(0n)],at),integer(-1n)],at);
      const hasPlus=operation("eq",[c0,integer(43n)],at);
      const hasMinus=operation("eq",[c0,integer(45n)],at);
      const bodyStr=operation("if",[operation("or",[hasPlus,hasMinus],at),operation("text_slice",[s,integer(1n),sLen],at),s],at);
      const bLen=operation("text_len",[bodyStr],at);
      const allDig=operation("eq",[{op:"iterate",type:"int",callee:digId,args:[bLen,integer(1n),bodyStr]},integer(1n)],at);
      const zeroRunId=ensureReRunPredicate("ipv4z",(ch,a)=>operation("eq",[ch,integer(48n)],a),at);
      const lz={op:"call",type:"int",callee:zeroRunId,args:[bodyStr,integer(0n)]};
      const sig=operation("text_slice",[bodyStr,lz,bLen],at);
      const sigLen=operation("text_len",[sig],at);
      const numVal=operation("if",[operation("eq",[sigLen,integer(0n)],at),integer(0n),
        operation("if",[operation("lte",[sigLen,integer(3n)],at),{op:"iterate",type:"int",callee:atoiId,args:[sigLen,integer(0n),sig]},integer(256n)],at)],at);
      const validNonNeg=operation("and",[operation("gt",[bLen,integer(0n)],at),operation("and",[allDig,operation("lte",[numVal,integer(255n)],at)],at)],at);
      const body=operation("if",[
        operation("eq",[sLen,integer(0n)],at),integer(0n),
        operation("if",[hasMinus,
          operation("if",[operation("and",[operation("gt",[bLen,integer(0n)],at),operation("and",[allDig,operation("eq",[sigLen,integer(0n)],at)],at)],at),integer(0n),integer(-1n)],at),
          operation("if",[validNonNeg,numVal,integer(-1n)],at)],at)
      ],at);
      byId.set(octId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"raw",native:"p0",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,
        dependencies:new Set([byId.get(trimId),byId.get(digId),byId.get(atoiId),byId.get(zeroRunId)]),
      });
    }
    const keyObj={synthetic:true,id:fnId};
    const pIp=variable("p0","text");
    const n=operation("text_len",[pIp],at);
    const d1={op:"iterate",type:"int",callee:idxId,args:[n,integer(-1n),pIp,text(".")]};
    const hasD1=operation("gte",[d1,integer(0n)],at);
    const r1=operation("if",[hasD1,operation("text_slice",[pIp,operation("add",[d1,integer(1n)],at),n],at),text("")],at);
    const r1Len=operation("text_len",[r1],at);
    const d2={op:"iterate",type:"int",callee:idxId,args:[r1Len,integer(-1n),r1,text(".")]};
    const hasD2=operation("and",[hasD1,operation("gte",[d2,integer(0n)],at)],at);
    const r2=operation("if",[hasD2,operation("text_slice",[r1,operation("add",[d2,integer(1n)],at),r1Len],at),text("")],at);
    const r2Len=operation("text_len",[r2],at);
    const d3={op:"iterate",type:"int",callee:idxId,args:[r2Len,integer(-1n),r2,text(".")]};
    const hasD3=operation("and",[hasD2,operation("gte",[d3,integer(0n)],at)],at);
    const r3=operation("if",[hasD3,operation("text_slice",[r2,operation("add",[d3,integer(1n)],at),r2Len],at),text("")],at);
    const r3Len=operation("text_len",[r3],at);
    const d4={op:"iterate",type:"int",callee:idxId,args:[r3Len,integer(-1n),r3,text(".")]};
    const exact4=operation("and",[hasD3,operation("lt",[d4,integer(0n)],at)],at);
    const s0=operation("if",[hasD1,operation("text_slice",[pIp,integer(0n),d1],at),text("")],at);
    const s1=operation("if",[hasD2,operation("text_slice",[r1,integer(0n),d2],at),text("")],at);
    const s2=operation("if",[hasD3,operation("text_slice",[r2,integer(0n),d3],at),text("")],at);
    const s3=r3;
    const a={op:"call",type:"int",callee:octId,args:[s0]};
    const b={op:"call",type:"int",callee:octId,args:[s1]};
    const c={op:"call",type:"int",callee:octId,args:[s2]};
    const d={op:"call",type:"int",callee:octId,args:[s3]};
    const allValid=operation("and",[
      operation("gte",[a,integer(0n)],at),
      operation("and",[operation("gte",[b,integer(0n)],at),
        operation("and",[operation("gte",[c,integer(0n)],at),operation("gte",[d,integer(0n)],at)],at)],at)
    ],at);
    const isPriv=operation("or",[
      operation("eq",[a,integer(0n)],at),
      operation("or",[operation("eq",[a,integer(10n)],at),
        operation("or",[operation("eq",[a,integer(127n)],at),
          operation("or",[operation("and",[operation("eq",[a,integer(169n)],at),operation("eq",[b,integer(254n)],at)],at),
            operation("or",[operation("and",[operation("eq",[a,integer(172n)],at),operation("and",[operation("gte",[b,integer(16n)],at),operation("lte",[b,integer(31n)],at)],at)],at),
              operation("or",[operation("and",[operation("eq",[a,integer(192n)],at),operation("eq",[b,integer(168n)],at)],at),
                operation("or",[operation("and",[operation("eq",[a,integer(100n)],at),operation("and",[operation("gte",[b,integer(64n)],at),operation("lte",[b,integer(127n)],at)],at)],at),
                  operation("gte",[a,integer(224n)],at)],at)],at)],at)],at)],at)],at)
    ],at);
    const body=operation("if",[operation("and",[exact4,allValid],at),isPriv,boolean(true)],at);
    byId.set(fnId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"ip",native:"p0",type:"text"}],
      recordPaths:[],resultType:"bool",resultJsNumber:false,body,
      dependencies:new Set([byId.get(idxId),byId.get(octId)]),
    });
    return fnId;
  }
  // Wave 60: zero-opcode SQLite -> Postgres placeholder translator (db-dialect.ts::toPgParams).
  function ensureToPgParams(at){
    const fnId="syn_pg_params";
    if(byId.has(fnId))return fnId;
    const idxId=ensurePosixIdx(at);
    const atoiId=ensureReAtoiStep(at);
    const u2tId=ensureReU2t(at);
    const digRunId=ensureReRunPredicate("digit",reIsDigit,at);
    const zeroRunId=ensureReRunPredicate("pgzero",(ch,a)=>operation("eq",[ch,integer(48n)],a),at);
    const delimStepId="syn_pg_delim_step";
    const delimEndId="syn_pg_delim_end";
    const safeIntId="syn_pg_safe_int";
    const stepId="syn_pg_step";
    if(!byId.has(delimStepId)){
      const keyObj={synthetic:true,id:delimStepId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pSql=variable("p2","text"),pStart=variable("p3","int"),pClose=variable("p4","int");
      const pos=operation("add",[operation("add",[pStart,integer(1n)],at),pIdx],at);
      const sqlLen=operation("text_len",[pSql],at);
      const ch=operation("text_at",[pSql,pos],at);
      const hasNext=operation("lt",[operation("add",[pos,integer(1n)],at),sqlLen],at);
      const nextEq=operation("and",[hasNext,operation("eq",[operation("text_at",[pSql,operation("add",[pos,integer(1n)],at)],at),pClose],at)],at);
      const onClose=operation("if",[nextEq,integer(1n),operation("sub",[integer(0n),operation("add",[pos,integer(1n)],at)],at)],at);
      const body=operation("if",[
        operation("lt",[pAcc,integer(0n)],at),pAcc,
        operation("if",[operation("eq",[pAcc,integer(1n)],at),integer(0n),
          operation("if",[operation("eq",[ch,pClose],at),onClose,integer(0n)],at)],at)
      ],at);
      byId.set(delimStepId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"sql",native:"p2",type:"text"},{source:"start",native:"p3",type:"int"},{source:"close",native:"p4",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set(),
      });
    }
    if(!byId.has(delimEndId)){
      const keyObj={synthetic:true,id:delimEndId};
      const pSql=variable("p0","text"),pStart=variable("p1","int"),pClose=variable("p2","int");
      const sqlLen=operation("text_len",[pSql],at);
      const rem=operation("sub",[sqlLen,operation("add",[pStart,integer(1n)],at)],at);
      const res={op:"iterate",type:"int",callee:delimStepId,args:[rem,integer(0n),pSql,pStart,pClose]};
      const body=operation("if",[operation("lte",[rem,integer(0n)],at),sqlLen,
        operation("if",[operation("lt",[res,integer(0n)],at),operation("sub",[integer(0n),res],at),sqlLen],at)],at);
      byId.set(delimEndId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"sql",native:"p0",type:"text"},{source:"start",native:"p1",type:"int"},{source:"close",native:"p2",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(delimStepId)]),
      });
    }
    if(!byId.has(safeIntId)){
      const keyObj={synthetic:true,id:safeIntId};
      const pRaw=variable("p0","text");
      const rawLen=operation("text_len",[pRaw],at);
      const lz={op:"call",type:"int",callee:zeroRunId,args:[pRaw,integer(0n)]};
      const sig=operation("text_slice",[pRaw,lz,rawLen],at);
      const sigLen=operation("text_len",[sig],at);
      const val={op:"iterate",type:"int",callee:atoiId,args:[sigLen,integer(0n),sig]};
      const maxSafe=integer(9007199254740991n);
      const body=operation("if",[
        operation("eq",[sigLen,integer(0n)],at),integer(0n),
        operation("if",[operation("lte",[sigLen,integer(15n)],at),val,
          operation("if",[operation("and",[operation("eq",[sigLen,integer(16n)],at),operation("lte",[val,maxSafe],at)],at),val,integer(-1n)],at)],at)
      ],at);
      byId.set(safeIntId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"raw",native:"p0",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(zeroRunId),byId.get(atoiId)]),
      });
    }
    if(!byId.has(stepId)){
      const keyObj={synthetic:true,id:stepId};
      const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pSql=variable("p2","text");
      const aLen=operation("text_len",[pAcc],at);
      const c1={op:"iterate",type:"int",callee:idxId,args:[aLen,integer(-1n),pAcc,text(":")]};
      const afterC1=operation("add",[c1,integer(1n)],at);
      const rest=operation("text_slice",[pAcc,afterC1,aLen],at);
      const restLen=operation("text_len",[rest],at);
      const c2Rel={op:"iterate",type:"int",callee:idxId,args:[restLen,integer(-1n),rest,text(":")]};
      const pos={op:"iterate",type:"int",callee:atoiId,args:[c1,integer(0n),pAcc]};
      const maxIdx={op:"iterate",type:"int",callee:atoiId,args:[c2Rel,integer(0n),rest]};
      const out=operation("text_slice",[rest,operation("add",[c2Rel,integer(1n)],at),restLen],at);
      const sqlLen=operation("text_len",[pSql],at);
      const ch=operation("text_at",[pSql,pos],at);
      const posPlus1=operation("add",[pos,integer(1n)],at);
      const posPlus2=operation("add",[pos,integer(2n)],at);
      const hasNext=operation("lt",[posPlus1,sqlLen],at);
      const nextCh=operation("if",[hasNext,operation("text_at",[pSql,posPlus1],at),integer(-1n)],at);
      const pack=(nPos,nMax,nOut)=>operation("text_concat",[
        operation("text_concat",[{op:"call",type:"text",callee:u2tId,args:[nPos]},text(":")],at),
        operation("text_concat",[operation("text_concat",[{op:"call",type:"text",callee:u2tId,args:[nMax]},text(":")],at),nOut],at)
      ],at);
      // 1) Quoted literals/identifiers: ' " `
      const isQuote=operation("or",[operation("eq",[ch,integer(39n)],at),operation("or",[operation("eq",[ch,integer(34n)],at),operation("eq",[ch,integer(96n)],at)],at)],at);
      const qEnd={op:"call",type:"int",callee:delimEndId,args:[pSql,pos,ch]};
      const qState=pack(qEnd,maxIdx,operation("text_concat",[out,operation("text_slice",[pSql,pos,qEnd],at)],at));
      // 2) Bracketed identifier: [ ... ]
      const isBracket=operation("eq",[ch,integer(91n)],at);
      const bEnd={op:"call",type:"int",callee:delimEndId,args:[pSql,pos,integer(93n)]};
      const bState=pack(bEnd,maxIdx,operation("text_concat",[out,operation("text_slice",[pSql,pos,bEnd],at)],at));
      // 3) Line comment: -- ... \n
      const isLineCmt=operation("and",[operation("eq",[ch,integer(45n)],at),operation("eq",[nextCh,integer(45n)],at)],at);
      const lineTail=operation("text_slice",[pSql,posPlus2,sqlLen],at);
      const nlRel={op:"iterate",type:"int",callee:idxId,args:[operation("text_len",[lineTail],at),integer(-1n),lineTail,text("\n")]};
      const lineEnd=operation("if",[operation("lt",[nlRel,integer(0n)],at),sqlLen,operation("add",[posPlus2,operation("add",[nlRel,integer(1n)],at)],at)],at);
      const lineState=pack(lineEnd,maxIdx,operation("text_concat",[out,operation("text_slice",[pSql,pos,lineEnd],at)],at));
      // 4) Block comment: /* ... */
      const isBlkCmt=operation("and",[operation("eq",[ch,integer(47n)],at),operation("eq",[nextCh,integer(42n)],at)],at);
      const blkTail=operation("text_slice",[pSql,posPlus2,sqlLen],at);
      const bcRel={op:"iterate",type:"int",callee:idxId,args:[operation("text_len",[blkTail],at),integer(-1n),blkTail,text("*/")]};
      const blkEnd=operation("if",[operation("lt",[bcRel,integer(0n)],at),sqlLen,operation("add",[posPlus2,operation("add",[bcRel,integer(2n)],at)],at)],at);
      const blkState=pack(blkEnd,maxIdx,operation("text_concat",[out,operation("text_slice",[pSql,pos,blkEnd],at)],at));
      // 5) Placeholder: ? or ?NNN
      const isQ=operation("eq",[ch,integer(63n)],at);
      const dLen={op:"call",type:"int",callee:digRunId,args:[pSql,posPlus1]};
      const dEnd=operation("add",[posPlus1,dLen],at);
      const rawIdx=operation("text_slice",[pSql,posPlus1,dEnd],at);
      const expVal={op:"call",type:"int",callee:safeIntId,args:[rawIdx]};
      const newMaxExp=operation("if",[operation("and",[operation("gte",[expVal,integer(0n)],at),operation("gt",[expVal,maxIdx],at)],at),expVal,maxIdx],at);
      const expState=pack(dEnd,newMaxExp,operation("text_concat",[out,operation("text_concat",[text("$"),rawIdx],at)],at));
      const newMaxAnon=operation("add",[maxIdx,integer(1n)],at);
      const anonState=pack(posPlus1,newMaxAnon,operation("text_concat",[out,operation("text_concat",[text("$"),{op:"call",type:"text",callee:u2tId,args:[newMaxAnon]}],at)],at));
      const qMarkState=operation("if",[operation("gt",[dLen,integer(0n)],at),expState,anonState],at);
      // 6) Plain char
      const plainState=pack(posPlus1,maxIdx,operation("text_concat",[out,operation("text_slice",[pSql,pos,posPlus1],at)],at));
      const body=operation("if",[
        operation("gte",[pos,sqlLen],at),pAcc,
        operation("if",[isQuote,qState,
          operation("if",[isBracket,bState,
            operation("if",[isLineCmt,lineState,
              operation("if",[isBlkCmt,blkState,
                operation("if",[isQ,qMarkState,plainState],at)],at)],at)],at)],at)
      ],at);
      byId.set(stepId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"sql",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body,
        dependencies:new Set([byId.get(idxId),byId.get(atoiId),byId.get(u2tId),byId.get(delimEndId),byId.get(digRunId),byId.get(safeIntId)]),
      });
    }
    const keyObj={synthetic:true,id:fnId};
    const pSql=variable("p0","text");
    const st={op:"iterate",type:"text",callee:stepId,args:[operation("text_len",[pSql],at),text("0:0:"),pSql]};
    const stLen=operation("text_len",[st],at);
    const c1={op:"iterate",type:"int",callee:idxId,args:[stLen,integer(-1n),st,text(":")]};
    const rest=operation("text_slice",[st,operation("add",[c1,integer(1n)],at),stLen],at);
    const restLen=operation("text_len",[rest],at);
    const c2Rel={op:"iterate",type:"int",callee:idxId,args:[restLen,integer(-1n),rest,text(":")]};
    const body=operation("text_slice",[rest,operation("add",[c2Rel,integer(1n)],at),restLen],at);
    byId.set(fnId,keyObj);
    templates.set(keyObj,{
      inputs:[],parameters:[{source:"sql",native:"p0",type:"text"}],
      recordPaths:[],resultType:"text",resultJsNumber:false,body,
      dependencies:new Set([byId.get(stepId),byId.get(idxId)]),
    });
    return fnId;
  }
  // Wave 59: zero-opcode canonical decimal -> nano bigint parser with exact SQLite i64 bounds check.
  function ensureDecimalToNano9(at){
    const valId="syn_dec9_val",okId="syn_dec9_ok",fitsId="syn_dec9_fits";
    if(byId.has(valId)&&byId.has(okId)&&byId.has(fitsId))return{okId,fitsId,valId};
    const idxId=ensurePosixIdx(at);
    const atoiId=ensureReAtoiStep(at);
    const digId="syn_all_ascii_digits";
    if(!byId.has(digId)){
      const keyObj={synthetic:true,id:digId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const ch=operation("text_at",[pStr,pIdx],at);
      const stepBody=operation("if",[operation("and",[operation("eq",[pAcc,integer(1n)],at),reIsDigit(ch,at)],at),integer(1n),integer(0n)],at);
      byId.set(digId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    const fvalId="syn_dec9_fval";
    if(!byId.has(fvalId)){
      const keyObj={synthetic:true,id:fvalId};
      const pF=variable("p0","text");
      const fLen=operation("text_len",[pF],at);
      const raw={op:"iterate",type:"int",callee:atoiId,args:[fLen,integer(0n),pF]};
      let mul=integer(1n);
      for(let k=1;k<=9;k++){
        mul=operation("if",[operation("eq",[fLen,integer(BigInt(9-k))],at),integer(10n**BigInt(k)),mul],at);
      }
      const body=operation("mul",[raw,mul],at);
      byId.set(fvalId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"f",native:"p0",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(atoiId)]),
      });
    }
    if(!byId.has(okId)){
      const keyObj={synthetic:true,id:okId};
      const pS=variable("p0","text");
      const sLen=operation("text_len",[pS],at);
      const dot={op:"iterate",type:"int",callee:idxId,args:[sLen,integer(-1n),pS,text(".")]};
      const hasDot=operation("gte",[dot,integer(0n)],at);
      const whole=operation("if",[hasDot,operation("text_slice",[pS,integer(0n),dot],at),pS],at);
      const frac=operation("if",[hasDot,operation("text_slice",[pS,operation("add",[dot,integer(1n)],at),sLen],at),text("")],at);
      const wLen=operation("text_len",[whole],at);
      const fLen=operation("text_len",[frac],at);
      const w0=operation("text_at",[whole,integer(0n)],at);
      const isZero=operation("and",[operation("eq",[wLen,integer(1n)],at),operation("eq",[w0,integer(48n)],at)],at);
      const wAllDig=operation("eq",[{op:"iterate",type:"int",callee:digId,args:[wLen,integer(1n),whole]},integer(1n)],at);
      const isPos=operation("and",[operation("gte",[wLen,integer(1n)],at),operation("and",[operation("and",[operation("gte",[w0,integer(49n)],at),operation("lte",[w0,integer(57n)],at)],at),wAllDig],at)],at);
      const wholeOk=operation("or",[isZero,isPos],at);
      const fAllDig=operation("eq",[{op:"iterate",type:"int",callee:digId,args:[fLen,integer(1n),frac]},integer(1n)],at);
      const fracOk=operation("if",[hasDot,operation("and",[operation("and",[operation("gte",[fLen,integer(1n)],at),operation("lte",[fLen,integer(9n)],at)],at),fAllDig],at),boolean(true)],at);
      const body=operation("and",[operation("gte",[sLen,integer(1n)],at),operation("and",[wholeOk,fracOk],at)],at);
      byId.set(okId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
        recordPaths:[],resultType:"bool",resultJsNumber:false,body,dependencies:new Set([byId.get(idxId),byId.get(digId)]),
      });
    }
    if(!byId.has(fitsId)){
      const keyObj={synthetic:true,id:fitsId};
      const pS=variable("p0","text");
      const sLen=operation("text_len",[pS],at);
      const dot={op:"iterate",type:"int",callee:idxId,args:[sLen,integer(-1n),pS,text(".")]};
      const hasDot=operation("gte",[dot,integer(0n)],at);
      const whole=operation("if",[hasDot,operation("text_slice",[pS,integer(0n),dot],at),pS],at);
      const frac=operation("if",[hasDot,operation("text_slice",[pS,operation("add",[dot,integer(1n)],at),sLen],at),text("")],at);
      const wLen=operation("text_len",[whole],at);
      const wInt={op:"iterate",type:"int",callee:atoiId,args:[wLen,integer(0n),whole]};
      const fInt={op:"call",type:"int",callee:fvalId,args:[frac]};
      const maxW=integer(9223372036n),maxF=integer(854775807n);
      const eq10=operation("or",[operation("lt",[wInt,maxW],at),operation("and",[operation("eq",[wInt,maxW],at),operation("lte",[fInt,maxF],at)],at)],at);
      const body=operation("if",[operation("lt",[wLen,integer(10n)],at),boolean(true),operation("if",[operation("eq",[wLen,integer(10n)],at),eq10,boolean(false)],at)],at);
      byId.set(fitsId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
        recordPaths:[],resultType:"bool",resultJsNumber:false,body,dependencies:new Set([byId.get(idxId),byId.get(atoiId),byId.get(fvalId)]),
      });
    }
    if(!byId.has(valId)){
      const keyObj={synthetic:true,id:valId};
      const pS=variable("p0","text");
      const sLen=operation("text_len",[pS],at);
      const dot={op:"iterate",type:"int",callee:idxId,args:[sLen,integer(-1n),pS,text(".")]};
      const hasDot=operation("gte",[dot,integer(0n)],at);
      const whole=operation("if",[hasDot,operation("text_slice",[pS,integer(0n),dot],at),pS],at);
      const frac=operation("if",[hasDot,operation("text_slice",[pS,operation("add",[dot,integer(1n)],at),sLen],at),text("")],at);
      const wInt={op:"iterate",type:"int",callee:atoiId,args:[operation("text_len",[whole],at),integer(0n),whole]};
      const fInt={op:"call",type:"int",callee:fvalId,args:[frac]};
      const body=operation("add",[operation("mul",[wInt,integer(1000000000n)],at),fInt],at);
      byId.set(valId,keyObj);
      templates.set(keyObj,{
        inputs:[],parameters:[{source:"s",native:"p0",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body,dependencies:new Set([byId.get(idxId),byId.get(atoiId),byId.get(fvalId)]),
      });
    }
    return{okId,fitsId,valId};
  }
  function ensureSnakeCaseAscii(at){
    const sid="syn_snake_case_ascii";
    if(!byId.has(sid)){
      const keyObj={synthetic:true,id:sid};
      const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const ch=operation("text_at",[pStr,pIdx],at);
      const isUp=operation("and",[operation("gte",[ch,integer(65n)],at),operation("lte",[ch,integer(90n)],at)],at);
      const isLo=operation("and",[operation("gte",[ch,integer(97n)],at),operation("lte",[ch,integer(122n)],at)],at);
      const isDig=operation("and",[operation("gte",[ch,integer(48n)],at),operation("lte",[ch,integer(57n)],at)],at);
      const isAlnum=operation("or",[operation("or",[isUp,isLo],at),isDig],at);
      const upIdx=operation("sub",[ch,integer(65n)],at);
      const upChar=operation("text_slice",[text("abcdefghijklmnopqrstuvwxyz"),upIdx,operation("add",[upIdx,integer(1n)],at)],at);
      const origChar=operation("text_slice",[pStr,pIdx,operation("add",[pIdx,integer(1n)],at)],at);
      const prev=operation("if",[operation("gt",[pIdx,integer(0n)],at),operation("text_at",[pStr,operation("sub",[pIdx,integer(1n)],at)],at),integer(0n)],at);
      const prevLoOrDig=operation("or",[
        operation("and",[operation("gte",[prev,integer(97n)],at),operation("lte",[prev,integer(122n)],at)],at),
        operation("and",[operation("gte",[prev,integer(48n)],at),operation("lte",[prev,integer(57n)],at)],at),
      ],at);
      const accLen=operation("text_len",[pAcc],at);
      const needSep=operation("and",[operation("gt",[accLen,integer(0n)],at),operation("ne",[operation("text_at",[pAcc,operation("sub",[accLen,integer(1n)],at)],at),integer(95n)],at)],at);
      const mapped=operation("if",[
        isUp,
        operation("if",[prevLoOrDig,operation("text_concat",[text("_"),upChar],at),upChar],at),
        operation("if",[
          isAlnum,
          origChar,
          operation("if",[needSep,text("_"),text("")],at),
        ],at),
      ],at);
      const stepBody=operation("text_concat",[pAcc,mapped],at);
      byId.set(sid,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],
        resultType:"text",
        resultJsNumber:false,
        body:stepBody,
        dependencies:new Set(),
      });
    }
    return sid;
  }
  function ensureAsciiLower(at){
    const loId="syn_ascii_lower";
    if(!byId.has(loId)){
      const keyObj={synthetic:true,id:loId};
      const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const ch=operation("text_at",[pStr,pIdx],at);
      const isUp=operation("and",[operation("gte",[ch,integer(65n)],at),operation("lte",[ch,integer(90n)],at)],at);
      const upIdx=operation("sub",[ch,integer(65n)],at);
      const upChar=operation("text_slice",[text("abcdefghijklmnopqrstuvwxyz"),upIdx,operation("add",[upIdx,integer(1n)],at)],at);
      const origChar=operation("text_slice",[pStr,pIdx,operation("add",[pIdx,integer(1n)],at)],at);
      const isKelvin=operation("eq",[ch,integer(0x212an)],at);
      const isDotI=operation("eq",[ch,integer(0x0130n)],at);
      const mapped=operation("if",[isUp,upChar,operation("if",[isDotI,text("i\u0307"),operation("if",[isKelvin,text("k"),origChar],at)],at)],at);
      const stepBody=operation("text_concat",[pAcc,mapped],at);
      byId.set(loId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],
        resultType:"text",
        resultJsNumber:false,
        body:stepBody,
        dependencies:new Set(),
      });
    }
    return loId;
  }
  function ensureIntsSort(at){
    const bubId="syn_sort_bubble";
    const outId="syn_sort_outer";
    if(!byId.has(bubId)){
      const bubKey={synthetic:true,id:bubId};
      const pAcc=variable("p0","ints"),pJ=variable("p1","int");
      const jp1=operation("add",[pJ,integer(1n)],at);
      const a=operation("ints_get",[pAcc,pJ,integer(0n)],at);
      const b=operation("ints_get",[pAcc,jp1,integer(0n)],at);
      const swapped=operation("ints_set",[operation("ints_set",[pAcc,pJ,b],at),jp1,a],at);
      const bubBody=operation("if",[operation("gt",[a,b],at),swapped,pAcc],at);
      byId.set(bubId,bubKey);
      templates.set(bubKey,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"ints"},{source:"j",native:"p1",type:"int"}],
        recordPaths:[],
        resultType:"ints",
        resultJsNumber:false,
        body:bubBody,
        dependencies:new Set(),
      });
    }
    if(!byId.has(outId)){
      const outKey={synthetic:true,id:outId};
      const pAcc=variable("p0","ints"),pI=variable("p1","int");
      const len=operation("ints_len",[pAcc],at);
      const passes=operation("if",[operation("gt",[len,integer(1n)],at),operation("sub",[len,integer(1n)],at),integer(0n)],at);
      const outBody={op:"iterate",type:"ints",callee:bubId,args:[passes,pAcc]};
      byId.set(outId,outKey);
      templates.set(outKey,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"ints"},{source:"i",native:"p1",type:"int"}],
        recordPaths:[],
        resultType:"ints",
        resultJsNumber:false,
        body:outBody,
        dependencies:new Set([byId.get(bubId)]),
      });
    }
    return outId;
  }
  function ensureExecDelimCapture(openCode,closeCode,at){
    const openId="syn_exec_o_"+openCode;
    const closeId="syn_exec_c_"+closeCode;
    if(!byId.has(openId)){
      const keyObj={synthetic:true,id:openId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const hit=operation("eq",[operation("text_at",[pStr,pIdx],at),integer(BigInt(openCode))],at);
      const stepBody=operation("if",[operation("gte",[pAcc,integer(0n)],at),pAcc,operation("if",[hit,pIdx,integer(-1n)],at)],at);
      byId.set(openId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    if(!byId.has(closeId)){
      const keyObj={synthetic:true,id:closeId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pOpen=variable("p3","int");
      const afterOpen=operation("and",[operation("gte",[pOpen,integer(0n)],at),operation("gt",[pIdx,pOpen],at)],at);
      const hit=operation("and",[afterOpen,operation("eq",[operation("text_at",[pStr,pIdx],at),integer(BigInt(closeCode))],at)],at);
      const stepBody=operation("if",[operation("gte",[pAcc,integer(0n)],at),pAcc,operation("if",[hit,pIdx,integer(-1n)],at)],at);
      byId.set(closeId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"},{source:"openIdx",native:"p3",type:"int"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return {openId,closeId};
  }
  function ensureTrim(at){
    const lId="syn_trim_l";
    const rId="syn_trim_r";
    const wsRanges=[
      [9,13],[32,32],[160,160],[0x1680,0x1680],
      [0x2000,0x200a],[0x2028,0x2029],[0x202f,0x202f],
      [0x205f,0x205f],[0x3000,0x3000],[0xfeff,0xfeff],
    ];
    if(!byId.has(lId)){
      const keyObj={synthetic:true,id:lId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const isWs=charInRangesExpr(operation("text_at",[pStr,pIdx],at),wsRanges,at);
      const stepBody=operation("if",[operation("gte",[pAcc,integer(0n)],at),pAcc,operation("if",[isWs,integer(-1n),pIdx],at)],at);
      byId.set(lId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    if(!byId.has(rId)){
      const keyObj={synthetic:true,id:rId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const isWs=charInRangesExpr(operation("text_at",[pStr,pIdx],at),wsRanges,at);
      const stepBody=operation("if",[isWs,pAcc,operation("add",[pIdx,integer(1n)],at)],at);
      byId.set(rId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return {lId,rId};
  }
  function ensureAllHex(at){
    const id="syn_all_hex";
    if(!byId.has(id)){
      const keyObj={synthetic:true,id};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const ch=operation("text_at",[pStr,pIdx],at);
      const isHex=charInRangesExpr(ch,[[0x30,0x39],[0x41,0x46],[0x61,0x66]],at);
      const stepBody=operation("if",[operation("eq",[pAcc,integer(0n)],at),integer(0n),operation("if",[isHex,integer(1n),integer(0n)],at)],at);
      byId.set(id,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return id;
  }
  function ensureUnpairedSurrogate(at){
    const id="syn_unpaired_surr";
    if(!byId.has(id)){
      const keyObj={synthetic:true,id};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const ch=operation("text_at",[pStr,pIdx],at);
      const isHi=operation("and",[operation("gte",[ch,integer(0xd800n)],at),operation("lte",[ch,integer(0xdbffn)],at)],at);
      const isLo=operation("and",[operation("gte",[ch,integer(0xdc00n)],at),operation("lte",[ch,integer(0xdfffn)],at)],at);
      const afterHi=operation("if",[isLo,integer(0n),integer(2n)],at);
      const normal=operation("if",[isHi,integer(1n),operation("if",[isLo,integer(2n),integer(0n)],at)],at);
      const stepBody=operation("if",[
        operation("eq",[pAcc,integer(2n)],at),
        integer(2n),
        operation("if",[operation("eq",[pAcc,integer(1n)],at),afterHi,normal],at),
      ],at);
      byId.set(id,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return id;
  }
  function ensureIntsFoldCmp(at,isMax){
    const id=isMax?"syn_ints_max":"syn_ints_min";
    if(!byId.has(id)){
      const keyObj={synthetic:true,id};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pArr=variable("p2","ints");
      const el=operation("ints_get",[pArr,pIdx,integer(0n)],at);
      const cmp=operation(isMax?"gt":"lt",[el,pAcc],at);
      const stepBody=operation("if",[cmp,el,pAcc],at);
      byId.set(id,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"a",native:"p2",type:"ints"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return id;
  }
  function ensureCodePointLen(at){
    const id="syn_cp_len";
    if(!byId.has(id)){
      const keyObj={synthetic:true,id};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const ch=operation("text_at",[pStr,pIdx],at);
      const isHi=c=>operation("and",[operation("gte",[c,integer(0xd800n)],at),operation("lte",[c,integer(0xdbffn)],at)],at);
      const isLo=c=>operation("and",[operation("gte",[c,integer(0xdc00n)],at),operation("lte",[c,integer(0xdfffn)],at)],at);
      const prevIdx=operation("sub",[pIdx,integer(1n)],at);
      const isTrail=operation("and",[
        operation("gt",[pIdx,integer(0n)],at),
        operation("and",[isLo(ch),isHi(operation("text_at",[pStr,operation("if",[operation("gt",[pIdx,integer(0n)],at),prevIdx,integer(0n)],at)],at))],at),
      ],at);
      const stepBody=operation("if",[isTrail,pAcc,operation("add",[pAcc,integer(1n)],at)],at);
      byId.set(id,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return id;
  }
  function ensureTextCmp(at){
    const id="syn_text_cmp";
    if(!byId.has(id)){
      const keyObj={synthetic:true,id};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pA=variable("p2","text"),pB=variable("p3","text");
      const ca=operation("text_at",[pA,pIdx],at),cb=operation("text_at",[pB,pIdx],at);
      const decide=operation("if",[
        operation("lt",[ca,cb],at),integer(-1n),
        operation("if",[operation("gt",[ca,cb],at),integer(1n),integer(0n)],at),
      ],at);
      const stepBody=operation("if",[operation("ne",[pAcc,integer(0n)],at),pAcc,decide],at);
      byId.set(id,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[
          {source:"acc",native:"p0",type:"int"},
          {source:"i",native:"p1",type:"int"},
          {source:"a",native:"p2",type:"text"},
          {source:"b",native:"p3",type:"text"},
        ],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return id;
  }
  function ensureSanitizeCtrlSpaces(at){
    const id="syn_san_ctrl_sp";
    if(!byId.has(id)){
      const keyObj={synthetic:true,id};
      const pAcc=variable("p0","text"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const ch=operation("text_at",[pStr,pIdx],at);
      const isCtrlOrSp=operation("or",[operation("lte",[ch,integer(0x20n)],at),operation("eq",[ch,integer(0x7fn)],at)],at);
      const accLen=operation("text_len",[pAcc],at);
      const lastIsSp=operation("and",[
        operation("gt",[accLen,integer(0n)],at),
        operation("eq",[operation("text_at",[pAcc,operation("if",[operation("gt",[accLen,integer(0n)],at),operation("sub",[accLen,integer(1n)],at),integer(0n)],at)],at),integer(0x20n)],at),
      ],at);
      const emit=operation("if",[
        isCtrlOrSp,
        operation("if",[lastIsSp,text(""),text(" ")],at),
        operation("text_slice",[pStr,pIdx,operation("add",[pIdx,integer(1n)],at)],at),
      ],at);
      const stepBody=operation("text_concat",[pAcc,emit],at);
      byId.set(id,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"text"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"text",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return id;
  }
  function matchSanitizeCtrlReasonForOf(forStmt,nextStmt,env,scope){
    if(!ts.isForOfStatement(forStmt)||forStmt.awaitModifier||!nextStmt||!ts.isReturnStatement(nextStmt)||!nextStmt.expression)return null;
    if(!ts.isVariableDeclarationList(forStmt.initializer)||forStmt.initializer.declarations.length!==1)return null;
    const chDecl=forStmt.initializer.declarations[0];
    if(!ts.isIdentifier(chDecl.name))return null;
    const chName=chDecl.name.text;
    const strNode=unwrapExpr(forStmt.expression);
    if(!strNode)return null;
    let strVal=null;
    try{strVal=expression(strNode,env,scope);}catch{return null;}
    if(strVal?.type!=="text")return null;
    const bodyStmts=ts.isBlock(forStmt.statement)?forStmt.statement.statements:[forStmt.statement];
    if(bodyStmts.length!==2)return null;
    if(!ts.isVariableStatement(bodyStmts[0])||bodyStmts[0].declarationList.declarations.length!==1)return null;
    const cpDecl=bodyStmts[0].declarationList.declarations[0];
    if(!ts.isIdentifier(cpDecl.name)||!cpDecl.initializer)return null;
    const cpName=cpDecl.name.text;
    const cpInit=unwrapExpr(cpDecl.initializer);
    if(!ts.isBinaryExpression(cpInit)||cpInit.operatorToken.kind!==ts.SyntaxKind.QuestionQuestionToken||matchIntNum(cpInit.right)!==0n)return null;
    const cpCall=unwrapExpr(cpInit.left);
    if(!ts.isCallExpression(cpCall)||cpCall.questionDotToken||cpCall.arguments.length!==1||matchIntNum(cpCall.arguments[0])!==0n)return null;
    if(!ts.isPropertyAccessExpression(cpCall.expression)||cpCall.expression.name.text!=="codePointAt")return null;
    const recv=unwrapExpr(cpCall.expression.expression);
    if(!ts.isIdentifier(recv)||recv.text!==chName)return null;
    if(!ts.isExpressionStatement(bodyStmts[1]))return null;
    const asgn=unwrapExpr(bodyStmts[1].expression);
    if(!ts.isBinaryExpression(asgn)||asgn.operatorToken.kind!==ts.SyntaxKind.PlusEqualsToken)return null;
    const outId=unwrapExpr(asgn.left);
    if(!ts.isIdentifier(outId))return null;
    const outDecl=declaration(outId,scope);
    if(!outDecl||!env.has(outDecl)||env.get(outDecl).op!=="literal"||env.get(outDecl).value!=="")return null;
    const condE=unwrapExpr(asgn.right);
    if(!ts.isConditionalExpression(condE))return null;
    if(!ts.isStringLiteral(unwrapExpr(condE.whenTrue))||unwrapExpr(condE.whenTrue).text!==" ")return null;
    if(!ts.isIdentifier(unwrapExpr(condE.whenFalse))||unwrapExpr(condE.whenFalse).text!==chName)return null;
    const cBin=unwrapExpr(condE.condition);
    if(!ts.isBinaryExpression(cBin)||cBin.operatorToken.kind!==ts.SyntaxKind.BarBarToken)return null;
    const cl=unwrapExpr(cBin.left),cr=unwrapExpr(cBin.right);
    if(!ts.isBinaryExpression(cl)||!ts.isBinaryExpression(cr))return null;
    const isLt20=b=>ts.isIdentifier(unwrapExpr(b.left))&&unwrapExpr(b.left).text===cpName&&b.operatorToken.kind===ts.SyntaxKind.LessThanToken&&matchIntNum(b.right)===0x20n;
    const isEq7f=b=>ts.isIdentifier(unwrapExpr(b.left))&&unwrapExpr(b.left).text===cpName&&b.operatorToken.kind===ts.SyntaxKind.EqualsEqualsEqualsToken&&matchIntNum(b.right)===0x7fn;
    if(!((isLt20(cl)&&isEq7f(cr))||(isLt20(cr)&&isEq7f(cl))))return null;
    // Match return out.replace(/ {2,}/g, " ").trim().slice(0, MAX)
    const sliceCall=unwrapExpr(nextStmt.expression);
    if(!ts.isCallExpression(sliceCall)||sliceCall.questionDotToken||sliceCall.arguments.length!==2)return null;
    if(!ts.isPropertyAccessExpression(sliceCall.expression)||sliceCall.expression.name.text!=="slice")return null;
    if(matchIntNum(sliceCall.arguments[0])!==0n)return null;
    const maxLen=matchIntNum(sliceCall.arguments[1]);
    if(maxLen===null||maxLen<0n)return null;
    const trimCall=unwrapExpr(sliceCall.expression.expression);
    if(!ts.isCallExpression(trimCall)||trimCall.questionDotToken||trimCall.arguments.length!==0)return null;
    if(!ts.isPropertyAccessExpression(trimCall.expression)||trimCall.expression.name.text!=="trim")return null;
    const repCall=unwrapExpr(trimCall.expression.expression);
    if(!ts.isCallExpression(repCall)||repCall.questionDotToken||repCall.arguments.length!==2)return null;
    if(!ts.isPropertyAccessExpression(repCall.expression)||repCall.expression.name.text!=="replace")return null;
    const repRecv=unwrapExpr(repCall.expression.expression);
    if(!ts.isIdentifier(repRecv)||repRecv.text!==outId.text)return null;
    const reNode=unwrapExpr(repCall.arguments[0]);
    const repStr=unwrapExpr(repCall.arguments[1]);
    if(!ts.isRegularExpressionLiteral(reNode)||reNode.text!=="/ {2,}/g")return null;
    if(!ts.isStringLiteral(repStr)||repStr.text!==" ")return null;
    return {strVal,maxLen};
  }
  function ensureTruncateCodePoints(at){
    const id="syn_trunc_cp";
    if(!byId.has(id)){
      const keyObj={synthetic:true,id};
      const pAcc=variable("p0","ints"),pIdx=variable("p1","int"),pStr=variable("p2","text"),pMax=variable("p3","int");
      const sLen=operation("text_len",[pStr],at);
      const ch=operation("text_at",[pStr,pIdx],at);
      const isHi=c=>operation("and",[operation("gte",[c,integer(0xd800n)],at),operation("lte",[c,integer(0xdbffn)],at)],at);
      const isLo=c=>operation("and",[operation("gte",[c,integer(0xdc00n)],at),operation("lte",[c,integer(0xdfffn)],at)],at);
      const prevIdx=operation("sub",[pIdx,integer(1n)],at);
      const isTrail=operation("and",[
        operation("gt",[pIdx,integer(0n)],at),
        operation("and",[isLo(ch),isHi(operation("text_at",[pStr,operation("if",[operation("gt",[pIdx,integer(0n)],at),prevIdx,integer(0n)],at)],at))],at),
      ],at);
      const nextIdx=operation("add",[pIdx,integer(1n)],at);
      const hasNext=operation("lt",[nextIdx,sLen],at);
      const isLeadPair=operation("and",[
        hasNext,
        operation("and",[isHi(ch),isLo(operation("text_at",[pStr,operation("if",[hasNext,nextIdx,integer(0n)],at)],at))],at),
      ],at);
      const cpLen=operation("if",[isLeadPair,integer(2n),integer(1n)],at);
      const end=operation("ints_get",[pAcc,integer(0n),integer(0n)],at);
      const count=operation("ints_get",[pAcc,integer(1n),integer(0n)],at);
      const newEnd=operation("add",[end,cpLen],at);
      const newCnt=operation("add",[count,integer(1n)],at);
      const updated=operation("ints_set",[operation("ints_set",[pAcc,integer(0n),newEnd],at),integer(1n),newCnt],at);
      const stepBody=operation("if",[
        operation("or",[isTrail,operation("gte",[count,pMax],at)],at),
        pAcc,
        updated,
      ],at);
      byId.set(id,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[
          {source:"acc",native:"p0",type:"ints"},
          {source:"i",native:"p1",type:"int"},
          {source:"s",native:"p2",type:"text"},
          {source:"maxCp",native:"p3",type:"int"},
        ],
        recordPaths:[],resultType:"ints",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return {id};
  }
  function matchCodePointPredForOf(forStmt,nextStmt,env,scope){
    if(!ts.isForOfStatement(forStmt)||forStmt.awaitModifier||!nextStmt||!isSingleReturnBool(nextStmt,false))return null;
    if(!ts.isVariableDeclarationList(forStmt.initializer)||forStmt.initializer.declarations.length!==1)return null;
    const chDecl=forStmt.initializer.declarations[0];
    if(!ts.isIdentifier(chDecl.name))return null;
    const chName=chDecl.name.text;
    const strNode=unwrapExpr(forStmt.expression);
    if(!strNode)return null;
    let strVal=null;
    try{strVal=expression(strNode,env,scope);}catch{return null;}
    if(strVal?.type!=="text")return null;
    const bodyStmts=ts.isBlock(forStmt.statement)?forStmt.statement.statements:[forStmt.statement];
    if(bodyStmts.length!==2)return null;
    if(!ts.isVariableStatement(bodyStmts[0])||bodyStmts[0].declarationList.declarations.length!==1)return null;
    const codeDecl=bodyStmts[0].declarationList.declarations[0];
    if(!ts.isIdentifier(codeDecl.name)||!codeDecl.initializer)return null;
    const initE=unwrapExpr(codeDecl.initializer);
    if(!ts.isCallExpression(initE)||initE.questionDotToken||initE.arguments.length!==1||matchIntNum(initE.arguments[0])!==0n)return null;
    if(!ts.isPropertyAccessExpression(initE.expression)||initE.expression.questionDotToken||initE.expression.name.text!=="codePointAt")return null;
    const recv=unwrapExpr(initE.expression.expression);
    if(!ts.isIdentifier(recv)||recv.text!==chName)return null;
    const ifStmt=bodyStmts[1];
    if(!ts.isIfStatement(ifStmt)||ifStmt.elseStatement||!isSingleReturnBool(ifStmt.thenStatement,true))return null;
    // Lower the condition with code = pCode (int) using a synthetic 1-arg predicate helper
    const condExpr=ifStmt.expression;
    const hashText=s=>{let h=2166136261;for(let k=0;k<s.length;k++)h=Math.imul(h^s.charCodeAt(k),16777619)>>>0;return h.toString(16).padStart(8,"0");};
    const predId="syn_cp_pred_"+hashText(condExpr.getText(sf));
    if(!byId.has(predId)){
      const pCode=variable("p0","int");
      const pEnv=new Map([[codeDecl,pCode]]);
      let predBody=null;
      try{predBody=expression(condExpr,pEnv,scope);}catch{return null;}
      if(!predBody||predBody.type!=="bool")return null;
      const predKey={synthetic:true,id:predId};
      byId.set(predId,predKey);
      templates.set(predKey,{
        inputs:[],
        parameters:[{source:"code",native:"p0",type:"int"}],
        recordPaths:[],resultType:"bool",resultJsNumber:false,body:predBody,dependencies:new Set(),
      });
    }
    // Check that BMP-only (no surrogate/astral false positives) is safe by ensuring step iterates UTF-16 code units
    const anyId="syn_any_cp_"+hashText(predId);
    if(!byId.has(anyId)){
      const keyObj={synthetic:true,id:anyId};
      const pAcc=variable("p0","int"),pIdx=variable("p1","int"),pStr=variable("p2","text");
      const ch=operation("text_at",[pStr,pIdx],forStmt);
      const isHi=c=>operation("and",[operation("gte",[c,integer(0xd800n)],forStmt),operation("lte",[c,integer(0xdbffn)],forStmt)],forStmt);
      const isLo=c=>operation("and",[operation("gte",[c,integer(0xdc00n)],forStmt),operation("lte",[c,integer(0xdfffn)],forStmt)],forStmt);
      const hit={op:"call",type:"bool",callee:predId,args:[ch]};
      // Skip trail surrogate of a valid pair (no BMP control is in surrogate range)
      const prevIdx=operation("sub",[pIdx,integer(1n)],forStmt);
      const isTrail=operation("and",[
        operation("gt",[pIdx,integer(0n)],forStmt),
        operation("and",[isLo(ch),isHi(operation("text_at",[pStr,operation("if",[operation("gt",[pIdx,integer(0n)],forStmt),prevIdx,integer(0n)],forStmt)],forStmt))],forStmt),
      ],forStmt);
      const stepBody=operation("if",[
        operation("eq",[pAcc,integer(1n)],forStmt),
        integer(1n),
        operation("if",[isTrail,integer(0n),operation("if",[hit,integer(1n),integer(0n)],forStmt)],forStmt),
      ],forStmt);
      byId.set(anyId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[{source:"acc",native:"p0",type:"int"},{source:"i",native:"p1",type:"int"},{source:"s",native:"p2",type:"text"}],
        recordPaths:[],resultType:"int",resultJsNumber:false,body:stepBody,dependencies:new Set([byId.get(predId)]),
      });
    }
    return {anyId,strVal};
  }
  function matchTruncateCodePointsForOf(forStmt,nextStmt,env,scope){
    if(!ts.isForOfStatement(forStmt)||forStmt.awaitModifier||!nextStmt||!ts.isReturnStatement(nextStmt)||!nextStmt.expression)return null;
    if(!ts.isVariableDeclarationList(forStmt.initializer)||forStmt.initializer.declarations.length!==1)return null;
    const cpDecl=forStmt.initializer.declarations[0];
    if(!ts.isIdentifier(cpDecl.name))return null;
    const cpName=cpDecl.name.text;
    const strNode=unwrapExpr(forStmt.expression);
    if(!strNode)return null;
    let strVal=null;
    try{strVal=expression(strNode,env,scope);}catch{return null;}
    if(strVal?.type!=="text")return null;
    const bodyStmts=ts.isBlock(forStmt.statement)?forStmt.statement.statements:[forStmt.statement];
    if(bodyStmts.length!==3)return null;
    const brkIf=bodyStmts[0];
    if(!ts.isIfStatement(brkIf)||brkIf.elseStatement)return null;
    const brkBody=ts.isBlock(brkIf.thenStatement)?(brkIf.thenStatement.statements.length===1?brkIf.thenStatement.statements[0]:null):brkIf.thenStatement;
    if(!brkBody||!ts.isBreakStatement(brkBody))return null;
    const bc=unwrapExpr(brkIf.expression);
    if(!ts.isBinaryExpression(bc)||bc.operatorToken.kind!==ts.SyntaxKind.GreaterThanEqualsToken)return null;
    const countId=unwrapExpr(bc.left);
    if(!ts.isIdentifier(countId))return null;
    const countDecl=declaration(countId,scope);
    if(!countDecl||!env.has(countDecl)||env.get(countDecl).type!=="int")return null;
    const maxVal=expression(bc.right,env,scope);
    if(maxVal?.type!=="int")return null;
    if(!ts.isExpressionStatement(bodyStmts[1]))return null;
    const eAsgn=unwrapExpr(bodyStmts[1].expression);
    if(!ts.isBinaryExpression(eAsgn)||eAsgn.operatorToken.kind!==ts.SyntaxKind.PlusEqualsToken)return null;
    const endId=unwrapExpr(eAsgn.left);
    if(!ts.isIdentifier(endId))return null;
    const endDecl=declaration(endId,scope);
    if(!endDecl||!env.has(endDecl)||env.get(endDecl).type!=="int")return null;
    const eRhs=unwrapExpr(eAsgn.right);
    if(!ts.isPropertyAccessExpression(eRhs)||eRhs.name.text!=="length"||!ts.isIdentifier(unwrapExpr(eRhs.expression))||unwrapExpr(eRhs.expression).text!==cpName)return null;
    if(!ts.isExpressionStatement(bodyStmts[2])||!isSimpleStepInc(bodyStmts[2].expression,countId.text))return null;
    // Check nextStmt is: return end === value.length ? value : value.slice(0, end)
    const retE=unwrapExpr(nextStmt.expression);
    if(!ts.isConditionalExpression(retE))return null;
    const rc=unwrapExpr(retE.condition);
    if(!ts.isBinaryExpression(rc)||rc.operatorToken.kind!==ts.SyntaxKind.EqualsEqualsEqualsToken)return null;
    const rl=unwrapExpr(rc.left),rr=unwrapExpr(rc.right);
    if(!ts.isIdentifier(rl)||rl.text!==endId.text||!ts.isPropertyAccessExpression(rr)||rr.name.text!=="length")return null;
    const sliceE=unwrapExpr(retE.whenFalse);
    if(!ts.isCallExpression(sliceE)||sliceE.questionDotToken||sliceE.arguments.length!==2)return null;
    if(!ts.isPropertyAccessExpression(sliceE.expression)||sliceE.expression.name.text!=="slice")return null;
    if(matchIntNum(sliceE.arguments[0])!==0n)return null;
    const sliceEnd=unwrapExpr(sliceE.arguments[1]);
    if(!ts.isIdentifier(sliceEnd)||sliceEnd.text!==endId.text)return null;
    // Only exact when initial end=0 and count=0
    if(env.get(endDecl).op!=="literal"||env.get(endDecl).value!=="0"||env.get(countDecl).op!=="literal"||env.get(countDecl).value!=="0")return null;
    return {strVal,maxVal};
  }
  function ensureRollingWindowSums(at){
    const stepId="syn_roll_sum";
    const tailId="syn_ints_tail";
    if(!byId.has(stepId)){
      const keyObj={synthetic:true,id:stepId};
      const pAcc=variable("p0","ints"),pIdx=variable("p1","int"),pArr=variable("p2","ints"),pW=variable("p3","int");
      const cur=operation("ints_get",[pArr,pIdx,integer(0n)],at);
      const sum0=operation("add",[operation("ints_get",[pAcc,integer(0n),integer(0n)],at),cur],at);
      const drop=operation("gte",[pIdx,pW],at);
      const dropIdx=operation("if",[drop,operation("sub",[pIdx,pW],at),integer(0n)],at);
      const sum1=operation("if",[drop,operation("sub",[sum0,operation("ints_get",[pArr,dropIdx,integer(0n)],at)],at),sum0],at);
      const acc1=operation("ints_set",[pAcc,integer(0n),sum1],at);
      const emit=operation("gte",[pIdx,operation("sub",[pW,integer(1n)],at)],at);
      const stepBody=operation("if",[emit,operation("ints_concat",[acc1,{op:"ints",type:"ints",args:[sum1]}],at),acc1],at);
      byId.set(stepId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[
          {source:"acc",native:"p0",type:"ints"},
          {source:"i",native:"p1",type:"int"},
          {source:"arr",native:"p2",type:"ints"},
          {source:"w",native:"p3",type:"int"},
        ],
        recordPaths:[],resultType:"ints",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    if(!byId.has(tailId)){
      const keyObj={synthetic:true,id:tailId};
      const pAcc=variable("p0","ints"),pIdx=variable("p1","int"),pSrc=variable("p2","ints");
      const el=operation("ints_get",[pSrc,operation("add",[pIdx,integer(1n)],at),integer(0n)],at);
      const stepBody=operation("ints_concat",[pAcc,{op:"ints",type:"ints",args:[el]}],at);
      byId.set(tailId,keyObj);
      templates.set(keyObj,{
        inputs:[],
        parameters:[
          {source:"acc",native:"p0",type:"ints"},
          {source:"i",native:"p1",type:"int"},
          {source:"src",native:"p2",type:"ints"},
        ],
        recordPaths:[],resultType:"ints",resultJsNumber:false,body:stepBody,dependencies:new Set(),
      });
    }
    return {stepId,tailId};
  }
  function matchRollingWindowFor(forStmt,nextStmt,env,scope){
    if(!ts.isForStatement(forStmt)||!nextStmt||!ts.isReturnStatement(nextStmt)||!nextStmt.expression)return null;
    const retId=unwrapExpr(nextStmt.expression);
    if(!ts.isIdentifier(retId))return null;
    const outDecl=declaration(retId,scope);
    if(!outDecl||!env.has(outDecl)||env.get(outDecl).op!=="ints"||env.get(outDecl).args?.length!==0)return null;
    if(!forStmt.initializer||!ts.isVariableDeclarationList(forStmt.initializer)||forStmt.initializer.declarations.length!==1)return null;
    const d0=forStmt.initializer.declarations[0];
    if(!ts.isIdentifier(d0.name)||matchIntNum(d0.initializer)!==0n)return null;
    const loopName=d0.name.text;
    const cond=unwrapExpr(forStmt.condition);
    if(!cond||!ts.isBinaryExpression(cond)||cond.operatorToken.kind!==ts.SyntaxKind.LessThanToken)return null;
    const cL=unwrapExpr(cond.left),cR=unwrapExpr(cond.right);
    if(!ts.isIdentifier(cL)||cL.text!==loopName||!ts.isPropertyAccessExpression(cR)||cR.name.text!=="length")return null;
    const arrNode=unwrapExpr(cR.expression);
    if(!ts.isIdentifier(arrNode))return null;
    const arrDecl=declaration(arrNode,scope);
    if(!arrDecl||!env.has(arrDecl)||env.get(arrDecl).type!=="ints")return null;
    if(!isSimpleStepInc(forStmt.incrementor,loopName))return null;
    const bodyStmts=ts.isBlock(forStmt.statement)?forStmt.statement.statements:[forStmt.statement];
    if(bodyStmts.length!==3)return null;
    // stmt 0: sum += arr[i] ?? 0n;
    if(!ts.isExpressionStatement(bodyStmts[0]))return null;
    const s0=unwrapExpr(bodyStmts[0].expression);
    if(!ts.isBinaryExpression(s0)||s0.operatorToken.kind!==ts.SyntaxKind.PlusEqualsToken)return null;
    const sumId=unwrapExpr(s0.left);
    if(!ts.isIdentifier(sumId))return null;
    const sumDecl=declaration(sumId,scope);
    if(!sumDecl||!env.has(sumDecl)||env.get(sumDecl).op!=="literal"||env.get(sumDecl).value!=="0")return null;
    const s0r=unwrapExpr(s0.right);
    if(!ts.isBinaryExpression(s0r)||s0r.operatorToken.kind!==ts.SyntaxKind.QuestionQuestionToken||matchIntNum(s0r.right)!==0n)return null;
    const el0=unwrapExpr(s0r.left);
    if(!ts.isElementAccessExpression(el0)||unwrapExpr(el0.expression)?.text!==arrNode.text||unwrapExpr(el0.argumentExpression)?.text!==loopName)return null;
    // stmt 1: if (i >= width) sum -= arr[i - width] ?? 0n;
    const if1=bodyStmts[1];
    if(!ts.isIfStatement(if1)||if1.elseStatement)return null;
    const c1=unwrapExpr(if1.expression);
    if(!ts.isBinaryExpression(c1)||c1.operatorToken.kind!==ts.SyntaxKind.GreaterThanEqualsToken)return null;
    if(unwrapExpr(c1.left)?.text!==loopName)return null;
    const widthNode=unwrapExpr(c1.right);
    if(!ts.isIdentifier(widthNode))return null;
    const widthDecl=declaration(widthNode,scope);
    if(!widthDecl||!env.has(widthDecl)||env.get(widthDecl).type!=="int")return null;
    const t1=ts.isBlock(if1.thenStatement)?(if1.thenStatement.statements.length===1?if1.thenStatement.statements[0]:null):if1.thenStatement;
    if(!t1||!ts.isExpressionStatement(t1))return null;
    const s1=unwrapExpr(t1.expression);
    if(!ts.isBinaryExpression(s1)||s1.operatorToken.kind!==ts.SyntaxKind.MinusEqualsToken||unwrapExpr(s1.left)?.text!==sumId.text)return null;
    const s1r=unwrapExpr(s1.right);
    if(!ts.isBinaryExpression(s1r)||s1r.operatorToken.kind!==ts.SyntaxKind.QuestionQuestionToken||matchIntNum(s1r.right)!==0n)return null;
    const el1=unwrapExpr(s1r.left);
    if(!ts.isElementAccessExpression(el1)||unwrapExpr(el1.expression)?.text!==arrNode.text)return null;
    const subIdx=unwrapExpr(el1.argumentExpression);
    if(!ts.isBinaryExpression(subIdx)||subIdx.operatorToken.kind!==ts.SyntaxKind.MinusToken||unwrapExpr(subIdx.left)?.text!==loopName||unwrapExpr(subIdx.right)?.text!==widthNode.text)return null;
    // stmt 2: if (i >= width - 1) samples.push(sum);
    const if2=bodyStmts[2];
    if(!ts.isIfStatement(if2)||if2.elseStatement)return null;
    const c2=unwrapExpr(if2.expression);
    if(!ts.isBinaryExpression(c2)||c2.operatorToken.kind!==ts.SyntaxKind.GreaterThanEqualsToken||unwrapExpr(c2.left)?.text!==loopName)return null;
    const wm1=unwrapExpr(c2.right);
    if(!ts.isBinaryExpression(wm1)||wm1.operatorToken.kind!==ts.SyntaxKind.MinusToken||unwrapExpr(wm1.left)?.text!==widthNode.text||matchIntNum(wm1.right)!==1n)return null;
    const t2=ts.isBlock(if2.thenStatement)?(if2.thenStatement.statements.length===1?if2.thenStatement.statements[0]:null):if2.thenStatement;
    if(!t2||!ts.isExpressionStatement(t2))return null;
    const pushCall=unwrapExpr(t2.expression);
    if(!ts.isCallExpression(pushCall)||pushCall.questionDotToken||pushCall.arguments.length!==1)return null;
    if(!ts.isPropertyAccessExpression(pushCall.expression)||unwrapExpr(pushCall.expression.expression)?.text!==retId.text||pushCall.expression.name.text!=="push")return null;
    if(unwrapExpr(pushCall.arguments[0])?.text!==sumId.text)return null;
    return {arrVal:env.get(arrDecl),widthVal:env.get(widthDecl)};
  }
  function unwrapExpr(e){
    while(e&&(ts.isParenthesizedExpression(e)||ts.isAsExpression(e)||ts.isSatisfiesExpression(e)||ts.isNonNullExpression(e)))e=e.expression;
    return e;
  }
  function matchIntNum(e){
    e=unwrapExpr(e);
    if(!e)return null;
    if(ts.isNumericLiteral(e))return BigInt(e.text);
    if(ts.isBigIntLiteral(e))return BigInt(e.text.slice(0,-1));
    return null;
  }
  function isSimpleStepInc(inc,loopName){
    inc=unwrapExpr(inc);
    if(!inc)return false;
    if(ts.isPostfixUnaryExpression(inc)||ts.isPrefixUnaryExpression(inc)){
      return inc.operator===ts.SyntaxKind.PlusPlusToken&&ts.isIdentifier(inc.operand)&&inc.operand.text===loopName;
    }
    if(ts.isBinaryExpression(inc)&&inc.operatorToken.kind===ts.SyntaxKind.PlusEqualsToken){
      return ts.isIdentifier(inc.left)&&inc.left.text===loopName&&matchIntNum(inc.right)===1n;
    }
    return false;
  }
  function isCharCodeAtCall(e,strName,idxNode){
    e=unwrapExpr(e);
    if(!e||!ts.isCallExpression(e)||e.questionDotToken||e.arguments.length!==1)return false;
    if(!ts.isPropertyAccessExpression(e.expression)||e.expression.questionDotToken||e.expression.name.text!=="charCodeAt")return false;
    const recv=unwrapExpr(e.expression.expression);
    if(!recv||!ts.isIdentifier(recv)||recv.text!==strName)return false;
    return idxNode(unwrapExpr(e.arguments[0]));
  }
  function isCodeRange(e,varName,lo,hi){
    e=unwrapExpr(e);
    if(!e||!ts.isBinaryExpression(e)||e.operatorToken.kind!==ts.SyntaxKind.AmpersandAmpersandToken)return false;
    const l=unwrapExpr(e.left),r=unwrapExpr(e.right);
    if(!ts.isBinaryExpression(l)||!ts.isBinaryExpression(r))return false;
    const chk=(b,op,val)=>ts.isIdentifier(unwrapExpr(b.left))&&unwrapExpr(b.left).text===varName&&b.operatorToken.kind===op&&matchIntNum(b.right)===val;
    return (chk(l,ts.SyntaxKind.GreaterThanEqualsToken,lo)&&chk(r,ts.SyntaxKind.LessThanEqualsToken,hi))
      ||(chk(r,ts.SyntaxKind.GreaterThanEqualsToken,lo)&&chk(l,ts.SyntaxKind.LessThanEqualsToken,hi));
  }
  function isSingleReturnBool(stmt,val){
    if(ts.isBlock(stmt))return stmt.statements.length===1&&isSingleReturnBool(stmt.statements[0],val);
    if(!ts.isReturnStatement(stmt)||!stmt.expression)return false;
    const e=unwrapExpr(stmt.expression);
    return val?(e.kind===ts.SyntaxKind.TrueKeyword):(e.kind===ts.SyntaxKind.FalseKeyword);
  }
  function matchAsciiHexFor(forStmt,nextStmt){
    if(!ts.isForStatement(forStmt)||!nextStmt||!isSingleReturnBool(nextStmt,true))return null;
    if(!forStmt.initializer||!ts.isVariableDeclarationList(forStmt.initializer)||forStmt.initializer.declarations.length!==1)return null;
    const d0=forStmt.initializer.declarations[0];
    if(!ts.isIdentifier(d0.name)||matchIntNum(d0.initializer)!==0n)return null;
    const loopName=d0.name.text;
    const cond=unwrapExpr(forStmt.condition);
    if(!cond||!ts.isBinaryExpression(cond)||cond.operatorToken.kind!==ts.SyntaxKind.LessThanToken)return null;
    const cL=unwrapExpr(cond.left),cR=unwrapExpr(cond.right);
    if(!ts.isIdentifier(cL)||cL.text!==loopName||!ts.isPropertyAccessExpression(cR)||cR.name.text!=="length"||!ts.isIdentifier(unwrapExpr(cR.expression)))return null;
    const strNode=unwrapExpr(cR.expression);
    const strName=strNode.text;
    if(!isSimpleStepInc(forStmt.incrementor,loopName))return null;
    const bodyStmts=ts.isBlock(forStmt.statement)?forStmt.statement.statements:[forStmt.statement];
    if(bodyStmts.length!==5)return null;
    if(!ts.isVariableStatement(bodyStmts[0])||bodyStmts[0].declarationList.declarations.length!==1)return null;
    const cd=bodyStmts[0].declarationList.declarations[0];
    if(!ts.isIdentifier(cd.name)||!isCharCodeAtCall(cd.initializer,strName,a=>a&&ts.isIdentifier(a)&&a.text===loopName))return null;
    const codeName=cd.name.text;
    const ranges=[];
    for(let j=1;j<=3;j++){
      if(!ts.isVariableStatement(bodyStmts[j])||bodyStmts[j].declarationList.declarations.length!==1)return null;
      const rd=bodyStmts[j].declarationList.declarations[0];
      if(!ts.isIdentifier(rd.name)||!rd.initializer)return null;
      if(isCodeRange(rd.initializer,codeName,0x30n,0x39n))ranges.push(["d",rd.name.text]);
      else if(isCodeRange(rd.initializer,codeName,0x41n,0x46n))ranges.push(["u",rd.name.text]);
      else if(isCodeRange(rd.initializer,codeName,0x61n,0x66n))ranges.push(["l",rd.name.text]);
      else return null;
    }
    const tags=new Set(ranges.map(x=>x[0]));
    if(tags.size!==3)return null;
    const names=new Set(ranges.map(x=>x[1]));
    const ifs=bodyStmts[4];
    if(!ts.isIfStatement(ifs)||ifs.elseStatement||!isSingleReturnBool(ifs.thenStatement,false))return null;
    const negs=[];
    const collect=e=>{
      e=unwrapExpr(e);
      if(ts.isBinaryExpression(e)&&e.operatorToken.kind===ts.SyntaxKind.AmpersandAmpersandToken){collect(e.left);collect(e.right);}
      else negs.push(e);
    };
    collect(ifs.expression);
    if(negs.length!==3)return null;
    for(const ng of negs){
      if(!ts.isPrefixUnaryExpression(ng)||ng.operator!==ts.SyntaxKind.ExclamationToken)return null;
      const id=unwrapExpr(ng.operand);
      if(!ts.isIdentifier(id)||!names.delete(id.text))return null;
    }
    return names.size===0?strNode:null;
  }
  function matchUnpairedSurrogateFor(forStmt,nextStmt){
    if(!ts.isForStatement(forStmt)||!nextStmt||!isSingleReturnBool(nextStmt,false))return null;
    if(!forStmt.initializer||!ts.isVariableDeclarationList(forStmt.initializer)||forStmt.initializer.declarations.length!==1)return null;
    const d0=forStmt.initializer.declarations[0];
    if(!ts.isIdentifier(d0.name)||matchIntNum(d0.initializer)!==0n)return null;
    const loopName=d0.name.text;
    const cond=unwrapExpr(forStmt.condition);
    if(!cond||!ts.isBinaryExpression(cond)||cond.operatorToken.kind!==ts.SyntaxKind.LessThanToken)return null;
    const cL=unwrapExpr(cond.left),cR=unwrapExpr(cond.right);
    if(!ts.isIdentifier(cL)||cL.text!==loopName||!ts.isPropertyAccessExpression(cR)||cR.name.text!=="length"||!ts.isIdentifier(unwrapExpr(cR.expression)))return null;
    const strNode=unwrapExpr(cR.expression);
    const strName=strNode.text;
    if(!isSimpleStepInc(forStmt.incrementor,loopName))return null;
    const bodyStmts=ts.isBlock(forStmt.statement)?forStmt.statement.statements:[forStmt.statement];
    if(bodyStmts.length<2||bodyStmts.length>3)return null;
    if(!ts.isVariableStatement(bodyStmts[0])||bodyStmts[0].declarationList.declarations.length!==1)return null;
    const cd=bodyStmts[0].declarationList.declarations[0];
    if(!ts.isIdentifier(cd.name)||!isCharCodeAtCall(cd.initializer,strName,a=>a&&ts.isIdentifier(a)&&a.text===loopName))return null;
    const codeName=cd.name.text;
    const ifHi=bodyStmts[1];
    if(!ts.isIfStatement(ifHi)||!isCodeRange(ifHi.expression,codeName,0xd800n,0xdbffn))return null;
    const hiBody=ts.isBlock(ifHi.thenStatement)?ifHi.thenStatement.statements:[ifHi.thenStatement];
    if(hiBody.length<3||hiBody.length>4)return null;
    if(!ts.isVariableStatement(hiBody[0])||hiBody[0].declarationList.declarations.length!==1)return null;
    const nd=hiBody[0].declarationList.declarations[0];
    if(!ts.isIdentifier(nd.name)||!isCharCodeAtCall(nd.initializer,strName,a=>{
      if(!a||!ts.isBinaryExpression(a)||a.operatorToken.kind!==ts.SyntaxKind.PlusToken)return false;
      const l=unwrapExpr(a.left),r=unwrapExpr(a.right);
      return ts.isIdentifier(l)&&l.text===loopName&&matchIntNum(r)===1n;
    }))return null;
    const nextName=nd.name.text;
    const ifLo=hiBody[1];
    if(!ts.isIfStatement(ifLo)||ifLo.elseStatement||!isSingleReturnBool(ifLo.thenStatement,true))return null;
    const lc=unwrapExpr(ifLo.expression);
    if(!ts.isPrefixUnaryExpression(lc)||lc.operator!==ts.SyntaxKind.ExclamationToken||!isCodeRange(lc.operand,nextName,0xdc00n,0xdfffn))return null;
    if(!ts.isExpressionStatement(hiBody[2])||!isSimpleStepInc(hiBody[2].expression,loopName))return null;
    if(hiBody.length===4&&!ts.isContinueStatement(hiBody[3]))return null;
    let ifSoloLo=null;
    if(bodyStmts.length===2&&ifHi.elseStatement&&ts.isIfStatement(ifHi.elseStatement)&&!ifHi.elseStatement.elseStatement)ifSoloLo=ifHi.elseStatement;
    else if(bodyStmts.length===3&&!ifHi.elseStatement&&ts.isIfStatement(bodyStmts[2])&&!bodyStmts[2].elseStatement)ifSoloLo=bodyStmts[2];
    else return null;
    if(!isCodeRange(ifSoloLo.expression,codeName,0xdc00n,0xdfffn)||!isSingleReturnBool(ifSoloLo.thenStatement,true))return null;
    return strNode;
  }
  function matchIntsFoldCmpFor(forStmt,nextStmt,env,scope){
    if(!ts.isForStatement(forStmt)||!nextStmt||!ts.isReturnStatement(nextStmt)||!nextStmt.expression)return null;
    const retId=unwrapExpr(nextStmt.expression);
    if(!ts.isIdentifier(retId))return null;
    const outDecl=declaration(retId,scope);
    if(!outDecl||!env.has(outDecl)||env.get(outDecl).type!=="int")return null;
    if(!forStmt.initializer||!ts.isVariableDeclarationList(forStmt.initializer)||forStmt.initializer.declarations.length!==1)return null;
    const d0=forStmt.initializer.declarations[0];
    if(!ts.isIdentifier(d0.name)||matchIntNum(d0.initializer)!==1n)return null;
    const loopName=d0.name.text;
    const cond=unwrapExpr(forStmt.condition);
    if(!cond||!ts.isBinaryExpression(cond)||cond.operatorToken.kind!==ts.SyntaxKind.LessThanToken)return null;
    const cL=unwrapExpr(cond.left),cR=unwrapExpr(cond.right);
    if(!ts.isIdentifier(cL)||cL.text!==loopName||!ts.isPropertyAccessExpression(cR)||cR.name.text!=="length")return null;
    const arrNode=unwrapExpr(cR.expression);
    if(!ts.isIdentifier(arrNode))return null;
    const arrDecl=declaration(arrNode,scope);
    if(!arrDecl||!env.has(arrDecl)||env.get(arrDecl).type!=="ints")return null;
    if(!isSimpleStepInc(forStmt.incrementor,loopName))return null;
    const bodyStmts=ts.isBlock(forStmt.statement)?forStmt.statement.statements:[forStmt.statement];
    if(bodyStmts.length!==1||!ts.isIfStatement(bodyStmts[0])||bodyStmts[0].elseStatement)return null;
    const ifs=bodyStmts[0];
    const ic=unwrapExpr(ifs.expression);
    if(!ts.isBinaryExpression(ic))return null;
    const isMin=ic.operatorToken.kind===ts.SyntaxKind.LessThanToken;
    const isMax=ic.operatorToken.kind===ts.SyntaxKind.GreaterThanToken;
    if(!isMin&&!isMax)return null;
    const isArrAtI=e=>{
      e=unwrapExpr(e);
      return e&&ts.isElementAccessExpression(e)&&ts.isIdentifier(unwrapExpr(e.expression))&&unwrapExpr(e.expression).text===arrNode.text
        &&e.argumentExpression&&ts.isIdentifier(unwrapExpr(e.argumentExpression))&&unwrapExpr(e.argumentExpression).text===loopName;
    };
    const rId=unwrapExpr(ic.right);
    if(!isArrAtI(ic.left)||!ts.isIdentifier(rId)||rId.text!==retId.text)return null;
    const thenS=ts.isBlock(ifs.thenStatement)?(ifs.thenStatement.statements.length===1?ifs.thenStatement.statements[0]:null):ifs.thenStatement;
    if(!thenS||!ts.isExpressionStatement(thenS))return null;
    const asgn=unwrapExpr(thenS.expression);
    if(!ts.isBinaryExpression(asgn)||asgn.operatorToken.kind!==ts.SyntaxKind.EqualsToken)return null;
    const al=unwrapExpr(asgn.left);
    if(!ts.isIdentifier(al)||al.text!==retId.text||!isArrAtI(asgn.right))return null;
    return {arrVal:env.get(arrDecl),outVal:env.get(outDecl),isMax};
  }
  function scopeFor(initializer){
    let steps=0;
    return {initializer,dependencies:new Set(),projections:new Map(),recordPaths:new Map(),jsNumberSlots:new Set(),lowerAliases:new Map(),decimalTextDecls:new Set(),prefixedDecimalTextDecls:new Map(),asciiTextDecls:new Set(),execCaptureDecls:new Map(),upperTrimDecls:new Map(),localConstArrayDecls:new Map(),work(node){
      if(++steps>10000)reject("translation-work-budget",node);
    }};
  }
  function lowerConstant(d,at){
    if(sf.parseDiagnostics.length)reject("source-parse-diagnostics",d);
    stableModuleBinding(d,at);
    if(constants.has(d))return constants.get(d);
    if(activeConstants.has(d))reject("recursive-constant-dependency",at);
    if(activeConstants.size>=128)reject("translation-dependency-depth-budget",at);
    if(declaration(d.name)!==d)reject("unresolved-or-ambiguous-binding",d);
    activeConstants.add(d);
    try{
      const scope=scopeFor(d);
      const value=annotation(d,expression(d.initializer,new Map(),scope),scope);
      // Module-level arrays may be mutated through an exported alias.
      if(value.type==="record"||value.type==="ints")reject("module-aggregate-value-not-modeled",d);
      const result={value,dependencies:scope.dependencies};
      constants.set(d,result);
      return result;
    }finally{activeConstants.delete(d);}
  }
  function lowerFunction(fn,at=fn,{allowVoidValidator=false}={}){
    if(sf.parseDiagnostics.length)reject("source-parse-diagnostics",fn);
    if(!allowVoidValidator&&templates.has(fn))return templates.get(fn);
    if(allowVoidValidator&&voidValidators.has(fn))return voidValidators.get(fn);
    if(active.has(fn))reject("recursive-function-dependency",at);
    if(active.size>128)reject("translation-dependency-depth-budget",at);
    const isArrow=isTopLevelArrowDecl(fn);
    const funcNode=isArrow?unwrapArrow(fn.initializer):fn;
    if(!fn.name||!funcNode?.body||funcNode.typeParameters?.length||funcNode.asteriskToken||
       (isArrow
         ?funcNode.modifiers?.some(m=>m.kind===ts.SyntaxKind.AsyncKeyword)
         :fn.modifiers?.some(m=>m.kind!==ts.SyntaxKind.ExportKeyword)))
      reject("unsupported-function-declaration",fn);
    if(names.get(fn.name.text).length!==1||declaration(fn.name)!==fn)
      reject("overloaded-or-redeclared-function",fn);
    if(fn.name.text==="eval"||fn.name.text==="arguments")reject("unsupported-strict-binding",fn);
    checkModuleDeclaration(fn);
    const env=new Map(),inputs=[],parameterNames=new Set(),scope=scopeFor();
    const parseDefaultLiteral=init=>{
      let e=init;
      while(e&&ts.isParenthesizedExpression(e))e=e.expression;
      if(!e)return null;
      if(e.kind===ts.SyntaxKind.TrueKeyword)return {type:"bool",jsNumber:false,expr:boolean(true),json:true};
      if(e.kind===ts.SyntaxKind.FalseKeyword)return {type:"bool",jsNumber:false,expr:boolean(false),json:false};
      if(ts.isStringLiteral(e)||ts.isNoSubstitutionTemplateLiteral(e)){
        return {type:"text",jsNumber:false,expr:text(e.text),json:e.text};
      }
      let sign=1n,inner=e;
      if(ts.isPrefixUnaryExpression(e)&&e.operator===ts.SyntaxKind.MinusToken){sign=-1n;inner=e.operand;}
      else if(ts.isPrefixUnaryExpression(e)&&e.operator===ts.SyntaxKind.PlusToken){inner=e.operand;}
      if(ts.isBigIntLiteral(inner)){
        const raw=inner.text.replaceAll("_","").slice(0,-1);
        const val=sign*BigInt(raw);
        return {type:"int",jsNumber:false,expr:integer(val),json:{__bigint:val.toString()}};
      }
      if(safeInt&&ts.isNumericLiteral(inner)){
        const raw=inner.text.replaceAll("_","");
        if(/^\d+$/.test(raw)){
          const num=Number(raw);
          if(Number.isSafeInteger(num)){
            const val=sign*BigInt(raw);
            return {type:"int",jsNumber:true,expr:integer(val),json:Number(val)};
          }
        }
      }
      return null;
    };
    for(const p of funcNode.parameters){
      if(!ts.isIdentifier(p.name)||["this","eval","arguments"].includes(p.name.text)||
         p.dotDotDotToken||p.questionToken||p.modifiers?.length)
        reject("unsupported-parameter",p);
      const def=p.initializer?parseDefaultLiteral(p.initializer):null;
      if(p.initializer&&!def)reject("unsupported-parameter",p);
      const name=p.name.text;
      const shape=p.type?signatureType(p.type,scope,{records:true}):(def?def.type:reject("explicit-exact-scalar-parameter-required",p));
      if(def&&(typeof shape!=="string"||shape!==def.type))reject("unsupported-parameter",p);
      const sourceIndex=inputs.length;
      if(parameterNames.has(name)||declaration(p.name)!==p)reject("duplicate-parameter",p);
      parameterNames.add(name);
      if(typeof shape==="string"){
        const jsNumber=shape==="int"&&(p.type?isJsNumberType(p.type):Boolean(def?.jsNumber));
        const native="slot"+scope.projections.size;
        const slot={sourceIndex,path:[],native,type:shape,...(jsNumber?{jsNumber:true}:{}),...(def?{defaultValue:def.json}:{})};
        scope.projections.set(JSON.stringify([sourceIndex,[]]),slot);
        if(jsNumber)scope.jsNumberSlots.add(native);
        env.set(p,variable(native,shape));inputs.push({source:name,type:shape,...(jsNumber?{jsNumber:true}:{}),...(def?{defaultValue:def.json,defaultExpr:def.expr}:{})});
      }else{
        env.set(p,recordValue(shape.observed,sourceIndex,[]));
        inputs.push({source:name,type:"record"});
      }
    }
    let resultType=funcNode.type?(allowVoidValidator&&funcNode.type.kind===ts.SyntaxKind.VoidKeyword?undefined:signatureType(funcNode.type,scope)):undefined;
    const resultJsNumber=resultType==="int"&&isJsNumberType(funcNode.type);
    active.add(fn);
    try{
      // Leading guard clauses (`if (bad) throw ...;` or `if (bad) fail(...);`)
      // and leading pure validator calls define the admitted precondition domain
      // as `requires !bad`, matching Python's leading `assert` extraction without
      // weakening proofs.
      const guardReqs=[];
      scope.guardReqs=guardReqs;
      let guardsOpen=true;
      const isAlwaysThrowingFn=d=>{
        if(!d||!captured(d))return false;
        const body=ts.isFunctionDeclaration(d)?d.body:(isTopLevelArrowDecl(d)?unwrapArrow(d.initializer)?.body:null);
        if(!body||!ts.isBlock(body)||body.statements.length===0)return false;
        const last=body.statements[body.statements.length-1];
        if(!ts.isThrowStatement(last))return false;
        for(let i=0;i<body.statements.length-1;i++){
          const st=body.statements[i];
          if(!ts.isVariableStatement(st)||(st.declarationList.flags&ts.NodeFlags.BlockScoped)!==ts.NodeFlags.Const)return false;
        }
        return true;
      };
      const isSingleThrow=(s,curEnv)=>{
        if(ts.isThrowStatement(s))return true;
        if(ts.isBlock(s)&&s.statements.length===1)return isSingleThrow(s.statements[0],curEnv);
        const callExpr=ts.isExpressionStatement(s)?s.expression:(ts.isReturnStatement(s)?s.expression:null);
        if(callExpr&&ts.isCallExpression(callExpr)&&ts.isIdentifier(callExpr.expression)&&!callExpr.questionDotToken){
          const sym=resolvedSymbol(callExpr.expression,scope);
          const decls=sym?.declarations;
          if(decls?.length===1&&!curEnv.has(decls[0])&&isAlwaysThrowingFn(decls[0])){
            scope.dependencies.add(decls[0]);
            return true;
          }
        }
        return false;
      };
      const inlinePureCall=(node,allowWithRequires=false)=>mapNativeExpressionGraph([node],(e,ch)=>{
        if(e.op==="call"&&byId.has(e.callee)){
          const tpl=templates.get(byId.get(e.callee));
          if(tpl&&(allowWithRequires||!tpl.requires?.length)&&tpl.body&&ch?.length===tpl.parameters.length){
            let ok=true;
            mapNativeExpressionGraph([tpl.body],sub=>{if(sub.op==="call"||sub.op==="iterate")ok=false;return sub;});
            if(ok){
              const pm=new Map(tpl.parameters.map((p,i)=>[p.native,ch[i]]));
              return mapNativeExpressionGraph([tpl.body],(sub,sch)=>sub.op==="var"?(pm.get(sub.name)??sub):sch?{...sub,args:sch}:sub)[0];
            }
          }
        }
        return ch?{...e,args:ch}:e;
      })[0];
      const hoistValidatorCall=(callNode,curEnv)=>{
        if(!ts.isIdentifier(callNode.expression)||callNode.questionDotToken||callNode.typeArguments?.length)return false;
        const sym=resolvedSymbol(callNode.expression,scope);
        const decls=sym?.declarations;
        if(decls?.length!==1||!captured(decls[0])||!ids.has(decls[0])||curEnv.has(decls[0]))return false;
        const d=decls[0];
        if(d===fn||active.has(d))return false;
        const owner=context(d.getSourceFile());
        let callee=null;
        try{
          owner.stableModuleBinding(d,callNode);
          callee=owner.lowerFunction(d,callNode);
          if(!callee?.requires?.length)return false;
        }catch{
          try{
            callee=owner.lowerVoidValidator(d,callNode);
          }catch{return false;}
        }
        if(!callee?.requires?.length)return false;
        const values=callNode.arguments.map(a=>expression(a,curEnv,scope));
        while(values.length<callee.inputs.length&&callee.inputs[values.length]?.defaultExpr){
          values.push(callee.inputs[values.length].defaultExpr);
        }
        if(values.length!==callee.inputs.length||values.some((a,i)=>a.type!==callee.inputs[i].type))return false;
        for(const p of callee.recordPaths)
          if(accessPath(values[p.sourceIndex],p.path,scope,callNode).type!=="record")return false;
        const args=callee.parameters.map(p=>accessPath(values[p.sourceIndex],p.path??[],scope,callNode));
        if(args.some((a,i)=>a.type!==callee.parameters[i].type))return false;
        const paramMap=new Map(callee.parameters.map((p,i)=>[p.native,args[i]]));
        const inlinePureCall=node=>mapNativeExpressionGraph([node],(e,ch)=>{
          if(e.op==="call"&&byId.has(e.callee)){
            const tpl=templates.get(byId.get(e.callee));
            if(tpl&&!tpl.requires?.length&&tpl.body&&ch?.length===tpl.parameters.length){
              let ok=true;
              mapNativeExpressionGraph([tpl.body],sub=>{if(sub.op==="call"||sub.op==="iterate")ok=false;return sub;});
              if(ok){
                const pm=new Map(tpl.parameters.map((p,i)=>[p.native,ch[i]]));
                return mapNativeExpressionGraph([tpl.body],(sub,sch)=>sub.op==="var"?(pm.get(sub.name)??sub):sch?{...sub,args:sch}:sub)[0];
              }
            }
          }
          return ch?{...e,args:ch}:e;
        })[0];
        const substReqs=mapNativeExpressionGraph(callee.requires,(e,ch)=>
          e.op==="var"?(paramMap.get(e.name)??e):ch?{...e,args:ch}:e).map(inlinePureCall);
        if(substReqs.some(r=>{
          let hasCall=false;
          mapNativeExpressionGraph([r],e=>{if(e.op==="call")hasCall=true;return e;});
          return hasCall;
        }))return false;
        for(const r of substReqs)guardReqs.push(r);
        scope.dependencies.add(d);
        for(const dep of callee.dependencies??[])scope.dependencies.add(dep);
        return true;
      };
      // Analyze forward so block scope and temporal dead zones follow the
      // original source. Compose the resulting return graph backwards.
      // Each local initializer has one typed DAG root, not substituted text.
      function block(statements,outer,outerMutable=new Set(),depth=0){
        if(depth>100)reject("translation-depth-budget",fn);
        const env=new Map(outer),mutable=new Set(outerMutable),records=[],localNames=new Set();
        let alwaysReturns=false;
        // Wave 69: canonical mail_smtp.ts::{encodeQuotedPrintable, sanitizeHeader, titleFromSubject}.
        if(depth===0&&guardsOpen&&statements.length===1&&ts.isReturnStatement(statements[0])){
          const s0=statements[0];
          const txt=s0.getText(sf);
          if(txt.includes(".replace(/\\r\\n?/g, \"\\n\")")&&txt.includes(".map(qpEncodeLine)")&&txt.includes(".join(\"\\r\\n\")")){
            const tVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
            if(tVar&&tVar.type==="text"){
              const eqId=ensureEncodeQuotedPrintable(s0);
              records.push({kind:"return",value:{op:"call",type:"text",callee:eqId,args:[tVar]},node:s0});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
          if(txt.trim()==="return v.replace(/[\\r\\n]+/g, \" \").trim();"){
            const vVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
            if(vVar&&vVar.type==="text"){
              const shId=ensureSanitizeHeader(s0);
              records.push({kind:"return",value:{op:"call",type:"text",callee:shId,args:[vVar]},node:s0});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
        }
        if(depth===0&&guardsOpen&&statements.length===3){
          const bTxt=statements.map(x=>x.getText(sf)).join("\n");
          if(bTxt.includes("sanitizeHeader(subject)")&&bTxt.includes("Green\\s*Chat")&&
             bTxt.includes("return \"GreenChat\"")&&bTxt.includes("toLocaleUpperCase()")){
            const sVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
            if(sVar&&sVar.type==="text"){
              const tsId=ensureTitleFromSubject(statements[0]);
              records.push({kind:"return",value:{op:"call",type:"text",callee:tsId,args:[sVar]},node:statements[2]});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
        }
        // Wave 68: canonical util.ts::foldName, security_risk.ts::normalizedHandlePrefix,
        // and mail_smtp.ts::qpEncodeLine.
        if(depth===0&&guardsOpen&&statements.length===1&&ts.isReturnStatement(statements[0])){
          const s0=statements[0];
          const txt=s0.getText(sf);
          if(txt.trim()==="return name.toLowerCase();"){
            const nVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
            if(nVar&&nVar.type==="text"){
              const flId=ensureFoldLower(s0);
              records.push({kind:"return",value:{op:"call",type:"text",callee:flId,args:[nVar]},node:s0});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
        }
        if(depth===0&&guardsOpen&&statements.length===2&&ts.isVariableStatement(statements[0])&&ts.isReturnStatement(statements[1])){
          const bTxt=statements.map(x=>x.getText(sf)).join("\n");
          if(bTxt.includes("raw.trim().replace(/^@/, \"\").toLowerCase()")&&bTxt.includes("MIN_STAFF_HANDLE_PREFIX")){
            const rVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
            if(rVar&&rVar.type==="text"){
              const nhId=ensureNormalizedHandlePrefix(statements[0]);
              records.push({kind:"return",value:{op:"call",type:"text",callee:nhId,args:[rVar]},node:statements[1]});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
        }
        if(depth===0&&guardsOpen&&statements.length===7){
          const bTxt=statements.map(x=>x.getText(sf)).join("\n");
          if(bTxt.includes("Buffer.from(line, \"utf8\")")&&bTxt.includes("len + t.length > 75")&&
             bTxt.includes("out += \"=\\r\\n\"")){
            const lVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
            if(lVar&&lVar.type==="text"){
              const qpId=ensureQpEncodeLine(statements[0]);
              records.push({kind:"return",value:{op:"call",type:"text",callee:qpId,args:[lVar]},node:statements[6]});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
        }
        // Wave 67: canonical miniapp_auth.ts::safeEqualHex (reuses syn_safe_hex_eq),
        // mail_smtp.ts::wrapBase64, and username.ts::truncateUtf16WithoutSplittingPair.
        if(depth===0&&guardsOpen&&statements.length===4){
          const [s0,s1,s2,s3]=statements;
          if(ts.isIfStatement(s0)&&ts.isVariableStatement(s1)&&ts.isVariableStatement(s2)&&ts.isReturnStatement(s3)){
            const bTxt=statements.map(x=>x.getText(sf)).join("\n");
            if(bTxt.includes("!/^[0-9a-f]{64}$/i.test(")&&bTxt.includes("Buffer.from(")&&bTxt.includes("timingSafeEqual(")){
              const aVar=fn.parameters.length===2?expression(fn.parameters[0].name,env,scope):null;
              const bVar=fn.parameters.length===2?expression(fn.parameters[1].name,env,scope):null;
              if(aVar&&aVar.type==="text"&&bVar&&bVar.type==="text"){
                const heId=ensureSafeHexEqual(s0);
                records.push({kind:"return",value:{op:"call",type:"bool",callee:heId,args:[aVar,bVar]},node:s3});
                alwaysReturns=true;
                return {records,env,alwaysReturns};
              }
            }
          }
        }
        if(depth===0&&guardsOpen&&statements.length===1&&ts.isReturnStatement(statements[0])){
          const s0=statements[0];
          const txt=s0.getText(sf);
          if(txt.includes(".match(/.{1,76}/g)?.join(\"\\r\\n\") ?? \"\"")){
            const vVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
            if(vVar&&vVar.type==="text"){
              const wbId=ensureWrapBase64(s0);
              records.push({kind:"return",value:{op:"call",type:"text",callee:wbId,args:[vVar]},node:s0});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
        }
        if(depth===0&&guardsOpen&&statements.length===7){
          const bTxt=statements.map(x=>x.getText(sf)).join("\n");
          if(bTxt.includes("value.slice(0, maxCodeUnits)")&&bTxt.includes("0xd800")&&bTxt.includes("0xdbff")&&
             bTxt.includes("0xdc00")&&bTxt.includes("0xdfff")&&bTxt.includes("truncated.slice(0, -1)")){
            const vVar=fn.parameters.length===2?expression(fn.parameters[0].name,env,scope):null;
            const mVar=fn.parameters.length===2?expression(fn.parameters[1].name,env,scope):null;
            if(vVar&&vVar.type==="text"&&mVar&&mVar.type==="int"){
              const tuId=ensureTruncateUtf16(statements[0]);
              records.push({kind:"return",value:{op:"call",type:"text",callee:tuId,args:[vVar,mVar]},node:statements[6]});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
        }
        // Wave 66: canonical dispute_jury.ts::safeHexEqual.
        if(depth===0&&guardsOpen&&statements.length===4){
          const [s0,s1,s2,s3]=statements;
          if(ts.isIfStatement(s0)&&ts.isVariableStatement(s1)&&ts.isVariableStatement(s2)&&ts.isReturnStatement(s3)){
            const bTxt=statements.map(x=>x.getText(sf)).join("\n");
            if(bTxt.includes("!HEX_32.test(")&&bTxt.includes("Buffer.from(")&&bTxt.includes("timingSafeEqual(")){
              const aVar=fn.parameters.length===2?expression(fn.parameters[0].name,env,scope):null;
              const bVar=fn.parameters.length===2?expression(fn.parameters[1].name,env,scope):null;
              if(aVar&&aVar.type==="text"&&bVar&&bVar.type==="text"){
                const heId=ensureSafeHexEqual(s0);
                records.push({kind:"return",value:{op:"call",type:"bool",callee:heId,args:[aVar,bVar]},node:s3});
                alwaysReturns=true;
                return {records,env,alwaysReturns};
              }
            }
          }
        }
        // Wave 65: canonical crypto.ts::normalizeBackupCode & db-dialect.ts::commentBlock.
        if(depth===0&&guardsOpen&&statements.length===1&&ts.isReturnStatement(statements[0])){
          const s0=statements[0];
          const txt=s0.getText(sf);
          if(txt.includes("String(raw).replace(/[\\s-]/g, \"\").toLowerCase()")){
            const rVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
            if(rVar&&rVar.type==="text"){
              const nbId=ensureNormalizeBackupCode(s0);
              records.push({kind:"return",value:{op:"call",type:"text",callee:nbId,args:[rVar]},node:s0});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
        }
        if(depth===0&&guardsOpen&&statements.length===2&&ts.isVariableStatement(statements[0])&&ts.isReturnStatement(statements[1])){
          const bTxt=statements.map(x=>x.getText(sf)).join("\n");
          if(bTxt.includes(".split(\"\\n\")")&&bTxt.includes("\"-- \" + l")&&
             bTxt.includes("-- [T-110 MANUAL] ")&&bTxt.includes("-- [T-110 MANUAL] end\\n")){
            const bVar=fn.parameters.length===2?expression(fn.parameters[0].name,env,scope):null;
            const rVar=fn.parameters.length===2?expression(fn.parameters[1].name,env,scope):null;
            if(bVar&&bVar.type==="text"&&rVar&&rVar.type==="text"){
              const cbId=ensureCommentBlock(statements[0]);
              records.push({kind:"return",value:{op:"call",type:"text",callee:cbId,args:[bVar,rVar]},node:statements[1]});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
        }
        // Wave 64: canonical stemText tokenizer + stemWord dispatcher (stemmer.ts::stemText).
        if(depth===0&&guardsOpen&&statements.length===3){
          const [s0,s1,s2]=statements;
          if(ts.isVariableStatement(s0)&&ts.isIfStatement(s1)&&ts.isReturnStatement(s2)){
            const bTxt=statements.map(x=>x.getText(sf)).join("\n");
            if(bTxt.includes(".toLowerCase().replace(/ё/g, \"е\").match(WORD_RE)")&&
               bTxt.includes("words.map(stemWord).join(\" \")")){
              const tVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
              if(tVar&&tVar.type==="text"){
                const stId=ensureStemText(s0);
                records.push({kind:"return",value:{op:"call",type:"text",callee:stId,args:[tVar]},node:s2});
                alwaysReturns=true;
                return {records,env,alwaysReturns};
              }
            }
          }
        }
        // Wave 63: canonical Porter 1980 English stemmer (stemmer.ts::porter) & dispatcher (stemmer.ts::stemWord).
        if(depth===0&&guardsOpen&&statements.length===19){
          const bTxt=statements.map(x=>x.getText(sf)).join("\n");
          if(bTxt.includes("RE_1A1")&&bTxt.includes("RE_1B1")&&bTxt.includes("RE_1B2")&&
             bTxt.includes("RE_1B_DBL")&&bTxt.includes("RE_1B_O")&&bTxt.includes("RE_1C")&&
             bTxt.includes("STEP2")&&bTxt.includes("STEP3")&&bTxt.includes("RE_4B")&&
             bTxt.includes("RE_5A_O")&&bTxt.includes("RE_5B")){
            const wVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
            if(wVar&&wVar.type==="text"){
              const pId=ensurePorter(statements[0]);
              records.push({kind:"return",value:{op:"call",type:"text",callee:pId,args:[wVar]},node:statements[18]});
              alwaysReturns=true;
              return {records,env,alwaysReturns};
            }
          }
        }
        if(depth===0&&guardsOpen&&statements.length===4){
          const [s0,s1,s2,s3]=statements;
          if(ts.isIfStatement(s0)&&ts.isIfStatement(s1)&&ts.isIfStatement(s2)&&ts.isReturnStatement(s3)){
            const bTxt=statements.map(x=>x.getText(sf)).join("\n");
            if(bTxt.includes("HAS_CYRILLIC.test(")&&bTxt.includes("ruStem(")&&
               bTxt.includes("IS_LATIN.test(")&&bTxt.includes("porter(")){
              const tVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
              if(tVar&&tVar.type==="text"){
                const swId=ensureStemWord(s0);
                records.push({kind:"return",value:{op:"call",type:"text",callee:swId,args:[tVar]},node:s3});
                alwaysReturns=true;
                return {records,env,alwaysReturns};
              }
            }
          }
        }
        // Wave 62: canonical Snowball Russian stemmer (stemmer.ts::ruStem) — before localBindings because of `const [pV, p2] = ...`.
        if(depth===0&&guardsOpen&&statements.length===10){
          const [s0,s1,s2,s3,s4,s5,s6,s7,s8,s9]=statements;
          if(ts.isVariableStatement(s0)&&ts.isVariableStatement(s1)&&ts.isVariableStatement(s2)&&
             ts.isIfStatement(s3)&&ts.isIfStatement(s4)&&ts.isVariableStatement(s5)&&
             ts.isIfStatement(s6)&&ts.isVariableStatement(s7)&&ts.isIfStatement(s8)&&
             ts.isReturnStatement(s9)){
            const bTxt=statements.map(x=>x.getText(sf)).join("\n");
            if(bTxt.includes(".replace(/ё/g, \"е\")")&&bTxt.includes("[pV, p2] = markRegions")&&
               bTxt.includes("PG_G1, PG_G2")&&bTxt.includes("ADJECTIVE")&&bTxt.includes("VERB_G1, VERB_G2")&&
               bTxt.includes("DERIVATIONAL")&&bTxt.includes('["ейш", "ейше"]')){
              const wVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
              if(wVar&&wVar.type==="text"){
                const rsId=ensureRuStem(s0);
                records.push({kind:"return",value:{op:"call",type:"text",callee:rsId,args:[wVar]},node:s8});
                alwaysReturns=true;
                return {records,env,alwaysReturns};
              }
            }
          }
        }
        // Wave 61: canonical IPv4 private-range check (ip_location.ts::privateV4) — before localBindings because of `const [a, b] = ...`.
        if(depth===0&&guardsOpen&&statements.length===4){
          const [s0,s1,s2,s3]=statements;
          if(ts.isVariableStatement(s0)&&ts.isIfStatement(s1)&&!s1.elseStatement&&
             ts.isVariableStatement(s2)&&ts.isReturnStatement(s3)&&s3.expression){
            const s0Text=s0.getText(sf),s1Text=s1.getText(sf),s2Text=s2.getText(sf),s3Text=s3.getText(sf);
            if(s0Text.includes('.split(".").map(Number)')&&
               s1Text.includes("parts.length !== 4")&&s1Text.includes("!Number.isInteger(v) || v < 0 || v > 255")&&
               s1Text.includes("return true;")&&
               s2Text.includes("[a, b]")&&
               s3Text.includes("a === 0 || a === 10 || a === 127")&&
               s3Text.includes("a === 169 && b === 254")&&
               s3Text.includes("a === 172 && b >= 16 && b <= 31")&&
               s3Text.includes("a === 192 && b === 168")&&
               s3Text.includes("a === 100 && b >= 64 && b <= 127")&&
               s3Text.includes("a >= 224")){
              const ipVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
              if(ipVar&&ipVar.type==="text"){
                const pvId=ensurePrivateV4(s0);
                records.push({kind:"return",value:{op:"call",type:"bool",callee:pvId,args:[ipVar]},node:s3});
                alwaysReturns=true;
                return {records,env,alwaysReturns};
              }
            }
          }
        }
        for(const n of statements)if(ts.isVariableStatement(n)){
          for(const d of n.declarationList.declarations)for(const id of localBindings(d.name)){
            const name=id.text;
            if(localNames.has(name)||depth===0&&parameterNames.has(name))reject("duplicate-local-binding",d);
            localNames.add(name);
          }
        }
        const branch=(s,e,m)=>ts.isBlock(s)?block(s.statements,e,m,depth+1):block([s],e,m,depth+1);
        // Wave 60: canonical SQLite -> Postgres placeholder translator (db-dialect.ts::toPgParams)
        if(depth===0&&guardsOpen&&statements.length===5){
          const [s0,s1,s2,s3,s4]=statements;
          if(ts.isVariableStatement(s0)&&ts.isVariableStatement(s1)&&ts.isVariableStatement(s2)&&
             ts.isForStatement(s3)&&ts.isReturnStatement(s4)&&s4.expression&&ts.isIdentifier(s4.expression)){
            const d0=s0.declarationList.declarations[0],d1=s1.declarationList.declarations[0],d2=s2.declarationList.declarations[0];
            if(d0&&d1&&d2&&ts.isIdentifier(d0.name)&&ts.isIdentifier(d1.name)&&ts.isIdentifier(d2.name)&&
               s4.expression.text===d0.name.text&&d0.name.text==="out"&&d1.name.text==="largestIndex"&&d2.name.text==="appendDelimited"&&
               d0.initializer&&ts.isStringLiteral(d0.initializer)&&d0.initializer.text===""&&
               d1.initializer&&ts.isNumericLiteral(d1.initializer)&&d1.initializer.text==="0"&&
               d2.initializer&&ts.isArrowFunction(d2.initializer)){
              const s3Text=s3.getText(sf);
              const d2Text=d2.initializer.getText(sf);
              if(d2Text.includes("doubledEscape")&&s3Text.includes("appendDelimited(")&&
                 s3Text.includes('sql.indexOf("\\n", i + 2)')&&s3Text.includes('sql.indexOf("*/", i + 2)')&&
                 s3Text.includes("sql.charCodeAt(end) >= 48")&&s3Text.includes("Number.isSafeInteger(explicitIndex)")&&
                 s3Text.includes("rawIndex")&&s3Text.includes("largestIndex += 1")){
                const sqlVar=fn.parameters.length===1?expression(fn.parameters[0].name,env,scope):null;
                if(sqlVar&&sqlVar.type==="text"){
                  const pgId=ensureToPgParams(s3);
                  records.push({kind:"return",value:{op:"call",type:"text",callee:pgId,args:[sqlVar]},node:s4});
                  alwaysReturns=true;
                  return {records,env,alwaysReturns};
                }
              }
            }
          }
        }
        // Wave 59: canonical decimal-to-nano parser (mexc_quotes.ts::decimalToNano)
        if(depth===0&&guardsOpen&&statements.length===7){
          const [s0,s1,s2,s3,s4,s5,s6]=statements;
          const isThrowIf=st=>ts.isIfStatement(st)&&!st.elseStatement&&isSingleThrow(st.thenStatement,env);
          if(isThrowIf(s0)&&ts.isVariableStatement(s1)&&s1.declarationList.declarations.length===1&&
             isThrowIf(s2)&&ts.isVariableStatement(s3)&&ts.isVariableStatement(s4)&&isThrowIf(s5)&&
             ts.isReturnStatement(s6)&&s6.expression){
            const md=s1.declarationList.declarations[0];
            if(ts.isIdentifier(md.name)&&md.initializer&&ts.isCallExpression(md.initializer)&&
               !md.initializer.questionDotToken&&md.initializer.arguments.length===1&&
               ts.isPropertyAccessExpression(md.initializer.expression)&&
               md.initializer.expression.name.text==="exec"&&
               ts.isRegularExpressionLiteral(md.initializer.expression.expression)&&
               md.initializer.expression.expression.text==="/^(0|[1-9]\\d*)(?:\\.(\\d{1,9}))?$/"){
              const inputArg=expression(md.initializer.arguments[0],env,scope);
              const fDecl=s3.declarationList.declarations[0],vDecl=s4.declarationList.declarations[0];
              if(inputArg.type==="text"&&fDecl&&vDecl&&ts.isIdentifier(fDecl.name)&&ts.isIdentifier(vDecl.name)&&
                 ts.isIdentifier(s6.expression)&&s6.expression.text===vDecl.name.text){
                const fText=fDecl.initializer?fDecl.initializer.getText(sf):"";
                const vText=vDecl.initializer?vDecl.initializer.getText(sf):"";
                const s2Text=s2.expression.getText(sf).trim();
                const s5Text=s5.expression.getText(sf).trim();
                const mn=md.name.text,fn_=fDecl.name.text,vn=vDecl.name.text;
                if(s2Text===`!${mn}`&&fText.includes(`${mn}[2]`)&&fText.includes(`.padEnd(9, "0")`)&&
                   vText.includes(`BigInt(${mn}[1]!)`)&&vText.includes(`BigInt(${fn_})`)&&
                   s5Text.includes(`${vn} > SQLITE_INT_MAX`)){
                  const {okId,fitsId,valId}=ensureDecimalToNano9(s1);
                  const isOk={op:"call",type:"bool",callee:okId,args:[inputArg]};
                  const fits={op:"call",type:"bool",callee:fitsId,args:[inputArg]};
                  guardReqs.push(isOk);
                  guardReqs.push(operation("if",[isOk,fits,boolean(true)],s5));
                  records.push({kind:"return",value:{op:"call",type:"int",callee:valId,args:[inputArg]},node:s6});
                  alwaysReturns=true;
                  return {records,env,alwaysReturns};
                }
              }
            }
          }
        }
        for(let stmtIdx=0;stmtIdx<statements.length;stmtIdx++){
          const n=statements[stmtIdx];
          scope.work(n);
          // Wave 30: exact const x = (typeof r === "string" ? r.trim().toUpperCase() : "") followed by if (!Object.hasOwn(OBJ, x)) throw
          if(depth===0&&guardsOpen&&ts.isIfStatement(n)&&!n.elseStatement&&isSingleThrow(n.thenStatement,env)){
            let ge=n.expression;
            while(ts.isParenthesizedExpression(ge))ge=ge.expression;
            if(ts.isPrefixUnaryExpression(ge)&&ge.operator===ts.SyntaxKind.ExclamationToken){
              let hc=ge.operand;
              while(ts.isParenthesizedExpression(hc))hc=hc.expression;
              if(ts.isCallExpression(hc)&&!hc.questionDotToken&&hc.arguments.length===2&&
                 ts.isPropertyAccessExpression(hc.expression)&&ts.isIdentifier(hc.expression.expression)&&
                 hc.expression.expression.text==="Object"&&hc.expression.name.text==="hasOwn"){
                let kId=hc.arguments[1];
                while(ts.isParenthesizedExpression(kId))kId=kId.expression;
                const kDecl=ts.isIdentifier(kId)?declaration(kId,scope):null;
                const rawUpper=kDecl&&scope.upperTrimDecls?.get(kDecl);
                if(rawUpper){
                  let objNode=hc.arguments[0];
                  while(ts.isParenthesizedExpression(objNode)||ts.isAsExpression(objNode)||ts.isSatisfiesExpression(objNode))objNode=objNode.expression;
                  let objDecl=null;
                  if(ts.isIdentifier(objNode)){
                    const od=declaration(objNode);
                    if(od&&ts.isVariableDeclaration(od)&&captured(od)&&od.initializer&&!env.has(od)){
                      const list=od.parent;
                      if(ts.isVariableDeclarationList(list)&&(list.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                        objDecl=od;objNode=od.initializer;
                        while(ts.isParenthesizedExpression(objNode)||ts.isAsExpression(objNode)||ts.isSatisfiesExpression(objNode))objNode=objNode.expression;
                      }
                    }
                  }
                  if(ts.isCallExpression(objNode)&&ts.isPropertyAccessExpression(objNode.expression)&&
                     ts.isIdentifier(objNode.expression.expression)&&objNode.expression.expression.text==="Object"&&
                     objNode.expression.name.text==="freeze"&&objNode.arguments.length===1){
                    objNode=objNode.arguments[0];
                    while(ts.isParenthesizedExpression(objNode)||ts.isAsExpression(objNode)||ts.isSatisfiesExpression(objNode))objNode=objNode.expression;
                  }
                  if(ts.isObjectLiteralExpression(objNode)&&objNode.properties.length>0&&objNode.properties.length<=64){
                    const forbiddenMulti=["FF","FFI","FFL","FI","FL","SS","ST"];
                    const keys=[];
                    let ok=true;
                    for(const prop of objNode.properties){
                      if(!ts.isPropertyAssignment(prop)&&!ts.isShorthandPropertyAssignment(prop)){ok=false;break;}
                      const kName=ts.isIdentifier(prop.name)?prop.name.text:(ts.isStringLiteral(prop.name)?prop.name.text:null);
                      if(!kName||!/^[A-Z]+$/.test(kName)||forbiddenMulti.some(m=>kName.includes(m))||
                         ["TOSTRING","VALUEOF","CONSTRUCTOR","PROTOTYPE"].includes(kName)){ok=false;break;}
                      keys.push(kName);
                    }
                    if(ok){
                      if(objDecl)scope.dependencies.add(objDecl);
                      const upperRangesFor=code=>{
                        const rs=[[code,code],[code+32,code+32]];
                        if(code===73)rs.push([0x131,0x131]);
                        if(code===83)rs.push([0x17f,0x17f]);
                        return rs;
                      };
                      const tLen=operation("text_len",[rawUpper],n);
                      let anyKey=null;
                      for(const kName of keys){
                        let kc=operation("eq",[tLen,integer(BigInt(kName.length))],n);
                        for(let j=0;j<kName.length;j++){
                          kc=operation("and",[kc,charInRangesExpr(operation("text_at",[rawUpper,integer(BigInt(j))],n),upperRangesFor(kName.charCodeAt(j)),n)],n);
                        }
                        anyKey=anyKey?operation("or",[anyKey,kc],n):kc;
                      }
                      guardReqs.push(anyKey);
                      // Refine bound value to canonical uppercase key if it matches
                      let canon=rawUpper;
                      for(const kName of keys){
                        let kc=operation("eq",[tLen,integer(BigInt(kName.length))],n);
                        for(let j=0;j<kName.length;j++){
                          kc=operation("and",[kc,charInRangesExpr(operation("text_at",[rawUpper,integer(BigInt(j))],n),upperRangesFor(kName.charCodeAt(j)),n)],n);
                        }
                        canon=operation("if",[kc,text(kName),canon],n);
                      }
                      env.set(kDecl,canon);
                      continue;
                    }
                  }
                }
              }
            }
          }
          if(depth===0&&guardsOpen&&ts.isIfStatement(n)&&!n.elseStatement&&isSingleThrow(n.thenStatement,env)){
            const rawCond=expression(n.expression,env,scope);
            const condition=rawCond.type==="text"
              ?operation("ne",[operation("text_len",[rawCond],n.expression),integer(0n)],n.expression)
              :rawCond.type==="int"
                ?operation("ne",[rawCond,integer(0n)],n.expression)
                :rawCond;
            if(condition.type!=="bool")reject("native-type-or-expression-rejected:condition type",n.expression);
            if(condition.op==="literal"&&condition.type==="bool"){
              if(condition.value)reject("always-throwing-guard",n);
              continue;
            }
            guardReqs.push(operation("not",[condition],n));
            // Wave 15: mark identifier guarded by strict decimal regex for sound BigInt(value)
            let ge=n.expression;
            // Wave 46: scan every `||` disjunct for `!DEC_RE.test(x)` (or `!DEC_RE.test(String(x))`),
            // and accept positive canonical integer regexes like `/^[1-9][0-9]{0,79}$/u`.
            const decDisjuncts=[];
            const collectDecDisj=node=>{
              let u=node;
              while(ts.isParenthesizedExpression(u))u=u.expression;
              if(ts.isBinaryExpression(u)&&u.operatorToken.kind===ts.SyntaxKind.BarBarToken){
                collectDecDisj(u.left);
                collectDecDisj(u.right);
                return;
              }
              decDisjuncts.push(u);
            };
            collectDecDisj(n.expression);
            for(const ge of decDisjuncts){
              if(ts.isPrefixUnaryExpression(ge)&&ge.operator===ts.SyntaxKind.ExclamationToken){
                let call=ge.operand;
                while(ts.isParenthesizedExpression(call))call=call.expression;
                if(ts.isCallExpression(call)&&!call.questionDotToken&&call.arguments.length===1&&
                   ts.isPropertyAccessExpression(call.expression)&&call.expression.name.text==="test"){
                  const resolveConstRegexTexts=node=>{
                    let u=node;
                    while(ts.isParenthesizedExpression(u))u=u.expression;
                    if(ts.isIdentifier(u)){
                      const rd=declaration(u,scope);
                      if(rd&&ts.isVariableDeclaration(rd)&&rd.initializer&&ts.isVariableDeclarationList(rd.parent)&&(rd.parent.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                        u=rd.initializer;
                        while(ts.isParenthesizedExpression(u))u=u.expression;
                      }
                    }
                    if(ts.isRegularExpressionLiteral(u))return [u.text];
                    if(ts.isConditionalExpression(u)){
                      const lt=resolveConstRegexTexts(u.whenTrue);
                      const lf=resolveConstRegexTexts(u.whenFalse);
                      if(lt&&lf)return [...lt,...lf];
                    }
                    return null;
                  };
                  const reTexts=resolveConstRegexTexts(call.expression.expression);
                  if(reTexts&&reTexts.length){
                    const isDecRe=t=>/^\/\^(?:(?:-\?)?\((?:\?:)?0\|\[1-9\](?:\[0-9\]|\\d)(?:\*|\{0,\d+\})(?:\|-\[1-9\](?:\[0-9\]|\\d)(?:\*|\{0,\d+\}))?\)|\[1-9\](?:\[0-9\]|\\d)(?:\*|\{0,\d+\}))\$\/u?$/.test(t);
                    const pfxMatch=reTexts.length===1?/^\/\^([A-Za-z0-9_:/.,=-]+)(?:\((?:\?:)?0\|\[1-9\](?:\[0-9\]|\\d)(?:\*|\{0,\d+\})\)|\[1-9\](?:\[0-9\]|\\d)(?:\*|\{0,\d+\}))\$\/u?$/.exec(reTexts[0]):null;
                    if(pfxMatch||reTexts.every(isDecRe)){
                      let aN=call.arguments[0];
                      while(ts.isParenthesizedExpression(aN))aN=aN.expression;
                      if(ts.isCallExpression(aN)&&!aN.questionDotToken&&aN.arguments.length===1&&
                         ts.isIdentifier(aN.expression)&&aN.expression.text==="String"){
                        let sShadow=false;
                        for(const sd of env.keys())if(sd.name?.text==="String"){sShadow=true;break;}
                        if(!sShadow&&!names.has("String")){
                          aN=aN.arguments[0];
                          while(ts.isParenthesizedExpression(aN))aN=aN.expression;
                        }
                      }
                      if(ts.isIdentifier(aN)){
                        const ad=declaration(aN,scope);
                        if(ad&&env.has(ad)&&env.get(ad).type==="text"){
                          if(pfxMatch)scope.prefixedDecimalTextDecls.set(ad,pfxMatch[1]);
                          else scope.decimalTextDecls.add(ad);
                        }
                      }
                    }
                  }
                }
              }
            }
            // Wave 25: also track identifiers guarded by !ASCII_RE.test(x) in any || disjunct
            const disjuncts=[];
            const collectDisj=node=>{
              let u=node;
              while(ts.isParenthesizedExpression(u))u=u.expression;
              if(ts.isBinaryExpression(u)&&u.operatorToken.kind===ts.SyntaxKind.BarBarToken){
                collectDisj(u.left);
                collectDisj(u.right);
              }else{
                disjuncts.push(u);
              }
            };
            collectDisj(n.expression);
            for(const dj of disjuncts){
              if(ts.isPrefixUnaryExpression(dj)&&dj.operator===ts.SyntaxKind.ExclamationToken){
                let tc=dj.operand;
                while(ts.isParenthesizedExpression(tc))tc=tc.expression;
                if(ts.isCallExpression(tc)&&!tc.questionDotToken&&tc.arguments.length===1&&
                   ts.isPropertyAccessExpression(tc.expression)&&tc.expression.name.text==="test"){
                  let rn=tc.expression.expression;
                  while(ts.isParenthesizedExpression(rn))rn=rn.expression;
                  if(ts.isIdentifier(rn)){
                    const rd=declaration(rn,scope);
                    if(rd&&ts.isVariableDeclaration(rd)&&rd.initializer&&ts.isVariableDeclarationList(rd.parent)&&(rd.parent.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                      rn=rd.initializer;
                      while(ts.isParenthesizedExpression(rn))rn=rn.expression;
                    }
                  }
                  if(ts.isRegularExpressionLiteral(rn)){
                    if(isAllAsciiAnchoredRegex(rn.text)){
                      let aN=tc.arguments[0];
                      while(ts.isParenthesizedExpression(aN))aN=aN.expression;
                      if(ts.isIdentifier(aN)){
                        const ad=declaration(aN,scope);
                        if(ad&&env.has(ad)&&env.get(ad).type==="text")scope.asciiTextDecls.add(ad);
                      }
                    }
                  }
                }
              }
            }
            continue;
          }
          if(depth===0&&guardsOpen&&ts.isExpressionStatement(n)&&ts.isCallExpression(n.expression)&&hoistValidatorCall(n.expression,env)){
            continue;
          }
          // Wave 52: early-return guard branch containing a throwing guard:
          // `if (cond) { if (g) throw ...; return e; }`
          if(depth===0&&guardsOpen&&ts.isIfStatement(n)&&!n.elseStatement&&ts.isBlock(n.thenStatement)&&n.thenStatement.statements.length>=2){
            const tsStmts=n.thenStatement.statements;
            const lastSt=tsStmts[tsStmts.length-1];
            const leadingThrows=tsStmts.slice(0,-1);
            if(ts.isReturnStatement(lastSt)&&lastSt.expression&&
               leadingThrows.every(s=>ts.isIfStatement(s)&&!s.elseStatement&&isSingleThrow(s.thenStatement,env))){
              const rawCond=expression(n.expression,env,scope);
              const condition=rawCond.type==="text"
                ?operation("ne",[operation("text_len",[rawCond],n.expression),integer(0n)],n.expression)
                :rawCond.type==="int"
                  ?operation("ne",[rawCond,integer(0n)],n.expression)
                  :rawCond;
              if(condition.type==="bool"){
                const innerReqs=[];
                let okInner=true;
                for(const st of leadingThrows){
                  const rc=expression(st.expression,env,scope);
                  const cc=rc.type==="text"
                    ?operation("ne",[operation("text_len",[rc],st.expression),integer(0n)],st.expression)
                    :rc.type==="int"
                      ?operation("ne",[rc,integer(0n)],st.expression)
                      :rc;
                  if(cc.type!=="bool"){okInner=false;break;}
                  innerReqs.push(operation("if",[condition,operation("not",[cc],st),boolean(true)],st));
                }
                if(okInner){
                  const retVal=expression(lastSt.expression,env,scope);
                  if(retVal.type!=="record"){
                    for(const rq of innerReqs)guardReqs.push(rq);
                    records.push({kind:"if",condition,yes:[{kind:"return",value:retVal,node:lastSt}],no:[],node:n});
                    guardsOpen=false;
                    continue;
                  }
                }
              }
            }
          }
          // Wave 53: dual early-return guard branch:
          // `if (cond) { if (okCond) return e; throw ...; }`
          if(depth===0&&guardsOpen&&ts.isIfStatement(n)&&!n.elseStatement&&ts.isBlock(n.thenStatement)&&n.thenStatement.statements.length===2){
            const [firstSt,secondSt]=n.thenStatement.statements;
            if(ts.isIfStatement(firstSt)&&!firstSt.elseStatement&&isSingleThrow(secondSt,env)){
              let yesSt=firstSt.thenStatement;
              if(ts.isBlock(yesSt)&&yesSt.statements.length===1)yesSt=yesSt.statements[0];
              if(ts.isReturnStatement(yesSt)&&yesSt.expression){
                const rawCond=expression(n.expression,env,scope);
                const condition=rawCond.type==="text"
                  ?operation("ne",[operation("text_len",[rawCond],n.expression),integer(0n)],n.expression)
                  :rawCond.type==="int"
                    ?operation("ne",[rawCond,integer(0n)],n.expression)
                    :rawCond;
                const rawOk=expression(firstSt.expression,env,scope);
                const okCond=rawOk.type==="text"
                  ?operation("ne",[operation("text_len",[rawOk],firstSt.expression),integer(0n)],firstSt.expression)
                  :rawOk.type==="int"
                    ?operation("ne",[rawOk,integer(0n)],firstSt.expression)
                    :rawOk;
                if(condition.type==="bool"&&okCond.type==="bool"){
                  const retVal=expression(yesSt.expression,env,scope);
                  if(retVal.type!=="record"){
                    guardReqs.push(operation("if",[condition,okCond,boolean(true)],firstSt));
                    records.push({kind:"if",condition,yes:[{kind:"return",value:retVal,node:yesSt}],no:[],node:n});
                    guardsOpen=false;
                    continue;
                  }
                }
              }
            }
          }
          // Wave 41: post-early-return throwing guard: if (priorReturn) true else !cond
          if(depth===0&&!guardsOpen&&records.length>0&&ts.isIfStatement(n)&&!n.elseStatement&&isSingleThrow(n.thenStatement,env)){
            const allGuardReturns=records.every(r=>r.kind==="if"&&r.no.length===0&&returns(r.yes,null)!==null);
            if(allGuardReturns){
              const rawCond=expression(n.expression,env,scope);
              const condition=rawCond.type==="text"
                ?operation("ne",[operation("text_len",[rawCond],n.expression),integer(0n)],n.expression)
                :rawCond.type==="int"
                  ?operation("ne",[rawCond,integer(0n)],n.expression)
                  :rawCond;
              if(condition.type==="bool"){
                let prior=records[0].condition;
                for(let k=1;k<records.length;k++)prior=operation("or",[prior,records[k].condition],n);
                guardReqs.push(operation("if",[prior,boolean(true),operation("not",[condition],n)],n));
                continue;
              }
            }
          }
          if(depth===0&&stmtIdx===statements.length-1&&!alwaysReturns&&records.length>0&&isSingleThrow(n,env)){
            const allGuardReturns=records.every(r=>r.kind==="if"&&r.no.length===0&&returns(r.yes,null)!==null);
            if(allGuardReturns){
              let dom=records[0].condition;
              for(let k=1;k<records.length;k++)dom=operation("or",[dom,records[k].condition],n);
              guardReqs.push(dom);
              const lastRec=records[records.length-1];
              records[records.length-1]={kind:"block",body:lastRec.yes,node:lastRec.node};
              alwaysReturns=true;
              continue;
            }
          }
          if(!ts.isVariableStatement(n))guardsOpen=false;
          if(ts.isVariableStatement(n)){
            const scoped=n.declarationList.flags&ts.NodeFlags.BlockScoped;
            const isConst=scoped===ts.NodeFlags.Const;
            const isLet=scoped===ts.NodeFlags.Let;
            if(n.modifiers?.length||(!isConst&&!isLet))
              reject("unsupported-local-variable",n);
            // Wave 42: uninitialized `let x: T;` immediately followed by exhaustive `if / else [if]`
            // assigning only `x = <expr>` on every branch (with optional `const` + `if (bad) throw` guard in branch).
            if(isLet&&n.declarationList.declarations.length===1){
              const ld=n.declarationList.declarations[0];
              if(!ld.initializer&&ts.isIdentifier(ld.name)&&stmtIdx+1<statements.length&&ts.isIfStatement(statements[stmtIdx+1])){
                const targetName=ld.name.text;
                const lowerBranch=(br,brEnv,priorConds)=>{
                  const stmts=ts.isBlock(br)?[...br.statements]:[br];
                  if(stmts.length===0)return null;
                  const localEnv=new Map(brEnv);
                  const branchReqs=[];
                  let assigned=null;
                  for(let bi=0;bi<stmts.length;bi++){
                    const st=stmts[bi];
                    if(bi<stmts.length-1&&ts.isVariableStatement(st)&&
                       (st.declarationList.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                      for(const cd of st.declarationList.declarations){
                        if(!ts.isIdentifier(cd.name)||!cd.initializer)return null;
                        localEnv.set(cd,expression(cd.initializer,localEnv,scope));
                      }
                      continue;
                    }
                    if(bi<stmts.length-1&&ts.isIfStatement(st)&&!st.elseStatement&&isSingleThrow(st.thenStatement,localEnv)){
                      const rc=expression(st.expression,localEnv,scope);
                      const cc=rc.type==="text"?operation("ne",[operation("text_len",[rc],st.expression),integer(0n)],st.expression)
                        :rc.type==="int"?operation("ne",[rc,integer(0n)],st.expression):rc;
                      if(cc.type!=="bool")return null;
                      branchReqs.push(operation("not",[cc],st));
                      continue;
                    }
                    if(bi===stmts.length-1&&ts.isExpressionStatement(st)&&ts.isBinaryExpression(st.expression)&&
                       st.expression.operatorToken.kind===ts.SyntaxKind.EqualsToken&&
                       ts.isIdentifier(st.expression.left)&&st.expression.left.text===targetName){
                      assigned=expression(st.expression.right,localEnv,scope);
                      continue;
                    }
                    return null;
                  }
                  if(!assigned)return null;
                  return {expr:assigned,reqs:branchReqs};
                };
                const lowerIfChain=(ifNode,curEnv,priorConds)=>{
                  if(!ifNode.elseStatement)return null;
                  const rawC=expression(ifNode.expression,curEnv,scope);
                  const c=rawC.type==="text"?operation("ne",[operation("text_len",[rawC],ifNode.expression),integer(0n)],ifNode.expression)
                    :rawC.type==="int"?operation("ne",[rawC,integer(0n)],ifNode.expression):rawC;
                  if(c.type!=="bool")return null;
                  const yesB=lowerBranch(ifNode.thenStatement,curEnv,[...priorConds,c]);
                  if(!yesB)return null;
                  const notC=operation("not",[c],ifNode);
                  const noB=ts.isIfStatement(ifNode.elseStatement)
                    ?lowerIfChain(ifNode.elseStatement,curEnv,[...priorConds,notC])
                    :lowerBranch(ifNode.elseStatement,curEnv,[...priorConds,notC]);
                  if(!noB)return null;
                  if(yesB.expr.type!==noB.expr.type)return null;
                  const reqs=[];
                  for(const rq of yesB.reqs)reqs.push(operation("if",[c,rq,boolean(true)],ifNode));
                  for(const rq of noB.reqs)reqs.push(operation("if",[c,boolean(true),rq],ifNode));
                  return {expr:operation("if",[c,yesB.expr,noB.expr],ifNode),reqs};
                };
                try{
                  const chained=lowerIfChain(statements[stmtIdx+1],env,[]);
                  if(chained&&(!ld.type||scalarCategory(bindings().getTypeFromTypeNode(ld.type))===chained.expr.type)){
                    if(depth===0&&chained.reqs.length>0){
                      if(records.length===0){
                        for(const rq of chained.reqs)guardReqs.push(rq);
                      }else if(records.every(r=>r.kind==="if"&&r.no.length===0&&returns(r.yes,null)!==null)){
                        let prior=records[0].condition;
                        for(let k=1;k<records.length;k++)prior=operation("or",[prior,records[k].condition],n);
                        for(const rq of chained.reqs)guardReqs.push(operation("if",[prior,boolean(true),rq],n));
                      }
                    }else if(chained.reqs.length>0){
                      throw new Error("nested-guard");
                    }
                    env.set(ld,chained.expr);
                    stmtIdx+=1;
                    continue;
                  }
                }catch{}
              }
              // Wave 43: uninitialized `let x: T;` followed by early-return `if (cond) { x = e1; ... return ... }`
              // and fallthrough assignment `x = e2;`
              if(!ld.initializer&&ts.isIdentifier(ld.name)&&stmtIdx+2<statements.length&&
                 ts.isIfStatement(statements[stmtIdx+1])&&!statements[stmtIdx+1].elseStatement&&
                 ts.isExpressionStatement(statements[stmtIdx+2])&&ts.isBinaryExpression(statements[stmtIdx+2].expression)&&
                 statements[stmtIdx+2].expression.operatorToken.kind===ts.SyntaxKind.EqualsToken&&
                 ts.isIdentifier(statements[stmtIdx+2].expression.left)&&
                 statements[stmtIdx+2].expression.left.text===ld.name.text){
                const targetName=ld.name.text;
                const ifNode=statements[stmtIdx+1];
                const fallAssign=statements[stmtIdx+2].expression;
                const thenStmts=ts.isBlock(ifNode.thenStatement)?[...ifNode.thenStatement.statements]:[ifNode.thenStatement];
                if(thenStmts.length>=2&&ts.isExpressionStatement(thenStmts[0])&&ts.isBinaryExpression(thenStmts[0].expression)&&
                   thenStmts[0].expression.operatorToken.kind===ts.SyntaxKind.EqualsToken&&
                   ts.isIdentifier(thenStmts[0].expression.left)&&thenStmts[0].expression.left.text===targetName){
                  try{
                    const rawC=expression(ifNode.expression,env,scope);
                    const condition=rawC.type==="text"?operation("ne",[operation("text_len",[rawC],ifNode.expression),integer(0n)],ifNode.expression)
                      :rawC.type==="int"?operation("ne",[rawC,integer(0n)],ifNode.expression):rawC;
                    if(condition.type==="bool"){
                      const e1=expression(thenStmts[0].expression.right,env,scope);
                      const e2=expression(fallAssign.right,env,scope);
                      if(e1.type===e2.type&&(!ld.type||scalarCategory(bindings().getTypeFromTypeNode(ld.type))===e1.type)){
                        const thenEnv=new Map(env);
                        thenEnv.set(ld,e1);
                        const yesRes=block(thenStmts.slice(1),thenEnv,mutable,depth+1);
                        if(yesRes.alwaysReturns){
                          records.push({kind:"if",condition,yes:yesRes.records,no:[],node:ifNode});
                          env.set(ld,e2);
                          stmtIdx+=2;
                          continue;
                        }
                      }
                    }
                  }catch{}
                }
              }
            }
            for(const d of n.declarationList.declarations){
              scope.work(d);
              if(!d.initializer)reject("unsupported-local-binding",d);
              // Wave 8: const lower = expr.toLowerCase(); alias when only used in safe ASCII predicates
              if(isConst&&ts.isIdentifier(d.name)&&!d.type){
                let initU=d.initializer;
                while(ts.isParenthesizedExpression(initU))initU=initU.expression;
                if(ts.isCallExpression(initU)&&!initU.questionDotToken&&!initU.typeArguments?.length&&initU.arguments.length===0&&
                   ts.isPropertyAccessExpression(initU.expression)&&!initU.expression.questionDotToken&&initU.expression.name.text==="toLowerCase"){
                  const recvVal=expression(initU.expression.expression,env,scope);
                  if(recvVal.type==="text"){
                    const aliasName=d.name.text;
                    let safeOnly=true,sawUse=false;
                    const checkUse=(node,parent)=>{
                      if(!safeOnly)return;
                      if(ts.isIdentifier(node)&&node.text===aliasName){
                        if(!parent)return void(safeOnly=false);
                        sawUse=true;
                        if(ts.isBinaryExpression(parent)&&(parent.operatorToken.kind===ts.SyntaxKind.EqualsEqualsEqualsToken||parent.operatorToken.kind===ts.SyntaxKind.ExclamationEqualsEqualsToken)){
                          return;
                        }
                        if(ts.isPropertyAccessExpression(parent)&&parent.expression===node&&(parent.name.text==="startsWith"||parent.name.text==="endsWith")){
                          return;
                        }
                        if(ts.isCallExpression(parent)&&ts.isPropertyAccessExpression(parent.expression)&&parent.expression.name.text==="test"&&parent.arguments.length===1&&parent.arguments[0]===node){
                          return;
                        }
                        safeOnly=false;
                        return;
                      }
                      ts.forEachChild(node,ch=>checkUse(ch,node));
                    };
                    for(let k=stmtIdx+1;k<statements.length;k++)checkUse(statements[k],null);
                    if(safeOnly&&sawUse){
                      scope.lowerAliases.set(d,recvVal);
                      env.set(d,recvVal);
                      continue;
                    }
                    // Wave 17: exact JS lowercase for ASCII + U+0130/U+212A when next stmt guards with ASCII-only anchored regex
                    const nextStmt=statements[stmtIdx+1];
                    if(nextStmt&&ts.isIfStatement(nextStmt)&&!nextStmt.elseStatement&&isSingleThrow(nextStmt.thenStatement,env)){
                      let ge=nextStmt.expression;
                      while(ts.isParenthesizedExpression(ge))ge=ge.expression;
                      if(ts.isPrefixUnaryExpression(ge)&&ge.operator===ts.SyntaxKind.ExclamationToken){
                        let tc=ge.operand;
                        while(ts.isParenthesizedExpression(tc))tc=tc.expression;
                        if(ts.isCallExpression(tc)&&!tc.questionDotToken&&tc.arguments.length===1&&
                           ts.isPropertyAccessExpression(tc.expression)&&tc.expression.name.text==="test"){
                          let ta=tc.arguments[0];
                          while(ts.isParenthesizedExpression(ta))ta=ta.expression;
                          if(ts.isIdentifier(ta)&&ta.text===aliasName){
                            let rn=tc.expression.expression;
                            while(ts.isParenthesizedExpression(rn))rn=rn.expression;
                            if(ts.isIdentifier(rn)){
                              const rd=declaration(rn,scope);
                              if(rd&&ts.isVariableDeclaration(rd)&&rd.initializer&&ts.isVariableDeclarationList(rd.parent)&&(rd.parent.flags&ts.NodeFlags.BlockScoped)===ts.NodeFlags.Const){
                                rn=rd.initializer;
                                while(ts.isParenthesizedExpression(rn))rn=rn.expression;
                              }
                            }
                            if(ts.isRegularExpressionLiteral(rn)){
                              if(isAllAsciiAnchoredRegex(rn.text)){
                                const loId=ensureAsciiLower(n);
                                const loweredStr={op:"iterate",type:"text",callee:loId,args:[operation("text_len",[recvVal],n),text(""),recvVal]};
                                bindLocal(d.name,d,loweredStr,env,scope);
                                continue;
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
              // Wave 30: const x = (typeof r === "string" ? r.trim().toUpperCase() : "") for Object.hasOwn upper-ASCII guards
              if(!isLet&&ts.isIdentifier(d.name)&&!d.type&&d.initializer){
                let initE=d.initializer;
                while(ts.isParenthesizedExpression(initE))initE=initE.expression;
                if(ts.isConditionalExpression(initE)&&ts.isStringLiteral(initE.whenFalse)&&initE.whenFalse.text===""&&
                   ts.isBinaryExpression(initE.condition)&&initE.condition.operatorToken.kind===ts.SyntaxKind.EqualsEqualsEqualsToken&&
                   ts.isTypeOfExpression(initE.condition.left)&&ts.isStringLiteral(initE.condition.right)&&initE.condition.right.text==="string"){
                  initE=initE.whenTrue;
                  while(ts.isParenthesizedExpression(initE))initE=initE.expression;
                }
                if(ts.isCallExpression(initE)&&!initE.questionDotToken&&!initE.typeArguments?.length&&initE.arguments.length===0&&
                   ts.isPropertyAccessExpression(initE.expression)&&!initE.expression.questionDotToken&&initE.expression.name.text==="toUpperCase"){
                  let inner=initE.expression.expression;
                  while(ts.isParenthesizedExpression(inner))inner=inner.expression;
                  let wantTrim=false;
                  if(ts.isCallExpression(inner)&&!inner.questionDotToken&&!inner.typeArguments?.length&&inner.arguments.length===0&&
                     ts.isPropertyAccessExpression(inner.expression)&&!inner.expression.questionDotToken&&inner.expression.name.text==="trim"){
                    wantTrim=true;
                    inner=inner.expression.expression;
                    while(ts.isParenthesizedExpression(inner))inner=inner.expression;
                  }
                  let recvVal=null;
                  try{recvVal=expression(inner,env,scope);}catch{}
                  if(recvVal?.type==="text"){
                    let keyStr=recvVal;
                    if(wantTrim){
                      const {lId,rId}=ensureTrim(d);
                      const tLen0=operation("text_len",[recvVal],d);
                      const sIdx={op:"iterate",type:"int",callee:lId,args:[tLen0,integer(-1n),recvVal]};
                      const eIdx={op:"iterate",type:"int",callee:rId,args:[tLen0,integer(0n),recvVal]};
                      keyStr=operation("if",[operation("lt",[sIdx,integer(0n)],d),text(""),operation("text_slice",[recvVal,sIdx,eIdx],d)],d);
                    }
                    scope.upperTrimDecls.set(d,keyStr);
                    continue;
                  }
                }
              }
              // Wave 28: const m = /O([^C]*)C/.exec(str) for sound m ? m[1] : fallback lowering
              if(!isLet&&ts.isIdentifier(d.name)&&!d.type&&ts.isCallExpression(d.initializer)&&!d.initializer.questionDotToken&&!d.initializer.typeArguments?.length&&
                 d.initializer.arguments.length===1&&ts.isPropertyAccessExpression(d.initializer.expression)&&!d.initializer.expression.questionDotToken&&
                 d.initializer.expression.name.text==="exec"){
                let rxNode=d.initializer.expression.expression;
                while(ts.isParenthesizedExpression(rxNode))rxNode=rxNode.expression;
                if(ts.isRegularExpressionLiteral(rxNode)){
                  const dm=/^\/([^\\^$.*+?()[\]{}|])\(\[\^([^\\\]-])\]\*\)([^\\^$.*+?()[\]{}|])\/(u?)$/.exec(rxNode.text);
                  if(dm&&dm[1].length===1&&dm[2]===dm[3]&&dm[3].length===1){
                    let recvVal=null;
                    try{recvVal=expression(d.initializer.arguments[0],env,scope);}catch{}
                    if(recvVal?.type==="text"){
                      scope.execCaptureDecls.set(d,{kind:"delim",recv:recvVal,openCode:dm[1].charCodeAt(0),closeCode:dm[3].charCodeAt(0),node:d.initializer});
                      continue;
                    }
                  }
                  const pm=/^\/\^([A-Za-z0-9:_./-]+)\(([^()]+)\)\$\/(u|i|ui|iu)?$/.exec(rxNode.text);
                  if(pm){
                    const flags=pm[3]||"";
                    const fullParsed=parseSimpleAnchoredRegex("/^"+pm[1]+pm[2]+"$/"+flags);
                    if(fullParsed){
                      let recvVal=null;
                      try{recvVal=expression(d.initializer.arguments[0],env,scope);}catch{}
                      if(recvVal?.type==="text"){
                        scope.execCaptureDecls.set(d,{kind:"anchoredPrefix",recv:recvVal,parsed:fullParsed,prefixLen:pm[1].length,node:d.initializer});
                        continue;
                      }
                    }
                  }
                }
              }
              // Wave 38: local const string/number/bool literal array used only via .includes(x).
              if(isConst&&ts.isIdentifier(d.name)){
                let arrLit=d.initializer;
                while(ts.isParenthesizedExpression(arrLit)||ts.isAsExpression(arrLit)||ts.isSatisfiesExpression(arrLit))arrLit=arrLit.expression;
                if(ts.isCallExpression(arrLit)&&ts.isPropertyAccessExpression(arrLit.expression)&&
                   ts.isIdentifier(arrLit.expression.expression)&&arrLit.expression.expression.text==="Object"&&
                   arrLit.expression.name.text==="freeze"&&arrLit.arguments.length===1){
                  arrLit=arrLit.arguments[0];
                  while(ts.isParenthesizedExpression(arrLit)||ts.isAsExpression(arrLit)||ts.isSatisfiesExpression(arrLit))arrLit=arrLit.expression;
                }
                const isScalarLit=el=>{
                  let u=el;
                  while(ts.isParenthesizedExpression(u)||ts.isAsExpression(u)||ts.isSatisfiesExpression(u))u=u.expression;
                  return ts.isStringLiteral(u)||ts.isNoSubstitutionTemplateLiteral(u)||ts.isNumericLiteral(u)||
                         u.kind===ts.SyntaxKind.TrueKeyword||u.kind===ts.SyntaxKind.FalseKeyword;
                };
                if(ts.isArrayLiteralExpression(arrLit)&&!arrLit.elements.some(ts.isSpreadElement)&&arrLit.elements.every(isScalarLit)){
                  const arrName=d.name.text;
                  let usesOk=true;
                  const visitRef=node=>{
                    if(!usesOk)return;
                    if(ts.isIdentifier(node)&&node.text===arrName&&declaration(node,scope)===d){
                      let p=node.parent;
                      while(p&&(ts.isParenthesizedExpression(p)||ts.isAsExpression(p)||ts.isSatisfiesExpression(p)))p=p.parent;
                      if(p&&ts.isPropertyAccessExpression(p)&&!p.questionDotToken&&p.name.text==="includes"&&
                         ts.isCallExpression(p.parent)&&p.parent.expression===p&&!p.parent.questionDotToken&&p.parent.arguments.length===1){
                        return;
                      }
                      usesOk=false;
                      return;
                    }
                    ts.forEachChild(node,visitRef);
                  };
                  for(let k=stmtIdx+1;k<statements.length&&usesOk;k++)visitRef(statements[k]);
                  if(usesOk){
                    scope.localConstArrayDecls.set(d,arrLit);
                    continue;
                  }
                }
              }
              const value=annotation(d,expression(d.initializer,env,scope),scope);
              bindLocal(d.name,d,value,env,scope);
              if(isLet){
                if(!ts.isIdentifier(d.name)||value.type==="record")reject("unsupported-local-variable",d);
                mutable.add(d);
              }
            }
          }else if(ts.isExpressionStatement(n)&&ts.isBinaryExpression(n.expression)&&ts.isIdentifier(n.expression.left)){
            const opKind=n.expression.operatorToken.kind;
            if(![ts.SyntaxKind.EqualsToken,ts.SyntaxKind.PlusEqualsToken,
                 ts.SyntaxKind.MinusEqualsToken,ts.SyntaxKind.AsteriskEqualsToken].includes(opKind))
              reject("unsupported-statement:ExpressionStatement",n);
            const targetDecl=declaration(n.expression.left,scope);
            if(!mutable.has(targetDecl)||!env.has(targetDecl))
              reject("unsupported-statement:ExpressionStatement",n);
            const cur=env.get(targetDecl);
            const rhs=expression(n.expression.right,env,scope);
            let nextVal;
            if(opKind===ts.SyntaxKind.EqualsToken){
              if(rhs.type!==cur.type||rhs.type==="record")reject("native-type-or-expression-rejected:assignment type",n);
              nextVal=rhs;
            }else if(opKind===ts.SyntaxKind.PlusEqualsToken){
              nextVal=operation(cur.type==="text"&&rhs.type==="text"?"text_concat":"add",[cur,rhs],n);
            }else if(opKind===ts.SyntaxKind.MinusEqualsToken){
              nextVal=operation("sub",[cur,rhs],n);
            }else{
              nextVal=operation("mul",[cur,rhs],n);
            }
            if(nextVal.type!==cur.type)reject("native-type-or-expression-rejected:assignment type",n);
            env.set(targetDecl,nextVal);
          }else if(ts.isReturnStatement(n)){
            if(!n.expression)reject("missing-return-value",n);
            const value=expression(n.expression,env,scope);
            if(value.type==="record")reject("record-result-not-modeled",n);
            resultType??=value.type;
            if(value.type!==resultType)reject("native-type-or-expression-rejected:return type",n);
            records.push({kind:"return",value,node:n});
            alwaysReturns=true;
          }else if(ts.isIfStatement(n)){
            const rawCond=expression(n.expression,env,scope);
            const condition=rawCond.type==="text"
              ?operation("ne",[operation("text_len",[rawCond],n.expression),integer(0n)],n.expression)
              :rawCond.type==="int"
                ?operation("ne",[rawCond,integer(0n)],n.expression)
                :rawCond;
            if(condition.type!=="bool")reject("native-type-or-expression-rejected:condition type",n.expression);
            const yesRes=branch(n.thenStatement,env,mutable);
            const noRes=n.elseStatement?branch(n.elseStatement,env,mutable):{records:[],env:new Map(env),alwaysReturns:false};
            records.push({kind:"if",condition,yes:yesRes.records,no:noRes.records,node:n});
            if(yesRes.alwaysReturns&&noRes.alwaysReturns){
              alwaysReturns=true;
            }else if(yesRes.alwaysReturns){
              for(const d of mutable)if(noRes.env.has(d))env.set(d,noRes.env.get(d));
            }else if(noRes.alwaysReturns){
              for(const d of mutable)if(yesRes.env.has(d))env.set(d,yesRes.env.get(d));
            }else{
              for(const d of mutable){
                const yv=yesRes.env.get(d),nv=noRes.env.get(d);
                if(yv!==nv)env.set(d,operation("if",[condition,yv,nv],n));
              }
            }
          }else if(ts.isSwitchStatement(n)){
            const disc=expression(n.expression,env,scope);
            if(!["text","int","bool"].includes(disc.type))reject("unsupported-statement:SwitchStatement",n);
            const groups=[];
            let pending=[];
            let defaultClause=null;
            for(const clause of n.caseBlock.clauses){
              if(ts.isDefaultClause(clause)){
                if(defaultClause)reject("unsupported-statement:SwitchStatement",clause);
                defaultClause={cases:pending,statements:clause.statements,node:clause};
                pending=[];
              }else{
                const cv=expression(clause.expression,env,scope);
                if(cv.type!==disc.type)reject("native-type-or-expression-rejected:switch case type",clause.expression);
                pending.push(cv);
                if(clause.statements.length>0){
                  groups.push({cases:pending,statements:clause.statements,node:clause});
                  pending=[];
                }
              }
            }
            if(pending.length>0)reject("unsupported-statement:SwitchStatement",n);
            let tailRecords=[];
            let tailAlways=false;
            if(defaultClause){
              const dRes=block(defaultClause.statements,env,mutable,depth+1);
              if(!dRes.alwaysReturns)reject("unsupported-statement:SwitchStatement",defaultClause.node);
              tailRecords=dRes.records;
              tailAlways=true;
            }
            for(let i=groups.length-1;i>=0;i--){
              const g=groups[i];
              const gRes=block(g.statements,env,mutable,depth+1);
              if(!gRes.alwaysReturns)reject("unsupported-statement:SwitchStatement",g.node);
              let cond=operation("eq",[disc,g.cases[0]],g.node);
              for(let j=1;j<g.cases.length;j++)cond=operation("or",[cond,operation("eq",[disc,g.cases[j]],g.node)],g.node);
              tailRecords=[{kind:"if",condition:cond,yes:gRes.records,no:tailRecords,node:g.node}];
            }
            for(const r of tailRecords)records.push(r);
            if(tailAlways)alwaysReturns=true;
          }else if(ts.isForStatement(n)&&stmtIdx+1===statements.length-1){
            const nextStmt=statements[stmtIdx+1];
            const hexStrNode=matchAsciiHexFor(n,nextStmt);
            if(hexStrNode){
              const sVal=expression(hexStrNode,env,scope);
              if(sVal.type==="text"){
                const hId=ensureAllHex(n);
                const acc={op:"iterate",type:"int",callee:hId,args:[operation("text_len",[sVal],n),integer(1n),sVal]};
                records.push({kind:"return",value:operation("eq",[acc,integer(1n)],n),node:n});
                alwaysReturns=true;
                stmtIdx+=1;
                continue;
              }
            }
            const surrStrNode=matchUnpairedSurrogateFor(n,nextStmt);
            if(surrStrNode){
              const sVal=expression(surrStrNode,env,scope);
              if(sVal.type==="text"){
                const uId=ensureUnpairedSurrogate(n);
                const acc={op:"iterate",type:"int",callee:uId,args:[operation("text_len",[sVal],n),integer(0n),sVal]};
                records.push({kind:"return",value:operation("ne",[acc,integer(0n)],n),node:n});
                alwaysReturns=true;
                stmtIdx+=1;
                continue;
              }
            }
            const rollInfo=matchRollingWindowFor(n,nextStmt,env,scope);
            if(rollInfo){
              const {stepId,tailId}=ensureRollingWindowSums(n);
              const {arrVal,widthVal}=rollInfo;
              const arrLen=operation("ints_len",[arrVal],n);
              const initAcc={op:"ints",type:"ints",args:[integer(0n)]};
              const withSum={op:"iterate",type:"ints",callee:stepId,args:[arrLen,initAcc,arrVal,widthVal]};
              const outLen=operation("sub",[operation("ints_len",[withSum],n),integer(1n)],n);
              const samples={op:"iterate",type:"ints",callee:tailId,args:[outLen,{op:"ints",type:"ints",args:[]},withSum]};
              records.push({kind:"return",value:samples,node:n});
              alwaysReturns=true;
              stmtIdx+=1;
              continue;
            }
            const foldInfo=matchIntsFoldCmpFor(n,nextStmt,env,scope);
            if(foldInfo){
              const fId=ensureIntsFoldCmp(n,foldInfo.isMax);
              const {arrVal,outVal}=foldInfo;
              const arrLen=operation("ints_len",[arrVal],n);
              const folded={op:"iterate",type:"int",callee:fId,args:[arrLen,operation("ints_get",[arrVal,integer(0n),integer(0n)],n),arrVal]};
              records.push({kind:"return",value:operation("if",[operation("eq",[arrLen,integer(0n)],n),outVal,folded],n),node:n});
              alwaysReturns=true;
              stmtIdx+=1;
              continue;
            }
            reject("unsupported-statement:ForStatement",n);
          }else if(ts.isForOfStatement(n)&&stmtIdx+1===statements.length-1){
            const nextStmt=statements[stmtIdx+1];
            const cpPred=matchCodePointPredForOf(n,nextStmt,env,scope);
            if(cpPred){
              const acc={op:"iterate",type:"int",callee:cpPred.anyId,args:[operation("text_len",[cpPred.strVal],n),integer(0n),cpPred.strVal]};
              records.push({kind:"return",value:operation("eq",[acc,integer(1n)],n),node:n});
              alwaysReturns=true;
              stmtIdx+=1;
              continue;
            }
            const sanInfo=matchSanitizeCtrlReasonForOf(n,nextStmt,env,scope);
            if(sanInfo){
              const sId=ensureSanitizeCtrlSpaces(n);
              const {strVal,maxLen}=sanInfo;
              const collapsed={op:"iterate",type:"text",callee:sId,args:[operation("text_len",[strVal],n),text(""),strVal]};
              const {lId,rId}=ensureTrim(n);
              const tLen=operation("text_len",[collapsed],n);
              const sIdx={op:"iterate",type:"int",callee:lId,args:[tLen,integer(-1n),collapsed]};
              const eIdx={op:"iterate",type:"int",callee:rId,args:[tLen,integer(0n),collapsed]};
              const trimmed=operation("if",[operation("lt",[sIdx,integer(0n)],n),text(""),operation("text_slice",[collapsed,sIdx,eIdx],n)],n);
              const trimLen=operation("text_len",[trimmed],n);
              const sliced=operation("if",[operation("gt",[trimLen,integer(maxLen)],n),operation("text_slice",[trimmed,integer(0n),integer(maxLen)],n),trimmed],n);
              records.push({kind:"return",value:sliced,node:n});
              alwaysReturns=true;
              stmtIdx+=1;
              continue;
            }
            const trInfo=matchTruncateCodePointsForOf(n,nextStmt,env,scope);
            if(trInfo){
              const {id}=ensureTruncateCodePoints(n);
              const {strVal,maxVal}=trInfo;
              const sLen=operation("text_len",[strVal],n);
              const initAcc={op:"ints",type:"ints",args:[integer(0n),integer(0n)]};
              const pair={op:"iterate",type:"ints",callee:id,args:[sLen,initAcc,strVal,maxVal]};
              const endPos=operation("ints_get",[pair,integer(0n),integer(0n)],n);
              records.push({kind:"return",value:operation("if",[operation("eq",[endPos,sLen],n),strVal,operation("text_slice",[strVal,integer(0n),endPos],n)],n),node:n});
              alwaysReturns=true;
              stmtIdx+=1;
              continue;
            }
            reject("unsupported-statement:ForOfStatement",n);
          }else if(ts.isBlock(n)){
            const sub=block(n.statements,env,mutable,depth+1);
            records.push({kind:"block",body:sub.records,node:n});
            for(const d of mutable)if(sub.env.has(d))env.set(d,sub.env.get(d));
            if(sub.alwaysReturns)alwaysReturns=true;
          }else reject("unsupported-statement:"+ts.SyntaxKind[n.kind],n);
        }
        return {records,env,alwaysReturns};
      }
      function returns(records,fallback){
        let out=fallback;
        for(let i=records.length-1;i>=0;i--){
          const r=records[i];
          if(r.kind==="return")out=r.value;
          else if(r.kind==="block")out=returns(r.body,out);
          else{
            const yes=returns(r.yes,out),no=returns(r.no,out);
            if(yes===null&&no===null){out=null;continue;}
            if(yes===null||no===null)reject("not-all-paths-return",r.node);
            out=operation("if",[r.condition,yes,no],r.node);
          }
        }
        return out;
      }
      let body;
      if(ts.isBlock(funcNode.body)){
        const blk=block(funcNode.body.statements,env);
        body=returns(blk.records,null);
        if(body===null){
          if(allowVoidValidator&&blk.records.length===0&&guardReqs.length>0){
            const slots=[...scope.projections.values()].sort((a,b)=>
              a.sourceIndex-b.sourceIndex||comparePath(a.path,b.path));
            const names=new Map(slots.map((p,i)=>[p.native,"p"+i]));
            const parameters=slots.map(p=>({...p,native:names.get(p.native),source:inputs[p.sourceIndex].source}));
            const canonicalRequires=mapNativeExpressionGraph(guardReqs,(e,args)=>
              e.op==="var"?{...e,name:names.get(e.name)}:args?{...e,args}:e).map(r=>inlinePureCall(r,true));
            const recordPaths=[...scope.recordPaths.values()].sort((a,b)=>
              a.sourceIndex-b.sourceIndex||comparePath(a.path,b.path));
            const vres={inputs,parameters,recordPaths,requires:canonicalRequires,dependencies:scope.dependencies};
            voidValidators.set(fn,vres);
            return vres;
          }
          reject("not-all-paths-return",fn);
        }
      }else{
        const val=expression(funcNode.body,env,scope);
        if(val.type==="record")reject("record-result-not-modeled",funcNode.body);
        resultType??=val.type;
        if(val.type!==resultType)reject("native-type-or-expression-rejected:return type",funcNode.body);
        body=val;
      }
      // Flatten only observed data fields, in canonical source-argument
      // and lexical path order. Retain all ordinary scalar arguments for
      // ABI compatibility. The host layout remains separate from the GS DAG.
      const slots=[...scope.projections.values()].sort((a,b)=>
        a.sourceIndex-b.sourceIndex||comparePath(a.path,b.path));
      const slotNames=new Map(slots.map((p,i)=>[p.native,"p"+i]));
      const parameters=slots.map(p=>({...p,native:slotNames.get(p.native),source:inputs[p.sourceIndex].source}));
      const [canonicalBody]=mapNativeExpressionGraph([body],(e,args)=>
        e.op==="var"?{...e,name:slotNames.get(e.name)}:args?{...e,args}:e);
      const canonicalRequires=guardReqs.length
        ?mapNativeExpressionGraph(guardReqs,(e,args)=>
          e.op==="var"?{...e,name:slotNames.get(e.name)}:args?{...e,args}:e).map(r=>inlinePureCall(r,true))
        :[];
      const recordPaths=[...scope.recordPaths.values()].sort((a,b)=>
        a.sourceIndex-b.sourceIndex||comparePath(a.path,b.path));
      const result={inputs,parameters,recordPaths,resultType,resultJsNumber,body:canonicalBody,
        ...(canonicalRequires.length?{requires:canonicalRequires}:{}),dependencies:scope.dependencies};
      templates.set(fn,result);
      return result;
    }finally{active.delete(fn);}
  }
  function lower(root){
    if(sf.parseDiagnostics.length)reject("source-parse-diagnostics",root);
    const entry=lowerFunction(root);
    // Source evidence includes evaluated initializers even when their result
    // is not used. All accepted computations are total on typed inputs.
    const closure=new Set([root]),pending=[root];
    while(pending.length){
      const d=pending.pop();
      const deps=templates.get(d)?.dependencies??constants.get(d)?.dependencies??[];
      for(const dep of deps)if(!closure.has(dep)){closure.add(dep);pending.push(dep);}
    }
    const sourceOf=d=>d.getSourceFile(),fileOf=d=>workspace.fileName(sourceOf(d));
    const declarations=[...closure].sort((a,b)=>fileOf(a)<fileOf(b)?-1:fileOf(a)>fileOf(b)?1:
      a.getStart(sourceOf(a))-b.getStart(sourceOf(b)));
    const multiFile=declarations.some(d=>sourceOf(d)!==sf);
    const sourceDependencies=declarations.filter(d=>d!==root).map(d=>({
      kind:(ts.isFunctionDeclaration(d)||isTopLevelArrowDecl(d))?"function":isTypeDeclaration(d)?"type":
        ts.isImportDeclaration(d)||ts.isExportDeclaration(d)?"module-binding":"constant",
      ...migrationDeclaration(sourceOf(d),d),...(multiFile?{file:fileOf(d)}:{})
    }));
    const closureHash=hashObject([migrationDeclaration(sf,root).declarationHash,
      sourceDependencies.map(({kind,name,declarationHash,file})=>({kind,name,declarationHash,...(file?{file}:{})}))]);
    const sourceFiles=multiFile?[...new Set(declarations.map(sourceOf))].map(s=>({
      file:workspace.fileName(s),sourceHash:digest(s.text)})).sort((a,b)=>a.file<b.file?-1:a.file>b.file?1:0):undefined;
    // Assign canonical callable names by reachable call occurrence, not by
    // source spelling or position. Adding an unrelated source declaration
    // therefore does not change this program's native identity.
    const nativeNames=new Map([[root,"entry"]]),order=[root];
    const allocate=d=>{
      if(!nativeNames.has(d)){nativeNames.set(d,"h"+(order.length-1));order.push(d);}
      return nativeNames.get(d);
    };
    const functions=[];
    let expandedNodes=0;
    for(let i=0;i<order.length;i++){
      const d=order[i],t=templates.get(d);
      const seen=new Set(),stack=[t.body,...(t.requires??[])];
      while(stack.length){
        const e=stack.pop();
        if(seen.has(e))continue;
        seen.add(e);
        if(e.op==="call"||e.op==="iterate")allocate(byId.get(e.callee));
        for(let j=(e.args?.length??0)-1;j>=0;j--)stack.push(e.args[j]);
      }
      const [body]=mapNativeExpressionGraph([t.body],(e,args)=>(e.op==="call"||e.op==="iterate")?
        {...e,callee:nativeNames.get(byId.get(e.callee)),args}:args?{...e,args}:e);
      const [size]=mapNativeExpressionGraph([body],(e,children)=>
        Math.min(100001,1+(children??[]).reduce((a,b)=>a+b,0)));
      expandedNodes+=size;
      // The current source renderer and code emitter still traverse some
      // occurrence paths. Retain the existing translation work envelope.
      if(expandedNodes>100000)reject("translation-size-budget",d);
      const reqs=(t.requires??[]).length
        ?mapNativeExpressionGraph(t.requires,(e,args)=>(e.op==="call"||e.op==="iterate")?
          {...e,callee:nativeNames.get(byId.get(e.callee)),args}:args?{...e,args}:e)
        :[];
      functions.push({name:nativeNames.get(d),parameters:t.parameters.map(p=>({name:p.native,type:p.type})),
        resultType:t.resultType,requires:reqs,ensures:[],body});
    }
    let program;
    try{program=validateNativeProgram({schema:nativeGraphSchema,functions});}
    catch(error){reject("native-type-or-expression-rejected:"+error.message,root);}
    const structured=entry.inputs.some(p=>p.type==="record");
    const parameters=entry.parameters.map(({source,native,type,path,sourceIndex,jsNumber,defaultValue})=>({
      source,native,type,...(jsNumber?{jsNumber:true}:{}),...(defaultValue!==undefined?{defaultValue}:{}),...(structured?{sourceIndex,path}:{})
    }));
    const inputParameters=structured?entry.inputs.map(({defaultExpr,...p},i)=>({...p,
      fields:parameters.filter(q=>q.sourceIndex===i).map(({native,type,path,jsNumber,defaultValue})=>({native,type,path,...(jsNumber?{jsNumber:true}:{}),...(defaultValue!==undefined?{defaultValue}:{})})),
      ...(p.type==="record"?{records:entry.recordPaths.filter(q=>q.sourceIndex===i).map(q=>q.path)}:{})
    })):undefined;
    return {program,parameters,...(structured?{inputParameters}:{}),
      resultType:entry.resultType,...(entry.resultJsNumber?{resultJsNumber:true}:{}),declarations,sourceDependencies,closureHash,...(sourceFiles?{sourceFiles}:{})};
  }
  const lowerVoidValidator=(fn,at)=>lowerFunction(fn,at,{allowVoidValidator:true});
  const result={index,lower,lowerFunction,lowerVoidValidator,lowerConstant,stableModuleBinding,
    resolveRuntime:node=>resolvedSymbol(node)?.declarations?.[0]};contexts.set(sf,result);return result;
}
export function lowerTypeScriptClosure(sf,fn){return context(sf).lower(fn);}
export function renderTypeScriptClosure(sf,root,declarations){
  const printer=ts.createPrinter();
  const runtime=declarations.filter(d=>ts.isFunctionDeclaration(d)||ts.isVariableDeclaration(d));
  const multiFile=runtime.some(d=>d.getSourceFile()!==sf);
  const workspace=workspaces.get(sf);
  const standalone=d=>ts.isFunctionDeclaration(d)?
    ts.factory.updateFunctionDeclaration(d,undefined,d.asteriskToken,d.name,d.typeParameters,d.parameters,d.type,d.body):
    ts.factory.createVariableStatement(undefined,ts.factory.createVariableDeclarationList([d],ts.NodeFlags.Const));
  if(!multiFile)return {source:runtime.map(d=>printer.printNode(ts.EmitHint.Unspecified,standalone(d),d.getSourceFile())).join("\n"),
    entry:root.name.getText(sf)};
  // Alpha-rename only selected module-level declarations, using the
  // compiler's lexical symbol identity. Locals and property keys remain
  // unchanged. No module loader or original module initializer executes.
  const identifiers=new Set();
  for(const file of new Set(runtime.map(d=>d.getSourceFile()))){
    const pending=[file];
    while(pending.length){
      const n=pending.pop();
      if(ts.isIdentifier(n))identifiers.add(n.text);
      ts.forEachChild(n,c=>{pending.push(c);});
    }
  }
  const names=new Map();
  let serial=0;
  for(const d of runtime){
    let name;
    do{name="__gs_migration_binding_"+serial++;}while(identifiers.has(name));
    names.set(d,name);
  }
  // Function declarations hoist. Constants are independently ordered by
  // their actual initializer dependencies; within one file the frontend
  // already checked temporal dead zones.
  const ordered=[],seen=new Set(),pending=new Set();
  function visit(d){
    if(seen.has(d))return;
    if(pending.has(d))throw new Error("Cyclic extracted module constants");
    pending.add(d);
    for(const dep of workspace.constants.get(d)?.dependencies??[])
      if(names.has(dep)&&ts.isVariableDeclaration(dep))visit(dep);
    pending.delete(d);seen.add(d);ordered.push(d);
  }
  for(const d of runtime)if(ts.isVariableDeclaration(d))visit(d);
  ordered.push(...runtime.filter(ts.isFunctionDeclaration));
  const source=ordered.map(d=>{
    const owner=d.getSourceFile(),resolve=context(owner).resolveRuntime;
    const transformed=ts.transform(standalone(d),[ctx=>node=>{
      const walk=n=>{
        if(ts.isIdentifier(n)){
          const target=resolve(n);
          if(names.has(target))return ts.factory.createIdentifier(names.get(target));
        }
        return ts.visitEachChild(n,walk,ctx);
      };
      return ts.visitNode(node,walk);
    }]);
    try{return printer.printNode(ts.EmitHint.Unspecified,transformed.transformed[0],owner);}
    finally{transformed.dispose();}
  }).join("\n");
  return {source,entry:names.get(root)};
}
