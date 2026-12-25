import { lexNative } from './native-parser-graph.mjs';
import { compileNative } from './native-language.mjs';
import { renderNativeSource } from './native-source.mjs';
import { nativeTypes, nativePrimitives, iterationPrimitives, isNativeGenericSequenceType } from './native-values.mjs';
import { nativeReductionPlans } from './native-semantics.mjs';
import { createNativeVerifier } from './native-proof.mjs';
import { createNativeEditSession } from './native-edit-session.mjs';

// Semantic diagnostics, type-directed valid continuations, and deterministic
// authoring auto-fix over GS Code's canonical compiler and proof kernel.
// Zero external dependencies; never invents ambiguous semantic intent.

const TYPE_ALIASES=Object.freeze({
  string:"text",str:"text",String:"text",
  number:"int",integer:"int",Integer:"int",i64:"int",i32:"int",u64:"int",u32:"int",bigint:"int",BigInt:"int",
  boolean:"bool",Boolean:"bool",
  "int[]":"ints",ints_list:"ints",array:"ints",list:"ints"
});

const IDIOM_HINTS=Object.freeze({
  len:{primitives:["text_len","ints_len","seq_len"],note:"Use text_len(s) for text, ints_len(xs) for ints, or seq_len(xs) for seq(T)."},
  length:{primitives:["text_len","ints_len","seq_len"],note:"Use text_len(s) for text, ints_len(xs) for ints, or seq_len(xs) for seq(T)."},
  size:{primitives:["text_len","ints_len","seq_len"],note:"Use text_len(s), ints_len(xs), or seq_len(xs)."},
  charAt:{primitives:["text_at"],note:"Use text_at(s, i) which returns the UTF-16 code unit (int)."},
  charCodeAt:{primitives:["text_at"],note:"Use text_at(s, i) which returns the UTF-16 code unit (int)."},
  substr:{primitives:["text_slice"],note:"Use text_slice(s, start, end)."},
  substring:{primitives:["text_slice"],note:"Use text_slice(s, start, end)."},
  slice:{primitives:["text_slice"],note:"Use text_slice(s, start, end) for text slicing."},
  concat:{primitives:["text_concat","ints_concat","seq_concat"],note:"Use text_concat, ints_concat, or seq_concat."},
  get:{primitives:["ints_get","seq_get","text_at"],note:"Use ints_get(xs, i, fallback), seq_get(xs, i, fallback), or text_at(s, i)."},
  set:{primitives:["ints_set","seq_set"],note:"Use ints_set(xs, i, val) or seq_set(xs, i, val)."},
  reduce:{primitives:["fold","seq_fold","iterate"],note:"Use fold(step, xs, seed) or iterate(step, count, seed)."},
  abs:{primitives:[],note:"GS uses conditional expressions: x < 0 ? -x : x."},
  min:{primitives:[],note:"GS uses conditional expressions: a < b ? a : b."},
  max:{primitives:[],note:"GS uses conditional expressions: a > b ? a : b."}
});

const PRIMITIVE_SIGNATURES=Object.freeze({
  text_len:{params:["text"],result:"int"},
  text_at:{params:["text","int"],result:"int"},
  text_slice:{params:["text","int","int"],result:"text"},
  text_concat:{params:["text","text"],result:"text"},
  ints:{params:["...int"],result:"ints"},
  ints_len:{params:["ints"],result:"int"},
  ints_get:{params:["ints","int","int"],result:"int"},
  ints_concat:{params:["ints","ints"],result:"ints"},
  ints_set:{params:["ints","int","int"],result:"ints"},
  seq:{params:["type","...T"],result:"seq(T)"},
  seq_len:{params:["seq(T)"],result:"int"},
  seq_get:{params:["seq(T)","int","T"],result:"T"},
  seq_concat:{params:["seq(T)","seq(T)"],result:"seq(T)"},
  seq_set:{params:["seq(T)","int","T"],result:"seq(T)"},
  record:{params:["field:expr..."],result:"record(...)"},
  field:{params:["record","name"],result:"T"},
  variant:{params:["choiceType","tag","value"],result:"choice(...)"},
  is_case:{params:["choice","tag"],result:"bool"},
  case_get:{params:["choice","tag","fallback"],result:"T"},
  iterate:{params:["step","int","seed"],result:"T"},
  fold:{params:["step","ints","seed"],result:"T"},
  map:{params:["seq","fn(x)=>expr"],result:"seq(U)"},
  filter:{params:["seq","fn(x)=>bool"],result:"seq(T)"},
  map_ints:{params:["step","ints"],result:"ints"},
  seq_map:{params:["step","seq(T)"],result:"seq(U)"},
  seq_filter:{params:["step","seq(T)"],result:"seq(T)"},
  seq_fold:{params:["step","seq(T)","seed"],result:"U"}
});

function buildPrimitiveCatalog(){
  const entries=[];
  for(const [name,sig] of Object.entries(PRIMITIVE_SIGNATURES)){
    entries.push({name,kind:"primitive",params:sig.params,result:sig.result});
  }
  for(const [name,fn] of Object.entries(nativePrimitives??{})){
    if(Object.hasOwn(PRIMITIVE_SIGNATURES,name))continue;
    entries.push({name,kind:"primitive",params:Array(fn.length).fill("int"),result:"int"});
  }
  for(const name of Object.keys(nativeReductionPlans??{})){
    if(Object.hasOwn(PRIMITIVE_SIGNATURES,name))continue;
    entries.push({name,kind:"reduction",params:["seq","fn(x)=>expr"],result:"int|bool"});
  }
  return Object.freeze(entries);
}
const PRIMITIVE_CATALOG=buildPrimitiveCatalog();

function levenshtein(a,b){
  if(a===b)return 0;
  if(!a.length)return b.length;
  if(!b.length)return a.length;
  const prev=new Int32Array(b.length+1),curr=new Int32Array(b.length+1);
  for(let j=0;j<=b.length;j++)prev[j]=j;
  for(let i=1;i<=a.length;i++){
    curr[0]=i;
    for(let j=1;j<=b.length;j++){
      const cost=a[i-1]===b[j-1]?0:1;
      curr[j]=Math.min(prev[j]+1,curr[j-1]+1,prev[j-1]+cost);
    }
    prev.set(curr);
  }
  return prev[b.length];
}

export function offsetToLocation(source,offset){
  const clamped=Math.max(0,Math.min(offset??0,source.length));
  let line=1,lineStart=0;
  for(let i=0;i<clamped;i++){
    if(source.charCodeAt(i)===10){line++;lineStart=i+1;}
  }
  const lineEndIdx=source.indexOf("\n",lineStart);
  const lineEnd=lineEndIdx===-1?source.length:lineEndIdx;
  const excerpt=source.slice(lineStart,lineEnd);
  const column=clamped-lineStart+1;
  const caret=" ".repeat(Math.max(0,column-1))+"^";
  return {offset:clamped,line,column,excerpt,caret};
}

function tolerantLex(source){
  try{
    return {tokens:lexNative(source),lexicalError:undefined};
  }catch(error){
    const match=/at offset (\d+)/.exec(String(error.message));
    const errOffset=match?Number(match[1]):source.length;
    try{
      return {tokens:lexNative(source.slice(0,errOffset)),lexicalError:{message:String(error.message),offset:errOffset}};
    }catch{
      return {tokens:[{s:"",pos:0}],lexicalError:{message:String(error.message),offset:errOffset}};
    }
  }
}

export function parseRecordFields(typeStr){
  if(typeof typeStr!=="string"||!typeStr.startsWith("record(")||!typeStr.endsWith(")"))return [];
  const inner=typeStr.slice(7,-1);
  const fields=[];
  let depth=0,start=0;
  const parts=[];
  for(let k=0;k<inner.length;k++){
    const ch=inner[k];
    if(ch==="(")depth++;
    else if(ch===")")depth--;
    else if(ch===","&&depth===0){parts.push(inner.slice(start,k));start=k+1;}
  }
  if(start<inner.length)parts.push(inner.slice(start));
  for(const part of parts){
    const colon=part.indexOf(":");
    if(colon===-1)continue;
    const name=part.slice(0,colon).trim();
    const type=part.slice(colon+1).trim();
    if(name&&type)fields.push({name,type});
  }
  return fields;
}

function inferSimpleExprType(tokens,startIdx,env,functions){
  const t=tokens[startIdx];
  if(!t||!t.s)return "inferred";
  if(/^-?\d+$/.test(t.s)||(t.s==="-"&&/^\d+$/.test(tokens[startIdx+1]?.s??"")))return "int";
  if(t.s==="true"||t.s==="false")return "bool";
  if(t.s.startsWith('"'))return "text";
  if(/^[A-Za-z_][A-Za-z_0-9]*$/.test(t.s)){
    if(tokens[startIdx+1]?.s==="."){
      const recvType=env.get(t.s);
      const fld=parseRecordFields(recvType).find(f=>f.name===tokens[startIdx+2]?.s);
      if(fld)return fld.type;
    }
    if(tokens[startIdx+1]?.s==="("){
      const fn=functions.get(t.s);
      if(fn?.resultType)return fn.resultType;
      const prim=PRIMITIVE_CATALOG.find(p=>p.name===t.s);
      if(prim&&prim.result&&prim.result!=="T"&&prim.result!=="U")return prim.result;
    }
    const vType=env.get(t.s);
    if(vType)return vType;
  }
  return "inferred";
}

