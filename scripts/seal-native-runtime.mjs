// Reproducible transition-runtime packaging using the existing Git object
// store. This never changes the source index, working files or branches.
// The tree is content-addressed; only a verified tree needs a local ref.
import {readFileSync,readdirSync,lstatSync,realpathSync,existsSync} from "node:fs";
import {resolve,dirname,relative,join,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {isBuiltin,createRequire} from "node:module";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";


const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const order=(a,b)=>a<b?-1:a>b?1:0;
const git=(args,input)=>execFileSync("git",["-C",root,...args],{input,maxBuffer:64*1024*1024});
const blob=bytes=>git(["hash-object","-w","--stdin"],bytes).toString().trim();
const within=(parent,path)=>path===parent||path.startsWith(parent+sep);
function regular(path){
  const st=lstatSync(path);
  if(!st.isFile()||st.isSymbolicLink())throw Error("Nonregular release source "+path);
  return readFileSync(path);
}
function filesOf(directory){
  const found=[];
  for(const e of readdirSync(directory,{withFileTypes:true})){
    const p=join(directory,e.name);
    if(e.isDirectory())found.push(...filesOf(p));
    else if(e.isFile())found.push(p);
    else throw Error("Nonregular package member "+p);
  }
  return found.sort(order);
}
function packageRoot(name,from){
  const require=createRequire(from);
  let dir=dirname(require.resolve(name));
  while(true){
    const p=join(dir,"package.json");
    if(existsSync(p)){
      const metadata=JSON.parse(regular(p));
      if(metadata.name===name)return {dir:realpathSync(dir),metadata};
    }
    const parent=dirname(dir);
    if(parent===dir)throw Error("Package identity missing "+name);
    dir=parent;
  }
}
function externalClosure(base,names){
  const result=new Map(),modules=realpathSync(join(base,"node_modules"));
  function visit(name,from){
    const {dir,metadata}=packageRoot(name,from);
    if(!within(modules,dir))throw Error("External dependency outside canonical installation "+name);
    const location="node_modules/"+relative(modules,dir).split(sep).join("/");
    if(result.has(location))return;
    const hash=createHash("sha256");let bytes=0,count=0;
    for(const path of filesOf(dir)){
      const value=regular(path),key=relative(dir,path).split(sep).join("/");
      hash.update(JSON.stringify([key,value.length,sha(value)])+"\n");
      bytes+=value.length;count++;
    }
    result.set(location,{name,version:metadata.version,path:location.split(sep).join("/"),
      sha256:hash.digest("hex"),files:count,bytes});
    for(const dep of Object.keys(metadata.dependencies??{}).sort(order))visit(dep,join(dir,"package.json"));
  }
  for(const name of [...names].sort(order))visit(name,join(base,"package.json"));
  return [...result.values()].sort((a,b)=>order(a.path,b.path));
}
function makeTree(entries){
  const nested=new Map();
  for(const [path,id] of entries){
    const parts=path.split("/");let tree=nested;
    for(const name of parts.slice(0,-1)){
      if(!tree.has(name))tree.set(name,new Map());
      tree=tree.get(name);assert.ok(tree instanceof Map,"path collision");
    }
    assert.ok(!tree.has(parts.at(-1)));tree.set(parts.at(-1),id);
  }
  function write(tree){
    const rows=[];
    for(const [name,value] of tree){
      const sub=value instanceof Map,id=sub?write(value):value;
      rows.push((sub?"040000 tree ":"100644 blob ")+id+"\t"+name+"\0");
    }
    return git(["mktree","-z"],Buffer.from(rows.join(""))).toString().trim();
  }
  return write(nested);
}
const defaultEntries=["src/native-language.mjs","src/native-relations.mjs","src/native-relations-store.mjs",
  "src/native-journal.mjs","src/snapshot.mjs"];
export async function sealNativeRuntime(entrypoints=defaultEntries){
  const {default:ts}=await import("typescript");
  const source=new Map(),externals=new Set(),directories=new Set(),src=join(root,"src");
  function visit(path){
    path=resolve(path);
    if(source.has(path))return;
    if(!within(src,path))throw Error("Source outside native module graph "+path);
    const bytes=regular(path);source.set(path,bytes);
    if(!/\.[cm]?js$/.test(path))return;
    const ast=ts.createSourceFile(path,bytes.toString("utf8"),ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
    if(ast.parseDiagnostics.length)throw Error("Unparseable release module "+relative(root,path));
    function dependency(node){
      if(!node||!ts.isStringLiteralLike(node))throw Error("Dynamic module dependency in "+relative(root,path));
      const spec=node.text;
      if(isBuiltin(spec))return;
      if(spec.startsWith(".")){visit(resolve(dirname(path),spec));return;}
      if(spec.startsWith("/")||spec.includes(":"))throw Error("Nonlocal module dependency "+spec);
      const parts=spec.split("/");
      externals.add(parts.slice(0,spec.startsWith("@")?2:1).join("/"));
    }
    function walk(n){
      if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n)){
        if(n.moduleSpecifier)dependency(n.moduleSpecifier);
      }else if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword)dependency(n.arguments[0]);
      else if(ts.isNewExpression(n)&&n.expression.getText(ast)==="URL"&&n.arguments?.length===2&&
        n.arguments[1].getText(ast)==="import.meta.url"&&ts.isStringLiteralLike(n.arguments[0])&&
        n.arguments[0].text.startsWith(".")){
        const asset=resolve(dirname(path),n.arguments[0].text);
        if(!within(src,asset))throw Error("Runtime asset outside native module graph");
        const st=lstatSync(asset);
        if(st.isDirectory())directories.add(asset);
        else visit(asset);
      }
      ts.forEachChild(n,walk);
    }
    walk(ast);
  }
  const entries=[...new Set(entrypoints)].sort(order);
  for(const entry of entries)visit(resolve(root,entry));
  // The self-host module registry resolves source assets relative to src.
  // Include the registered GS source directory, not unrelated applications.
  for(const directory of directories){
    if(directory!==src)throw Error("Unresolved runtime asset directory "+directory);
    for(const path of filesOf(join(src,"selfhost")))if(path.endsWith(".gs"))visit(path);
  }
  for(const path of ["package.json","package-lock.json","scripts/seal-native-runtime.mjs"])
    source.set(join(root,path),regular(join(root,path)));
  // Establish a coherent source read before the slower immutable-object
  // publication. Later edits cannot change these captured byte buffers.
  for(const [path,bytes] of source)assert.ok(regular(path).equals(bytes),"Source changed during seal: "+relative(root,path));
  const members=[...source].map(([path,bytes])=>({path:relative(root,path).split(sep).join("/"),
    bytes:bytes.length,sha256:sha(bytes),blob:blob(bytes)})).sort((a,b)=>order(a.path,b.path));
  const packages=externalClosure(root,externals);
  const manifest={schema:"gs-code/native-runtime-tree-v1",node:process.version,entrypoints:entries,
    members,packages};
  const manifestBytes=Buffer.from(JSON.stringify(manifest,null,2)+"\n");
  const tree=makeTree([...members.map(m=>[m.path,m.blob]),["NATIVE_RUNTIME.json",blob(manifestBytes)]]);
  return {tree,manifest_sha256:sha(manifestBytes),source_files:members.length,
    source_bytes:members.reduce((n,m)=>n+m.bytes,0),packages:packages.map(p=>({name:p.name,version:p.version}))};
}
// Add the verifier itself to a tested tree without rereading any mutable
// compiler sources. Existing member blobs remain exactly the tested bytes.
export function attachNativeRuntimeVerifier(tree){
  if(!/^[a-f0-9]{40}$/.test(tree)||git(["cat-file","-t",tree]).toString().trim()!=="tree")
    throw Error("Native runtime tree identity required");
  const manifest=JSON.parse(git(["show",tree+":NATIVE_RUNTIME.json"]));
  assert.equal(manifest.schema,"gs-code/native-runtime-tree-v1");
  const members=new Map(manifest.members.map(m=>[m.path,m]));
  for(const member of members.values()){
    const actual=git(["show",tree+":"+member.path]);
    assert.equal(actual.length,member.bytes);assert.equal(sha(actual),member.sha256);
    assert.equal(git(["rev-parse",tree+":"+member.path]).toString().trim(),member.blob);
  }
  const bytes=regular(fileURLToPath(import.meta.url)),path="scripts/seal-native-runtime.mjs";
  members.set(path,{path,bytes:bytes.length,sha256:sha(bytes),blob:blob(bytes)});
  manifest.members=[...members.values()].sort((a,b)=>order(a.path,b.path));
  const raw=Buffer.from(JSON.stringify(manifest,null,2)+"\n");
  const verifiedTree=makeTree([...manifest.members.map(m=>[m.path,m.blob]),["NATIVE_RUNTIME.json",blob(raw)]]);
  return {tree:verifiedTree,source_tree:tree,manifest_sha256:sha(raw),source_files:manifest.members.length,
    source_bytes:manifest.members.reduce((n,m)=>n+m.bytes,0)};
}
export function verifyNativeRuntime(directory,dependencyRoot=directory,expectedManifest){
  const base=resolve(directory),raw=regular(join(base,"NATIVE_RUNTIME.json")),manifest=JSON.parse(raw);
  if(expectedManifest!==undefined)assert.equal(sha(raw),expectedManifest,"Native runtime manifest identity mismatch");
  assert.equal(manifest.schema,"gs-code/native-runtime-tree-v1");
  assert.equal(manifest.node,process.version,"Node runtime identity mismatch");
  for(const member of manifest.members){
    const path=resolve(base,member.path);assert.ok(within(base,path));
    const bytes=regular(path);
    assert.equal(bytes.length,member.bytes,"Runtime member size "+member.path);
    assert.equal(sha(bytes),member.sha256,"Runtime member digest "+member.path);
  }
  if(manifest.packages.length)
    assert.equal(realpathSync(join(base,"node_modules")),realpathSync(join(resolve(dependencyRoot),"node_modules")),
      "Native runtime package resolution mismatch");
  const expected=manifest.packages,actual=expected.length?
    externalClosure(resolve(dependencyRoot),new Set(expected.map(p=>p.name))):[];
  assert.deepEqual(actual,expected,"Native runtime dependency identity mismatch");
  return {ok:true,manifest_sha256:sha(raw),source_files:manifest.members.length,packages:expected.length};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [mode,...args]=process.argv.slice(2);
  if(mode==="--verify"){
    if(args.length<1||args.length>2)throw Error("usage: --verify materialized-tree [manifest-sha256]");
    console.log(JSON.stringify(verifyNativeRuntime(args[0],args[0],args[1])));
  }else if(mode==="--attach-verifier"){
    if(args.length!==1)throw Error("usage: --attach-verifier tested-tree");
    console.log(JSON.stringify(attachNativeRuntimeVerifier(args[0])));
  }else{
    const result=await sealNativeRuntime(mode?[mode,...args]:undefined);
    console.log(JSON.stringify(result));
  }
}
