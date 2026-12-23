// Zero-dependency native TypeScript-subset frontend for GS Code.
// Parses and lowers pure TypeScript functions directly into canonical GS IR
// with ZERO external npm packages (no `typescript` compiler dependency).
// Uses Node.js built-in `stripTypeScriptTypes` (node:module) when transpiling
// original closures for 3-way CPU differential verification.
import fs from "node:fs";
import path from "node:path";
import {stripTypeScriptTypes} from "node:module";
import {digest} from "../snapshot.mjs";
import {compileNative,validateNativeExpression,validateNativeProgram} from "../native-language.mjs";
import {nativeGraphSchema} from "../native-program-codec.mjs";
import {renderNativeSource} from "../native-source.mjs";

export const zeroTsFrontendVersion="typescript-zero-dep-v1";

export class UnsupportedZeroTsMigration extends Error{
  constructor(code,pos=0){
    super(code);
    this.name="UnsupportedZeroTsMigration";
    this.code=code;
    this.pos=pos;
  }
}

const reject=(code,pos=0)=>{throw new UnsupportedZeroTsMigration(code,pos);};

// --- Lexer ---
const KEYWORDS=new Set([
  "export","import","from","as","satisfies","function","const","let","var",
  "return","if","else","throw","new","switch","case","default","break",
  "for","while","do","try","catch","finally","type","interface","readonly",
  "true","false","null","undefined","typeof","void","in","of","async","await",
  "class","extends","implements","enum","namespace","declare","abstract"
]);

const REGEX_PREV=new Set([
  "return","throw","case","typeof","void","in","of","new","else","do",
  "(","[","{",",",";",":","?","=","+=","-=","*=","==","===","!=","!==",
  "<","<=",">",">=","&&","||","??","!","+","-","*","%","=>","&","|"
]);

function isIdentStart(c){return (c>=65&&c<=90)||(c>=97&&c<=122)||c===95||c===36||c>=128;}
function isIdentPart(c){return isIdentStart(c)||(c>=48&&c<=57);}

function unescapeStr(raw,quote){
  if(!raw.includes("\\"))return raw;
  let out="";
  for(let i=0;i<raw.length;i++){
    const ch=raw[i];
    if(ch!=="\\"){out+=ch;continue;}
    if(i+1>=raw.length)break;
    const n=raw[++i];
    if(n==="n")out+="\n";
    else if(n==="r")out+="\r";
    else if(n==="t")out+="\t";
    else if(n==="b")out+="\b";
    else if(n==="f")out+="\f";
    else if(n==="v")out+="\v";
    else if(n==="0")out+="\0";
    else if(n==="\n"||n==="\r"){if(n==="\r"&&raw[i+1]==="\n")i++;}
    else if(n==="x"&&i+2<raw.length){
      const code=parseInt(raw.slice(i+1,i+3),16);
      if(!Number.isNaN(code)){out+=String.fromCharCode(code);i+=2;}else out+=n;
    }else if(n==="u"){
      if(raw[i+1]==="{"){
        const end=raw.indexOf("}",i+2);
        if(end!==-1){
          const code=parseInt(raw.slice(i+2,end),16);
          if(!Number.isNaN(code)){out+=String.fromCodePoint(code);i=end;}else out+=n;
        }else out+=n;
      }else if(i+4<raw.length){
        const code=parseInt(raw.slice(i+1,i+5),16);
        if(!Number.isNaN(code)){out+=String.fromCharCode(code);i+=4;}else out+=n;
      }else out+=n;
    }else if(n===quote||n==="\\"||n==="'"||n==='"'||n==="`")out+=n;
    else out+=n;
  }
  return out;
}

export function tokenizeZeroTs(source){
  const tokens=[];
  const len=source.length;
  let i=0;
  let prevVal=null;
  let prevType=null;

  while(i<len){
    const c=source.charCodeAt(i);
    if(c===32||c===9||c===10||c===13||c===11||c===12||c===0xfeff){i++;continue;}
    // Line comment
    if(c===47&&source.charCodeAt(i+1)===47){
      i+=2;
      while(i<len&&source.charCodeAt(i)!==10&&source.charCodeAt(i)!==13)i++;
      continue;
    }
    // Block comment
    if(c===47&&source.charCodeAt(i+1)===42){
      i+=2;
      while(i<len&&!(source.charCodeAt(i)===42&&source.charCodeAt(i+1)===47))i++;
      i+=2;
      continue;
    }
    // Regex literal
    if(c===47&&(prevType===null||REGEX_PREV.has(prevVal))){
      const start=i++;
      let inClass=false;
      while(i<len){
        const ch=source.charCodeAt(i);
        if(ch===92){i+=2;continue;}
        if(ch===91){inClass=true;i++;continue;}
        if(ch===93){inClass=false;i++;continue;}
        if(ch===47&&!inClass){i++;break;}
        if(ch===10||ch===13)break;
        i++;
      }
      while(i<len&&isIdentPart(source.charCodeAt(i)))i++;
      tokens.push({type:"regex",value:source.slice(start,i),start,end:i});
      prevType="regex";prevVal="/";
      continue;
    }
    // Strings
    if(c===34||c===39){
      const quote=source[i],start=i++;
      let raw="";
      while(i<len){
        const ch=source[i];
        if(ch==="\\"){raw+=ch+(source[i+1]??"");i+=2;continue;}
        if(ch===quote){i++;break;}
        raw+=ch;i++;
      }
      const val=unescapeStr(raw,quote);
      tokens.push({type:"string",value:val,start,end:i});
      prevType="string";prevVal=val;
      continue;
    }
    // Template literal (no-substitution or raw)
    if(c===96){
      const start=i++;
      let raw="",hasSub=false;
      while(i<len){
        const ch=source[i];
        if(ch==="\\"){raw+=ch+(source[i+1]??"");i+=2;continue;}
        if(ch==="$"&&source[i+1]==="{"){
          hasSub=true;
          let depth=1;i+=2;
          while(i<len&&depth>0){
            if(source[i]==="{")depth++;
            else if(source[i]==="}")depth--;
            i++;
          }
          continue;
        }
        if(ch==="`"){i++;break;}
        raw+=ch;i++;
      }
      tokens.push({type:hasSub?"template":"string",value:hasSub?source.slice(start,i):unescapeStr(raw,"`"),start,end:i});
      prevType=hasSub?"template":"string";prevVal="`";
      continue;
    }
    // Numbers / BigInts
    if((c>=48&&c<=57)||(c===46&&source.charCodeAt(i+1)>=48&&source.charCodeAt(i+1)<=57)){
      const start=i;
      if(c===48&&(source[i+1]==="x"||source[i+1]==="X"||source[i+1]==="b"||source[i+1]==="B"||source[i+1]==="o"||source[i+1]==="O")){
        i+=2;
        while(i<len&&/[0-9a-fA-F_]/.test(source[i]))i++;
      }else{
        while(i<len&&/[0-9_]/.test(source[i]))i++;
        if(source[i]==="."&&source[i+1]!=="."){
          i++;
          while(i<len&&/[0-9_]/.test(source[i]))i++;
        }
        if(source[i]==="e"||source[i]==="E"){
          i++;
          if(source[i]==="+"||source[i]==="-")i++;
          while(i<len&&/[0-9_]/.test(source[i]))i++;
        }
      }
      const isBig=source[i]==="n";
      if(isBig)i++;
      const raw=source.slice(start,i).replace(/_/g,"");
      tokens.push({type:isBig?"bigint":"number",value:raw,start,end:i});
      prevType=isBig?"bigint":"number";prevVal=raw;
      continue;
    }
    // Identifiers & keywords
    if(isIdentStart(c)){
      const start=i++;
      while(i<len&&isIdentPart(source.charCodeAt(i)))i++;
      const val=source.slice(start,i);
      const type=KEYWORDS.has(val)?"kw":"id";
      tokens.push({type,value:val,start,end:i});
      prevType=type;prevVal=val;
      continue;
    }
    // Multi-char operators
    const start=i;
    const s3=source.slice(i,i+3);
    const s2=source.slice(i,i+2);
    let op=null;
    if(s3==="==="||s3==="!=="||s3==="..."||s3===">>>"||s3==="&&="||s3==="||="||s3==="??="){op=s3;i+=3;}
    else if(s2==="=>"||s2==="<="||s2===">="||s2==="=="||s2==="!="||s2==="&&"||s2==="||"||s2==="??"||
            s2==="+="||s2==="-="||s2==="*="||s2==="/="||s2==="%="||s2==="++"||s2==="--"||s2==="?."||
            s2==="<<"||s2===">>"||s2==="**"){op=s2;i+=2;}
    else{op=source[i++];}
    tokens.push({type:"op",value:op,start,end:i});
    prevType="op";prevVal=op;
  }
  tokens.push({type:"eof",value:"",start:len,end:len});
  return tokens;
}

// --- Parser ---
function buildLineStarts(source){
  const starts=[0];
  for(let i=0;i<source.length;i++)if(source.charCodeAt(i)===10)starts.push(i+1);
  return starts;
}

function posToLineCol(starts,pos){
  let lo=0,hi=starts.length-1;
  while(lo<=hi){
    const mid=(lo+hi)>>1;
    if(starts[mid]<=pos)lo=mid+1;else hi=mid-1;
  }
  const line=Math.max(0,hi);
  return {line:line+1,column:pos-starts[line]+1};
}

class ZeroTsParser{
  constructor(source,file){
    this.source=source;
    this.file=file;
    this.tokens=tokenizeZeroTs(source);
    this.i=0;
    this.lineStarts=buildLineStarts(source);
  }
  peek(off=0){return this.tokens[Math.min(this.i+off,this.tokens.length-1)];}
  at(val,off=0){const t=this.peek(off);return t.value===val&&(t.type==="op"||t.type==="kw");}
  eat(val){if(this.at(val)){return this.tokens[this.i++];}return null;}
  expect(val){
    if(this.at(val))return this.tokens[this.i++];
    reject(`parse-expected:${val}:got:${this.peek().value}`,this.peek().start);
  }
  next(){return this.tokens[this.i++];}

  skipBalanced(open,close){
    if(!this.at(open))return;
    let depth=0;
    const isAngle=open==="<"&&close===">";
    while(this.peek().type!=="eof"){
      const v=this.peek().value;
      if(v===open)depth++;
      else if(v===close){depth--;this.next();if(depth<=0)return;continue;}
      else if(isAngle&&(v===">>"||v===">>>")){
        const count=v.length;
        if(depth<=count){
          const rem=count-depth;
          const tok=this.peek();
          if(rem>0){
            this.tokens.splice(this.i,1,{type:"op",value:">".repeat(rem),start:tok.start+depth,end:tok.end});
          }else{
            this.next();
          }
          return;
        }
        depth-=count;
        this.next();
        continue;
      }
      this.next();
    }
  }

