// Canonical local module dependency identity. The graph is derived from
// the actual host syntax, not an independently maintained source manifest.
// Runtime data passed to a function belongs to that function's input key.
// Zero external dependencies: uses built-in JS/TS lexical scanner instead of TypeScript.
import {existsSync,readFileSync,readdirSync,statSync} from "node:fs";
import {isBuiltin} from "node:module";
import path from "node:path";
import {hashObject,digest} from "./snapshot.mjs";

const script=/\.(?:mjs|cjs|js|mts|cts|ts)$/;
const source=/\.(?:mjs|cjs|js|mts|cts|ts|gs|py|json|wasm|c|h)$/;
const sorted=values=>[...values].sort();

const CONTROL_WORDS=new Set([
  "if","else","for","while","do","switch","case","default","catch","finally",
  "with","try","return","throw","typeof","void","delete","await","yield",
  "new","super","in","instanceof","of","as","is","extends","implements",
  "import","export","function","class","let","const","var","debugger","break","continue"
]);

const REGEX_PREV_KEYWORDS=new Set([
  "return","throw","case","delete","void","typeof","yield","await","in",
  "instanceof","of","new","else","do","export","default"
]);

function isIdentStart(c){
  return (c>=65&&c<=90)||(c>=97&&c<=122)||c===95||c===36||c>=128;
}
function isIdentPart(c){
  return isIdentStart(c)||(c>=48&&c<=57);
}
function isWs(c){
  return c===32||c===9||c===10||c===13||c===11||c===12||c===0xfeff||c===0xa0;
}

function unescapeString(raw,quote){
  if(!raw.includes("\\"))return raw;
  let out="";
  for(let i=0;i<raw.length;i++){
    const ch=raw[i];
    if(ch!=="\\"){out+=ch;continue;}
    if(i+1>=raw.length)break;
    const next=raw[++i];
    if(next==="n")out+="\n";
    else if(next==="r")out+="\r";
    else if(next==="t")out+="\t";
    else if(next==="b")out+="\b";
    else if(next==="f")out+="\f";
    else if(next==="v")out+="\v";
    else if(next==="0")out+="\0";
    else if(next==="\n"||next==="\r"){
      if(next==="\r"&&raw[i+1]==="\n")i++;
    }else if(next==="x"&&i+2<raw.length){
      const hex=raw.slice(i+1,i+3);
      const code=parseInt(hex,16);
      if(!Number.isNaN(code)){out+=String.fromCharCode(code);i+=2;}else out+=next;
    }else if(next==="u"){
      if(raw[i+1]==="{"){
        const end=raw.indexOf("}",i+2);
        if(end!==-1){
          const code=parseInt(raw.slice(i+2,end),16);
          if(!Number.isNaN(code)){out+=String.fromCodePoint(code);i=end;}else out+=next;
        }else out+=next;
      }else if(i+4<raw.length){
        const hex=raw.slice(i+1,i+5);
        const code=parseInt(hex,16);
        if(!Number.isNaN(code)){out+=String.fromCharCode(code);i+=4;}else out+=next;
      }else out+=next;
    }else if(next===quote||next==="\\"||next==="'"||next==="\""||next==="`"){
      out+=next;
    }else{
      out+=next;
    }
  }
  return out;
}

function canStartRegex(prev){
  if(!prev)return true;
  if(prev.type==="ident")return REGEX_PREV_KEYWORDS.has(prev.value);
  if(prev.type==="str"||prev.type==="tpl"||prev.type==="num"||prev.type==="regex")return false;
  if(prev.type==="punct"){
    const v=prev.value;
    if(v===")"||v==="]"||v==="++"||v==="--")return false;
    return true;
  }
  return true;
}

