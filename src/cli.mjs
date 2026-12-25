#!/usr/bin/env node
import {nativeValueType,encodeNativeValue} from "./native-values.mjs";
import {readFileSync,writeFileSync} from "node:fs";
const [operation,input,...args]=process.argv.slice(2);
const command=operation==="init"?"native-store-init":operation;
const usage="Usage: gs-code native-submit <native-directory> <request.json|-> [--solver auto|native|z3] [--evolution-store directory] [--catalog directory] | native-converge <native-directory> [request.json|->] [--solver auto|native|z3] [--evolution-store directory] [--catalog directory] | native-http-linux <handler.gs> <entry> <executable> [--options <options.json>] | native-http-linux-check <handler.gs> <entry> <executable> [--options <options.json>] | native-relations-ir <model.gs-or-json> | native-relations-init <model.gs-or-json> <directory> <initial.json> | native-relations-checkpoint <model.gs-or-json> <directory> | native-app-ir <model.gs-or-json> | native-app-terminal <model.gs-or-json> <database> [--solver name] | native-app-desktop <model.gs-or-json> <database> [--solver name] | native-app-raster <model.gs-or-json> <database> <scene-id> <output.png> [--width N] [--height N] [--background RGB(A)] | native-app-checkpoint <model.gs-or-json> <directory> [--state-backend tree] | native-app-checkpoint-query <model.gs-or-json> <directory> <request.json> | native-app-init <model.gs-or-json> <database> [<state.json>] [--state-backend tree] [--proof-cache private-directory] [--solver auto|native|z3] | native-app-serve <model.gs-or-json> <database> <port> [--versioned] [--evolution-mapping mapping.json] [--state-backend tree] [--checkpoint-token token.json] [--proof-cache private-directory] [--solver auto|native|z3] | native-state-check <model.gs-or-json> [--proof-cache private-directory] [--solver auto|native|z3] | native-state-run <model.gs-or-json> <state.json> <operation> <arguments.json> | native-state-init <model.gs-or-json> <directory-or-database> [<state.json>] [--state-backend tree] | native-state-evolve <target-model> <source-model> <source-store> <destination> [--mapping mapping.json] [--preview] [--source-state-backend tree] [--state-backend tree|native] [--expected-revision n] [--expected-state-hash hash] [--solver auto|native|z3] | native-state-migrate <model.gs-or-json> <source-store> <destination-directory> [--state-backend tree] | native-state-checkpoint <model.gs-or-json> <directory> [--state-backend tree] | native-state-prune <model.gs-or-json> <directory> <first-retained-revision> | native-state-status <model.gs-or-json> <database> [--state-backend tree] | native-state-preview <model.gs-or-json> <database> <request.json> [--state-backend tree] | native-state-apply <model.gs-or-json> <database> <request.json> [--state-backend tree] | native-store-init <directory-or-database> [<source.gs-or-json> [--graph|--ir]] | native-store-init <native-directory> --selfhost | native-store-migrate <source-store> <destination-directory> | native-store-export <database> [revision] | native-store-export <database> --modules [source.gs [revision [base-revision]]] (or --modules [revision]) | native-store-stats <database> | native-store-storage <directory> | native-store-compact <directory> | native-ir <source.gs> [--graph] | native-certificate <source.gs> <function> | native-certificate-check <source.gs> <function> <certificate.json> [--refutation-kernel host|gs-wasm] | native-relation-certificate-check <before.gs> <after.gs> <bundle.json> [--refutation-kernel host|gs-wasm] | native-source-view <source.gs> [profile.json] | native-source-import <localized.gs> [profile.json] | native-source-switch <localized.gs> <current-profile.json> <next-profile.json> | native-source-translation <source.gs> <profile.json> [response.json] | native-source-knowledge [request.json] | native-render <program.json> | native-physical-batch-plan <model.gs-or-json> <request.json> | native-physical-batch-check <model.gs-or-json> <request.json> | native-physical-batch-run <model.gs-or-json> <request.json> | native-physical-ir <model.gs-or-json> [--memory map.json] | native-physical <model.gs-or-json> [--baseline] [--target target] [--memory map.json] | native-physical-emit <model.gs-or-json> <raw.bin> [--baseline] [--target target] [--memory map.json] | native-physical-check <model.gs-or-json> <raw.bin> [--target target] [--memory map.json] | native-physical-run <model.gs-or-json> <request.json> [--memory map.json] | native-machine <source.gs> <function> [--target x86_64-sysv|armv7m-thumb] [--proof-cache private-directory] | native-emit-thumb <source.gs> <function> [--proof-cache private-directory] | native-emit-x86 <source.gs> <function> [--proof-cache private-directory] | native-machine-region-check <source.gs> <function> <raw.bin> | native-machine-check <source.gs> <function> <raw.bin> <32|64> <signed|unsigned> [--target x86_64-sysv|armv7m-thumb] [--proof-cache private-directory] | native-linux <source.gs> <function> <executable> [--isolate] [--proof-cache private-directory] | native-linux-check <source.gs> <function> <executable> [--isolate] [--proof-cache private-directory] | native-deployment <directory> <trust.json> <status|check|activate|recover|recover-last|run> [request.json] | native-linux-sign <source.gs> <function> <executable> <signing.json> <envelope.json> | native-linux-signature-check <source.gs> <function> <executable> <envelope.json> <trust.json> | native-linux-frontend <executable> [--module|--compiler|--observe|--region|--unified|--command] [--isolate] | native-linux-frontend-check <executable> [--module|--compiler|--observe|--region|--unified|--command] [--isolate] | native-firmware <source.gs> <invocations.json> <image.bin> [--test-exit] [--proof-cache private-directory] | native-firmware-check <source.gs> <invocations.json> <image.bin> <manifest.json> [--proof-cache private-directory] | native-emit-js <source.gs> [other.gs ...] | native-optimization <source.gs> [other.gs ...] | native-check-ir <program.json> [--proof-cache private-directory] [--solver auto|native|z3] | native-check <source.gs> [--proof-cache private-directory] [--solver auto|native|z3] | native-repair <source.gs|-> <goal>... [--source | --output <new.gs>] [--evolution-store <directory>] | native-diagnose <source.gs|-> [--cursor N] [--autofix] [--verify] [--repair] [--first-error] [--with dep.gs ...] [--solver auto|native|z3] | native-outline <source.gs|-> [--with dep.gs ...] | native-slice <source.gs|-> --target <fn> [--depth N] [--no-callers] [--with dep.gs ...] | native-run <source.gs> <function> <arguments.json> [--workers auto|N] | providers | analyze <manifest-or-tsconfig> | impact <manifest-or-tsconfig> <file> [...] | context <manifest-or-tsconfig> <file> [line] [column] | flow <manifest-or-tsconfig> <file> <symbol> | trace-flow <manifest-or-tsconfig> <port-id> [forward|backward] | compare <before.json> <after.json> | test-catalog <snapshot.json> <coverage.json> | test-plan <before.json> <after.json> <catalog.json> [baseline-catalog.json] | plan <contract.json> | request <contract.json> | assess-contract <before.json> <after.json> <contract.json> <baseline-observations.json> <candidate-observations.json> <before-bindings.json> [after-bindings.json] | verify-contract <before.json> <after.json> <contract.json> <baseline-observations.json> <candidate-observations.json> | verify <before.json> <after.json> <oracle.json> <baseline-observations.json> <candidate-observations.json>";
try {
  if(command==="--help"||command==="help"){console.log(usage+"\n       init <project-directory> [<source.gs> [--graph|--ir]]\n       guide [topic]\n       guide connect <project-directory>\n       guide selfhost [request JSON or file]\n       evolution <store> <operation> (see evolution --help)\n       native-tensor-ir <model.gs> [--baseline] [--graph] [--placement-profile profile.json]\n       native-tensor-placement-profile <model.gs> <inputs.json> [--samples N] [--linear-capacity-bytes N]\n       native-tensor-batch <model.gs> <request.json> [--evolution-store directory]\n       native-tensor-run <model.gs> <inputs.json> [--baseline] [--backend name] [--no-row-reuse] [--placement-profile profile.json] [--workspace-capacity-bytes N]\n       native-tensor-compare <model.gs> <inputs.json> [--backend name] [--no-row-reuse]\n       native-tensor-pack <model.gs> <inputs.json> <binding> <format> <output.json> [--group-size N] [--budget budget.json]\n       native-tensor-calibrate <model.gs> <calibration.json> [--output packed-binding.json]\n       native-tensor-decoder <model.json> <steps.json>\n       native-gguf-qwen4-prefix <model.gguf> <request.json>\n       native-gguf-recurrent <model.gguf> <request.json>\n       native-gguf-moe <model.gguf> <request.json>\n       native-gguf-info <model.gguf> [--tensors]\n       native-gguf-project <model.gguf> <request.json>\n       native-gguf-generate <model.gguf> <request.json>\n       native-llama2c <checkpoint.bin> <tokenizer.bin> <prompt> [--tokens N] [--backend name] [--execution prepared|prepared-host|prepared-resident|dynamic] [--memory-budget BYTES] [--weight-format name] [--group-size N]\n       migration-plan <manifest> [file]\n       migration-file <source.ts> [function]\n       migration-verify <source.ts> <function> <cases.json>");process.exit(0);}
  if((operation==="--version"||operation==="version")&&!input){console.log(JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version);process.exit(0);}
  if(operation==="init"&&!input)throw new Error("Expected init <project-directory>");
  if(command==="guide"&&input==="connect"){
    if(args.length!==1)throw new Error("Expected guide connect <project-directory>");
    const {nativeAgentConnection}=await import("./agent-guide.mjs");
    console.log(JSON.stringify(nativeAgentConnection(args[0]),null,2));process.exit(0);
  }
  if(command==="guide"&&input==="selfhost"){
    if(args.length>1)throw new Error("Expected optional self-host selection JSON or file");
    const {describeSelfhost}=await import("./selfhost/describe.mjs");
    const selection=args.length?JSON.parse(args[0].trimStart().startsWith("{")?args[0]:readFileSync(args[0],"utf8")):{};
    let intentContext;
    if(selection.includeIntent===true){
      const {openConfiguredEvolution}=await import("./evolution-config.mjs");
      intentContext=(await openConfiguredEvolution())?.intentContext;
    }
    console.log(JSON.stringify(await describeSelfhost(selection,{intentContext}),null,2));process.exit(0);
  }
  if(command==="guide"&&args.length===0){
    const {ecosystemGuide,guideTopics}=await import("./agent-guide.mjs");
    if(input&&!guideTopics.includes(input))throw new Error("Unknown GS guide topic");
    console.log(JSON.stringify(ecosystemGuide({topic:input??"all"}),null,2));process.exit(0);
  }
  if(command==="evolution"){
    const {mkdtempSync,rmSync}=await import("node:fs");
    const {tmpdir}=await import("node:os");
    const pathMod=await import("node:path");
    const {execFileSync}=await import("node:child_process");
    const {fileURLToPath}=await import("node:url");
    const {openEvolutionStore,readEvolutionCatalog,writeEvolutionCatalog}=await import("./evolution.mjs");
    const {createEvolutionPeerServer}=await import("./evolution-exchange.mjs");
    const evolutionUsage="evolution <store> contribute <request.json> | trial <request.json> | propose <request.json> | experiment <request.json> | verify <experiment-id> [--fresh] | observe <request.json> | intent <request.json> | review <request.json> | retain [--apply] | context <request.json> | find [query.json] | research [query.json] | agenda [query.json] | quality [query.json] | advance [query.json] | related <request.json> | compare <request.json> | get <id> | export <proposal-id> | import <bundle.json> [--recall <record-id> ...] | catalog-import <directory> | catalog-export <record-id> <directory> | knowledge-publish <directory> | catalog-check <directory> | sync <peer-directory-or-url> [--knowledge] [--mirror directory] | peer-serve <catalog-directory> [port] [host]";
    if(input==="--help"||!input){console.log(evolutionUsage);process.exit(0);}
    const sfElf=fileURLToPath(new URL("../selfhost-pure-gs/src-clusters/snapshot-fragment-zero-libc/gs_snapshot_fragment.elf",import.meta.url));
    const runEvolutionCli=async(directory,evArgs)=>{
      const [evCmd,...rest]=evArgs;
      const evJson=file=>JSON.parse(readFileSync(file,"utf8"));
      if(evCmd==="catalog-check"&&rest.length===1){
        const temporary=mkdtempSync(pathMod.default.join(tmpdir(),"gs-evolution-check-"));
        try{return await openEvolutionStore(temporary).importBundle(readEvolutionCatalog(rest[0]));}
        finally{rmSync(temporary,{recursive:true,force:true});}
      }
      if(evCmd==="peer-serve"&&rest.length>=1&&rest.length<=3){
        const port=Number(rest[1]??8765),host=rest[2]??"127.0.0.1";
        if(!Number.isInteger(port)||execFileSync(sfElf,["check-port",String(port)],{encoding:"utf8",env:{PATH:""}}).trim()!=="OK")
          throw new Error("Invalid GS exchange port");
        const server=createEvolutionPeerServer(rest[0]);
        await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(port,host,()=>{server.off("error",reject);resolve();});});
        console.log(JSON.stringify({schema:"gs-code/evolution-peer-v1",listening:server.address()}));
        await new Promise((resolve,reject)=>{server.once("close",resolve);server.once("error",reject);});
        return {status:"closed"};
      }
      if(evCmd==="sync"&&rest.length){
        const [peer,...options]=rest,request={peer};
        for(let i=0;i<options.length;i++){
          if(options[i]==="--knowledge"&&request.scope===undefined)request.scope="knowledge";
          else if(options[i]==="--mirror"&&request.mirror===undefined&&options[i+1]&&!options[i+1].startsWith("--"))request.mirror=options[++i];
          else throw new Error(evolutionUsage);
        }
        return openEvolutionStore(directory).sync(request);
      }
      const valid=evCmd==="import"&&rest.length>=3&&rest[1]==="--recall"||evCmd==="retain"&&(rest.length===0||rest.length===1&&rest[0]==="--apply")||(["contribute","trial","propose","experiment","observe","intent","review","context","related","compare","get","export","import","catalog-import","knowledge-publish"].includes(evCmd)&&rest.length===1)||
        ["find","research","agenda","quality","advance"].includes(evCmd)&&rest.length<=1||evCmd==="verify"&&(rest.length===1||rest.length===2&&rest[1]==="--fresh")||
        evCmd==="catalog-export"&&rest.length===2;
      if(!valid)throw new Error(evolutionUsage);
      const store=openEvolutionStore(directory);
      switch(evCmd){
        case "contribute":return store.contribute(evJson(rest[0]));
        case "trial":return store.trial(evJson(rest[0]));
        case "propose":return store.propose(evJson(rest[0]));
        case "experiment":return store.experiment(evJson(rest[0]));
        case "observe":return store.observe(evJson(rest[0]));
        case "intent":return store.recordIntent(evJson(rest[0]));
        case "review":return store.reviewKnowledge(evJson(rest[0]));
        case "retain":return store.retainKnowledge({apply:rest[0]==="--apply"});
        case "context":return store.intentContext(evJson(rest[0]));
        case "verify":return store.verify(rest[0],{fresh:rest[1]==="--fresh"});
        case "find":return store.find(rest.length?evJson(rest[0]):{});
        case "research":return store.research(rest.length?evJson(rest[0]):{});
        case "agenda":return store.agenda(rest.length?evJson(rest[0]):{});
        case "quality":return store.quality(rest.length?evJson(rest[0]):{});
        case "advance":return store.advance(rest.length?evJson(rest[0]):{});
        case "related":return store.related(evJson(rest[0]));
        case "compare":return store.compare(evJson(rest[0]));
        case "get":return store.get(rest[0]);
        case "export":return store.exportBundle(rest[0]);
        case "import":return store.importBundle(evJson(rest[0]),{recall:rest.slice(2)});
        case "catalog-import":return store.importBundle(readEvolutionCatalog(rest[0]));
        case "catalog-export":return writeEvolutionCatalog(rest[1],store.exportBundle(rest[0]));
        case "knowledge-publish":return store.publishKnowledge({directory:rest[0]});
      }
    };
    console.log(JSON.stringify(await runEvolutionCli(input,args),null,2));process.exit(0);
  }
  if(command==="providers"&&!input){const {engine}=await import("./graph.mjs");console.log(JSON.stringify(engine.listProviders(),null,2));process.exit(0);}
  if (!input) throw new Error(usage);
  let result,diagnostics=[],raw=false;
  const json=file=>JSON.parse(readFileSync(file,"utf8"));
  const applicationSource=async file=>(await import("./native-application-source.mjs")).readNativeApplicationSource(file);
  const stateModel=async file=>(await import("./native-projection.mjs")).compileNativeApplicationModel(await applicationSource(file)).state;
  const releaseTrust=async(config,configPath)=>{
    const {createPublicKey}=await import("node:crypto"),{resolve,dirname}=await import("node:path");
    const file=value=>{
      if(typeof value!=="string"||!value)throw new Error("Expected a release key file path");
      return resolve(dirname(configPath),value);
    };
    if(!Array.isArray(config.keys)||!config.keys.length)throw new Error("Expected release keys");
    const trustedPublicKeys=config.keys.map(value=>{
      const data=readFileSync(file(value));
      try{return createPublicKey(data);}catch{return createPublicKey({key:data,format:"der",type:"spki"});}
    });
    return {channel:config.channel,minimumRevision:config.minimumRevision,verification:config.verification,trustedPublicKeys,signatureBackend:config.signatureBackend};
  };
  // A CLI invocation owns the process-level disposable resource budget.
  // Explicit cache-only capacity retains the previous workspace allowance.
  const openGGUFResourceModel=async(open,path,{capacityBytes,resourceBudgetBytes,pageTokens}={})=>{
    const {nativeResources}=await import("./native-resources.mjs");
    const local=capacityBytes===undefined?resourceBudgetBytes:capacityBytes,previous=nativeResources.budget(),
      budget=resourceBudgetBytes??(local===undefined?previous:previous+local);
    let model;
    try{
      nativeResources.setBudget(budget);
      model=open(path,{capacityBytes:local,pageTokens});
      return {model,resources:nativeResources,async close(){try{await model.close();}finally{nativeResources.setBudget(previous);}}};
    }catch(e){model?.close();nativeResources.setBudget(previous);throw e;}
  };
  const proofOptions=(values=args)=>{
    const options={};
    for(let i=0;i<values.length;i+=2){
      const key={"--proof-cache":"proofCacheDir","--solver":"solver"}[values[i]];
      if(!key||!values[i+1]||Object.hasOwn(options,key))throw new Error(usage);
      options[key]=values[i+1];
    }
    return {...options,proofSpace:options.proofCacheDir===undefined};
  };
  const certificateCheckOptions=values=>{
    if(values.length===0)return {};
    if(values.length!==2||values[0]!=="--refutation-kernel"||!["host","gs-wasm"].includes(values[1]))
      throw new Error("Expected certificate check options: [--refutation-kernel host|gs-wasm]");
    return {refutationKernel:values[1]};
  };
  // An explicit local research store can supply a pinned rule set to
  // all executable lowering commands. Compilation never synchronizes peers.
  const compilationResearch=async(values,{allowArithmeticProfile=false}={})=>{
    const rest=[],options={};let directory,profileFile,tune,freshTiming=false,store,expectedCalls,planOnly=false,timingWorkload,budgetMs;
    for(let i=0;i<values.length;i++){
      if(values[i]==="--tune"&&allowArithmeticProfile){
        if(tune!==undefined||!values[i+1]||values[i+1].startsWith("--"))throw new Error("Expected one tuning function");
        tune=values[++i];continue;
      }
      if(values[i]==="--fresh-timing"&&allowArithmeticProfile){freshTiming=true;continue;}
      if(values[i]==="--timing-plan"&&allowArithmeticProfile){planOnly=true;continue;}
      if(values[i]==="--tune-workload"&&allowArithmeticProfile){
        if(timingWorkload!==undefined||!values[i+1]||values[i+1].startsWith("--"))throw new Error("Expected one timing workload file");
        timingWorkload=json(values[++i]);continue;
      }
      if(values[i]==="--timing-budget-ms"&&allowArithmeticProfile){
        const value=values[++i];
        if(budgetMs!==undefined||!/^\d+$/.test(value??"")||!Number.isSafeInteger(Number(value)))
          throw new Error("Expected one nonnegative integer timing budget in milliseconds");
        budgetMs=Number(value);continue;
      }
      if(values[i]==="--expected-calls"&&allowArithmeticProfile){
        const value=values[++i];
        if(expectedCalls!==undefined||!/^\d+$/.test(value??"")||!Number.isSafeInteger(Number(value)))
          throw new Error("Expected one nonnegative safe integer execution forecast");
        expectedCalls=Number(value);continue;
      }
      if(values[i]==="--arithmetic-profile"&&allowArithmeticProfile){
        if(profileFile!==undefined||!values[i+1]||values[i+1].startsWith("--"))throw new Error("Expected one arithmetic cost profile");
        profileFile=values[++i];continue;
      }
      if(values[i]!=="--evolution-store"){rest.push(values[i]);continue;}
      if(directory!==undefined||!values[i+1]||values[i+1].startsWith("--"))throw new Error("Expected one local evolution store");
      directory=values[++i];
    }
    if(directory!==undefined){
      const {openEvolutionStore}=await import("./evolution.mjs");
      store=openEvolutionStore(directory);
      options.rewrites=store.optimizationRules();
    }
    const configuredProfile=profileFile??(allowArithmeticProfile?process.env.GS_CODE_ARITHMETIC_PROFILE:undefined);
    if(configuredProfile)options.arithmeticProfile=json(configuredProfile);
    if(allowArithmeticProfile&&store&&options.arithmeticProfile)options.arithmeticFeedback=store.arithmeticFeedback();
    if((tune!==undefined||timingWorkload!==undefined)&&(!store||!options.arithmeticProfile))
      throw new Error("Arithmetic tuning requires --evolution-store and an arithmetic profile");
    if(timingWorkload!==undefined&&(tune!==undefined||expectedCalls!==undefined||budgetMs===undefined))
      throw new Error("Provide a timing workload and budget, or a single tuning function");
    if((planOnly||expectedCalls!==undefined||budgetMs!==undefined)&&tune===undefined&&timingWorkload===undefined)
      throw new Error("Timing forecast requires --tune or --tune-workload");
    return {args:rest,options,store,tune,freshTiming,expectedCalls,planOnly,timingWorkload,budgetMs};
  };
  const machineOptions=(values,{allowTarget=false,allowTestExit=false,allowObservation=false}={})=>{
    const options={};
    for(let i=0;i<values.length;){
      const flag=values[i++];
      if(flag==="--test-exit"&&allowTestExit&&!Object.hasOwn(options,"testExit")){options.testExit=true;continue;}
      if(flag==="--observation"&&allowObservation&&!Object.hasOwn(options,"observation")){
        const value=values[i++];if(!/^\d+$/.test(value??"")||!Number.isSafeInteger(Number(value)))throw new Error(usage);
        options.observation=Number(value);continue;
      }
      const key=flag==="--proof-cache"?"proofCacheDir":flag==="--objective"?"objective":flag==="--target"&&allowTarget?"target":undefined;
      if(!key||!values[i]||values[i].startsWith("--")||Object.hasOwn(options,key))throw new Error(usage);
      options[key]=values[i++];
    }
    return options;
  };
  if(command==="migration-plan"&&args.length<=1){
    const [{engine},{planMigration}]=await Promise.all([import("./graph.mjs"),import("./migration.mjs")]);
    result=planMigration(engine.captureManifest(input),{file:args[0]});
  }else if(command==="migration-file"&&args.length<=1){
    const {inspectTypeScriptMigration,inspectPythonMigration}=await import("./migration.mjs");
    result=(input.endsWith(".py")?inspectPythonMigration:inspectTypeScriptMigration)(readFileSync(input,"utf8"),{file:input,name:args[0]});
  }else if(command==="migration-verify"&&args.length===2){
    const {verifyTypeScriptMigration,previewPythonMigration}=await import("./migration.mjs");
    result=await (input.endsWith(".py")?previewPythonMigration:verifyTypeScriptMigration)(readFileSync(input,"utf8"),{file:input,name:args[0],cases:json(args[1])});
    if(result.status!=="passed")process.exitCode=3;
  }else if(command==="native-relations-ir"&&args.length===0){
    const {compileNativeRelations}=await import("./native-relations.mjs");
    result=compileNativeRelations(readFileSync(input,"utf8"));
  }else if((command==="native-relations-init"&&args.length===2)||(command==="native-relations-checkpoint"&&args.length===1)){
    const {openNativeRelationsStore}=await import("./native-relations-store.mjs");
    const store=openNativeRelationsStore(args[0],readFileSync(input,"utf8"),
      {initial:command==="native-relations-init"?json(args[1]):undefined});
    result=command==="native-relations-init"?store.describe({includeModel:false}):store.checkpoint();
  }else if(command==="native-app-ir"&&args.length===0){
    const {compileNativeApplicationModel}=await import("./native-projection.mjs");
    const {nativeStateInitial}=await import("./native-state.mjs");
    const {state,graph,presentation,composition}=compileNativeApplicationModel(await applicationSource(input));
    const initialState=nativeStateInitial(state);
    result={schema:"gs-code/native-application-ir-v1",state,projection:graph,presentation,
      ...(composition?{composition}:{}),...(initialState===undefined?{}:{initialState})};
  }else if(command==="native-app-terminal"&&args.length>=1){
    const {createNativeApplication}=await import("./native-application.mjs");
    const {runNativeTerminal}=await import("./native-app-terminal.mjs");
    const app=await createNativeApplication({model:await applicationSource(input),storePath:args[0],...proofOptions(args.slice(1))});
    try{await runNativeTerminal(app);result={status:"closed",revision:app.snapshot().revision};}finally{app.close();}
  }else if(command==="native-app-desktop"&&args.length>=1){
    const {createNativeApplication}=await import("./native-application.mjs");
    const {runNativeDesktop}=await import("./native-app-desktop.mjs");
    const app=await createNativeApplication({model:await applicationSource(input),storePath:args[0],...proofOptions(args.slice(1))});
    try{result=await runNativeDesktop(app);}finally{app.close();}
  }else if(command==="native-app-raster"&&args.length>=3){
    const {createNativeApplication}=await import("./native-application.mjs");
    const {createNativeLocalAppSession}=await import("./native-app-session.mjs");
    const {createNativeRasterPresentation,rasterKernelHash}=await import("./native-raster-scene.mjs");
    const {encodeNativeRasterPNG}=await import("./native-raster-png.mjs");
    const options={},proof=[];
    for(let i=3;i<args.length;i+=2){
      const flag=args[i],value=args[i+1],key={"--width":"width","--height":"height","--background":"background"}[flag];
      if(key){
        if(value===undefined||Object.hasOwn(options,key))throw new Error(usage);
        if(key!=="background"&&!/^\d+$/.test(value))throw new Error("Invalid raster dimension");
        options[key]=key==="background"?value:Number(value);
      }else proof.push(flag,value);
    }
    const app=await createNativeApplication({model:await applicationSource(input),storePath:args[0],...proofOptions(proof)});
    try{
      const session=createNativeLocalAppSession(app);
      const {renderer,visible}=createNativeRasterPresentation(app.contract.presentation,args[1],session.value,options);
      const {surface}=renderer,rendered=surface.flush(),png=encodeNativeRasterPNG(surface.width,surface.height,surface.pixels());
      writeFileSync(args[2],png);
      result={schema:"gs-code/native-raster-export-v1",scene:args[1],visible,revision:session.revision(),width:surface.width,height:surface.height,
        bytes:png.length,rasterKernel:rasterKernelHash,renderedTiles:rendered.tiles.length,output:args[2]};
    }finally{app.close();}
  }else if(command==="native-app-checkpoint"&&(args.length===1||args.length===3&&args[1]==="--state-backend")){
    const {compileNativeApplicationModel}=await import("./native-projection.mjs");
    const {openNativeStateStore}=await import("./native-state-store.mjs");
    const compiled=compileNativeApplicationModel(await applicationSource(input));
    const store=openNativeStateStore(args[0],compiled.state,{backend:args[2]??"native"});
    try{result=store.checkpoint();}finally{store.close();}
  }else if(command==="native-app-checkpoint-query"&&args.length===2){
    const {queryNativeCheckpoint}=await import("./native-checkpoint-query.mjs");
    const {token,...request}=json(args[1]);
    result=queryNativeCheckpoint({model:await applicationSource(input),directory:args[0],token,request});
  }else if(command==="native-app-init"&&args.length>=1){
    const {createNativeApplication}=await import("./native-application.mjs");
    const explicit=args[1]!==undefined&&!args[1].startsWith("--");
    const initialState=explicit?json(args[1]):undefined;
    const options=args.slice(explicit?2:1),backendIndex=options.indexOf("--state-backend");
    const stateBackend=backendIndex===-1?undefined:options[backendIndex+1];
    if(backendIndex!==-1){if(!stateBackend)throw new Error(usage);options.splice(backendIndex,2);}
    const app=await createNativeApplication({model:await applicationSource(input),storePath:args[0],initialState,...proofOptions(options),stateBackend});
    try{result=app.snapshot();}finally{app.close();}
  }else if(command==="native-app-serve"&&args.length>=2){
    const port=Number(args[1]);
    if(!/^\d+$/.test(args[1])||!Number.isSafeInteger(port)||port>65535)throw new Error("Invalid application port");
    const {createNativeHttpServer}=await import("./native-http.mjs");
    const options=args.slice(2),versionIndex=options.indexOf("--versioned"),versioned=versionIndex!==-1;
    if(versioned)options.splice(versionIndex,1);
    const mappingIndex=options.indexOf("--evolution-mapping");
    let evolutionMapping;
    if(mappingIndex!==-1){
      evolutionMapping=options[mappingIndex+1];
      if(!versioned||!evolutionMapping)throw new Error(usage);
      options.splice(mappingIndex,2);
    }
    const backendIndex=options.indexOf("--state-backend");
    const stateBackend=backendIndex===-1?undefined:options[backendIndex+1];
    if(backendIndex!==-1){if(!stateBackend)throw new Error(usage);options.splice(backendIndex,2);}
    const checkpointIndex=options.indexOf("--checkpoint-token");
    let startupCheckpoint;
    if(checkpointIndex!==-1){
      if(!options[checkpointIndex+1])throw new Error(usage);
      const token=json(options[checkpointIndex+1]);startupCheckpoint=token.pageSnapshot??token;
      options.splice(checkpointIndex,2);
    }
    const app=await createNativeHttpServer({model:await applicationSource(input),storePath:args[0],...proofOptions(options),startupCheckpoint,stateBackend,versioned,
      onError:error=>console.error(error.message)});
    try{
      await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(port,"127.0.0.1",resolve);});
    }catch(error){await app.close();throw error;}
    const stop=()=>app.close().catch(error=>{console.error(error.message);process.exitCode=1;});
    process.once("SIGINT",stop);process.once("SIGTERM",stop);
    if(versioned)process.on("SIGHUP",async()=>{
      try{
        const changed=await app.upgrade(await applicationSource(input),evolutionMapping?{mapping:json(evolutionMapping)}:{});
        console.log(JSON.stringify(changed));
      }catch(error){console.error("GS application publication: "+error.message);}
    });
    result={schema:"gs-code/native-app-server-v1",url:"http://127.0.0.1:"+app.server.address().port,contractHash:app.contract.contractHash,
      modelHash:app.contract.modelHash,optimization:app.contract.optimization,...(versioned?{version:app.version(),reloadSignal:"SIGHUP"}:{})};
  } else if(command==="native-state-check"){
    const {verifyNativeState}=await import("./native-state.mjs");
    result=await verifyNativeState(await stateModel(input),proofOptions());
    if(result.status!=="proven")process.exitCode=3;
  } else if(command==="native-state-run"&&args.length===3){
    const {stepNativeState}=await import("./native-state.mjs");
    result=stepNativeState(await stateModel(input),json(args[0]),args[1],json(args[2]));
    if(result.status!=="ok")process.exitCode=3;
  } else if(command==="native-state-evolve"&&args.length>=3){
    const {evolveNativeStateStore}=await import("./native-state-store.mjs");
    const [sourceModel,sourceStore,destination,...flags]=args,options={},proofFlags=[];
    for(let i=0;i<flags.length;){
      const flag=flags[i++];
      if(flag==="--preview"){
        if(options.preview)throw new Error(usage);
        options.preview=true;continue;
      }
      const key={"--mapping":"mapping","--source-state-backend":"sourceBackend","--state-backend":"backend",
        "--expected-revision":"expectedRevision","--expected-state-hash":"expectedStateHash"}[flag];
      const value=flags[i++];
      if(value===undefined)throw new Error(usage);
      if(!key){proofFlags.push(flag,value);continue;}
      if(Object.hasOwn(options,key))throw new Error(usage);
      if(key==="expectedRevision"){
        if(!/^(0|[1-9][0-9]*)$/.test(value)||!Number.isSafeInteger(Number(value)))throw new Error("Invalid expected revision");
        options[key]=Number(value);
      }else options[key]=key==="mapping"?json(value):value;
    }
    result=await evolveNativeStateStore(sourceStore,destination,await applicationSource(sourceModel),await applicationSource(input),
      {...proofOptions(proofFlags),...options});
  } else if(command==="native-state-migrate"&&(args.length===2||args.length===4&&args[2]==="--state-backend")){
    const {migrateNativeStateStore}=await import("./native-state-store.mjs");
    result=migrateNativeStateStore(args[0],args[1],await stateModel(input),{backend:args[3]});
  } else if(command==="native-state-prune"&&args.length===2){
    const {openNativeStateStore}=await import("./native-state-store.mjs");
    if(!/^(0|[1-9][0-9]*)$/.test(args[1]))throw new Error("Expected an exact nonnegative retention revision");
    const store=openNativeStateStore(args[0],await stateModel(input),{backend:"tree"});
    try{result=store.prune(Number(args[1]));}finally{store.close();}
  } else if(command==="native-state-checkpoint"&&(args.length===1||args.length===3&&args[1]==="--state-backend")){
    const {openNativeStateStore}=await import("./native-state-store.mjs");
    const store=openNativeStateStore(args[0],await stateModel(input),{backend:args[2]??"native"});
    try{result=store.checkpoint();}finally{store.close();}
  } else if(["native-state-init","native-state-preview","native-state-apply","native-state-status"].includes(command)){
    const init=command==="native-state-init";
    const count=command==="native-state-status"||init&&(args[1]===undefined||args[1]==="--state-backend")?1:2;
    if(args.length!==count&&(args.length!==count+2||args[count]!=="--state-backend"))throw new Error(usage);
    const {openNativeStateStore}=await import("./native-state-store.mjs");
    const {nativeStateInitial}=await import("./native-state.mjs");
    const model=await stateModel(input);
    const store=openNativeStateStore(args[0],model,{backend:args[count+1]});
    try{
      result=init?store.initialize(nativeStateInitial(model,count===2?json(args[1]):undefined)):
        command==="native-state-status"?store.snapshot():
        command==="native-state-preview"?store.preview(json(args[1])):store.apply(json(args[1]));
      if(result.status==="rejected")process.exitCode=3;
    }finally{store.close();}
  } else if(command==="native-submit"||command==="native-converge"){
    const positional=[];let solver;const researchOptions={};
    for(let i=0;i<args.length;i++){
      if(args[i]==="--solver"){
        if(solver!==undefined||!["auto","native","z3"].includes(args[i+1]))throw new Error("Expected --solver auto|native|z3");
        solver=args[++i];
      }else if(args[i]==="--evolution-store"||args[i]==="--catalog"){
        const key=args[i]==="--catalog"?"catalog":"evolutionStore";
        if(researchOptions[key]!==undefined||!args[i+1]||args[i+1].startsWith("--"))throw new Error("Invalid or repeated native collaboration option "+args[i]);
        researchOptions[key]=args[++i];
      }else if(args[i].startsWith("--"))throw new Error("Unknown native collaboration option "+args[i]);
      else positional.push(args[i]);
    }
    if(positional.length>1||command==="native-submit"&&!positional.length)
      throw new Error("Expected "+command+" <native-directory> "+(command==="native-submit"?"<request.json|->":"[request.json|->]")+" [--solver auto|native|z3]");
    const request=positional.length?JSON.parse(readFileSync(positional[0]==="-"?0:positional[0],"utf8")):{};
    const [{openNativeStore},{createNativeEditSession}]=await Promise.all([import("./native-store.mjs"),import("./native-edit-session.mjs")]);
    const store=openNativeStore(input);let session;
    try{
      if(typeof store.agentMemory!=="function")throw new Error("Automatic collaboration requires a native directory store");
      const {openConfiguredEvolution}=await import("./evolution-config.mjs");
      const research=await openConfiguredEvolution(researchOptions);
      session=await createNativeEditSession({store,solver,research});
      result=await (command==="native-submit"?session.submit(request):session.converge(request));
      if(!["composed","already-integrated","already-achieved","idle","composition-preview"].includes(result.status))process.exitCode=3;
    }catch(error){
      if(error.handoffId)error.message+="; recover with handoffId="+error.handoffId;
      throw error;
    }finally{if(session)await session.close();else store.close();}
  } else if(command==="native-store-admit"||command==="native-store-export"&&args[0]==="--module"){
    throw new Error("E_MODULE_REMOVED: native-store-module-cli is retired and unavailable");
  } else if(command==="native-store-migrate"&&args.length===1){
    const {migrateNativeStore}=await import("./native-store.mjs");
    result=migrateNativeStore(input,args[0]);
  } else if((command==="native-store-init"&&(args.length<=1||args.length===2&&["--graph","--ir"].includes(args[1])))||(command==="native-store-export"&&(args.length<=1||args[0]==="--modules"&&args.length>=2&&args.length<=4))||(["native-store-stats","native-store-storage","native-store-compact"].includes(command)&&args.length===0)){
    const {openNativeStore}=await import("./native-store.mjs");
    const physical=command==="native-store-storage"||command==="native-store-compact";
    const store=openNativeStore(input,{autoCompact:!physical});
    try{
      if(command==="native-store-init"){
        const {compileNative,validateNativeProgram}=await import("./native-language.mjs");
        const {nativeGraphSchema}=await import("./native-program-codec.mjs");
        const options=args[1]==="--graph"?{schema:nativeGraphSchema}:undefined;
        if(!args.length)result=store.initialize(compileNative("",{schema:nativeGraphSchema}));
        else if(args[1]==="--ir")result=store.initialize(validateNativeProgram(json(args[0])));
        else{
          const {readRegisteredNativeModules,readSelfhostProjectModules}=await import("./selfhost/modules.mjs");
          const selfhost=args[0]==="--selfhost";
          if(selfhost&&(!store.moduleLayout||args.length!==1))
            throw new Error("Self-host import requires a native directory store");
          const {compileNativeModules}=await import("./native-source.mjs");
          const {program,moduleLayout}=compileNativeModules(selfhost?readSelfhostProjectModules():readRegisteredNativeModules(args[0]),
            selfhost?{schema:nativeGraphSchema}:options);
          result=store.initialize(program,store.moduleLayout?{moduleLayout}:undefined);
        }
        if(operation==="init"){
          const {nativeAgentConnection}=await import("./agent-guide.mjs");
          result=nativeAgentConnection(input);
        }
      }else if(command==="native-store-stats")result=store.stats();
      else if(physical){
        if(!store.storage)throw new Error("Physical journal storage requires a native directory store");
        result=command==="native-store-compact"?store.compact():store.storage();
      }else{
        const revision=value=>{
          if(!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value)))throw new Error("Invalid native revision");
          return Number(value);
        };
        if(args[0]==="--modules"){
          const stored=args[1]===undefined||args.length===2&&/^\d+$/.test(args[1]);
          const selected=stored?(args[1]===undefined?store.head():store.checkout(revision(args[1]))):
            (args[2]===undefined?store.head():store.checkout(revision(args[2])));
          if(!selected)throw new Error("Native store not initialized");
          if(stored){
            throw new Error("E_MODULE_REMOVED: native-store-module-cli is retired and unavailable");
          }else{
            const base=store.checkout(args[3]===undefined?0:revision(args[3]));
            if(!base)throw new Error("Native store not initialized");
            const {projectNativeSourceModules}=await import("./native-source.mjs");
            const {readRegisteredNativeModules}=await import("./selfhost/modules.mjs");
            result={revision:selected.revision,baseRevision:base.revision,
              ...projectNativeSourceModules(readRegisteredNativeModules(args[1]),base.program,selected.program)};
          }
        }else{
          const selected=args.length?store.checkout(revision(args[0])):store.head();
          if(!selected)throw new Error("Native store not initialized");
          const {nativeGraphSchema,exportNativeProgramGraph}=await import("./native-program-codec.mjs");
          result=selected.program.schema===nativeGraphSchema?exportNativeProgramGraph(selected.program):selected.program;
        }
      }
    }finally{store.close();}
  } else if(command==="native-ir"&&(args.length===0||args.length===1&&args[0]==="--graph")){
    const {compileNative}=await import("./native-language.mjs");
    const {nativeGraphSchema,exportNativeProgramGraph}=await import("./native-program-codec.mjs");
    const {readRegisteredNativeSource}=await import("./selfhost/modules.mjs");
    const program=compileNative(readRegisteredNativeSource(input).replace(/^import\s+std\/[^\n]*\n?/gm,""),args.length?{schema:nativeGraphSchema}:undefined);
    result=args.length?exportNativeProgramGraph(program):program;
  } else if(command==="native-source-translation"&&[1,2].includes(args.length)){
    throw new Error("E_MODULE_REMOVED: native-source-knowledge is retired and unavailable");
  } else if(command==="native-source-knowledge"&&args.length===0){
    throw new Error("E_MODULE_REMOVED: native-source-knowledge is retired and unavailable");
  } else if(command==="native-source-switch"&&args.length===2){
    const {switchNativeSourceView}=await import("./native-source-view.mjs");
    result=switchNativeSourceView(readFileSync(input,"utf8"),json(args[0]),json(args[1]));
  } else if(["native-source-view","native-source-import"].includes(command)&&args.length<=1){
    const {projectNativeSource,canonicalizeNativeSourceView,nativeSourceFamily,remapNativeSourceError}=await import("./native-source-view.mjs");
    const source=readFileSync(input,"utf8"),options=args.length?json(args[0]):{};
    if(command==="native-source-view"){
      result=projectNativeSource(source,options);
    }else{
      const view=canonicalizeNativeSourceView(source,options),family=nativeSourceFamily(view.source);
      if(family==="functions"){
        const {compileNative}=await import("./native-language.mjs");
        try{result={...view,semanticHash:compileNative(view.source,{schema:options.schema}).semanticHash};}
        catch(error){throw remapNativeSourceError(error,view,source.length);}
      }else{
        const {inspectNativeModelSource}=await import("./native-model-source.mjs");
        const model=inspectNativeModelSource(view.source);
        result={...view,family,...(model?{modelKind:model.modelKind,semanticHash:model.semanticHash,...(model.components?{components:model.components}:{})}:{})};
      }
    }
  } else if(command==="native-render"&&args.length===0){
    const {renderNativeSource}=await import("./native-source.mjs");
    result=renderNativeSource(json(input));raw=true;
  } else if(command==="native-gguf-qwen4-prefix"){
    if(args.length!==1)throw Error("Expected Qwen4 prefix request JSON");
    const request=json(args[0]);
    if(!request||typeof request!=="object"||Array.isArray(request)||
      Object.keys(request).some(k=>!["steps","layerCount","backend","capacityBytes","resourceBudgetBytes","groupTokens","prefetchBytes","prefetchDepth","prefetchRequests","pipeline"].includes(k)))throw Error("Invalid Qwen4 prefix request");
    const {steps,layerCount,backend,capacityBytes,resourceBudgetBytes,groupTokens,prefetchBytes,prefetchDepth,prefetchRequests,pipeline}=request;
    if(!Array.isArray(steps)||!steps.length||steps.some(x=>!Array.isArray(x)))throw Error("Expected token-ID batches");
    const {openNativeGGUFQwen4}=await import("./native-tensor-qwen4.mjs");
    const {model,close}=await openGGUFResourceModel(openNativeGGUFQwen4,input,{capacityBytes,resourceBudgetBytes});
    try{
      const session=model.recurrentPrefixSession({layerCount}),runs=[];
      for(const tokens of steps){
        const {data,metrics,...report}=prefetchBytes===undefined&&prefetchDepth===undefined&&prefetchRequests===undefined&&pipeline===undefined?
          session.step(tokens,{backend,groupTokens}):await session.stepAsync(tokens,{backend,groupTokens,prefetchBytes,prefetchDepth,prefetchRequests,pipeline});
        runs.push({...report,data:[...data],metrics:{...metrics,perLayer:metrics.perLayer.map(l=>({...l,
          routing:{...l.routing,ids:[...l.routing.ids],weights:[...l.routing.weights]}}))}});
      }
      result={model:model.describe(),session:session.describe(),runs};
    }finally{await close();}
  } else if(command==="native-gguf-recurrent"){
    if(args.length!==1)throw Error("Expected GGUF recurrent request JSON");
    const request=json(args[0]);
    if(!request||typeof request!=="object"||Array.isArray(request)||
      Object.keys(request).some(k=>!["layer","steps","backend","capacityBytes","resourceBudgetBytes"].includes(k)))throw Error("Invalid GGUF recurrent request");
    const {layer,steps,backend,capacityBytes,resourceBudgetBytes}=request;
    if(!Array.isArray(steps)||!steps.length||steps.some(x=>!Array.isArray(x)))throw Error("Expected recurrent hidden-row steps");
    const {openNativeGGUFQwen4}=await import("./native-tensor-qwen4.mjs");
    const {serializeNativeTensorRecurrentStep}=await import("./native-tensor-recurrent.mjs");
    const {model,close}=await openGGUFResourceModel(openNativeGGUFQwen4,input,{capacityBytes,resourceBudgetBytes});
    try{
      const session=model.recurrentSession(layer),runs=steps.map(x=>serializeNativeTensorRecurrentStep(session.step(x,{backend})));
      result={model:model.describe(),session:session.describe(),runs};
    }finally{await close();}
  } else if(command==="native-gguf-moe"){
    if(args.length!==1)throw Error("Expected GGUF sparse FFN request JSON");
    const request=json(args[0]);
    if(!request||typeof request!=="object"||Array.isArray(request)||
      Object.keys(request).some(k=>!["layer","input","backend","groupTokens","capacityBytes","resourceBudgetBytes","repeat"].includes(k)))throw Error("Invalid GGUF sparse FFN request");
    const {layer,input:hidden,capacityBytes,resourceBudgetBytes,repeat=1,...options}=request;
    if(!Array.isArray(hidden)||!Number.isSafeInteger(repeat)||repeat<1)throw Error("Invalid sparse FFN input or repeat");
    const {openNativeGGUFMoE}=await import("./native-tensor-moe-gguf.mjs");
    const {serializeNativeTensorMoEResult}=await import("./native-tensor-moe.mjs");
    const {model,close}=await openGGUFResourceModel(openNativeGGUFMoE,input,{capacityBytes,resourceBudgetBytes});
    try{
      const runs=[];let current;
      for(let i=0;i<repeat;i++){
        const start=performance.now();current=model.run(layer,hidden,options);
        runs.push({ms:performance.now()-start,metrics:current.metrics});
      }
      result={model:model.describe(),...serializeNativeTensorMoEResult(current),runs};
    }finally{await close();}
  } else if(["native-gguf-info","native-gguf-project","native-gguf-generate"].includes(command)){
    const {openNativeGGUF}=await import("./native-tensor-gguf.mjs");
    if(command==="native-gguf-info"){
      if(args.length>1||args.length&&args[0]!=="--tensors")throw Error("Expected optional --tensors");
      const model=openNativeGGUF(input);
      try{result={...model.describe(),...(args.length?{tensors:model.tensors}:{})};}finally{model.close();}
    }else{
      if(args.length!==1)throw Error("Expected GGUF request JSON");
      const request=json(args[0]);
      if(!request||typeof request!=="object"||Array.isArray(request))throw Error("Expected GGUF request object");
      if(command==="native-gguf-generate"){
        const source=openNativeGGUF(input);let architecture;
        try{architecture=source.metadata["general.architecture"];}finally{source.close();}
        if(architecture==="qwen4exp"){
          if(Object.keys(request).some(k=>!["promptTokens","maxNewTokens","backend","stopTokens","pageTokens","capacityBytes","resourceBudgetBytes","tileColumns","groupTokens","prefetchBytes","prefetchDepth","prefetchRequests","pipeline"].includes(k)))throw Error("Unknown Qwen4 generation option");
          const {openNativeGGUFQwen4}=await import("./native-tensor-qwen4.mjs");
          const {promptTokens,pageTokens,capacityBytes,resourceBudgetBytes,...options}=request,
            {model,resources,close}=await openGGUFResourceModel(openNativeGGUFQwen4,input,{pageTokens,capacityBytes,resourceBudgetBytes});
          try{
            const generated=options.prefetchBytes===undefined&&options.prefetchDepth===undefined&&options.prefetchRequests===undefined&&options.pipeline===undefined?model.generate(promptTokens,options):
              await model.generateAsync(promptTokens,options);
            result={model:model.describe(),...generated,resources:resources.stats()};
          }finally{await close();}
        }else{
          if(Object.keys(request).some(k=>!["promptTokens","maxNewTokens","backend","attentionBackend","stopTokens","pageTokens"].includes(k)))throw Error("Unknown GGUF generation option");
          const {importNativeGGUFLanguageModel}=await import("./native-tensor-llm.mjs");
          const {generateNativeLanguageTokens}=await import("./native-language-model.mjs");
          const {promptTokens,pageTokens,...options}=request,imported=importNativeGGUFLanguageModel(input,{pageTokens});
          result={...imported,...generateNativeLanguageTokens(imported.model,promptTokens,options)};
        }
      }else{
        if(Object.keys(request).some(k=>!["tensor","slice","input","backend"].includes(k)))throw Error("Unknown GGUF projection option");
        const {runNativeTensor}=await import("./native-tensor.mjs"),model=openNativeGGUF(input);
        try{
          const w=model.matrix(request.tensor,{slice:request.slice??[]}),[k,n]=w.shape,a=request.input,m=a?.length/k;
          if(!Array.isArray(a)||!Number.isSafeInteger(m)||m<=0)throw Error("Invalid projection input");
          const graph="input a:f32("+m+","+k+");input w:f32("+k+","+n+");output y=matmul(a,w);";
          result={weights:w,...runNativeTensor(graph,{a,w},{backend:request.backend})};
        }finally{model.close();}
      }
    }
  } else if(command==="native-llama2c"){
    if(args.length<2)throw Error("Expected checkpoint, tokenizer and prompt");
    const {importLlama2cCheckpoint,loadLlama2cTokenizer,generateLlama2cText}=await import("./native-llama2c.mjs");
    const [tokenizerPath,prompt]=args,options={},fields={"--tokens":"maxNewTokens","--backend":"backend","--execution":"execution","--memory-budget":"memoryBudgetBytes","--weight-format":"weightFormat","--group-size":"groupSize"};
    for(let i=2;i<args.length;i+=2){
      const key=fields[args[i]];
      if(!key||!args[i+1]||Object.hasOwn(options,key))throw Error("Invalid language model option "+args[i]);
      options[key]=["maxNewTokens","groupSize","memoryBudgetBytes"].includes(key)?Number(args[i+1]):args[i+1];
    }
    const {weightFormat,groupSize,...generation}=options;
    const imported=importLlama2cCheckpoint(input,{weightFormat,groupSize}),tokenizer=loadLlama2cTokenizer(tokenizerPath,imported.model.config.vocabSize);
    result={model:imported.model,source:imported.source,...generateLlama2cText(imported.model,tokenizer,prompt,generation)};
  } else if(command==="native-tensor-decoder"){
    if(args.length!==1)throw Error("Expected decoder model JSON and steps JSON");
    const {compileNativeTensorDecoder,createNativeTensorDecoderSession,serializeNativeTensorDecoderStep}=await import("./native-tensor-decoder.mjs");
    const model=compileNativeTensorDecoder(json(input)),session=createNativeTensorDecoderSession(model),steps=json(args[0]);
    if(!Array.isArray(steps))throw Error("Expected decoder steps array");
    const results=steps.map(step=>{
      if(!step||typeof step!=="object"||Array.isArray(step)||Object.keys(step).some(k=>!["hidden","backend","attentionBackend","expectedRevision","execution"].includes(k)))throw Error("Invalid decoder step");
      const {hidden,...options}=step;return serializeNativeTensorDecoderStep(session.step(hidden,options));
    });
    result={model,steps:results,state:session.describe()};
  } else if(command==="native-tensor-batch"){
    if(!args[0]||args.length!==1&&(args.length!==3||args[1]!=="--evolution-store"||!args[2]))throw Error("Expected tensor batch request JSON and optional --evolution-store");
    const {runNativeTensorBatchRequest}=await import("./native-tensor-portfolio.mjs");
    const {configuredNativeExecutionKnowledge}=await import("./native-execution-knowledge.mjs");
    result=await runNativeTensorBatchRequest(readFileSync(input,"utf8"),json(args[0]),
      {knowledge:configuredNativeExecutionKnowledge(args[2])});
  } else if(["native-tensor-ir","native-tensor-run","native-tensor-compare","native-tensor-pack","native-tensor-calibrate","native-tensor-placement-profile"].includes(command)){
    const {compileNativeTensor,describeNativeTensor,runNativeTensor,compareNativeTensor,serializeNativeTensorResult,
      calibrateNativeTensorLocalPlacement,runNativeTensorLocalPlacement,planNativeTensorLocalPlacement}=await import("./native-tensor.mjs");
    const model=compileNativeTensor(readFileSync(input,"utf8"));
    if(command==="native-tensor-placement-profile"){
      if(!args[0])throw Error("Expected representative dense tensor input JSON");
      const options={};
      for(let i=1;i<args.length;i+=2){
        const key={"--samples":"samples","--linear-capacity-bytes":"linearCapacityBytes"}[args[i]];
        if(!key||!args[i+1]||Object.hasOwn(options,key))throw Error("Invalid placement calibration option");
        options[key]=Number(args[i+1]);
      }
      result=calibrateNativeTensorLocalPlacement(model,json(args[0]),options);
    }else if(command==="native-tensor-pack"){
      if(args.length<4||args.slice(0,4).some(x=>!x))throw new Error("Expected input JSON, binding, format and output JSON");
      const {packNativeTensorWeights,exportNativeTensorWeights}=await import("./native-tensor-packed.mjs");
      const [bindingsPath,binding,format,output]=args,bindings=json(bindingsPath),parameter=model.inputs.find(i=>i.name===binding);
      if(!parameter||!Object.hasOwn(bindings,binding))throw new Error("Unknown weight input "+binding);
      const options={};
      for(let i=4;i<args.length;i+=2){
        const key={"--group-size":"groupSize","--budget":"budget"}[args[i]];
        if(!key||!args[i+1]||Object.hasOwn(options,key))throw new Error("Invalid tensor packing options");
        options[key]=key==="groupSize"?Number(args[i+1]):json(args[i+1]);
      }
      const weights=packNativeTensorWeights(bindings[binding],{shape:parameter.shape,format,...options});
      writeFileSync(output,JSON.stringify({...bindings,[binding]:exportNativeTensorWeights(weights)},(_,v)=>typeof v==="number"?(Object.is(v,-0)?"-0":Number.isFinite(v)?v:String(v)):v)+"\n",{flag:"wx"});
      result={binding,output,weights};
    }else if(command==="native-tensor-calibrate"){
      if(!args[0]||args.length!==1&&(args.length!==3||args[1]!=="--output"||!args[2]))throw new Error("Expected calibration JSON and optional --output path");
      const {calibrateNativeTensorWeights}=await import("./native-tensor-calibration.mjs");
      const {exportNativeTensorWeights}=await import("./native-tensor-packed.mjs");
      const {packed,...report}=calibrateNativeTensorWeights(model,json(args[0]));
      if(packed&&args[2])writeFileSync(args[2],JSON.stringify({[report.binding]:exportNativeTensorWeights(packed)})+"\n",{flag:"wx"});
      result={...report,...(packed&&args[2]?{output:args[2]}:{})};
    }else if(command==="native-tensor-ir"){
      const flags=new Set(),placementOptions={};
      for(let i=0;i<args.length;i++){
        const flag=args[i];if(flags.has(flag))throw Error("Duplicate tensor IR option");flags.add(flag);
        if(["--baseline","--graph"].includes(flag))continue;
        if(flag==="--placement-profile"&&args[i+1])placementOptions.profile=json(args[++i]);
        else if(flag==="--workspace-capacity-bytes"&&args[i+1])placementOptions.workspaceCapacityBytes=Number(args[++i]);
        else throw Error("Invalid tensor IR options");
      }
      if(placementOptions.workspaceCapacityBytes!==undefined&&!placementOptions.profile)throw Error("Expected placement profile");
      result=describeNativeTensor(model,{optimize:!flags.has("--baseline"),includeGraph:flags.has("--graph"),outputs:placementOptions.profile?.outputs});
      if(placementOptions.profile)result.devicePlacement=planNativeTensorLocalPlacement(model,placementOptions);
    }else{
      if(!args[0])throw new Error("Expected tensor input JSON");
      let backend,baseline=false,reuseRows;const placementOptions={};
      for(let i=1;i<args.length;i++){
        if(args[i]==="--backend"&&backend===undefined&&args[i+1])backend=args[++i];
        else if(args[i]==="--baseline"&&command==="native-tensor-run"&&!baseline)baseline=true;
        else if(args[i]==="--no-row-reuse"&&reuseRows===undefined)reuseRows=false;
        else if(command==="native-tensor-run"&&args[i]==="--placement-profile"&&!placementOptions.profile&&args[i+1])placementOptions.profile=json(args[++i]);
        else if(command==="native-tensor-run"&&args[i]==="--workspace-capacity-bytes"&&placementOptions.workspaceCapacityBytes===undefined&&args[i+1])placementOptions.workspaceCapacityBytes=Number(args[++i]);
        else throw new Error("Invalid tensor execution options");
      }
      if(baseline&&backend!==undefined&&backend!=="js")throw new Error("Baseline requires JS reference backend");
      if(placementOptions.workspaceCapacityBytes!==undefined&&!placementOptions.profile)throw Error("Expected placement profile");
      if(placementOptions.profile&&(baseline||backend!==undefined||reuseRows!==undefined))throw Error("Local placement selects its own exact dense route");
      if(command==="native-tensor-run")result=serializeNativeTensorResult(placementOptions.profile?
        runNativeTensorLocalPlacement(model,json(args[0]),placementOptions):
        runNativeTensor(model,json(args[0]),{reuseBuffers:!baseline,backend:baseline?"js":backend,reuseRows:baseline?false:reuseRows}));
      else{
        result=compareNativeTensor(model,json(args[0]),{backend,reuseRows});
        if(!result.equal)process.exitCode=2;
      }
    }
  } else if(["native-physical-batch-plan","native-physical-batch-check","native-physical-batch-run"].includes(command)){
    if(args.length!==1)throw new Error(usage);
    const source=readFileSync(input,"utf8"),request=json(args[0]),{calls,target,placement,optimize,hex}=request;
    const {createMachineMemory}=await import("./native-machine-memory.mjs");
    const {planNativePhysicalBatch,verifyNativePhysicalBatch,runNativePhysicalBatch}=await import("./native-physical-batch.mjs");
    const options={target,placement,optimize,...(request.memory?{memory:createMachineMemory(request.memory)}:{}),...(hex!==undefined?{report:{hex}}:{})};
    if(command==="native-physical-batch-plan")result=planNativePhysicalBatch(source,calls,options);
    else if(command==="native-physical-batch-check")result=verifyNativePhysicalBatch(source,calls,request.waves,options);
    else if(request.backend==="native"){
      const {runNativePhysicalBatchNative}=await import("./native-physical-parallel.mjs");
      result=runNativePhysicalBatchNative(source,calls,{...options,initial:request.initial,workers:request.workers,strategy:request.strategy,waves:request.waves});
    }else{
      if(request.backend!==undefined&&request.backend!=="reference")throw new Error("Unknown batch backend");
      result=runNativePhysicalBatch(source,calls,{...options,initial:request.initial,waves:request.waves});
    }
  } else if(["native-physical-ir","native-physical","native-physical-emit","native-physical-check","native-physical-run"].includes(command)){
    const {createMachineMemory}=await import("./native-machine-memory.mjs");
    const {compileNativePhysical,describeNativePhysical,runNativePhysical}=await import("./native-physical.mjs");
    const {compileNativePhysicalCode,verifyNativePhysicalCode}=await import("./native-physical-codegen.mjs");
    const positional=["native-physical-emit","native-physical-check","native-physical-run"].includes(command)?1:0;
    if(positional&&!args[0])throw new Error(usage);
    const flags=args.slice(positional),options={};
    for(let i=0;i<flags.length;){
      const flag=flags[i++];
      if(flag==="--baseline"&&["native-physical","native-physical-emit"].includes(command)&&!Object.hasOwn(options,"optimize")){
        options.optimize=false;continue;
      }
      const key=flag==="--memory"?"memory":flag==="--placement"?"placement":flag==="--target"&&["native-physical","native-physical-emit","native-physical-check"].includes(command)?"target":undefined;
      if(!key||!flags[i]||flags[i].startsWith("--")||Object.hasOwn(options,key))throw new Error(usage);
      options[key]=key==="memory"?createMachineMemory(json(flags[i++])):flags[i++];
    }
    const model=compileNativePhysical(readFileSync(input,"utf8"),options);
    if(command==="native-physical-ir")result=describeNativePhysical(model,options);
    else if(command==="native-physical-check")result=verifyNativePhysicalCode(model,readFileSync(args[0]),options);
    else if(command==="native-physical-run"){
      const request=json(args[0]);
      result=runNativePhysical(model,request.arguments,{...options,initial:request.initial,reads:request.reads});
    }else{
      const report=compileNativePhysicalCode(model,options);
      if(command==="native-physical-emit"){
        writeFileSync(args[0],Buffer.from(report.hex,"hex"));
        result={target:report.target,symbol:report.symbol,evidence:report.evidence,optimization:report.optimization,...(report.allocation?{allocation:report.allocation}:{})};
      }else result=report;
    }
  } else if(["native-machine","native-emit-x86","native-emit-thumb"].includes(command)&&args.length>=1){
    const {compileNative}=await import("./native-language.mjs");
    const {compileNativeMachine}=await import("./native-machine.mjs");
    const values=args.slice(1),machineArgs=[];let tune=false,fresh=false,expectedCalls,selfhost=false,integerArena;
    for(let i=0;i<values.length;i++){
      if(values[i]==="--integer-arena"){
        if(integerArena||command!=="native-machine")throw new Error("Expected one packed integer ABI selection");
        const value=values[++i];
        if(value===undefined)throw new Error("Expected integer bit capacities");
        integerArena={argumentBits:JSON.parse(value)};continue;
      }
      if(values[i]==="--selfhost"){if(selfhost)throw new Error("Duplicate self-host selection");selfhost=true;continue;}
      if(values[i]==="--tune-machine"){tune=true;continue;}
      if(values[i]==="--fresh-timing"){fresh=true;continue;}
      if(values[i]==="--expected-calls"){
        const value=values[++i];
        if(expectedCalls!==undefined||!/^\d+$/.test(value??"")||!Number.isSafeInteger(Number(value)))throw new Error("Invalid expected machine calls");
        expectedCalls=Number(value);continue;
      }
      machineArgs.push(values[i]);
    }
    const research=await compilationResearch(machineArgs);
    const options={...machineOptions(research.args,{allowTarget:command==="native-machine"}),...research.options,selfhost,
      ...(integerArena?{integerArena}:{})};
    if(integerArena&&(tune||selfhost))throw new Error("Packed integer emission uses the GS limb kernel");
    if(selfhost&&tune)throw new Error("Self-host emission does not perform candidate tuning");
    if(command==="native-emit-thumb")options.target="armv7m-thumb";
    const program=compileNative(readFileSync(input,"utf8"));
    let timing;
    if(tune){
      if(!research.store)throw new Error("Machine tuning requires --evolution-store");
      if(options.target&&options.target!=="x86_64-sysv"||options.objective&&options.objective!=="latency")
        throw new Error("Machine timing measures the native x86-64 latency objective");
      timing=await research.store.tuneMachine({program,functionName:args[0],rewrites:options.rewrites,proofCacheDir:options.proofCacheDir,
        fresh,expectedCalls});
    }else if(fresh||expectedCalls!==undefined)throw new Error("Machine timing options require --tune-machine");
    options.machineFeedback=research.store?.machineFeedback();
    const report=compileNativeMachine(program,args[0],options);
    if(timing&&command==="native-machine")report.timing=timing;
    if(command!=="native-machine"){result=report.assembly;raw=true;}else result=report;
  } else if(command==="native-machine-region-check"&&args.length===2){
    const {compileNative}=await import("./native-language.mjs");
    const {verifyNativeRegionMachine}=await import("./native-machine-region-verify.mjs");
    result=verifyNativeRegionMachine(compileNative(readFileSync(input,"utf8")),args[0],readFileSync(args[1]));
  } else if(command==="native-machine-check"&&args.length>=4){
    const {compileNative}=await import("./native-language.mjs");
    const {verifyNativeMachine}=await import("./native-machine-verify.mjs");
    result=verifyNativeMachine(compileNative(readFileSync(input,"utf8")),args[0],readFileSync(args[1]),
      {width:Number(args[2]),interpretation:args[3],...machineOptions(args.slice(4),{allowTarget:true,allowObservation:true})});
  } else if(["native-linux-frontend","native-linux-frontend-check"].includes(command)&&args.every(a=>["--module","--compiler","--observe","--region","--unified","--command","--isolate"].includes(a))&&new Set(args).size===args.length&&args.filter(a=>a!=="--isolate").length<=1){
    const {nativeFrontendProgram}=await import("./native-machine-linux-frontend-plan.mjs");
    const mode=args.includes("--command")?"compiler-command":args.includes("--unified")?"compiler-unified":args.includes("--region")?"compiler-region":args.includes("--observe")?"compiler-observe":args.includes("--compiler")?"compiler":args.includes("--module")?"module":"expression",program=nativeFrontendProgram(mode);
    if(command==="native-linux-frontend"){
      const {compileNativeLinuxFrontend}=await import("./native-machine-linux-frontend.mjs");
      const artifact=compileNativeLinuxFrontend(program,{mode,isolate:args.includes("--isolate")});
      const {chmodSync}=await import("node:fs");
      writeFileSync(input,artifact.image,{mode:0o755});
      chmodSync(input,0o755);
      result=artifact.manifest;
    }else{
      const {verifyNativeLinuxFrontend}=await import("./native-machine-linux-frontend-verify.mjs");
      result=verifyNativeLinuxFrontend(program,readFileSync(input),{mode,isolate:args.includes("--isolate")});
    }
  } else if(command==="native-deployment"&&args.length>=2&&args.length<=3){
    const {openNativeDeploymentStore,bindNativeDeploymentPorts}=await import("./native-deployment.mjs");
    const {resolve,dirname}=await import("node:path");
    const action=args[1],needsRequest=["activate","recover","recover-last","run"].includes(action);
    if(!needsRequest&&!["status","check"].includes(action)||needsRequest!==Boolean(args[2]))throw new Error(usage);
    const configPath=resolve(args[0]),config=json(configPath),trust=await releaseTrust(config,configPath);
    const relative=(base,file)=>{
      if(typeof file!=="string"||!file)throw new Error("Expected deployment file path");
      return resolve(dirname(base),file);
    };
    const store=openNativeDeploymentStore(input,{...trust,
      ...(config.objectDirectory===undefined?{}:{objectDirectory:relative(configPath,config.objectDirectory)})});
    const requestPath=args[2]?resolve(args[2]):undefined,request=requestPath?json(requestPath):{};
    if(action==="status")result=store.status();
    else if(action==="check"){
      const {image,...checked}=await store.current();result=checked;
    }else if(action==="activate"){
      const source=relative(requestPath,request.program),{readRegisteredNativeSource}=await import("./selfhost/modules.mjs");
      const data=readRegisteredNativeSource(source),program=data.trimStart().startsWith("{")?JSON.parse(data):data;
      result=await store.activate({program,name:request.name??undefined,
        image:readFileSync(relative(requestPath,request.image)),envelope:json(relative(requestPath,request.envelope)),
        expectedGeneration:request.expectedGeneration});
    }else if(action==="recover")result=await store.recover(request);
    else if(action==="recover-last")result=await store.recoverLastVerified(request);
    else{
      const ports=Object.fromEntries(Object.entries(config.ports??{}).map(([name,port])=>[name,
        port.kind==="file"?{...port,path:relative(configPath,port.path)}:port]));
      const io=bindNativeDeploymentPorts(store,{ports,grant:config.grant,execution:config.execution});
      let data=request.input;
      if(Object.hasOwn(request,"inputBase64")){
        if(data!==undefined||typeof request.inputBase64!=="string")throw new Error("Invalid inline deployment input");
        data=Buffer.from(request.inputBase64,"base64");
        if(data.toString("base64")!==request.inputBase64)throw new Error("Invalid inline deployment input");
      }
      const {stdout,stderr,...receipt}=await io.run({input:data,output:request.output,expectedGeneration:request.expectedGeneration});
      result={...receipt,...(stdout===undefined?{}:{stdoutBase64:stdout.toString("base64")}),stderrBase64:stderr.toString("base64")};
    }
  } else if(["native-linux-sign","native-linux-signature-check"].includes(command)&&args.length===4){
    const {compileNative}=await import("./native-language.mjs");
    const {signNativeLinuxDeployment,verifyNativeLinuxDeployment,createNativeMlDsaReleaseSigner}=await import("./native-deployment.mjs");
    const {createPrivateKey}=await import("node:crypto");
    const {resolve,dirname}=await import("node:path");
    const {readRegisteredNativeSource}=await import("./selfhost/modules.mjs");
    const program=compileNative(readRegisteredNativeSource(input).replace(/^import\s+std\/[^\n]*\n?/gm,"")),image=readFileSync(args[1]);
    const signing=command==="native-linux-sign",configPath=resolve(args[signing?2:3]),config=json(configPath);
    const keyPath=path=>{
      if(typeof path!=="string"||!path)throw new Error("Expected a release key file path");
      return resolve(dirname(configPath),path);
    };
    if(!Array.isArray(config.keys)||!config.keys.length)throw new Error("Expected release keys");
    if(signing){
      const privateKeys=[],owned=[];
      try{
        for(const k of config.keys){
          if(k?.algorithm==="ml-dsa-65"){
            if(k.seedFile!==undefined){
              if(k.file!==undefined)throw new Error("Expected one ML-DSA-65 key source");
              const data=readFileSync(keyPath(k.seedFile));
              try{const signer=createNativeMlDsaReleaseSigner(data);owned.push(signer);privateKeys.push(signer);}
              finally{data.fill(0);}
            }else privateKeys.push({mlDsa65KeyFile:keyPath(k.file)});
            continue;
          }
          if(k?.algorithm!=="ed25519")throw new Error("Unknown signing key algorithm");
          const data=readFileSync(keyPath(k.file));
          try{
            const key=createPrivateKey(data);
            if(key.asymmetricKeyType!=="ed25519")throw new Error("Expected an Ed25519 private key");
            privateKeys.push(key);
          }finally{data.fill(0);}
        }
        const signed=signNativeLinuxDeployment(program,args[0],image,{release:config.release,privateKeys,
          verification:config.verification,signatureBackend:config.signatureBackend});
        writeFileSync(args[3],JSON.stringify(signed.envelope)+"\n");
        result={manifest:signed.manifest,release:config.release,signers:signed.envelope.signatures.map(s=>({keyid:s.keyid}))};
      }finally{for(const signer of owned)signer.close();}
    }else{
      result=verifyNativeLinuxDeployment(program,args[0],image,json(args[2]),await releaseTrust(config,configPath));
    }
  } else if(["native-http-linux","native-http-linux-check"].includes(command)){
    if(args.length!==2&&!(args.length===4&&args[2]==="--options"))
      throw new Error("Expected "+command+" <handler.gs> <entry> <executable> [--options <options.json>]");
    const {compileNativeLinuxHttp,verifyNativeLinuxHttp}=await import("./native-machine-linux-http.mjs");
    const source=readFileSync(input,"utf8"),options=args.length===4?json(args[3]):{};
    if(command==="native-http-linux-check")
      result=verifyNativeLinuxHttp(source,args[0],readFileSync(args[1]),options);
    else{
      const artifact=compileNativeLinuxHttp(source,args[0],options);
      verifyNativeLinuxHttp(source,args[0],artifact.image,options);
      if(readFileSync(input,"utf8")!==source)throw new Error("HTTP source advanced during compilation");
      const {mkdtempSync,renameSync,rmSync}=await import("node:fs");
      const {dirname,join,resolve}=await import("node:path");
      const output=resolve(args[1]),temporary=mkdtempSync(join(dirname(output),".gs-http-"));
      try{
        const staged=join(temporary,"program.elf");
        writeFileSync(staged,artifact.image,{mode:0o755,flag:"wx"});
        renameSync(staged,output);
      }finally{rmSync(temporary,{recursive:true,force:true});}
      result=artifact.manifest;
    }
  } else if(["native-linux","native-linux-check"].includes(command)&&args.length>=2){
    const {compileNative}=await import("./native-language.mjs");
    const {readRegisteredNativeSource}=await import("./selfhost/modules.mjs");
    const source=readRegisteredNativeSource(input).replace(/^import\s+std\/[^\n]*\n?/gm,""),program=compileNative(source);
    const linuxArgs=[];let regionOptions,isolate=false,selfhost=false;
    for(let i=2;i<args.length;i++){
      if(args[i]==="--region-options"){
        if(regionOptions!==undefined||!args[i+1])throw new Error("Expected one region options JSON file");
        regionOptions=json(args[++i]);
      }else if(args[i]==="--isolate"){
        if(isolate)throw new Error("Duplicate Linux isolation selection");
        isolate=true;
      }else if(args[i]==="--selfhost"){
        if(selfhost)throw new Error("Duplicate self-host selection");
        selfhost=true;
      }else linuxArgs.push(args[i]);
    }
    if(command==="native-linux"){
      const {compileNativeLinuxExecutable}=await import("./native-machine-linux.mjs");
      const research=await compilationResearch(linuxArgs);
      const artifact=compileNativeLinuxExecutable(program,args[0],
        {...machineOptions(research.args,{allowObservation:true}),...research.options,regionOptions,isolate,selfhost,source});
      const {chmodSync}=await import("node:fs");
      writeFileSync(args[1],artifact.image,{mode:0o755});
      chmodSync(args[1],0o755);
      result=artifact.manifest;
    }else{
      const {verifyNativeLinuxExecutable}=await import("./native-machine-linux-verify.mjs");
      result=verifyNativeLinuxExecutable(program,args[0],readFileSync(args[1]),{...machineOptions(linuxArgs,{allowObservation:true}),regionOptions,isolate,selfhost});
    }
  } else if(command==="native-firmware"&&args.length>=2){
    const {compileNative}=await import("./native-language.mjs");
    const {compileNativeFirmware}=await import("./native-machine-firmware.mjs");
    const research=await compilationResearch(args.slice(2));
    const firmware=compileNativeFirmware(compileNative(readFileSync(input,"utf8")),json(args[0]),
      {...machineOptions(research.args,{allowTestExit:true}),...research.options});
    writeFileSync(args[1],firmware.image);
    result=firmware.manifest;
  } else if(command==="native-firmware-check"&&args.length>=3){
    const {compileNative}=await import("./native-language.mjs");
    const {verifyNativeFirmware}=await import("./native-machine-firmware-verify.mjs");
    const manifest=json(args[2]);
    result=verifyNativeFirmware(compileNative(readFileSync(input,"utf8")),json(args[0]),readFileSync(args[1]),
      {kernels:manifest.kernels,testExit:manifest.testExit,...machineOptions(args.slice(3))});
    if(result.imageHash!==manifest.imageHash)throw new Error("Firmware hash differs from supplied manifest");
  } else if(command==="native-optimization"||command==="native-emit-js"){
    const {compileNative}=await import("./native-language.mjs");
    const {emitNativeModule,describeNativeOptimization,compileNativeBundle,describeNativeBundle}=await import("./native-codegen.mjs");
    const research=await compilationResearch(args,{allowArithmeticProfile:true});
    const programs=[input,...research.args].map(file=>compileNative(readFileSync(file,"utf8")));
    let timing;
    if(research.tune!==undefined||research.timingWorkload!==undefined){
      if(programs.length!==1)throw new Error("Select a single program for arithmetic tuning");
      const input={program:programs[0],arithmeticProfile:research.options.arithmeticProfile,
        rewrites:research.options.rewrites,fresh:research.freshTiming,planOnly:research.planOnly,budgetMs:research.budgetMs};
      timing=research.timingWorkload!==undefined?
        await research.store.tuneArithmeticPortfolio({...input,workload:research.timingWorkload}):
        await research.store.tuneArithmetic({...input,functionName:research.tune,expectedCalls:research.expectedCalls});
      research.options.arithmeticFeedback=research.store.arithmeticFeedback();
    }
    if(command==="native-emit-js"){
      result=programs.length>1?compileNativeBundle(programs,research.options).source:emitNativeModule(programs[0],research.options);
      raw=true;
    }else{
      result=programs.length>1?describeNativeBundle(programs,research.options):describeNativeOptimization(programs[0],research.options);
      if(timing)result={...result,timing};
    }
  } else if(command==="native-certificate"&&args.length===1){
    const {createNativeCertificate}=await import("./native-proof.mjs");
    result=createNativeCertificate(readFileSync(input,"utf8"),args[0]);
    if(!result.certificate)process.exitCode=3;
  } else if(command==="native-relation-certificate-check"&&args.length>=2){
    const options=certificateCheckOptions(args.slice(2));
    const {verifyNativeRelationCertificate}=await import("./native-proof.mjs");
    const bundle=json(args[1]);
    result=verifyNativeRelationCertificate(readFileSync(input,"utf8"),readFileSync(args[0],"utf8"),bundle.selector,bundle.certificate,options);
    if(result.status!=="verified")process.exitCode=3;
  } else if(command==="native-certificate-check"&&args.length>=2){
    const options=certificateCheckOptions(args.slice(2));
    const {verifyNativeCertificate}=await import("./native-proof.mjs");
    const supplied=json(args[1]);
    result=verifyNativeCertificate(readFileSync(input,"utf8"),args[0],supplied.certificate??supplied,options);
    if(result.status!=="verified")process.exitCode=3;
  } else if(command==="native-repair"){
    const {repairNativeSource}=await import("./native-repair-command.mjs");
    const goals=[];let emitSource=false,output,researchDirectory;
    for(let i=0;i<args.length;i++){
      const arg=args[i];
      if(arg==="--source"&&!emitSource&&output===undefined){emitSource=true;continue;}
      if(arg==="--output"&&output===undefined&&!emitSource&&args[i+1]&&!args[i+1].startsWith("--")){output=args[++i];continue;}
      if(arg==="--evolution-store"&&researchDirectory===undefined&&args[i+1]&&!args[i+1].startsWith("--")){researchDirectory=args[++i];continue;}
      if(arg.startsWith("--"))throw new Error("Invalid native-repair option: "+arg);
      goals.push(arg);
    }
    if(!goals.length)throw new Error("Expected at least one native-repair goal");
    const source=readFileSync(input==="-"?0:input,"utf8");
    const research=researchDirectory===undefined?undefined:(await import("./evolution.mjs")).openEvolutionStore(researchDirectory);
    const repaired=await repairNativeSource(source,goals,{research});
    result=repaired.receipt;
    if(!result.verified){
      process.exitCode=3;
      if(emitSource){console.error(JSON.stringify(result));raw=true;result="";}
    }else if(emitSource){raw=true;result=repaired.source;}
    else if(output!==undefined){
      // Reuse immutable staged publication; a failed or interrupted write
      // cannot expose a partial candidate or replace any existing path.
      const {dirname}=await import("node:path");
      const {publishCanonicalBytes}=await import("./native-journal.mjs");
      if(!publishCanonicalBytes(dirname(output),output,Buffer.from(repaired.source)))
        throw new Error("GS repair output already exists: "+output);
      result={...result,output};
    }
  } else if(command==="native-check-ir"){
    const {createNativeVerifier}=await import("./native-proof.mjs");
    const verifier=await createNativeVerifier(proofOptions());
    try{result=await verifier.checkProgram(json(input));}finally{await verifier.close();}
    if(result.status!=="proven")process.exitCode=3;
  } else if(command==="native-check") {
    const {verifyNative}=await import("./native-proof.mjs");
    result=await verifyNative(readFileSync(input,"utf8"),proofOptions());
    if(result.status!=="proven")process.exitCode=3;
  } else if(command==="native-diagnose") {
    const {diagnoseAnyNativeSource}=await import("./native-unified.mjs");
    const source=input==="-"?readFileSync(0,"utf8"):readFileSync(input,"utf8");
    const opts={preludeSources:[],targetFile:input==="-"?null:input};
    for(let idx=0;idx<args.length;idx++){
      const flag=args[idx];
      if(flag==="--autofix")opts.autoFix=true;
      else if(flag==="--verify")opts.verify=true;
      else if(flag==="--repair"){opts.verify=true;opts.repair=true;}
      else if(flag==="--first-error")opts.allErrors=false;
      else if(flag==="--auto-resolve")opts.autoResolve=true;
      else if(flag==="--cursor"&&idx+1<args.length)opts.cursor=Number(args[++idx]);
      else if(flag==="--solver"&&idx+1<args.length)opts.solver=args[++idx];
      else if(flag==="--with"&&idx+1<args.length)opts.preludeSources.push(readFileSync(args[++idx],"utf8"));
      else throw new Error("Unknown native-diagnose flag: "+flag);
    }
    result=await diagnoseAnyNativeSource(source,opts);
    if(!result.ok&&result.repair?.status!=="repaired")process.exitCode=3;
  } else if(command==="native-outline") {
    const {summarizeAnyNativeSource}=await import("./native-unified.mjs");
    const source=input==="-"?readFileSync(0,"utf8"):readFileSync(input,"utf8");
    const preludeSources=[];
    let autoResolve=false;
    for(let idx=0;idx<args.length;idx++){
      if(args[idx]==="--with"&&idx+1<args.length)preludeSources.push(readFileSync(args[++idx],"utf8"));
      else if(args[idx]==="--auto-resolve")autoResolve=true;
      else throw new Error("Unknown native-outline flag: "+args[idx]);
    }
    result=summarizeAnyNativeSource(source,{preludeSources,autoResolve,targetFile:input==="-"?null:input});
    if(!result.ok)process.exitCode=3;
  } else if(command==="native-slice") {
    const {sliceNativeSource}=await import("./native-unified.mjs");
    const source=input==="-"?readFileSync(0,"utf8"):readFileSync(input,"utf8");
    const targets=[],preludeSources=[];
    let depth=1,includeCallers=true,autoResolve=false;
    for(let idx=0;idx<args.length;idx++){
      const flag=args[idx];
      if(flag==="--target"&&idx+1<args.length)targets.push(args[++idx]);
      else if(flag==="--depth"&&idx+1<args.length)depth=Number(args[++idx]);
      else if(flag==="--no-callers")includeCallers=false;
      else if(flag==="--auto-resolve")autoResolve=true;
      else if(flag==="--with"&&idx+1<args.length)preludeSources.push(readFileSync(args[++idx],"utf8"));
      else throw new Error("Unknown native-slice flag: "+flag);
    }
    if(!targets.length)throw new Error("Expected at least one --target <function>");
    result=sliceNativeSource(source,targets,{depth,includeCallers,preludeSources,autoResolve,targetFile:input==="-"?null:input});
    if(!result.ok)process.exitCode=3;
  } else if(command==="native-run"&&(args.length===2||args.length===4&&args[2]==="--workers")) {
    const source=readFileSync(input,"utf8"),values=json(args[1]);
    if(args.length===4){
      const {runNativeAffineFold}=await import("./native-fold-parallel.mjs");
      const workers=args[3]==="auto"?"auto":Number(args[3]),{result:value,...report}=await runNativeAffineFold(source,args[0],values,{workers});
      result={type:nativeValueType(value),value:encodeNativeValue(value),...report};
    }else{
      const {runNative}=await import("./native-language.mjs");
      const value=runNative(source,args[0],values);
      result={type:nativeValueType(value),value:encodeNativeValue(value)};
    }
  } else if(["plan","request"].includes(command)&&args.length===0) {
    const {compileContract,contractRequest}=await import("./contracts.mjs");
    const plan=compileContract(json(input));
    result=command==="plan"?plan:contractRequest(plan);
  } else if(command==="assess-contract"&&(args.length===5||args.length===6)) {
    const {assessContractChange}=await import("./contracts.mjs");
    result=assessContractChange(json(input),...args.map(json));
    if(result.status!=="passed") process.exitCode=3;
  } else if(command==="verify-contract"&&args.length===4) {
    const {verifyContract}=await import("./contracts.mjs");
    result=verifyContract(json(input),...args.map(json));
    if(result.status!=="passed") process.exitCode=3;
  } else if(command==="verify"&&args.length===4) {
    const {verifyBehavior}=await import("./behavior.mjs");
    result=verifyBehavior(json(input),...args.map(json));
    if(result.status!=="passed") process.exitCode=3;
  } else if((command==="flow"&&args.length===2)||(command==="trace-flow"&&(args.length===1||args.length===2))) {
    const [{analyze},{selectFlow,traceFlow}]=await Promise.all([import("./graph.mjs"),import("./flow.mjs")]);
    const graph=analyze(input);diagnostics=graph.diagnostics;
    result=command==="flow"?selectFlow(graph,...args):traceFlow(graph,...args);
  } else if(command==="test-catalog"&&args.length===1) {
    const {catalogFromCoverage}=await import("./coverage-catalog.mjs");
    result=catalogFromCoverage(json(input),json(args[0]));
  } else if(command==="test-plan"&&(args.length===2||args.length===3)) {
    const [{compare},{prioritizeTests}]=await Promise.all([import("./change.mjs"),import("./verification-priority.mjs")]);
    const before=json(input),after=json(args[0]),delta=compare(before,after);
    result=prioritizeTests(before,after,delta,json(args[1]),args.length===3?json(args[2]):undefined);
    diagnostics=delta.candidateErrors;
  } else if(command==="compare"&&args.length===1) {
    const {compare}=await import("./change.mjs");
    const before=JSON.parse(readFileSync(input,"utf8")),after=JSON.parse(readFileSync(args[0],"utf8"));
    result=compare(before,after);diagnostics=result.candidateErrors;
  } else if(["analyze","impact","context"].includes(command)) {
    if(command==="analyze"&&args.length!==0 || command==="impact"&&!args.length ||
       command==="context"&&(args.length<1||args.length>3)) throw new Error(usage);
    const [{analyze,impact},{context}]=await Promise.all([import("./graph.mjs"),import("./change.mjs")]);
    const graph=analyze(input);
    diagnostics=graph.diagnostics;
    result=command==="analyze"?graph:command==="impact"?impact(graph,args):
      context(graph,args[0],args[1]===undefined?undefined:Number(args[1]),args[2]===undefined?undefined:Number(args[2]));
  } else throw new Error(usage);
  if(raw)process.stdout.write(result);
  else if(["analyze","migration-plan","compare"].includes(command)){
    const [{jsonChunks},{once}]=await Promise.all([import("./snapshot.mjs"),import("node:events")]);
    for(const chunk of jsonChunks(result,{canonicalOrder:false,space:2}))
      if(!process.stdout.write(chunk))await once(process.stdout,"drain");
    if(!process.stdout.write("\n"))await once(process.stdout,"drain");
  }else console.log(JSON.stringify(result,null,2));
  if(diagnostics.some(d=>d.category==="Error")) process.exitCode=2;
} catch(e) {console.error(e.message);process.exitCode=1;}