  eatClosingAngle(){
    if(this.at(">")){this.next();return true;}
    const t=this.peek();
    if(t.type==="op"&&(t.value===">>"||t.value===">>>")){
      const rem=t.value.slice(1);
      this.tokens.splice(this.i,1,{type:"op",value:rem,start:t.start+1,end:t.end});
      return true;
    }
    return false;
  }

  atClosingAngle(){
    const t=this.peek();
    return t.type==="op"&&(t.value===">"||t.value===">>"||t.value===">>>");
  }

  skipTypeAnnotation(){
    // Skip a type expression until delimiter (, ) = { ; or statement boundary
    let depthParen=0,depthAngle=0,depthBracket=0,depthBrace=0;
    while(this.peek().type!=="eof"){
      const t=this.peek();
      const v=t.value;
      if(depthParen===0&&depthAngle===0&&depthBracket===0&&depthBrace===0){
        if(v===","||v===")"||v==="="||v==="{"||v===";"||v==="=>")break;
      }
      if(v==="(")depthParen++;
      else if(v===")"){if(depthParen===0)break;depthParen--;}
      else if(v==="<")depthAngle++;
      else if(v===">"){if(depthAngle>0)depthAngle--;}
      else if(v===">>"){if(depthAngle>0)depthAngle=Math.max(0,depthAngle-2);}
      else if(v===">>>"){if(depthAngle>0)depthAngle=Math.max(0,depthAngle-3);}
      else if(v==="[")depthBracket++;
      else if(v==="]"){if(depthBracket===0)break;depthBracket--;}
      else if(v==="{")depthBrace++;
      else if(v==="}"){if(depthBrace===0)break;depthBrace--;}
      this.next();
    }
  }

  parseTypeNode(){
    const start=this.peek().start;
    this.eat("|");
    let readonly=false;
    if(this.eat("readonly"))readonly=true;
    let base=null;
    if(this.at("{")){
      base=this.parseObjectType();
    }else if(this.at("(")){
      const saved=this.i;
      this.skipBalanced("(",")");
      if(this.at("=>")){
        this.next();
        const returnType=this.parseTypeNode();
        base={kind:"fn-type",returnType,start};
      }else{
        this.i=saved+1;
        base=this.parseTypeNode();
        this.expect(")");
      }
    }else if(this.peek().type==="string"){
      base={kind:"string-literal",value:this.next().value,start};
    }else if(this.peek().type==="number"){
      base={kind:"number-literal",value:this.next().value,start};
    }else if(this.peek().type==="bigint"){
      base={kind:"bigint-literal",value:this.next().value,start};
    }else if(this.at("-")&&(this.peek(1).type==="number"||this.peek(1).type==="bigint")){
      this.next();
      const nt=this.next();
      base={kind:nt.type==="bigint"?"bigint-literal":"number-literal",value:"-"+nt.value,start};
    }else if(this.eat("typeof")){
      const name=this.next().value;
      base={kind:"typeof",name,start};
    }else if(this.peek().type==="id"||this.peek().type==="kw"){
      const name=this.next().value;
      if(this.peek().type==="id"&&this.peek().value==="is"){
        this.next();
        const target=this.parseTypeNode();
        return {kind:"type-predicate",param:name,target,start};
      }
      if(this.at("<")){
        this.next();
        const typeArgs=[];
        while(!this.atClosingAngle()&&this.peek().type!=="eof"){
          typeArgs.push(this.parseTypeNode());
          if(!this.eat(","))break;
        }
        this.eatClosingAngle();
        if((name==="Array"||name==="ReadonlyArray")&&typeArgs.length===1){
          base={kind:"array",element:typeArgs[0],readonly:readonly||name==="ReadonlyArray",start};
        }else if(name==="Readonly"&&typeArgs.length===1){
          base={...typeArgs[0],readonly:true};
        }else{
          base={kind:"ref",name,typeArgs,start};
        }
      }else{
        base={kind:"ref",name,start};
      }
    }else{
      this.skipTypeAnnotation();
      return {kind:"unknown",start};
    }
    while(this.at("[")){
      if(this.peek(1).value==="]"){
        this.next();this.next();
        base={kind:"array",element:base,readonly,start};
      }else if(this.peek(1).value==="number"&&this.peek(2).value==="]"){
        this.next();this.next();this.next();
        base={kind:"indexed-number",target:base,start};
      }else break;
    }
    // Union / intersection handling
    if(this.at("|")||this.at("&")){
      const op=this.peek().value;
      const parts=[base];
      while(this.eat(op))parts.push(this.parseTypeNode());
      return {kind:op==="|"?"union":"intersection",parts,start};
    }
    return base;
  }

  parseObjectType(){
    const start=this.expect("{").start;
    const fields=[];
    while(!this.at("}")&&this.peek().type!=="eof"){
      this.eat("readonly");
      if(this.at("}"))break;
      const nameTok=this.next();
      const optional=Boolean(this.eat("?"));
      let typeNode={kind:"unknown",start:nameTok.start};
      if(this.eat(":"))typeNode=this.parseTypeNode();
      fields.push({name:nameTok.value,optional,type:typeNode,start:nameTok.start});
      if(!this.eat(";")&&!this.eat(","))continue;
    }
    this.eat("}");
    return {kind:"object",fields,start};
  }

  parseParams(){
    this.expect("(");
    const params=[];
    while(!this.at(")")&&this.peek().type!=="eof"){
      const pStart=this.peek().start;
      const rest=Boolean(this.eat("..."));
      let name=null,destructured=null;
      if(this.at("{")){
        this.skipBalanced("{","}");
        destructured=true;
        name="__destructured_"+params.length;
      }else if(this.at("[")){
        this.skipBalanced("[","]");
        destructured=true;
        name="__destructured_"+params.length;
      }else{
        name=this.next().value;
      }
      const optional=Boolean(this.eat("?"));
      let type=null;
      if(this.eat(":"))type=this.parseTypeNode();
      let defaultExpr=null;
      if(this.eat("="))defaultExpr=this.parseExpr();
      params.push({name,rest,destructured,optional,type,defaultExpr,start:pStart});
      if(!this.eat(","))break;
    }
    this.expect(")");
    return params;
  }

  parseBlock(){
    const start=this.expect("{").start;
    const statements=[];
    while(!this.at("}")&&this.peek().type!=="eof"){
      statements.push(this.parseStmt());
    }
    const end=this.expect("}").end;
    return {kind:"block",statements,start,end};
  }

  parseStmt(){
    const t=this.peek();
    if(this.at("{"))return this.parseBlock();
    if(this.at(";")){this.next();return {kind:"empty",start:t.start};}
    if(this.at("return")){
      this.next();
      let expr=null;
      if(!this.at(";")&&!this.at("}"))expr=this.parseExpr();
      this.eat(";");
      return {kind:"return",expr,start:t.start};
    }
    if(this.at("throw")){
      this.next();
      const expr=this.parseExpr();
      this.eat(";");
      return {kind:"throw",expr,start:t.start};
    }
    if(this.at("if")){
      this.next();
      this.expect("(");
      const cond=this.parseExpr();
      this.expect(")");
      const thenBranch=this.parseStmt();
      let elseBranch=null;
      if(this.eat("else"))elseBranch=this.parseStmt();
      return {kind:"if",cond,thenBranch,elseBranch,start:t.start};
    }
    if(this.at("const")||this.at("let")||this.at("var")){
      const declKind=this.next().value;
      const decls=[];
      while(true){
        if(this.at("{")){
          this.next();
          const bindings=[];
          while(!this.at("}")&&this.peek().type!=="eof"){
            const prop=this.next().value;
            let local=prop;
            if(this.eat(":"))local=this.next().value;
            let def=null;
            if(this.eat("="))def=this.parseExpr();
            bindings.push({prop,local,def});
            if(!this.eat(","))break;
          }
          this.expect("}");
          let type=null;
          if(this.eat(":"))type=this.parseTypeNode();
          let init=null;
          if(this.eat("="))init=this.parseExpr();
          decls.push({kind:"object-pattern",bindings,type,init});
        }else{
          const name=this.next().value;
          let type=null;
          if(this.eat(":"))type=this.parseTypeNode();
          let init=null;
          if(this.eat("="))init=this.parseExpr();
          decls.push({kind:"id",name,type,init});
        }
        if(!this.eat(","))break;
      }
      this.eat(";");
      return {kind:"var",declKind,decls,start:t.start};
    }
    if(this.at("switch")){
      this.next();
      this.expect("(");
      const disc=this.parseExpr();
      this.expect(")");
      this.expect("{");
      const clauses=[];
      while(!this.at("}")&&this.peek().type!=="eof"){
        let test=null;
        if(this.eat("case")){test=this.parseExpr();this.expect(":");}
        else if(this.eat("default")){this.expect(":");}
        else break;
        const stmts=[];
        while(!this.at("case")&&!this.at("default")&&!this.at("}")&&this.peek().type!=="eof"){
          if(this.eat("break")){this.eat(";");break;}
          stmts.push(this.parseStmt());
        }
        clauses.push({test,stmts});
      }
      this.expect("}");
      return {kind:"switch",disc,clauses,start:t.start};
    }
    if(this.at("for")||this.at("while")||this.at("do")||this.at("try")){
      const kw=this.next().value;
      // Skip unsupported control structure cleanly so rest of file still parses
      if(kw==="for"||kw==="while"){
        if(this.at("("))this.skipBalanced("(",")");
        if(this.at("{"))this.skipBalanced("{","}");else this.parseStmt();
      }else if(kw==="do"){
        if(this.at("{"))this.skipBalanced("{","}");else this.parseStmt();
        if(this.eat("while")&&this.at("("))this.skipBalanced("(",")");
        this.eat(";");
      }else if(kw==="try"){
        if(this.at("{"))this.skipBalanced("{","}");
        if(this.eat("catch")){if(this.at("("))this.skipBalanced("(",")");if(this.at("{"))this.skipBalanced("{","}");}
        if(this.eat("finally")){if(this.at("{"))this.skipBalanced("{","}");}
      }
      return {kind:"unsupported",kw,start:t.start};
    }
    const expr=this.parseExpr();
    this.eat(";");
    return {kind:"expr",expr,start:t.start};
  }