function tokenizeModule(text,name){
  const tokens=[];
  const n=text.length;
  let i=0;
  let lineStart=true;
  const tplBraceStack=[];

  if(n>=2&&text[0]==="#"&&text[1]==="!"){
    while(i<n&&text[i]!=="\n"&&text[i]!=="\r")i++;
  }

  while(i<n){
    const c=text.charCodeAt(i);
    if(isWs(c)){
      if(c===10||c===13)lineStart=true;
      i++;
      continue;
    }
    // Single-line comment
    if(c===47&&text.charCodeAt(i+1)===47){
      i+=2;
      while(i<n&&text.charCodeAt(i)!==10&&text.charCodeAt(i)!==13)i++;
      continue;
    }
    // Block comment
    if(c===47&&text.charCodeAt(i+1)===42){
      i+=2;
      const start=i;
      let closed=false;
      while(i+1<n){
        if(text.charCodeAt(i)===42&&text.charCodeAt(i+1)===47){i+=2;closed=true;break;}
        i++;
      }
      if(!closed)throw Error("Native module identity: invalid source "+name);
      void start;
      continue;
    }
    // String literal
    if(c===34||c===39){
      const quote=text[i++];
      const start=i;
      let closed=false;
      while(i<n){
        const ch=text.charCodeAt(i);
        if(ch===92){i+=2;continue;}
        if(text[i]===quote){closed=true;break;}
        if(ch===10||ch===13)throw Error("Native module identity: invalid source "+name);
        i++;
      }
      if(!closed)throw Error("Native module identity: invalid source "+name);
      const raw=text.slice(start,i++);
      tokens.push({type:"str",value:unescapeString(raw,quote),lineStart});
      lineStart=false;
      continue;
    }
    // Template literal
    if(c===96){
      i++;
      const start=i;
      let hasExpr=false;
      let closed=false;
      while(i<n){
        const ch=text.charCodeAt(i);
        if(ch===92){i+=2;continue;}
        if(ch===36&&text.charCodeAt(i+1)===123){
          const raw=text.slice(start,i);
          tokens.push({type:"tpl_head",value:raw,lineStart});
          tplBraceStack.push(1);
          i+=2;
          hasExpr=true;
          lineStart=false;
          break;
        }
        if(ch===96){closed=true;break;}
        i++;
      }
      if(hasExpr)continue;
      if(!closed)throw Error("Native module identity: invalid source "+name);
      const raw=text.slice(start,i++);
      tokens.push({type:"tpl",value:unescapeString(raw,"`"),lineStart});
      lineStart=false;
      continue;
    }
    // Template expression closing brace
    if(c===125&&tplBraceStack.length>0){
      const depth=tplBraceStack[tplBraceStack.length-1]-1;
      if(depth===0){
        tplBraceStack.pop();
        i++;
        const start=i;
        let hasExpr=false;
        let closed=false;
        while(i<n){
          const ch=text.charCodeAt(i);
          if(ch===92){i+=2;continue;}
          if(ch===36&&text.charCodeAt(i+1)===123){
            tokens.push({type:"tpl_mid",value:text.slice(start,i),lineStart:false});
            tplBraceStack.push(1);
            i+=2;
            hasExpr=true;
            break;
          }
          if(ch===96){closed=true;break;}
          i++;
        }
        if(hasExpr)continue;
        if(!closed)throw Error("Native module identity: invalid source "+name);
        tokens.push({type:"tpl_tail",value:text.slice(start,i++),lineStart:false});
        lineStart=false;
        continue;
      }else{
        tplBraceStack[tplBraceStack.length-1]=depth;
      }
    }else if(c===123&&tplBraceStack.length>0){
      tplBraceStack[tplBraceStack.length-1]++;
    }
    // Regex literal vs division
    if(c===47&&canStartRegex(tokens[tokens.length-1])){
      let j=i+1;
      let inClass=false;
      let valid=false;
      while(j<n){
        const ch=text.charCodeAt(j);
        if(ch===10||ch===13)break;
        if(ch===92){j+=2;continue;}
        if(ch===91)inClass=true;
        else if(ch===93)inClass=false;
        else if(ch===47&&!inClass){valid=true;j++;break;}
        j++;
      }
      if(valid){
        while(j<n&&isIdentPart(text.charCodeAt(j)))j++;
        tokens.push({type:"regex",value:text.slice(i,j),lineStart});
        i=j;
        lineStart=false;
        continue;
      }
    }
    // Identifier / keyword
    if(isIdentStart(c)){
      const start=i++;
      while(i<n&&isIdentPart(text.charCodeAt(i)))i++;
      tokens.push({type:"ident",value:text.slice(start,i),lineStart});
      lineStart=false;
      continue;
    }
    // Number
    if(c>=48&&c<=57){
      const start=i++;
      while(i<n){
        const ch=text.charCodeAt(i);
        if((ch>=48&&ch<=57)||(ch>=65&&ch<=90)||(ch>=97&&ch<=122)||ch===95)i++;
        else if(ch===46&&text.charCodeAt(i+1)!==46)i++;
        else break;
      }
      tokens.push({type:"num",value:text.slice(start,i),lineStart});
      lineStart=false;
      continue;
    }
    // Multi-char punctuation needed for regex/call/spread/arrow accuracy
    const two=text.slice(i,i+2);
    const three=text.slice(i,i+3);
    if(three==="..."||three==="==="||three==="!=="||three===">>>"){
      tokens.push({type:"punct",value:three,lineStart});
      i+=3;
      lineStart=false;
      continue;
    }
    if(two==="=>"||two==="?."||two==="++"||two==="--"||two==="&&"||two==="||"||two==="??"||
       two==="=="||two==="!="||two==="<="||two===">="||two==="+="||two==="-="||two==="*="||
       two==="/="||two==="%="||two==="<<"||two===">>"){
      tokens.push({type:"punct",value:two,lineStart});
      i+=2;
      lineStart=false;
      continue;
    }
    tokens.push({type:"punct",value:text[i++],lineStart});
    lineStart=false;
  }
  if(tplBraceStack.length>0)throw Error("Native module identity: invalid source "+name);
  return tokens;
}

