import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

export const pythonProvider={
  descriptor:{
    id:"python",version:"2",title:"Python AST",tool:"Python standard-library ast",
    capabilities:[
      {id:"source-graph",status:"experimental",description:"Explicit Python source set, lexical declarations and positions."},
      {id:"imports",status:"partial",description:"Absolute local imports in the declared flat source set; other imports are boundaries."},
      {id:"calls",status:"partial",description:"Candidate links for simple module-level names; runtime resolution is not proved."},
      {id:"effects",status:"partial",description:"Syntactic write, await, raise and delete observations."},
      {id:"value-flow",status:"partial",description:"Candidate parameter, lexical storage, result and control dependencies from Python AST and symbol tables."}
    ],
    limitations:["No complete Python name, package, type or runtime dispatch resolution.",
      "Value-flow is flow-insensitive and context-insensitive; dynamic dispatch, heap identity and complex scopes remain partial.",
      "Call targets are candidates; Python execution, decorators and dynamic state are not inferred."]
  },
  analyze(target,options={}) {
    if(!Array.isArray(options.files)||!options.files.length||options.files.some(f=>typeof f!=="string"))
      throw new Error("Python provider requires options.files: nonempty array of relative .py paths");
    const result=spawnSync("python3",["-I","-B",fileURLToPath(new URL("./python_ast.py",import.meta.url)),target],
      {input:JSON.stringify(options.files),encoding:"utf8",maxBuffer:64*1024*1024});
    if(result.error) throw result.error;
    if(result.status!==0) throw new Error("Python adapter: "+(result.stderr||"process failed").trim());
    return JSON.parse(result.stdout);
  }
};
