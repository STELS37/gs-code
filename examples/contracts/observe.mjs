// Fixture-specific runtime bindings. Neither runtime receives expected outcomes.
import {execFileSync} from "node:child_process";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {analyze} from "../../src/graph.mjs";
import {contractRequest,contractReceipt} from "../../src/contracts.mjs";
import {withCompiledWallet} from "../wallet/observe.mjs";

const pythonRunner=fileURLToPath(new URL("../python-wallet/observe_contract.py",import.meta.url));
export function observeContractWallet(root,provider,plan) {
  const manifest=path.join(root,"gs-code.json");
  const graph=analyze(manifest);
  if(graph.diagnostics.some(d=>d.category==="Error")) throw new Error("Fixture has compiler errors");
  const request=contractRequest(plan);
  let observations;
  if(provider==="typescript") {
    observations=withCompiledWallet(path.join(root,"tsconfig.json"),(built,{debit,preview})=>{
      if(built.snapshotHash!==graph.snapshotHash)throw new Error("Analysis/build source mismatch");
      const operations=new Map([["wallet.debit",debit],["wallet.preview",preview]]);
      return request.cases.map(({id,operation,args})=>{
        const run=operations.get(operation);
        if(!run)throw new Error("Unknown fixture operation: "+operation);
        let outcome;
        try {outcome={kind:"return",value:run(args.balance,args.amount)};}
        catch(e) {outcome={kind:"throw",name:e.name==="Error"&&e.message==="invalid debit"?"InvalidDebit":e.name,message:e.message};}
        return {id,outcome};
      });
    });
  } else if(provider==="python") {
    observations=JSON.parse(execFileSync("python3",["-I","-B",pythonRunner,root],{
      input:JSON.stringify(request),encoding:"utf8",timeout:30000,maxBuffer:16*1024*1024
    }));
  } else throw new Error("Unsupported fixture runtime: "+provider);
  if(analyze(manifest).snapshotHash!==graph.snapshotHash)throw new Error("Fixture source changed during observation");
  return {graph,receipt:contractReceipt(graph,plan,observations)};
}