const isStringToken=t=>t&&(t.type==="str"||t.type==="tpl");
const isDotLike=t=>t&&t.type==="punct"&&(t.value==="."||t.value==="?.");

export function scanModuleSource(text,name){
  const tokens=tokenizeModule(text,name);
  const imports=new Set(),assets=new Set(),externals=new Set(),readers=new Set();
  let opaque=false;

  function recordSpecifier(tok){
    if(!isStringToken(tok)){opaque=true;return;}
    const spec=tok.value;
    if(spec.startsWith(".")){imports.add(spec);return;}
    if(isBuiltin(spec))return;
    if(spec.startsWith("/")||spec.startsWith("file:")||spec.startsWith("#")){opaque=true;return;}
    externals.add(spec);
  }

  function nearestNamedFunction(stack){
    for(let k=stack.length-1;k>=0;k--){
      if(stack[k].fnName)return stack[k].fnName;
    }
    return "<anonymous>";
  }

  // Track brace blocks and nearest named enclosing function
  const braceStack=[];
  let pendingFnName=null;
  let parenDepth=0;

  for(let i=0;i<tokens.length;i++){
    const t=tokens[i];
    const prev=tokens[i-1];

    // Track paren depth so destructured parameter `{...}` does not consume `pendingFnName`
    if(t.type==="punct"&&t.value==="(")parenDepth++;
    else if(t.type==="punct"&&t.value===")"&&parenDepth>0)parenDepth--;

    // Brace tracking for enclosing function name
    if(t.type==="punct"&&t.value==="{"){
      if(parenDepth===0){
        braceStack.push({fnName:pendingFnName});
        pendingFnName=null;
      }else{
        braceStack.push({fnName:null});
      }
    }else if(t.type==="punct"&&t.value==="}"){
      if(braceStack.length>0)braceStack.pop();
      else throw Error("Native module identity: invalid source "+name);
      if(parenDepth===0)pendingFnName=null;
    }

    // Track getters/setters/object/class method shorthand: `name(...) {`
    if(parenDepth===0&&t.type==="ident"&&!CONTROL_WORDS.has(t.value)&&!isDotLike(prev)&&
       tokens[i+1]?.type==="punct"&&tokens[i+1].value==="("&&
       (prev?.type==="punct"&&(prev.value==="{"||prev.value===","||prev.value===";")||
        prev?.type==="ident"&&(prev.value==="get"||prev.value==="set"||prev.value==="async"||prev.value==="static"))){
      let k=i+2,pd=1;
      while(k<tokens.length&&pd>0){
        if(tokens[k].type==="punct"&&tokens[k].value==="(")pd++;
        else if(tokens[k].type==="punct"&&tokens[k].value===")")pd--;
        k++;
      }
      if(tokens[k]?.type==="punct"&&tokens[k].value==="{"){
        pendingFnName=t.value;
      }
    }

    // Track named function declarations / expressions: `function name(`
    if(t.type==="ident"&&t.value==="function"&&!isDotLike(prev)){
      let j=i+1;
      if(tokens[j]?.type==="punct"&&tokens[j].value==="*")j++;
      if(tokens[j]?.type==="ident"&&tokens[j+1]?.type==="punct"&&tokens[j+1].value==="("){
        pendingFnName=tokens[j].value;
      }else if(tokens[j]?.type==="punct"&&(tokens[j].value==="("||tokens[j].value==="<")){
        // Check `const name = function(` or `name: function(`
        if(prev?.type==="punct"&&(prev.value==="="||prev.value===":")){
          const nameTok=tokens[i-2];
          if(nameTok?.type==="ident"&&!CONTROL_WORDS.has(nameTok.value))pendingFnName=nameTok.value;
        }else if(prev?.type==="ident"&&prev.value==="async"&&tokens[i-2]?.type==="punct"&&(tokens[i-2].value==="="||tokens[i-2].value===":")){
          const nameTok=tokens[i-3];
          if(nameTok?.type==="ident"&&!CONTROL_WORDS.has(nameTok.value))pendingFnName=nameTok.value;
        }
      }
    }

    // Arrow functions have no `.name` node in TS AST, matching original scanner parity.

    // Static import declaration: `import ... from "spec"` or `import "spec"`
    if(t.type==="ident"&&t.value==="import"&&!isDotLike(prev)){
      const next=tokens[i+1];
      // Dynamic import(`spec`)
      if(next?.type==="punct"&&next.value==="("){
        const arg=tokens[i+2];
        const after=tokens[i+3];
        if(isStringToken(arg)&&after?.type==="punct"&&(after.value===")"||after.value===",")){
          recordSpecifier(arg);
        }else{
          opaque=true;
        }
        continue;
      }
      // `import.meta`
      if(next?.type==="punct"&&next.value===".")continue;
      // Side-effect `import "spec"`
      if(isStringToken(next)){
        recordSpecifier(next);
        i+=1;
        continue;
      }
      // `import ... from "spec"` (skip balanced `{ ... }` so we don't hit keywords inside)
      let j=i+1;
      let bDepth=0;
      let foundFrom=false;
      while(j<tokens.length){
        const tok=tokens[j];
        if(tok.type==="punct"&&tok.value==="{")bDepth++;
        else if(tok.type==="punct"&&tok.value==="}"){if(bDepth>0)bDepth--;else break;}
        else if(bDepth===0&&tok.type==="punct"&&tok.value===";")break;
        else if(bDepth===0&&tok.type==="ident"&&tok.value==="from"&&isStringToken(tokens[j+1])){
          recordSpecifier(tokens[j+1]);
          i=j+1;
          foundFrom=true;
          break;
        }else if(bDepth===0&&tok.type==="ident"&&tok.value==="from"){
          opaque=true;
          foundFrom=true;
          break;
        }
        j++;
      }
      void foundFrom;
      continue;
    }

    // Static export re-export: `export { ... } from "spec"` / `export * from "spec"` / `export type { ... } from "spec"`
    if(t.type==="ident"&&t.value==="export"&&!isDotLike(prev)){
      const next=tokens[i+1];
      if(!next)continue;
      const isStar=next.type==="punct"&&next.value==="*";
      const isBrace=next.type==="punct"&&next.value==="{";
      const isTypeBrace=next.type==="ident"&&next.value==="type"&&tokens[i+2]?.type==="punct"&&tokens[i+2].value==="{";
      const isTypeStar=next.type==="ident"&&next.value==="type"&&tokens[i+2]?.type==="punct"&&tokens[i+2].value==="*";
      if(isStar||isBrace||isTypeBrace||isTypeStar){
        let j=i+1;
        let bDepth=0;
        while(j<tokens.length){
          const tok=tokens[j];
          if(tok.type==="punct"&&tok.value==="{")bDepth++;
          else if(tok.type==="punct"&&tok.value==="}"){
            if(bDepth>0){
              bDepth--;
              if(bDepth===0){
                if(tokens[j+1]?.type==="ident"&&tokens[j+1].value==="from"){
                  recordSpecifier(tokens[j+2]);
                  i=j+2;
                }
                break;
              }
            }else break;
          }else if(bDepth===0&&tok.type==="punct"&&tok.value===";")break;
          else if(bDepth===0&&tok.type==="ident"&&tok.value==="from"){
            recordSpecifier(tokens[j+1]);
            i=j+1;
            break;
          }
          j++;
        }
      }
      continue;
    }

    // `require(...)` and `require.resolve(...)`
    if(t.type==="ident"&&t.value==="require"&&!isDotLike(prev)&&
       !(prev?.type==="ident"&&(prev.value==="function"||prev.value==="class"))){
      const next=tokens[i+1];
      if(next?.type==="punct"&&next.value==="("){
        const arg=tokens[i+2];
        const after=tokens[i+3];
        if(isStringToken(arg)&&after?.type==="punct"&&(after.value===")"||after.value===",")){
          recordSpecifier(arg);
        }else{
          opaque=true;
        }
        continue;
      }
      if(next?.type==="punct"&&next.value==="."&&tokens[i+2]?.type==="ident"&&tokens[i+2].value==="resolve"&&
         tokens[i+3]?.type==="punct"&&tokens[i+3].value==="("){
        const arg=tokens[i+4];
        const after=tokens[i+5];
        if(isStringToken(arg)&&after?.type==="punct"&&(after.value===")"||after.value===",")){
          recordSpecifier(arg);
        }else{
          opaque=true;
        }
        continue;
      }
    }

    // `new URL(arg, import.meta.url)`
    if(t.type==="ident"&&t.value==="new"&&!isDotLike(prev)&&
       tokens[i+1]?.type==="ident"&&tokens[i+1].value==="URL"&&
       tokens[i+2]?.type==="punct"&&tokens[i+2].value==="("){
      // Find top-level comma separating arg1 and arg2
      let j=i+3;
      let pDepth=1,bDepth=0,brDepth=0;
      let commaIdx=-1;
      while(j<tokens.length&&pDepth>0){
        const tok=tokens[j];
        if(tok.type==="punct"){
          if(tok.value==="(")pDepth++;
          else if(tok.value===")")pDepth--;
          else if(tok.value==="{")bDepth++;
          else if(tok.value==="}")bDepth--;
          else if(tok.value==="[")brDepth++;
          else if(tok.value==="]")brDepth--;
          else if(tok.value===","&&pDepth===1&&bDepth===0&&brDepth===0){
            if(commaIdx===-1)commaIdx=j;
            else{commaIdx=-2;break;}
          }
        }
        j++;
      }
      const closeIdx=j-1;
      if(commaIdx>0&&closeIdx===commaIdx+6&&
         tokens[commaIdx+1]?.type==="ident"&&tokens[commaIdx+1].value==="import"&&
         tokens[commaIdx+2]?.type==="punct"&&tokens[commaIdx+2].value==="."&&
         tokens[commaIdx+3]?.type==="ident"&&tokens[commaIdx+3].value==="meta"&&
         tokens[commaIdx+4]?.type==="punct"&&tokens[commaIdx+4].value==="."&&
         tokens[commaIdx+5]?.type==="ident"&&tokens[commaIdx+5].value==="url"){
        if(commaIdx===i+4&&isStringToken(tokens[i+3])){
          if(tokens[i+3].value.startsWith("."))assets.add(tokens[i+3].value);
        }else if(!(commaIdx===i+4&&isStringToken(tokens[i+3]))){
          readers.add(nearestNamedFunction(braceStack));
        }
      }
    }
  }

  if(braceStack.length!==0)throw Error("Native module identity: invalid source "+name);
  return {imports:sorted(imports),assets:sorted(assets),packages:sorted(externals),opaque,readers:sorted(readers)};
}

