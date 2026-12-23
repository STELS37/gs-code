// Zero-dependency native TypeScript/JavaScript static graph provider for GS Code.
// Produces the exact `gs-code/graph-v1` + `gs-code/flow-v1` schema (nodes, edges,
// effects, boundaries, diagnostics, interfaces, flow, fragments) with ZERO external
// npm packages (no `typescript` compiler dependency).
import fs from "node:fs";
import path from "node:path";
import {digest,hashObject} from "../snapshot.mjs";
import {createFlowBuilder,flowPortId} from "../flow-model.mjs";
import {interfaceFacts} from "../interfaces.mjs";
import {fragmentRecords} from "../fragment-snapshot.mjs";

const slash=p=>p.split(path.sep).join("/");
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const edgeKey=e=>JSON.stringify([e.from,e.kind,e.to]);

function stripJsonComments(src){
  let out="",i=0,inStr=false,quote="",esc=false;
  while(i<src.length){
    const ch=src[i],next=src[i+1];
    if(inStr){
      out+=ch;
      if(esc)esc=false;
      else if(ch==="\\")esc=true;
      else if(ch===quote)inStr=false;
      i++;continue;
    }
    if(ch==="\""||ch==="'"){inStr=true;quote=ch;out+=ch;i++;continue;}
    if(ch==="/"&&next==="/"){while(i<src.length&&src[i]!=="\n")i++;continue;}
    if(ch==="/"&&next==="*"){
      i+=2;
      while(i<src.length&&!(src[i]==="*"&&src[i+1]==="/"))i++;
      i+=2;continue;
    }
    out+=ch;i++;
  }
  return out.replace(/,\s*([}\]])/g,"$1");
}

function readTsConfig(configPath,seen=new Set()){
  const abs=path.resolve(configPath);
  if(seen.has(abs))return {compilerOptions:{},files:null,include:null,exclude:null,references:[]};
  seen.add(abs);
  const raw=fs.readFileSync(abs,"utf8");
  const json=JSON.parse(stripJsonComments(raw));
  let base={compilerOptions:{},files:null,include:null,exclude:null,references:[]};
  if(typeof json.extends==="string"){
    const basePath=path.resolve(path.dirname(abs),json.extends.endsWith(".json")?json.extends:json.extends+".json");
    if(fs.existsSync(basePath))base=readTsConfig(basePath,seen);
  }
  return {
    compilerOptions:{...base.compilerOptions,...(json.compilerOptions??{})},
    files:json.files??base.files,
    include:json.include??base.include,
    exclude:json.exclude??base.exclude,
    references:json.references??base.references??[]
  };
}

