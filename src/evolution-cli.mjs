import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {openEvolutionStore,readEvolutionCatalog,writeEvolutionCatalog} from "./evolution.mjs";
export const evolutionUsage="evolution <store> contribute <request.json> | trial <request.json> | propose <request.json> | experiment <request.json> | verify <experiment-id> [--fresh] | observe <request.json> | find [query.json] | research [query.json] | agenda [query.json] | advance [query.json] | related <request.json> | compare <request.json> | get <id> | export <proposal-id> | import <bundle.json> | catalog-import <directory> | catalog-export <proposal-id> <directory> | catalog-check <directory>";
export async function runEvolutionCli(directory,args){
  const [command,...rest]=args;
  const json=file=>JSON.parse(readFileSync(file,"utf8"));
  if(command==="catalog-check"&&rest.length===1){
    // Verify the public catalog from scratch; no permanent cache is needed.
    const temporary=mkdtempSync(path.join(tmpdir(),"gs-evolution-check-"));
    try{return await openEvolutionStore(temporary).importBundle(readEvolutionCatalog(rest[0]));}
    finally{rmSync(temporary,{recursive:true,force:true});}
  }
  const valid=(["contribute","trial","propose","experiment","observe","related","compare","get","export","import","catalog-import"].includes(command)&&rest.length===1)||
    ["find","research","agenda","advance"].includes(command)&&rest.length<=1||command==="verify"&&(rest.length===1||rest.length===2&&rest[1]==="--fresh")||
    command==="catalog-export"&&rest.length===2;
  if(!valid)throw new Error(evolutionUsage);
  const store=openEvolutionStore(directory);
  switch(command){
    case "contribute":return store.contribute(json(rest[0]));
    case "trial":return store.trial(json(rest[0]));
    case "propose":return store.propose(json(rest[0]));
    case "experiment":return store.experiment(json(rest[0]));
    case "observe":return store.observe(json(rest[0]));
    case "verify":return store.verify(rest[0],{fresh:rest[1]==="--fresh"});
    case "find":return store.find(rest.length?json(rest[0]):{});
    case "research":return store.research(rest.length?json(rest[0]):{});
    case "agenda":return store.agenda(rest.length?json(rest[0]):{});
    case "advance":return store.advance(rest.length?json(rest[0]):{});
    case "related":return store.related(json(rest[0]));
    case "compare":return store.compare(json(rest[0]));
    case "get":return store.get(rest[0]);
    case "export":return store.exportBundle(rest[0]);
    case "import":return store.importBundle(json(rest[0]));
    case "catalog-import":return store.importBundle(readEvolutionCatalog(rest[0]));
    case "catalog-export":return writeEvolutionCatalog(rest[1],store.exportBundle(rest[0]));
  }
}
