import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {openEvolutionStore,readEvolutionCatalog,writeEvolutionCatalog} from "./evolution.mjs";
import {createEvolutionPeerServer} from "./evolution-exchange.mjs";
export const evolutionUsage="evolution <store> contribute <request.json> | trial <request.json> | propose <request.json> | experiment <request.json> | verify <experiment-id> [--fresh] | observe <request.json> | intent <request.json> | review <request.json> | retain [--apply] | context <request.json> | find [query.json] | research [query.json] | agenda [query.json] | quality [query.json] | advance [query.json] | related <request.json> | compare <request.json> | get <id> | export <proposal-id> | import <bundle.json> [--recall <record-id> ...] | catalog-import <directory> | catalog-export <record-id> <directory> | knowledge-publish <directory> | catalog-check <directory> | sync <peer-directory-or-url> [--knowledge] [--mirror directory] | peer-serve <catalog-directory> [port] [host]";
export async function runEvolutionCli(directory,args){
  const [command,...rest]=args;
  const json=file=>JSON.parse(readFileSync(file,"utf8"));
  if(command==="catalog-check"&&rest.length===1){
    // Verify the public catalog from scratch; no permanent cache is needed.
    const temporary=mkdtempSync(path.join(tmpdir(),"gs-evolution-check-"));
    try{return await openEvolutionStore(temporary).importBundle(readEvolutionCatalog(rest[0]));}
    finally{rmSync(temporary,{recursive:true,force:true});}
  }
  if(command==="peer-serve"&&rest.length>=1&&rest.length<=3){
    const port=Number(rest[1]??8765),host=rest[2]??"127.0.0.1";
    if(!Number.isInteger(port)||port<0||port>65535)throw new Error("Invalid GS exchange port");
    const server=createEvolutionPeerServer(rest[0]);
    await new Promise((resolve,reject)=>{
      server.once("error",reject);
      server.listen(port,host,()=>{server.off("error",reject);resolve();});
    });
    console.log(JSON.stringify({schema:"gs-code/evolution-peer-v1",listening:server.address()}));
    await new Promise((resolve,reject)=>{
      server.once("close",resolve);server.once("error",reject);
    });
    return {status:"closed"};
  }
  if(command==="sync"&&rest.length){
    const [peer,...options]=rest,request={peer};
    for(let i=0;i<options.length;i++){
      if(options[i]==="--knowledge"&&request.scope===undefined)request.scope="knowledge";
      else if(options[i]==="--mirror"&&request.mirror===undefined&&options[i+1]&&!options[i+1].startsWith("--"))request.mirror=options[++i];
      else throw new Error(evolutionUsage);
    }
    return openEvolutionStore(directory).sync(request);
  }
  const valid=command==="import"&&rest.length>=3&&rest[1]==="--recall"||command==="retain"&&(rest.length===0||rest.length===1&&rest[0]==="--apply")||(["contribute","trial","propose","experiment","observe","intent","review","context","related","compare","get","export","import","catalog-import","knowledge-publish"].includes(command)&&rest.length===1)||
    ["find","research","agenda","quality","advance"].includes(command)&&rest.length<=1||command==="verify"&&(rest.length===1||rest.length===2&&rest[1]==="--fresh")||
    command==="catalog-export"&&rest.length===2;
  if(!valid)throw new Error(evolutionUsage);
  const store=openEvolutionStore(directory);
  switch(command){
    case "contribute":return store.contribute(json(rest[0]));
    case "trial":return store.trial(json(rest[0]));
    case "propose":return store.propose(json(rest[0]));
    case "experiment":return store.experiment(json(rest[0]));
    case "observe":return store.observe(json(rest[0]));
    case "intent":return store.recordIntent(json(rest[0]));
    case "review":return store.reviewKnowledge(json(rest[0]));
    case "retain":return store.retainKnowledge({apply:rest[0]==="--apply"});
    case "context":return store.intentContext(json(rest[0]));
    case "verify":return store.verify(rest[0],{fresh:rest[1]==="--fresh"});
    case "find":return store.find(rest.length?json(rest[0]):{});
    case "research":return store.research(rest.length?json(rest[0]):{});
    case "agenda":return store.agenda(rest.length?json(rest[0]):{});
    case "quality":return store.quality(rest.length?json(rest[0]):{});
    case "advance":return store.advance(rest.length?json(rest[0]):{});
    case "related":return store.related(json(rest[0]));
    case "compare":return store.compare(json(rest[0]));
    case "get":return store.get(rest[0]);
    case "export":return store.exportBundle(rest[0]);
    case "import":return store.importBundle(json(rest[0]),{recall:rest.slice(2)});
    case "catalog-import":return store.importBundle(readEvolutionCatalog(rest[0]));
    case "catalog-export":return writeEvolutionCatalog(rest[1],store.exportBundle(rest[0]));
    case "knowledge-publish":return store.publishKnowledge({directory:rest[0]});
  }
}