  parseExpr(){return this.parseAssign();}

  parseAssign(){
    const left=this.parseTernary();
    const t=this.peek();
    if(t.type==="op"&&(t.value==="="||t.value==="+="||t.value==="-="||t.value==="*="||t.value==="/="||t.value==="%=")){
      this.next();
      const right=this.parseAssign();
      return {kind:"assign",op:t.value,left,right,start:left.start};
    }
    return left;
  }

  parseTernary(){
    const cond=this.parseNullish();
    if(this.eat("?")){
      const thenExpr=this.parseAssign();
      this.expect(":");
      const elseExpr=this.parseAssign();
      return {kind:"ternary",cond,thenExpr,elseExpr,start:cond.start};
    }
    return cond;
  }

  parseNullish(){
    let left=this.parseOr();
    while(this.eat("??"))left={kind:"binary",op:"??",left,right:this.parseOr(),start:left.start};
    return left;
  }
  parseOr(){
    let left=this.parseAnd();
    while(this.eat("||"))left={kind:"binary",op:"||",left,right:this.parseAnd(),start:left.start};
    return left;
  }
  parseAnd(){
    let left=this.parseBitOr();
    while(this.eat("&&"))left={kind:"binary",op:"&&",left,right:this.parseBitOr(),start:left.start};
    return left;
  }
  parseBitOr(){
    let left=this.parseBitXor();
    while(this.eat("|"))left={kind:"binary",op:"|",left,right:this.parseBitXor(),start:left.start};
    return left;
  }
  parseBitXor(){
    let left=this.parseBitAnd();
    while(this.eat("^"))left={kind:"binary",op:"^",left,right:this.parseBitAnd(),start:left.start};
    return left;
  }
  parseBitAnd(){
    let left=this.parseEq();
    while(this.eat("&"))left={kind:"binary",op:"&",left,right:this.parseEq(),start:left.start};
    return left;
  }
  parseEq(){
    let left=this.parseRel();
    while(this.at("===")||this.at("!==")||this.at("==")||this.at("!=")){
      const op=this.next().value;
      left={kind:"binary",op,left,right:this.parseRel(),start:left.start};
    }
    return left;
  }
  parseRel(){
    let left=this.parseShift();
    while(this.at("<")||this.at("<=")||this.at(">")||this.at(">=")||this.at("as")||this.at("satisfies")){
      const op=this.next().value;
      if(op==="as"||op==="satisfies"){
        const type=this.parseTypeNode();
        left={kind:op,expr:left,type,start:left.start};
      }else{
        left={kind:"binary",op,left,right:this.parseShift(),start:left.start};
      }
    }
    return left;
  }
  parseShift(){
    let left=this.parseAdd();
    while(this.at("<<")||this.at(">>")||this.at(">>>")){
      const op=this.next().value;
      left={kind:"binary",op,left,right:this.parseAdd(),start:left.start};
    }
    return left;
  }
  parseAdd(){
    let left=this.parseMul();
    while(this.at("+")||this.at("-")){
      const op=this.next().value;
      left={kind:"binary",op,left,right:this.parseMul(),start:left.start};
    }
    return left;
  }
  parseMul(){
    let left=this.parseUnary();
    while(this.at("*")||this.at("/")||this.at("%")||this.at("**")){
      const op=this.next().value;
      left={kind:"binary",op,left,right:this.parseUnary(),start:left.start};
    }
    return left;
  }
  parseUnary(){
    const t=this.peek();
    if(this.at("-")||this.at("+")||this.at("!")||this.at("~")||this.at("typeof")||this.at("void")||this.at("++")||this.at("--")){
      const op=this.next().value;
      return {kind:"unary",op,arg:this.parseUnary(),start:t.start};
    }
    if(this.at("new")){
      this.next();
      let callee=this.parsePrimary();
      if(this.at("<"))this.skipBalanced("<",">");
      while(true){
        if(this.at(".")||this.at("?.")){
          const optional=this.next().value==="?.";
          const prop=this.next().value;
          callee={kind:"member",object:callee,prop,optional,start:callee.start};
        }else if(this.at("(")){
          this.next();
          const args=[];
          while(!this.at(")")&&this.peek().type!=="eof"){
            if(this.eat("..."))args.push({kind:"spread",expr:this.parseExpr(),start:this.peek().start});
            else args.push(this.parseExpr());
            if(!this.eat(","))break;
          }
          this.expect(")");
          callee={kind:"call",callee,args,start:callee.start};
        }else break;
      }
      return {kind:"new",callee,start:t.start};
    }
    return this.parsePostfix();
  }

  parsePostfix(){
    let expr=this.parsePrimary();
    while(true){
      if(this.at(".")||this.at("?.")){
        const optional=this.next().value==="?.";
        const prop=this.next().value;
        expr={kind:"member",object:expr,prop,optional,start:expr.start};
      }else if(this.at("[")){
        this.next();
        const index=this.parseExpr();
        this.expect("]");
        expr={kind:"index",object:expr,index,start:expr.start};
      }else if(this.at("(")){
        this.next();
        const args=[];
        while(!this.at(")")&&this.peek().type!=="eof"){
          if(this.eat("..."))args.push({kind:"spread",expr:this.parseExpr(),start:this.peek().start});
          else args.push(this.parseExpr());
          if(!this.eat(","))break;
        }
        this.expect(")");
        expr={kind:"call",callee:expr,args,start:expr.start};
      }else if(this.at("++")||this.at("--")){
        const op=this.next().value;
        expr={kind:"postfix",op,arg:expr,start:expr.start};
      }else{
        break;
      }
    }
    return expr;
  }

  parsePrimary(){
    const t=this.peek();
    if(t.type==="bigint"){this.next();return {kind:"bigint",value:t.value.slice(0,-1),start:t.start};}
    if(t.type==="number"){this.next();return {kind:"number",value:t.value,start:t.start};}
    if(t.type==="string"){this.next();return {kind:"string",value:t.value,start:t.start};}
    if(t.type==="template"){this.next();return {kind:"template",value:t.value,start:t.start};}
    if(t.type==="regex"){this.next();return {kind:"regex",value:t.value,start:t.start};}
    if(this.eat("true"))return {kind:"bool",value:true,start:t.start};
    if(this.eat("false"))return {kind:"bool",value:false,start:t.start};
    if(this.eat("null"))return {kind:"null",start:t.start};
    if(this.eat("undefined"))return {kind:"undefined",start:t.start};
    if(this.at("[")){
      this.next();
      const elements=[];
      while(!this.at("]")&&this.peek().type!=="eof"){
        if(this.eat("..."))elements.push({kind:"spread",expr:this.parseExpr(),start:this.peek().start});
        else elements.push(this.parseExpr());
        if(!this.eat(","))break;
      }
      this.expect("]");
      return {kind:"array",elements,start:t.start};
    }
    if(this.at("{")){
      this.skipBalanced("{","}");
      return {kind:"object-lit",start:t.start};
    }
    if(this.at("(")){
      // Could be arrow function or parenthesized expression
      const saved=this.i;
      const isArrow=this.tryLookaheadArrow();
      if(isArrow){
        return this.parseArrowFromSaved(saved);
      }
      this.next();
      const expr=this.parseExpr();
      this.expect(")");
      return {kind:"paren",expr,start:t.start};
    }
    if(t.type==="id"||t.type==="kw"){
      this.next();
      return {kind:"id",name:t.value,start:t.start};
    }
    reject(`unexpected-token:${t.value}`,t.start);
  }

  tryLookaheadArrow(){
    const saved=this.i;
    try{
      if(!this.at("("))return false;
      this.skipBalanced("(",")");
      if(this.at(":")){this.next();this.skipTypeAnnotation();}
      return this.at("=>");
    }finally{
      this.i=saved;
    }
  }

  parseArrowFromSaved(saved){
    this.i=saved;
    const start=this.peek().start;
    const params=this.parseParams();
    let returnType=null;
    if(this.eat(":"))returnType=this.parseTypeNode();
    this.expect("=>");
    const body=this.at("{")?this.parseBlock():this.parseAssign();
    return {kind:"arrow",params,returnType,body,start,end:this.tokens[this.i-1].end};
  }

  parseModule(){
    const functions=[],constants=[],types=new Map(),imports=[];
    while(this.peek().type!=="eof"){
      const iterStart=this.i;
      try{
      const start=this.peek().start;
      const exported=Boolean(this.eat("export"));
      if(this.eat("default")){
        // Skip default export unless function
        if(!this.at("function")){this.skipTopLevelStmt();continue;}
      }
      if(this.at("import")){
        this.next();
        this.eat("type");
        const specifiers=[];
        if(this.at("{")){
          this.next();
          while(!this.at("}")&&this.peek().type!=="eof"){
            this.eat("type");
            if(this.at("}"))break;
            const impName=this.next().value;
            let localName=impName;
            if(this.eat("as"))localName=this.next().value;
            specifiers.push({imported:impName,local:localName});
            if(!this.eat(","))break;
          }
          this.eat("}");
        }
        while(this.peek().type!=="eof"&&!this.at("from")&&!this.at(";"))this.next();
        if(this.eat("from")&&this.peek().type==="string"){
          const s=this.next();
          imports.push({text:s.value,specifiers,start:s.start,end:s.end});
        }
        this.eat(";");
        continue;
      }
      if(this.at("type")&&this.peek(1).type==="id"){
        this.next();
        const name=this.next().value;
        if(this.at("<"))this.skipBalanced("<",">");
        if(this.eat("=")){
          const tNode=this.parseTypeNode();
          types.set(name,tNode);
        }
        this.eat(";");
        continue;
      }
      if(this.at("interface")&&this.peek(1).type==="id"){
        this.next();
        const name=this.next().value;
        if(this.at("<"))this.skipBalanced("<",">");
        if(this.eat("extends")){
          while(!this.at("{")&&this.peek().type!=="eof")this.next();
        }
        if(this.at("{")){
          const obj=this.parseObjectType();
          types.set(name,obj);
        }
        continue;
      }
      const isAsync=Boolean(this.eat("async"));
      if(this.at("function")){
        this.next();
        if(this.peek().type!=="id"){this.skipTopLevelStmt();continue;}
        const name=this.next().value;
        let hasGenerics=false;
        if(this.at("<")){hasGenerics=true;this.skipBalanced("<",">");}
        const params=this.parseParams();
        let returnType=null;
        if(this.eat(":"))returnType=this.parseTypeNode();
        const body=this.at("{")?this.parseBlock():null;
        if(!body){this.eat(";");continue;}
        const end=body.end;
        functions.push({
          kind:"function",name,exported,isAsync,hasGenerics,params,returnType,body,
          start,end,text:this.source.slice(start,end)
        });
        continue;
      }
      if(this.at("const")||this.at("let")||this.at("var")){
        const declKind=this.next().value;
        if(this.peek().type!=="id"){this.skipTopLevelStmt();continue;}
        const name=this.next().value;
        let type=null;
        if(this.eat(":"))type=this.parseTypeNode();
        if(this.eat("=")){
          const saved=this.i;
          let parsedArrow=false;
          if(declKind==="const"&&!isAsync){
            // Unwrap parens for arrow
            while(this.at("(")&&!this.tryLookaheadArrow())this.next();
            if(this.at("(")&&this.tryLookaheadArrow()){
              const arrow=this.parseArrowFromSaved(this.i);
              while(this.at(")"))this.next();
              this.eat(";");
              const end=this.tokens[this.i-1].end;
              functions.push({
                kind:"arrow-decl",name,exported,isAsync:false,hasGenerics:false,
                params:arrow.params,returnType:arrow.returnType,body:arrow.body,
                start,end,text:this.source.slice(start,end)
              });
              parsedArrow=true;
            }else{
              this.i=saved;
            }
          }
          if(!parsedArrow){
            try{
              const init=this.parseExpr();
              this.eat(";");
              const end=this.tokens[this.i-1]?.end??start;
              if(declKind==="const")constants.push({name,exported,type,init,start,end,text:this.source.slice(start,end)});
            }catch{
              this.skipTopLevelStmt();
            }
          }
        }else{
          this.eat(";");
        }
        continue;
      }
      this.skipTopLevelStmt();
      }catch{
        this.i=Math.max(this.i,iterStart+1);
        this.skipTopLevelStmt();
      }
    }
    return {
      fileName:this.file,
      text:this.source,
      lineStarts:this.lineStarts,
      functions,
      constants,
      types,
      imports
    };
  }