function globToRegex(pattern){
  let p=slash(pattern).replace(/^\.\//,"");
  if(!p.includes("*")&&!p.includes("?")&&!/\.(?:ts|tsx|mts|cts|js|mjs|cjs)$/.test(p)){
    p=p.replace(/\/+$/,"")+"/**/*";
  }
  let re="^";
  for(let i=0;i<p.length;i++){
    if(p[i]==="*"&&p[i+1]==="*"){
      if(p[i+2]==="/"){re+="(?:.*/)?";i+=2;}
      else{re+=".*";i++;}
    }else if(p[i]==="*")re+="[^/]*";
    else if(p[i]==="?")re+="[^/]";
    else re+=p[i].replace(/[.+^${}()|[\]\\]/g,"\\$&");
  }
  return new RegExp(re+"$");
}

const TS_EXT_RE=/\.(?:ts|tsx|mts|cts)$/;
const JS_EXT_RE=/\.(?:js|jsx|mjs|cjs)$/;
const DEFAULT_EXCLUDE=new Set(["node_modules",".git","dist","build","out",".next","coverage"]);

function discoverProjectFiles(root,cfg){
  const allowJs=Boolean(cfg.compilerOptions?.allowJs);
  const isDts=f=>f.endsWith(".d.ts")||f.endsWith(".d.mts")||f.endsWith(".d.cts");
  const extOk=f=>!isDts(f)&&(TS_EXT_RE.test(f)||(allowJs&&JS_EXT_RE.test(f)));
  const found=new Set();
  const externalDts=new Set();
  if(Array.isArray(cfg.files)){
    for(const f of cfg.files){
      const abs=path.resolve(root,f);
      if(fs.existsSync(abs)&&fs.statSync(abs).isFile()){
        if(isDts(abs))externalDts.add(abs);
        else found.add(abs);
      }
    }
  }
  const hasExplicitFiles=Array.isArray(cfg.files)&&!Array.isArray(cfg.include);
  if(!hasExplicitFiles){
    const incRes=Array.isArray(cfg.include)?cfg.include.map(globToRegex):[/.*/];
    const excRes=Array.isArray(cfg.exclude)?cfg.exclude.map(globToRegex):[];
    const walk=dir=>{
      let entries;
      try{entries=fs.readdirSync(dir,{withFileTypes:true});}catch{return;}
      for(const e of entries){
        if(DEFAULT_EXCLUDE.has(e.name))continue;
        const full=path.join(dir,e.name);
        const rel=slash(path.relative(root,full));
        if(excRes.some(r=>r.test(rel)))continue;
        if(e.isDirectory())walk(full);
        else if(e.isFile()&&incRes.some(r=>r.test(rel))){
          if(isDts(e.name))externalDts.add(full);
          else if(extOk(e.name))found.add(full);
        }
      }
    };
    walk(root);
  }
  return {sources:[...found].sort(cmp),externalDts:[...externalDts].sort(cmp)};
}

function buildLineStarts(text){
  const starts=[0];
  for(let i=0;i<text.length;i++){
    if(text.charCodeAt(i)===10)starts.push(i+1);
  }
  return starts;
}

function posToLineCol(starts,pos){
  let lo=0,hi=starts.length-1;
  while(lo<=hi){
    const mid=(lo+hi)>>1;
    if(starts[mid]<=pos)lo=mid+1;
    else hi=mid-1;
  }
  const line=Math.max(0,hi);
  return {line:line+1,column:pos-starts[line]+1};
}

// Lightweight zero-dep TS/JS tokenizer preserving exact UTF-16 offsets.
function tokenize(src){
  const toks=[];
  let i=0,n=src.length;
  const isIdStart=c=>(c>=65&&c<=90)||(c>=97&&c<=122)||c===95||c===36;
  const isIdPart=c=>isIdStart(c)||(c>=48&&c<=57);
  while(i<n){
    const c=src.charCodeAt(i);
    if(c===32||c===9||c===10||c===13){i++;continue;}
    if(c===47&&src.charCodeAt(i+1)===47){i+=2;while(i<n&&src.charCodeAt(i)!==10)i++;continue;}
    if(c===47&&src.charCodeAt(i+1)===42){i+=2;while(i+1<n&&!(src.charCodeAt(i)===42&&src.charCodeAt(i+1)===47))i++;i+=2;continue;}
    const start=i;
    if(c===34||c===39||c===96){
      const q=c;i++;
      let val="";
      while(i<n){
        const ch=src.charCodeAt(i);
        if(ch===92){if(i+1<n)val+=src[i+1];i+=2;continue;}
        if(ch===q){i++;break;}
        val+=src[i++];
      }
      toks.push({type:"string",value:val,raw:src.slice(start,i),start,end:i});
      continue;
    }
    if((c>=48&&c<=57)||(c===46&&src.charCodeAt(i+1)>=48&&src.charCodeAt(i+1)<=57)){
      i++;
      while(i<n&&(isIdPart(src.charCodeAt(i))||src.charCodeAt(i)===46))i++;
      toks.push({type:"number",value:src.slice(start,i),start,end:i});
      continue;
    }
    if(isIdStart(c)){
      i++;
      while(i<n&&isIdPart(src.charCodeAt(i)))i++;
      toks.push({type:"id",value:src.slice(start,i),start,end:i});
      continue;
    }
    const three=src.slice(i,i+3);
    if(three==="==="||three==="!=="||three==="..."||three===">>>"||three==="??="||three==="&&="||three==="||="||three==="<<="||three===">>="||three==="**="){
      toks.push({type:"punct",value:three,start,end:i+3});i+=3;continue;
    }
    const two=src.slice(i,i+2);
    if(two==="=>"||two==="=="||two==="!="||two==="<="||two===">="||two==="&&"||two==="||"||two==="??"||two==="++"||two==="--"||two==="+="||two==="-="||two==="*="||two==="/="||two==="%="||two==="|="||two==="&="||two==="^="||two==="<<"||two===">>"||two==="**"||two==="?."){
      toks.push({type:"punct",value:two,start,end:i+2});i+=2;continue;
    }
    toks.push({type:"punct",value:src[i],start,end:i+1});i++;
  }
  return toks;
}

const ASSIGN_OPS=new Set(["=","+=","-=","*=","/=","%=","|=","&=","^=","<<=",">>=","??=","&&=","||=","**="]);
const HTTP_METHODS=new Set(["GET","HEAD","POST","PUT","PATCH","DELETE","OPTIONS","TRACE","CONNECT"]);

function resolveImportSpecifier(fromRel,spec,sourceFileSet){
  if(!spec.startsWith("."))return null;
  const baseDir=path.posix.dirname(fromRel);
  const joined=path.posix.normalize(path.posix.join(baseDir,spec));
  const candidates=[];
  if(/\.(?:js|mjs|cjs)$/.test(joined)){
    const stem=joined.replace(/\.(?:js|mjs|cjs)$/,"");
    candidates.push(stem+".ts",stem+".tsx",stem+".mts",stem+".cts",joined);
  }else if(/\.(?:ts|tsx|mts|cts)$/.test(joined)){
    candidates.push(joined);
  }else{
    candidates.push(
      joined+".ts",joined+".tsx",joined+".mts",joined+".cts",
      joined+"/index.ts",joined+"/index.tsx",joined+"/index.mts",joined+"/index.cts",
      joined+".js",joined+".mjs",joined+"/index.js"
    );
  }
  for(const c of candidates)if(sourceFileSet.has(c))return c;
  return null;
}

function findMatching(toks,idx,openCh,closeCh){
  let depth=0;
  for(let i=idx;i<toks.length;i++){
    if(toks[i].value===openCh)depth++;
    else if(toks[i].value===closeCh){depth--;if(depth===0)return i;}
  }
  return toks.length-1;
}

export function analyzeZeroTypeScript(configPath,options={},context={}){
  const config=path.resolve(configPath);
  const root=path.dirname(config);
  const rel=p=>slash(path.relative(root,p));
  const cfg=readTsConfig(config);
  const {sources:absFiles,externalDts}=discoverProjectFiles(root,cfg);

  const fileInfos=absFiles.map(absFile=>{
    const relPath=rel(absFile);
    const text=fs.readFileSync(absFile,"utf8");
    return {
      absFile,
      relPath,
      fileId:"file:"+relPath,
      text,
      hash:digest(text),
      lineStarts:buildLineStarts(text),
      toks:tokenize(text)
    };
  });
  const externalInputs=externalDts.map(absFile=>({
    file:rel(absFile),
    kind:"external",
    hash:digest(fs.readFileSync(absFile,"utf8"))
  }));

  const sourceFileSet=new Set(fileInfos.map(f=>f.relPath));
  const fileExports=new Map(); // relPath -> Map(exportName -> declId)
  const fileFragments=new Map(); // relPath -> {nodes, edges, effects, boundaries, declarations, flow}
  const objectProps=new Map(); // varDeclId -> Map(propName -> propDeclId)
  const diagnostics=[];
  const allFlowPorts=[];
  const allFlowEdges=[];
  const allFlowGaps=[];
  const httpCalls=[];

  const locOf=(info,start,end)=>{
    const s=posToLineCol(info.lineStarts,start);
    const e=posToLineCol(info.lineStarts,end);
    return {file:info.relPath,start,end,line:s.line,column:s.column,endLine:e.line,endColumn:e.column};
  };

  // Pass 1: Discover top-level declarations and exports per file.
  for(const info of fileInfos){
    const nodes=new Map();
    const edges=new Map();
    const effects=new Map();
    const boundaries=new Map();
    const declarations=[];
    const ordinals=new Map();
    const localDecls=new Map(); // name -> {id, kind, start, end, bodyStart, bodyEnd, params}
    const exportsMap=new Map();
    const importsList=[]; // {spec, specTok, names:[{imported, local}], targetRel}

    const finish=posToLineCol(info.lineStarts,info.text.length);
    nodes.set(info.fileId,{
      id:info.fileId,kind:"SourceFile",category:"file",name:info.relPath,file:info.relPath,
      start:0,end:info.text.length,line:1,column:1,endLine:finish.line,endColumn:finish.column,
      contentHash:info.hash
    });

    const addEdge=(from,to,kind,at)=>{
      if(!from||!to||(from===to&&kind!=="calls"))return;
      const key=edgeKey({from,to,kind});
      if(!edges.has(key))edges.set(key,{from,to,kind,certainty:"static-observation",evidence:[]});
      if(at){
        const ev=edges.get(key).evidence;
        if(!ev.some(e=>e.file===at.file&&e.start===at.start))ev.push(at);
      }
    };

    const registerDecl=(owner,kind,category,name,start,end,extra={})=>{
      const key=JSON.stringify([owner,kind,name]);
      const ordinal=ordinals.get(key)??0;
      ordinals.set(key,ordinal+1);
      const id="decl:"+digest(JSON.stringify([owner,kind,name,ordinal]));
      const at=locOf(info,start,end);
      nodes.set(id,{id,owner,kind,category,name,ordinal,...at,contentHash:digest(info.text.slice(start,end))});
      addEdge(owner,id,"contains",at);
      declarations.push({id,owner,kind,category,name,start,end,...extra});
      if(!localDecls.has(name))localDecls.set(name,{id,kind,start,end,...extra});
      return id;
    };

    const toks=info.toks;
    let depth=0;
    for(let i=0;i<toks.length;i++){
      const t=toks[i];
      if(t.value==="{"){depth++;continue;}
      if(t.value==="}"){depth=Math.max(0,depth-1);continue;}
      if(depth!==0)continue;

      const isExported=t.type==="id"&&t.value==="export";
      let j=i;
      if(isExported){
        j++;
        if(toks[j]?.value==="default")j++;
      }

      // import ... from "spec"
      if(t.type==="id"&&t.value==="import"){
        const names=[];
        let k=i+1;
        if(toks[k]?.value==="type")k++;
        if(toks[k]?.value==="{"){
          k++;
          while(k<toks.length&&toks[k].value!=="}"){
            if(toks[k].value==="type"){k++;continue;}
            if(toks[k].type==="id"){
              const imp=toks[k].value;let locName=imp;k++;
              if(toks[k]?.value==="as"&&toks[k+1]?.type==="id"){locName=toks[k+1].value;k+=2;}
              names.push({imported:imp,local:locName});
            }
            if(toks[k]?.value===",")k++;else break;
          }
        }else if(toks[k]?.type==="id"&&toks[k].value!=="from"){
          names.push({imported:"default",local:toks[k].value});
        }
        while(k<toks.length&&toks[k].value!=="from"&&toks[k].value!==";")k++;
        if(toks[k]?.value==="from"&&toks[k+1]?.type==="string"){
          const specTok=toks[k+1];
          const targetRel=resolveImportSpecifier(info.relPath,specTok.value,sourceFileSet);
          importsList.push({spec:specTok.value,specTok,names,targetRel});
        }
        continue;
      }

      // export ... from "spec"
      if(isExported&&(toks[j]?.value==="{"||toks[j]?.value==="*")){
        let k=j;
        while(k<toks.length&&toks[k].value!=="from"&&toks[k].value!==";")k++;
        if(toks[k]?.value==="from"&&toks[k+1]?.type==="string"){
          const specTok=toks[k+1];
          const targetRel=resolveImportSpecifier(info.relPath,specTok.value,sourceFileSet);
          importsList.push({spec:specTok.value,specTok,names:[],targetRel});
        }
        continue;
      }

      // [export] [async] function name(...) { ... }
      let fj=j;
      if(toks[fj]?.value==="async")fj++;
      if(toks[fj]?.type==="id"&&toks[fj].value==="function"&&toks[fj+1]?.type==="id"){
        const name=toks[fj+1].value;
        const start=toks[i].start;
        let k=fj+2;
        if(toks[k]?.value==="<")k=findMatching(toks,k,"<",">")+1;
        const params=[];
        if(toks[k]?.value==="("){
          const pEnd=findMatching(toks,k,"(",")");
          for(let p=k+1;p<pEnd;p++){
            if(toks[p].type==="id"&&(p===k+1||toks[p-1].value===","||toks[p-1].value==="...")){
              params.push({name:toks[p].value,tok:toks[p]});
            }
          }
          k=pEnd+1;
        }
        while(k<toks.length&&toks[k].value!=="{"&&toks[k].value!==";")k++;
        let endIdx=k;
        let bodyStart=null,bodyEnd=null;
        if(toks[k]?.value==="{"){
          endIdx=findMatching(toks,k,"{","}");
          bodyStart=k;bodyEnd=endIdx;
        }
        const id=registerDecl(info.fileId,"FunctionDeclaration","function",name,start,toks[endIdx].end,{bodyStart,bodyEnd,params});
        if(isExported)exportsMap.set(name,id);
        i=endIdx;
        continue;
      }

      // [export] class Name { ... }
      if(toks[j]?.type==="id"&&toks[j].value==="class"&&toks[j+1]?.type==="id"){
        const name=toks[j+1].value;
        let k=j+2;
        while(k<toks.length&&toks[k].value!=="{")k++;
        const endIdx=toks[k]?.value==="{"?findMatching(toks,k,"{","}"):k;
        const id=registerDecl(info.fileId,"ClassDeclaration","type",name,toks[i].start,toks[endIdx].end,{bodyStart:k,bodyEnd:endIdx});
        if(isExported)exportsMap.set(name,id);
        i=endIdx;
        continue;
      }

      // [export] interface / type / enum Name
      if(toks[j]?.type==="id"&&(toks[j].value==="interface"||toks[j].value==="type"||toks[j].value==="enum")&&toks[j+1]?.type==="id"){
        const kw=toks[j].value;
        const name=toks[j+1].value;
        const kind=kw==="interface"?"InterfaceDeclaration":kw==="type"?"TypeAliasDeclaration":"EnumDeclaration";
        let k=j+2;
        if(kw==="type"){
          let b=0,p=0;
          while(k<toks.length){
            if(toks[k].value==="{")b++;
            else if(toks[k].value==="}")b=Math.max(0,b-1);
            else if(toks[k].value==="(")p++;
            else if(toks[k].value===")")p=Math.max(0,p-1);
            else if(toks[k].value===";"&&b===0&&p===0)break;
            k++;
          }
        }else{
          while(k<toks.length&&toks[k].value!=="{")k++;
          if(toks[k]?.value==="{")k=findMatching(toks,k,"{","}");
        }
        const endIdx=Math.min(k,toks.length-1);
        const id=registerDecl(info.fileId,kind,"type",name,toks[i].start,toks[endIdx].end);
        if(isExported)exportsMap.set(name,id);
        i=endIdx;
        continue;
      }

      // [export] const/let/var name = ...
      if(toks[j]?.type==="id"&&(toks[j].value==="const"||toks[j].value==="let"||toks[j].value==="var")&&toks[j+1]?.type==="id"){
        const name=toks[j+1].value;
        let k=j+2;
        let declaredType=null,eqIdx=-1;
        let b=0,p=0,br=0,isArrow=false,arrowBodyStart=null,arrowBodyEnd=null;
        const params=[];
        if(toks[k]?.value===":"&&toks[k+1]?.type==="id"){declaredType=toks[k+1].value;}
        while(k<toks.length){
          const v=toks[k].value;
          if(v==="="&&eqIdx===-1&&b===0&&p===0&&br===0){eqIdx=k;}
          if(v==="=>"&&b===0&&p===0&&br===0){
            isArrow=true;
            if(toks[k+1]?.value==="{"){
              arrowBodyStart=k+1;
              arrowBodyEnd=findMatching(toks,k+1,"{","}");
              k=arrowBodyEnd;
              break;
            }
          }
          if(v==="{")b++;
          else if(v==="}"){if(b===0)break;b--;}
          else if(v==="(")p++;
          else if(v===")")p=Math.max(0,p-1);
          else if(v==="[")br++;
          else if(v==="]")br=Math.max(0,br-1);
          else if(v===";"&&b===0&&p===0&&br===0)break;
          k++;
        }
        const endIdx=Math.min(k,toks.length-1);
        const id=registerDecl(info.fileId,"VariableDeclaration","state",name,toks[i].start,toks[endIdx].end,
          isArrow?{bodyStart:arrowBodyStart,bodyEnd:arrowBodyEnd,params}:{});
        if(isExported)exportsMap.set(name,id);
        // Check scalar literal type annotation mismatch (e.g. `const wrong: number = 'x'`)
        if(declaredType&&eqIdx!==-1&&eqIdx+1<=endIdx){
          const rhs=toks[eqIdx+1];
          const isSingleRhs=(eqIdx+1===endIdx||(eqIdx+2===endIdx&&toks[endIdx].value===";"));
          if(isSingleRhs&&rhs){
            let rhsType=null;
            if(rhs.type==="string")rhsType="string";
            else if(rhs.type==="number")rhsType=rhs.value.endsWith("n")?"bigint":"number";
            else if(rhs.type==="id"&&(rhs.value==="true"||rhs.value==="false"))rhsType="boolean";
            if(rhsType&&["number","string","boolean","bigint"].includes(declaredType)&&rhsType!==declaredType){
              diagnostics.push({
                category:"Error",code:2322,
                message:`Type '${rhsType}' is not assignable to type '${declaredType}'.`,
                ...locOf(info,toks[j+1].start,rhs.end)
              });
            }
          }
        }
        // Record top-level object literal properties as child PropertyAssignment nodes
        if(eqIdx!==-1&&toks[eqIdx+1]?.value==="{"){
          const objEnd=findMatching(toks,eqIdx+1,"{","}");
          const propsMap=new Map();
          let pb=0,pp=0,pbr=0;
          for(let m=eqIdx+2;m<objEnd;m++){
            const mv=toks[m].value;
            if(pb===0&&pp===0&&pbr===0&&toks[m].type==="id"&&toks[m+1]?.value===":"){
              const pname=toks[m].value;
              let pe=m+2;
              let sb=0,sp=0,sbr=0;
              while(pe<objEnd){
                const sv=toks[pe].value;
                if(sv==="{")sb++;else if(sv==="}")sb=Math.max(0,sb-1);
                else if(sv==="(")sp++;else if(sv===")")sp=Math.max(0,sp-1);
                else if(sv==="[")sbr++;else if(sv==="]")sbr=Math.max(0,sbr-1);
                else if(sv===","&&sb===0&&sp===0&&sbr===0)break;
                pe++;
              }
              const propId=registerDecl(id,"PropertyAssignment","state",pname,toks[m].start,toks[Math.max(m,pe-1)].end);
              propsMap.set(pname,propId);
              m=pe;
              continue;
            }
            if(mv==="{")pb++;else if(mv==="}")pb=Math.max(0,pb-1);
            else if(mv==="(")pp++;else if(mv===")")pp=Math.max(0,pp-1);
            else if(mv==="[")pbr++;else if(mv==="]")pbr=Math.max(0,pbr-1);
          }
          if(propsMap.size)objectProps.set(id,propsMap);
        }
        i=endIdx;
        continue;
      }
    }

    fileExports.set(info.relPath,exportsMap);
    fileFragments.set(info.relPath,{info,nodes,edges,effects,boundaries,declarations,localDecls,importsList});
  }

  // Pass 2: Resolve cross-file imports, calls, references, effects, HTTP fetch, and flow ports.
  for(const info of fileInfos){
    const frag=fileFragments.get(info.relPath);
    const {nodes,edges,effects,boundaries,declarations,localDecls,importsList}=frag;
    const importedSymbols=new Map(); // localName -> targetDeclId

    const addEdge=(from,to,kind,at)=>{
      if(!from||!to||(from===to&&kind!=="calls"))return;
      const key=edgeKey({from,to,kind});
      if(!edges.has(key))edges.set(key,{from,to,kind,certainty:"static-observation",evidence:[]});
      if(at){
        const ev=edges.get(key).evidence;
        if(!ev.some(e=>e.file===at.file&&e.start===at.start))ev.push(at);
      }
    };
    const addEffect=(owner,tok,kind,detail)=>{
      const e={owner,kind,detail,...locOf(info,tok.start,tok.end)};
      effects.set(JSON.stringify(e),e);
    };
    const addBoundary=(owner,tok,kind,detail)=>{
      const b={owner,kind,detail,...locOf(info,tok.start,tok.end)};
      boundaries.set(JSON.stringify(b),b);
    };

    for(const imp of importsList){
      const at=locOf(info,imp.specTok.start,imp.specTok.end);
      if(imp.targetRel){
        addEdge(info.fileId,"file:"+imp.targetRel,"imports",at);
        const targetExports=fileExports.get(imp.targetRel);
        if(targetExports){
          for(const {imported,local} of imp.names){
            const tid=targetExports.get(imported);
            if(tid)importedSymbols.set(local,tid);
          }
        }
      }else{
        addBoundary(info.fileId,imp.specTok,"external","module");
      }
    }

    const resolveName=name=>localDecls.get(name)?.id??importedSymbols.get(name)??null;
    const toks=info.toks;

    const STATIC_GLOBALS=new Set(["Math","Object","Array","Number","String","JSON","console","Promise","Set","Map","BigInt","Buffer","Error","Date","RegExp","Symbol","Reflect","URL","process","fs","path","Intl","WeakMap","WeakSet","Uint8Array","DataView","ArrayBuffer"]);
    const scanRange=(owner,startIdx,endIdx)=>{
      for(let i=startIdx;i<=endIdx&&i<toks.length;i++){
        const t=toks[i];
        if(t.type==="id"&&t.value==="await"){addEffect(owner,t,"await","await expression");continue;}
        if(t.type==="id"&&t.value==="throw"){addEffect(owner,t,"throw","throw statement");continue;}
        if(t.type==="id"&&t.value==="delete"){
          addEffect(owner,t,"delete","delete expression");
          addBoundary(owner,t,"state","property deletion / aliasing not modeled");
          continue;
        }
        if(t.type==="id"&&t.value==="new"){
          addEffect(owner,t,"construct","new expression");
          if(toks[i+1]?.type==="id"){
            const tid=resolveName(toks[i+1].value);
            if(tid)addEdge(owner,tid,"calls",locOf(info,t.start,toks[i+1].end));
          }
          continue;
        }
        if(t.type==="punct"&&ASSIGN_OPS.has(t.value)){
          addEffect(owner,t,"write",t.value);
          if(toks[i-1]?.type==="id"){
            if(toks[i-2]?.value==="."&&toks[i-3]?.type==="id"){
              const objId=resolveName(toks[i-3].value);
              const propId=objId?objectProps.get(objId)?.get(toks[i-1].value):null;
              if(propId){
                addEdge(owner,propId,"writes",locOf(info,toks[i-3].start,toks[i-1].end));
              }else if(objId){
                addEdge(owner,objId,"writes",locOf(info,toks[i-3].start,toks[i-1].end));
              }else{
                addBoundary(owner,t,"state","indirect property write");
              }
            }else{
              const tid=resolveName(toks[i-1].value);
              if(tid)addEdge(owner,tid,"writes",locOf(info,toks[i-1].start,toks[i-1].end));
            }
          }
          continue;
        }
        if(t.type==="punct"&&(t.value==="++"||t.value==="--")){
          addEffect(owner,t,"write","increment/decrement");
          if(toks[i-1]?.type==="id"){
            if(toks[i-2]?.value==="."&&toks[i-3]?.type==="id"){
              const objId=resolveName(toks[i-3].value);
              const propId=objId?objectProps.get(objId)?.get(toks[i-1].value):null;
              if(propId)addEdge(owner,propId,"writes",locOf(info,toks[i-3].start,toks[i-1].end));
              else if(objId)addEdge(owner,objId,"writes",locOf(info,toks[i-3].start,toks[i-1].end));
              else addBoundary(owner,t,"state","indirect property mutation");
            }else{
              const tid=resolveName(toks[i-1].value);
              if(tid)addEdge(owner,tid,"writes",locOf(info,toks[i-1].start,toks[i-1].end));
            }
          }
          continue;
        }
        // Dynamic method dispatch: obj.method(...)
        if(t.value==="."&&toks[i+1]?.type==="id"&&toks[i+2]?.value==="("){
          const recv=toks[i-1];
          if(!(recv?.type==="id"&&STATIC_GLOBALS.has(recv.value))){
            addBoundary(owner,toks[i+1],"dispatch","dynamic method dispatch");
          }
          continue;
        }
        // Property read on module-level object: state.balance
        if(t.value==="."&&toks[i+1]?.type==="id"&&toks[i-1]?.type==="id"){
          const objId=resolveName(toks[i-1].value);
          const propId=objId?objectProps.get(objId)?.get(toks[i+1].value):null;
          if(propId&&propId!==owner)addEdge(owner,propId,"references",locOf(info,toks[i-1].start,toks[i+1].end));
          continue;
        }
        // Call expression: id(...)
        if(t.type==="id"&&toks[i+1]?.value==="("&&toks[i-1]?.value!=="function"&&toks[i-1]?.value!=="."){
          if(t.value==="fetch"&&toks[i+2]?.type==="string"){
            let method="GET";
            const callEnd=findMatching(toks,i+1,"(",")");
            for(let k=i+2;k<callEnd;k++){
              if(toks[k].type==="id"&&toks[k].value==="method"&&toks[k+1]?.value===":"&&toks[k+2]?.type==="string"){
                const m=toks[k+2].value.toUpperCase();
                if(HTTP_METHODS.has(m))method=m;
              }
            }
            httpCalls.push({
              owner,
              method,
              url:toks[i+2].value,
              at:locOf(info,t.start,toks[callEnd].end)
            });
          }
          const tid=resolveName(t.value);
          if(tid)addEdge(owner,tid,"calls",locOf(info,t.start,toks[i+1].end));
          continue;
        }
        // Identifier reference
        if(t.type==="id"&&toks[i-1]?.value!=="."){
          const tid=resolveName(t.value);
          if(tid&&tid!==owner)addEdge(owner,tid,"references",locOf(info,t.start,t.end));
        }
      }
    };

    const flowBuilder=createFlowBuilder();
    for(const decl of declarations){
      if(decl.kind==="FunctionDeclaration"||decl.kind==="VariableDeclaration"){
        if(decl.params?.length){
          for(let pi=0;pi<decl.params.length;pi++){
            const p=decl.params[pi];
            flowBuilder.port(decl.id,"parameter",p.name,pi,locOf(info,p.tok.start,p.tok.end));
          }
        }
        if(decl.kind==="FunctionDeclaration"){
          flowBuilder.port(decl.id,"return","return","return",locOf(info,decl.start,decl.end));
        }
        if(decl.kind==="VariableDeclaration"){
          flowBuilder.port(decl.id,"storage",decl.name,"storage",locOf(info,decl.start,decl.end));
        }
        if(decl.bodyStart!==null&&decl.bodyEnd!==null){
          scanRange(decl.id,decl.bodyStart,decl.bodyEnd);
        }
      }
    }
    const flowBuilt=flowBuilder.finish();
    frag.flow=flowBuilt;
    allFlowPorts.push(...flowBuilt.ports);
    allFlowEdges.push(...flowBuilt.edges);
    allFlowGaps.push(...flowBuilt.boundaries);
  }

  const allNodes=[];
  const allEdges=[];
  const allEffects=[];
  const allBoundaries=[];
  for(const info of fileInfos){
    const f=fileFragments.get(info.relPath);
    f.nodesList=[...f.nodes.keys()].sort(cmp).map(k=>f.nodes.get(k));
    f.edgesList=[...f.edges.keys()].sort(cmp).map(k=>f.edges.get(k));
    f.effectsList=[...f.effects.keys()].sort(cmp).map(k=>f.effects.get(k));
    f.boundariesList=[...f.boundaries.keys()].sort(cmp).map(k=>f.boundaries.get(k));
    allNodes.push(...f.nodesList);
    allEdges.push(...f.edgesList);
    allEffects.push(...f.effectsList);
    allBoundaries.push(...f.boundariesList);
  }

  const inputs=[...fileInfos.map(f=>({file:f.relPath,kind:"source",hash:f.hash})),...externalInputs].sort((a,b)=>cmp(a.file,b.file)||cmp(a.kind,b.kind));
  const configHash=hashObject({options:cfg.compilerOptions??{},references:cfg.references??[]});
  const interfaces=interfaceFacts(httpCalls.map(c=>({
    protocol:"http",role:"consume",owner:c.owner,method:c.method,address:c.url,certainty:"candidate",detail:"fetch HTTP call",...c.at
  })));
  const flow={schema:"gs-code/flow-v1",ports:allFlowPorts.sort((a,b)=>cmp(a.id,b.id)),edges:allFlowEdges.sort((a,b)=>cmp(edgeKey(a),edgeKey(b))),boundaries:allFlowGaps.sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b)))};

  const common={
    schema:"gs-code/graph-v1",
    compiler:"typescript-zero-dep-v1",
    configHash,
    inputs,
    diagnostics,
    interfaces,
    ...(context.fragmentMode?{fragmentOrder:fileInfos.map(f=>f.relPath)}:{}),
    ...(context.captureSources?{sourceTexts:Object.fromEntries(fileInfos.map(f=>[f.relPath,f.text]))}:{})
  };

  if(context.fragmentMode==="directory"){
    return {
      ...common,
      flow:{schema:"gs-code/flow-v1"},
      fragments:fileInfos.map(info=>{
        const f=fileFragments.get(info.relPath);
        return {
          file:info.relPath,
          records:fragmentRecords({
            nodes:f.nodesList,
            edges:f.edgesList,
            effects:f.effectsList,
            boundaries:f.boundariesList,
            flow:f.flow
          })
        };
      })
    };
  }

  return {
    ...common,
    nodes:allNodes.sort((a,b)=>cmp(a.id,b.id)),
    edges:allEdges.sort((a,b)=>cmp(edgeKey(a),edgeKey(b))),
    effects:allEffects.sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b))),
    boundaries:allBoundaries.sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b))),
    flow
  };
}

export const typescriptZeroProvider={
  descriptor:{
    id:"typescript",
    version:"4-zero",
    title:"GS Zero-Dependency TypeScript Analyzer",
    tool:"GS Zero-Dependency TypeScript Frontend",
    capabilities:[
      {id:"source-graph",status:"experimental",description:"Zero-dependency lexical declarations, source spans and identities."},
      {id:"imports",status:"experimental",description:"Resolved relative import and export dependencies."},
      {id:"calls",status:"partial",description:"Static lexical call and construction resolution."},
      {id:"effects",status:"partial",description:"Syntactic state writes, await, throw, construction and deletion."},
      {id:"value-flow",status:"partial",description:"Parameter, storage and return ports."},
      {id:"http-client",status:"partial",description:"Platform fetch calls with literal HTTP addresses and methods."}
    ],
    limitations:["Zero-dependency lexical/structural analysis without external TypeScript type checker."]
  },
  analyze:analyzeZeroTypeScript
};