function extractPartialContext(source,targetOffset){
  const {tokens}=tolerantLex(source);
  const functions=new Map();
  let enclosing=null;
  let i=0;
  const identRe=/^[A-Za-z_][A-Za-z_0-9]*$/;
  const readTypeStr=()=>{
    const t=tokens[i];
    if(!t||!t.s)return undefined;
    if(["seq","record","choice"].includes(t.s)&&tokens[i+1]?.s==="("){
      let depth=0,parts=[];
      while(i<tokens.length&&tokens[i].s){
        parts.push(tokens[i].s);
        if(tokens[i].s==="(")depth++;
        else if(tokens[i].s===")"){depth--;i++;if(depth===0)break;continue;}
        i++;
      }
      return parts.join("");
    }
    i++;
    return t.s;
  };
  while(i<tokens.length&&tokens[i].s){
    if(tokens[i].s==="fn"&&tokens[i+1]&&identRe.test(tokens[i+1].s)&&tokens[i+2]?.s==="("){
      const declStart=tokens[i].pos;
      const name=tokens[i+1].s;
      i+=3;
      const params=[];
      const env=new Map();
      let zone="params";
      while(i<tokens.length&&tokens[i].s&&tokens[i].s!==")"){
        if(tokens[i].pos>=targetOffset&&declStart<=targetOffset)zone="params";
        const pName=tokens[i].s;
        if(identRe.test(pName)&&tokens[i+1]?.s===":"){
          i+=2;
          const pType=readTypeStr();
          if(pType){params.push({name:pName,type:pType});env.set(pName,pType);}
        }else{
          i++;
        }
        if(tokens[i]?.s===",")i++;
      }
      if(tokens[i]?.s===")")i++;
      let resultType;
      if(tokens[i]?.s==="->"){
        if(tokens[i].pos<=targetOffset)zone="return-type";
        i++;
        resultType=readTypeStr();
      }
      functions.set(name,{name,parameters:params,resultType});
      let bodyStart=null;
      let declEnd=source.length;
      while(i<tokens.length&&tokens[i].s&&tokens[i].s!==";"){
        const tok=tokens[i];
        if(tok.s==="requires"||tok.s==="ensures"){
          if(tok.pos<=targetOffset)zone="contract";
        }else if(tok.s==="="&&bodyStart===null){
          bodyStart=tok.pos;
          if(tok.pos<=targetOffset)zone="body";
        }else if(tok.s==="let"&&identRe.test(tokens[i+1]?.s??"")&&tokens[i+2]?.s==="="){
          if(tok.pos<targetOffset){
            const inferred=inferSimpleExprType(tokens,i+3,env,functions);
            env.set(tokens[i+1].s,inferred);
          }
        }
        i++;
      }
      if(tokens[i]?.s===";"){declEnd=tokens[i].pos+1;i++;}
      if(targetOffset>=declStart&&targetOffset<=declEnd){
        enclosing={name,parameters:params,resultType,env,zone,declStart,declEnd,bodyStart};
      }
    }else{
      i++;
    }
  }
  if(!enclosing){
    enclosing={name:null,parameters:[],resultType:undefined,env:new Map(),zone:"top-level",declStart:0,declEnd:source.length,bodyStart:null};
  }
  // Refine zone and detect record field access (`recv.`) around targetOffset
  let prevPrevTok=null,prevTok=null,atTok=null;
  for(let k=0;k<tokens.length;k++){
    const tok=tokens[k];
    if(!tok.s)break;
    if(tok.pos<targetOffset){prevPrevTok=prevTok;prevTok=tok;}
    if(tok.pos===targetOffset){atTok=tok;break;}
    if(tok.pos>targetOffset)break;
  }
  let fieldAccess=null;
  const dotTail=/([A-Za-z_][A-Za-z_0-9]*)\s*\.\s*$/.exec(source.slice(0,targetOffset));
  const dotReceiver=dotTail?dotTail[1]:(prevTok?.s==="."&&prevPrevTok&&identRe.test(prevPrevTok.s)?prevPrevTok.s:null);
  if(dotReceiver){
    const recvType=enclosing.env.get(dotReceiver);
    const fields=parseRecordFields(recvType);
    if(fields.length){
      fieldAccess={receiver:dotReceiver,receiverType:recvType,fields};
      enclosing.zone="field-access";
    }
  }else if(prevTok&&(prevTok.s===":"||prevTok.s==="->")){
    if(enclosing.zone==="params"||enclosing.zone==="return-type"||prevTok.s==="->")enclosing.zone="return-type";
  }
  return {tokens,functions,enclosing,prevPrevTok,prevTok,atTok,fieldAccess};
}

function rankIdentifierSuggestions(target,context,expectedType){
  const scored=[];
  const seen=new Set();
  const add=(name,kind,signature,bonus=0)=>{
    if(seen.has(name))return;
    seen.add(name);
    const dist=levenshtein(target.toLowerCase(),name.toLowerCase());
    const prefix=name.toLowerCase().startsWith(target.toLowerCase())||target.toLowerCase().startsWith(name.toLowerCase())?-1:0;
    const score=dist+prefix-bonus;
    if(dist<=Math.max(3,Math.floor(target.length*0.6))||bonus>=2){
      scored.push({name,kind,signature,distance:dist,score});
    }
  };
  const idiom=IDIOM_HINTS[target];
  if(idiom){
    for(const prim of idiom.primitives){
      const entry=PRIMITIVE_CATALOG.find(p=>p.name===prim);
      add(prim,"idiom-primitive",entry?`(${entry.params.join(", ")}) -> ${entry.result}`:undefined,3);
    }
  }
  if(context.enclosing){
    for(const p of context.enclosing.parameters){
      const typeBonus=expectedType&&p.type===expectedType?1:0;
      add(p.name,"parameter",p.type,1+typeBonus);
    }
  }
  for(const fn of context.functions.values()){
    const sig=`(${fn.parameters.map(p=>`${p.name}:${p.type}`).join(", ")}) -> ${fn.resultType??"?"}`;
    const typeBonus=expectedType&&fn.resultType===expectedType?1:0;
    add(fn.name,"function",sig,1+typeBonus);
  }
  for(const p of PRIMITIVE_CATALOG){
    const typeBonus=expectedType&&p.result===expectedType?1:0;
    add(p.name,p.kind,`(${p.params.join(", ")}) -> ${p.result}`,typeBonus);
  }
  scored.sort((a,b)=>a.score-b.score||a.distance-b.distance||a.name.localeCompare(b.name));
  return scored.slice(0,6).map(({name,kind,signature})=>({name,kind,...(signature?{signature}:{})}));
}

export function validContinuationsAt(source,cursorOffset,expectedType){
  const offset=cursorOffset??source.length;
  const ctx=extractPartialContext(source,offset);
  const zone=ctx.enclosing.zone;
  const prev=ctx.prevTok?.s??"";
  const tokens=[];
  const types=[];
  const variables=[];
  const callables=[];

  if(zone==="field-access"&&ctx.fieldAccess){
    const matchingFields=ctx.fieldAccess.fields.filter(f=>!expectedType||f.type===expectedType);
    return {
      offset,
      zone,
      enclosingFunction:ctx.enclosing.name,
      ...(expectedType?{expectedType}:{}),
      receiver:{name:ctx.fieldAccess.receiver,type:ctx.fieldAccess.receiverType},
      fields:matchingFields,
      tokens:matchingFields.map(f=>f.name)
    };
  }
  if(zone==="top-level"){
    tokens.push("fn");
  }else if(zone==="return-type"||prev===":"||prev==="->"){
    types.push(...nativeTypes,"seq(T)","record(a:T,...)","choice(tag:T,...)");
  }else if(zone==="params"){
    tokens.push(")",",",":");
  }else{
    // contract or body expression
    if(zone==="contract"||prev===")"){
      tokens.push("->","requires","ensures","=");
    }
    if(zone==="body"||zone==="contract"){
      tokens.push("let","true","false","(","?","!",";");
      for(const [name,type] of ctx.enclosing.env.entries()){
        if(!expectedType||type===expectedType||type==="inferred"){
          variables.push({name,type});
        }
      }
      if(zone==="contract"&&ctx.enclosing.resultType){
        variables.push({name:"result",type:ctx.enclosing.resultType});
      }
      for(const fn of ctx.functions.values()){
        if(!expectedType||!fn.resultType||fn.resultType===expectedType){
          callables.push({
            name:fn.name,
            kind:"function",
            signature:`(${fn.parameters.map(p=>`${p.name}:${p.type}`).join(", ")}) -> ${fn.resultType??"inferred"}`
          });
        }
      }
      // Include type-relevant core primitives (compact, high-signal)
      const argTypes=new Set([...ctx.enclosing.env.values()]);
      for(const p of PRIMITIVE_CATALOG){
        if(p.kind==="word-primitive")continue; // include on demand to keep context tight
        const matchesReturn=!expectedType||p.result===expectedType||p.result==="T"||p.result==="U"||p.result.includes(expectedType);
        const matchesArg=p.params.some(pt=>argTypes.has(pt)||(pt==="seq(T)"&&[...argTypes].some(isNativeGenericSequenceType)));
        if(matchesReturn&&(matchesArg||!argTypes.size||["record","variant","seq","ints","iterate","fold","map","filter"].includes(p.name))){
          callables.push({name:p.name,kind:p.kind,signature:`(${p.params.join(", ")}) -> ${p.result}`});
        }
      }
    }
  }
  return {
    offset,
    zone,
    enclosingFunction:ctx.enclosing.name,
    ...(expectedType?{expectedType}:{}),
    tokens,
    ...(types.length?{types}:{}),
    ...(variables.length?{variables}:{}),
    ...(callables.length?{callables:callables.slice(0,16)}:{})
  };
}