  skipTopLevelStmt(){
    let brace=0,paren=0,bracket=0;
    while(this.peek().type!=="eof"){
      const v=this.next().value;
      if(v==="{")brace++;
      else if(v==="}"){if(brace>0)brace--;if(brace===0&&paren===0&&bracket===0)return;}
      else if(v==="(")paren++;
      else if(v===")"){if(paren>0)paren--;}
      else if(v==="[")bracket++;
      else if(v==="]"){if(bracket>0)bracket--;}
      else if(v===";"&&brace===0&&paren===0&&bracket===0)return;
    }
  }
}

export function parseZeroTs(source,file="source.ts"){
  return new ZeroTsParser(source,file).parseModule();
}

export function transpileZeroTs(source){
  const stripped=stripTypeScriptTypes(source);
  return stripped.replace(/^\s*export\s+(?=(?:const|let|var|function|async\s+function)\b)/gm,"");
}

// --- Type & IR Lowering ---
const BIN_OP_MAP=new Map([
  ["+","add"],["-","sub"],["*","mul"],["/","int_div"],["%","int_rem"],
  ["<","lt"],["<=","lte"],[">","gt"],[">=","gte"],
  ["===","eq"],["!==","ne"],["&&","and"],["||","or"]
]);

const intLit=v=>({op:"literal",type:"int",value:String(v)});
const boolLit=v=>({op:"literal",type:"bool",value:Boolean(v)});
const textLit=v=>({op:"literal",type:"text",value:String(v)});
const varExpr=(name,type)=>({op:"var",name,type});

const opTypeCache=new Map();
function makeOp(op,args,pos=0){
  if(args.some(a=>a.type==="record"))reject("record-identity-or-value-operation",pos);
  if(args.some(a=>a.type==="ints")&&(op==="eq"||op==="ne"))reject("collection-reference-identity-not-modeled",pos);
  if(op==="ints"){
    if(args.some(a=>a.type!=="int"))reject("non-integer-collection-element",pos);
    return {op,type:"ints",args};
  }
  const key=op+":"+args.map(a=>a.type).join(",");
  let type=opTypeCache.get(key);
  if(type===undefined){
    try{
      const bindings=new Map(args.map((a,i)=>["p"+i,a.type]));
      type=validateNativeExpression({op,args:args.map((a,i)=>varExpr("p"+i,a.type))},bindings).type;
      opTypeCache.set(key,type);
    }catch(err){reject("native-type-or-expression-rejected:"+err.message,pos);}
  }
  return {op,type,args};
}

function resolveScalarType(typeNode,types,safeInt,constMap=null,constDeclMap=null){
  if(!typeNode)return null;
  if(typeNode.kind==="string-literal")return {type:"text",jsNumber:false};
  if(typeNode.kind==="number-literal")return safeInt?{type:"int",jsNumber:true}:null;
  if(typeNode.kind==="bigint-literal")return {type:"int",jsNumber:false};
  if(typeNode.kind==="type-predicate")return {type:"bool",jsNumber:false};
  if(typeNode.kind==="typeof"&&constMap&&constMap.has(typeNode.name)){
    const cv=constMap.get(typeNode.name);
    if(cv.type==="text")return {type:"text",jsNumber:false};
    if(cv.type==="bool")return {type:"bool",jsNumber:false};
    if(cv.type==="int"){
      const orig=constDeclMap?.get(typeNode.name);
      const isNum=orig?.init?.kind==="number";
      if(isNum&&!safeInt)return null;
      return {type:"int",jsNumber:Boolean(isNum)};
    }
  }
  if(typeNode.kind==="indexed-number"&&typeNode.target?.kind==="typeof"&&constDeclMap?.has(typeNode.target.name)){
    const orig=constDeclMap.get(typeNode.target.name);
    const arr=unwrapZeroNode(orig?.init);
    if(arr&&arr.kind==="array"&&arr.elements.length>0){
      if(arr.elements.every(e=>e.kind==="string"))return {type:"text",jsNumber:false};
      if(arr.elements.every(e=>e.kind==="number"))return safeInt?{type:"int",jsNumber:true}:null;
      if(arr.elements.every(e=>e.kind==="bigint"))return {type:"int",jsNumber:false};
    }
  }
  if(typeNode.kind==="union"){
    const resolved=[];
    for(const part of typeNode.parts??[]){
      const r=resolveScalarType(part,types,safeInt,constMap,constDeclMap);
      if(!r)return null;
      resolved.push(r);
    }
    if(resolved.length===0)return null;
    const t0=resolved[0].type;
    if(resolved.every(r=>r.type===t0))return {type:t0,jsNumber:resolved.some(r=>r.jsNumber)};
    return null;
  }
  if(typeNode.kind==="ref"){
    if(typeNode.name==="bigint")return {type:"int",jsNumber:false};
    if(typeNode.name==="number")return safeInt?{type:"int",jsNumber:true}:null;
    if(typeNode.name==="boolean")return {type:"bool",jsNumber:false};
    if(typeNode.name==="string")return {type:"text",jsNumber:false};
    if(types.has(typeNode.name))return resolveScalarType(types.get(typeNode.name),types,safeInt,constMap,constDeclMap);
    return null;
  }
  if(typeNode.kind==="array"){
    const el=resolveScalarType(typeNode.element,types,safeInt,constMap,constDeclMap);
    if(el&&el.type==="int")return {type:"ints",jsNumber:el.jsNumber};
    return null;
  }
  return null;
}

function resolveObjectType(typeNode,types){
  if(!typeNode)return null;
  if(typeNode.kind==="object")return typeNode;
  if(typeNode.kind==="ref"&&types.has(typeNode.name))return resolveObjectType(types.get(typeNode.name),types);
  return null;
}

function evalConstExpr(node,constMap,safeInt){
  if(!node)return null;
  if(node.kind==="paren")return evalConstExpr(node.expr,constMap,safeInt);
  if(node.kind==="as"||node.kind==="satisfies")return evalConstExpr(node.expr,constMap,safeInt);
  if(node.kind==="bigint")return intLit(BigInt(node.value));
  if(node.kind==="number"){
    if(!safeInt)return null;
    const n=Number(node.value);
    if(!Number.isSafeInteger(n))return null;
    return intLit(BigInt(n));
  }
  if(node.kind==="bool")return boolLit(node.value);
  if(node.kind==="string")return textLit(node.value);
  if(node.kind==="id"&&constMap.has(node.name))return constMap.get(node.name);
  if(node.kind==="unary"){
    const a=evalConstExpr(node.arg,constMap,safeInt);
    if(!a)return null;
    if(node.op==="-"&&a.type==="int")return intLit(-BigInt(a.value));
    if(node.op==="+"&&a.type==="int")return a;
    if(node.op==="!"&&a.type==="bool")return boolLit(!a.value);
  }
  if(node.kind==="binary"){
    const l=evalConstExpr(node.left,constMap,safeInt);
    const r=evalConstExpr(node.right,constMap,safeInt);
    if(!l||!r)return null;
    if(l.type==="int"&&r.type==="int"){
      const a=BigInt(l.value),b=BigInt(r.value);
      if(node.op==="+")return intLit(a+b);
      if(node.op==="-")return intLit(a-b);
      if(node.op==="*")return intLit(a*b);
      if(node.op==="/"&&b!==0n)return intLit(a/b);
      if(node.op==="%"&&b!==0n)return intLit(a%b);
      if(node.op==="<<"&&b>=0n&&b<=1024n)return intLit(a<<b);
      if(node.op===">>"&&b>=0n&&b<=1024n)return intLit(a>>b);
      if(node.op==="**"&&b>=0n&&b<=1024n)return intLit(a**b);
    }
  }
  return null;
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
          lo=esc.charCodeAt(0);
        }else{
          lo=pat[i++].charCodeAt(0);
        }
        if(i+1<pat.length&&pat[i]==="-"&&pat[i+1]!=="]"){
          i++;
          let hi;
          if(pat[i]==="\\"){i++;if(i>=pat.length)return null;hi=pat[i++].charCodeAt(0);}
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
  let totalMin=0,totalMax=0;
  for(const s of segs){totalMin+=s.min;totalMax+=s.max;}
  if(totalMax>20)return null;
  if(segs.some((s,idx)=>s.min!==s.max&&idx!==segs.length-1))return null;
  return {segs,totalMin,totalMax};
}

