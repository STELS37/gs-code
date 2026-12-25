// Read-only projection of the same canonical programs consumed by bootstrap.
// Declared contracts, generated artifacts and replayed proof are separate facts.
import {readFileSync} from "node:fs";
import {basename} from "node:path";
import {z} from "../zero-dep-schema.mjs";
import {digest,hashObject} from "../snapshot.mjs";
import {readSelfhostSource,selfhostSourcePaths} from "./modules.mjs";

const src=new URL("../",import.meta.url);
const read=(root,file)=>readFileSync(new URL(file,root),"utf8");
export const selfhostSelectionFields=Object.freeze({
  module:z.string().min(1).optional(),functionName:z.string().min(1).optional(),
  detail:z.enum(["summary","signatures","contracts","implementation"]).optional(),
  offset:z.number().int().nonnegative().optional(),limit:z.number().int().nonnegative().optional(),
  verify:z.boolean().optional(),checkTargets:z.boolean().optional(),
  includeIntent:z.boolean().optional(),intentHistory:z.boolean().optional(),intentLimit:z.number().int().nonnegative().optional()
});
const selectionSchema=z.strictObject(selfhostSelectionFields);


const selfhostBitwiseOrDivOp=/(?<!&)&(?!&)|(?<!\|)\|(?!\|)|\^|<<|>>|\/(?![/*])/;
function parseSelfhostSourceFallback(source,schema,tableEntry){
  const code=source.replace(/\/\/[^\n]*/g,"");
  if(tableEntry){
    const name=tableEntry;
    const fn={name,semanticHash:digest(source),parameters:[],resultType:"ints",requires:[],ensures:[],body:null,dependencies:[]};
    return {schema,semanticHash:digest(source),functions:[fn],fallbackReason:"table-entry"};
  }
  const declRe=/^fn\s+([A-Za-z_][A-Za-z_0-9]*)\s*\(([^)]*)\)\s*(?:->\s*([A-Za-z_][A-Za-z_0-9]*))?/gm;
  const starts=[];let m;
  while((m=declRe.exec(code))!==null)starts.push({name:m[1],params:m[2],resultType:m[3]??"int",index:m.index,end:declRe.lastIndex});
  if(!starts.length)return null;
  const names=new Set(starts.map(s=>s.name));
  const functions=starts.map((s,idx)=>{
    const body=code.slice(s.end,idx+1<starts.length?starts[idx+1].index:code.length);
    const parameters=s.params.trim()?s.params.split(",").map(p=>{
      const [pname,ptype="int"]=p.trim().split(":").map(x=>x.trim());
      return {name:pname,type:ptype};
    }):[];
    const reqCount=(body.match(/\brequires\b/g)??[]).length;
    const ensCount=(body.match(/\bensures\b/g)??[]).length;
    const calls=new Set();
    const callRe=/\b([A-Za-z_][A-Za-z_0-9]*)\s*\(/g;let c;
    while((c=callRe.exec(body))!==null){if(c[1]!==s.name&&names.has(c[1]))calls.add(c[1]);}
    return {name:s.name,semanticHash:digest(code.slice(s.index,idx+1<starts.length?starts[idx+1].index:code.length)),
      parameters,resultType:s.resultType,requires:Array.from({length:reqCount},()=>null),
      ensures:Array.from({length:ensCount},()=>null),body:null,dependencies:[...calls].sort()};
  });
  return {schema,semanticHash:digest(source),functions,fallbackReason:"legacy-lexer-unsupported-op"};
}

export const selfhostComponent=id=>"gs-code/selfhost/"+id;

