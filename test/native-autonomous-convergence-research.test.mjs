import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";
import {openConfiguredEvolution} from "../src/evolution-config.mjs";
import {openConfiguredEvolution as compatibilityOpen} from "../src/evolution-mcp.mjs";

const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
function fixture(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-autonomous-research-")),research=path.join(dir,"research");
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const env={...process.env,GS_CODE_EVOLUTION_STORE:research,GS_CODE_EVOLUTION_PEERS:"[]",GS_CODE_EVOLUTION_KNOWLEDGE_PEERS:"[]",GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG:""};
  function program(name,source){const directory=path.join(dir,name),s=openNativeStore(directory);try{s.initialize(compileNative(source,{schema:nativeGraphSchema}));}finally{s.close();}return directory;}
  const loader=path.join(dir,"no-mcp-loader.mjs");
  writeFileSync(loader,'export async function resolve(specifier,context,nextResolve){if(specifier.startsWith("@modelcontextprotocol/")||specifier.endsWith("/evolution-mcp.mjs"))throw new Error("MCP dependency forbidden in direct native command: "+specifier);return nextResolve(specifier,context);}\n');
  function command(directory,operation,request,options={}){
    const result=spawnSync(process.execPath,["--no-warnings","--experimental-loader",loader,cli,operation,directory,"-","--solver","native",...(options.flags??[])],
      {input:JSON.stringify(request),encoding:"utf8",env:{...env,...options.env},timeout:30000,maxBuffer:8*1024*1024});
    return {...result,result:result.stdout?.trimStart().startsWith("{")?JSON.parse(result.stdout):undefined};
  }
  return {dir,research,program,command};
}

test("the optional adapter re-exports exactly the same research configurator",()=>{
  assert.equal(openConfiguredEvolution,compatibilityOpen);
});

test("direct native submission learns and another project reuses knowledge without importing MCP",{timeout:30000},t=>{
  const f=fixture(t),first=f.program("first","fn f(x:int,k:int)->int requires x>=0 ensures result>=x=x+1;");
  const accepted=f.command(first,"native-submit",{expectedRevision:0,source:"f=((x+1)+3)*3;",goals:["f=(before.result+3)*3"],brief:true});
  assert.equal(accepted.status,0,accepted.stderr+accepted.stdout);assert.equal(accepted.result.published,true);
  assert.equal(accepted.result.learnedKnowledge.inserted,1,JSON.stringify(accepted.result));
  const research=openEvolutionStore(f.research);assert.equal(research.find({kind:"learned",limit:0}).total,1);
  for(const kind of ["program","experiment","evidence"])assert.equal(research.find({kind,limit:0}).total,0);
  const second=f.program("second","fn invoice(q:int,p:int)->int ensures result>=0=q*q+10;");
  const reused=f.command(second,"native-submit",{expectedRevision:0,goals:["invoice=(before.result+7)*7"],maxCandidates:1,maxIterations:1,maxTopologySteps:1,brief:true});
  assert.equal(reused.status,0,reused.stderr);assert.equal(reused.result.published,true,JSON.stringify(reused.result));
  assert.equal(reused.result.preparation.candidatesTried,1);
  assert.equal(reused.result.learnedKnowledge.inserted,0);
  assert.equal(research.find({kind:"learned",limit:0}).total,1);
});

test("preview-only convergence cannot learn an unpublished transformation; final publication learns once",{timeout:30000},async t=>{
  const f=fixture(t),directory=f.program("preview","fn f(x:int,k:int)->int requires x>=0 ensures result>=x=x+1;");
  const session=await createNativeEditSession({store:openNativeStore(directory),solver:"native"});let id;
  try{id=(await session.preview({expectedRevision:0,source:"f=(x+1)+3;",goals:["f=before.result+3"]})).handoffId;}
  finally{await session.close();}
  const preview=f.command(directory,"native-converge",{handoffIds:[id],previewOnly:true});
  assert.equal(preview.status,0,preview.stderr);assert.equal(preview.result.status,"composition-preview");
  const research=openEvolutionStore(f.research);assert.equal(research.find({kind:"learned",limit:0}).total,0);
  const accepted=f.command(directory,"native-converge",{handoffIds:[id]});assert.equal(accepted.status,0,accepted.stderr+accepted.stdout);
  assert.equal(accepted.result.learnedKnowledge.inserted,1);
  const replay=f.command(directory,"native-converge",{handoffIds:[id]});assert.equal(replay.status,0,replay.stderr);
  assert.equal(replay.result.status,"already-integrated");assert.equal(research.find({kind:"learned",limit:0}).total,1);
});

test("failed proof cannot publish or create a positive learned transformation",{timeout:30000},t=>{
  const f=fixture(t),directory=f.program("failure","fn f(x:int)->int ensures result>=x=x;");
  const result=f.command(directory,"native-submit",{expectedRevision:0,source:"f=x-1;",goals:["f=before.result-1"],publication:{synthesize:false}});
  assert.equal(result.status,3,result.stderr);assert.equal(result.result.published,false);
  assert.equal(openEvolutionStore(f.research).find({kind:"learned",limit:0}).total,0);
  const store=openNativeStore(directory);try{assert.equal(store.stats().headRevision,0);}finally{store.close();}
});

test("unavailable default advisory research cannot prevent a verified publication",{timeout:30000},t=>{
  const f=fixture(t),blocked=path.join(f.dir,"not-a-directory");writeFileSync(blocked,"file");
  const directory=f.program("advisory","fn f(x:int)->int ensures result>=x=x;");
  const result=f.command(directory,"native-submit",{expectedRevision:0,source:"f=x+1;",goals:["f=before.result+1"]},{env:{GS_CODE_EVOLUTION_STORE:blocked}});
  assert.equal(result.status,0,result.stderr);assert.equal(result.result.published,true);
  assert.match(result.stderr,/local research unavailable/);
});

test("explicit invalid research configuration fails before publication and repeated options are rejected",{timeout:30000},t=>{
  const f=fixture(t),blocked=path.join(f.dir,"not-a-directory");writeFileSync(blocked,"file");
  const directory=f.program("explicit","fn f(x:int)->int ensures result>=x=x;");
  const request={expectedRevision:0,source:"f=x+1;"};
  for(const flags of [["--evolution-store",blocked],["--evolution-store",f.research,"--evolution-store",f.research],["--catalog"]]){
    const result=f.command(directory,"native-submit",request,{flags});assert.equal(result.status,1,result.stderr);
  }
  const store=openNativeStore(directory);try{assert.equal(store.stats().headRevision,0);}finally{store.close();}
});