function andBalancedZero(items,pos){
  if(!items.length)return boolLit(true);
  if(items.length===1)return items[0];
  const mid=items.length>>1;
  return makeOp("and",[andBalancedZero(items.slice(0,mid),pos),andBalancedZero(items.slice(mid),pos)],pos);
}

function charInRangesZero(chExpr,ranges,pos){
  const parts=ranges.map(([lo,hi])=>lo===hi
    ?makeOp("eq",[chExpr,intLit(BigInt(lo))],pos)
    :makeOp("and",[makeOp("gte",[chExpr,intLit(BigInt(lo))],pos),makeOp("lte",[chExpr,intLit(BigInt(hi))],pos)],pos));
  let acc=parts[0];
  for(let i=1;i<parts.length;i++)acc=makeOp("or",[acc,parts[i]],pos);
  return acc;
}

function lowerSimpleRegexTestZero(parsed,textExpr,pos){
  const tLen=makeOp("text_len",[textExpr],pos);
  const lenCond=parsed.totalMin===parsed.totalMax
    ?makeOp("eq",[tLen,intLit(BigInt(parsed.totalMin))],pos)
    :makeOp("and",[makeOp("gte",[tLen,intLit(BigInt(parsed.totalMin))],pos),makeOp("lte",[tLen,intLit(BigInt(parsed.totalMax))],pos)],pos);
  const checks=[lenCond];
  let idx=0;
  for(const seg of parsed.segs){
    for(let k=0;k<seg.max;k++,idx++){
      const inBounds=makeOp("gt",[tLen,intLit(BigInt(idx))],pos);
      const ch=makeOp("text_at",[textExpr,intLit(BigInt(idx))],pos);
      const match={op:"if",type:"bool",args:[inBounds,charInRangesZero(ch,seg.ranges,pos),boolLit(true)]};
      checks.push(match);
    }
  }
  return andBalancedZero(checks,pos);
}

function unwrapZeroNode(n){
  let cur=n;
  while(cur&&(cur.kind==="paren"||cur.kind==="as"||cur.kind==="satisfies"))cur=cur.expr;
  return cur;
}

const importedModuleCache=new Map();
function resolveRelativeTsFile(fromFile,spec){
  if(!fromFile||!spec||(!spec.startsWith("./")&&!spec.startsWith("../")))return null;
  const dir=path.dirname(fromFile);
  const raw=path.resolve(dir,spec);
  const candidates=[];
  if(raw.endsWith(".js"))candidates.push(raw.slice(0,-3)+".ts",raw.slice(0,-3)+".tsx");
  else if(raw.endsWith(".mjs"))candidates.push(raw.slice(0,-4)+".mts",raw.slice(0,-4)+".ts");
  else if(raw.endsWith(".ts")||raw.endsWith(".mts"))candidates.push(raw);
  else candidates.push(raw+".ts",path.join(raw,"index.ts"));
  for(const cand of candidates){
    try{
      const st=fs.statSync(cand);
      if(st.isFile())return {file:cand,mtimeMs:st.mtimeMs,size:st.size};
    }catch{}
  }
  return null;
}

function loadParsedRelativeModule(fromFile,spec){
  const resolved=resolveRelativeTsFile(fromFile,spec);
  if(!resolved)return null;
  const cached=importedModuleCache.get(resolved.file);
  if(cached&&cached.mtimeMs===resolved.mtimeMs&&cached.size===resolved.size)return cached.parsed;
  try{
    const src=fs.readFileSync(resolved.file,"utf8");
    const parsed=parseZeroTs(src,resolved.file);
    importedModuleCache.set(resolved.file,{mtimeMs:resolved.mtimeMs,size:resolved.size,parsed});
    return parsed;
  }catch{
    return null;
  }
}