function classifyError(source,error){
  const raw=String(error?.message??error);
  const offMatch=/at offset (\d+)/.exec(raw);
  const offset=offMatch?Number(offMatch[1]):source.length;
  const location=offsetToLocation(source,offset);
  const ctx=extractPartialContext(source,offset);
  const tok=ctx.atTok?.s??source.slice(offset,offset+16).split(/\s/)[0]??"";

  let code="syntax_error";
  let hint;
  let suggestions=[];
  let expectedType;

  if(/unknown or nonstatic record field (\S+)/i.test(raw)){
    code="unknown_field";
    const fm=/unknown or nonstatic record field ([A-Za-z_][A-Za-z_0-9]*)/i.exec(raw);
    const badField=fm?fm[1]:tok;
    // Locate receiver variable immediately before `.badField`
    const beforeDot=source.slice(0,offset+badField.length+4);
    const recvMatch=new RegExp(`([A-Za-z_][A-Za-z_0-9]*)\\s*\\.\\s*${badField}\\b`).exec(beforeDot);
    const recvName=recvMatch?recvMatch[1]:ctx.prevPrevTok?.s;
    const recvType=recvName?ctx.enclosing.env.get(recvName):undefined;
    const fields=parseRecordFields(recvType);
    if(fields.length){
      suggestions=fields
        .map(f=>({name:f.name,kind:"field",signature:f.type,distance:levenshtein(badField.toLowerCase(),f.name.toLowerCase())}))
        .sort((a,b)=>a.distance-b.distance||a.name.localeCompare(b.name))
        .slice(0,6)
        .map(({name,kind,signature})=>({name,kind,signature}));
      hint=`Unknown field "${badField}" on record \`${recvName}\`. Valid fields: ${fields.map(f=>`${f.name}:${f.type}`).join(", ")}.`;
    }else{
      hint=`Unknown or nonstatic record field "${badField}".`;
    }
  }else if((source.slice(offset,offset+3)==="???"||(tok==="?"&&source.slice(offset,offset+3)==="???"))||(/unknown (?:expression or variable|variable|identifier) "?(todo|\?)"?/i.test(raw))){
    code="typed_hole";
    expectedType=ctx.enclosing.resultType;
    hint=`Typed hole in \`${ctx.enclosing.name??"expression"}\`${expectedType?` (expected \`${expectedType}\`)`:""}. Add an \`ensures\` contract and run with \`autoFix: true\` to synthesize a provably-correct body, or fill using the valid continuations.`;
  }else if(/expected native type/i.test(raw)){
    code="unknown_type";
    const alias=TYPE_ALIASES[tok];
    if(alias){
      hint=`GS uses "${alias}" instead of "${tok}". Native types: ${nativeTypes.join(", ")}, seq(T), record(...), choice(...).`;
      suggestions=[{name:alias,kind:"type-alias",replacement:alias}];
    }else{
      hint=`Unknown type "${tok}". Native types: ${nativeTypes.join(", ")}, seq(T), record(...), choice(...).`;
      suggestions=nativeTypes.map(t=>({name:t,kind:"type"}));
    }
  }else if(/unknown (?:function|expression or variable|variable|identifier) "?(\S+?)"?(?:\s|$)/i.test(raw)){
    code="unknown_symbol";
    const m=/unknown (?:function|expression or variable|variable|identifier) "?([A-Za-z_][A-Za-z_0-9]*)"?/i.exec(raw);
    const sym=m?m[1]:tok;
    if(sym==="return"){
      code="dialect_syntax";
      hint='GS functions are pure expressions (`fn f(x:int)->int = expr;`) and do not use `return`. Remove `return`.';
    }else if(sym==="if"){
      code="dialect_syntax";
      hint='GS uses ternary conditional expressions (`cond ? then_expr : else_expr`) instead of `if (...) ... else ...`.';
    }else if(sym==="const"||sym==="var"){
      code="dialect_syntax";
      hint='GS uses `let x = expr in body` for local bindings instead of `const`/`var`.';
    }else if(IDIOM_HINTS[sym]){
      hint=IDIOM_HINTS[sym].note;
      suggestions=rankIdentifierSuggestions(sym,ctx);
    }else{
      suggestions=rankIdentifierSuggestions(sym,ctx);
      hint=suggestions.length
        ?`Unknown symbol "${sym}". Closest in-scope/primitive matches: ${suggestions.slice(0,3).map(s=>s.name).join(", ")}.`
        :`Unknown symbol "${sym}".`;
    }
  }else if(/expected ";"/.test(raw)&&offset>=source.trimEnd().length-1){
    code="missing_semicolon";
    hint='Every GS declaration must end with `;`.';
  }else if(/expected "fn", got "(function|def)"/.test(raw)){
    code="dialect_syntax";
    hint='GS declares functions with `fn name(param:type) -> type = expr;`.';
  }else if(/unexpected character|unterminated/i.test(raw)){
    code="lexical_error";
    if(source.slice(offset,offset+3)==="==="||source.slice(offset-1,offset+2)==="==="){
      code="dialect_syntax";
      hint='GS uses `==` and `!=` for equality (not `===`/`!==`).';
    }else if(source[offset]==="/"||source[offset]==="%"){
      code="dialect_syntax";
      hint='GS pure integer expressions form a total ring (`+`, `-`, `*`) without partial `/` or `%` operators. Use exact scaled integer units or cross-multiplication (e.g. `a * d <= b * c`).';
    }else if(source[offset]==="{"||tok==="{"){
      code="dialect_syntax";
      hint='GS function bodies are single pure expressions (`= expr;`), not `{ ... }` statement blocks. Use `let x = ... in ...` for local bindings.';
    }else{
      hint=`Lexical error at line ${location.line}, column ${location.column}.`;
    }
  }else if(/type|must be bool|differs from|incompatible operands/i.test(raw)){
    code="type_mismatch";
    if(/must be bool|for (?:and|or|not)\b/i.test(raw))expectedType="bool";
    else if(/requires int|expected int|for (?:add|sub|mul|div|mod)\b/i.test(raw))expectedType="int";
    else if(/requires text|expected text/i.test(raw))expectedType="text";
    hint=raw.replace(/^GS /,"");
  }else if(/arity|argument count|expects \d+/i.test(raw)){
    code="arity_mismatch";
    hint=raw.replace(/^GS /,"");
  }else if(/postcondition invokes a partial function/i.test(raw)){
    code="contract_partial_call";
    hint='Postconditions (`ensures`) may only call total functions (functions without `requires`). Either make the helper total or inline its expression in `ensures`.';
  }else if(/duplicate/i.test(raw)){
    code="duplicate_declaration";
    hint=raw.replace(/^GS /,"");
  }else if(source.slice(offset,offset+2)==="=>"&&ctx.enclosing.zone!=="body"){
    code="dialect_syntax";
    hint='Use `=` (not `=>`) to separate a `fn` header from its body expression.';
  }else if(tok==="{"&&ctx.enclosing.zone!=="top-level"){
    code="dialect_syntax";
    hint='GS function bodies are single pure expressions (`= expr;`), not `{ ... }` statement blocks. Use `let x = ... in ...` for local bindings.';
  }else if(tok==="="&&source.slice(Math.max(0,offset-2),offset+1)==="==="){
    code="dialect_syntax";
    hint='GS uses `==` and `!=` for equality (not `===`/`!==`).';
  }

  return {
    severity:"error",
    code,
    message:raw,
    location,
    enclosingFunction:ctx.enclosing.name,
    ...(hint?{hint}:{}),
    ...(suggestions.length?{suggestions}:{}),
    continuations:validContinuationsAt(source,offset,expectedType)
  };
}

// Mask string literals and // line comments with spaces of equal length so
// deterministic token-level rewrites never corrupt string contents or comments.
function maskStringsAndComments(source){
  const chars=[...source];
  let i=0;
  while(i<chars.length){
    if(chars[i]==="/"&&chars[i+1]==="/"){
      while(i<chars.length&&chars[i]!=="\n"){chars[i]=" ";i++;}
    }else if(chars[i]==='"'){
      chars[i]=" ";i++;
      while(i<chars.length){
        if(chars[i]==="\\"&&i+1<chars.length){chars[i]=" ";chars[i+1]=" ";i+=2;continue;}
        const end=chars[i]==='"';
        chars[i]=" ";i++;
        if(end)break;
      }
    }else{
      i++;
    }
  }
  return chars.join("");
}

