// Compare equivalent edits over the real stdio transport. Count each tool's
// arguments and one text response once, excluding JSON-RPC and discovery.
import assert from "node:assert/strict";
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {basename,join} from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../src/zero-dep-mcp-client.mjs";
import {performance} from "node:perf_hooks";
import {execFileSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeModule} from "../src/native-codegen.mjs";
import {renderNativeDeclaration} from "../src/native-source.mjs";
import {applyNativeEdits,nativeNode} from "../src/native-edit-session.mjs";
import {compileNativeTask} from "../src/native-proof.mjs";
import {nativeExpressionGraphStats} from "../src/native-expression-graph.mjs";

const expected=compileNative(readFileSync(new URL("../examples/native-posting.gs",import.meta.url),"utf8"));
const target={function:"can_post",section:"body",path:[]};
const variable=name=>({op:"var",name}),op=(op,...args)=>({op,args});
const replace=(expectedNode,expression)=>({kind:"replace-expression",target,expectedNode,expression});
const baseline=applyNativeEdits(expected,[replace(nativeNode(expected,target).nodeHash,variable("confirmed"))]);
const body=(confirmed,bid,offer)=>op("or",variable(confirmed),op("and",
  op("gt",variable(bid),{op:"literal",value:0}),op("lt",variable(bid),variable(offer))));