export function lowerZeroTsFunction(parsed,fnName,{safeNumberAsInt=false,resolveFromFile=null}={}){
  const matches=parsed.functions.filter(f=>f.name===fnName);
  if(matches.length!==1)reject(`expected-one-function:${fnName}`);
  const entryDecl=matches[0];
  const typeMap=new Map(parsed.types);
  const fnByName=new Map();
  for(const f of parsed.functions){
    if(!fnByName.has(f.name))fnByName.set(f.name,f);
  }
  // Pre-evaluate pure module-level constants
  const constMap=new Map();
  const constDeclMap=new Map();
  // Resolve relative cross-file imports (types, constants, pure helpers) with zero npm dependencies
  const importBaseFile=resolveFromFile||parsed.fileName;
  if(importBaseFile&&Array.isArray(parsed.imports)&&parsed.imports.length>0){
    const loadedCache=new Map();
    const getMod=(spec)=>{
      if(loadedCache.has(spec))return loadedCache.get(spec);
      const m=loadParsedRelativeModule(importBaseFile,spec);
      loadedCache.set(spec,m);
      return m;
    };
    for(const imp of parsed.imports){
      if(!imp.specifiers||imp.specifiers.length===0)continue;
      const mod=getMod(imp.text);
      if(!mod)continue;
      const modConsts=new Map();
      const modConstDecls=new Map();
      for(const mc of mod.constants){
        modConstDecls.set(mc.name,mc);
        const mv=evalConstExpr(mc.init,modConsts,safeNumberAsInt);
        if(mv)modConsts.set(mc.name,mv);
      }
      const modFnMap=new Map();
      for(const mf of mod.functions)if(!modFnMap.has(mf.name))modFnMap.set(mf.name,mf);
      for(const [tn,tv] of mod.types.entries()){
        if(!typeMap.has(tn))typeMap.set(tn,tv);
      }
      for(const sp of imp.specifiers){
        if(mod.types.has(sp.imported)&&!typeMap.has(sp.local)){
          typeMap.set(sp.local,mod.types.get(sp.imported));
        }
        if(modConsts.has(sp.imported)&&!constMap.has(sp.local)){
          const mv=modConsts.get(sp.imported);
          constMap.set(sp.local,mv);
          const origDecl=modConstDecls.get(sp.imported);
          const isNum=origDecl?.init?.kind==="number"&&safeNumberAsInt;
          const litText=mv.type==="int"
            ?(isNum?mv.value:(mv.value+"n"))
            :(mv.type==="text"?JSON.stringify(mv.value):String(mv.value));
          constDeclMap.set(sp.local,{
            name:sp.local,
            start:origDecl?.start??0,
            end:origDecl?.end??0,
            file:mod.fileName,
            text:`const ${sp.local} = ${litText};`
          });
        }else if(modConstDecls.has(sp.imported)&&!constDeclMap.has(sp.local)){
          const origDecl=modConstDecls.get(sp.imported);
          constDeclMap.set(sp.local,{...origDecl,name:sp.local,file:mod.fileName});
        }
        if(modFnMap.has(sp.imported)&&!fnByName.has(sp.local)){
          const mf=modFnMap.get(sp.imported);
          fnByName.set(sp.local,{...mf,name:sp.local,file:mod.fileName});
          // Also make the imported module's own constants/helpers available to the imported helper
          for(const [cn,cv] of modConsts.entries()){
            if(!constMap.has(cn)){
              constMap.set(cn,cv);
              const od=modConstDecls.get(cn);
              const isNum=od?.init?.kind==="number"&&safeNumberAsInt;
              const lt=cv.type==="int"?(isNum?cv.value:(cv.value+"n")):(cv.type==="text"?JSON.stringify(cv.value):String(cv.value));
              if(!constDeclMap.has(cn))constDeclMap.set(cn,{name:cn,start:od?.start??0,end:od?.end??0,file:mod.fileName,text:`const ${cn} = ${lt};`});
            }
          }
          for(const [cn,od] of modConstDecls.entries()){
            if(!constDeclMap.has(cn))constDeclMap.set(cn,{...od,file:mod.fileName});
          }
          for(const [fnN,fnD] of modFnMap.entries()){
            if(!fnByName.has(fnN))fnByName.set(fnN,{...fnD,file:mod.fileName});
          }
        }
      }
    }
  }
  for(const c of parsed.constants){
    constDeclMap.set(c.name,c);
    const val=evalConstExpr(c.init,constMap,safeNumberAsInt);
    if(val)constMap.set(c.name,val);
  }

  const loweredHelpers=new Map();
  const activeSet=new Set();
  const usedDecls=[];
  const usedAuxDecls=[];
  const usedAuxNames=new Set();
  const recordAuxDecl=(d)=>{
    if(!d||!d.text||usedAuxNames.has(d.name))return;
    usedAuxNames.add(d.name);
    usedAuxDecls.push(d);
  };

  function lowerDecl(decl,isEntry){
    if(decl.isAsync)reject("async-function-not-supported",decl.start);
    if(decl.hasGenerics)reject("generic-function-not-supported",decl.start);
    if(activeSet.has(decl.name))reject("recursive-call-not-supported",decl.start);
    activeSet.add(decl.name);

    const retInfo=resolveScalarType(decl.returnType,typeMap,safeNumberAsInt,constMap,constDeclMap);
    if(!retInfo)reject("unsupported-return-type",decl.start);

    const parameters=[];
    const inputParameters=[];
    const env=new Map();
    let hasRecordParam=false;
    let nextParamIdx=0;

    const bindObjectFields=(pName,pIdx,objType,pathPrefix,depth=0)=>{
      const fieldMap=new Map();
      if(depth>3)return fieldMap;
      for(const f of objType.fields){
        if(f.optional)continue;
        const ft=resolveScalarType(f.type,typeMap,safeNumberAsInt,constMap,constDeclMap);
        if(ft){
          const nativeName="p"+(nextParamIdx++);
          parameters.push({
            source:pName,path:[...pathPrefix,f.name],native:nativeName,type:ft.type,
            ...(ft.jsNumber?{jsNumber:true}:{}),
            sourceIndex:pIdx
          });
          fieldMap.set(f.name,varExpr(nativeName,ft.type));
        }else{
          const subObj=resolveObjectType(f.type,typeMap);
          if(subObj){
            const subFields=bindObjectFields(pName,pIdx,subObj,[...pathPrefix,f.name],depth+1);
            if(subFields.size>0)fieldMap.set(f.name,{type:"record",fields:subFields});
          }
        }
      }
      return fieldMap;
    };

    for(let pIdx=0;pIdx<decl.params.length;pIdx++){
      const p=decl.params[pIdx];
      if(p.rest||p.destructured)reject("unsupported-parameter-pattern",p.start);
      let scalar=resolveScalarType(p.type,typeMap,safeNumberAsInt,constMap,constDeclMap);
      if(!scalar&&!p.type&&p.defaultExpr){
        const cv=evalConstExpr(p.defaultExpr,constMap,safeNumberAsInt);
        if(cv&&(cv.type==="int"||cv.type==="bool"||cv.type==="text")){
          scalar={type:cv.type,jsNumber:cv.type==="int"&&p.defaultExpr.kind==="number"};
        }
      }
      if(scalar){
        const nativeName="p"+(nextParamIdx++);
        let defaultValue;
        if(p.defaultExpr){
          const cv=evalConstExpr(p.defaultExpr,constMap,safeNumberAsInt);
          if(!cv)reject("unsupported-default-parameter",p.start);
          defaultValue=cv.type==="int"?{__bigint:cv.value}:cv.value;
        }
        parameters.push({
          source:p.name,native:nativeName,type:scalar.type,
          ...(scalar.jsNumber?{jsNumber:true}:{}),
          ...(defaultValue!==undefined?{defaultValue}:{}),
          sourceIndex:pIdx
        });
        inputParameters.push({name:p.name,type:scalar.type,sourceIndex:pIdx});
        env.set(p.name,varExpr(nativeName,scalar.type));
      }else{
        const objType=resolveObjectType(p.type,typeMap);
        if(!objType)reject("unsupported-parameter-type:"+p.name,p.start);
        hasRecordParam=true;
        const fieldMap=bindObjectFields(p.name,pIdx,objType,[],0);
        inputParameters.push({name:p.name,type:"record",sourceIndex:pIdx});
        env.set(p.name,{type:"record",fields:fieldMap});
      }
    }

    let allowHelperRequires=true;
    function lowerExpr(node,scope){
      if(!node)reject("missing-expression");
      switch(node.kind){
        case "paren":return lowerExpr(node.expr,scope);
        case "as":
        case "satisfies":return lowerExpr(node.expr,scope);
        case "bigint":return intLit(BigInt(node.value));
        case "number":{
          if(!safeNumberAsInt)reject("js-number-literal-requires-safeNumberAsInt",node.start);
          const n=Number(node.value);
          if(!Number.isSafeInteger(n))reject("non-integer-number-literal",node.start);
          return intLit(BigInt(n));
        }
        case "bool":return boolLit(node.value);
        case "string":return textLit(node.value);
        case "template":{
          const raw=node.value;
          if(!raw.includes("${"))return textLit(raw);
          const parts=[];
          let i=0,lit="";
          while(i<raw.length){
            if(raw[i]==="$"&&raw[i+1]==="{"){
              if(lit.length>0){parts.push(textLit(lit));lit="";}
              i+=2;
              let depth=1,exprStr="";
              while(i<raw.length&&depth>0){
                if(raw[i]==="{")depth++;
                else if(raw[i]==="}"){depth--;if(depth===0){i++;break;}}
                exprStr+=raw[i++];
              }
              const subAst=new ZeroTsParser(exprStr,parsed.fileName).parseExpr();
              const subIr=lowerExpr(subAst,scope);
              if(subIr.type!=="text")reject("template-interpolation-not-text",node.start);
              parts.push(subIr);
            }else{
              lit+=raw[i++];
            }
          }
          if(lit.length>0)parts.push(textLit(lit));
          if(parts.length===0)return textLit("");
          return parts.reduce((acc,cur)=>makeOp("text_concat",[acc,cur],node.start));
        }
        case "id":{
          if(scope.has(node.name))return scope.get(node.name);
          if(constMap.has(node.name)){
            recordAuxDecl(constDeclMap.get(node.name));
            return constMap.get(node.name);
          }
          reject("unresolved-identifier:"+node.name,node.start);
        }
        case "member":{
          if(node.optional)reject("optional-chaining-not-supported",node.start);
          const obj=lowerExpr(node.object,scope);
          if(obj.type==="record"){
            if(!obj.fields.has(node.prop))reject("unresolved-record-field:"+node.prop,node.start);
            return obj.fields.get(node.prop);
          }
          if(node.prop==="length"){
            if(obj.type==="ints")return makeOp("ints_len",[obj],node.start);
            if(obj.type==="text")return makeOp("text_len",[obj],node.start);
          }
          reject("unsupported-member-access:"+node.prop,node.start);
        }
        case "index":{
          const obj=lowerExpr(node.object,scope);
          const idx=lowerExpr(node.index,scope);
          if(obj.type==="ints"&&idx.type==="int")return makeOp("ints_get",[obj,idx,intLit(0)],node.start);
          reject("unsupported-index-access",node.start);
        }
        case "array":{
          const els=node.elements.map(e=>lowerExpr(e,scope));
          return makeOp("ints",els,node.start);
        }
        case "unary":{
          const arg=lowerExpr(node.arg,scope);
          if(node.op==="-")return makeOp("neg",[arg],node.start);
          if(node.op==="+")return arg;
          if(node.op==="!"){
            if(arg.type==="text")return makeOp("eq",[makeOp("text_len",[arg],node.start),intLit(0n)],node.start);
            return makeOp("not",[arg],node.start);
          }
          if(node.op==="typeof"){
            if(arg.type==="text")return textLit("string");
            if(arg.type==="bool")return textLit("boolean");
            if(arg.type==="int")return textLit(safeNumberAsInt?"number":"bigint");
          }
          reject("unsupported-unary:"+node.op,node.start);
        }
        case "binary":{
          const left=lowerExpr(node.left,scope);
          const right=lowerExpr(node.right,scope);
          if(node.op==="+"&&left.type==="text"&&right.type==="text"){
            return makeOp("text_concat",[left,right],node.start);
          }
          const mapped=BIN_OP_MAP.get(node.op);
          if(!mapped)reject("unsupported-binary:"+node.op,node.start);
          return makeOp(mapped,[left,right],node.start);
        }
        case "ternary":{
          const c=lowerExpr(node.cond,scope);
          const t=lowerExpr(node.thenExpr,scope);
          const e=lowerExpr(node.elseExpr,scope);
          if(c.type!=="bool")reject("ternary-cond-not-bool",node.start);
          if(t.type!==e.type)reject("ternary-branch-type-mismatch",node.start);
          return {op:"if",type:t.type,args:[c,t,e]};
        }
        case "call":{
          // Number.isSafeInteger / isInteger / isFinite pure checks
          if(node.callee.kind==="member"&&node.callee.object.kind==="id"&&node.callee.object.name==="Number"){
            const m=node.callee.prop;
            if((m==="isSafeInteger"||m==="isInteger"||m==="isFinite")&&node.args.length===1){
              const a=lowerExpr(node.args[0],scope);
              if(a.type==="int")return boolLit(true);
            }
          }
          // Math.* pure builtins
          if(node.callee.kind==="member"&&node.callee.object.kind==="id"&&node.callee.object.name==="Math"){
            const m=node.callee.prop;
            const args=node.args.map(a=>lowerExpr(a,scope));
            if(m==="min"&&args.length>=2){
              return args.reduce((acc,cur)=>({op:"if",type:"int",args:[makeOp("lt",[acc,cur],node.start),acc,cur]}));
            }
            if(m==="max"&&args.length>=2){
              return args.reduce((acc,cur)=>({op:"if",type:"int",args:[makeOp("gt",[acc,cur],node.start),acc,cur]}));
            }
            if(m==="abs"&&args.length===1){
              return makeOp("abs",[args[0]],node.start);
            }
            if((m==="floor"||m==="ceil")&&node.args.length===1){
              const inner=unwrapZeroNode(node.args[0]);
              if(inner&&inner.kind==="binary"&&inner.op==="/"){
                const num=lowerExpr(inner.left,scope);
                const den=lowerExpr(inner.right,scope);
                if(num.type==="int"&&den.type==="int"){
                  const q=makeOp("int_div",[num,den],node.start);
                  const r=makeOp("int_rem",[num,den],node.start);
                  const zero=intLit(0n);
                  const rNe0=makeOp("ne",[r,zero],node.start);
                  if(m==="floor"){
                    const diffSign=makeOp("or",[
                      makeOp("and",[makeOp("lt",[r,zero],node.start),makeOp("gt",[den,zero],node.start)],node.start),
                      makeOp("and",[makeOp("gt",[r,zero],node.start),makeOp("lt",[den,zero],node.start)],node.start)
                    ],node.start);
                    return {op:"if",type:"int",args:[makeOp("and",[rNe0,diffSign],node.start),makeOp("sub",[q,intLit(1n)],node.start),q]};
                  }else{
                    const sameSign=makeOp("or",[
                      makeOp("and",[makeOp("gt",[r,zero],node.start),makeOp("gt",[den,zero],node.start)],node.start),
                      makeOp("and",[makeOp("lt",[r,zero],node.start),makeOp("lt",[den,zero],node.start)],node.start)
                    ],node.start);
                    return {op:"if",type:"int",args:[makeOp("and",[rNe0,sameSign],node.start),makeOp("add",[q,intLit(1n)],node.start),q]};
                  }
                }
              }
            }
            if((m==="trunc"||m==="floor"||m==="ceil"||m==="round")&&args.length===1&&args[0].type==="int"){
              return args[0];
            }
            reject("unsupported-math-call:"+m,node.start);
          }
          // BigInt / Number / Boolean / String coercions
          if(node.callee.kind==="id"){
            const cname=node.callee.name;
            if((cname==="BigInt"||cname==="Number")&&node.args.length===1){
              const a=lowerExpr(node.args[0],scope);
              if(a.type==="int")return a;
            }
            if(cname==="Boolean"&&node.args.length===1){
              const a=lowerExpr(node.args[0],scope);
              if(a.type==="bool")return a;
            }
            // Same-module helper function call
            if(fnByName.has(cname)){
              const targetDecl=fnByName.get(cname);
              const args=node.args.map(a=>lowerExpr(a,scope));
              if(args.some(a=>a&&a.type==="record")){
                // Record-parameter helper: inline cleanly with caller record scope
                if(targetDecl.isAsync||targetDecl.hasGenerics||!targetDecl.body||activeSet.has(targetDecl.name)){
                  reject("unsupported-record-helper-call:"+cname,node.start);
                }
                if(args.length>targetDecl.params.length)reject("helper-arity-mismatch:"+cname,node.start);
                const childScope=new Map();
                for(let i=0;i<targetDecl.params.length;i++){
                  const p=targetDecl.params[i];
                  if(p.rest||p.destructured)reject("unsupported-parameter-pattern",p.start);
                  if(i<args.length){
                    childScope.set(p.name,args[i]);
                  }else if(p.defaultExpr){
                    const cv=evalConstExpr(p.defaultExpr,constMap,safeNumberAsInt);
                    if(!cv)reject("helper-arity-mismatch:"+cname,node.start);
                    childScope.set(p.name,cv);
                  }else{
                    reject("helper-arity-mismatch:"+cname,node.start);
                  }
                }
                activeSet.add(targetDecl.name);
                try{
                  recordAuxDecl(targetDecl);
                  return targetDecl.body.kind==="block"
                    ?lowerStmts(targetDecl.body.statements,0,childScope,requiresList,false)
                    :lowerExpr(targetDecl.body,childScope);
                }finally{
                  activeSet.delete(targetDecl.name);
                }
              }
              let helper=loweredHelpers.get(cname);
              if(!helper){
                helper=lowerDecl(targetDecl,false);
                loweredHelpers.set(cname,helper);
              }
              if(args.length!==helper.fn.parameters.length)reject("helper-arity-mismatch:"+cname,node.start);
              if(helper.fn.requires&&helper.fn.requires.length>0){
                if(!allowHelperRequires)reject("helper-with-guards-in-branch:"+cname,node.start);
                const substMap=new Map();
                for(let i=0;i<helper.fn.parameters.length;i++)substMap.set(helper.fn.parameters[i].name,args[i]);
                const subst=(expr)=>{
                  if(!expr||typeof expr!=="object")return expr;
                  if(expr.op==="var"&&substMap.has(expr.name))return substMap.get(expr.name);
                  if(Array.isArray(expr.args))return {...expr,args:expr.args.map(subst)};
                  return expr;
                };
                for(const req of helper.fn.requires)requiresList.push(subst(req));
              }
              return {op:"call",callee:helper.fn.name,type:helper.fn.resultType,args};
            }
          }
          // Member method calls: regex.test, Set.has, Array.includes, string startsWith/endsWith/slice
          if(node.callee.kind==="member"&&!node.callee.optional){
            const method=node.callee.prop;
            if(method==="test"&&node.args.length===1){
              let reNode=unwrapZeroNode(node.callee.object);
              let reDecl=null;
              if(reNode?.kind==="id"&&!scope.has(reNode.name)&&constDeclMap.has(reNode.name)){
                reDecl=constDeclMap.get(reNode.name);
                reNode=unwrapZeroNode(reDecl.init);
              }
              if(reNode?.kind==="regex"){
                const parsedRe=parseSimpleAnchoredRegex(reNode.value);
                if(parsedRe){
                  const arg=lowerExpr(node.args[0],scope);
                  if(arg.type==="text"){
                    if(reDecl)recordAuxDecl(reDecl);
                    return lowerSimpleRegexTestZero(parsedRe,arg,node.start);
                  }
                }
              }
            }
            if(method==="has"&&node.args.length===1){
              let setNode=unwrapZeroNode(node.callee.object);
              let setDecl=null;
              if(setNode?.kind==="id"&&!scope.has(setNode.name)&&constDeclMap.has(setNode.name)){
                setDecl=constDeclMap.get(setNode.name);
                setNode=unwrapZeroNode(setDecl.init);
              }
              if(setNode?.kind==="new"&&setNode.callee?.kind==="call"&&
                 setNode.callee.callee?.kind==="id"&&setNode.callee.callee.name==="Set"&&
                 setNode.callee.args.length===1){
                const arrNode=unwrapZeroNode(setNode.callee.args[0]);
                if(arrNode?.kind==="array"&&!arrNode.elements.some(e=>e.kind==="spread")){
                  const arg=lowerExpr(node.args[0],scope);
                  if(arg.type==="text"||arg.type==="int"||arg.type==="bool"){
                    if(setDecl)recordAuxDecl(setDecl);
                    if(arrNode.elements.length===0)return boolLit(false);
                    const elVals=arrNode.elements.map(e=>lowerExpr(e,scope));
                    if(elVals.every(v=>v.type===arg.type)){
                      let acc=makeOp("eq",[arg,elVals[0]],node.start);
                      for(let i=1;i<elVals.length;i++)acc=makeOp("or",[acc,makeOp("eq",[arg,elVals[i]],node.start)],node.start);
                      return acc;
                    }
                  }
                }
              }
            }
            if(method==="includes"&&node.args.length===1){
              let arrNode=unwrapZeroNode(node.callee.object);
              let arrDecl=null;
              if(arrNode?.kind==="id"&&!scope.has(arrNode.name)&&constDeclMap.has(arrNode.name)){
                arrDecl=constDeclMap.get(arrNode.name);
                arrNode=unwrapZeroNode(arrDecl.init);
              }
              if(arrNode?.kind==="call"&&arrNode.callee?.kind==="member"&&
                 arrNode.callee.object?.kind==="id"&&arrNode.callee.object.name==="Object"&&
                 arrNode.callee.prop==="freeze"&&arrNode.args.length===1){
                arrNode=unwrapZeroNode(arrNode.args[0]);
              }
              if(arrNode?.kind==="array"&&!arrNode.elements.some(e=>e.kind==="spread")){
                const arg=lowerExpr(node.args[0],scope);
                if(arg.type==="text"||arg.type==="int"||arg.type==="bool"){
                  if(arrDecl)recordAuxDecl(arrDecl);
                  if(arrNode.elements.length===0)return boolLit(false);
                  const elVals=arrNode.elements.map(e=>lowerExpr(e,scope));
                  if(elVals.every(v=>v.type===arg.type)){
                    let acc=makeOp("eq",[arg,elVals[0]],node.start);
                    for(let i=1;i<elVals.length;i++)acc=makeOp("or",[acc,makeOp("eq",[arg,elVals[i]],node.start)],node.start);
                    return acc;
                  }
                }
              }
            }
            if((method==="startsWith"||method==="endsWith")&&node.args.length===1){
              const recv=lowerExpr(node.callee.object,scope);
              const arg=lowerExpr(node.args[0],scope);
              if(recv.type==="text"&&arg.type==="text"){
                const rLen=makeOp("text_len",[recv],node.start);
                const aLen=makeOp("text_len",[arg],node.start);
                const fits=makeOp("gte",[rLen,aLen],node.start);
                const sl=method==="startsWith"
                  ?makeOp("text_slice",[recv,intLit(0n),aLen],node.start)
                  :makeOp("text_slice",[recv,makeOp("sub",[rLen,aLen],node.start),rLen],node.start);
                return {op:"if",type:"bool",args:[fits,makeOp("eq",[sl,arg],node.start),boolLit(false)]};
              }
            }
            if(method==="slice"&&node.args.length>=1&&node.args.length<=2){
              const recv=lowerExpr(node.callee.object,scope);
              if(recv.type==="text"){
                const a0=lowerExpr(node.args[0],scope);
                const a1=node.args.length===2?lowerExpr(node.args[1],scope):null;
                if(a0.type==="int"&&(!a1||a1.type==="int")){
                  const rLen=makeOp("text_len",[recv],node.start);
                  const zero=intLit(0n);
                  const normIdx=(e)=>{
                    const negAdj={op:"if",type:"int",args:[makeOp("lt",[e,zero],node.start),makeOp("add",[rLen,e],node.start),e]};
                    const clLo={op:"if",type:"int",args:[makeOp("lt",[negAdj,zero],node.start),zero,negAdj]};
                    return {op:"if",type:"int",args:[makeOp("gt",[clLo,rLen],node.start),rLen,clLo]};
                  };
                  const sIdx=normIdx(a0);
                  const eRaw=a1?normIdx(a1):rLen;
                  const eIdx={op:"if",type:"int",args:[makeOp("lt",[eRaw,sIdx],node.start),sIdx,eRaw]};
                  return makeOp("text_slice",[recv,sIdx,eIdx],node.start);
                }
              }
            }
          }
          reject("unsupported-call",node.start);
        }
        default:
          reject("unsupported-expression:"+node.kind,node.start);
      }
    }

    function isNeverHelperCall(expr,depth=0){
      if(depth>4||!expr||expr.kind!=="call"||expr.callee?.kind!=="id")return false;
      const target=fnByName.get(expr.callee.name);
      if(!target||!target.body||target.body.kind!=="block")return false;
      const stmts=target.body.statements.filter(s=>s.kind!=="empty");
      if(stmts.length===1){
        const st=stmts[0];
        if(st.kind==="throw"||(st.kind==="expr"&&isNeverHelperCall(st.expr,depth+1))){
          recordAuxDecl(target);
          return true;
        }
      }
      if(target.returnType?.kind==="ref"&&target.returnType.name==="never"&&stmts.length>0){
        const last=stmts[stmts.length-1];
        if(last.kind==="throw"||(last.kind==="expr"&&isNeverHelperCall(last.expr,depth+1))){
          recordAuxDecl(target);
          return true;
        }
      }
      return false;
    }

    function isPureThrowBranch(stmt){
      if(!stmt)return false;
      if(stmt.kind==="throw")return true;
      if(stmt.kind==="expr"&&isNeverHelperCall(stmt.expr))return true;
      if(stmt.kind==="return"&&stmt.expr&&isNeverHelperCall(stmt.expr))return true;
      if(stmt.kind==="block"&&stmt.statements.length===1){
        const st=stmt.statements[0];
        if(st.kind==="throw"||(st.kind==="expr"&&isNeverHelperCall(st.expr))||(st.kind==="return"&&st.expr&&isNeverHelperCall(st.expr)))return true;
      }
      return false;
    }

    function extractGuardHelperReqs(callExpr,callerScope,requiresList,depth=0){
      if(depth>4||!callExpr||callExpr.kind!=="call"||callExpr.callee?.kind!=="id")return false;
      const target=fnByName.get(callExpr.callee.name);
      if(!target||target.isAsync||target.hasGenerics||!target.body||target.body.kind!=="block")return false;
      if(callExpr.args.length>target.params.length)return false;
      const childScope=new Map();
      for(let i=0;i<target.params.length;i++){
        const p=target.params[i];
        if(p.rest||p.destructured)return false;
        if(i<callExpr.args.length){
          childScope.set(p.name,lowerExpr(callExpr.args[i],callerScope));
        }else if(p.defaultExpr){
          const cv=evalConstExpr(p.defaultExpr,constMap,safeNumberAsInt);
          if(!cv)return false;
          childScope.set(p.name,cv);
        }else{
          return false;
        }
      }
      const extracted=[];
      const walkGuardStmts=(gStmts,gScope)=>{
        for(const gs of gStmts){
          if(gs.kind==="empty")continue;
          if(gs.kind==="return"){if(gs.expr)lowerExpr(gs.expr,gScope);continue;}
          if(gs.kind==="var"){
            for(const d of gs.decls){
              if(d.kind==="id"&&d.init){gScope.set(d.name,lowerExpr(d.init,gScope));}
              else return false;
            }
            continue;
          }
          if(gs.kind==="if"&&!gs.elseBranch&&isPureThrowBranch(gs.thenBranch)){
            const cond=lowerExpr(gs.cond,gScope);
            if(cond.type!=="bool")return false;
            extracted.push(makeOp("not",[cond],gs.start));
            continue;
          }
          if(gs.kind==="expr"&&gs.expr.kind==="call"){
            if(!extractGuardHelperReqs(gs.expr,gScope,extracted,depth+1))return false;
            continue;
          }
          return false;
        }
        return true;
      };
      try{
        if(!walkGuardStmts(target.body.statements,childScope))return false;
      }catch{
        return false;
      }
      recordAuxDecl(target);
      for(const r of extracted)requiresList.push(r);
      return true;
    }

    function lowerStmts(stmts,idx,scope,requiresList,allowLeadingGuard){
      if(idx>=stmts.length)reject("missing-return-statement");
      const st=stmts[idx];
      if(st.kind==="empty")return lowerStmts(stmts,idx+1,scope,requiresList,allowLeadingGuard);
      if(st.kind==="block"){
        return lowerStmts([...st.statements,...stmts.slice(idx+1)],0,new Map(scope),requiresList,allowLeadingGuard);
      }
      if(st.kind==="return"){
        if(!st.expr)reject("void-return-not-supported",st.start);
        const prevAllow=allowHelperRequires;
        allowHelperRequires=allowLeadingGuard;
        try{return lowerExpr(st.expr,scope);}finally{allowHelperRequires=prevAllow;}
      }
      if(st.kind==="var"){
        const nextScope=new Map(scope);
        for(const d of st.decls){
          if(d.kind==="id"){
            if(!d.init)reject("uninitialized-variable:"+d.name,st.start);
            nextScope.set(d.name,lowerExpr(d.init,nextScope));
          }else if(d.kind==="object-pattern"){
            const src=lowerExpr(d.init,nextScope);
            if(src.type!=="record")reject("non-record-destructuring",st.start);
            for(const b of d.bindings){
              if(!src.fields.has(b.prop))reject("unresolved-destructured-field:"+b.prop,st.start);
              nextScope.set(b.local,src.fields.get(b.prop));
            }
          }
        }
        return lowerStmts(stmts,idx+1,nextScope,requiresList,allowLeadingGuard);
      }
      if(st.kind==="expr"){
        const e=st.expr;
        if(e.kind==="assign"&&e.left.kind==="id"){
          const nextScope=new Map(scope);
          const rhs=lowerExpr(e.right,scope);
          if(e.op==="="){
            nextScope.set(e.left.name,rhs);
          }else{
            const cur=scope.get(e.left.name);
            if(!cur)reject("assign-unresolved:"+e.left.name,st.start);
            const bop=BIN_OP_MAP.get(e.op.slice(0,-1));
            nextScope.set(e.left.name,makeOp(bop,[cur,rhs],st.start));
          }
          return lowerStmts(stmts,idx+1,nextScope,requiresList,false);
        }
        if((e.kind==="postfix"||e.kind==="unary")&&(e.op==="++"||e.op==="--")&&e.arg.kind==="id"){
          const cur=scope.get(e.arg.name);
          if(!cur)reject("inc-unresolved:"+e.arg.name,st.start);
          const nextScope=new Map(scope);
          nextScope.set(e.arg.name,makeOp(e.op==="++"?"add":"sub",[cur,intLit(1)],st.start));
          return lowerStmts(stmts,idx+1,nextScope,requiresList,false);
        }
        if(allowLeadingGuard&&e.kind==="call"&&extractGuardHelperReqs(e,scope,requiresList)){
          return lowerStmts(stmts,idx+1,scope,requiresList,true);
        }
        reject("unsupported-expression-statement",st.start);
      }
      if(st.kind==="if"){
        // Leading guard: `if (badCond) throw new Error(...);` -> requires !badCond
        if(allowLeadingGuard&&!st.elseBranch&&isPureThrowBranch(st.thenBranch)){
          const cond=lowerExpr(st.cond,scope);
          if(cond.type!=="bool")reject("guard-cond-not-bool",st.start);
          requiresList.push(makeOp("not",[cond],st.start));
          return lowerStmts(stmts,idx+1,scope,requiresList,true);
        }
        // Leading positive guard chain followed by unconditional throw:
        // `if (c1) return e1; [if (c2) return e2; ...] throw ...;` -> requires (c1 || c2 || ...)
        if(allowLeadingGuard&&!st.elseBranch){
          const rest=stmts.slice(idx).filter(s=>s.kind!=="empty");
          if(rest.length>=2&&isPureThrowBranch(rest[rest.length-1])){
            const branches=rest.slice(0,-1);
            if(branches.every(b=>b.kind==="if"&&!b.elseBranch)){
              const loweredBranches=[];
              let chainOk=true;
              for(const b of branches){
                const bc=lowerExpr(b.cond,scope);
                if(bc.type!=="bool"){chainOk=false;break;}
                const bStmts=b.thenBranch.kind==="block"?b.thenBranch.statements:[b.thenBranch];
                try{
                  const bExpr=lowerStmts(bStmts,0,new Map(scope),requiresList,false);
                  loweredBranches.push({cond:bc,expr:bExpr,start:b.start});
                }catch{
                  chainOk=false;
                  break;
                }
              }
              if(chainOk&&loweredBranches.length>0){
                const t0=loweredBranches[0].expr.type;
                if(loweredBranches.every(b=>b.expr.type===t0)){
                  let reqCond=loweredBranches[0].cond;
                  for(let k=1;k<loweredBranches.length;k++){
                    reqCond=makeOp("or",[reqCond,loweredBranches[k].cond],loweredBranches[k].start);
                  }
                  requiresList.push(reqCond);
                  let acc=loweredBranches[loweredBranches.length-1].expr;
                  for(let k=loweredBranches.length-2;k>=0;k--){
                    acc={op:"if",type:t0,args:[loweredBranches[k].cond,loweredBranches[k].expr,acc]};
                  }
                  return acc;
                }
              }
            }
          }
        }
        const cond=lowerExpr(st.cond,scope);
        if(cond.type!=="bool")reject("if-cond-not-bool",st.start);
        const tail=stmts.slice(idx+1);
        const thenStmts=st.thenBranch.kind==="block"?st.thenBranch.statements:[st.thenBranch];
        const elseStmts=st.elseBranch
          ?(st.elseBranch.kind==="block"?st.elseBranch.statements:[st.elseBranch])
          :[];
        const thenExpr=lowerStmts([...thenStmts,...tail],0,new Map(scope),requiresList,false);
        const elseExpr=lowerStmts([...elseStmts,...tail],0,new Map(scope),requiresList,false);
        if(thenExpr.type!==elseExpr.type)reject("if-branch-type-mismatch",st.start);
        return {op:"if",type:thenExpr.type,args:[cond,thenExpr,elseExpr]};
      }
      if(st.kind==="switch"){
        const disc=lowerExpr(st.disc,scope);
        const tail=stmts.slice(idx+1);
        const defClause=st.clauses.find(c=>c.test===null);
        if(!defClause)reject("switch-requires-default",st.start);
        let acc=lowerStmts([...defClause.stmts,...tail],0,new Map(scope),requiresList,false);
        for(let c=st.clauses.length-1;c>=0;c--){
          const cl=st.clauses[c];
          if(cl.test===null)continue;
          const testVal=lowerExpr(cl.test,scope);
          const cond=makeOp("eq",[disc,testVal],st.start);
          const branch=lowerStmts([...cl.stmts,...tail],0,new Map(scope),requiresList,false);
          if(branch.type!==acc.type)reject("switch-branch-type-mismatch",st.start);
          acc={op:"if",type:acc.type,args:[cond,branch,acc]};
        }
        return acc;
      }
      reject("unsupported-statement:"+st.kind,st.start);
    }

    const requiresList=[];
    let bodyExpr;
    if(decl.body.kind==="block"){
      bodyExpr=lowerStmts(decl.body.statements,0,env,requiresList,true);
    }else{
      bodyExpr=lowerExpr(decl.body,env);
    }
    if(bodyExpr.type!==retInfo.type)reject(`return-type-mismatch:expected:${retInfo.type}:got:${bodyExpr.type}`,decl.start);

    activeSet.delete(decl.name);
    const fnObj={
      name:isEntry?"entry":"helper_"+decl.name,
      parameters:parameters.map(p=>({name:p.native,type:p.type})),
      resultType:retInfo.type,
      requires:requiresList,
      ensures:[],
      body:bodyExpr
    };
    usedDecls.push(decl);
    return {fn:fnObj,parameters,inputParameters:hasRecordParam?inputParameters:null,resultType:retInfo.type,resultJsNumber:retInfo.jsNumber};
  }

  const entryRes=lowerDecl(entryDecl,true);
  const allFns=[...[...loweredHelpers.values()].map(h=>h.fn),entryRes.fn];
  const validated=validateNativeProgram({schema:nativeGraphSchema,functions:allFns});
  const sourceText=renderNativeSource(validated);
  const program=compileNative(sourceText);
  const loc=posToLineCol(parsed.lineStarts,entryDecl.start);

  const allClosureDecls=[];
  const seenClosureNames=new Set();
  for(const d of [...usedAuxDecls,...usedDecls]){
    if(seenClosureNames.has(d.name))continue;
    seenClosureNames.add(d.name);
    allClosureDecls.push(d);
  }
  return {
    program,
    parameters:entryRes.parameters,
    inputParameters:entryRes.inputParameters,
    resultType:entryRes.resultType,
    resultJsNumber:entryRes.resultJsNumber,
    sourceDependencies:allClosureDecls.map(d=>({
      file:parsed.fileName,
      name:d.name,
      start:d.start,
      end:d.end,
      declarationHash:digest(d.text)
    })),
    declarations:allClosureDecls,
    declaration:{
      name:entryDecl.name,
      start:entryDecl.start,
      end:entryDecl.end,
      line:loc.line,
      column:loc.column,
      declarationHash:digest(entryDecl.text)
    },
    closureSource:allClosureDecls.map(d=>d.text).join("\n"),
    frontend:zeroTsFrontendVersion
  };
}