function replaceAt(source,start,end,replacement){
  return source.slice(0,start)+replacement+source.slice(end);
}

function findMatchingDelim(masked,openIdx,openCh,closeCh){
  let depth=0;
  for(let i=openIdx;i<masked.length;i++){
    const ch=masked[i];
    if(ch===openCh)depth++;
    else if(ch===closeCh){depth--;if(depth===0)return i;}
  }
  return -1;
}

function splitTopLevelArgs(raw,masked){
  const args=[];
  let depth=0,start=0;
  for(let i=0;i<masked.length;i++){
    const ch=masked[i];
    if(ch==="("||ch==="["||ch==="{")depth++;
    else if((ch===")"||ch==="]"||ch==="}")&&depth>0)depth--;
    else if(ch===","&&depth===0){
      args.push(raw.slice(start,i).trim());
      start=i+1;
    }
  }
  const tail=raw.slice(start).trim();
  if(tail||args.length)args.push(tail);
  return args;
}

function isAtomicExpr(expr){
  return /^[A-Za-z_][A-Za-z_0-9]*$|^-?\d+$/.test(expr.trim());
}

function collectDefinedFnNames(masked){
  const names=new Set();
  const re=/(?:^|[;\n]\s*)(?:(?:export|pub|public|private)\s+)?(?:fn|function|def)\s+([A-Za-z_][A-Za-z_0-9]*)\s*\(/gm;
  let m;
  while((m=re.exec(masked))!==null)names.add(m[1]);
  return names;
}

function inferExprTypeHint(exprText,env){
  const t=exprText.trim();
  if(/^[A-Za-z_][A-Za-z_0-9]*$/.test(t))return env.get(t);
  const callM=/^([A-Za-z_][A-Za-z_0-9]*)\s*\(/.exec(t);
  if(callM){
    const sig=PRIMITIVE_SIGNATURES[callM[1]];
    if(sig&&sig.result&&!sig.result.includes("T")&&!sig.result.includes("U"))return sig.result;
  }
  return undefined;
}

function parsePureGuardBlock(rawInner,maskedInner){
  if(/\b(for|while|switch|try|throw|var)\b/.test(maskedInner))return null;
  const stmts=[];
  let i=0;
  const n=maskedInner.length;
  const skipWs=()=>{while(i<n&&/\s/.test(maskedInner[i]))i++;};
  while(i<n){
    skipWs();
    if(i>=n)break;
    // Early-return `if` statement: `if (cond) return e;` or `if (cond) { return e; }` or `if cond { return e; }`
    if(maskedInner.slice(i).startsWith("if")&&(i+2>=n||!/[A-Za-z_0-9]/.test(maskedInner[i+2]))){
      let j=i+2;
      while(j<n&&/\s/.test(maskedInner[j]))j++;
      let condText="",afterCondIdx=-1;
      if(maskedInner[j]==="("){
        const closeP=findMatchingDelim(maskedInner,j,"(",")");
        if(closeP===-1)return null;
        condText=rawInner.slice(j+1,closeP).trim();
        afterCondIdx=closeP+1;
      }else{
        const braceIdx=maskedInner.indexOf("{",j);
        if(braceIdx===-1)return null;
        condText=rawInner.slice(j,braceIdx).trim();
        afterCondIdx=braceIdx;
      }
      if(!condText)return null;
      let k=afterCondIdx;
      while(k<n&&/\s/.test(maskedInner[k]))k++;
      let thenExpr="",nextIdx=-1;
      if(maskedInner[k]==="{"){
        const closeB=findMatchingDelim(maskedInner,k,"{","}");
        if(closeB===-1)return null;
        const innerThen=rawInner.slice(k+1,closeB).trim().replace(/;+\s*$/,"").trim();
        const rm=/^return\s+([\s\S]+)$/.exec(innerThen);
        if(!rm)return null;
        thenExpr=rm[1].trim();
        nextIdx=closeB+1;
        while(nextIdx<n&&(maskedInner[nextIdx]===";"||/\s/.test(maskedInner[nextIdx])))nextIdx++;
      }else{
        // Single statement `return expr;`
        let depth=0,semi=-1;
        for(let p=k;p<n;p++){
          const ch=maskedInner[p];
          if(ch==="("||ch==="["||ch==="{")depth++;
          else if((ch===")"||ch==="]"||ch==="}")&&depth>0)depth--;
          else if(ch===";"&&depth===0){semi=p;break;}
        }
        if(semi===-1)return null;
        const innerThen=rawInner.slice(k,semi).trim();
        const rm=/^return\s+([\s\S]+)$/.exec(innerThen);
        if(!rm)return null;
        thenExpr=rm[1].trim();
        nextIdx=semi+1;
      }
      // Reject `else` here (handled by brace-if-else rule if standalone)
      let peek=nextIdx;
      while(peek<n&&/\s/.test(maskedInner[peek]))peek++;
      if(maskedInner.slice(peek).startsWith("else")&&!/[A-Za-z_0-9]/.test(maskedInner[peek+4]??""))return null;
      stmts.push({kind:"if-return",cond:condText,expr:thenExpr});
      i=nextIdx;
      continue;
    }
    // Regular statement up to `;` at depth 0 or end of block
    let depth=0,semi=-1;
    for(let p=i;p<n;p++){
      const ch=maskedInner[p];
      if(ch==="("||ch==="["||ch==="{")depth++;
      else if((ch===")"||ch==="]"||ch==="}")&&depth>0)depth--;
      else if(ch===";"&&depth===0){semi=p;break;}
    }
    const end=semi===-1?n:semi;
    const piece=rawInner.slice(i,end).trim();
    if(piece)stmts.push({kind:"stmt",text:piece});
    i=semi===-1?n:semi+1;
  }
  if(!stmts.length)return null;
  const last=stmts[stmts.length-1];
  if(last.kind!=="stmt")return null;
  const retTail=/^return\s+([\s\S]+)$/.exec(last.text);
  const finalExpr=retTail
    ?retTail[1].trim()
    :(!/^(?:const|let)\b/.test(last.text)&&!/^[A-Za-z_][A-Za-z_0-9]*\s*=[^=]/.test(last.text)?last.text:null);
  if(!finalExpr)return null;
  if(stmts.length===1&&!retTail)return null;

  const seen=new Set();
  const prefix=[];
  for(let k=0;k<stmts.length-1;k++){
    const st=stmts[k];
    if(st.kind==="if-return"){
      prefix.push(st);
    }else{
      const bm=/^(?:const|let)\s+([A-Za-z_][A-Za-z_0-9]*)(?:\s*:\s*[^=]+)?\s*=\s*([\s\S]+)$/.exec(st.text);
      if(!bm||seen.has(bm[1]))return null;
      seen.add(bm[1]);
      prefix.push({kind:"bind",name:bm[1],expr:bm[2].trim()});
    }
  }
  let acc=finalExpr;
  for(let k=prefix.length-1;k>=0;k--){
    const step=prefix[k];
    if(step.kind==="bind"){
      acc=`let ${step.name} = ${step.expr} in ${acc}`;
    }else if(step.kind==="if-return"){
      acc=`((${step.cond}) ? (${step.expr}) : (${acc}))`;
    }
  }
  return acc;
}

function tryRewriteBraceIfChain(current,masked){
  const ifRe=/\bif\b/g;
  let m;
  while((m=ifRe.exec(masked))!==null){
    const startIdx=m.index;
    let cursor=startIdx;
    const branches=[];
    let elseExpr=null;
    let endIdx=-1;
    let ok=true;

    while(true){
      if(!masked.slice(cursor).startsWith("if")||/[A-Za-z_0-9]/.test(masked[cursor+2]??"")){ok=false;break;}
      let j=cursor+2;
      while(j<masked.length&&/\s/.test(masked[j]))j++;
      let condText="",afterCond=-1;
      if(masked[j]==="("){
        const closeP=findMatchingDelim(masked,j,"(",")");
        if(closeP===-1){ok=false;break;}
        condText=current.slice(j+1,closeP).trim();
        afterCond=closeP+1;
      }else{
        const braceIdx=masked.indexOf("{",j);
        if(braceIdx===-1||masked.slice(j,braceIdx).includes(";")){ok=false;break;}
        condText=current.slice(j,braceIdx).trim();
        afterCond=braceIdx;
      }
      if(!condText){ok=false;break;}
      let k=afterCond;
      while(k<masked.length&&/\s/.test(masked[k]))k++;
      if(masked[k]!=="{"){ok=false;break;}
      const closeB=findMatchingDelim(masked,k,"{","}");
      if(closeB===-1){ok=false;break;}
      const innerRaw=current.slice(k+1,closeB).trim().replace(/;+\s*$/,"").trim();
      const innerMasked=masked.slice(k+1,closeB);
      if(/\b(for|while|switch|try|throw|var)\b/.test(innerMasked)){ok=false;break;}
      const cleanThen=innerRaw.replace(/^return\s+/,"").trim();
      if(!cleanThen||innerMasked.includes("{")){ok=false;break;}
      branches.push({cond:condText,expr:cleanThen});

      let p=closeB+1;
      while(p<masked.length&&/\s/.test(masked[p]))p++;
      if(!masked.slice(p).startsWith("else")||/[A-Za-z_0-9]/.test(masked[p+4]??"")){ok=false;break;}
      p+=4;
      while(p<masked.length&&/\s/.test(masked[p]))p++;
      if(masked.slice(p).startsWith("if")&&!/[A-Za-z_0-9]/.test(masked[p+2]??"")){
        cursor=p;
        continue;
      }
      if(masked[p]!=="{"){ok=false;break;}
      const closeE=findMatchingDelim(masked,p,"{","}");
      if(closeE===-1){ok=false;break;}
      const elseRaw=current.slice(p+1,closeE).trim().replace(/;+\s*$/,"").trim();
      const elseMasked=masked.slice(p+1,closeE);
      if(/\b(for|while|switch|try|throw|var)\b/.test(elseMasked)||elseMasked.includes("{")){ok=false;break;}
      elseExpr=elseRaw.replace(/^return\s+/,"").trim();
      if(!elseExpr){ok=false;break;}
      endIdx=closeE+1;
      break;
    }

    if(ok&&branches.length&&elseExpr!==null&&endIdx!==-1){
      let expr=elseExpr;
      for(let b=branches.length-1;b>=0;b--){
        expr=`((${branches[b].cond}) ? (${branches[b].expr}) : (${expr}))`;
      }
      return {start:startIdx,end:endIdx,replacement:expr};
    }
  }
  return null;
}

function inferParamTypeFromBody(paramName,bodyMasked){
  const esc=paramName.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  if(new RegExp(`\\btext_(?:len|at|slice|concat)\\s*\\([^)]*\\b${esc}\\b`).test(bodyMasked))return "text";
  if(new RegExp(`\\b${esc}\\s*\\.\\s*(?:slice|substring|substr|charAt|charCodeAt)\\s*\\(`).test(bodyMasked))return "text";
  if(new RegExp(`\\bints_(?:len|get|set|concat)\\s*\\([^)]*\\b${esc}\\b`).test(bodyMasked))return "ints";
  if(new RegExp(`!\\s*${esc}\\b|\\b${esc}\\s*(?:&&|\\|\\|)|(?:&&|\\|\\|)\\s*${esc}\\b|\\b${esc}\\s*\\?`).test(bodyMasked))return "bool";
  return "int";
}

// Deterministic, non-speculative syntactic & type-alias normalization.
// Every applied transformation is recorded in `fixes` and independently checked
// by compiling with canonical `compileNative`.
export function autoFixNativeSource(source,{schema,maxPasses=40}={}) {
  const fixes=[];
  let current=source;
  let tempCounter=0;
  const apply=(kind,start,end,replacement,description)=>{
    const before=current.slice(start,end);
    if(before===replacement)return false;
    fixes.push({kind,offset:start,before,after:replacement,description});
    current=replaceAt(current,start,end,replacement);
    return true;
  };

  for(let pass=0;pass<maxPasses;pass++){
    try{
      const program=compileNative(current,{schema});
      return {ok:true,changed:fixes.length>0,source:current,semanticHash:program.semanticHash,fixes,program};
    }catch(error){
      const masked=maskStringsAndComments(current);
      let changed=false;

      // 0a. Pre-parse sanitizer: strip `</think>` preamble (or trailing commentary if code precedes tag)
      const thinkIdx=masked.toLowerCase().lastIndexOf("</think>");
      if(thinkIdx!==-1){
        const tagEnd=thinkIdx+"</think>".length;
        const afterThink=current.slice(tagEnd).trim();
        const beforeThink=current.slice(0,thinkIdx).trim();
        if(/\b(?:fn|def)\s+[A-Za-z_]\w*\s*\(/.test(afterThink)){
          changed=apply("strip-think-preamble",0,current.length,afterThink,
            "Stripped `</think>` reasoning preamble before final function declaration");
          if(changed)continue;
        }else if(/\b(?:fn|def)\s+[A-Za-z_]\w*\s*\(/.test(beforeThink)){
          changed=apply("strip-think-trailing",0,current.length,beforeThink,
            "Stripped trailing commentary after `</think>` tag");
          if(changed)continue;
        }
      }

      // 0b. Pre-parse sanitizer: extract markdown code fence or strip stray ``` markers
      const fenced=/```(?:[a-zA-Z0-9_-]+)?\s*\n([\s\S]*?)```/.exec(masked);
      if(fenced){
        const inner=current.slice(fenced.index,fenced.index+fenced[0].length)
          .replace(/^```(?:[a-zA-Z0-9_-]+)?\s*\n/,"").replace(/```$/,"").trim();
        changed=apply("strip-markdown-fence",0,current.length,inner,
          "Extracted GS source from markdown code fence");
        if(changed)continue;
      }else if(/```/.test(masked)){
        const stripped=current.replace(/```[a-zA-Z0-9_-]*/g,"").trim();
        changed=apply("strip-markdown-fence",0,current.length,stripped,
          "Stripped stray markdown code fence marker");
        if(changed)continue;
      }

      // 0c. Pre-parse sanitizer: strip trailing junk after last `;` outside strings (never chop closing `}`)
      const lastSemi=masked.lastIndexOf(";");
      if(lastSemi!==-1&&lastSemi<current.length-1){
        const trailing=current.slice(lastSemi+1).trim();
        if(trailing.length>0&&!trailing.startsWith("}")&&!/^\s*\/\//.test(trailing)){
          changed=apply("strip-trailing-junk",lastSemi+1,current.length,"",
            "Stripped trailing non-code text after final semicolon");
          if(changed)continue;
        }
      }

      // 0d. Collapse duplicate/empty `;` statements outside strings
      const dupSemi=/;\s*;/.exec(masked);
      if(dupSemi){
        changed=apply("collapse-empty-semicolons",dupSemi.index,dupSemi.index+dupSemi[0].length,";",
          "Collapsed duplicate empty semicolon");
        if(changed)continue;
      }

      // 0e. Slice lowering: `ident[start..end]` -> built-in `text_slice(ident, start, end)`
      const sliceMatch=/\b([A-Za-z_]\w*)\s*\[\s*([^\]".]+?)\s*\.\.\s*([^\]".]+?)\s*\]/.exec(masked);
      if(sliceMatch){
        const sStart=sliceMatch.index;
        const sEnd=sStart+sliceMatch[0].length;
        const ident=sliceMatch[1];
        const inner=current.slice(sStart+sliceMatch[0].indexOf("[")+1,sEnd-1);
        const dotIdx=inner.indexOf("..");
        if(dotIdx!==-1){
          const a=inner.slice(0,dotIdx).trim();
          const b=inner.slice(dotIdx+2).trim();
          changed=apply("text-slice-lowering",sStart,sEnd,`text_slice(${ident}, ${a}, ${b})`,
            "Lowered slice syntax `ident[a..b]` to built-in `text_slice(ident, a, b)`");
          if(changed)continue;
        }
      }

      // 0. Typed hole synthesis: `fn ... ensures ... = ???;` or `= todo;` -> bodyless contract synthesis
      const holeMatch=/(\bensures\b[^;]*?)(\s*=\s*(?:\?\?\?|todo)\s*)(?=;)/.exec(masked);
      if(holeMatch){
        const holeStart=holeMatch.index+holeMatch[1].length;
        const holeEnd=holeStart+holeMatch[2].length;
        const candidate=replaceAt(current,holeStart,holeEnd,"");
        let accepted=false;
        try{compileNative(candidate,{schema});accepted=true;}catch(e2){
          const m2=/at offset (\d+)/.exec(String(e2?.message??""));
          if(m2&&Number(m2[1])>holeStart)accepted=true;
        }
        if(accepted){
          changed=apply("hole-synthesis",holeStart,holeEnd,"",
            "Synthesized function body directly from `ensures` contract (removed typed hole)");
          if(changed)continue;
        }
      }

      // 1a. Strip visibility/export qualifiers before function declarations (`export fn`, `pub fn`, `public fn`)
      const visKw=/(^|[;\n]\s*)(export|pub|public|private)(\s+(?:fn|function|def)\s+[A-Za-z_][A-Za-z_0-9]*\s*\()/m.exec(masked);
      if(visKw){
        const start=visKw.index+visKw[1].length;
        const end=start+visKw[2].length+1;
        changed=apply("visibility-prefix",start,end,"",`Removed \`${visKw[2]}\` qualifier before function declaration`);
        if(changed)continue;
      }

      // 1. Top-level `function name(` or `def name(` -> `fn name(`
      const fnKw=/(^|[;\n]\s*)(function|def)(\s+[A-Za-z_][A-Za-z_0-9]*\s*\()/m.exec(masked);
      if(fnKw){
        const start=fnKw.index+fnKw[1].length;
        changed=apply("keyword-alias",start,start+fnKw[2].length,"fn",`Replaced \`${fnKw[2]}\` with \`fn\``);
        if(changed)continue;
      }

      // 2. Strict equality `===` / `!==` -> `==` / `!=`
      const eq3=/(===|!==)/.exec(masked);
      if(eq3){
        const rep=eq3[1]==="==="?"==":"!=";
        changed=apply("operator-alias",eq3.index,eq3.index+3,rep,`Normalized \`${eq3[1]}\` to \`${rep}\``);
        if(changed)continue;
      }

      // 2b. Python boolean keywords `and` / `or` / `not` -> `&&` / `||` / `!`
      const pyBool=/(?<=[\s)])(and|or)(?=[\s(])|(?<=[\s(=:?&|,])(not)(?=\s+[A-Za-z_(])/.exec(masked);
      if(pyBool){
        const kw=pyBool[1]??pyBool[2];
        const rep=kw==="and"?"&&":kw==="or"?"||":"!";
        changed=apply("boolean-keyword",pyBool.index,pyBool.index+kw.length,rep,`Normalized Python \`${kw}\` to \`${rep}\``);
        if(changed)continue;
      }

      // 3. Type aliases in `: <alias>` or `-> <alias>` slots
      const aliasNames=Object.keys(TYPE_ALIASES).filter(k=>/^[A-Za-z_][A-Za-z_0-9]*$/.test(k)).join("|");
      const typeRe=new RegExp(`(:|->)(\\s*)(${aliasNames})\\b`);
      const typeMatch=typeRe.exec(masked);
      if(typeMatch){
        const start=typeMatch.index+typeMatch[1].length+typeMatch[2].length;
        const rawType=typeMatch[3];
        const canonicalType=TYPE_ALIASES[rawType];
        changed=apply("type-alias",start,start+rawType.length,canonicalType,`Normalized type \`${rawType}\` to \`${canonicalType}\``);
        if(changed)continue;
      }

      // 3b. Parameter type inference for unannotated `fn name(x, y)` parameters
      const fnParamRe=/\bfn\s+[A-Za-z_][A-Za-z_0-9]*\s*\(/g;
      let fpm;
      while((fpm=fnParamRe.exec(masked))!==null){
        const openP=masked.indexOf("(",fpm.index);
        const closeP=findMatchingDelim(masked,openP,"(",")");
        if(closeP===-1)continue;
        const rawParams=current.slice(openP+1,closeP);
        if(!rawParams.trim())continue;
        const parts=splitTopLevelArgs(rawParams,masked.slice(openP+1,closeP));
        const hasUntyped=parts.some(p=>/^[A-Za-z_][A-Za-z_0-9]*$/.test(p));
        if(!hasUntyped)continue;
        // Slice body up to next top-level fn or end of decl
        const afterParams=masked.slice(closeP+1);
        const nextFn=/(?:^|[;\n]\s*)(?:(?:export|pub|public|private)\s+)?(?:fn|function|def)\s+[A-Za-z_]/m.exec(afterParams);
        const bodySlice=nextFn?afterParams.slice(0,nextFn.index):afterParams;
        const typedParts=parts.map(p=>{
          if(/^[A-Za-z_][A-Za-z_0-9]*$/.test(p)){
            const inferred=inferParamTypeFromBody(p,bodySlice);
            return `${p}: ${inferred}`;
          }
          return p;
        });
        const newParams=typedParts.join(", ");
        const candidate=replaceAt(current,openP+1,closeP,newParams);
        // Verify candidate either compiles or advances past the parameter list
        let accepted=false;
        try{compileNative(candidate,{schema});accepted=true;}catch(e2){
          const m2=/at offset (\d+)/.exec(String(e2?.message??""));
          if(m2&&Number(m2[1])>openP+1+newParams.length)accepted=true;
        }
        if(accepted){
          changed=apply("param-type-inference",openP+1,closeP,newParams,
            `Inferred missing parameter types (${newParams})`);
          break;
        }
      }
      if(changed)continue;

      // 4. `fn name(...)[-> T][requires/ensures ...] => expr` -> `= expr`
      const arrowHeader=/(\bfn\s+[A-Za-z_][A-Za-z_0-9]*\s*\([^)]*\)[^;]*?)(=>)/.exec(masked);
      if(arrowHeader){
        const start=arrowHeader.index+arrowHeader[1].length;
        changed=apply("header-arrow",start,start+2,"=","Replaced `=>` with `=` in `fn` header");
        if(changed)continue;
      }

      // 5. `= return <expr>` -> `= <expr>`
      const retMatch=/(=\s*)(return\s+)/.exec(masked);
      if(retMatch){
        const start=retMatch.index+retMatch[1].length;
        changed=apply("remove-return",start,start+retMatch[2].length,"","Removed `return` from pure GS expression body");
        if(changed)continue;
      }

      // 5b. Pure single-assignment + early-return guard `{ ... }` function block -> GS `let ... in ...` / ternary
      // Strictly rejects loops (`for`/`while`), reassignments (`x = ...`), `switch`, `try`, `throw`, `var`.
      const blockHeaderRe=/(\bfn\s+[A-Za-z_][A-Za-z_0-9]*\s*\([^)]*\)(?:\s*->\s*[A-Za-z_][A-Za-z_0-9(),\s]*)?(?:\s+(?:requires|ensures)\s+(?:[^;{=]|[<>!=]=)+)*)\s*(=)?\s*\{/g;
      let bhm;
      while((bhm=blockHeaderRe.exec(masked))!==null){
        const openBrace=masked.indexOf("{",bhm.index+bhm[1].length);
        const closeBrace=findMatchingDelim(masked,openBrace,"{","}");
        if(closeBrace===-1)continue;
        const rawInner=current.slice(openBrace+1,closeBrace);
        const maskedInner=masked.slice(openBrace+1,closeBrace);
        const rewritten=parsePureGuardBlock(rawInner,maskedInner);
        if(rewritten){
          const hasEq=Boolean(bhm[2]);
          const afterClose=masked.slice(closeBrace+1).trimStart();
          const needsSemi=!afterClose.startsWith(";");
          const rep=(hasEq?rewritten:`= ${rewritten}`)+(needsSemi?";":"");
          changed=apply("pure-block-to-let",openBrace,closeBrace+1,rep,
            "Converted pure single-assignment/guard `{ ... }` block into GS expression");
          break;
        }
      }
      if(changed)continue;

      // 6a. Brace-delimited `if/else if/else` (with or without parens around condition) -> nested GS ternary
      const braceIf=tryRewriteBraceIfChain(current,masked);
      if(braceIf){
        changed=apply("brace-if-to-ternary",braceIf.start,braceIf.end,braceIf.replacement,
          "Converted brace-delimited `if/else` chain to GS ternary");
        if(changed)continue;
      }

      // 6. Single-expression `if (cond) thenExpr else elseExpr` -> `(cond) ? (thenExpr) : (elseExpr)`
      const ifMatch=/\bif\s*\(/.exec(masked);
      if(ifMatch){
        const openIdx=masked.indexOf("(",ifMatch.index);
        const closeIdx=findMatchingDelim(masked,openIdx,"(",")");
        if(closeIdx!==-1){
          const afterCond=masked.slice(closeIdx+1);
          const elseMatch=/\belse\b/.exec(afterCond);
          if(elseMatch){
            const elseStart=closeIdx+1+elseMatch.index;
            const semiIdx=masked.indexOf(";",elseStart);
            const endIdx=semiIdx===-1?current.length:semiIdx;
            const condText=current.slice(openIdx,closeIdx+1).trim();
            const thenText=current.slice(closeIdx+1,elseStart).trim();
            const elseText=current.slice(elseStart+4,endIdx).trim();
            if(thenText&&elseText&&!thenText.includes("{")&&!elseText.includes("{")){
              changed=apply("if-to-ternary",ifMatch.index,endIdx,`${condText} ? ${thenText} : ${elseText}`,
                "Converted `if (...) ... else ...` to GS ternary `cond ? a : b`");
              if(changed)continue;
            }
          }
        }
      }

      // 6b. Semicolon `let`/`const` bindings inside function body: `let x = e1; e2` -> `let x = e1 in e2`
      const semiLet=/\b(let|const)\s+([A-Za-z_][A-Za-z_0-9]*)\s*=\s*([^;]+?);(\s*)(?!(?:fn|function|def|export|pub|public|private)\b)(?=\S)/.exec(masked);
      if(semiLet){
        const start=semiLet.index;
        const end=start+semiLet[0].length;
        const varName=semiLet[2];
        const valExpr=current.slice(start+semiLet[0].indexOf("=")+1,start+semiLet[0].lastIndexOf(";")).trim();
        changed=apply("semicolon-let-to-in",start,end,`let ${varName} = ${valExpr} in `,
          `Converted \`${semiLet[1]} ${varName} = ...;\` to GS \`let ${varName} = ... in\``);
        if(changed)continue;
      }

      // 6c. Python conditional expression `= thenExpr if cond else elseExpr;` -> `= ((cond) ? (thenExpr) : (elseExpr));`
      const pyTernary=/(=\s*)([^;{}\n]+?)\s+\bif\b\s+([^;{}\n]+?)\s+\belse\b\s+([^;{}\n]+?)(?=;|$)/.exec(masked);
      if(pyTernary&&!/\bif\b/.test(pyTernary[2])){
        const start=pyTernary.index+pyTernary[1].length;
        const end=pyTernary.index+pyTernary[0].length;
        const thenText=current.slice(start,start+pyTernary[2].length).trim();
        const condStart=masked.indexOf("if",start+pyTernary[2].length)+2;
        const elseIdx=masked.indexOf("else",condStart);
        const condText=current.slice(condStart,elseIdx).trim();
        const elseText=current.slice(elseIdx+4,end).trim();
        if(thenText&&condText&&elseText){
          changed=apply("python-ternary",start,end,`((${condText}) ? (${thenText}) : (${elseText}))`,
            "Converted Python `a if cond else b` to GS ternary `(cond) ? (a) : (b)`");
          if(changed)continue;
        }
      }

      // 7a. Type-directed method syntax: `s.slice(a,b)`, `s.substring(a,b)`, `s.charCodeAt(i)`, `s.charAt(i)`, `x.concat(y)`
      const methodMatch=/\b([A-Za-z_][A-Za-z_0-9]*)\s*\.\s*(slice|substring|substr|charCodeAt|charAt|concat)\s*\(/.exec(masked);
      if(methodMatch){
        const recv=methodMatch[1];
        const method=methodMatch[2];
        const openP=masked.indexOf("(",methodMatch.index);
        const closeP=findMatchingDelim(masked,openP,"(",")");
        if(closeP!==-1){
          const ctx=extractPartialContext(current,methodMatch.index);
          const recvType=ctx.enclosing.env.get(recv);
          const argsRaw=current.slice(openP+1,closeP).trim();
          let targetPrim=null;
          if((method==="slice"||method==="substring"||method==="substr")&&recvType==="text")targetPrim="text_slice";
          else if((method==="charCodeAt"||method==="charAt")&&recvType==="text")targetPrim="text_at";
          else if(method==="concat"){
            if(recvType==="text")targetPrim="text_concat";
            else if(recvType==="ints")targetPrim="ints_concat";
            else if(isNativeGenericSequenceType(recvType))targetPrim="seq_concat";
          }
          if(targetPrim){
            const rep=argsRaw?`${targetPrim}(${recv}, ${argsRaw})`:`${targetPrim}(${recv})`;
            changed=apply("method-to-primitive",methodMatch.index,closeP+1,rep,
              `Lowered \`${recv}.${method}(...)\` using type \`${recvType}\` -> \`${targetPrim}(...)\``);
            if(changed)continue;
          }
        }
      }

      // 7b. Type-directed `.length` property on variable or primitive call (`s.length`, `text_concat(a,b).length`)
      const propLenMatch=/([A-Za-z_][A-Za-z_0-9]*(?:\s*\([^()]*\))?)\s*\.\s*length\b/.exec(masked);
      if(propLenMatch){
        const recvText=current.slice(propLenMatch.index,propLenMatch.index+propLenMatch[1].length).trim();
        const ctx=extractPartialContext(current,propLenMatch.index);
        const recvType=inferExprTypeHint(recvText,ctx.enclosing.env);
        const mapped=recvType==="text"?"text_len":recvType==="ints"?"ints_len":isNativeGenericSequenceType(recvType)?"seq_len":undefined;
        if(mapped){
          changed=apply("property-length-to-primitive",propLenMatch.index,propLenMatch.index+propLenMatch[0].length,`${mapped}(${recvText})`,
            `Lowered \`${recvText}.length\` using type \`${recvType}\` -> \`${mapped}(${recvText})\``);
          if(changed)continue;
        }
      }

      // 7c. Pure math idiom auto-lowering: `Math.abs`/`abs`, `Math.min`/`min`, `Math.max`/`max`, `clamp`
      // Skipped if shadowed by a user-defined function of the same name in this source.
      const definedFns=collectDefinedFnNames(masked);
      const mathRe=/\b(?:Math\s*\.\s*)?(abs|min|max|clamp)\s*\(/g;
      let mm;
      while((mm=mathRe.exec(masked))!==null){
        const opName=mm[1];
        if(!mm[0].startsWith("Math")&&definedFns.has(opName))continue;
        const openP=masked.indexOf("(",mm.index);
        const closeP=findMatchingDelim(masked,openP,"(",")");
        if(closeP===-1)continue;
        const innerRaw=current.slice(openP+1,closeP);
        const innerMasked=masked.slice(openP+1,closeP);
        // Prefer innermost call if nested math calls exist inside args
        if(/\b(?:Math\s*\.\s*)?(?:abs|min|max|clamp)\s*\(/.test(innerMasked))continue;
        const args=splitTopLevelArgs(innerRaw,innerMasked);
        let lowered=null;
        const bindArg=(expr)=>{
          if(isAtomicExpr(expr))return {ref:expr.trim(),bind:null};
          const tmp=`__gs_${tempCounter++}`;
          return {ref:tmp,bind:`let ${tmp} = (${expr.trim()}) in `};
        };
        if(opName==="abs"&&args.length===1&&args[0]){
          const a=bindArg(args[0]);
          lowered=`(${a.bind??""}${a.ref} < 0 ? -${a.ref} : ${a.ref})`;
        }else if((opName==="min"||opName==="max")&&args.length===2&&args[0]&&args[1]){
          const a=bindArg(args[0]);
          const b=bindArg(args[1]);
          const cmp=opName==="min"?"<":">";
          lowered=`(${a.bind??""}${b.bind??""}${a.ref} ${cmp} ${b.ref} ? ${a.ref} : ${b.ref})`;
        }else if(opName==="clamp"&&args.length===3&&args[0]&&args[1]&&args[2]){
          const x=bindArg(args[0]);
          const lo=bindArg(args[1]);
          const hi=bindArg(args[2]);
          lowered=`(${x.bind??""}${lo.bind??""}${hi.bind??""}${x.ref} < ${lo.ref} ? ${lo.ref} : (${x.ref} > ${hi.ref} ? ${hi.ref} : ${x.ref}))`;
        }
        if(lowered){
          changed=apply("math-idiom-lowering",mm.index,closeP+1,lowered,
            `Lowered pure math idiom \`${opName}(...)\` to canonical GS conditional expression`);
          break;
        }
      }
      if(changed)continue;

      // 7. Type-directed `len(arg)` -> `text_len(arg)` / `ints_len(arg)` / `seq_len(arg)`
      const lenMatch=/\b(len|length)\s*\(\s*([A-Za-z_][A-Za-z_0-9]*)\s*\)/.exec(masked);
      if(lenMatch){
        const ctx=extractPartialContext(current,lenMatch.index);
        const argName=lenMatch[2];
        const argType=ctx.enclosing.env.get(argName);
        const mapped=argType==="text"?"text_len":argType==="ints"?"ints_len":isNativeGenericSequenceType(argType)?"seq_len":undefined;
        if(mapped){
          changed=apply("type-directed-primitive",lenMatch.index,lenMatch.index+lenMatch[1].length,mapped,
            `Resolved \`${lenMatch[1]}(${argName})\` using parameter type \`${argType}\` -> \`${mapped}\``);
          if(changed)continue;
        }
      }

      // 8. Missing trailing semicolon at EOF
      const trimmed=current.trimEnd();
      if(trimmed.length&&!trimmed.endsWith(";")){
        try{
          compileNative(trimmed+";",{schema});
          changed=apply("missing-semicolon",trimmed.length,trimmed.length,";","Appended missing trailing `;`");
          if(changed)continue;
        }catch{}
      }

      if(!changed){
        return {ok:false,changed:fixes.length>0,source:current,fixes,error};
      }
    }
  }
  try{
    const program=compileNative(current,{schema});
    return {ok:true,changed:fixes.length>0,source:current,semanticHash:program.semanticHash,fixes,program};
  }catch(error){
    return {ok:false,changed:fixes.length>0,source:current,fixes,error};
  }
}

export function splitTopLevelDeclarations(source){
  const masked=maskStringsAndComments(source);
  const decls=[];
  let depth=0,start=0;
  for(let i=0;i<masked.length;i++){
    const ch=masked[i];
    if(ch==="(")depth++;
    else if(ch===")"&&depth>0)depth--;
    else if(ch===";"&&depth===0){
      const raw=source.slice(start,i+1);
      const leadWs=raw.length-raw.trimStart().length;
      const declStart=start+leadWs;
      const text=source.slice(declStart,i+1);
      if(text.trim())decls.push({start:declStart,end:i+1,text});
      start=i+1;
    }
  }
  const tail=source.slice(start);
  if(tail.trim()){
    const leadWs=tail.length-tail.trimStart().length;
    decls.push({start:start+leadWs,end:source.length,text:source.slice(start+leadWs)});
  }
  return decls;
}

function diagnoseMultiDeclaration(source,{schema}){
  const decls=splitTopLevelDeclarations(source);
  if(decls.length<2)return null;
  let validPrefix="";
  const compiledFunctions=[];
  const diagnostics=[];
  let compiledDeclarations=0;
  let failedDeclarations=0;
  for(const decl of decls){
    const sep=validPrefix?"\n":"";
    const candidate=validPrefix+sep+decl.text;
    const prefixLen=validPrefix.length+sep.length;
    try{
      const prog=compileNative(candidate,{schema});
      validPrefix=candidate;
      compiledDeclarations++;
      const latest=prog.functions[prog.functions.length-1];
      if(latest){
        compiledFunctions.push({
          name:latest.name,
          parameters:latest.parameters,
          resultType:latest.resultType,
          contracts:{requires:latest.requires.length,ensures:latest.ensures.length}
        });
      }
    }catch(error){
      failedDeclarations++;
      const rawMsg=String(error?.message??error);
      const offMatch=/at offset (\d+)/.exec(rawMsg);
      const localOff=offMatch?Math.max(0,Number(offMatch[1])-prefixLen):decl.text.length;
      const globalOff=Math.min(source.length,decl.start+localOff);
      const remappedError=offMatch
        ?new Error(rawMsg.replace(/at offset \d+/,`at offset ${globalOff}`))
        :new Error(`${rawMsg} at offset ${globalOff}`);
      const d=classifyError(source,remappedError);
      diagnostics.push(d);
    }
  }
  if(!diagnostics.length)return null;
  return {
    diagnostics,
    compiledFunctions,
    partialSummary:{
      totalDeclarations:decls.length,
      compiledDeclarations,
      failedDeclarations
    }
  };
}

export function summarizeNativeSource(source,{schema}={}){
  const sourceBytes=Buffer.byteLength(source,"utf8");
  let program=null;
  let recoveredPartial=false;
  try{
    program=compileNative(source,{schema});
  }catch{
    const decls=splitTopLevelDeclarations(source);
    let validPrefix="";
    for(const decl of decls){
      const candidate=validPrefix?(validPrefix+"\n"+decl.text):decl.text;
      try{
        program=compileNative(candidate,{schema});
        validPrefix=candidate;
        recoveredPartial=true;
      }catch{}
    }
  }
  if(!program){
    return {
      schema:"gs-code/native-outline-v1",
      ok:false,
      sourceBytes,
      functions:[]
    };
  }
  const fnNames=new Set(program.functions.map(f=>f.name));
  const collectCalls=(node,out)=>{
    if(!node||typeof node!=="object")return;
    if(node.op==="call"&&fnNames.has(node.name))out.add(node.name);
    if(Array.isArray(node.args))for(const a of node.args)collectCalls(a,out);
  };
  const calledByMap=new Map(program.functions.map(f=>[f.name,new Set()]));
  const renderedFull=renderNativeSource(program);
  const renderedDecls=splitTopLevelDeclarations(renderedFull);
  const declHeaderByName=new Map();
  for(const rd of renderedDecls){
    const m=/^fn\s+([A-Za-z_][A-Za-z_0-9]*)\s*\(/.exec(rd.text.trim());
    if(m){
      const eqIdx=rd.text.indexOf(" = ");
      declHeaderByName.set(m[1],eqIdx!==-1?rd.text.slice(0,eqIdx).trim()+";":rd.text.trim());
    }
  }
  const functions=program.functions.map(fn=>{
    const calls=new Set();
    collectCalls(fn.body,calls);
    for(const r of fn.requires)collectCalls(r,calls);
    for(const e of fn.ensures)collectCalls(e,calls);
    for(const callee of calls)calledByMap.get(callee)?.add(fn.name);
    const sig=`fn ${fn.name}(${fn.parameters.map(p=>`${p.name}:${p.type}`).join(", ")}) -> ${fn.resultType}`;
    return {
      name:fn.name,
      signature:sig,
      interface:declHeaderByName.get(fn.name)??sig+";",
      contracts:{requires:fn.requires.length,ensures:fn.ensures.length},
      calls:[...calls].sort(),
      calledBy:[]
    };
  });
  for(const fn of functions)fn.calledBy=[...(calledByMap.get(fn.name)??[])].sort();
  const outlineText=functions.map(f=>f.interface).join("\n");
  const outlineBytes=Buffer.byteLength(outlineText,"utf8");
  const savedBytes=Math.max(0,sourceBytes-outlineBytes);
  const compressionPct=sourceBytes>0?Math.round((savedBytes/sourceBytes)*1000)/10:0;
  return {
    schema:"gs-code/native-outline-v1",
    ok:true,
    partial:recoveredPartial,
    semanticHash:program.semanticHash,
    functionCount:functions.length,
    metrics:{
      sourceBytes,
      outlineBytes,
      savedBytes,
      compressionPct
    },
    outlineText,
    functions
  };
}

export async function diagnoseNativeSource(source,{cursor,autoFix=false,verify=false,repair=false,allErrors=true,solver="native",schema}={}){
  const started=performance.now();
  let workingSource=source;
  let fixes=[];

  if(autoFix){
    const fixed=autoFixNativeSource(source,{schema});
    workingSource=fixed.source;
    fixes=fixed.fixes;
  }

  let program;
  try{
    program=compileNative(workingSource,{schema});
  }catch(error){
    const multi=allErrors?diagnoseMultiDeclaration(workingSource,{schema}):null;
    const diagnostics=multi?multi.diagnostics:[classifyError(workingSource,error)];
    return {
      schema:"gs-code/native-diagnostics-v1",
      ok:false,
      stage:"compile",
      ...(multi?{functions:multi.compiledFunctions,partialSummary:multi.partialSummary}:{}),
      ...(fixes.length?{autoFix:{applied:fixes,source:workingSource}}:{}),
      diagnostics,
      ...(cursor!==undefined?{continuations:validContinuationsAt(workingSource,cursor)}:{}),
      elapsedMs:Math.round((performance.now()-started)*1000)/1000
    };
  }

  const summary=program.functions.map(fn=>({
    name:fn.name,
    parameters:fn.parameters,
    resultType:fn.resultType,
    contracts:{requires:fn.requires.length,ensures:fn.ensures.length}
  }));

  let proofReport;
  const diagnostics=[];
  let repaired;

  if(verify){
    const verifier=await createNativeVerifier({solver});
    try{proofReport=await verifier.checkProgram(program);}finally{await verifier.close();}
    for(const fnReport of proofReport.functions){
      if(fnReport.status!=="proven"&&fnReport.status!=="unchecked"){
        diagnostics.push({
          severity:"error",
          code:"contract_violation",
          function:fnReport.name,
          status:fnReport.status,
          message:`Function \`${fnReport.name}\` failed contract verification (${fnReport.status})`,
          ...(fnReport.counterexample?{counterexample:fnReport.counterexample}:{}),
          hint:"Inspect the counterexample and tighten the body expression or run with repair=true to synthesize a contract-verified fix."
        });
      }
    }
    if(repair&&diagnostics.length){
      const session=await createNativeEditSession({program,solver,proofSpace:false});
      try{
        const goals=[];
        for(const d of diagnostics){
          const fn=program.functions.find(f=>f.name===d.function);
          if(!fn||!fn.ensures.length)continue;
          // Express contract satisfaction as a goal over after.result
          const rewrite=node=>node.op==="var"
            ?{...node,name:node.name==="result"?"after.result":"arg."+node.name}
            :node.args?{...node,args:node.args.map(rewrite)}:node;
          goals.push({function:fn.name,ensures:fn.ensures.map(rewrite)});
        }
        if(goals.length){
          const res=await session.repair({expectedRevision:0,goals,brief:false,limit:4});
          if(res.status==="solution"&&res.preview?.status==="proven"){
            const exported=await session.export({expectedRevision:0,id:res.preview.id,format:"ir"});
            const repairedSource=renderNativeSource(exported.program);
            if(compileNative(repairedSource,{schema}).semanticHash===exported.program.semanticHash){
              repaired={
                status:"repaired",
                candidatesTried:res.candidatesTried,
                editedFunctions:res.preview.editedFunctions,
                semanticHash:exported.program.semanticHash,
                source:repairedSource
              };
            }
          }else{
            repaired={status:res.status,candidatesTried:res.candidatesTried??0};
          }
        }
      }finally{
        await session.close();
      }
      if(!repaired||repaired.status!=="repaired"){
        const failedFns=[...new Set(diagnostics.map(d=>d.function).filter(Boolean))];
        const wpRepair=await repairNativePurePreconditions(workingSource,{
          program,
          failedFunctions:failedFns,
          solver,
          schema
        });
        if(wpRepair?.status==="repaired"){
          repaired=wpRepair;
        }else if(!repaired){
          repaired=wpRepair;
        }
      }
    }
  }

  return {
    schema:"gs-code/native-diagnostics-v1",
    ok:diagnostics.length===0,
    stage:verify?"verify":"compile",
    semanticHash:program.semanticHash,
    functions:summary,
    ...(fixes.length?{autoFix:{applied:fixes,source:workingSource}}:{}),
    ...(proofReport?{verification:{status:proofReport.status,solver:proofReport.solver??solver}}:{}),
    ...(repaired?{repair:repaired}:{}),
    diagnostics,
    ...(cursor!==undefined?{continuations:validContinuationsAt(workingSource,cursor)}:{}),
    elapsedMs:Math.round((performance.now()-started)*1000)/1000
  };
}

// --- Merged from src/native-diagnostics.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Interprocedural Weakest-Precondition (WP) precondition synthesis for pure GS functions.
// Supports:
//  - Multi-hop bottom-up call-chain propagation (A -> B -> C -> ...)
//  - Pure-helper inlining for postcondition (`ensures`) WP synthesis
//  - Piecewise conditional (`c ? t : e`) branch-splitting WP synthesis
//  - Algebraic & Boolean simplification (constant folding, linear shift, De Morgan, double negation)
//  - Safe multi-`requires` source injection and greedy backward minimal guard pruning
//  - Independent re-verification via `createNativeVerifier`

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