const structured={function:"can_post",ensures:[op("eq",variable("after.result"),body("before.result","arg.bid","arg.offer"))]};
const compact="can_post=before.result||bid>0&&bid<offer";
assert.deepEqual(compileNativeTask(baseline,[structured]),compileNativeTask(baseline,[compact]));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const folder=mkdtempSync(join(tmpdir(),"gs-agent-edit-")),file=join(folder,"input.json");
const modes=["manual","repair","shortGoal","shortGoalBrief"];
const messages={},results={};
let previewId;
async function measure(mode,scenario){
  const client=new Client({name:"gs-agent-edit",version:"1.0.0"});
  const log=messages[mode]=[];
  async function call(name,args){
    const reply=await client.callTool({name,arguments:args});
    assert.notEqual(reply.isError,true,JSON.stringify(reply.content));
    const text=reply.content[0].text;
    assert.deepEqual(JSON.parse(text),reply.structuredContent);
    log.push({name,request:JSON.stringify(args),response:text});
    return reply.structuredContent;
  }
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,
      args:[entry,"--native-ir",file],env:{GS_CODE_PROOF_SPACE:join(folder,mode),GS_CODE_EVOLUTION_STORE:join(folder,"research",mode)}}));
    const brief=scenario!==undefined||mode==="shortGoalBrief";
    const goals=scenario?scenario.goals[mode]:[mode.startsWith("shortGoal")?compact:structured];
    const task={expectedRevision:0,goals,...(scenario?.options??{}),...(brief?{brief:true}:{limit:0})};
    const started=performance.now();
    let preview;
    if(mode==="manual"){
      const node=await call("gs_native_inspect",{expectedRevision:0,target});
      preview=await call("gs_native_preview",{...task,intendedChanges:["can_post"],
        operations:[replace(node.nodeHash,body("confirmed","bid","offer"))]});
    }else{
      const solved=await call("gs_native_repair",task);
      assert.equal(solved.status,"solution");
      if(scenario?.candidates!==undefined)assert.equal(solved.candidatesTried,scenario.candidates);
      preview=solved.preview;
    }
    assert.equal(preview.status,"proven");
    assert.equal(preview.taskGoals.status,"proven");
    assert.equal(preview.behaviorImpact.unexpectedChanges,0);
    if(scenario){
      assert.equal(preview.behaviorImpact.changed,scenario.count);
      assert.deepEqual([...preview.editedFunctions].sort(),[...(scenario.editedFunctions??["fee"])].sort());
    }
    previewId??=preview.id;
    assert.equal(preview.id,previewId);
    const accepted=await call("gs_native_accept",{expectedRevision:0,id:preview.id,...(brief?{brief:true}:{})});
    assert.equal(accepted.revision,1);
    assert.equal(accepted.semanticHash,(scenario?.expected??expected).semanticHash);
    assert.equal(accepted.taskGoals.status,"proven");
    const size=key=>log.reduce((sum,m)=>sum+Buffer.byteLength(m[key]),0);
    results[mode]={calls:log.length,requestBytes:size("request"),responseBytes:size("response"),
      elapsedMs:Math.round((performance.now()-started)*1000)/1000};
  }finally{await client.close();}
}
async function runtime(program){
  const module=compileNativeModule(program);
  const {nativeFunctions,NativeCompiledPreconditionError}=await import("data:text/javascript,"+encodeURIComponent(module.source));
  const generated=nativeFunctions.can_post;
  function reference(confirmed,bid,offer){
    if(bid<0n||offer<=0n)throw new RangeError();
    return confirmed||(bid>0n&&bid<offer);
  }
  let checked=0;
  for(let offer=1n;offer<=128n;offer++)for(let bid=0n;bid<=128n;bid++)for(const confirmed of [false,true]){
    const value=confirmed?true:bid>=1n&&bid<=offer-1n;
    assert.equal(runNativeProgram(program,"can_post",{confirmed,bid,offer}),value);
    assert.equal(generated(confirmed,bid,offer),value);
    assert.equal(reference(confirmed,bid,offer),value);
    checked++;
  }
  const functions=[generated,reference];
  for(const f of functions){
    const errorClass=f===generated?NativeCompiledPreconditionError:RangeError;
    assert.throws(()=>f(false,-1n,10n),errorClass);assert.throws(()=>f(false,10n,0n),errorClass);
    assert.equal(f(false,2n**128n,(2n**128n)+1n),true);
    assert.equal(f(false,2n**128n,2n**128n),false);
  }
  let seed=369295;
  const next=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed>>>4;};
  const samples=Array.from({length:8192},()=>({confirmed:next()%3===0,bid:BigInt(next()%200001),offer:BigInt(1+next()%200000)}));
  function run(f,count){
    let checksum=0;
    for(let i=0;i<count;i++){
      const a=samples[i&8191];
      if(f(a.confirmed,a.bid,a.offer))checksum++;
    }
    return checksum;
  }
  const times=[[],[]],rounds=16,calls=1000000;
  for(let i=0;i<3;i++)for(const f of functions)run(f,200000);
  let checksum;
  for(let i=0;i<rounds;i++)for(const index of i%2?[1,0]:[0,1]){
    const start=performance.now(),value=run(functions[index],calls);
    times[index].push(performance.now()-start);
    checksum??=value;assert.equal(checksum,value);
  }
  const stats=values=>{
    const x=values.toSorted((a,b)=>a-b),n=x.length;
    return {medianMs:(x[n/2-1]+x[n/2])/2,q1Ms:x[n/4],q3Ms:x[3*n/4]};
  };
  return {node:process.version,checked,rounds,calls,checksum,compiledGS:stats(times[0]),referenceJS:stats(times[1])};
}
// Cross-language evidence on the same typed input domain. These are authored
// reference implementations, not model outputs or a proxy for model tokens.
async function crossLanguage(){
  const posting=readFileSync(new URL("../examples/native-posting.gs",import.meta.url),"utf8");
  const lines=(...text)=>text.join("\n")+"\n";
  function change(source,from,to){
    assert.equal(source.split(from).length,2,"Unique reference edit");
    return [source,source.replace(from,to)];
  }
  const postingCases=[];
  const addPosting=(confirmed,bid,offer)=>{
    const admitted=bid>=0n&&offer>0n;
    postingCases.push({name:"can_post",names:["confirmed","bid","offer"],
      values:[confirmed,bid.toString(),offer.toString()],
      expected:admitted?[confirmed,confirmed||(bid>=1n&&bid<=offer-1n)]:[null,null]});
  };
  for(let offer=-2n;offer<=128n;offer++)for(let bid=-2n;bid<=128n;bid++)
    for(const confirmed of [false,true])addPosting(confirmed,bid,offer);
  const big=2n**128n;
  for(const offer of [big,big+1n])for(const bid of [0n,1n,big-1n,big,big+1n])
    for(const confirmed of [false,true])addPosting(confirmed,bid,offer);
  const priceCases=[];
  for(const x of [...Array.from({length:259},(_,i)=>BigInt(i-2)),big,big+1n])
    for(const name of ["fee","display","independent"]){
      const value=amount=>(name==="independent"?x:x+amount).toString();
      priceCases.push({name,names:["x"],values:[x.toString()],
        expected:x<0n?[null,null]:[value(10n),value(x>=100n?5n:10n)]});
    }
  const priceGS=lines(
    "fn fee(x:int)->int requires x>=0 ensures result>=x = x+10;",
    "fn display(x:int)->int requires x>=0 ensures result>=x = fee(x);",
    "fn independent(x:int)->int requires x>=0 ensures result==x = x;");
  const fixtures=[
    {id:"posting",description:"Allow a confirmed request or a positive client bid strictly below the offer; preserve the existing input domain.",
      goal:compact,cases:postingCases,
      gs:change(posting,"= confirmed || bid > 0 && bid < offer;","= confirmed;").reverse(),
      python:change(lines(
        "def can_post(confirmed: bool, bid: int, offer: int) -> bool:",
        "    if bid < 0 or offer <= 0:","        raise ValueError('invalid offer')","    return confirmed"),
        "return confirmed","return confirmed or 0 < bid < offer"),
      typescript:change(lines(
        "export function can_post(confirmed: boolean, bid: bigint, offer: bigint): boolean {",
        "  if (bid < 0n || offer <= 0n) throw new RangeError('invalid offer');",
        "  return confirmed;","}"),"return confirmed;","return confirmed || (0n < bid && bid < offer);")},
    {id:"fee",description:"Reduce the flat fee from 10 to 5 for amounts of at least 100; reflect the rule in the display and preserve independent values.",
      goal:"fee=>x>=100?x+5:before.result",cases:priceCases,
      gs:change(priceGS,"= x+10;","= x>=100?x+5:x+10;"),
      python:change(lines(
        "def fee(x: int) -> int:","    if x < 0:","        raise ValueError('negative amount')","    return x + 10",
        "def display(x: int) -> int:","    return fee(x)",
        "def independent(x: int) -> int:","    if x < 0:","        raise ValueError('negative amount')","    return x"),
        "return x + 10","return x + (5 if x >= 100 else 10)"),
      typescript:change(lines(
        "export function fee(x: bigint): bigint {","  if (x < 0n) throw new RangeError('negative amount');","  return x + 10n;","}",
        "export function display(x: bigint): bigint {","  return fee(x);","}",
        "export function independent(x: bigint): bigint {","  if (x < 0n) throw new RangeError('negative amount');","  return x;","}"),
        "return x + 10n;","return x + (x >= 100n ? 5n : 10n);")}
  ];
  const rustEnabled=process.argv.includes("--rust");
  fixtures[0].rust=change(lines(
    "fn can_post(confirmed:bool,bid:i128,offer:i128)->Option<bool>{",
    "    if bid<0 || offer<=0 {return None;}",
    "    Some(confirmed)","}"),
    "Some(confirmed)","Some(confirmed || (bid>0 && bid<offer))");
  fixtures[1].rust=change(lines(
    "fn fee(x:i128)->Option<i128>{",
    "    if x<0{return None;}","    Some(x+10)","}",
    "fn display(x:i128)->Option<i128>{fee(x)}",
    "fn independent(x:i128)->Option<i128>{if x<0{None}else{Some(x)}}"),
    "Some(x+10)","Some(x+if x>=100{5}else{10})");
  const python=process.env.GS_CODE_HTTP_PYTHON??"python3";
  const pythonRunner=lines("import json,runpy,sys",
    "functions=runpy.run_path(sys.argv[1])","out=[]",
    "for case in json.load(sys.stdin):",
    "    args=[int(x) if isinstance(x,str) else x for x in case['values']]",
    "    try:",
    "        value=functions[case['name']](*args)",
    "    except ValueError:",
    "        out.append(None)",
    "    else:",
    "        out.append(value if isinstance(value,bool) else str(value))",
    "json.dump(out,sys.stdout)");
  const tsc=fileURLToPath(new URL("../node_modules/typescript/bin/tsc",import.meta.url));
  const normalize=value=>typeof value==="bigint"?value.toString():value;
  function observe(fn,args,errorClass){
    try{return normalize(fn(...args));}
    catch(error){if(error instanceof errorClass)return null;throw error;}
  }
  function sourceSize(sources){
    const [a,b]=sources.map(s=>Buffer.from(s));
    let prefix=0,suffix=0;
    while(prefix<Math.min(a.length,b.length)&&a[prefix]===b[prefix])prefix++;
    while(suffix<Math.min(a.length,b.length)-prefix&&a[a.length-1-suffix]===b[b.length-1-suffix])suffix++;
    return {beforeBytes:a.length,afterBytes:b.length,
      contiguousEdit:{removedBytes:a.length-prefix-suffix,insertedBytes:b.length-prefix-suffix}};
  }
  const rustc=process.env.GS_CODE_RUSTC??"rustc";
  function rustCases(cases){
    const min=-(1n<<127n),max=(1n<<127n)-1n;
    return cases.filter(c=>c.values.every(v=>typeof v!=="string"||
      BigInt(v)>=min&&BigInt(v)<=max-10n));
  }
  function rustDriver(fixture){
    const evaluate=fixture.id==="posting"?
      'can_post(p[1].parse().unwrap(),p[2].parse().unwrap(),p[3].parse().unwrap()).map(|v|v.to_string())':
      'match p[0]{"fee"=>fee(x),"display"=>display(x),"independent"=>independent(x),_=>panic!("unknown function")}.map(|v|v.to_string())';
    return lines("use std::io::{self,BufRead};","fn main(){",
      " for line in io::stdin().lock().lines(){","  let line=line.unwrap();",
      "  let p:Vec<_>=line.split_whitespace().collect();",
      ...(fixture.id==="posting"?[]:["  let x:i128=p[1].parse().unwrap();"]),
      "  let value="+evaluate+";",
      '  println!("{}",value.unwrap_or_else(||"null".to_string()));'," }","}");
  }
  function checkRust(fixture){
    const cases=rustCases(fixture.cases);
    const input=cases.map(c=>[c.name,...c.values].join(" ")).join("\n")+"\n";
    for(let i=0;i<2;i++){
      const source=join(folder,fixture.id+"-rust-"+i+".rs"),binary=join(folder,fixture.id+"-rust-"+i);
      writeFileSync(source,fixture.rust[i]+"\n"+rustDriver(fixture));
      execFileSync(rustc,["--edition=2021","-O",source,"-o",binary],{encoding:"utf8",timeout:30000});
      const output=execFileSync(binary,[],{input,encoding:"utf8",maxBuffer:16*1024*1024}).trim().split("\n");
      assert.deepEqual(output,cases.map(c=>String(c.expected[i])),"Rust exact bounded-domain oracle");
    }
    return {...sourceSize(fixture.rust),proof:"not-requested",cases:cases.length,
      observationsPerImplementation:cases.length*2,excludedCases:fixture.cases.length-cases.length,
      domain:"signed i128 with room for the largest fee addition"};
  }
  if(process.argv.includes("--direct-repair"))return directRepairComparison(fixtures);
  const endpoint=process.argv.find(arg=>arg.startsWith("--model-endpoint="))?.slice("--model-endpoint=".length);
  if(endpoint||process.argv.includes("--model-verify-harness"))return modelComparison({endpoint,fixtures,pythonRunner});
  const reports=[];
  for(const fixture of fixtures){
    const [before,after]=fixture.gs.map(s=>compileNative(s));
    previewId=undefined;
    writeFileSync(file,JSON.stringify(before));
    if(fixture.id==="posting")await measure("shortGoalBrief");
    else await measure("forward",{count:2,expected:after,goals:{forward:[fixture.goal]}});
    const toolResult={...results[fixture.id==="posting"?"shortGoalBrief":"forward"]};
    const languages={gs:{...sourceSize(fixture.gs),proof:"native-task-and-collateral-behavior",toolResult},
      python:{...sourceSize(fixture.python),proof:"not-requested"},
      typescript:{...sourceSize(fixture.typescript),proof:"not-requested"}};
    if(rustEnabled)languages.rust=checkRust(fixture);
    const tsPaths=fixture.typescript.map((source,i)=>{
      const path=join(folder,fixture.id+"-"+i+".ts");writeFileSync(path,source);return path;
    });
    execFileSync(process.execPath,[tsc,"--strict","--target","ES2020","--module","ES2020","--skipLibCheck",
      "--outDir",folder,...tsPaths],{cwd:folder,encoding:"utf8"});
    for(let i=0;i<2;i++){
      const compiled=i===0?before:after;
      const {nativeFunctions,NativeCompiledPreconditionError}=await import("data:text/javascript,"+encodeURIComponent(compileNativeModule(compiled).source));
      const ts=await import("data:text/javascript,"+encodeURIComponent(readFileSync(tsPaths[i].replace(/\.ts$/,".js"),"utf8")));
      const pyPath=join(folder,fixture.id+"-"+i+".py");
      writeFileSync(pyPath,fixture.python[i]);
      const py=JSON.parse(execFileSync(python,["-I","-B","-c",pythonRunner,pyPath],
        {input:JSON.stringify(fixture.cases.map(({name,values})=>({name,values}))),encoding:"utf8",maxBuffer:16*1024*1024}));
      assert.equal(py.length,fixture.cases.length);
      const expected=fixture.cases.map(c=>c.expected[i]);
      assert.deepEqual(py,expected,"Python reference matches independent oracle");
      for(const [j,c] of fixture.cases.entries()){
        const args=c.values.map(v=>typeof v==="string"?BigInt(v):v);
        const expectedValue=expected[j];
        let interpreted;
        try{interpreted=normalize(runNativeProgram(compiled,c.name,Object.fromEntries(c.names.map((name,k)=>[name,args[k]]))));}
        catch(error){if(error.message==="GS precondition failed for "+c.name)interpreted=null;else throw error;}
        assert.equal(interpreted,expectedValue,"GS interpreter "+fixture.id+"/"+i+"/"+j);
        assert.equal(observe(nativeFunctions[c.name],args,NativeCompiledPreconditionError),expectedValue,"GS generated "+fixture.id+"/"+i+"/"+j);
        assert.equal(observe(ts[c.name],args,RangeError),expectedValue,"TypeScript "+fixture.id+"/"+i+"/"+j);
      }
    }
    reports.push({id:fixture.id,description:fixture.description,goal:fixture.goal,
      cases:fixture.cases.length,observationsPerImplementation:2*fixture.cases.length,
      changedCases:fixture.cases.filter(c=>c.expected[0]!==c.expected[1]).length,
      finalSemanticHash:after.semanticHash,languages,
      ...(process.argv.includes("--messages")?{source:{gs:fixture.gs,python:fixture.python,typescript:fixture.typescript}}:{})});
  }
  return {schema:"gs-code/cross-language-edit-evidence-v1",
    node:process.version,python:execFileSync(python,["--version"],{encoding:"utf8"}).trim(),
    typescript:execFileSync(process.execPath,[tsc,"--version"],{encoding:"utf8"}).trim(),
    ...(rustEnabled?{rust:execFileSync(rustc,["--version"],{encoding:"utf8"}).trim()}:{}),
    tasks:reports,scope:"Authored reference implementations with exact integer inputs and identical invalid-domain behavior. Both baseline and changed programs checked against one independent oracle. GS task proof uses actual MCP repair and acceptance; TypeScript uses strict compilation and Python uses runtime checks; optional Rust uses the explicitly reported i128 subset. Source bytes and contiguous edit bytes are not model tokens. No model inference or cross-language authoring latency is measured."};
}
// Compare two projections of the same task through the direct hosted path.
// This is a reference authoring/verification experiment, not model inference.
async function directRepairComparison(fixtures){
  const {repairNativeSource}=await import("../src/native-repair-command.mjs");
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const reports=[];
  for(const fixture of fixtures){
    const before=compileNative(fixture.gs[0]);
    const short=fixture.id==="fee"?["fee when x>=100=>x+5","fee when x<100=>before.result"]:[fixture.goal];
    const structured=fixture.id==="fee"?[{function:"fee",when:"x>=100",result:"x+5",forward:true},{function:"fee",when:"x<100",result:"before.result",forward:true}]:[{function:"can_post",result:fixture.goal.slice("can_post=".length)}];
    assert.deepEqual(compileNativeTask(before,short),compileNativeTask(before,structured));
    const started=performance.now();
    const reference=await repairNativeSource(fixture.gs[0],structured);
    const structuredMs=performance.now()-started;
    assert.equal(reference.receipt.verified,true);
    const sourcePath=join(folder,fixture.id+"-direct-input.gs"),candidatePath=join(folder,fixture.id+"-direct-candidate.gs");
    writeFileSync(sourcePath,fixture.gs[0]);
    const start=performance.now();
    const stdout=execFileSync(process.execPath,[cli,"native-repair",sourcePath,...short,"--output",candidatePath],{encoding:"utf8",timeout:30000});
    const elapsedMs=performance.now()-start,receipt=JSON.parse(stdout);
    assert.equal(receipt.verified,true);
    assert.equal(receipt.semanticHash,reference.receipt.semanticHash);
    assert.equal(receipt.goalsHash,reference.receipt.goalsHash);
    assert.equal(readFileSync(sourcePath,"utf8"),fixture.gs[0]);
    const candidate=compileNative(readFileSync(candidatePath,"utf8"));
    assert.equal(candidate.semanticHash,receipt.semanticHash);
    let checked=0;
    for(const c of fixture.cases){
      const args=Object.fromEntries(c.names.map((name,i)=>[name,typeof c.values[i]==="string"?BigInt(c.values[i]):c.values[i]]));
      let observed;
      try{const value=runNativeProgram(candidate,c.name,args);observed=typeof value==="bigint"?value.toString():value;}
      catch(error){if(error.message==="GS precondition failed for "+c.name)observed=null;else throw error;}
      assert.equal(observed,c.expected[1],fixture.id+" independent oracle "+checked);checked++;
    }
    reports.push({task:fixture.id,goals:short,goalBytes:{structured:Buffer.byteLength(JSON.stringify(structured)),compact:Buffer.byteLength(JSON.stringify(short))},
      semanticHash:receipt.semanticHash,goalsHash:receipt.goalsHash,verified:receipt.verified,proof:receipt.proof,editedFunctions:receipt.editedFunctions,
      oracleObservations:checked,oracleMismatches:0,structuredInProcessMs:structuredMs,directCliMs:elapsedMs,receiptBytes:Buffer.byteLength(stdout)});
  }
  return {schema:"gs-code/direct-repair-experiment-v1",reports,scope:"Both goal projections have identical canonical task identity and accepted candidate semantics. The direct command uses the existing native proof backend and an independent fixture oracle; input sizes are UTF-8 JSON payload bytes, not model tokens. In-process and CLI timings include different boundaries and are not speedup ratios. No model inference, MCP transport or publication to a shared program store is used for the repair."};
}