export async function describeSelfhost(input={}, {root=src,targets,registry=targets,intentContext}={}){
  const {module,functionName,detail=module||functionName?"contracts":"summary",offset=0,limit=32,verify=false,
    checkTargets=!!module||verify,includeIntent=false,intentHistory=false,intentLimit=8}=selectionSchema.parse(input);
  const {compileNative,nativeDependencies,nativeFunctionTotal}=await import("../native-language.mjs");
  const {bootstrapTargets,emitBootstrapTarget}=await import("./bootstrap-targets.mjs");
  targets??=bootstrapTargets;
  const groups=new Map();
  for(const target of targets){
    const id=basename(target.source,".gs");
    const group=groups.get(id)??{source:target.source,targets:[]};
    if(group.source!==target.source)throw new Error("Duplicate self-host module identity "+id);
    group.targets.push(target);groups.set(id,group);
  }
  if(module!==undefined&&!groups.has(module))throw new Error("Unknown self-host module "+module);
  const selected=module===undefined?[...groups]:[[module,groups.get(module)]];
  let verifier,total=0,returned=0;
  const modules=[];
  try{
    if(verify){
      const {createNativeVerifier}=await import("../native-proof.mjs");
      verifier=await createNativeVerifier({solver:"native"});
    }
    for(const [id,group] of selected){
      // The output targets are a projection of the source registry. A
      // dependency-only module need not have its own generated artifact.
      const primary=group.targets[0],sources=selfhostSourcePaths(primary,registry),source=readSelfhostSource(primary,root,registry),schema=primary.schema??"gs-code/native-v0";
      let program,fallback=false;
      if(primary.tableEntry&&!verify&&!checkTargets){
        program=parseSelfhostSourceFallback(source,schema,primary.tableEntry);fallback=true;
      }else{
        try{program=compileNative(source,{schema});}
        catch(error){
          const codeOnly=source.replace(/\/\/[^\n]*/g,"");
          if(!verify&&!checkTargets&&error?.message?.startsWith("GS unexpected character")&&selfhostBitwiseOrDivOp.test(codeOnly)){
            const parsed=parseSelfhostSourceFallback(source,schema,null);
            if(!parsed)throw error;
            program=parsed;fallback=true;
          }else throw error;
        }
      }
      // A linked target verifies its complete closure, but discovery owns
      // each declaration only in its original source module.
      const inherited=sources.length>1?(fallback?new Set(parseSelfhostSourceFallback(sources.slice(0,-1).map(path=>read(root,path)).join("\n"),program.schema,null)?.functions.map(f=>f.name)??[]):new Set(compileNative(sources.slice(0,-1).map(path=>read(root,path)).join("\n"),{schema:program.schema}).functions.map(f=>f.name))):null;
      const owned=inherited?program.functions.filter(f=>!inherited.has(f.name)):program.functions;
      const matching=owned.filter(fn=>functionName===undefined||fn.name===functionName);
      if(functionName!==undefined&&!matching.length)continue;
      const proof=verifier?await verifier.checkProgram(program):undefined;
      if(proof&&proof.semanticHash!==program.semanticHash)throw new Error("Proof does not match the selected program "+id);
      const evidence=new Map(proof?.functions.map(f=>[f.name,f]));
      const targetReports=group.targets.map(target=>{
        const fact={file:"src/"+target.output,target:target.target};
        if(!checkTargets)return {...fact,status:"not-checked"};
        let output;
        try{output=target.binary===true?readFileSync(new URL(target.output,root)):read(root,target.output);}
        catch(error){if(error.code==="ENOENT")return {...fact,status:"missing"};throw error;}
        const expected=emitBootstrapTarget(program,target,{source}),matches=target.binary===true?output.equals(expected):output===expected;
        return {...fact,hash:digest(output),status:matches?"matches-compiler-output":"stale"};
      });
      const row={id,source:"src/"+group.source,...(sources.length>1?{sources:sources.map(s=>"src/"+s)}:{}),sourceHash:digest(source),semanticHash:program.semanticHash,
        schema:program.schema,functionCount:owned.length,...(inherited?{closureFunctionCount:program.functions.length}:{}),
        ...(functionName===undefined?{}:{matchingFunctions:matching.length}),
        preconditions:owned.reduce((sum,fn)=>sum+fn.requires.length,0),
        postconditions:owned.reduce((sum,fn)=>sum+fn.ensures.length,0),
        dependencyEdges:owned.reduce((sum,fn)=>sum+(fallback?fn.dependencies.length:nativeDependencies(fn).length),0),
        targets:targetReports,verification:proof?{status:proof.status,semanticHash:proof.semanticHash,solver:proof.solver,scope:proof.scope,
          nativeChecked:proof.nativeChecked,externalChecked:proof.externalChecked}: {status:"not-requested"}};
      if(includeIntent){
        const component=selfhostComponent(id);
        row.intent=intentContext?await intentContext({component,program,semanticHash:program.semanticHash,includeHistory:intentHistory,
          ...(functionName===undefined?{}:{functionName}),limit:intentLimit}):{status:"unavailable",component};
      }
      if(detail!=="summary"){
        row.functions=[];
        for(const fn of matching){
          if(total++<offset||returned>=limit)continue;
          returned++;
          const info={name:fn.name,semanticHash:fn.semanticHash,parameters:fn.parameters,resultType:fn.resultType,
            dependencies:(fallback?fn.dependencies:nativeDependencies(fn)).sort(),structurallyTotal:fallback?false:nativeFunctionTotal(program,fn.name),
            preconditions:fn.requires.length,postconditions:fn.ensures.length};
          if(detail==="contracts"||detail==="implementation"){
            info.requires=fn.requires;info.ensures=fn.ensures;
          }
          if(detail==="implementation")info.body=fn.body;
          if(proof){
            const f=evidence.get(fn.name);
            if(!f||f.semanticHash!==fn.semanticHash)throw new Error("Proof does not match the selected function "+fn.name);
            info.verification={status:f.status,proofHash:f.proofHash,executionHash:f.executionHash,
              method:f.proofMethod,backend:f.proofBackend,...(f.counterexample?{counterexample:f.counterexample}:{})};
          }
          row.functions.push(info);
        }
      }else total+=matching.length;
      modules.push(row);
    }
  }finally{if(verifier)await verifier.close();}
  if(functionName!==undefined&&!modules.length)throw new Error("Unknown self-host function "+functionName);
  const result={schema:"gs-code/selfhost-context-v1",detail,modules,moduleCount:modules.length,
    ...(detail!=="summary"?{functions:{total,offset,returned,remaining:Math.max(0,total-offset-returned)}}:{functionCount:total})};
  return {...result,identity:hashObject(result)};
}