export function nativeModuleClosure({root,entries,lock,resources=[],previous,provenanceReaders=[],derivedIndexes=[]}){
  const base=path.resolve(root),files=new Map(),scanned=new Set(),nodes=new Map(),
    packages=new Set(),opaqueImports=[],computedResources=[],opaqueResources=[];
  const known=new Map((previous?.schema==="gs-code/native-module-index-v2"&&Array.isArray(previous.nodes)?previous.nodes.filter(n=>n&&typeof n.name==="string"):[]).map(n=>[n.name,n]));
  let parsed=0,reused=0;
  const provenance=new Set(provenanceReaders.map(r=>r.module+":"+r.function));
  const metadata=new Set(derivedIndexes.map(name=>path.resolve(base,name)));
  const relative=file=>path.relative(base,file).split(path.sep).join("/");
  function include(file,asModule=false){
    file=path.resolve(file);
    const name=relative(file);
    if(name===".."||name.startsWith("../")||path.isAbsolute(name))throw Error("Native module identity: input outside source root");
    let bytes;
    if(!files.has(name)){bytes=readFileSync(file);files.set(name,digest(bytes));}
    if(!asModule||!script.test(file)||scanned.has(name))return;
    scanned.add(name);
    const prior=known.get(name);
    let node;
    if(prior?.digest===files.get(name)&&["imports","assets","packages","readers"].every(k=>Array.isArray(prior[k])&&prior[k].every(x=>typeof x==="string"))&&typeof prior.opaque==="boolean"){
      node=prior;reused++;
    }else{
      parsed++;
      const found=scanModuleSource((bytes??readFileSync(file)).toString("utf8"),name);
      node={name,digest:files.get(name),imports:found.imports,assets:found.assets,
        packages:found.packages,opaque:found.opaque,readers:found.readers};
    }
    nodes.set(name,node);
    if(node.opaque)opaqueImports.push(name);
    for(const reader of node.readers){
      computedResources.push(name+":"+reader);
      if(!provenance.has(name+":"+reader))opaqueResources.push(name+":"+reader);
    }
    for(const spec of node.packages)packages.add(spec);
    for(const spec of node.imports)include(path.resolve(path.dirname(file),spec),true);
    for(const spec of node.assets){
      const target=path.resolve(path.dirname(file),spec);
      if(statSync(target).isFile())include(target,script.test(target));
    }
  }
  for(const entry of entries)include(path.resolve(base,entry),true);
  for(const resource of resources)include(path.resolve(base,resource),script.test(resource));
  // A nonliteral module import cannot be resolved statically. Preserve
  // conservative invalidation for that source tree instead of guessing.
  if(opaqueImports.length||opaqueResources.length){
    function walk(dir){
      for(const e of readdirSync(dir,{withFileTypes:true})){
        const file=path.join(dir,e.name);
        if(e.isDirectory())walk(file);
        else if(e.isFile()&&source.test(e.name)&&!metadata.has(file))include(file);
      }
    }
    walk(base);
  }
  const dependencies=sorted(files.keys()).map(name=>[name,files.get(name)]),
    lockDigest=lock===undefined?undefined:(existsSync(lock)?digest(readFileSync(lock)):"none");
  return {identity:hashObject(["gs-code/native-module-closure-v1",dependencies,lockDigest,
      process.versions.node,process.versions.v8]),
    files:dependencies.map(([name])=>name),packages:sorted(packages),
    mode:opaqueImports.length||opaqueResources.length?"conservative-tree":"module-closure",
    opaqueImports:sorted(new Set(opaqueImports)),computedResources:sorted(new Set(computedResources)),
    opaqueResources:sorted(new Set(opaqueResources)),parsed,reused,
    index:{schema:"gs-code/native-module-index-v2",nodes:sorted(nodes.keys()).map(key=>nodes.get(key))}};
}
