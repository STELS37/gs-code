// Canonical local module dependency identity. The graph is derived from
// the actual host syntax, not an independently maintained source manifest.
// Runtime data passed to a function belongs to that function's input key.
import {readFileSync,readdirSync,statSync} from "node:fs";
import {createRequire,isBuiltin} from "node:module";
import path from "node:path";
import {hashObject,digest} from "./snapshot.mjs";

const require=createRequire(import.meta.url);
const script=/\.(?:mjs|cjs|js|mts|cts|ts)$/;
const source=/\.(?:mjs|cjs|js|mts|cts|ts|gs|py|json|wasm|c|h)$/;
const sorted=values=>[...values].sort();

export function nativeModuleClosure({root,entries,lock,resources=[],previous,provenanceReaders=[],derivedIndexes=[]}){
  let ts;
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
      ts??=require("typescript");
      parsed++;
      const ast=ts.createSourceFile(name,(bytes??readFileSync(file)).toString("utf8"),ts.ScriptTarget.Latest,true,
        /\.(?:mts|cts|ts)$/.test(file)?ts.ScriptKind.TS:ts.ScriptKind.JS);
      if(ast.parseDiagnostics.length)throw Error("Native module identity: invalid source "+name);
      const imports=new Set(),assets=new Set(),externals=new Set(),readers=new Set();
      let opaque=false;
      function specifier(value){
        if(!value||!ts.isStringLiteralLike(value)){opaque=true;return;}
        const spec=value.text;
        if(spec.startsWith(".")){imports.add(spec);return;}
        if(isBuiltin(spec))return;
        if(spec.startsWith("/")||spec.startsWith("file:")||spec.startsWith("#")){opaque=true;return;}
        externals.add(spec);
      }
      function visit(n){
        if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n)){
          if(n.moduleSpecifier)specifier(n.moduleSpecifier);
        }else if(ts.isCallExpression(n)){
          const expr=n.expression;
          if(expr.kind===ts.SyntaxKind.ImportKeyword||
            ts.isIdentifier(expr)&&expr.text==="require"||
            ts.isPropertyAccessExpression(expr)&&ts.isIdentifier(expr.expression)&&expr.expression.text==="require"&&expr.name.text==="resolve")
            specifier(n.arguments[0]);
        }else if(ts.isNewExpression(n)&&ts.isIdentifier(n.expression)&&n.expression.text==="URL"&&
          n.arguments?.length===2&&n.arguments[1].getText(ast)==="import.meta.url"){
          const value=n.arguments[0];
          if(ts.isStringLiteralLike(value)&&value.text.startsWith("."))assets.add(value.text);
          else if(!ts.isStringLiteralLike(value)){
            let parent=n.parent;
            while(parent&&!(ts.isFunctionLike(parent)&&parent.name))parent=parent.parent;
            // Nested callbacks inherit the nearest named provenance
            // computation. Unknown readers conservatively expand scope.
            readers.add(parent?.name?.getText(ast)??"<anonymous>");
          }
        }
        ts.forEachChild(n,visit);
      }
      visit(ast);
      node={name,digest:files.get(name),imports:sorted(imports),assets:sorted(assets),
        packages:sorted(externals),opaque,readers:sorted(readers)};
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
    lockDigest=lock===undefined?undefined:digest(readFileSync(lock));
  return {identity:hashObject(["gs-code/native-module-closure-v1",dependencies,lockDigest,
      process.versions.node,process.versions.v8]),
    files:dependencies.map(([name])=>name),packages:sorted(packages),
    mode:opaqueImports.length||opaqueResources.length?"conservative-tree":"module-closure",
    opaqueImports:sorted(new Set(opaqueImports)),computedResources:sorted(new Set(computedResources)),
    opaqueResources:sorted(new Set(opaqueResources)),parsed,reused,
    index:{schema:"gs-code/native-module-index-v2",nodes:sorted(nodes.keys()).map(key=>nodes.get(key))}};
}
