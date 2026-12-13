import {readFileSync} from "node:fs";
import {engine,analyze,impact} from "./graph.mjs";
import {compare,context} from "./change.mjs";
import {verifyBehavior} from "./behavior.mjs";
import {compileContract,contractRequest,verifyContract} from "./contracts.mjs";
import {assessContractChange} from "./assessment.mjs";
import {selectFlow,traceFlow} from "./flow.mjs";
const [command,input,...args]=process.argv.slice(2);
const usage="Usage: gs-code providers | analyze <manifest-or-tsconfig> | impact <manifest-or-tsconfig> <file> [...] | context <manifest-or-tsconfig> <file> [line] [column] | flow <manifest-or-tsconfig> <file> <symbol> | trace-flow <manifest-or-tsconfig> <port-id> [forward|backward] | compare <before.json> <after.json> | plan <contract.json> | request <contract.json> | assess-contract <before.json> <after.json> <contract.json> <baseline-observations.json> <candidate-observations.json> <before-bindings.json> [after-bindings.json] | verify-contract <before.json> <after.json> <contract.json> <baseline-observations.json> <candidate-observations.json> | verify <before.json> <after.json> <oracle.json> <baseline-observations.json> <candidate-observations.json>";
try {
  if(command==="--help"||command==="help"){console.log(usage);process.exit(0);}
  if(command==="providers"&&!input){console.log(JSON.stringify(engine.listProviders(),null,2));process.exit(0);}
  if (!input) throw new Error(usage);
  let result,diagnostics=[];
  const json=file=>JSON.parse(readFileSync(file,"utf8"));
  if(["plan","request"].includes(command)&&args.length===0) {
    const plan=compileContract(json(input));
    result=command==="plan"?plan:contractRequest(plan);
  } else if(command==="assess-contract"&&(args.length===5||args.length===6)) {
    result=assessContractChange(json(input),...args.map(json));
    if(result.status!=="passed") process.exitCode=3;
  } else if(command==="verify-contract"&&args.length===4) {
    result=verifyContract(json(input),...args.map(json));
    if(result.status!=="passed") process.exitCode=3;
  } else if(command==="verify"&&args.length===4) {
    result=verifyBehavior(json(input),...args.map(json));
    if(result.status!=="passed") process.exitCode=3;
  } else if((command==="flow"&&args.length===2)||(command==="trace-flow"&&(args.length===1||args.length===2))) {
    const graph=analyze(input);diagnostics=graph.diagnostics;
    result=command==="flow"?selectFlow(graph,...args):traceFlow(graph,...args);
  } else if(command==="compare"&&args.length===1) {
    const before=JSON.parse(readFileSync(input,"utf8")),after=JSON.parse(readFileSync(args[0],"utf8"));
    result=compare(before,after);diagnostics=result.candidateErrors;
  } else if(["analyze","impact","context"].includes(command)) {
    if(command==="analyze"&&args.length!==0 || command==="impact"&&!args.length ||
       command==="context"&&(args.length<1||args.length>3)) throw new Error(usage);
    const graph=analyze(input);
    diagnostics=graph.diagnostics;
    result=command==="analyze"?graph:command==="impact"?impact(graph,args):
      context(graph,args[0],args[1]===undefined?undefined:Number(args[1]),args[2]===undefined?undefined:Number(args[2]));
  } else throw new Error(usage);
  console.log(JSON.stringify(result,null,2));
  if(diagnostics.some(d=>d.category==="Error")) process.exitCode=2;
} catch(e) {console.error(e.message);process.exitCode=1;}
