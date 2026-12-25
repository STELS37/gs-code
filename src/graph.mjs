import path from "node:path";
import {createEngine} from "./cli.mjs";
import {typescriptProvider} from "./adapters/typescript.mjs";
import {assertSnapshot, affectedNodes, flowImpact, interfaceFacts} from "./snapshot.mjs";
import {spawnSync} from "node:child_process";
import {readFileSync, realpathSync} from "node:fs";
import {fileURLToPath} from "node:url";


// === MERGED FROM src/adapters/python.mjs ===
// Capture bytes in the parent and hand those exact bytes to the parser, so a
// concurrently modified file cannot produce a mismatched cached fingerprint.
function sources(target,files,context) {
  const observe=context.observe??((name,args,read)=>read(...args));
  const root=observe("py.realpath",[target],realpathSync);
  return Object.fromEntries([...new Set(files)].sort().map(name=>{
    if(path.posix.isAbsolute(name)||name.split("/").includes("..")||
      path.posix.normalize(name)!==name||path.posix.extname(name)!==".py"||name.includes("\\"))
      throw new Error("Expected canonical relative .py path: "+name);
    const resolved=observe("py.realpath",[path.resolve(root,name)],realpathSync);
    const rel=path.relative(root,resolved);
    if(rel===".."||rel.startsWith(".."+path.sep)||path.isAbsolute(rel))
      throw new Error("Source resolves outside project: "+name);
    const bytes=observe("py.read",[resolved],readFileSync);
    return [name,bytes.toString("base64")];
  }));
}
const adapterPath=name=>fileURLToPath(new URL("./"+name,import.meta.url));
function pythonToolchain() {
  const result=spawnSync("python3",["-I","-B","-c",
    "import sys, os; print(sys.version); print(os.path.realpath(sys.executable)); print(sys.prefix)"],
    {encoding:"utf8"});
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error("Unable to identify Python toolchain");
  return result.stdout;
}

export const pythonProvider={
  observedInputs:true,
  persistentReaders:Object.freeze({"py.realpath":realpathSync,"py.read":readFileSync,
    "py.adapter":readFileSync,"py.toolchain":pythonToolchain}),
  persistentFiles:["python.mjs","python_ast.py","python_flow.py","python_http.py"].map(file=>new URL(file,import.meta.url).href),
  descriptor:{
    id:"python",version:"3",title:"Python AST",tool:"Python standard-library ast",
    capabilities:[
      {id:"source-graph",status:"experimental",description:"Explicit Python source set, lexical declarations and positions."},
      {id:"imports",status:"partial",description:"Absolute local imports in the declared flat source set; other imports are boundaries."},
      {id:"calls",status:"partial",description:"Candidate links for simple module-level names; runtime resolution is not proved."},
      {id:"effects",status:"partial",description:"Syntactic write, await, raise and delete observations."},
      {id:"value-flow",status:"partial",description:"Candidate parameter, lexical storage, result and control dependencies from Python AST and symbol tables."},
      {id:"http-server",status:"partial",description:"Candidate HTTP routes declared by simple module-level FastAPI app decorators."}
    ],
    limitations:["No complete Python name, package, type or runtime dispatch resolution.",
      "Value-flow is flow-insensitive and context-insensitive; dynamic dispatch, heap identity and complex scopes remain partial.",
      "Call targets are candidates; Python execution, decorators and dynamic state are not inferred."]
  },
  analyze(target,options={},context={}) {
    if(!Array.isArray(options.files)||!options.files.length||options.files.some(f=>typeof f!=="string"))
      throw new Error("Python provider requires options.files: nonempty array of relative .py paths");
    if(context.observe) {
      context.observe("py.toolchain",[],pythonToolchain);
      for(const file of ["python_ast.py","python_flow.py","python_http.py"])
        context.observe("py.adapter",[adapterPath(file)],readFileSync);
    }
    const captured=sources(target,options.files,context);
    const result=spawnSync("python3",["-I","-B",adapterPath("python_ast.py"),target,...(context.captureSources?["--capture-sources"]:[])],
      {input:JSON.stringify(captured),encoding:"utf8",maxBuffer:64*1024*1024});
    if(result.error) throw result.error;
    if(result.status!==0) throw new Error("Python adapter: "+(result.stderr||"process failed").trim());
    const data=JSON.parse(result.stdout);
    data.interfaces=interfaceFacts(data.interfaces.facts,[{protocol:"http",role:"provide",status:"partial"}]);
    return data;
  }
};

// Public facade: preserve the original TypeScript tsconfig API while all
// language adapters share the engine, snapshot model and change algorithms.
const sorted=xs=>[...new Set(xs)].sort();
// Consolidated zero-libc ELF64 (snapshot-fragment-zero-libc/gs_snapshot_fragment.elf) replaces src/impact.mjs.
export function impact(graph,changedFiles) {
  assertSnapshot(graph);
  const files=sorted(changedFiles.map(f=>path.posix.normalize(f.replaceAll("\\","/"))));
  const knownFiles=new Set(graph.nodes.filter(n=>n.category==="file").map(n=>n.file));
  const unknownFiles=files.filter(f=>!knownFiles.has(f));
  const affected=affectedNodes(graph,graph.nodes.filter(n=>files.includes(n.file)).map(n=>n.id));
  const reasons=[];
  if(unknownFiles.length) reasons.push("changed file absent from snapshot");
  if(graph.boundaries.length) reasons.push("unresolved or external runtime boundaries");
  if(graph.diagnostics.some(d=>d.category==="Error")) reasons.push("compiler errors");
  const candidates=graph.nodes.filter(n=>affected.has(n.id));
  const valueFlow=flowImpact(graph.flow,files);
  return {schema:"gs-code/impact-v1",changedFiles:files,unknownFiles,
    graphAffected:sorted(candidates.map(n=>n.id)),
    graphAffectedFiles:sorted(candidates.map(n=>n.file)),
    valueFlow,
    verificationScope:reasons.length?"full-project":"graph-candidates",
    verificationFiles:sorted(reasons.length?[...knownFiles]:[...candidates.map(n=>n.file),...(valueFlow.affectedFiles??[])]),
    reasons,completeness:"experimental; unmodeled runtime dependencies may exist"};
}
let _engine;
const getEngine=()=>_engine??=createEngine([typescriptProvider,pythonProvider]);
export const engine=new Proxy({},{get(_t,p){const m=getEngine(),v=m[p];return typeof v==='function'?v.bind(m):v;},has(_t,p){return p in getEngine();},ownKeys(){return Reflect.ownKeys(getEngine());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(getEngine(),p);}});
export function analyze(configPath) {
  return path.basename(configPath)==="gs-code.json"
    ?engine.analyzeManifest(configPath):engine.analyze("typescript",configPath);
}
