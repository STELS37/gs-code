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