// Execute model-generated candidates against a hidden shared oracle. The
// compiler and language runtimes see only disposable data in a namespace.
async function modelComparison({endpoint,fixtures,pythonRunner}){
  const option=(name,fallback)=>process.argv.find(a=>a.startsWith("--"+name+"="))?.slice(name.length+3)??fallback;
  const base=endpoint?new URL(endpoint.endsWith("/")?endpoint:endpoint+"/"):undefined;
  const selected=option("model-task","all"),attempts=Number(option("model-attempts","1"));
  const maxTokens=Number(option("model-max-tokens","320"));
  const disableThinking=process.argv.includes("--model-disable-thinking");
  const tasks=fixtures.filter(f=>selected==="all"||selected===f.id);
  const languages=option("model-languages","gs,python,typescript").split(",");
  assert.ok(tasks.length&&languages.length&&languages.every(l=>["gs","gs-goal","gs-result","gs-result-grammar","python","typescript"].includes(l)));
  assert.ok(Number.isSafeInteger(attempts)&&attempts>0&&Number.isSafeInteger(maxTokens)&&maxTokens>0);
  async function request(path,body){
    const apiKey=process.env.GS_CODE_MODEL_API_KEY;
    const response=await fetch(new URL(path,base),{
      headers:{...(body?{"content-type":"application/json"}:{}),...(apiKey?{authorization:"Bearer "+apiKey}:{})},
      ...(body?{method:"POST",body:JSON.stringify(body)}:{}),redirect:"error",
      signal:AbortSignal.timeout(180000)});
    if(!response.ok)throw new Error("Model API "+response.status);
    return response.json();
  }
  const hints={
    gs:"GS pure typed declarations use fn name(x:int)->int requires x>=0 ensures result>=x = x+1; bool, int (exact integer), true/false, &&, ||, !, condition?yes:no. Keep all existing signatures and contracts. Return complete GS source.",
    "gs-result":"Return only one mathematical expression for the selected function's new output. Use the input names, integers, true/false, &&, ||, !, comparison operators and condition?yes:no. before.result denotes its old output. Do not write a function, assignment, or explanation.",
    "gs-result-grammar":"Return only one mathematical expression for the selected function's new output. Use the input names, integers, true/false, &&, ||, !, comparison operators and condition?yes:no. before.result denotes its old output. Do not write a function, assignment, or explanation.",
    "gs-goal":"Return exactly one GS goal, not a function declaration. The grammar is function=expression for its desired result, or function=>expression to propagate the result change to dependent functions. Use existing argument names, before.result for the old output, true/false, &&, ||, !, and condition?yes:no. Example unrelated to the task: increment=before.result+2.",
    python:"Python 3 exact integers. Keep function names, annotations and ValueError for inadmissible inputs. Return complete Python source without imports.",
    typescript:"TypeScript ES2020 bigint for exact integers (integer literals end in n). Preserve exports, signatures and RangeError for inadmissible inputs. Return complete TypeScript source without imports."
  };
  function extractCode(text){
    // A completed, empty transport reasoning envelope is not program text.
    // Do not rewrite incomplete tags, expressions, or nonempty reasoning.
    const content=text.trim().replace(/^<think>\s*<\/think>\s*/,""),blocks=[...content.matchAll(/```[A-Za-z0-9_-]*[ \t]*\r?\n([\s\S]*?)\r?\n```/g)];
    return (blocks.length===1?blocks[0][1]:content).trim()+"\n";
  }
  function checkOutput(output,cases){
    const expected=cases.map(c=>c.expected[1]);
    if(!Array.isArray(output)||output.length!==expected.length)throw new Error("Wrong number of observations");
    const mismatches=expected.reduce((n,v,i)=>n+Number(v!==output[i]),0);
    return {passed:mismatches===0,observations:expected.length,mismatches};
  }
  const caseInput=cases=>JSON.stringify(cases.map(({name,values})=>({name,values})));
  const nodeRunner=String.raw`import {readFileSync} from "node:fs";
const mod=await import("file:///work/candidate.js");
const out=JSON.parse(readFileSync(0,"utf8")).map(c=>{
  const args=c.values.map(v=>typeof v==="string"?BigInt(v):v);
  try{const value=mod[c.name](...args);return typeof value==="bigint"?value.toString():value;}
  catch(error){if(error instanceof RangeError)return null;throw error;}
});
console.log(JSON.stringify(out));`;
  const gsRunner=String.raw`import {readFileSync} from "node:fs";
import {compileNative,runNativeProgram} from "/gs/src/native-language.mjs";
import {nativeEditDelta,createNativeEditSession} from "/gs/src/native-edit-session.mjs";
import {hashObject} from "/gs/src/snapshot.mjs";
const {baseline,source,goal,cases,goalMode,target}=JSON.parse(readFileSync(0,"utf8"));
const before=compileNative(baseline);
let candidate;
if(goalMode){
  const synthesis=await createNativeEditSession({program:before,proofSpace:false});
  try{
    const requested=goalMode==="result"?{function:target.name,result:source.trim(),forward:target.forward}:source.trim();
    const result=await synthesis.repair({expectedRevision:0,goals:[requested],brief:true});
    if(result.status!=="solution")throw Error("Goal synthesis returned "+result.status);
    candidate=(await synthesis.export({expectedRevision:0,id:result.preview.id,format:"ir"})).program;
  }finally{await synthesis.close();}
}else candidate=compileNative(source);
const signatures=program=>program.functions.map(({name,parameters,resultType,requires,ensures})=>({name,parameters,resultType,requires,ensures}));
if(hashObject(signatures(before))!==hashObject(signatures(candidate)))throw Error("Existing signatures or contracts changed");
const session=await createNativeEditSession({program:before,proofSpace:false});
let proof;
try{
  const intendedChanges=goal.startsWith("fee=>")?["fee","display"]:["can_post"];
  const preview=await session.preview({expectedRevision:0,operations:nativeEditDelta(before,candidate),goals:[goal],intendedChanges,limit:0});
  proof={contracts:preview.status,task:preview.taskGoals?.status,unexpectedChanges:preview.behaviorImpact?.unexpectedChanges};
  if(proof.contracts==="proven"&&proof.task==="proven"&&proof.unexpectedChanges===0)
    await session.accept({expectedRevision:0,id:preview.id,brief:true});
}finally{await session.close();}
const output=cases.map(c=>{
  const args=Object.fromEntries(c.names.map((name,k)=>[name,typeof c.values[k]==="string"?BigInt(c.values[k]):c.values[k]]));
  try{const v=runNativeProgram(candidate,c.name,args);return typeof v==="bigint"?v.toString():v;}
  catch(error){if(error.message==="GS precondition failed for "+c.name)return null;throw error;}
});
console.log(JSON.stringify({proof,output}));`;
  function sandbox(dir,command,args,{input,typescript=false,gs=false}={}){
    const systemPaths=["/usr","/lib","/lib64"].filter(existsSync);
    const bindings=systemPaths.flatMap(p=>["--ro-bind",p,p]);
    const root=fileURLToPath(new URL("../",import.meta.url));
    const tsRoot=join(root,"node_modules/typescript");
    const gsBindings=["src","node_modules","package.json","package-lock.json"].flatMap(p=>["--ro-bind",join(root,p),"/gs/"+p]);
    return execFileSync("bwrap",["--unshare-all","--die-with-parent","--new-session",...bindings,
      "--proc","/proc","--dev","/dev","--tmpfs","/tmp","--clearenv","--setenv","PATH","/usr/bin",
      "--bind",dir,"/work","--chdir","/work",
      ...(typescript?["--ro-bind",tsRoot,"/typescript"]:[]),...(gs?gsBindings:[]),"--cap-drop","ALL",command,...args],
      {input,encoding:"utf8",timeout:20000,maxBuffer:16*1024*1024});
  }
  sandbox(folder,"/usr/bin/true",[]);
  function evaluate(fixture,language,source){
    const dir=mkdtempSync(join(folder,"candidate-"));
    try{
      if(language==="gs"||language==="gs-goal"||resultMode(language)){
        const result=JSON.parse(sandbox(dir,"/usr/bin/node",["--max-old-space-size=256","--input-type=module","-e",gsRunner],
          {gs:true,input:JSON.stringify({baseline:fixture.gs[0],source,goal:fixture.goal,
            goalMode:resultMode(language)?"result":language==="gs-goal",
            target:resultMode(language)?targetOf(fixture):undefined,
            cases:fixture.cases.map(({name,names,values})=>({name,names,values}))})}));
        const {proof,output}=result,verdict=checkOutput(output,fixture.cases);
        return {...verdict,proof,passed:verdict.passed&&proof.contracts==="proven"&&proof.task==="proven"&&proof.unexpectedChanges===0};
      }
      if(language==="python"){
        writeFileSync(join(dir,"candidate.py"),source);
        const result=sandbox(dir,"/usr/bin/python3",["-I","-B","-c",pythonRunner,"/work/candidate.py"],
          {input:caseInput(fixture.cases)});
        return checkOutput(JSON.parse(result),fixture.cases);
      }
      writeFileSync(join(dir,"candidate.ts"),source);
      writeFileSync(join(dir,"package.json"),'{"type":"module"}\n');
      sandbox(dir,"/usr/bin/node",["--max-old-space-size=256","/typescript/bin/tsc","--strict","--target","ES2020","--module","ES2020",
        "--skipLibCheck","--outDir","/work","/work/candidate.ts"],{typescript:true});
      const result=sandbox(dir,"/usr/bin/node",["--max-old-space-size=256","--input-type=module","-e",nodeRunner],
        {input:caseInput(fixture.cases)});
      return checkOutput(JSON.parse(result),fixture.cases);
    }finally{rmSync(dir,{recursive:true,force:true});}
  }
  // Target-selected expressions avoid declaration and function-name generation.
  // The optional grammar is an experimental scalar subset, not a GS restriction.
  const resultMode=language=>language==="gs-result"||language==="gs-result-grammar";
  function targetOf(fixture){
    const match=fixture.goal.match(/^([A-Za-z_][A-Za-z_0-9]*)(=>|=)/);
    assert.ok(match,"Expected scalar result fixture");
    const fn=compileNative(fixture.gs[0]).functions.find(f=>f.name===match[1]);
    const {name,parameters,resultType}=fn;
    return {name,parameters,resultType,forward:match[2]==="=>",
      previousDeclaration:renderNativeDeclaration(fn,{mode:"implementation",compact:true})};
  }
  function resultExpression(fixture){return fixture.goal.replace(/^[A-Za-z_][A-Za-z_0-9]*(=>|=)/,"");}
  function scalarGrammar(target){
    const scope=[...target.parameters,{name:"before.result",type:target.resultType}];
    assert.ok(scope.every(p=>p.type==="int"||p.type==="bool"),"Scalar grammar experiment");
    const literals=type=>scope.filter(p=>p.type===type).map(p=>JSON.stringify(p.name));
    return [
      "root ::= ws "+(target.resultType==="bool"?"b-expr":"i-expr")+" ws",
      'ws ::= [ \\t\\r\\n]*',
      'b-expr ::= b-term (ws "||" ws b-term)*',
      'b-term ::= b-atom (ws "&&" ws b-atom)*',
      'b-atom ::= "!" ws b-atom | "(" ws b-expr ws ")" | b-value | i-sum ws cmp ws i-sum',
      'b-value ::= '+['"true"','"false"',...literals("bool")].join(" | "),
      'cmp ::= "==" | "!=" | "<=" | ">=" | "<" | ">"',
      'i-expr ::= i-sum | b-expr ws "?" ws i-expr ws ":" ws i-expr',
      'i-sum ::= i-product (ws ("+" | "-") ws i-product)*',
      'i-product ::= i-atom (ws "*" ws i-atom)*',
      'i-atom ::= '+['integer','"-" ws i-atom','"(" ws i-expr ws ")"',...literals("int")].join(" | "),
      'integer ::= "0" | [1-9] [0-9]*'
    ].join("\n");
  }
  // The reference answers are checked, but never included in model prompts.
  // A harness failure must not be attributed to a language or the model.
  const preflight=[];
  for(const fixture of tasks)for(const language of languages){
    const verdict=evaluate(fixture,language,resultMode(language)?resultExpression(fixture):language==="gs-goal"?fixture.goal:fixture[language][1]);
    assert.equal(verdict.passed,true,JSON.stringify({fixture:fixture.id,language,verdict}));
    preflight.push({task:fixture.id,language,...verdict});
  }
  if(process.argv.includes("--model-verify-harness"))return {schema:"gs-code/model-harness-preflight-v1",preflight};
  if(!base)throw new Error("Expected --model-endpoint=<OpenAI-compatible API base URL>");
  const model=option("model",undefined)??(await request("models")).data?.[0]?.id;
  if(typeof model!=="string"||!model)throw new Error("No model ID returned");
  const preciseTask={
    posting:"For admitted inputs, return true whenever confirmed is true, regardless of the comparison of bid and offer. When confirmed is false, return true exactly if bid is positive and strictly less than offer. Otherwise return false. Preserve the existing rejection of negative bids and nonpositive offers.",
    fee:"For nonnegative x, fee returns x plus 5 when x is at least 100, otherwise x plus 10. display must reflect fee. independent must still return x. Preserve rejection of negative inputs."
  };
  const diagnostic=error=>{
    const lines=String(error.stderr||error.stdout||error.message||error).split("\n").filter(Boolean);
    return (lines.find(line=>/^(?:[A-Za-z]+Error:|Error:)|error TS\d+:/.test(line))??lines[0]??"Evaluation failed").slice(0,300);
  };
  const reports=[];
  for(const [index,fixture] of tasks.entries()){
    const order=[...languages.slice(index%languages.length),...languages.slice(0,index%languages.length)];
    for(const language of order){
      const target=resultMode(language)?targetOf(fixture):undefined;
      const context=target?"Selected function and its current definition:\n"+target.previousDeclaration+"\nReturn the desired new output, not a change to add to it.":
        "Existing source:\n"+fixture[language==="gs-goal"?"gs":language][0];
      const messages=[{role:"system",content:"You are implementing a small precise software change. Follow the requested output format exactly. Do not include explanations or tool calls."},
        {role:"user",content:preciseTask[fixture.id]+"\n"+hints[language]+"\n"+context}];
      const runs=[];
      for(let attempt=0;attempt<attempts;attempt++){
        const started=performance.now();
        const response=await request("chat/completions",{model,messages,temperature:0,seed:34871,max_tokens:maxTokens,stream:false,
          ...(language==="gs-result-grammar"?{grammar:scalarGrammar(target)}:{}),
          ...(disableThinking?{reasoning_format:"none",reasoning_budget:0,chat_template_kwargs:{enable_thinking:false}}:{})});
        const choice=response.choices?.[0],content=choice?.message?.content;
        if(typeof content!=="string")throw new Error("Model did not return text");
        const source=extractCode(content),inferenceMs=performance.now()-started,checkStart=performance.now();
        let verdict;
        try{verdict=await evaluate(fixture,language,source);}
        catch(error){verdict={passed:false,error:diagnostic(error)};}
        const usage=response.usage;
        const run={attempt:attempt+1,finishReason:choice.finish_reason,
          ...(typeof choice.message.reasoning_content==="string"?{separateReasoningBytes:Buffer.byteLength(choice.message.reasoning_content)}:{}),
          tokens:usage?{prompt:usage.prompt_tokens??null,completion:usage.completion_tokens??null,total:usage.total_tokens??null}:null,
          inferenceMs:Math.round(inferenceMs),evaluationMs:Math.round(performance.now()-checkStart),
          sourceBytes:Buffer.byteLength(source),...verdict,
          ...(process.argv.includes("--messages")?{source}:{})};
        runs.push(run);
        console.error(JSON.stringify({task:fixture.id,language,...run,source:undefined}));
        if(verdict.passed)break;
        messages.push({role:"assistant",content},{role:"user",content:"Independent verification failed: "+
          (verdict.error??(verdict.mismatches+" observations differed or the required GS proof was not established"))+
          (resultMode(language)?". Return only a corrected mathematical expression.":language==="gs-goal"?". Return a corrected single GS goal.":". Return a corrected complete source file.")});
      }
      const sum=key=>runs.every(r=>typeof r.tokens?.[key]==="number")?runs.reduce((n,r)=>n+r.tokens[key],0):null;
      reports.push({task:fixture.id,language,success:runs.at(-1).passed,attempts:runs.length,
        tokens:{prompt:sum("prompt"),completion:sum("completion"),total:sum("total")},
        inferenceMs:runs.reduce((n,r)=>n+r.inferenceMs,0),runs});
    }
  }
  return {schema:"gs-code/actual-model-edit-experiment-v2",model:basename(model),temperature:0,maxTokens,attempts,disableThinking,preflight,reports,
    scope:"Actual model responses to identical source-edit tasks, language-specific syntax guidance and a hidden shared oracle. API usage tokens are reported without estimation; failures are retained. GS additionally requires native contract and task proof. Candidate execution uses a disposable Linux namespace with read-only compiler/runtime inputs and no network. The optional gs-goal arm measures goal-directed synthesis. Target-selected gs-result and gs-result-grammar arms supply only result expressions with an optional scalar grammar derived from the typed signature. These are assisted target-selection experiments, not direct source authoring. This is a source-edit pilot, not autonomous application development or a general language ranking."};
}
try{
  const forward=process.argv.find(arg=>arg.startsWith("--forward="));
  const projection=process.argv.find(arg=>arg.startsWith("--projection-depth="));
  const component=process.argv.find(arg=>arg.startsWith("--component-count="));
  if(process.argv.includes("--direct-repair")||process.argv.includes("--cross-language")||process.argv.includes("--model-verify-harness")||process.argv.some(a=>a.startsWith("--model-endpoint="))){
    console.log(JSON.stringify(await crossLanguage(),null,2));
  }else if(component!==undefined){
    const count=Number(component.slice("--component-count=".length));
    if(!Number.isSafeInteger(count)||count<1)throw new Error("Expected a positive observation count per component");
    const roots=[{name:"fee",old:10,next:7},{name:"tax",old:20,next:15}];
    const groups=roots.map(root=>({...root,names:[root.name,...Array.from({length:count-1},(_,i)=>root.name+"_view"+i)]}));
    const declarations=groups.flatMap(g=>[
      "fn "+g.name+"(x:int)->int ensures true=x+"+g.old+";",
      ...g.names.slice(1).map(name=>"fn "+name+"(x:int)->int ensures true="+g.name+"(x);")
    ]);
    declarations.push("fn stable(x:int)->int ensures result==x=x;");
    const source=declarations.join("\n"),old=compileNative(source);
    let updated=source;
    for(const g of groups)updated=updated.replace("fn "+g.name+"(x:int)->int ensures true=x+"+g.old+";",
      "fn "+g.name+"(x:int)->int ensures true=x+"+g.next+";");
    const candidate=compileNative(updated);
    const goals={
      explicit:groups.flatMap(g=>g.names.map(name=>name+"=x+"+g.next)),
      forward:groups.map(g=>g.name+"=>x+"+g.next)
    };
    assert.deepEqual(compileNativeTask(old,goals.explicit),compileNativeTask(old,goals.forward));
    writeFileSync(file,JSON.stringify(old));
    const editedFunctions=roots.map(r=>r.name);
    for(const mode of ["explicit","forward"])await measure(mode,{count:count*2,expected:candidate,goals,
      editedFunctions,candidates:1,options:{maxCandidates:1,reuseResearch:false}});
    console.log(JSON.stringify({schema:"gs-code/component-edit-experiment-v1",components:roots.length,
      observations:count*2,functions:old.functions.length,editedFunctions,
      preservedDeclarations:old.functions.length-editedFunctions.length,candidates:1,
      goals:goals.forward,semanticHash:candidate.semanticHash,previewId,results,
      scope:"Two independent pure calculation components and their direct forwarding observations. The same expanded task, verified candidate and accepted semantic identity are used in both modes. Tool payload bytes exclude discovery, session initialization and model inference.",
      ...(process.argv.includes("--messages")?{messages}:{})},null,2));
  }else if(projection!==undefined){
    const depth=Number(projection.slice("--projection-depth=".length));
    if(!Number.isSafeInteger(depth)||depth<1)throw new Error("Expected a positive projection depth");
    const declarations=["fn fee(x:int) -> int ensures result>=x = x+1;"];
    for(let i=0;i<depth;i++)
      declarations.push("fn p"+i+"(x:int) -> int ensures true = "+(i?"p"+(i-1):"fee")+"(x+x);");
    declarations.push("fn independent(x:int) -> int ensures result>=x = x+1;");
    const source=declarations.join("\n"),old=compileNative(source);
    const candidate=compileNative(source.replace("x+1;","x+2;"));
    const started=performance.now(),task=compileNativeTask(old,["fee=>x+2"]);
    const compileMs=performance.now()-started;
    const goals={explicit:task.goals,forward:["fee=>x+2"]};
    assert.deepEqual(compileNativeTask(old,goals.explicit),task);
    const last=task.goals.at(-1);
    const graphStats=last.graph?nativeExpressionGraphStats(last.graph):undefined;
    writeFileSync(file,JSON.stringify(old));
    for(const mode of ["explicit","forward"])await measure(mode,{count:depth+1,expected:candidate,goals});
    console.log(JSON.stringify({projectionDepth:depth,observations:depth+1,functions:depth+2,
      graphGoals:task.goals.filter(g=>g.graph).length,taskBytes:Buffer.byteLength(JSON.stringify(task)),
      compileMs,expandedLastGoalNodes:(2n**BigInt(depth+1)+4n).toString(),
      ...(graphStats?{lastGraphNodes:graphStats.nodes,lastGraphBytes:graphStats.graphBytes}:{}),
      goal:goals.forward[0],semanticHash:candidate.semanticHash,previewId,results,
      scope:"One synthetic doubling chain; tool time excludes session initialization and model inference. Expanded node count is calculated, not allocated.",
      ...(process.argv.includes("--messages")?{messages}:{})},null,2));
  }else if(forward!==undefined){
    const count=Number(forward.slice("--forward=".length));
    if(!Number.isSafeInteger(count)||count<1)throw new Error("Expected a positive observation count");
    const names=["fee",...Array.from({length:count-1},(_,i)=>"observation"+i)];
    const tail=names.slice(1).map(n=>"fn "+n+"(x:int) -> int ensures result>=x = fee(x);").join("\n")+
      "\nfn independent(x:int) -> int ensures result>=x = x+10;";
    const signature="fn fee(x:int) -> int ensures result>=x = ";
    const old=compileNative(signature+"x+10;\n"+tail);
    const candidate=compileNative(signature+"x>=100?x+5:x+10;\n"+tail);
    const expression="x>=100?x+5:before.result";
    const goals={explicit:names.map(n=>n+"="+expression),forward:["fee=>"+expression]};
    assert.deepEqual(compileNativeTask(old,goals.explicit),compileNativeTask(old,goals.forward));
    writeFileSync(file,JSON.stringify(old));
    for(const mode of ["explicit","forward"])await measure(mode,{count,expected:candidate,goals});
    console.log(JSON.stringify({observations:count,functions:count+1,goal:goals.forward[0],
      semanticHash:candidate.semanticHash,previewId,results,
      ...(process.argv.includes("--messages")?{messages}:{})},null,2));
  }else{
    writeFileSync(file,JSON.stringify(baseline));
    for(const mode of modes)await measure(mode);
    console.log(JSON.stringify({goal:compact,semanticHash:expected.semanticHash,previewId,results,
      ...(process.argv.includes("--runtime")?{runtime:await runtime(expected)}:{}),
      ...(process.argv.includes("--messages")?{messages}:{})},null,2));
  }
}finally{rmSync(folder,{recursive:true,force:true});}
